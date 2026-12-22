"""Run from Blender in a new factory session. Import the scene and bind editorial cameras."""
from pathlib import Path
import math
import sys
import bpy
from mathutils import Vector

folder = Path(sys.argv[sys.argv.index("--")+1]).resolve()
target = folder / 'Cutora.blend'
if target.exists():
    raise FileExistsError(target)
if not bpy.app.background:
    raise RuntimeError("Use a fresh --background --factory-startup process")
scene = bpy.data.scenes.new("Cutora R04")
bpy.context.window.scene = scene
scene.render.fps = 25
scene.render.resolution_x, scene.render.resolution_y = 720,1280
scene.render.resolution_percentage = 100
scene.frame_start, scene.frame_end = 0,374
scene.world = bpy.data.worlds.new("Plum")
scene.world.color = (.057,.023,.09)
bpy.ops.import_scene.gltf(filepath=str(folder/'demo.glb'))
for i,start in enumerate((0,75,150,250,325),1):
    cam = scene.objects['Shot'+str(i)]
    marker=scene.timeline_markers.new(cam.name,frame=start)
    marker.camera=cam
    if i==1:
        scene.camera=cam
for name,spot,color,power in [
    ('Key',(-4,-5,5),(1,.82,.62),690), ('Fill',(3,-4,2),(.56,.68,1),380),
    ('Rim',(2,1,3),(1,.39,.09),590)]:
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.energy, lamp.color, lamp.size=power,color,3.8
    obj=bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(obj)
    obj.location=spot
    obj.rotation_euler=(-Vector(spot)).to_track_quat('-Z','Y').to_euler()
editor=scene.sequence_editor_create()
strips=editor.strips if hasattr(editor,'strips') else editor.sequences
strips.new_sound('Dialogue',str(folder/'mix.wav'),1,0)
scene.frame_set(0)
bpy.ops.wm.save_as_mainfile(filepath=str(target))
