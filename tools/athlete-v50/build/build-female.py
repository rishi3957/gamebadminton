import bpy, bmesh, os,json, math
from mathutils import Vector,Matrix
import numpy as np
FEMALE_MORPHS={'gender_female':1.0,'muscle_max':.33,'weight_min':.19,'height_tall':.24,'proportions_ideal':.25,'breast_cup_min':.18,'breast_firm_max':.20,'face_jaw_width_decr':.10}
P=os.environ.get('ARENA_CC_SOURCE','/tmp/arena-athlete-research/charactercreator'); O=os.environ.get('ARENA_BUILD',os.path.dirname(__file__)); MINT=os.environ.get('ARENA_MINT',O+'/mint-original.glb')
# Freeze a fictional adult athletic male; avoid extreme hypertrophy.
MORPHS={'gender_male':1.0,'muscle_max':.50,'weight_min':.23,'height_tall':.24,'proportions_ideal':.25,'face_jaw_width_incr':.10,'face_nose_length_incr':.13,'face_nose_width_decr':.08,'face_cheekbones_incr':.16,'face_lips_incr':.08}
bpy.ops.wm.read_factory_settings(use_empty=True)
# Load the exact original Mint armature and remove only visible old geometry.
bpy.ops.import_scene.gltf(filepath=MINT)
target=next(o for o in bpy.data.objects if o.type=='ARMATURE'); target.name='ArenaRig'
if target.animation_data:target.animation_data_clear()
T={b.name:target.matrix_world@b.head_local for b in target.data.bones}
for o in list(bpy.data.objects):
 if o is not target:bpy.data.objects.remove(o,do_unlink=True)
# Source joint morphological offsets measured by original generator, y-up glTF to Z-up Blender.
spec=json.load(open(P+'/base_body.joints.json'));S={k:Vector((v[0],-v[2],v[1])) for k,v in spec['bones'].items()}
for m,w in MORPHS.items():
 for k,d in spec['morphs'].get(m,{}).items():S[k]+=w*Vector((d[0],-d[2],d[1]))
# Import each independent mesh. Every source uses identical GameEngine bone names.
source=[]
for f in ['base_body.glb','clothing_tshirt.glb','clothing_shorts.glb','clothing_shoes.glb','hair_short02.glb']:
 before=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=P+'/'+f);obs=[o for o in bpy.data.objects if o not in before]
 for o in obs:
  if o.type=='MESH' and o.name.startswith(('Body','Cloth_', 'Hair_')):source.append(o)
  elif o.type=='MESH':bpy.data.objects.remove(o,do_unlink=True)
# source bone->target mapped weighted transforms. Apply segment-axis alignment
# and longitudinal scale, preserve original muscle width / cross-section.
MAP={'Root':'Hips','pelvis':'Hips','spine_01':'Spine','spine_02':'Spine','spine_03':'Chest','neck_01':'Neck','head':'Head'}
for sd,cap in [('l','Left'),('r','Right')]:
 for k,n in [('clavicle','Chest'),('upperarm',cap+'UpperArm'),('lowerarm',cap+'LowerArm'),('hand',cap+'Hand'),('thigh',cap+'UpperLeg'),('calf',cap+'LowerLeg'),('foot',cap+'Foot'),('ball',cap+'Foot')]:MAP[k+'_'+sd]=n
for n in S:
 if n not in MAP:MAP[n]=('LeftHand' if n.endswith('_l') else 'RightHand') if any(s in n for s in ['thumb','index','middle','ring','pinky','little']) else 'Head'
print('source bones',list(S), 'map', MAP)
# Smooth axial torso mapping: preserve anatomically shaped torso over canonical
# Hips/Spine/Chest instead of dragging all ribs to individual bone heads.
# Source pelvis and shoulders span near equivalent game body height.
sh_s=(S['upperarm_l']+S['upperarm_r'])/2;sh_t=(T['LeftUpperArm']+T['RightUpperArm'])/2
# Root/pelvis vertical alignment is piecewise, spinal mapping anchored at true
# hip, shoulder and head. Map intermediate spine joints to interpolated torso.
trans={}
def direct(k,to,child=None,childto=None,axis_scale=True):
 a=S[k];b=Vector(to)
 if child is None:trans[k]=(a,b,Matrix.Identity(3));return
 u=S[child]-a; v=Vector(childto)-b
 if u.length<1e-6 or v.length<1e-6:trans[k]=(a,b,Matrix.Identity(3));return
 un=u.normalized(); q=un.rotation_difference(v.normalized()).to_matrix();factor=v.length/u.length if axis_scale else 1
 scale=Matrix.Identity(3)+Matrix([[un[i]*un[j]*(factor-1) for j in range(3)] for i in range(3)])
 trans[k]=(a,b,q@scale)
def torso_anchor(p):
 # Retain chest/waist shaping, narrow skeletal attachment shift with height.
 h=(p.z-S['pelvis'].z)/(sh_s.z-S['pelvis'].z);h=max(0,min(1,h));return p+(T['Hips']-S['pelvis'])*(1-h)+(sh_t-sh_s)*h
for k in ['Root','pelvis','spine_01','spine_02','spine_03']:
 direct(k,torso_anchor(S[k]))
for k in S:
 if k.startswith('neck'): direct(k,T['Neck'])
 if k=='head':direct(k,T['Head'])
for sd,cap in [('l','Left'),('r','Right')]:
 # translate clavicle toward canonical shoulder, preserve chest side seam.
 c='clavicle_'+sd; u='upperarm_'+sd; l='lowerarm_'+sd; hand='hand_'+sd
 direct(c,torso_anchor(S[c]),u,T[cap+'UpperArm'])
 direct(u,T[cap+'UpperArm'],l,T[cap+'LowerArm'])
 direct(l,T[cap+'LowerArm'],hand,T[cap+'Hand'])
 # Hand/palm longitudinal direction from forearm to hand stays anatomically
 # aligned. Keep finger contours instead of collapsing fingers to a point.
 prev=trans[l]; trans[hand]=(S[hand],T[cap+'Hand'],prev[2])
 th='thigh_'+sd; ca='calf_'+sd; fo='foot_'+sd; ba='ball_'+sd
 direct(th,T[cap+'UpperLeg'],ca,T[cap+'LowerLeg']);direct(ca,T[cap+'LowerLeg'],fo,T[cap+'Foot']);direct(fo,T[cap+'Foot'])
 trans[ba]=trans[fo]
for k in S:
 if k not in trans:
  dest=MAP[k]
  if dest in ['LeftHand','RightHand']: trans[k]=trans['hand_'+('l' if dest=='LeftHand' else 'r')]
  else: trans[k]=trans['head']
