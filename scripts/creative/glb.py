"""Bake Cutora rigid node animation to glTF 2.0 without external converters."""
import json, math, struct, sys
from pathlib import Path
import numpy as np

def rotation(angles):
    x,y,z = [v/2 for v in angles]
    a,b,c = map(math.cos,(x,y,z))
    u,v,w = map(math.sin,(x,y,z))
    return [u*b*c-a*v*w,a*v*c+u*b*w,a*b*w-u*v*c,a*b*c+u*v*w]

def export(root, name, frames, geometry):
    buf=bytearray()
    doc=dict(asset=dict(version="2.0",generator="Cutora CAL 01"),scene=0,
             scenes=[dict(nodes=[])],nodes=[],meshes=[],accessors=[],bufferViews=[],materials=[])
    def array(values, dtype, size, kind):
        data=np.asarray(values,dtype=dtype).reshape((-1,size))
        assert np.isfinite(data).all()
        view=dict(buffer=0,byteOffset=len(buf),byteLength=data.nbytes)
        buf.extend(data.tobytes())
        buf.extend(bytes(-len(buf)%4))
        acc=dict(bufferView=len(doc["bufferViews"]),componentType=kind,count=len(data),
                 type={1:"SCALAR",3:"VEC3",4:"VEC4"}[size],min=data.min(0).tolist(),max=data.max(0).tolist())
        doc["bufferViews"].append(view)
        doc["accessors"].append(acc)
        return len(doc["accessors"])-1
    meshes,shapes,materials,ids={},{},{},{}
    for frame in frames:
        for n in frame["nodes"]:
            if n["id"] in ids: continue
            idx=ids[n["id"]]=len(doc["nodes"])
            node=dict(name=n["id"],translation=n["p"],rotation=rotation(n["r"]),scale=n["s"] or [1,1,1])
            doc["nodes"].append(node)
            if n["parent"]:
                doc["nodes"][ids[n["parent"]]].setdefault("children",[]).append(idx)
            else:
                doc["scenes"][0]["nodes"].append(idx)
            kind=n["kind"]
            if not kind: continue
            mat=(n["color"],n["glow"])
            if mat not in materials:
                rgb=[(v/255)**2.2 for v in bytes.fromhex(n["color"])]
                materials[mat]=len(doc["materials"])
                doc["materials"].append(dict(name=n["color"],emissiveFactor=rgb if n["glow"] else [0]*3,
                    pbrMetallicRoughness=dict(baseColorFactor=rgb+[1],roughnessFactor=.48,metallicFactor=.04)))
            if kind not in shapes:
                g=geometry[kind]
                shapes[kind]=(array(g["points"],"<f4",3,5126),array(g["faces"],"<u2",1,5123))
            if (kind,mat) not in meshes:
                pos,ind=shapes[kind]
                meshes[kind,mat]=len(doc["meshes"])
                doc["meshes"].append(dict(primitives=[dict(attributes=dict(POSITION=pos),indices=ind,material=materials[mat])]))
            node["mesh"]=meshes[kind,mat]
    if len(frames)>1:
        anim=dict(name=name,samplers=[],channels=[])
        doc["animations"]=[anim]
        timeline=array([i/25 for i in range(len(frames))],"<f4",1,5126)
        def track(idx,key,values):
            if all(v==values[0] for v in values):return
            anim["channels"].append(dict(sampler=len(anim["samplers"]),target=dict(node=idx,path=key)))
            anim["samplers"].append(dict(input=timeline,output=array(values,"<f4",len(values[0]),5126),interpolation="STEP"))
        lookup=[{n["id"]:n for n in f["nodes"]} for f in frames]
        for ident,idx in ids.items():
            node=doc["nodes"][idx]
            rows=[f.get(ident) for f in lookup]
            track(idx,"translation",[r["p"] if r else node["translation"] for r in rows])
            track(idx,"rotation",[rotation(r["r"]) if r else node["rotation"] for r in rows])
            track(idx,"scale",[(r["s"] or [1]*3) if r else [0]*3 for r in rows])
        for shot,(start,end) in enumerate([(0,75),(75,150),(150,250),(250,325),(325,375)]):
            if name.startswith("motion-") or start>=len(frames):break
            if name!="demo":
                if start: break
                end=len(frames)
            view=frames[start]["camera"]
            doc.setdefault("cameras",[]).append(dict(type="perspective",perspective=dict(
                yfov=math.radians(view[3]),znear=.05,zfar=100,aspectRatio=9/16)))
            idx=len(doc["nodes"])
            doc["scenes"][0]["nodes"].append(idx)
            doc["nodes"].append(dict(name="Shot"+str(shot+1),camera=shot,translation=view[:3]))
            track(idx,"translation",[frames[max(start,min(i,end-1))]["camera"][:3] for i in range(len(frames))])
    doc["buffers"]=[dict(byteLength=len(buf))]
    data=json.dumps(doc,separators=(',',':'),allow_nan=False).encode()
    data+=b' '*(-len(data)%4)
    header=struct.pack('<4sIIII',b'glTF',2,28+len(buf)+len(data),len(data),0x4e4f534a)
    (root/(name+".glb")).write_bytes(header+data+struct.pack('<II',len(buf),0x004e4942)+buf)

if __name__=="__main__":
    root=Path(sys.argv[1])
    read=lambda stem:json.loads((root/(stem+".json")).read_text())
    geometry=read("meshes")
    catalog=read("catalog")
    for item in catalog["cast"]+catalog["props"]+catalog["sets"]:
        export(root,item,[read(item)],geometry)
    export(root,"demo",read("demo"),geometry)
    for spot in ["yalda","renovation"]:
        if (root/(spot+".json")).exists(): export(root,spot,read(spot),geometry)
    for act in catalog["motions"]:
        export(root,"motion-"+act,read("motion-"+act),geometry)
