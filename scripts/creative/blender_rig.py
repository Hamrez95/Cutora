"""Build editable, genuinely skinned humanoid assets from the existing CAL meshes.

Run in a fresh Blender background session with --python-exit-code 1.
No downloads, speech, models, or pre-existing asset directories are needed.
"""
import json
import math
import subprocess
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))


def source(actor):
    script = Path(__file__).with_name("rig_source.mjs")
    return json.loads(subprocess.check_output(["node", str(script), actor]))


def material(color, glow=False):
    key = color + ("-glow" if glow else "")
    m = bpy.data.materials.get(key)
    if m:
        return m
    m = bpy.data.materials.new(key)
    rgb = [(v / 255) ** 2.2 for v in bytes.fromhex(color)]
    m.diffuse_color = (*rgb, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Roughness"].default_value = .48
    if glow:
        p.inputs["Emission Color"].default_value = (*rgb, 1)
        p.inputs["Emission Strength"].default_value = .35
    return m


def skinned(scene, armature, name, verts, faces, weights, mat):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    scene.collection.objects.link(obj)
    mesh.materials.append(mat)
    for face in mesh.polygons:
        face.use_smooth = True
    for bone, values in weights.items():
        group = obj.vertex_groups.new(name=bone)
        for index, value in values:
            if value > 0:
                group.add([index], value, "REPLACE")
    obj.parent = armature
    mod = obj.modifiers.new("Cutora skin", "ARMATURE")
    mod.object = armature
    mod.use_deform_preserve_volume = True
    return obj


def sleeve(scene, rig, side, root, elbow, wrist, color):
    # A continuous 16-sided tube: the joint ring and its neighbors share
    # normalized upper-arm/forearm weights instead of two separated rigid cups.
    centers = [root.lerp(elbow, t) for t in (0, .24, .52, .78, .92)]
    centers += [elbow] + [elbow.lerp(wrist, t) for t in (.12, .28, .52, .76)]
    radii = [.138, .158, .154, .145, .143, .143, .141, .139, .136, .131]
    blends = [0, 0, 0, .05, .28, .5, .72, .95, 1, 1]
    normal = (elbow-root).cross(wrist-elbow).normalized()
    verts, faces = [], []
    weights = {"upper_arm."+side: [], "forearm."+side: []}
    seg = 16
    for i, point in enumerate(centers):
        tangent = (centers[min(i+1, 9)]-centers[max(i-1, 0)]).normalized()
        radial = normal.cross(tangent).normalized()
        for j in range(seg):
            theta = j*2*math.pi/seg
            verts.append(point + radii[i]*(math.cos(theta)*radial+math.sin(theta)*normal))
            index = len(verts)-1
            weights["upper_arm."+side].append((index, 1-blends[i]))
            weights["forearm."+side].append((index, blends[i]))
            if i:
                a = (i-1)*seg+j
                b = (i-1)*seg+(j+1)%seg
                faces.append((a, b, b+seg, a+seg))
    faces.extend((tuple(reversed(range(seg))), tuple(range(9*seg, 10*seg))))
    return skinned(scene, rig, "sleeve."+side, verts, faces, weights, material(color))


def create(actor, dest):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    data = source(actor)
    world = {}
    nodes = data["model"]["nodes"]
    for node in nodes:
        local = Matrix.Translation(node["p"]) @ Euler(node["r"], "XYZ").to_matrix().to_4x4()
        world[node["id"]] = world.get(node["parent"], Matrix.Identity(4)) @ local
    point = lambda name, p=(0,0,0): C @ (world[name] @ Vector(p))
    scene = bpy.context.scene
    scene.name = "Cutora "+actor+" rig pilot"
    scene.render.fps = 25
    scene.frame_start, scene.frame_end = 1, 50
    rig = bpy.data.objects.new("Cutora_Rig", bpy.data.armatures.new("Cutora_Humanoid"))
    scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    rig.show_in_front = True
    bpy.ops.object.mode_set(mode="EDIT")

    def bone(name, h, t, parent=None, connected=False, deform=True):
        b = rig.data.edit_bones.new(name)
        b.head, b.tail = h, t
        if parent:
            b.parent = rig.data.edit_bones[parent]
            b.use_connect = connected
        b.use_deform = deform
        return b

    bone("root", point(actor,(0,-2.36,0)), point(actor,(0,-1.7,0)), deform=False)
    bone("torso", point(actor,(0,-1.65,0)), point(actor,(0,-.55,0)), "root")
    bone("head", point(actor+"/neckRig"), point(actor+"/neckRig",(0,.65,0)), "torso")
    arms = {}
    for h, side in ((-1,"R"),(1,"L")):
        shoulder = actor+"/shoulder"+str(h)
        forearm = shoulder+"/elbow"
        start, joint, wrist = point(shoulder), point(forearm), point(forearm,(0,-.42,0))
        bone("upper_arm."+side, start, joint, "torso")
        bone("forearm."+side, joint, wrist, "upper_arm."+side, connected=True)
        bone("hand_ik."+side, wrist, wrist+Vector((0,0,.24)), "root", deform=False)
        arms[side] = (shoulder, forearm, start, joint, wrist)

    bpy.ops.object.mode_set(mode="OBJECT")
    for side in arms:
        lower = rig.pose.bones["forearm."+side]
        lower.ik_stretch = 0
        rig.pose.bones["upper_arm."+side].ik_stretch = 0
        ik = lower.constraints.new("IK")
        ik.name = "Hand reach"
        ik.target, ik.subtarget = rig, "hand_ik."+side
        ik.chain_count = 2
        ik.use_stretch = False
        ik.iterations = 128

    # Preserve the source character's color, silhouette and facial geometry.
    for node in nodes:
        if not node["kind"]:
            continue
        name = node["id"]
        attach = "head" if "/neckRig/" in name else "torso"
        replace = False
        for side, (shoulder, forearm, *_) in arms.items():
            if name in (shoulder+"/sleeve", forearm+"/cuff"):
                replace = True
            elif name.startswith(forearm+"/"):
                attach = "forearm."+side
            elif name.startswith(shoulder+"/"):
                attach = "upper_arm."+side
        if replace:
            continue
        g = data["geometry"][node["kind"]]
        transform = C @ world[name] @ Matrix.Diagonal((*node["s"], 1))
        verts = [transform @ Vector(v) for v in g["points"]]
        skinned(scene, rig, name, verts, g["faces"],
                {attach: [(i,1) for i in range(len(verts))]}, material(node["color"], node["glow"]))
    for side, (_, _, start, joint, wrist) in arms.items():
        sleeve(scene, rig, side, start, joint, wrist, "6352bd" if actor=="programmer" else "d85056")

    # An editable 2-second reach/return action with the left hand target.
    # No keyframes are baked into the sleeve vertices.
    side = "L"
    ctrl = rig.pose.bones["hand_ik."+side]
    base = ctrl.bone.matrix_local.to_3x3().inverted()
    _, _, shoulder, _, wrist = arms[side]
    # Keep the target comfortably within the combined arm lengths.
    for frame, delta in ((1,(0,0,0)), (12,(.18,-.22,.35)), (25,(.29,-.32,.48)),
                         (38,(.18,-.22,.35)), (50,(0,0,0))):
        target = wrist+Vector(delta)-shoulder
        max_len = sum(rig.data.bones[n+"."+side].length for n in ("upper_arm","forearm"))*.94
        if target.length > max_len and frame not in (1,50):
            target = target.normalized()*max_len
        ctrl.location = base @ (target+shoulder-wrist)
        ctrl.keyframe_insert("location", frame=frame)

    # Real pose acceptance: connected topology, normalized blended weights,
    # reachable IK and evaluated vertex movement. Fail the build on a no-op.
    obj = bpy.data.objects["sleeve.L"]
    counts = [sum(w.weight for w in v.groups) for v in obj.data.vertices]
    assert all(abs(n-1)<1e-5 for n in counts)
    shared = sum(len(v.groups)==2 for v in obj.data.vertices)
    assert shared >= 48 and len(obj.data.polygons) == 146
    snapshots, errors = [], []
    for frame in (1,12,25,38,50):
        scene.frame_set(frame)
        deps = bpy.context.evaluated_depsgraph_get()
        posed = rig.evaluated_get(deps)
        error = (posed.pose.bones["forearm.L"].tail-posed.pose.bones["hand_ik.L"].head).length
        errors.append(error)
        ev = obj.evaluated_get(deps)
        snapshots.append([v.co.copy() for v in ev.data.vertices])
    displacement = max((a-b).length for a,b in zip(snapshots[0], snapshots[2]))
    assert max(errors)<.025, errors
    assert displacement>.15 and max((a-b).length for a,b in zip(snapshots[0], snapshots[-1]))<.005

    # Silent image previews. Source identity is preserved, no media downloads.
    camera = bpy.data.objects.new("Portrait", bpy.data.cameras.new("Portrait"))
    scene.collection.objects.link(camera)
    camera.location = (3,-8,1.3)
    camera.rotation_euler = (Vector((0,0,-.55))-camera.location).to_track_quat("-Z","Y").to_euler()
    camera.data.type, camera.data.ortho_scale = "ORTHO", 4.55
    scene.camera = camera
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (.085,.055,.12,1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = .5
    for name, pos, color, power in (("Key",(-3,-4,4),(1,.8,.68),480),
                                       ("Fill",(3,-2,2),(.55,.7,1),280),
                                       ("Rim",(2,2,3),(1,.48,.2),450)):
        light = bpy.data.lights.new(name,"AREA")
        light.energy, light.color, light.size = power,color,4
        lamp = bpy.data.objects.new(name,light)
        scene.collection.objects.link(lamp)
        lamp.location = pos
        lamp.rotation_euler = (Vector((0,0,-.55))-lamp.location).to_track_quat("-Z","Y").to_euler()
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 48
    scene.cycles.use_denoising = False
    scene.render.resolution_x, scene.render.resolution_y = 480, 640
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.frame_set(1)
    bpy.ops.wm.save_as_mainfile(filepath=str(dest/(actor+".blend")))
    bpy.ops.export_scene.gltf(filepath=str(dest/(actor+".glb")), export_format="GLB",
                              export_animations=True, export_force_sampling=True)
    for frame in (1,25):
        scene.frame_set(frame)
        scene.render.filepath = str(dest/(actor+f"-{frame:02d}.png"))
        bpy.ops.render.render(write_still=True)
    return dict(actor=actor, bones=len(rig.data.bones), shared_vertices=shared,
                max_ik_error=max(errors), sleeve_displacement=displacement)


if __name__ == "__main__":
    if not bpy.app.background:
        raise RuntimeError("Run in a fresh Blender background process")
    args = sys.argv[sys.argv.index("--")+1:]
    dest = Path(args[0]).resolve()
    actors = args[1:] or ["programmer", "presenter"]
    if not actors or len(set(actors)) != len(actors) or set(actors)-{"programmer","presenter"}:
        raise ValueError("Choose programmer and/or presenter")
    dest.mkdir(parents=True, exist_ok=False)
    results = [create(actor, dest) for actor in actors]
    (dest/"rig-proof.json").write_text(json.dumps({"blender":bpy.app.version_string,
                                                   "results":results}, indent=2))