# Native anatomical fingers: preserve the original CC0 source mesh,
# nails, knuckle topology and UVs. Pose each source phalanx in a calibrated
# handle-concentric arc before collapsing to the unchanged 17-bone rig.
wr=S['hand_r']; A=(S['middle_01_r']-wr).normalized();B=S['index_01_r']-S['pinky_01_r'];B=(B-A*B.dot(A)).normalized();C=A.cross(B).normalized()
gM=trans['hand_r'][2];gA=(gM@A).normalized();gB=(gM@B).normalized();gC=gA.cross(gB).normalized();gA=gB.cross(gC).normalized();frame=Matrix((gA,gB,gC)).transposed()
def gl(v):return [round(v.x,6),round(v.z,6),round(-v.y,6)]
print('V48 GripFrame',gl(gA),gl(gB),gl(gC))
def srclocal(q):return frame.transposed()@(gM@(q-wr))
def polar(r,y,t):return Vector((r*math.cos(t),y,r*math.sin(t)))
digitmaps={};anchors=[]
# A natural racket grip is diagonal through the palm, not four long
# identical tubes. Original native phalanx lengths determine each arc.
for digit,y,theta,r in [('index',.109,.48,.036),('middle',.087,.54,.036),('ring',.067,.58,.037),('pinky',.047,.63,.036)]:
 keys=[f'{digit}_{i:02}_r' for i in range(1,4)]
 old=[srclocal(S[k]) for k in keys]
 old.append(old[-1]+(old[-1]-old[-2])*.92)
 desired=[];ang=theta
 for i in range(4):
  desired.append(polar(r,y+.003*math.sin(ang-theta),ang))
  if i<3:
   length=(old[i+1]-old[i]).length;ang+=2*math.asin(min(.95,length/(2*r)))
 anchors.append((old[0],desired[0]))
 for i,k in enumerate(keys):
  u=old[i+1]-old[i];v=desired[i+1]-desired[i];R=u.normalized().rotation_difference(v.normalized()).to_matrix();digitmaps[k]=(old[i],desired[i],R)
 print('digit',digit,'old',[[round(v,3) for v in q] for q in old],'new',[[round(v,3) for v in q] for q in desired])
# Opposing thumb on index side (distinct nail/skin and articulated pad).
keys=[f'thumb_{i:02}_r' for i in range(1,4)];old=[srclocal(S[k]) for k in keys];old.append(old[-1]+(old[-1]-old[-2])*.80)
desired=[polar(.043,.064,.20),polar(.041,.088,-.25),polar(.037,.112,-.92),polar(.036,.123,-1.46)]
anchors.append((old[0],desired[0]))
for i,k in enumerate(keys):
 u=old[i+1]-old[i];v=desired[i+1]-desired[i];digitmaps[k]=(old[i],desired[i],u.normalized().rotation_difference(v.normalized()).to_matrix())
# Map palm anatomy smoothly from real wrist to all target MCP knuckles.
# Thin dorsal/palmar thickness preserved by an explicit normal calibration.
pairs=[(Vector((0,0,0)),Vector((0,0,0)))]+anchors
for a,b in anchors[:4]:
 pairs.append((a+Vector((0,0,.016)),b+Vector((-math.sin(.54)*.016,0,math.cos(.54)*.016))))
 pairs.append((a-Vector((0,0,.016)),b-Vector((-math.sin(.54)*.016,0,math.cos(.54)*.016))))
D=np.array([[*q,1] for q,_ in pairs]);Y=np.array([list(p) for _,p in pairs]);aff=np.linalg.lstsq(D,Y,rcond=None)[0]
def hand_shape(q,k):
 local=srclocal(q)
 if k in digitmaps:
  old,new,R=digitmaps[k];chosen=new+R@(local-old)
 else:
  chosen=Vector(np.array([*local,1])@aff)
  # Preserve proximal actual forearm cross-section; only bend distal palm.
  d=max(0,min(1,(local.x-.008)/.050));d=d*d*(3-2*d)
  chosen=local.lerp(chosen,d)
  dorsal=Vector((math.cos(.54),0,math.sin(.54)));need=.032-chosen.dot(dorsal)
  t=max(0,min(1,(chosen.y-.028)/.015));t=t*t*(3-2*t)
  if need>0:chosen+=dorsal*need*t
 return T['RightHand']+frame@chosen
# Opposite hand relaxed anatomical curve, not a flat paddle or fist.
leftcurl={};wl=S['hand_l'];al=(S['middle_01_l']-wl).normalized();bl=S['index_01_l']-S['pinky_01_l'];bl=(bl-al*bl.dot(al)).normalized()
for digit,amounts in {'index':(25,42,22),'middle':(15,25,14),'ring':(18,28,16),'pinky':(20,31,17)}.items():
 parent=Matrix.Identity(3);oldParent=wl;newParent=wl
 for i,angle in enumerate(amounts,1):
  key=f'{digit}_{i:02}_l';old=S[key];pos=newParent+parent@(old-oldParent)
  R=parent@Matrix.Rotation(math.radians(angle),3,-bl);leftcurl[key]=(old,pos,R);oldParent=old;newParent=pos;parent=R
# Native left thumb opposition: solve three source phalanx lengths
# towards the naturally curved index fingertip, leaving a small pinch gap.
ik='index_03_l';old,pos,R=leftcurl[ik];idxEnd=S[ik]+(S[ik]-S['index_02_l'])*.84;idxTip=pos+R@(idxEnd-old)
tkeys=[f'thumb_{i:02}_l' for i in range(1,4)];oldPts=[S[k].copy() for k in tkeys];oldPts.append(oldPts[-1]+(oldPts[-1]-oldPts[-2])*.82)
lengths=[(oldPts[i+1]-oldPts[i]).length for i in range(3)];targetPinch=idxTip+al.cross(bl).normalized()*.004
if (targetPinch-oldPts[0]).length>sum(lengths)*.98:targetPinch=oldPts[0]+(targetPinch-oldPts[0]).normalized()*sum(lengths)*.98
q=[x.copy() for x in oldPts]
for it in range(24):
 q[-1]=targetPinch.copy()
 for i in range(2,-1,-1):q[i]=q[i+1]+(q[i]-q[i+1]).normalized()*lengths[i]
 q[0]=oldPts[0].copy()
 for i in range(3):q[i+1]=q[i]+(q[i+1]-q[i]).normalized()*lengths[i]
