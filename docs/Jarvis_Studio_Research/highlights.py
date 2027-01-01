from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
from io import BytesIO
import subprocess,math
p=Path('/mnt/data/Jarvis_Studio_Research')
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',24)
selections={
'1000052389':[0,2.8,3.5,4,5.7,6.6,7,9.9,10.8,11.4,12.5,15.6,19.7,22,24.3,25,26,30,32.5,33,36,40,43.5,45,48.5],
'1000052391':[0,1.1,3.2,4.6,5.4,6,6.4,7.4,7.8,8.5,9.3,9.8,10.4,11,11.5,12,12.6,13.2,13.8,14.5,15.5,16.8,17.5,18.4,19.7,20.4,21.1,21.7,22,24],
'1000052394':[0,1.5,2.5,3.5,4.4,5.6,6.7,7.9,9,10,11.5,12.4,13.2,14.2,15.2,16.6,17.8,18.6,19.5,21.4,22.8,24.5,26,27.1,28,29,30.5,33.2,35],
'1000052395':[0,2,4,6.2,8.4,8.6,10,12,13.3,14,16,18.5,18.8,20,22.5,24.5,26.5,28.5,30,32,34.5,35.5,36.8,38,40,42,44]
}
for name,times in selections.items():
 cells=[]
 for tm in times:
  b=subprocess.run(['ffmpeg','-hide_banner','-loglevel','error','-ss',str(tm),'-i',f'/mnt/data/{name}.mp4','-frames:v','1','-vf','scale=300:-2','-f','image2pipe','-vcodec','mjpeg','pipe:1'],stdout=subprocess.PIPE).stdout
  try:
   im=Image.open(BytesIO(b)).convert('RGB')
  except:continue
  cells.append((tm,im))
 for page in range(math.ceil(len(cells)/15)):
  sub=cells[page*15:(page+1)*15];cols=5;w,h=300,534;lh=36;rows=math.ceil(len(sub)/cols)
  out=Image.new('RGB',(cols*w,rows*(h+lh)),(12,17,19));draw=ImageDraw.Draw(out)
  for n,(tm,im) in enumerate(sub):
   xx=(n%cols)*w; yy=(n//cols)*(h+lh);out.paste(im,(xx,yy));draw.text((xx+10,yy+h+5),f'{tm:05.1f}s',font=F,fill=(243,243,243))
  out.save(p/f'{name}_details_{page+1}.jpg',quality=88)
 print(name,len(cells))
