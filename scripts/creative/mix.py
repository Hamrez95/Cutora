"""Mix private, local test speech and original synthesized cues. No voice model is bundled."""
import json,sys,subprocess,wave
from pathlib import Path
import numpy as np

out=Path(sys.argv[1]).resolve()
rate=48000
mixed=np.zeros(rate*15)
for i,(at,duration) in enumerate([(0.1,2.77),(3.48,1.05),(6.22,2.6),(10.18,2.43),(13.06,1.86)]):
    path=out/f"voice{i}.wav"
    with wave.open(str(path)) as f:
        speed=f.getnframes()/f.getframerate()/duration
    pitch=1.16 if i in (1,3) else 1
    cmd=["ffmpeg","-v","error","-i",str(path),"-af",f"asetrate={int(22050*pitch)},aresample={rate},atempo={speed/pitch},apad,atrim=duration={duration},afade=t=out:st={duration-.04}:d=0.04","-f","f32le","-"]
    samples=np.frombuffer(subprocess.check_output(cmd),dtype="<f4")
    j=round(at*rate)
    mixed[j:j+len(samples)]=samples*.76/max(.01,np.abs(samples).max())
amp=np.sqrt(np.mean(mixed.reshape(375,-1)**2,axis=1))
(out/"voice.json").write_text(json.dumps(np.clip(amp*7,0,1).round(3).tolist()))
for at,freq in [(3.1,470),(3.23,790),(6,430),(7,720),(8,760),(9,810),(12.85,940)]:
    t=np.arange(9600)/rate
    j=round(at*rate)
    mixed[j:j+len(t)]+=.081*np.sin(2*np.pi*(freq*t+212*t*t))*np.exp(-22*t)*np.minimum(1,t*400)
with wave.open(str(out/"mix.wav"),"wb") as w:
    w.setparams((1,2,rate,0,"NONE",""))
    w.writeframes((mixed.clip(-1,1)*32767).astype('<i2').tobytes())
lines=['برنامه چطور به پایگاه داده وصل می‌شه؟','مستقیم؟','درخواست رو به API می‌دیم.','سرور داده رو برمی‌گردونه.','دقیقاً، همین‌قدر ساده!']
from datetime import timedelta
def stamp(n):
    return '0'+str(timedelta(milliseconds=n)).split('.')[0]+',%03d'%(n%1000)
(out/'dialog.srt').write_text(''.join(f'{i+1}\n{stamp(a)} --> {stamp(b)}\n\u202b{line}\u202c\n\n' for i,(line,(a,b)) in enumerate(zip(lines,[(80,2920),(3350,4790),(6180,9060),(10120,12740),(13040,14980)]))),encoding='utf8')