for i,k in enumerate(tkeys):leftcurl[k]=(oldPts[i],q[i],(oldPts[i+1]-oldPts[i]).normalized().rotation_difference((q[i+1]-q[i]).normalized()).to_matrix())
m=trans['hand_l'][2];idxL=m@(idxTip-wl);thumbL=m@(q[-1]-wl);print('LEFT PINCH LOCAL glTF',gl((idxL+thumbL)*.5), 'tips',gl(idxL),gl(thumbL),'gap',(idxL-thumbL).length)
# Make torso/skin and source limb transform continuous through weight blend.
old_hidden=0; total_verts=0; faceUV=None; skin_uv_names=[]
for o in source:
 print('process',o.name)
 mesh=o.data; keys=mesh.shape_keys.key_blocks; basis=keys[0]
 coords=[basis.data[v.index].co.copy() for v in mesh.vertices]
 for name,w in MORPHS.items():
  if name in keys:
   k=keys[name]
   for i,co in enumerate(coords):co+=w*(k.data[i].co-basis.data[i].co)
 # Record group weights before removing shape keys.
 groups=[g.name for g in o.vertex_groups]; original_weights=[[(groups[g.group],g.weight) for g in v.groups if g.weight>1e-6] for v in mesh.vertices]
 # Female native source shape, only core / proximal limbs. Canonical male-derived exact wrist and shoe meshes remain unchanged.
 for i,co in enumerate(coords):
  ww=original_weights[i]; handW=sum(w for k,w in ww if MAP.get(k) in ('LeftHand','RightHand','LeftLowerArm','RightLowerArm'))
  lowerW=sum(w for k,w in ww if MAP.get(k) in ('LeftFoot','RightFoot','LeftLowerLeg','RightLowerLeg'))
  headW=sum(w for k,w in ww if MAP.get(k) in ('Head','Neck'));fade=max(0,1-handW-lowerW-headW);fade=fade*fade*(3-2*fade); neckFall=max(0,min(1,(1.33-co.z)/.12));fade*=neckFall*neckFall*(3-2*neckFall)
  if o.name.startswith('Cloth_shoes'):fade=0
  if fade>0:
   alt=basis.data[i].co.copy()
   for name,w in FEMALE_MORPHS.items():
    if name in keys:alt+=w*(keys[name].data[i].co-basis.data[i].co)
   alt.z=co.z;coords[i]=co.lerp(alt,fade)
 o.shape_key_clear()
 gripClear={}
 for i,v in enumerate(mesh.vertices):
  weights=original_weights[i]; q=coords[i]; out=Vector((0,0,0));wtotal=0
  for k,w in weights:
   if k not in trans:continue
   a,b,R=trans[k];qq=q
   if k in leftcurl:
    x,y,r=leftcurl[k];qq=y+r@(q-x)
   if MAP.get(k)=='RightHand':out+=w*hand_shape(q,k)
   else:out+=w*(b+R@(qq-a))
   wtotal+=w
  if wtotal>0:v.co=out/wtotal
  else: v.co=q
  if o.name=='Body' and sum(w for k,w in weights if MAP.get(k)=='RightHand')>.85:
   local=frame.transposed()@(v.co-T['RightHand']);y=(local.y*.98-.04)/.86
   if .005<y<.28:
    r=math.hypot(local.x,local.z)*.98/.86;clear=r-(.024+(.018-.024)*y/.28);k=max(weights,key=lambda p:p[1])[0];gripClear.setdefault(k,[]).append(clear)
 if gripClear:print('NATIVE GRIP CLEARANCE',[(k,len(v),sum(1 for x in v if x<-.001),round(min(v),5)) for k,v in gripClear.items()])
 # Remap weights to exact game bone names; merge small noncanonical joints.
 o.vertex_groups.clear();vg={k:o.vertex_groups.new(name=k) for k in T}
 for i,weights in enumerate(original_weights):
  merged={}
  for k,w in weights:
   nm=MAP.get(k,'Hips');merged[nm]=merged.get(nm,0)+w
  if o.name=='Body' and merged.get('RightHand',0)+merged.get('RightLowerArm',0)>.94:
   q=srclocal(coords[i]);a0=q.x;total=merged.get('RightHand',0)+merged.get('RightLowerArm',0)
   if -.045<a0<.052 and abs(q.y)<.055 and abs(q.z)<.055:
    k=max(0,min(1,(a0+.038)/.065));k=k*k*(3-2*k);merged['RightHand']=total*k;merged['RightLowerArm']=total*(1-k)
  if not merged:merged={'Hips':1}
  top=sorted(merged.items(),key=lambda t:t[1],reverse=True)[:4];s=sum(v for _,v in top)
  for k,w in top:vg[k].add([i],w/s,'REPLACE')
 # Cache actual old face UVs before replacing it with Blender Studio's
 # detailed original CC0 realistic head. Nearest triangle barycentric
 # projection transfers existing CC0 skin albedo/normal without copying a
 # proprietary face texture.
 if o.name=='Body':
  from mathutils.bvhtree import BVHTree
  mesh.calc_loop_triangles();skin_uv_names=[l.name for l in mesh.uv_layers];uvlayer=mesh.uv_layers[0]
  coords2=[v.co.copy() for v in mesh.vertices];tris=[];triuv=[]
  for tri in mesh.loop_triangles:
   if all(coords2[i].z>1.40 for i in tri.vertices):
    tris.append(tuple(tri.vertices));triuv.append(tuple(uvlayer.data[li].uv.copy() for li in tri.loops))
  faceUV=(BVHTree.FromPolygons(coords2,tris,all_triangles=True),coords2,tris,triuv)
  print('HEAD UV source',len(tris),skin_uv_names)
 # Exact source coverage mask excludes hidden body surfaces under kit. Keep
 # face-border faces where a coverage mask changes to avoid visible holes.
 if o.name=='Body' and '_CCZONE' in mesh.attributes:
  attr=mesh.attributes['_CCZONE']; hidden=(1|8|256);mask=[int(round(x.value)) for x in attr.data]
  bm=bmesh.new();bm.from_mesh(mesh);bm.verts.ensure_lookup_table();remove=[]
  # Native source phalanx meshes and nail UV stay intact; only remove
  # deformed palm web whose source hand region is distorted by shaft pivot.
  digitW=[sum(w for k,w in ww if k.endswith('_r') and any(t in k for t in ('thumb','index','middle','ring','pinky'))) for ww in original_weights]
  palmW=[sum(w for k,w in ww if MAP.get(k)=='RightHand') for ww in original_weights]
  localX=[srclocal(q).x for q in coords]
  palmCut=[palmW[i]>.52 and localX[i]>-.012 and digitW[i]<.42 for i in range(len(coords))]

  for f in bm.faces:
   if all(mask[v.index]&hidden for v in f.verts) or any(v.co.z>1.445 for v in f.verts) or (any(palmCut[v.index] for v in f.verts) and max(digitW[v.index] for v in f.verts)<.82):remove.append(f)
  old_hidden=len(remove);bmesh.ops.delete(bm,geom=remove,context='FACES');loose=[v for v in bm.verts if not v.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS');bm.to_mesh(mesh);bm.free();mesh.update()
  print('removed',old_hidden,'body triangles/face groups')
 for m in list(o.modifiers):o.modifiers.remove(m)
 o.parent=target;o.matrix_parent_inverse=Matrix.Identity(4);o.matrix_world=Matrix.Identity(4)
 am=o.modifiers.new('Arena Skin','ARMATURE');am.object=target;am.use_vertex_groups=True
 for p in mesh.polygons:p.use_smooth=True
 total_verts+=len(mesh.vertices)
 # Strip original custom attributes except UV and skinning, kept in source JSON.
 for a in list(mesh.attributes):
  if a.name.startswith('_CC'):mesh.attributes.remove(a)
# remove duplicate source rigs, import Icosphere shape widgets.
for o in list(bpy.data.objects):
 if o not in source and o is not target:bpy.data.objects.remove(o,do_unlink=True)
# Physical-looking material colors (existing texture grayscale maintains folds).
def bs(mat):return next((n for n in mat.node_tree.nodes if n.type=='BSDF_PRINCIPLED'),None)
def link_tex(mat,imagepath,kind='base'):
 b=bs(mat); tree=mat.node_tree
 if kind=='base':socket=b.inputs['Base Color']; im=bpy.data.images.load(imagepath,check_existing=True);im.colorspace_settings.name='sRGB';node=tree.nodes.new('ShaderNodeTexImage');node.image=im
 else:
  socket=b.inputs['Normal'];im=bpy.data.images.load(imagepath,check_existing=True);im.colorspace_settings.name='Non-Color';tex=tree.nodes.new('ShaderNodeTexImage');tex.image=im;node=tree.nodes.new('ShaderNodeNormalMap');node.inputs['Strength'].default_value=.60;tree.links.new(tex.outputs['Color'],node.inputs['Color'])
 for l in list(socket.links):tree.links.remove(l)
 tree.links.new(node.outputs['Color' if kind=='base' else 'Normal'],socket)
cmap={'Cloth_tshirt':('ArenaJersey',(.033,.28,.40,1),.83),'Cloth_shorts':('ArenaShorts',(.025,.035,.055,1),.91),'Cloth_shoes':('ArenaShoes',(.80,.84,.86,1),.74),'Hair_short02':('ArenaHair',(.045,.027,.020,1),.93)}
for o in source:
 for mat in o.data.materials:
  if not mat or not mat.use_nodes:continue
  b=bs(mat)
  if not b:continue
  if mat.name=='Skin':
   mat.name='ArenaSkin';link_tex(mat,P+'/skins/toigo_light_skin_male_bronze/young_lightskinned_male_diffuse_Bronze.png');link_tex(mat,P+'/skins/mindfront_aksel_skin/Aksel_Skin_NRM.png','normal');b.inputs['Roughness'].default_value=.79;b.inputs['Metallic'].default_value=0;b.inputs['Specular IOR Level'].default_value=.24
  elif mat.name in cmap:
   name,col,rough=cmap[mat.name];mat.name=name; b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=0
   # Existing grayscale texture is used as luminance modulation. Create
   # multiply node for offline preview; bake colored texture separately if GLB.
   old=next((n for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image and 'albedo' in n.image.name),None)
   if old is None:old=next((n for n in mat.node_tree.nodes if n.type=='TEX_IMAGE' and n.image),None)
   if old:
    # Blender glTF exporter recognizes MULTIPLY color factor on one texture.
    nt=mat.node_tree;mix=nt.nodes.new('ShaderNodeMixRGB');mix.blend_type='MULTIPLY';mix.inputs[0].default_value=1;mix.inputs[2].default_value=col;nt.links.new(old.outputs['Color'],mix.inputs[1]);nt.links.new(mix.outputs[0],b.inputs['Base Color'])
   else:b.inputs['Base Color'].default_value=col
  elif mat.name=='Iris':b.inputs['Base Color'].default_value=(.08,.045,.022,1)
# Genuine sculpted human head from Blender Studio CC0 realistic male
# bundle, level 1 multires, anatomical eyelids/nose/lips/ears. Rig and
# neckline remain compatible with the existing 17-joint character.
from mathutils.bvhtree import BVHTree
srcBlend=os.environ.get('ARENA_FEMALE_HEAD',os.path.abspath(os.path.join(os.path.dirname(__file__),'../upstream/blender-realistic-female.blend')))
names=['GEO-body_female_realistic','GEO-body_female_realistic.eye.L','GEO-body_female_realistic.eye.R']
with bpy.data.libraries.load(srcBlend,link=False) as (src,dst):dst.objects=names
newhead=dst.objects[0];bpy.context.collection.objects.link(newhead);newhead.name='ArenaDetailedHead'
bm=bmesh.new();bm.from_mesh(newhead.data)
rm=[f for f in bm.faces if any(v.co.z<1.315 or abs(v.co.x)>.145 or (v.co.z<1.375 and abs(v.co.x)>.072) for v in f.verts)]
bmesh.ops.delete(bm,geom=rm,context='FACES');loose=[v for v in bm.verts if not v.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS');bm.to_mesh(newhead.data);bm.free()
for v in newhead.data.vertices:v.co=Vector((v.co.x*.98,v.co.y+.0355,v.co.z+.0856))
for v in newhead.data.vertices:
 z=v.co.z;t=max(0,min(1,(1.475-z)/.047));t=t*t*(3-2*t)
 v.co.x*=1-.38*t;v.co.y=-.018+(v.co.y+.018)*(1-.34*t)
newhead.data.materials.clear();newhead.data.materials.append(next(m for m in bpy.data.materials if m.name=='ArenaSkin'))
bvh,verts,tris,uvs=faceUV
def bary(p,a,b,c):
 v=b-a;w=c-a;u=p-a;d00=v.dot(v);d01=v.dot(w);d11=w.dot(w);d20=u.dot(v);d21=u.dot(w);d=d00*d11-d01*d01
 if abs(d)<1e-12:return (1,0,0)
 y=(d11*d20-d01*d21)/d;z=(d00*d21-d01*d20)/d;return (1-y-z,y,z)
# Smooth anatomy-to-texture registration: align face landmarks through
# orthogonal shape, then nearest old skin triangle barycentric UV.
for l in list(newhead.data.uv_layers):newhead.data.uv_layers.remove(l)
uvlayers=[newhead.data.uv_layers.new(name=n) for n in skin_uv_names]
mapped=[]
for v in newhead.data.vertices:
 q=v.co.copy();hit=bvh.find_nearest(q);loc,n,i,dist=hit
 if i is None:mapped.append(Vector((.04,.96)));continue
 a,b,c=[verts[j] for j in tris[i]];w0=bary(loc,a,b,c);uv=uvs[i][0]*w0[0]+uvs[i][1]*w0[1]+uvs[i][2]*w0[2];mapped.append(uv)
for p0 in newhead.data.polygons:
 p0.use_smooth=True
 for li in p0.loop_indices:
  for l in uvlayers:l.data[li].uv=mapped[newhead.data.loops[li].vertex_index]
# Head has its own physically plausible skin colour data, sampled from
# the same licensed CC0 albedo but sanitized where differing eyelid and
# mouth topology would drag red texture outside anatomy (prior red rings).
headmat=bpy.data.materials.new('ArenaSkinHead');headmat.use_nodes=True;hb=bs(headmat);hb.inputs['Base Color'].default_value=(1,1,1,1);hb.inputs['Metallic'].default_value=0;hb.inputs['Roughness'].default_value=.77;hb.inputs['Specular IOR Level'].default_value=.26
newhead.data.materials.clear();newhead.data.materials.append(headmat)
skinimg=bpy.data.images.load(P+'/skins/toigo_light_skin_male_bronze/young_lightskinned_male_diffuse_Bronze.png',check_existing=True);w,h=skinimg.size;raw=np.empty(w*h*4,dtype=np.float32);skinimg.pixels.foreach_get(raw);tex=raw.reshape(h,w,4)
def srgb_lin(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def smooth(x):x=max(0,min(1,x));return x*x*(3-2*x)
base=np.array([.817,.565,.408]);vc=newhead.data.color_attributes.new(name='SkinTone',type='FLOAT_COLOR',domain='POINT')
for v in newhead.data.vertices:
 x,y,z=v.co;uv=mapped[v.index];ix=int((uv.x%1)*(w-1));iy=int((uv.y%1)*(h-1));sample=np.array(tex[iy,ix,:3])
 # Blender pixel buffer may already be gamma encoded for file images;
 # on this atlas typical RGB .83/.56/.4. Recover realistic skin tone.
 sample=np.clip(sample,0,1)
 nearEye=max(math.exp(-(((x-.032)/.020)**2+((z-1.620)/.018)**2)),math.exp(-(((x+.032)/.020)**2+((z-1.620)/.018)**2))) if y<-.05 else 0
 lip=math.exp(-((x/.027)**4+((z-1.552)/.005)**4)) if y<-.082 else 0
 redness=max(0,float(sample[0]-sample[1])-.24);neutralize=max(nearEye*.92,smooth(redness/.16)*.8)*(1-lip*.9)
 col=sample*.22*(1-neutralize)+base*(.78+.22*neutralize)
 # understated anatomical variation: gentle cheek warmth, darker jaw
 # hair follicles, lip contour and exact lid margin only.
 cheek=math.exp(-((abs(x)-.052)/.024)**2-((z-1.586)/.030)**2) if y<-.07 else 0
 col+=np.array([.015,-.008,-.006])*cheek
 if False:
  stubble=(.004+.009*(.5+.5*math.sin(x*713+z*491)*math.cos(z*541-x*253)))*(1-lip);col-=stubble
 if lip>.2:col=col*(1-.32*lip)+np.array([.68,.39,.33])*.32*lip
 # realistic narrow eyelid margin, not a pink orbital ring
 for cx in (-.032,.032):
  dd=math.sqrt((x-cx)**2+(y+.0862)**2+(z-1.620)**2)
  lid=math.exp(-((dd-.0122)/.0016)**2)*nearEye*.20
  col=col*(1-lid)+np.array([.67,.40,.32])*lid
 col=np.clip(col,.02,.98);vc.data[v.index].color=(*srgb_lin(col),1)
# Material node explicitly uses exported vertex color.
attr=headmat.node_tree.nodes.new('ShaderNodeVertexColor');attr.layer_name='SkinTone';headmat.node_tree.links.new(attr.outputs['Color'],hb.inputs['Base Color'])
# Original fine pore relief, subtle enough not to resemble noise or injury.
rng=np.random.default_rng(7409);N0=512;grain=rng.normal(0,.016,(N0,N0));dy,dx=np.gradient(grain);normal=np.dstack((-dx,-dy,np.ones_like(dx)));normal/=np.linalg.norm(normal,axis=2,keepdims=True)
pore=bpy.data.images.new('ArenaFacePoreOriginal',width=N0,height=N0,alpha=False);pore.colorspace_settings.name='Non-Color';vals=np.ones((N0,N0,4),dtype=np.float32);vals[:,:,:3]=normal*.5+.5;pore.pixels.foreach_set(vals.reshape(-1));pore.pack()
texnode=headmat.node_tree.nodes.new('ShaderNodeTexImage');texnode.image=pore;nm=headmat.node_tree.nodes.new('ShaderNodeNormalMap');nm.inputs['Strength'].default_value=.28;headmat.node_tree.links.new(texnode.outputs['Color'],nm.inputs['Color']);headmat.node_tree.links.new(nm.outputs['Normal'],hb.inputs['Normal'])

# New head mostly rigid Head; smooth neck blend to Neck, match collar seam.
newhead.parent=target;newhead.matrix_parent_inverse=Matrix.Identity(4);newhead.matrix_world=Matrix.Identity(4)
h=newhead.vertex_groups.new(name='Head');n=newhead.vertex_groups.new(name='Neck');c=newhead.vertex_groups.new(name='Chest')
for v in newhead.data.vertices:
 z=v.co.z;t=max(0,min(1,(z-1.49)/.07));t=t*t*(3-2*t);lower=max(0,min(1,(z-1.43)/.06));lower=lower*lower*(3-2*lower)
 if t>0:h.add([v.index],t,'REPLACE')
 if (1-t)*lower>0:n.add([v.index],(1-t)*lower,'REPLACE')
 if (1-t)*(1-lower)>0:c.add([v.index],(1-t)*(1-lower),'REPLACE')
arm=newhead.modifiers.new('Arena Skin','ARMATURE');arm.object=target;arm.use_vertex_groups=True
source.append(newhead);print('Blender CC0 new head',len(newhead.data.vertices),len(newhead.data.polygons))
# Use actual independent eyeballs and visible dark iris/pupil geometry.
def mkmat(name,color,rough=.4):
 old=bpy.data.materials.get(name)
 if old:old.name='Unused_'+name
 mat=bpy.data.materials.new(name);mat.use_nodes=True;b=bs(mat);b.inputs['Base Color'].default_value=(*color,1);b.inputs['Metallic'].default_value=0;b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=.4;return mat
eyeMat=mkmat('Eye',(.82,.84,.80),.23)
irisMat=mkmat('Iris',(.12,.045,.015),.29)
pupilMat=mkmat('Pupil',(.008,.005,.003),.25)
# Generate actual iris radial texture with fine irregular brown streaks and
# dark limbal ring, all original authored. Keep pupil black, not cloudy.
import random
random.seed(273)
N=256
img=bpy.data.images.new('ArenaIrisOriginal',width=N,height=N,alpha=False)
pixels=np.zeros((N,N,4),dtype=np.float32);yy,xx=np.mgrid[0:N,0:N];X=(xx-(N-1)/2)/(N/2);Y=(yy-(N-1)/2)/(N/2);R=np.sqrt(X*X+Y*Y);TH=np.arctan2(Y,X)
radial=.5+.22*np.sin(TH*39+R*17)+.13*np.cos(TH*71-R*28)+.11*np.sin(TH*107+R*8);radial=np.clip(radial,0,1)
limb=np.clip((1-R)/.17,0,1);inner=np.clip((R-.37)/.10,0,1);base=np.array([.24,.098,.026]);wood=np.array([.10,.05,.015]);rgb=(wood+radial[...,None]*base)*(limb[...,None]*.75+.25)*(inner[...,None]*.9+.1)
rgb[R<.36]=(.006,.004,.002);pixels[:,:,:3]=rgb;pixels[:,:,3]=1;img.pixels.foreach_set(pixels.reshape(-1));img.pack()
node=irisMat.node_tree.nodes.new('ShaderNodeTexImage');node.image=img;irisMat.node_tree.links.new(node.outputs['Color'],bs(irisMat).inputs['Base Color'])
# Eyeballs are separately skinned to Head. Iris lies 0.4mm forward of
# scleral sphere on the visible hemisphere; no z-fighting/cornea washout.
def rigid_head(o):
 o.parent=target;o.matrix_parent_inverse=Matrix.Identity(4);o.matrix_world=Matrix.Identity(4)
 g=o.vertex_groups.new(name='Head');g.add(list(range(len(o.data.vertices))),1,'REPLACE')
 am=o.modifiers.new('Arena Skin','ARMATURE');am.object=target;am.use_vertex_groups=True
 for poly in o.data.polygons:poly.use_smooth=True
 source.append(o)
for eye in dst.objects[1:]:
 bpy.context.collection.objects.link(eye)
 for v in eye.data.vertices:v.co=Vector((v.co.x*.98,v.co.y+.0355,v.co.z+.0856))
 eye.data.materials.clear();eye.data.materials.append(eyeMat)
 center=sum((v.co for v in eye.data.vertices),Vector())/len(eye.data.vertices)
 radius=max((v.co-center).length for v in eye.data.vertices)
 rigid_head(eye)
 # Use spherical visible cap; dark pupil separate inner ring with exact
 # limbal radius, realistic ~11.5mm iris diameter.
 radius=.01195;rr=.0058;segments=32;rings=7;vs=[center+Vector((0,-radius-.00045,0))];uvpts=[(.5,.5)];fs=[]
 for i in range(1,rings+1):
  r=rr*i/rings;y=-math.sqrt(radius*radius-r*r)-.00045
  for j in range(segments):
   theta=j*2*math.pi/segments;x=r*math.cos(theta);z=r*math.sin(theta);vs.append(center+Vector((x,y,z)));uvpts.append((.5+x/(2*rr),.5+z/(2*rr)))
 for j in range(segments):fs.append((0,1+j,1+(j+1)%segments))
 for i in range(rings-1):
  for j in range(segments):a=1+i*segments+j;b=1+i*segments+(j+1)%segments;fs.append((a,a+segments,b+segments,b))
 me=bpy.data.meshes.new('IrisSphericalCap');me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('IrisNative',me);bpy.context.collection.objects.link(o);me.materials.append(irisMat)
 # All UV layer names match target primary; no cloudy eye due missing UV.
 for name in skin_uv_names:
  l=me.uv_layers.new(name=name)
  for poly in me.polygons:
   for li in poly.loop_indices:l.data[li].uv=uvpts[me.loops[li].vertex_index]
 rigid_head(o)
 print('EYE center',tuple(center),'iris radius',rr)
# Natural eyebrow strands are geometry on actual new face surface; no
# floating original eyebrow card from a different head.
newhead.data.calc_loop_triangles();headVerts=[v.co.copy() for v in newhead.data.vertices];headTris=[tuple(t.vertices) for t in newhead.data.loop_triangles];headBVH=BVHTree.FromPolygons(headVerts,headTris,all_triangles=True)
browMat=mkmat('Eyebrow',(.045,.024,.014),.75)
vs=[];fs=[]
for side in [-1,1]:
 for i in range(260):
  t=i/259;x=side*(.014+.045*t);z=1.642+.009*math.sin(math.pi*t)-.004*t+random.uniform(-.0027,.0027)*(math.sin(math.pi*t)*.75+.25)
  loc,n,index,d=headBVH.ray_cast(Vector((x,-.28,z)),Vector((0,1,0)),.35)
  if loc is None:continue
  root=loc+n*.00040;ex=x+side*random.uniform(.0028,.005);ez=z+random.uniform(.0002,.0024);el,en,ei,ed=headBVH.ray_cast(Vector((ex,-.28,ez)),Vector((0,1,0)),.35);end=(el+en*.00045) if el else root+Vector((side*.0035,0,.001));w=.00043
  k=len(vs);vs.extend([root+Vector((0,0,w)),root-Vector((0,0,w)),end]);fs.append((k,k+1,k+2))
me=bpy.data.meshes.new('ArenaBrowStrands');me.from_pydata(vs,[],fs);me.update();o=bpy.data.objects.new('ArenaBrowStrands',me);bpy.context.collection.objects.link(o);me.materials.append(browMat);browMat.use_backface_culling=False;rigid_head(o)
# Original short swept athlete haircut. Use true new scalp shape as
# base; fine swept ribbons break the old hard plastic cap silhouette.
for old in list(source):
 if old.name.startswith('Hair_'):
  source.remove(old);bpy.data.objects.remove(old,do_unlink=True)
oldmat=bpy.data.materials.get('ArenaHair')
if oldmat:oldmat.name='Unused_ArenaHair'
hairMat=mkmat('ArenaHair',(.045,.027,.020),.70)
# Scalp hairline follows forehead, temple and nape; do not cover ears.
def hairline(q):
 x,y,z=q;front=smooth((-y-.012)/.095);back=smooth((y-.015)/.075)
 return 1.601+front*.066-back*.029 + .010*max(0,abs(x)-.055)/.04
scalp_faces=[];scalp_verts=[];scalp_idx={}
for f in newhead.data.polygons:
 if all(newhead.data.vertices[i].co.z>hairline(newhead.data.vertices[i].co) and not(abs(newhead.data.vertices[i].co.x)>.080 and newhead.data.vertices[i].co.z<1.645) for i in f.vertices):
  face=[]
  for i in f.vertices:
   if i not in scalp_idx:
    v=newhead.data.vertices[i];q=v.co;nh=v.normal.normalized();amount=.0025+.0055*smooth((q.z-1.63)/.098);scalp_idx[i]=len(scalp_verts);scalp_verts.append(q+nh*amount)
   face.append(scalp_idx[i])
  scalp_faces.append(tuple(face))
hairmesh=bpy.data.meshes.new('ScalpAndStrands');hairmesh.from_pydata(scalp_verts,[],scalp_faces);hairmesh.update();hairmesh.calc_loop_triangles()
# root sample area weighted across scalp; swept short locks with variable
# lengths, fine geometry, tapered tips. No floating hair at temples.
scalpBVH=BVHTree.FromPolygons([v.co for v in hairmesh.vertices],[tuple(t.vertices) for t in hairmesh.loop_triangles],all_triangles=True)
triangles=[tuple(t.vertices) for t in hairmesh.loop_triangles];weightsHair=[max(1e-8,t.area) for t in hairmesh.loop_triangles]
vs=[v.co.copy() for v in hairmesh.vertices];faces=list(scalp_faces);tone=[.70+.19*random.random() for _ in vs]
for n0 in range(1200):
 ti=random.choices(range(len(triangles)),weights=weightsHair,k=1)[0];a,b,c=[vs[i] for i in triangles[ti]];u=random.random();v0=random.random()
 if u+v0>1:u=1-u;v0=1-v0
 root=a+(b-a)*u+(c-a)*v0;hit=scalpBVH.find_nearest(root);normal=hit[1].normalized()
 flow=Vector((-.2*root.x,.96,-.16)) if root.z>1.665 else Vector((-.4*root.x,.88,.10))
 tangent=flow-normal*flow.dot(normal)
 if tangent.length<.001:tangent=normal.cross(Vector((0,0,1)))
 tangent.normalize();tangent=(tangent+normal.cross(tangent)*random.uniform(-.22,.22)).normalized()
 width=random.uniform(.00065,.00125);length=random.uniform(.012,.032)*(.72+.28*smooth((root.z-1.62)/.10));height=random.uniform(.002,.0065)
 k=len(vs);shade=.62+.38*random.random()
 for i in range(4):
  t=i/3;guess=root+tangent*length*t;loc,n1,idx,d=scalpBVH.find_nearest(guess)
  loc=loc if loc is not None else guess;n1=n1.normalized() if n1 is not None else normal;pt=loc+n1*(.0006+height*math.sin(math.pi*t));side=tangent.cross(n1).normalized();w0=width*(1-.90*t)
  vs.extend([pt-side*w0,pt+side*w0]);tone.extend([shade,shade*.94])
 for i in range(3):faces.append((k+i*2,k+i*2+1,k+i*2+3,k+i*2+2))
# Original compact athletic ponytail, attached at occipital hair cap.
def tailcenter(t):return Vector((.013*math.sin(t*2.2),.052+.105*t,1.666-.158*t*t))
def tailframe(t):return (tailcenter(min(1,t+.001))-tailcenter(max(0,t-.001))).normalized()
def tailradius(t):return (.029*(math.sin(math.pi*(.12+.88*t))**.65)+.005)*(1-.32*t)
for i in range(22):
 t=i/21;c0=tailcenter(t);tangent=tailframe(t);a=Vector((1,0,0));b=tangent.cross(a).normalized();r=tailradius(t)
 k0=len(vs)
 for j in range(18):
  ang=2*math.pi*j/18;r0=r*(1+.05*math.sin(ang*5+t*5));vs.append(c0+(a*math.cos(ang)+b*math.sin(ang))*r0);tone.append(.77+.10*math.sin(ang*3+t*4))
 if i:
  for j in range(18):faces.append((k0-18+j,k0-18+(j+1)%18,k0+(j+1)%18,k0+j))
for j in range(155):
 angle=random.uniform(0,2*math.pi);k0=len(vs);start=random.uniform(0,.18);end=random.uniform(.87,1.);shade=.67+.27*random.random()
 for i in range(10):
  t=start+(end-start)*i/9;c0=tailcenter(t);tangent=tailframe(t);a=Vector((1,0,0));b=tangent.cross(a).normalized();ang=angle+.12*math.sin(t*9+j);direction=a*math.cos(ang)+b*math.sin(ang);side=tangent.cross(direction).normalized();pt=c0+direction*(tailradius(t)+.0015);w=.0012*(1-.90*i/9)
  vs.extend([pt-side*w,pt+side*w]);tone.extend([shade,shade*.95])
 for i in range(9):faces.append((k0+i*2,k0+i*2+1,k0+i*2+3,k0+i*2+2))
me=bpy.data.meshes.new('ArenaHairCards');me.from_pydata(vs,[],faces);me.update();o=bpy.data.objects.new('ArenaHairCards',me);bpy.context.collection.objects.link(o);me.materials.append(hairMat);hairMat.use_backface_culling=False
attr=me.color_attributes.new(name='HairVariation',type='FLOAT_COLOR',domain='POINT')
for i,v0 in enumerate(tone):attr.data[i].color=(v0,v0,v0,1)
node=hairMat.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='HairVariation';hairMat.node_tree.links.new(node.outputs['Color'],bs(hairMat).inputs['Base Color'])
rigid_head(o);print('V48 original hair cards',len(me.vertices),len(me.polygons))
# Clean anatomical palm/wrist web around the native articulated digits.
# This is NOT the prior procedural tube-finger hand: all five actual
# source digits, their nails/knuckles/pads remain native mesh. Only the
# highly warped palm region is replaced by a smooth volume shaped to
# overlap the original MCP roots and unchanged wrist pivot.
palmParts=[]
def palm_mesh(name,verts,faces):
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);palmParts.append(o);return o
def palm_ball(name,center,scales,angle=0):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=center);o=bpy.context.object;o.name=name;o.scale=scales;o.rotation_euler.y=-angle
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);palmParts.append(o);return o
# Dorsal palm and thenar/hypothenar pads. Radius inner side >= actual
# handle radius; upper palm overlaps the actual native MCP skin roots.
palm_ball('NativePalmWeb',polar(.044,.079,.55),(.015,.048,.024),.55)
palm_ball('ThenarPad',polar(.046,.073,.12),(.012,.029,.018),.12)
palm_ball('HypothenarPad',polar(.043,.051,.86),(.012,.024,.018),.86)
# Narrow rounded wrist, smoothly lofted toward the palm (no hard cap).
palm_ball('WristSkinJunction',(0,0,0),(.027,.027,.024))
rings=[(-.010,0.,.021),(.003,.004,.026),(.014,.014,.025),(.025,.026,.022),(.037,.041,.0185),(.048,.044,.019),(.061,.044,.020)]
vs=[];fs=[];N=24
for y,r,rr in rings:
 center=polar(r,y,.55)
 for j in range(N):
  th=j*2*math.pi/N;vs.append(center+Vector((rr*math.cos(th),0,rr*math.sin(th))))
