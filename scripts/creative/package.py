"""Build only from a new staging folder. Do not copy library content by wildcard."""
from pathlib import Path
from install import verify,sha,install,INDEX,PACK
from tempfile import TemporaryDirectory
import zipfile
import sys
import shutil
import json

root=Path(sys.argv[1]).resolve()
source=Path(__file__).resolve().parent
items=json.loads((root/'inventory.json').read_text(encoding='utf8'))['rows']
files=['inventory.json','index.html','catalog.json','motions.json','meshes.json','mix.wav','voice.json',
       'dialog.srt','preview.mp4','final.mp4','demo.glb','demo.json']
for name in ['yalda','renovation']:
    files.extend(name+'.'+fmt for fmt in ['mp4','wav','glb','srt','json'])
for row in items:
    files.extend([row['glb'],row['preview'],row['file']+'.json'])
for name in ['install.py','blender_import.py','README.md']:
    shutil.copyfile(source/name,root/name)
    files.append(name)
expected={name:sha(root/name) for name in files}
verify(root,expected)
(root/INDEX).write_text(json.dumps(expected,indent=2),encoding='utf8')
with TemporaryDirectory() as test:
    tmp=Path(test)
    install(root,tmp)
    install(root,tmp)
    extra=tmp/PACK/'unrelated.txt'
    extra.write_text('keep')
    install(root,tmp,True)
    assert list((tmp/PACK).iterdir())==[extra]
archive=Path(sys.argv[2]) if len(sys.argv)>2 else root.parent/(PACK+'.zip')
with zipfile.ZipFile(archive,'x',zipfile.ZIP_DEFLATED) as z:
    for name in [*expected,INDEX]:
        z.write(root/name,PACK+'/'+name)
with zipfile.ZipFile(archive) as z:
    assert z.testzip() is None
print(len(files),'checked files, SHA256',sha(archive))
