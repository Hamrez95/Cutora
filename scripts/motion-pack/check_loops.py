"""Decode the actual loops and compare wrap deltas on dark and light plates."""
from pathlib import Path
import subprocess
import sys
import numpy as np
from PIL import Image
from catalog import MANIFEST, json, verify

root = Path(sys.argv[1])
pack = json.loads(MANIFEST.read_text(encoding="utf8"))
verify(root, pack)
sheet = Image.new("RGB",(576,9*96))
for i,item in enumerate(pack["assets"]):
    data = subprocess.check_output(["ffmpeg","-v","error","-xerror","-i",str(root/item["render"]),
        "-pix_fmt","rgba","-f","rawvideo","-"],timeout=30)
    pixels = np.frombuffer(data,np.uint8).reshape(50,512,512,4)
    alpha = pixels[:,:,:,3]
    assert not (alpha[:,[0,-1]].any() or alpha[:,:,[0,-1]].any())
    reduced = pixels[:,::4,::4].astype(np.float32)
    a = reduced[:,:,:,3:] / 255
    for j,bg in enumerate([26,241]):
        rgb = reduced[:,:,:,:3]*a + bg*(1-a)
        delta = np.abs(rgb-np.roll(rgb,1,axis=0)).mean(axis=(1,2,3))
        assert delta.mean()>0 and delta[0]<=1.3*delta[1:].max(), (item["id"], delta[0])
        sheet.paste(Image.fromarray(rgb[0].astype(np.uint8)).resize((96,96)), ((i%3*2+j)*96,i//3*96))
sheet.save(root.parent/"motion-qa.png")
print(len(pack["assets"]), "passed")
