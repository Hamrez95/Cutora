"""Offline R03/R05 vector timelines. All inputs are synthetic labels, never screen captures."""
import json
import math
from pathlib import Path
import re
import subprocess as sp
import sys
import wave
import numpy as np

BG, PANEL, INK, SOFT, WHITE = '10141F','222B3A','111925','9DAABB','F7F9FD'
HEADER="""[Script Info]
ScriptType: v4.00+
PlayResX: 720
PlayResY: 1280
ScaledBorderAndShadow: yes
WrapStyle: 2
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: UI,Tahoma,30,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""

def stamp(frame):
    cs=frame*4
    return f'0:{cs//6000:02}:{cs//100%60:02}.{cs%100:02}'

def label(text):
    if not isinstance(text,str) or not text.strip() or len(text)>44 or re.search(r'[{}\\\r\n]',text):
        raise ValueError('Unsafe or long title')
    return text

def color(rgb):
    if not re.fullmatch('[a-fA-F0-9]{6}',rgb):raise ValueError('Bad color')
    return '&H'+rgb[4:]+rgb[2:4]+rgb[:2]+'&'

def rounded(w,h,r):
    r=min(r,w//2,h//2)
    c=round(.45*r)
    return (f'm {r} 0 l {w-r} 0 b {w-c} 0 {w} {c} {w} {r} l {w} {h-r} '
            f'b {w} {h-c} {w-c} {h} {w-r} {h} l {r} {h} b {c} {h} 0 {h-c} 0 {h-r} '
            f'l 0 {r} b 0 {c} {c} 0 {r} 0')

def build(cfg):
    template=cfg['id']
    steps=[label(s) for s in cfg['steps']]
    interval=round(cfg['secondsPerStep']*25)
    if template not in ('R03','R05') or not 1<=len(steps)<=12 or not 25<=interval<=150:
        raise ValueError('Invalid template or timing')
    if template=='R05' and (len(steps)!=5 or len(cfg['cards'])!=3):
        raise ValueError('R05 requires five steps and three cards')
    hidden=cfg.get('privateRows',[])
    if not isinstance(hidden,list) or any(type(i) is not int or i<0 or i>=len(steps) for i in hidden):
        raise ValueError('Invalid private row')
    steps=['ردیف پوشیده' if i in hidden else name for i,name in enumerate(steps)]
    accent=cfg['accent']
    total=interval*len(steps)
    lines=[HEADER]
    events=[]
    def emit(z,x,y,c,body,style='',start=None,end=None):
        x,y=round(x),round(y)
        lo=first if start is None else start
        hi=last if end is None else end
        lines.append(f'Dialogue: {z},{stamp(lo)},{stamp(hi)},UI,,0,0,0,,{{\\pos({x},{y})\\1c{color(c)}{style}}}{body}\n')
    def box(z,x,y,w,h,c,r=16):
        emit(z,x,y,c,rounded(round(w),round(h),r),r'\p1')
    def txt(z,x,y,s,c=WHITE,size=29,bold=False,anchor=5):
        body=label(s)
        if re.search('[\u0600-\u06ff]',body):body='\u202b'+body+'\u202c'
        emit(z,x,y,c,body,f'\\an{anchor}\\fs{size}\\b{int(bold)}')
    first,last=0,total
    box(1,46,87,14,14,accent,7)
    txt(2,75,94,'CUTORA   /   '+template,SOFT,20,True,4)
    txt(2,666,184,cfg['title'],WHITE,53,True,6)
    txt(2,666,245,'رابط نمایشی',SOFT,24,False,6)
    for i,step in enumerate(steps):
        first,last=i*interval,(i+1)*interval
        events.append(dict(frame=first,target=i,action=step))
        txt(3,60,243,f'{i+1:02} / {len(steps):02}',accent,23,True,4)
        for k in range(len(steps)):
            w=608/len(steps)
            box(2,56+w*k,294,w-6,9,accent if k<=i else PANEL,4)
        if template=='R03':
            box(2,108,350,504,648,'697286',48)
            box(3,112,354,496,640,'171F2E',44)
            box(4,300,370,120,15,BG,8)
            txt(4,560,426,'مراحل ساخت',WHITE,31,True,6)
            # The list and the focus outline share the same scrolling origin.
            for f in range(interval):
                first=i*interval+f
                last=first+1
                u=min(1,f/10)
                scroll=max(0,min(i-2,len(steps)-5))
                before=max(0,min(i-3,len(steps)-5))
                offset=91*(before+(scroll-before)*u*u*(3-2*u))
                for j,name in enumerate(steps):
                    y=483+j*91-offset
                    if not 455<=y<=908:continue
                    active=j==i
                    if active:box(5,137,y-4,446,83,accent,19)
                    box(6,141,y,438,75,'293D3B' if active else PANEL)
                    txt(7,535,y+36,f'{j+1:02}',accent if active else SOFT,24,True)
                    if j in cfg.get('privateRows',[]):
                        box(7,265,y+29,202,16,'657183',8)
                    else:txt(7,481,y+36,name,WHITE if active else SOFT,28,active,6)
                    box(7,164,y+25,47,25,accent if j<=i else '435165',13)
                    box(8,168+(18 if j<=i else 0),y+28,19,19,INK if j<=i else SOFT,10)
                    if active and 10<=f<20:
                        r=8+2*(f-10)
                        box(9,188-r,y+38-r,r*2,r*2,WHITE,r)
        else:
            box(1,40,385,640,564,'455063',30)
            box(2,43,388,634,558,'171D29',28)
            for k,c in enumerate(['F67968','EDBC5F',accent]):box(3,78+k*29,425,15,15,c,8)
            txt(3,633,432,'استودیوی محلی',SOFT,24,False,6)
            box(3,69,482,582,2,'364355',0)
            if i==0:
                for k,s in enumerate(['آرشیو پروژه','خرید کاشی','بازسازی']):
                    y=526+118*k
                    box(4,76,y,566,95,accent if k==1 else PANEL)
                    txt(5,580,y+46,s,INK if k==1 else WHITE,32,True,6)
                    box(5,108,y+34,53,36,INK if k==1 else SOFT,6)
                    box(5,108,y+26,26,18,INK if k==1 else SOFT,4)
                emit(8,0,0,WHITE,'m 0 0 l 0 46 12 33 23 54 32 49 21 29 39 28',r'\p1\bord2\3c&H1F1410&')
                lines[-1]=lines[-1].replace(r'\pos(0,0)',r'\move(265,820,170,696,0,710)')
            elif i in (1,2):
                prompt=label(cfg['prompt'])
                box(4,72,540,576,286,PANEL)
                txt(5,614,595,'درخواست تدوین',accent,23,True,6)
                if i==2:box(5,91,659,537,67,'364C65',9)
                for f in range(interval):
                    first=i*interval+f
                    last=first+1
                    chars=len(prompt) if i==2 else max(1,min(len(prompt),round(len(prompt)*f/(interval*.77))))
                    txt(7,613,690,prompt[:chars].strip(),WHITE,29,False,6)
                first,last=i*interval,(i+1)*interval
                box(5,103,754,100,48,accent,24)
                txt(6,153,777,'ساخت',INK,23,True)
            elif i==3:
                for f in range(interval):
                    first=i*interval+f
                    last=first+1
                    for k in range(8):
                        a=k*math.pi/4
                        box(4,348+65*math.cos(a),665+65*math.sin(a),23,23,accent if k==f//3%8 else SOFT,12)
                    txt(5,360,816,'آماده‌سازی نماها',WHITE,30,True)
            else:
                for f in range(interval):
                    first=i*interval+f
                    last=first+1
                    for k,card in enumerate(cfg['cards']):
                        x=90+186*k+round(230*(1-min(1,f/18))**2)
                        if x>485:continue
                        box(4,x,540,165,282,['394F4A','564267','59423D'][k])
                        txt(6,x+82,640,'0'+str(k+1),accent,56,True)
                        txt(6,x+82,764,card,WHITE,23,True)
        first,last=i*interval,(i+1)*interval
        txt(11,360,1080,step,accent,min(43,round(850/len(step))),True)
    return ''.join(lines),events,total

def make(config,dest):
    cfg=json.loads(Path(config).read_text(encoding="utf-8-sig"))
    if 'pages' in cfg:
        from charts import timeline
        script,events,frames=timeline(cfg)
    else:
        script,events,frames=build(cfg)
    dest=Path(dest).resolve()
    dest.mkdir(parents=True,exist_ok=False)
    (dest/'timeline.ass').write_text(script,encoding='utf8')
    for index in cfg.get('privateRows',[]): cfg['steps'][index]='ردیف پوشیده'
    (dest/'preset.json').write_text(json.dumps(cfg,ensure_ascii=False,indent=2),encoding='utf8')
    (dest/'events.json').write_text(json.dumps(events,ensure_ascii=False,indent=2),encoding='utf8')
    audio=np.zeros(frames*1920)
    for event in events:
        start=event['frame']*1920
        t=np.arange(7200)/48000
        audio[start:start+len(t)]=.1*np.sin(2*np.pi*(515+60*event['target'])*t)*np.exp(-36*t)
    with wave.open(str(dest/'ui.wav'),'wb') as stream:
        stream.setparams((1,2,48000,0,'NONE',''))
        stream.writeframes((audio*32767).astype('<i2').tobytes())
    for name,size in [('preview','360x640'),('final','720x1280')]:
        sp.run(['ffmpeg','-v','error','-n','-f','lavfi','-i',f'color=c=0x{BG}:s={size}:r=25:d={frames/25}',
                '-i','ui.wav','-vf','ass=timeline.ass','-c:v','libx264','-preset','veryfast','-threads','2',
                '-c:a','aac','-movflags','+faststart',name+'.mp4'],cwd=dest,check=True,timeout=90)
        sp.run(['ffmpeg','-v','error','-xerror','-i',name+'.mp4','-f','null','-'],cwd=dest,check=True)

if __name__=='__main__':make(sys.argv[1],sys.argv[2])
