"""Generate original, silent illustrative style reels. Requires Pillow and FFmpeg.
These fixed samples illustrate the preset, not a render of the user's footage.
"""
from pathlib import Path
import math
import subprocess
from PIL import Image, ImageDraw, ImageEnhance

OUT = Path(__file__).resolve().parents[2] / 'src/renderer/assets/style-samples'
W,H,FPS = 360,640,25
# Shot lengths sum to six seconds. Fade matches the editor's short black fades.
STYLES = {
    'natural': ([50,50,50], False, (1,1,1)),
    'cinematic': ([65,50,35], True, (.91,.98,1.08)),
    'dynamic': ([25,25,25,25,25,25], False, (1.04,1.02,1.04)),
    'warm': ([50,50,50], True, (1.10,1.01,.92)),
}

def frame(scene, progress, style):
    # Original geometric interior: perspective tile grid, window, sample tiles.
    scale=2
    im=Image.new('RGB',(W*scale,H*scale),'#17283a')
    d=ImageDraw.Draw(im)
    def poly(points,c): d.polygon([(int(x*scale),int(y*scale)) for x,y in points],fill=c)
    def rect(box,c): d.rectangle(tuple(int(v*scale) for v in box),fill=c)
    poly([(0,0),(360,0),(360,380),(0,438)],'#537586')
    poly([(0,438),(360,380),(360,640),(0,640)],'#b9a48d')
    rect((35,63,149,264),'#263e50')
    rect((41,69,143,258),'#a6d6df')
    poly([(41,202),(90,147),(143,193),(143,258),(41,258)],'#73a5a9')
    rect((88,69,93,258),'#34586a')
    for row in range(7):
        y=280+row*23
        for col in range(8):
            x=col*48-15
            rect((x,y,x+46,y+21), ['#7698a3','#688b99','#81a0a9'][(row+col)%3])
    for n in range(10):
        x=n*48-50
        poly([(175+(x-175)*.45,409),(175+(x-175)*.45+1,409),(x+2,640),(x,640)],'#897967')
    for y in (450,480,520,570,632):
        poly([(0,y),(360,y-35),(360,y-32),(0,y+3)],'#897967')
    # Tile display in foreground, with a different framing per shot.
    poly([(205,361),(323,344),(333,472),(216,491)],'#314c60')
    poly([(210,357),(318,342),(326,462),(219,479)],'#e4c59f')
    for k in range(4):
        x=222+k*24
        poly([(x,370-k*3),(x+19,367-k*3),(x+24,426-k*3),(x+5,430-k*3)],'#b18b67')
    zoom=1.04+0.12*progress+(scene%3)*.035
    cw,ch=int(W*scale/zoom),int(H*scale/zoom)
    cx=int((W*scale-cw)*(.2+.3*(scene%3)))
    cy=int((H*scale-ch)*.48)
    im=im.crop((cx,cy,cx+cw,cy+ch)).resize((W,H),Image.Resampling.LANCZOS)
    r,g,b=STYLES[style][2]
    chans=im.split()
    im=Image.merge('RGB',tuple(ch.point(lambda v,f=f:min(255,int(v*f))) for ch,f in zip(chans,(r,g,b))))
    return im

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    for name,(lengths,fade,_) in STYLES.items():
        dest=OUT/(name+'.webm')
        cmd=['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s',f'{W}x{H}','-r',str(FPS),'-i','-',
             '-an','-c:v','libvpx-vp9','-b:v','0','-crf','35','-deadline','good','-cpu-used','4','-row-mt','1','-pix_fmt','yuv420p',str(dest)]
        proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
        try:
            for scene,length in enumerate(lengths):
                for i in range(length):
                    im=frame(scene,i/max(1,length-1),name)
                    if fade:
                        factor=min(1,(i+1)/4,(length-i)/4)
                        im=ImageEnhance.Brightness(im).enhance(factor)
                    proc.stdin.write(im.tobytes())
        finally:
            proc.stdin.close()
        if proc.wait()!=0: raise RuntimeError('FFmpeg failed')
        subprocess.run(['ffmpeg','-v','error','-ss','0.6','-i',str(dest),'-frames:v','1',
                        '-vf','scale=180:320','-q:v','3','-y',str(dest.with_suffix('.jpg'))],check=True)
        print(dest.name, dest.stat().st_size)
if __name__=='__main__': main()
