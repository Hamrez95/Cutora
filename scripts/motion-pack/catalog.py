"""Install the reviewed Cutora pack without replacing user files."""
from pathlib import Path
import argparse
import hashlib
import json
import shutil
import tempfile

MANIFEST = Path(__file__).resolve().parents[1] / "reel-factory" / "motion01.json"
FA = dict(zip("Miso Pico Lumi heart star chat camera idea location check tiles arrow wave point jump bounce pulse".split(),
              "میسو پیکو لومی قلب ستاره گفتگو دوربین ایده مکان تیک کاشی فلش سلام اشاره پرش جهش ضربان".split()))


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


def build(folder):
    items = []
    for stem in json.loads((folder / "index.json").read_text())["assets"]:
        name, action = stem.split("-")
        items.append(dict(id=stem, type="character" if name in ("Miso","Pico","Lumi") else "icon",
                          tags=[FA[name], FA[action], name, action], render=stem+".mov",
                          thumbnail=stem+".png", sha256=digest(folder/(stem+".mov")),
                          thumbnailHash=digest(folder/(stem+".png"))))
    return dict(schema=1, version="1.0.0", style="pastel-2d", source="scripts/motion-pack/motion.py",
                origin="https://github.com/Hamrez95/Cutora/tree/0e0213f/scripts/motion-pack",
                license=dict(author="Cutora", version="project-01", attribution=False,
                             commercial="Cutora productions", modification=True, rawRedistribution=False),
                size=[512,512], fps=25, seconds=2, anchor=[.5,.5], safeBounds=[.05,.05,.95,.95],
                rig=None, parameters=["start","end","speed","size","x","y"], assets=items)


def verify(folder, manifest):
    seen = set()
    for asset in manifest["assets"]:
        key = asset["id"]
        if key in seen:
            raise ValueError("Duplicate ID: " + key)
        seen.add(key)
        for field, checksum in [("render","sha256"), ("thumbnail","thumbnailHash")]:
            path = folder / asset[field]
            if path.resolve().parent != folder.resolve() or not path.is_file():
                raise FileNotFoundError(path)
            if digest(path) != asset[checksum]:
                raise ValueError("Checksum mismatch: " + str(path))


def install(source, target):
    manifest = json.loads(MANIFEST.read_text(encoding="utf8"))
    verify(source, manifest)
    target.mkdir(parents=True, exist_ok=True)
    dest = target / "motion01"
    if dest.exists():
        verify(dest, manifest)
        return
    with tempfile.TemporaryDirectory(dir=target) as tmp:
        stage = Path(tmp) / "motion01"
        stage.mkdir()
        for asset in manifest["assets"]:
            for key in ("render", "thumbnail"):
                shutil.copyfile(source / asset[key], stage / asset[key])
        shutil.copyfile(MANIFEST, stage / "manifest.json")
        verify(stage, manifest)
        stage.rename(dest)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    install(args.source, args.target)
