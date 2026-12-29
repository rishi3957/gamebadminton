import bpy,bmesh,json,os,math
from mathutils import Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.environ['DONOR'],merge_vertices=True)
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE');o=next(o for o in bpy.context.scene.objects if o.type=='MESH')
arm.data.pose_position='REST';arm.animation_data_clear();bpy.context.view_layer.update()
print('DONOR',o.name,len(o.data.vertices),len(o.data.polygons),len(arm.data.bones),o.matrix_world)
def gl(v):return [float(v.x),float(v.z),float(-v.y)]
bones={b.name:gl(arm.matrix_world@b.head_local) for b in arm.data.bones}
# Preserve original donor geometry, rig-weight groups and UV map while
# decimating the exceptionally dense AI-source triangulation for web/mobile.
bpy.ops.object.select_all(action='DESELECT');o.select_set(True);bpy.context.view_layer.objects.active=o
# Weld duplicate geometric vertices while retaining loop UVs and skin
# data. The un-welded source has separate island borders which decimate
# differently and can introduce small cracks at the donor cuff.
bm=bmesh.new();bm.from_mesh(o.data);bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00012);bm.to_mesh(o.data);bm.free();o.data.update()
print('source welded',len(o.data.vertices),len(o.data.polygons))
mod=o.modifiers.new('OriginalDonorWebReduction','DECIMATE');mod.ratio=float(os.environ.get('DONOR_RATIO','.08'));mod.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier=mod.name);m=o.data;m.calc_loop_triangles()
print('DECIMATED',len(m.vertices),len(m.loop_triangles))
uv=m.uv_layers.active.data;verts=[];idx=[];lut={}
for t in m.loop_triangles:
 for li in t.loops:
  loop=m.loops[li];v=m.vertices[loop.vertex_index];p=o.matrix_world@v.co;n=(o.matrix_world.to_3x3().inverted().transposed()@m.corner_normals[li].vector).normalized();u=uv[li].uv
  key=(loop.vertex_index,round(u.x,6),round(u.y,6),tuple(round(x,5)for x in n))
  if key not in lut:
   lut[key]=len(verts);verts.append(dict(p=gl(p),n=gl(n),uv=[float(u.x),1-float(u.y)],w=[(o.vertex_groups[g.group].name,float(g.weight))for g in v.groups if g.weight>1e-6]))
  idx.append(lut[key])
json.dump(dict(vertices=verts,indices=idx,bones=bones),open(os.environ['DONOR_JSON'],'w'),separators=(',',':'))
# CPU visual preview of actual optimized source in rest pose.
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=10;scene.cycles.use_denoising=False
scene.render.resolution_x=560;scene.render.resolution_y=800;scene.render.resolution_percentage=100
scene.world=bpy.data.worlds.new('Ambient');scene.world.use_nodes=True;scene.world.node_tree.nodes['Background'].inputs[0].default_value=(.15,.17,.20,1);scene.world.node_tree.nodes['Background'].inputs[1].default_value=.75
def aim(o,p):o.rotation_euler=(Vector(p)-o.location).to_track_quat('-Z','Y').to_euler()
for loc,power,size in [((1,-2,2.6),130,2),((-1,-1,1.5),60,1.6),((1,1,2.4),80,1.8)]:
 bpy.ops.object.light_add(type='AREA',location=loc);ob=bpy.context.object;ob.data.energy=power;ob.data.shape='DISK';ob.data.size=size;aim(ob,(0,0,.9))
bpy.ops.object.camera_add();cam=bpy.context.object;scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=1.9
for angle in [0,75,180]:
 rad=math.radians(angle);cam.location=(3*math.sin(rad),-3*math.cos(rad),.88);aim(cam,(0,0,.87));scene.render.filepath=os.environ['DONOR_JSON']+'-'+str(angle)+'.png';bpy.ops.render.render(write_still=True)
