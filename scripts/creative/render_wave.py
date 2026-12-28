"""Render only the verified Wave action from the editable robot pilot."""
import bpy
import sys
from pathlib import Path

source, dest = map(lambda value: Path(value).resolve(), sys.argv[sys.argv.index("--")+1:])
bpy.ops.wm.open_mainfile(filepath=str(source/"robot.blend"))
scene = bpy.context.scene
rig = scene.objects["Cutora_Robot_Rig"]
rig.animation_data.action = bpy.data.actions["Cutora Robot Wave"]
assert tuple(rig.animation_data.action.frame_range) == (1, 50)
dest.mkdir(exist_ok=False)
scene.frame_start, scene.frame_end, scene.frame_step = 1, 50, 1
# View the waving side against empty space instead of the large visor.
from mathutils import Vector
camera = scene.camera
camera.location = (.85, -4, .18)
camera.rotation_euler = (Vector((.04, 0, -.04))-camera.location).to_track_quat("-Z", "Y").to_euler()
render = scene.render
render.resolution_x = render.resolution_y = 512
render.resolution_percentage = 100
render.fps, render.fps_base = 25, 1
render.film_transparent = True
render.image_settings.file_format = "PNG"
render.image_settings.color_mode = "RGBA"
render.image_settings.color_depth = "8"
render.filepath = str(dest/"wave-####")
render.use_overwrite = False
scene.cycles.samples = 24
scene.cycles.use_denoising = True
bpy.ops.render.render(animation=True)
