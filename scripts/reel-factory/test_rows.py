"""Synthetic two/three-row output with one real audio master and hard frame assertions."""
import array
import json
import subprocess as sp
import tempfile
from pathlib import Path
import worker as w

def run(root):
    inputs=[]
    for i, color in enumerate(['red','green','blue']):
        path=root/f"{color}.mp4"
        extra=['-f','lavfi','-i',f'sine=frequency={330*(i+1)}:duration=5'] if i!=1 else []
        sp.run(['ffmpeg','-v','error','-f','lavfi','-i',f"color={color}:s=320x480:r={[24,25,30][i]}:d=5",*extra,str(path)],check=True)
        inputs.append(dict(file=str(path),sha256=w.digest_file(path),bytes=path.stat().st_size))
    shots=[dict(source=i,seconds=2+i,part='all',text='',offset=i*.16,focus=.24) for i in range(3)]
    spec=dict(title='Stack',shots=shots,pace='normal',color='natural',motion='cut',captions=False,audioSource=2)
    manifest=dict(inputs=inputs,stories=[spec])
    status=dict(items=[dict(state='queued')])
    w.prepare_story(root,manifest,status,root/'status.json')
    row=status['items'][0]
    assert row['state']=='preview-ready' and row['modelRequests']==0,row
    assert [s['length'] for s in row['cuts']]==[2,2,2]
    w.finalize_story(root,manifest,0,row)
    for f,height in [(root/'preview-01.mp4',640),(root/'deliverable-01/reel.mp4',1920)]:
        w.decode_video(f)
        rgb=sp.check_output(['ffmpeg','-v','error','-i',str(f),'-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-'])
        width=height*9//16
        assert len(rgb)==height*width*3
        for i in range(3):
            y=(i*2+1)*height//6
            idx=(y*width+width//2)*3
            assert rgb[idx+i]>100 and rgb[idx+(i+1)%3]<12
        if height==1920:
            for y,ch in [(639,0),(640,1),(1279,1),(1280,2)]:
                assert rgb[(y*width+240)*3+ch]>95
        pcm=array.array('h',sp.check_output(['ffmpeg','-v','error','-i',str(f),'-ac','1','-ar','48000','-f','s16le','-']))
        crossings=sum(a<0<=b for a,b in zip(pcm[4800:52799],pcm[4801:52800]))
        assert abs(crossings-990)<5,crossings
    # Known fixture text tests placement only. Do not invoke ASR for the synthetic tones.
    reference=w.story_plan(inputs,dict(spec,speech=True,style='box'))
    reference['speech']={'2':[[0,1500,'کاشی Atlas 60']]}
    w.render_story(inputs,reference,root/'captions.mp4',640)
    gray=sp.check_output(['ffmpeg','-v','error','-ss','0.5','-i',str(root/'captions.mp4'),
                          '-frames:v','1','-pix_fmt','gray','-f','rawvideo','-'])
    assert max(gray[390*360:463*360])>200
    assert max(gray[475*360:566*360])<150
    plan=w.story_plan(inputs,dict(spec,shots=shots[:2],audioSource=0))
    w.render_story(inputs,plan,root/'two.mp4',640)
    try:
        w.story_plan(inputs,dict(spec,audioSource=1))
        raise AssertionError('Silent master accepted')
    except w.NeedsReview as e:
        assert str(e)=='master-silent'
    for item in inputs:w.verify_source(item)

if __name__=='__main__':
    root=Path(tempfile.mkdtemp(prefix='cutora-rows-'))
    print(root,flush=True)
    run(root)
    print('PASS')
