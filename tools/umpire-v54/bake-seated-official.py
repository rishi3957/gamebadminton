"""Bake an independently authored seated official pose from MIT Rocketbox.
Blender source FBX only. No source animation tracks, no runtime rig/IK.
Output: posed geometry JSON with world-to-court axis conversion."""
import bpy,os,json,math
from mathutils import Vector,Matrix,Quaternion
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=os.environ['ARENA_UMPIRE_FBX'])
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
obj=next(o for o in bpy.context.scene.objects if o.type=='MESH')
src={b.name:arm.matrix_world@b.head_local for b in arm.data.bones}
bones={b.name:b for b in arm.data.bones}
scale=.93;pelvis='Bip01 Pelvis';p0=src[pelvis];p1=Vector((0,.045,.12))
lean=Quaternion(Vector((1,0,0)),math.radians(3))
def torso(p):return p1+lean@((p-p0)*scale)
transforms={}
def put(name,target,q):
 transforms[name]=(target,q,src[name])
def align(name,child,target,direction):
 d=(src[child]-src[name]);q=d.normalized().rotation_difference(direction.normalized());put(name,target,q);return target+direction.normalized()*d.length*scale
# All core torso joints stay natural and upright with a modest forward lean.
for name in ['Bip01','Bip01 Pelvis','Bip01 Spine','Bip01 Spine1','Bip01 Spine2','Bip01 Neck','Bip01 Head','Bip01 L Clavicle','Bip01 R Clavicle']:
 if name in src:put(name,torso(src[name]),lean)
def basis(a,b):
 a=a.normalized();b=(b-a*b.dot(a)).normalized();c=a.cross(b).normalized()
 return Matrix((a,b,c)).transposed()
landmarks={}
for side,sgn in [('L',1),('R',-1)]:
 def n(part):return 'Bip01 '+side+' '+part
 hip=torso(src[n('Thigh')]);knee=align(n('Thigh'),n('Calf'),hip,Vector((sgn*.045,-1,-.11)))
 ankle=align(n('Calf'),n('Foot'),knee,Vector((0,.075,-1)))
 # Feet face forward, native shoe flat on the new footrest.
 put(n('Foot'),ankle,Quaternion((1,0,0,0)))
 shoulder=torso(src[n('UpperArm')]);elbow=align(n('UpperArm'),n('Forearm'),shoulder,Vector((sgn*.025,-.09,-1)))
 wrist=align(n('Forearm'),n('Hand'),elbow,Vector((-sgn*.34,-.92,-.27)))
 # Place relaxed open fingers palm-down toward the lap, preserving native
 # wrist and finger dimensions, not forcing a clenched fist.
 sourceForward=src[n('Finger2')]-src[n('Hand')];sourceSide=src[n('Finger4')]-src[n('Finger1')]
 targetForward=Vector((-sgn*.14,-1,-.22));targetSide=Vector((sgn,0,0))
 q=(basis(targetForward,targetSide)@basis(sourceForward,sourceSide).transposed()).to_quaternion()
 put(n('Hand'),wrist,q)
 landmarks[side]={'hip':list(hip),'knee':list(knee),'ankle':list(ankle),'shoulder':list(shoulder),'elbow':list(elbow),'wrist':list(wrist)}
# Resolve all facial/finger/toe bones through nearest mapped parent. Face
# is rigid under Head, fingers under Hand, preserving native surfaces.
def root(name):
 while name not in transforms:
  b=bones.get(name);name=b.parent.name if b and b.parent else pelvis
 return transforms[name]
m=obj.data;m.calc_loop_triangles();uv=m.uv_layers.active.data;mt=obj.matrix_world;nm=mt.to_3x3().inverted().transposed()
headPivot=torso(src['Bip01 Neck'])+Vector((0,0,.035))
def conv(v):return [-v.x,v.z,v.y]  # local court front -Z, right-handed
def posed(i,normal=None):
 vv=m.vertices[i];p=mt@vv.co
 q=Vector((0,0,0));total=0
 for w in vv.groups:
  if w.weight<=1e-8:continue
  tar,rot,orig=root(obj.vertex_groups[w.group].name)
  delta=rot@(nm@normal) if normal is not None else tar+rot@((p-orig)*scale)
  total+=w.weight;q+=delta*w.weight
 if total<=1e-8:q=lean@(nm@normal) if normal is not None else torso(p)
 else:q/=total
 return q.normalized() if normal is not None else q
parts=[]
for mi,material in enumerate(m.materials):
 verts=[];idx=[];lut={};isHead=mi!=0
 for t in m.loop_triangles:
  if m.polygons[t.polygon_index].material_index!=mi:continue
  for li in t.loops:
   l=m.loops[li];p=posed(l.vertex_index);n=posed(l.vertex_index,m.corner_normals[li].vector);u=uv[li].uv
   k=(l.vertex_index,round(u.x,7),round(u.y,7),tuple(round(x,6)for x in n))
   if k not in lut:
    lut[k]=len(verts);verts.append({'p':conv(p-headPivot if isHead else p),'n':conv(n),'uv':[u.x,1-u.y]})
   idx.append(lut[k])
 parts.append({'material':material.name,'head':isHead,'vertices':verts,'indices':idx})
bounds=[posed(i) for i in range(len(m.vertices))]
report={'parts':parts,'headPivot':conv(headPivot),'landmarks':landmarks,'bounds':[[min(conv(p)[a]for p in bounds),max(conv(p)[a]for p in bounds)] for a in range(3)],'scale':scale}
json.dump(report,open(os.environ['ARENA_UMPIRE_JSON'],'w'))
print('PARTS',[(p['material'],len(p['vertices']),len(p['indices'])//3)for p in parts])
print('BOUNDS',report['bounds'],'headPivot',report['headPivot'],'landmarks',landmarks)
