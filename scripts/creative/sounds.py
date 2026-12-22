"""Original 48 kHz mono cues and a speech-aware local music mix."""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess as sp
import wave
import numpy as np

RATE=48000
PI=2*np.pi
def seconds(length):
    return np.arange(round(length*RATE))/RATE

def noise(t,rng,smooth=1):
    raw=rng.normal(size=len(t))
    return np.convolve(raw,np.ones(smooth)/np.sqrt(smooth),'same')

def tone(t,freq,slope=0):
    return np.sin(PI*(freq*t+slope*t*t/2))

def transient(t,at,freq,decay):
    x=np.maximum(0,t-at)
    return tone(x,freq)*np.exp(-decay*x)

def save(dest,key,x,level=.6):
    assert np.isfinite(x).all() and np.abs(x).max()>.001
    edge=min(len(x)//3,480)
    x=x.copy()
    x[:edge]*=np.linspace(0,1,edge)
    x[-edge:]*=np.linspace(1,0,edge)
    file=dest/(key+'.wav')
    with wave.open(str(file),'wb') as stream:
        stream.setparams((1,2,RATE,0,'NONE',''))
        stream.writeframes(np.rint(x*level*32767/np.abs(x).max()).astype('<i2').tobytes())
    return dict(id=key,file=file.name,seconds=len(x)/RATE,sha256=hashlib.sha256(file.read_bytes()).hexdigest())

def produce(dest):
    dest.mkdir(parents=True,exist_ok=False)
    rng=np.random.default_rng(3907)
    assets=[]
    def cue(key,title,x):
        assets.append(dict(save(dest,key,x),title=title,kind="effect"))
    t=seconds(.65)
    cue("sweep","حرکت",noise(t,rng,23)*np.sin(np.pi*t/.65)**4+.16*tone(t,210,1000)*np.sin(np.pi*t/.65))
    cue("impact","برخورد",(tone(t,133,-155)+.26*noise(t,rng,17))*np.exp(-12*t))
    cue("click","کلیک",transient(t,.02,1230,245)+.55*transient(t,.038,830,191))
    cue("notify","اعلان",transient(t,.01,784,9)+transient(t,.119,1174,10))
    cue("error","خطا",transient(t,0,311,14)+transient(t,.15,220,10))
    cue("success","موفقیت",sum(transient(t,.075*i,f,10) for i,f in enumerate([523,659,784,1046])))
    t=seconds(2)
    taps=np.zeros_like(t)
    for at in rng.uniform(.04,1.76,14):
        taps+=transient(t,at,rng.uniform(310,920),88)
    cue("typing","تایپ",taps+.22*noise(t,rng,5)*np.abs(taps))
    cue("cinema","ضرب سینمایی",(tone(t,83,-24)+.33*tone(t,121,-32)+.16*noise(t,rng,65))*np.exp(-2.87*t))
    cue("home","زنگ خانه",transient(t,.05,660,3.8)+transient(t,.5,523,3.2))
    cue("tool","ابزار",sum(transient(t,.32*i,f,21) for i in range(1,5) for f in [392,1220,2381]))
    cue("sizzle","جلزولز",np.sin(np.pi*t/2)*(noise(t,rng)-noise(t,rng,4))*(.21+np.maximum(0,rng.normal(size=len(t))-1)))
    cue("wrap","خش‌خش بسته",(noise(t,rng)-noise(t,rng,3))*np.abs(np.sin(13*t)*np.sin(4*t))**2)
    cue("steps","قدم",sum((noise(t,rng,36)+tone(t,91))*np.exp(-((t-at)/.053)**2) for at in [.09,.57,1.06,1.5]))
    cue("street","عبور خودرو",noise(t,rng,87)*np.sin(np.pi*t/2)**2+.25*tone(t,197,-53)*np.sin(np.pi*t/2))
    for title,key,bpm,notes in [('صبح آرام','morning',96,[261.63,392,329.63,493.88,220,329.63,440,392]),
                                ('مدار','orbit',120,[220,329.63,440,261.63,196,293.66,392,493.88])]:
        beat=60/bpm
        x=np.zeros(round(RATE*beat*32))
        for i in range(32):
            start=round(RATE*i*beat)
            t=seconds(beat)
            freq=notes[i%8]
            tap=(tone(t,freq)+.26*tone(t,2*freq)+.17*tone(t,3*freq))*np.exp(-6*t)
            if i%2==0:tap+=.65*tone(t,notes[(i//4*4)%8]/2)*np.exp(-4*t)
            if key=='orbit':tap+=.36*tone(t,95,-140)*np.exp(-19*t)
            tap*=np.minimum(1,t*320)*np.minimum(1,(beat-t)*120)
            x[start:start+len(t)]=tap
        assets.append(dict(save(dest,key,x,.4),title=title,kind="music",bpm=bpm,
                           mood='calm' if key=='morning' else 'upbeat',style='synth pluck'))
    info=dict(version=1,author='Cutora',origin='scripts/creative/sounds.py',license='Cutora-original-01',
              commercialVideo='Cutora productions',rawRedistribution=False,attribution=False,rate=RATE,items=assets)
    (dest/'sounds.json').write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8')
    cards=''.join(f'<section><h3>{a["title"]} {a.get("bpm","")}</h3><audio controls preload="none" src="{a["file"]}"></audio></section>' for a in assets)
    (dest/'index.html').write_text('<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><title>صداهای کاتورا</title><style>body{background:#161528;color:#f6f0ff;font:16px Tahoma;max-width:1100px;margin:40px auto}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:16px}section{border-radius:20px;padding:12px 20px;background:#282740}audio{width:100%}</style><h1>صداهای کاتورا</h1><main>'+cards+'</main></html>',encoding='utf8')

def mix(source,music,dest):
    # Sidechain never mutes the dialogue. Loop the selected local instrumental only.
    graph=('[0:a]aresample=48000,aformat=channel_layouts=stereo,asplit=2[voice][side];'
           '[1:a]aresample=48000,aformat=channel_layouts=stereo,volume=0.28[bed];'
           '[bed][side]sidechaincompress=threshold=0.018:ratio=9:attack=9:release=330[lower];'
           '[voice][lower]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.96:latency=1[out]')
    sp.run(['ffmpeg','-v','error','-n','-i',str(source),'-stream_loop','-1','-i',str(music),
            '-filter_complex',graph,'-map','0:v:0','-map','[out]','-c:v','copy','-c:a','aac',
            '-b:a','192k','-movflags','+faststart',str(dest)],check=True,timeout=180)

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('dest',type=Path)
    parser.add_argument('--mix',nargs=2,type=Path,metavar=('VIDEO','MUSIC'))
    args=parser.parse_args()
    if args.mix:mix(*args.mix,args.dest)
    else:produce(args.dest)

