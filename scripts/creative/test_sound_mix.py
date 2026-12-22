"""Use distinct carrier frequencies to measure actual gain under a synthetic voice."""
from pathlib import Path
import tempfile
import subprocess as sp
import numpy as np
from sounds import mix,save,seconds,tone,RATE

def video_hash(path):
    return sp.check_output(['ffmpeg','-v','error','-i',str(path),'-map','0:v','-c','copy','-f','hash','-'])

with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    t=seconds(4)
    save(root,'bed',tone(t,1000),.35)
    save(root,'speech',tone(t,250)*((t>=1)&(t<3)),.55)
    source=root/'clip.mp4'
    sp.run(['ffmpeg','-v','error','-f','lavfi','-i','color=s=128x128:r=25:d=4','-i',str(root/'speech.wav'),
            '-c:v','libx264','-c:a','aac',str(source)],check=True)
    target=root/'mixed.mp4'
    mix(source,root/'bed.wav',target)
    assert video_hash(source)==video_hash(target)
    samples=np.frombuffer(sp.check_output(['ffmpeg','-v','error','-xerror','-i',str(target),
             '-ac','1','-ar',str(RATE),'-f','f32le','-']),dtype='<f4')
    def energy(start,hz):
        part=samples[int(RATE*start):int(RATE*start)+RATE//2]
        return abs(np.fft.rfft(part)[hz//2])/len(part)
    ratio=energy(1.7,1000)/energy(.2,1000)
    print('Music dB during voice:',round(20*np.log10(ratio),1))
    assert ratio < .4 and energy(1.7,250)>.16 and energy(3.5,1000)>energy(1.7,1000)
