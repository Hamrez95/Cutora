"""Package only manifest-listed original assets. Never collect arbitrary library files."""
from pathlib import Path
import hashlib
import json
import shutil
import sys
import tempfile
import zipfile
from install_bundle import sha, apply, INDEX, GROUPS, verify

root = Path(sys.argv[1]).resolve(strict=True)
archive = Path(sys.argv[2])
here = Path(__file__).resolve().parent
models = root / GROUPS[0]
files = json.loads((models / "checksums.json").read_text())
expected = {GROUPS[0]+"/"+k: v for k,v in files.items()}
expected[GROUPS[0]+"/checksums.json"] = sha(models / "checksums.json")
catalogs = {}
for group in GROUPS[1:]:
    manifest = here.parent / "reel-factory" / (group+".json")
    catalogs[group+"/manifest.json"] = manifest
    for a in json.loads(manifest.read_text(encoding="utf8"))["assets"]:
        for name, digest in a.get("sources", {}).items():
            if Path(name).name != name or name in (".",".."):
                raise ValueError("Invalid generator name")
            content = (here/name).read_bytes().replace(b"\r\n", b"\n")
            if hashlib.sha256(content).hexdigest() != digest:
                raise ValueError("Review generator changes before packaging: "+name)
        expected[group+"/"+a["render"]] = a["sha256"]
        expected[group+"/"+a["thumbnail"]] = a["thumbnailHash"]
        if group=="motion01":
            expected[group+"/"+a["id"]+".webp"] = a["animationHash"]
verify(root,expected)
with zipfile.ZipFile(archive,"x",zipfile.ZIP_DEFLATED) as z:
    for name in expected:
        z.write(root/name,name)
    for name,path in catalogs.items():
        z.write(path,name)
        expected[name] = sha(path)
    z.writestr(INDEX,json.dumps(expected,indent=2))
    for name in ("install_bundle.py","README.md"):
        z.write(here/name,name)
with tempfile.TemporaryDirectory(dir=archive.parent) as tmp:
    parent = Path(tmp)
    source = parent / "source"
    with zipfile.ZipFile(archive) as z:
        assert z.testzip() is None
        z.extractall(source)
    target = apply(source,parent)
    apply(source,parent)
    extra = target / "motion3d" / "personal.txt"
    extra.write_text("untouched")
    sample = target / "motion3d" / "robot-talk.webp"
    sample.write_text("modified")
    try:
        apply(source,parent,True)
    except ValueError:
        assert sample.read_text()=="modified" and (target / "motion01/Miso-wave.mov").exists()
    else:
        raise AssertionError("Unexpected deletion")
    shutil.copyfile(source/"motion3d/robot-talk.webp",sample)
    apply(source,parent,True)
    assert extra.read_text()=="untouched" and list(extra.parent.iterdir())==[extra]
print(len(expected),sha(archive))
