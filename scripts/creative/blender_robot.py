"""Editable mechanical robot rig and independently reusable actions."""
import json
import sys
from pathlib import Path

import bpy
from mathutils import Euler, Matrix, Vector

sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender_rig import C, source, material, skinned


def build(dest):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    data = source("robot")
    nodes = data["model"]["nodes"]
    world = {}
    for n in nodes:
        # Extend the paddles below the oversized visor. Keep the existing
        # rigid motion pack geometry untouched.
        if n["id"] in ("robot/fin1", "robot/fin-1"):
            n["p"][1] = -.49
            n["s"][1] = .29
        local = Matrix.Translation(n["p"]) @ Euler(n["r"], "XYZ").to_matrix().to_4x4()
        world[n["id"]] = world.get(n["parent"], Matrix.Identity(4)) @ local
    point = lambda name, p=(0, 0, 0): C @ (world[name] @ Vector(p))
    scene = bpy.context.scene
    scene.name = "Cutora mechanical robot"
    scene.render.fps = 25
    scene.frame_start, scene.frame_end = 1, 50
    rig = bpy.data.objects.new("Cutora_Robot_Rig", bpy.data.armatures.new("Cutora_Robot"))
    scene.collection.objects.link(rig)
    rig.show_in_front = True
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, h, t, parent=None, deform=True):
        b = rig.data.edit_bones.new(name)
        b.head, b.tail = h, t
        b.use_deform = deform
        if parent:
            b.parent = rig.data.edit_bones[parent]
        return b

    bone("root", point("robot",(0,-.64,0)), point("robot",(0,-.49,0)), deform=False)
    bone("body", point("robot",(0,-.49,0)), point("robot",(0,.11,0)), "root")
    bone("head", point("robot/neckRig"), point("robot/neckRig",(0,.45,0)), "body")
    for h, side in ((-1,"R"),(1,"L")):
        name = "robot/fin"+str(h)
        # Pivot on the upper edge where the fin joins the shell.
        bone("fin."+side, point(name,(0,.20,0)), point(name,(0,-.18,0)), "body")
    bpy.ops.object.mode_set(mode="OBJECT")

    for n in nodes:
        if not n["kind"]:
            continue
        name = n["id"]
        attach = ("head" if name.startswith("robot/neckRig/") else
                  "fin.L" if name == "robot/fin1" else
                  "fin.R" if name == "robot/fin-1" else "body")
        g = data["geometry"][n["kind"]]
        transform = C @ world[name] @ Matrix.Diagonal((*n["s"],1))
        verts = [transform @ Vector(v) for v in g["points"]]
        # Mechanical shells and joints must remain rigid. Unlike the human
        # sleeve, blending these weights would deform the hardware.
        skinned(scene, rig, name, verts, g["faces"],
                {attach:[(i,1) for i in range(len(verts))]}, material(n["color"],n["glow"]))

    rig.animation_data_create()
    actions = {}
    poses = {
        "Nod": [(1,0,0), (12,.28,0), (25,-.17,0), (38,.2,0), (50,0,0)],
        "Wave": [(1,0,0), (12,-.08,1.23), (19,.01,.58), (26,.07,1.25), (34,-.03,.62), (40,-.08,1.12), (50,0,0)],
    }
    for act, frames in poses.items():
        a = bpy.data.actions.new("Cutora Robot "+act)
        a.use_fake_user = True
        actions[act] = a
        rig.animation_data.action = a
        for frame, head, fin in frames:
            for name in ("head", "fin.L", "fin.R"):
                pb = rig.pose.bones[name]
                pb.rotation_mode = "XYZ"
                pb.rotation_euler = (head,0,0) if name=="head" else (0,0,-fin if name=="fin.L" else 0)
                pb.keyframe_insert("rotation_euler",frame=frame,group=name)

    camera = bpy.data.objects.new("Portrait",bpy.data.cameras.new("Portrait"))
    scene.collection.objects.link(camera)
    camera.location = (1.3,-4,1.0)
    camera.rotation_euler = (Vector((0,0,-.02))-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.type, camera.data.ortho_scale = "ORTHO", 2.0
    scene.camera = camera
    scene.world = bpy.data.worlds.new("Plum")
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (.085,.055,.12,1)
    bg.inputs[1].default_value = .5
    for name, pos, color, power in (("Key",(-3,-4,4),(1,.8,.68),480),
                                       ("Fill",(3,-2,2),(.55,.7,1),280),
                                       ("Rim",(2,2,3),(1,.48,.2),450)):
        light = bpy.data.lights.new(name,"AREA")
        light.energy, light.color, light.size = power,color,3.8
        lamp = bpy.data.objects.new(name,light)
        scene.collection.objects.link(lamp)
        lamp.location = pos
        lamp.rotation_euler = (-lamp.location).to_track_quat("-Z","Y").to_euler()
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = 540,640
    scene.render.resolution_percentage = 100

    def vertices(name, frame):
        scene.frame_set(frame)
        obj = bpy.data.objects[name].evaluated_get(bpy.context.evaluated_depsgraph_get())
        return [v.co.copy() for v in obj.data.vertices]

    evidence = {}
    for act, a in actions.items():
        rig.animation_data.action = a
        name = "robot/neckRig/shell" if act=="Nod" else "robot/fin1"
        first, middle, last = (vertices(name, frame) for frame in (1,25,50))
        moved = max((x-y).length for x,y in zip(first,middle))
        # Confirm actual motion, rigid shell geometry and exact return.
        assert moved > .035 and max((x-y).length for x,y in zip(first,last)) < 1e-5
        assert max(abs((x-first[0]).length-(y-middle[0]).length) for x,y in zip(first,middle)) < 1e-5
        scene.frame_set(1)
        bpy.ops.export_scene.gltf(filepath=str(dest/("robot-"+act.lower()+".glb")),
                                 export_format="GLB", export_animations=True,
                                 export_animation_mode="SCENE", export_force_sampling=True)
        scene.frame_set(25)
        scene.render.filepath = str(dest/("robot-"+act.lower()+".png"))
        bpy.ops.render.render(write_still=True)
        evidence[act] = {"mesh":name, "displacement":moved}
    rig.animation_data.action = actions["Wave"]
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/"robot.blend"))
    (dest/"robot-proof.json").write_text(json.dumps({"blender":bpy.app.version_string,
                                                   "bones":len(rig.data.bones), "actions":evidence},indent=2))


if __name__=="__main__":
    if not bpy.app.background:
        raise RuntimeError("Run in a fresh Blender background process")
    dest = Path(sys.argv[sys.argv.index("--")+1]).resolve()
    dest.mkdir(parents=True,exist_ok=False)
    build(dest)