for i in range(len(rings)-1):
 for j in range(N):a=i*N+j;b=i*N+(j+1)%N;fs.append((a,b,b+N,a+N))
fs.append(tuple(reversed(range(N))));fs.append(tuple(range((len(rings)-1)*N,len(rings)*N)));palm_mesh('WristSoftLoft',vs,fs)
bpy.ops.object.select_all(action='DESELECT')
for o in palmParts:o.select_set(True)
bpy.context.view_layer.objects.active=palmParts[0];bpy.ops.object.join();palm=bpy.context.object;palm.name='ArenaNativePalmRepair'
palm.data.remesh_voxel_size=.00165;bpy.ops.object.voxel_remesh();sm=palm.modifiers.new('PalmSurfacePolish','SMOOTH');sm.factor=.5;sm.iterations=3;bpy.ops.object.modifier_apply(modifier=sm.name)
dec=palm.modifiers.new('PracticalPalmTopology','DECIMATE');dec.ratio=.085;bpy.ops.object.modifier_apply(modifier=dec.name)
# Uniform skin colour from same CC0 bronze source with subtle natural
# palm warmth, not wound-like UV projection. Same head color attribute.
pm=mkmat('ArenaSkinPalm',(1,1,1),.79);palm.data.materials.append(pm);attr=palm.data.color_attributes.new(name='SkinTone',type='FLOAT_COLOR',domain='POINT')
# A tiny anatomically natural wrist gradient and crease shade.
for v in palm.data.vertices:
 q=v.co.copy()
 if .041<q.y<.17:
  rad=math.hypot(q.x,q.z);minr=.0247
  if rad<minr and rad>1e-8:q.x*=minr/rad;q.z*=minr/rad
  elif rad<1e-8:q.x=minr
 warm=smooth((q.y-.012)/.075);base=np.array([.802,.552,.398]);col=base+np.array([.023,.026,.023])*warm
 # Subtle naturally lighter palmar pads and tiny skin variation.
 tone=.006*math.sin(q.x*470+q.y*580)*math.cos(q.z*510-q.y*320);col+=tone
 attr.data[v.index].color=(*srgb_lin(np.clip(col,.02,.98)),1);v.co=T['RightHand']+frame@q
