from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import subprocess,math,shutil
p=Path('/mnt/data/Jarvis_Studio_Research')
font='/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'
F=ImageFont.truetype(font,20)
for f in sorted(Path('/mnt/data').glob('100005*.mp4')):
 out=p/'frames'/f.stem;out.mkdir(parents=True,exist_ok=True)
 cmd=['ffmpeg','-hide_banner','-loglevel','error','-y','-i',str(f),'-vf','fps=1/2,scale=270:-2','-q:v','3',str(out/'%04d.jpg')]
 subprocess.run(cmd,check=True)
 files=sorted(out.glob('*.jpg'))
 w,h=270,480;labelh=28;cols=6;rows=math.ceil(len(files)/cols)
 sheet=Image.new('RGB',(cols*w,rows*(h+labelh)),(15,20,24));draw=ImageDraw.Draw(sheet)
 for j,x in enumerate(files):
  im=Image.open(x).convert('RGB');im.thumbnail((w,h))
  xx=(j%cols)*w;yy=(j//cols)*(h+labelh)
  sheet.paste(im,(xx,yy));draw.text((xx+6,yy+h+2),f'{2*j:02d}s',font=F,fill=(220,230,230))
 sheet.save(p/f'{f.stem}_overview.jpg',quality=87)
 print(f.stem,len(files),sheet.size)
