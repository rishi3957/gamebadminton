import bpy, math, os,json
from mathutils import Vector
P=os.path.dirname(__file__)
source=next(p for p in [P+'/human-base-meshes-bundle-v1.4.1/human_base_meshes_bundle.blend'] if os.path.exists(p))
bpy.ops.wm.read_factory_settings(use_empty=True)
names=['GEO-body_female_realistic','GEO-body_female_realistic.eye.L','GEO-body_female_realistic.eye.R']
with bpy.data.libraries.load(source,link=False) as (src,dst):dst.objects=names
obs=[]
for o in dst.objects:
 bpy.context.collection.objects.link(o);obs.append(o)
body=obs[0];bpy.context.view_layer.update();center=body.matrix_world.translation.copy();matrices={o.name:o.matrix_world.copy() for o in obs}
# apply object transforms into centered world space; keep one multires level
for o in obs:
 w=matrices[o.name];w.translation-=center;o.parent=None;o.matrix_world=w
 bpy.context.view_layer.objects.active=o;o.select_set(True)
 for m in list(o.modifiers):
  if m.type=='MULTIRES':m.levels=1;m.sculpt_levels=1;m.render_levels=1;bpy.ops.object.modifier_apply(modifier=m.name)
  else:bpy.ops.object.modifier_apply(modifier=m.name)
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);o.select_set(False)
 print('OBJ',o.name,len(o.data.vertices),len(o.data.polygons),'materials',[m.name for m in o.data.materials])
 for z in [1.40,1.45,1.50,1.55,1.60,1.65]:
  vs=[v.co for v in o.data.vertices if abs(v.co.z-z)<.02]
  if vs:print(z,'x/ybounds',[(min(v[i] for v in vs),max(v[i] for v in vs)) for i in (0,1)])
bpy.ops.wm.save_as_mainfile(filepath=P+'/blender-realistic-female.blend')