node=pm.node_tree.nodes.new('ShaderNodeVertexColor');node.layer_name='SkinTone';pm.node_tree.links.new(node.outputs['Color'],bs(pm).inputs['Base Color'])
palm.parent=target;palm.matrix_parent_inverse=Matrix.Identity(4);palm.matrix_world=Matrix.Identity(4)
g=palm.vertex_groups.new(name='RightHand');g.add(list(range(len(palm.data.vertices))),1,'REPLACE');am=palm.modifiers.new('Arena Skin','ARMATURE');am.object=target
for f in palm.data.polygons:f.use_smooth=True
source.append(palm);print('V48 native palm repair',len(palm.data.vertices),len(palm.data.polygons))
# Subtle fitted sport collar and original raised shoelace detail.
# Retain garment silhouette, texture, original skin weights and calibrated
# sole position; only tighten the loose neckline and add visible lace forms.
shirt=next(o for o in source if o.name.startswith('Cloth_tshirt'))
for v in shirt.data.vertices:
 p0=v.co
 if p0.z>1.445 and abs(p0.x)<.105:
  t=smooth((p0.z-1.445)/.055)*smooth((.105-abs(p0.x))/.045);p0.x*=1-.12*t;p0.y=(p0.y-.012)*(1-.06*t)+.012
