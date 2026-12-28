"""Open the generated rig files in Blender and test animation after GLB roundtrip."""
import json
import sys
from pathlib import Path
import bpy

folder = Path(sys.argv[sys.argv.index("--")+1])
proof = json.loads((folder/"rig-proof.json").read_text())
assert proof["results"]
for row in proof["results"]:
    actor = row["actor"]
    bpy.ops.wm.open_mainfile(filepath=str(folder/(actor+".blend")))
    rig = bpy.data.objects["Cutora_Rig"]
    assert rig.type == "ARMATURE" and len(rig.data.bones) == 9
    for side in ("L", "R"):
        sleeve = bpy.data.objects["sleeve."+side]
        assert sleeve.modifiers["Cutora skin"].object == rig
        assert sum(len(v.groups) == 2 for v in sleeve.data.vertices) >= 48
        assert rig.pose.bones["forearm."+side].constraints["Hand reach"].subtarget == "hand_ik."+side

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(folder/(actor+".glb")))
    scene = bpy.context.scene
    rigs = [o for o in scene.objects if o.type == "ARMATURE"]
    assert len(rigs) == 1
    sleeves = [o for o in scene.objects if o.type == "MESH" and o.name.startswith("sleeve.L")]
    assert len(sleeves) == 1
    sleeve = sleeves[0]
    assert any(m.type == "ARMATURE" and m.object == rigs[0] for m in sleeve.modifiers)
    assert sum(len(v.groups) >= 2 for v in sleeve.data.vertices) >= 48
    assert all(abs(sum(g.weight for g in v.groups)-1)<1e-4 for v in sleeve.data.vertices)
    # glTF uses seconds; import into Blender's default 24 fps scene, so choose
    # midpoint and last frame from the imported action instead of assuming 25.
    assert rigs[0].animation_data
    actions = list(bpy.data.actions)
    assert actions
    start, end = min(a.frame_range[0] for a in actions), max(a.frame_range[1] for a in actions)
    def positions(frame):
        scene.frame_set(int(frame))
        ob = sleeve.evaluated_get(bpy.context.evaluated_depsgraph_get())
        return [v.co.copy() for v in ob.data.vertices]
    first = positions(round(start))
    middle = positions(round((start+end)/2))
    moved = max((x-y).length for x,y in zip(first,middle))
    assert moved > .15, moved
    # A rigid translation also passes a displacement-only check.
    assert max(abs((x-first[0]).length-(y-middle[0]).length)
               for x,y in zip(first,middle)) > .01
    scene.frame_set(int(end), subframe=end-int(end))
    last = sleeve.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    assert max((v.co-x).length for v,x in zip(last.vertices,first)) < .003
    print(f"{actor}: editable Blender rig, skin weights and animated GLB reimport PASS ({moved:.3f})")
