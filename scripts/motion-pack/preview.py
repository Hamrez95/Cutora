from motion import *
from PIL import ImageFont
font=ImageFont.load_default(size=16)
frames=[]
for i in range(25):
    sheet=Image.new('RGB',(660,828),'#edeaf6')
    d=ImageDraw.Draw(sheet)
    for j,name in enumerate(actors+icons):
        x=14+(j%3)*214
        y=14+(j//3)*202
        d.rounded_rectangle((x,y,x+203,y+191),20,'#ffffff')
        motion=['wave','point','jump'][j] if j<3 else ['pulse','bounce'][j%2]
        im=frame(name,motion,i/25).resize((174,174),Image.Resampling.LANCZOS)
        sheet.paste(im,(x+15,y),im)
        d.text((x+102,y+174),name.title(),font=font,fill=ink,anchor='mm')
    frames.append(sheet)
frames[2].save('preview.png')
frames[0].save('preview.gif',save_all=True,append_images=frames[1:],duration=80,loop=0)