shoe=next(o for o in source if o.name.startswith('Cloth_shoes'));shoe.data.calc_loop_triangles();sverts=[v.co.copy() for v in shoe.data.vertices];stris=[tuple(t.vertices) for t in shoe.data.loop_triangles];sbvh=BVHTree.FromPolygons(sverts,stris,all_triangles=True)
laceMat=mkmat('ArenaLaces',(.80,.83,.84),.74)
laceV=[];laceF=[];laceW=[]
def lace_surface(x,y):
 loc,n,index,d=sbvh.ray_cast(Vector((x,y,.28)),Vector((0,0,-1)),.30)
 if loc is None:return None
 # raised fabric lace 1.5mm above real shoe upper.
 return loc+n*.0018,index
for side in [-1,1]:
 cx=side*.150
 for level in range(5):
  y=-.090+level*.016
  for direction in [-1,1]:
   points=[];idx=[]
   for k in range(7):
    t=k/6;x=cx+direction*(t-.5)*.039;yy=y+(t-.5)*.012
    hit=lace_surface(x,yy)
    if hit:points.append(hit[0]);idx.append(hit[1])
   if len(points)<5:continue
   base=len(laceV);rad=.00155;segments=6
   for k,p0 in enumerate(points):
    tangent=(points[min(k+1,len(points)-1)]-points[max(k-1,0)]).normalized();n=tangent.cross(Vector((0,0,1)))
    if n.length<1e-5:n=Vector((0,1,0))
    n.normalize();q=tangent.cross(n).normalized()
    tri=stris[idx[k]];nearest=min(tri,key=lambda i:(sverts[i]-p0).length);weights={shoe.vertex_groups[g.group].name:g.weight for g in shoe.data.vertices[nearest].groups}
    for j in range(segments):
     theta=j*2*math.pi/segments;laceV.append(p0+rad*(n*math.cos(theta)+q*math.sin(theta)));laceW.append(weights)
   for k in range(len(points)-1):
    for j in range(segments):a=base+k*segments+j;b=base+k*segments+(j+1)%segments;laceF.append((a,b,b+segments,a+segments))
