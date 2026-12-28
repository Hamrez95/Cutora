"""Check alpha, decode all frames and derive animated local previews."""
from pathlib import Path
import hashlib
import json
import subprocess
import sys
import numpy as np
from PIL import Image

root=Path(sys.argv[1])

for folder in ('motion01','motion3d'):
    path=root/folder
    manifest=path/('manifest.json' if folder=='motion01' else 'motion3d.json')
    data=json.loads(manifest.read_text(encoding='utf8'))
    if folder=='motion3d':
        sheet=Image.new('RGB',(768,((len(data['assets'])+3)//4)*96),'#e3deee')
    for i,asset in enumerate(data['assets']):
        file=path/asset['render']
        assert hashlib.sha256(file.read_bytes()).hexdigest()==asset['sha256']
        raw=subprocess.check_output(['ffmpeg','-v','error','-xerror','-i',str(file),
            '-pix_fmt','rgba','-f','rawvideo','-'],timeout=30)
        frames=np.frombuffer(raw,np.uint8).reshape((50,512,512,4))
        a=frames[:,:,:,3]
        assert a[:,[0,-1]].max()<4 and a[:,:,[0,-1]].max()<4,asset['id']
        assert np.all(a.max(axis=(1,2))==255) and np.any(frames[1:]!=frames[0]),asset['id']
        thumbs=[Image.fromarray(row).resize((96,96),Image.Resampling.LANCZOS) for row in frames[::5]]
        dest=path/(asset['id']+'.webp')
        thumbs[0].save(dest,save_all=True,append_images=thumbs[1:],duration=200,loop=0,quality=83)
        if folder=='motion3d':
            asset['thumbnail']=dest.name
            asset['thumbnailHash']=hashlib.sha256(dest.read_bytes()).hexdigest()
            for j,bg in enumerate(['#ffead9','#211934']):
                im=Image.new('RGB',(96,96),bg)
                im.paste(thumbs[2],mask=thumbs[2].getchannel('A'))
                sheet.paste(im,((i%4*2+j)*96,i//4*96))
    if folder=='motion3d':
        manifest.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    print(folder,len(data['assets']))
sheet.save(root/'alpha-review.png')
