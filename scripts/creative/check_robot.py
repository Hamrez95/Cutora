"""Ensure both actions survive native save and portable GLB re-import."""
import json
import sys
from pathlib import Path
import bpy

folder = Path(sys.argv[sys.argv.index("--")+1])
proof = json.loads((folder/"robot-proof.json").read_text())
bpy.ops.wm.open_mainfile(filepath=str(folder/"robot.blend"))
rig = bpy.data.objects["Cutora_Robot_Rig"]
assert rig.type=="ARMATURE" and len(rig.data.bones)==5
for name in ("Nod","Wave"):
    assert bpy.data.actions.get("Cutora Robot "+name)
for name, row in proof["actions"].items():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(folder/("robot-"+name.lower()+".glb")))
    scene = bpy.context.scene
    actions = list(bpy.data.actions)
    assert len(actions)==1, [a.name for a in actions]
    obj = next(o for o in scene.objects if o.type=="MESH" and o.name==row["mesh"])
    assert any(m.type=="ARMATURE" for m in obj.modifiers)
    def frame(n):
        scene.frame_set(round(n))
        return [v.co.copy() for v in obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data.vertices]
    start,end=actions[0].frame_range
    a,b=frame(start),frame((start+end)/2)
    assert max((x-y).length for x,y in zip(a,b)) > .035
    assert max(abs((x-a[0]).length-(y-b[0]).length) for x,y in zip(a,b)) < 1e-4
    print(name+": native action + animated GLB reimport PASS")
