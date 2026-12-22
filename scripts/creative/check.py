"""Offline structural checks. This does not certify playback in external editors."""
import hashlib
import json
from pathlib import Path
import struct
import subprocess
import sys

root=Path(sys.argv[1])
rows=json.loads((root/'inventory.json').read_text(encoding="utf8"))['rows']
assert len(set(a['id'] for a in rows))==len(rows)==38
for a in rows:
    for key,hashkey in [('glb','sha256'),('preview','previewHash')]:
        assert hashlib.sha256((root/a[key]).read_bytes()).hexdigest()==a[hashkey]
for file in root.glob('*.glb'):
    data=file.read_bytes()
    magic,version,length,n,kind=struct.unpack_from('<4sIIII',data)
    assert (magic,version,length,kind)==(b'glTF',2,len(data),0x4e4f534a)
    doc=json.loads(data[20:20+n])
    assert len(data)==28+n+doc["buffers"][0]["byteLength"]
    assert doc['meshes'] and doc['materials']
    for v in doc['bufferViews']:
        assert v['byteOffset']%4==0 and v['byteOffset']+v['byteLength']<=doc['buffers'][0]['byteLength']
    for ani in doc.get('animations',[]):
        assert ani['channels']
        for c in ani['channels']:
            assert c['target']['node']<len(doc['nodes'])
            sample=ani['samplers'][c['sampler']]
            assert doc['accessors'][sample['input']]['count']==doc['accessors'][sample['output']]['count']
for file in root.glob('*.mp4'):
    subprocess.run(['ffmpeg','-v','error','-xerror','-i',str(file),'-f','null','-'],check=True,timeout=60)
    streams=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(file)]))['streams']
    duration=2 if file.stem.startswith('motion-') else 20 if file.stem.startswith('yalda') else 15
    assert int(streams[0]['nb_frames'])==25*duration,file
    if duration>2:
        assert streams[1]['codec_type']=='audio' and abs(float(streams[1]['duration'])-duration)<.05
print('Verified',len(list(root.glob('*.glb'))),'GLB and',len(list(root.glob('*.mp4'))),'videos')

frames=json.loads((root/'demo.json').read_text())
assert len(frames)==375
def articulation(start,end,speaker):
    jaw=speaker+'/neckRig/jaw'
    return [next(n['s'][1] for n in f['nodes'] if n['id']==jaw) for f in frames[start:end]]
for start,end,speaker in [(0,75,'programmer'),(150,250,'programmer'),(250,325,'robot')]:
    values=articulation(start,end,speaker)
    assert max(values)-min(values)>.02
assert len(set(articulation(150,250,'robot')))==1
print('Speech and listener tracks passed')
