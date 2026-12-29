import bpy,json,math,os
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.environ['ARENA_ROCKET_FBX'])
o=next(o for o in bpy.context.scene.objects if o.type=='MESH');m=o.data;m.calc_loop_triangles()
iv=[i for p in m.polygons if p.material_index==1 for i in p.vertices];vv=[o.matrix_world@m.vertices[i].co for i in set(iv)]
print('head bbox',[(min(v[a]for v in vv),max(v[a]for v in vv))for a in range(3)],'vertices',len(set(iv)),'polys',sum(p.material_index==1 for p in m.polygons))
# Record native source UV/normal + per vertex pos, transformed Blender world to canonical +Y up/+Z front.
uv=m.uv_layers.active.data
verts=[];idx=[];lut={}
for t in m.loop_triangles:
 if m.polygons[t.polygon_index].material_index!=1:continue
 for li in t.loops:
  loop=m.loops[li];v=m.vertices[loop.vertex_index];p=o.matrix_world@v.co;n=(o.matrix_world.to_3x3().inverted().transposed()@m.corner_normals[li].vector).normalized()
  u=uv[li].uv
  k=(loop.vertex_index,round(u.x,7),round(u.y,7),tuple(round(x,6)for x in n))
  if k not in lut:
   lut[k]=len(verts);verts.append(dict(p=[p.x,p.z,-p.y],n=[n.x,n.z,-n.y],uv=[u.x,1-u.y],weights=[(o.vertex_groups[g.group].name,g.weight) for g in v.groups]))
  idx.append(lut[k])
json.dump(dict(vertices=verts,indices=idx),open(os.environ['ARENA_ROCKET_HEAD'],'w'))