if laceV:
 me=bpy.data.meshes.new('ArenaRaisedLaces');me.from_pydata(laceV,[],laceF);me.update();o=bpy.data.objects.new('ArenaRaisedLaces',me);bpy.context.collection.objects.link(o);me.materials.append(laceMat);o.parent=target;o.matrix_parent_inverse=Matrix.Identity(4);o.matrix_world=Matrix.Identity(4)
 groups={k:o.vertex_groups.new(name=k) for k in T}
 for i,ww in enumerate(laceW):
  for k,w0 in ww.items():
   if k in groups:groups[k].add([i],w0,'REPLACE')
 am=o.modifiers.new('Arena Skin','ARMATURE');am.object=target
 for q in me.polygons:q.use_smooth=True
 source.append(o);print('Original raised lace faces',len(laceF))
# Remove only fully covered scalp triangles, leaving a small hidden border
# under the actual hair cap. Keep ears, forehead, eye sockets, lips and nose.
bm=bmesh.new();bm.from_mesh(newhead.data);rm=[f for f in bm.faces if all(v.co.z>hairline(v.co)+.005 and not(abs(v.co.x)>.080 and v.co.z<1.645) for v in f.verts)]
bmesh.ops.delete(bm,geom=rm,context='FACES');loose=[v for v in bm.verts if not v.link_faces];bmesh.ops.delete(bm,geom=loose,context='VERTS');bm.to_mesh(newhead.data);bm.free()
# Geometry-only simplification on true detailed head, preserving small
# facial features and skin attributes. We compare against high prototype
# at the same actual camera and close-up before accepting.
bpy.ops.object.select_all(action='DESELECT');newhead.select_set(True);bpy.context.view_layer.objects.active=newhead
dec=newhead.modifiers.new('Runtime head topology','DECIMATE');dec.ratio=.62;dec.use_collapse_triangulate=True
# Apply simplification before the armature (rest pose) without modifying rig.
bpy.ops.object.modifier_move_up(modifier=dec.name);bpy.ops.object.modifier_apply(modifier=dec.name)
print('V48 optimized visible head',len(newhead.data.vertices),len(newhead.data.polygons),'hidden scalp faces removed',len(rm))

# Add 2-3 mm fabric ease at visible sleeve/shorts, using normals. Keep body
# behind garment mesh rather than painted jersey appearance.
for o in source:
 if o.name.startswith(('Cloth_tshirt','Cloth_shorts')):
  o.data.update();
  for v in o.data.vertices:v.co += v.normal*.0025
  o.data.update()
# Join all skinned meshes retaining material identity and UVs. Parent/rig one.
bpy.ops.object.select_all(action='DESELECT')
for o in source:o.select_set(True)
bpy.context.view_layer.objects.active=source[0];bpy.ops.object.join();body=bpy.context.object;body.name='ArenaAthleteV2'
print('result vertices',len(body.data.vertices),'faces',len(body.data.polygons),'materials',[x.name for x in body.data.materials])
# Persist all geometry + same rig. Animations are patched byte-for-byte from
# original source in separate conversion script, not re-exported here.
bpy.ops.object.select_all(action='DESELECT');body.select_set(True);target.select_set(True)
bpy.ops.export_scene.gltf(filepath=O+'/donor-athlete.glb',use_selection=True,export_format='GLB',export_animations=False,export_skins=True,export_morph=False,export_apply=False,export_yup=True,export_image_format='AUTO')
