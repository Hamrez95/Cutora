import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'reel-factory'))
import worker as w

root=Path(sys.argv[1]).resolve()
files=[root/(key+'.mp4') for key in ('panel','programmer','robot')]
inputs=[dict(file=str(p),sha256=w.digest_file(p),bytes=p.stat().st_size) for p in files]
spec=dict(title='Data flow',pace='normal',color='natural',motion='cut',captions=False,audioSource=1,
          shots=[dict(source=i,seconds=15,part='all',text='',offset=0) for i in range(3)])
manifest=dict(inputs=inputs,stories=[spec])
status=dict(items=[dict(state='queued')])
w.prepare_story(root,manifest,status,root/'status.json')
row=status['items'][0]
assert row['state']=='preview-ready' and row['modelRequests']==0,row
w.finalize_story(root,manifest,0,row)
