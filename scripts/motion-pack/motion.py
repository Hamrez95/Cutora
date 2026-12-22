"""Cutora Motion 01. Original procedural artwork. Python 3 + Pillow + FFmpeg."""
from PIL import Image, ImageDraw
from math import sin, cos, pi
from pathlib import Path
import subprocess as sp
import json

ink, white, gold, mint, peach, lilac = '#20223e','#fffaf0','#ffcc58','#65e1c2','#ff896b','#b09aff'
actors = ['Miso','Pico','Lumi']
icons = ['heart','star','chat','camera','idea','location','check','tiles','arrow']
def frame(name, motion, t):
    a=2*pi*t
    im=Image.new('RGBA',(1024,1024))
    d=ImageDraw.Draw(im)
    def xy(x,y): return round(512+x*4),round(512+y*4)
    def box(x,y,w,h,r,c,b=4):
        d.rounded_rectangle([xy(x-w/2,y-h/2),xy(x+w/2,y+h/2)],4*r,c,ink,b*4)
    def dot(x,y,r,c,b=0):
        d.ellipse([xy(x-r,y-r),xy(x+r,y+r)],c,ink,b*4)
    def line(points,c=ink,w=4):
        p=[xy(*v) for v in points]
        d.line(p,c,w*4,joint='curve')
        for v in points: dot(*v,w/2,c)
    def poly(p,c):
        d.polygon([xy(*v) for v in p],c)
        line(p+[p[0]])
    def spark(x,y,r,c):
        poly([(x+cos(i*pi/4)*r*(.36 if i%2 else 1),y+sin(i*pi/4)*r*(.36 if i%2 else 1)) for i in range(8)],c)
    if name in actors:
        k=actors.index(name)
        c=[peach,mint,lilac][k]
        y=3*cos(a) if motion!='jump' else -24*max(0,sin(a))
        for s in [-1,1]:
            box(23*s,85+y*.4,33,19,9,ink)
            x=67*s
            h=48+y
            if motion=='wave' and s==1: x,h=86+11*sin(2*a),-6+y+6*cos(2*a)
            if motion=='jump': x,h=80*s,42+y*2
            if motion=='point' and s==1: x,h=88+6*sin(a),29+y
            line([(32*s,40+y),(58*s,48+y),(x,h)],ink,22)
            line([(32*s,40+y),(58*s,48+y),(x,h)],c,14)
            if motion=='point' and s==1:
                line([(x,h),(x+18,h)],ink,15)
                line([(x,h),(x+18,h)],white,8)
            dot(x,h,13,white,4)
        box(0,49+y,87,74,25,c)
        box(0,67+y,49,21,10,white,3)
        line([(-10,65+y),(10,65+y)],ink,3)
        h=-22+y
        if k==0:
            for s in [-1,1]:
                poly([(s*57,h-21),(s*52,h-63),(s*12,h-32)],c)
                poly([(s*49,h-29),(s*47,h-50),(s*28,h-32)],white)
        if k==1:
            line([(0,h-40),(9*sin(a),h-65)])
            dot(9*sin(a),h-65,9,gold,4)
            box(0,h,150,41,12,gold)
        if k==2:
            for s in [-1,1]:
                box(s*31,h-48,28,58,14,c)
                box(s*31,h-50,11,34,5,white,0)
        box(0,h,128,100,32 if k==1 else 45,c)
        box(0,h+5,106,68,29,ink if k==1 else white,3)
        eye=mint if k==1 else ink
        for s in [-1,1]:
            if .47<t<.53: line([(s*23-5,h),(s*23+5,h)],eye)
            else: box(s*23+3*sin(a),h,10,19,5,eye,0)
            box(s*35,h+14,13,6,3,peach,0)
        line([(-7,h+12),(0,h+17),(7,h+12)],eye,3)
        spark(-85,-56+6*sin(a),13+3*cos(a),gold)
    else:
        if name=='heart':
            poly([(4.7*16*sin(u)**3, -4.7*(13*cos(u)-5*cos(2*u)-2*cos(3*u)-cos(4*u))-8) for u in [i*pi/60 for i in range(120)]],peach)
            line([(-56,-24),(-48,-35),(-38,-39)],white,7)
        if name=='star':
            poly([(sin(i*pi/5)*(84 if i%2==0 else 44),-cos(i*pi/5)*(84 if i%2==0 else 44)) for i in range(10)],gold)
            for x in [-15,15]: box(x,-2,8,18,4,ink,0)
        if name=='chat':
            poly([(-52,21),(-58,73),(15,30)],mint)
            box(0,-8,158,105,35,mint)
            for i in [-1,0,1]: dot(i*32,-9+6*sin(a+i),9,ink)
        if name=='camera':
            box(-32,-50,52,36,9,peach)
            box(0,0,166,110,24,lilac)
            dot(0,0,41,white,4);dot(0,0,30,ink);dot(-9,-10,10,mint);dot(60,-32,7,gold,2)
        if name=='idea':
            box(0,43,43,48,13,mint)
            dot(0,-13,54,gold,4)
            line([(-13,-12),(0,6),(13,-12)]);line([(0,6),(0,38)])
            for u in [-1.4,-.78,0,.78,1.4]: line([(r*sin(u),-13-r*cos(u)) for r in [67,80+4*sin(a)]],ink,6)
        if name=='location':
            poly([(-53,2),(0,83),(53,2)],peach);dot(0,-24,59,peach,4);dot(0,-24,25,white,4)
        if name=='check':
            dot(0,0,71,mint,5);line([(-35,0),(-9,27),(37,-27)],ink,15)
        if name=='tiles':
            for i,c in enumerate([mint,gold,peach,lilac]):
                x,y=(i%2*2-1)*36,(i//2*2-1)*36
                box(x,y,65,65,11,c);spark(x,y,22,white)
        if name=='arrow':
            poly([(-82,-19),(6,-19),(6,-58),(83,0),(6,58),(6,19),(-82,19)],gold)
        if motion=='bounce': im=im.rotate(9*sin(a),Image.Resampling.BICUBIC,translate=(0,round(56*cos(a))))
        else:
            size=round(900+113*cos(2*a))
            out=Image.new('RGBA',im.size)
            out.alpha_composite(im.resize((size,size),Image.Resampling.BICUBIC),((1024-size)//2,)*2)
            im=out
    return im.resize((512,512),Image.Resampling.LANCZOS)

if __name__=='__main__':
    files=[]
    for name in actors+icons:
        for motion in (['wave','point','jump'] if name in actors else ['bounce','pulse']):
            stem=name+'-'+motion
            print(stem,flush=True)
            with sp.Popen(['ffmpeg','-v','error','-n','-f','rawvideo','-pix_fmt','rgba','-s','512x512','-r','25','-i','-','-c:v','qtrle','-pix_fmt','argb',stem+'.mov'],stdin=sp.PIPE) as p:
                for i in range(50):
                    img=frame(name,motion,i/50)
                    if i==0: img.save(stem+'.png')
                    p.stdin.write(img.tobytes())
            if p.returncode: raise RuntimeError(stem)
            files.append(stem)
    Path('index.json').write_text(json.dumps(dict(version=1,author='Cutora',source='Original procedural illustrations',fps=25,frames=50,assets=files),indent=2))
