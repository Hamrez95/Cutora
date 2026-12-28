"""Build an additive Wave candidate in a fresh staging directory."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys

import numpy as np
from PIL import Image

frames, dest = map(Path, sys.argv[1:])
here = Path(__file__).resolve().parent
catalog = json.loads((here.parent/"reel-factory/motion3d.json").read_text(encoding="utf8"))
asset_id = "robot-rig-wave"
dest.mkdir(exist_ok=False)
movie = dest/(asset_id+".mov")
preview = dest/(asset_id+".webp")
if sorted(p.name for p in frames.glob("wave-*.png")) != [f"wave-{i:04}.png" for i in range(1,51)]:
    raise ValueError("Expected exactly frames 1 through 50")
subprocess.run(["ffmpeg","-v","error","-xerror","-n","-framerate","25","-start_number","1",
                "-i",str(frames/"wave-%04d.png"),"-c:v","qtrle","-pix_fmt","argb",str(movie)],check=True)
raw = subprocess.check_output(["ffmpeg","-v","error","-xerror","-i",str(movie),
                               "-pix_fmt","rgba","-f","rawvideo","-"])
decoded = np.frombuffer(raw,np.uint8).reshape((50,512,512,4))
for i, frame in enumerate(decoded,1):
    with Image.open(frames/f"wave-{i:04}.png") as original:
        assert original.mode == "RGBA" and np.array_equal(frame,np.asarray(original))
    alpha = frame[:,:,3]
    assert alpha.max()==255 and not (alpha[:25].any() or alpha[-25:].any()
                                   or alpha[:,:25].any() or alpha[:,-25:].any())
# A changing noise seed or a moving head alone cannot pass the fin test.
mask = decoded[:,300:430,365:,3] > 128
assert np.count_nonzero(mask[0] ^ mask[24]) > 1200
assert np.count_nonzero(mask[0] ^ mask[-1]) < 100
thumbs = [Image.fromarray(row).resize((96,96),Image.Resampling.LANCZOS) for row in decoded[::5]]
thumbs[0].save(preview,save_all=True,append_images=thumbs[1:],duration=200,loop=0,quality=83)
with Image.open(preview) as animation:
    assert animation.n_frames == 10
    for i in range(10):
        animation.seek(i)
        animation.load()
        assert animation.info["duration"] == 200
sheet = Image.new("RGB",(768,512))
for i in range(2):
    for j,k in enumerate((0,18,25)):
        tile = Image.new("RGB",(256,256),("#fff5e3","#15132b")[i])
        pose = Image.fromarray(decoded[k]).resize(tile.size,Image.Resampling.LANCZOS)
        tile.paste(pose,mask=pose.getchannel("A"))
        sheet.paste(tile,(256*j,256*i))
sheet.save(dest/"review.png")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


sources = ["scene.mjs","rig_source.mjs","mesh.mjs","blender_rig.py","blender_robot.py","render_wave.py"]
entry = dict(id=asset_id,type="3d",tags=["ربات","سلام","robot","wave"],render=movie.name,
             sha256=digest(movie),thumbnail=preview.name,thumbnailHash=digest(preview),
             source="scripts/creative/blender_robot.py",action="Cutora Robot Wave",
             sources={name:hashlib.sha256((here/name).read_bytes().replace(b"\r\n",b"\n")).hexdigest()
                      for name in sources})
catalog["assets"] = [a for a in catalog["assets"] if a["id"] != asset_id]+[entry]
(dest/"motion3d.json").write_text(json.dumps(catalog,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
print(asset_id,entry["sha256"])
