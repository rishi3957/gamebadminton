"""Convert the supplied original FBX to a self-contained WebGL GLB.
Usage: blender -b --python export.py -- source.fbx output.glb
No external animation, model, material or image inputs.
"""
import bpy
import sys
source, target = sys.argv[sys.argv.index("--") + 1:]
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.fbx(filepath=source)
bpy.ops.export_scene.gltf(filepath=target, export_format="GLB",
                          export_animations=False, export_skins=True, export_yup=True)
