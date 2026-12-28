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
assert set(proof["actions"]) == {"Nod", "Wave"}


def check_motion(scene, rig, name, start, end):
    assert abs((end-start)/scene.render.fps - 49/25) < .002
    for part in ("robot/neckRig/shell", "robot/fin1", "robot/fin-1"):
        obj = scene.objects[part]
        assert any(m.type == "ARMATURE" and m.object == rig for m in obj.modifiers)
        assert all(len(v.groups) == 1 and abs(v.groups[0].weight-1) < 1e-5
                   for v in obj.data.vertices)

        def vertices(t):
            frame = start + t*(end-start)
            scene.frame_set(int(frame), subframe=frame-int(frame))
            mesh = obj.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
            return [v.co.copy() for v in mesh.vertices]

        first = vertices(0)
        distances = []
        for t in (11/49, 24/49, 37/49, 1):
            pose = vertices(t)
            if part == "robot/fin1" and name == "Wave" and t == 24/49:
                # The fin must extend out past the shell, not into the body.
                assert max(v.x for v in pose) > max(v.x for v in first) + .09
            distances.append(max((x-y).length for x,y in zip(first,pose)))
            assert max(abs((x-first[0]).length-(y-pose[0]).length)
                       for x,y in zip(first,pose)) < 1e-4
        assert distances[-1] < .001, (name, part, distances)
        moving = part.endswith("shell") or (name == "Wave" and part == "robot/fin1")
        if moving:
            assert max(distances) > .015, (name, part, distances)
        else:
            assert max(distances) < .001, (name, part, distances)


for name in ("Nod", "Wave"):
    action = bpy.data.actions["Cutora Robot "+name]
    rig.animation_data.action = action
    check_motion(bpy.context.scene, rig, name, *action.frame_range)

for name in ("Nod", "Wave"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 25
    bpy.ops.import_scene.gltf(filepath=str(folder/("robot-"+name.lower()+".glb")))
    action, = bpy.data.actions
    rig, = [o for o in scene.objects if o.type == "ARMATURE"]
    check_motion(scene, rig, name, *action.frame_range)
    print(name+": native and GLB action identity, rigid weights and loop PASS")
