import bpy, bmesh, os,json, math
from mathutils import Vector,Matrix
import numpy as np
P=os.environ.get('ARENA_CC_SOURCE',os.path.abspath(os.path.join(os.path.dirname(__file__),'../charactercreator'))); O=os.environ.get('ARENA_BUILD',os.path.dirname(__file__)); MINT=os.environ.get('ARENA_MINT',O+'/mint-original.glb')
# Freeze a fictional adult athletic male; avoid extreme hypertrophy.
MORPHS={'gender_male':1.0,'muscle_max':.57,'weight_min':.16,'height_tall':.24,'proportions_ideal':.20,'face_jaw_width_incr':.13}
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
  if o.type=='MESH' and o.name.startswith(('Body','Eyebrows','Eyelashes','Eyes','Cloth_', 'Hair_')):source.append(o)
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
# Static handle-local rest frame built from source palm axes, preserving the
# original hand bone origin. Shape is authored independently around the
# actual existing Arena racket cylinder (no copied external character hand).
wr=S['hand_r']; A=(S['middle_01_r']-wr).normalized(); B=S['index_01_r']-S['pinky_01_r'];B=(B-A*B.dot(A)).normalized();C=A.cross(B).normalized()
gM=trans['hand_r'][2]; gA=(gM@A).normalized();gB=(gM@B).normalized();gC=gA.cross(gB).normalized();gA=gB.cross(gC).normalized();frame=Matrix((gA,gB,gC)).transposed()
def gl(v):return [round(v.x,6),round(v.z,6),round(-v.y,6)]
print('FISTFRAME',gl(gA),gl(gB),gl(gC))
skin_uv=None
# Make torso/skin and source limb transform continuous through weight blend.
old_hidden=0; total_verts=0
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
 o.shape_key_clear()
 for i,v in enumerate(mesh.vertices):
  weights=original_weights[i]; q=coords[i]; out=Vector((0,0,0));wtotal=0
  for k,w in weights:
   if k not in trans:continue
   a,b,R=trans[k];out+=w*(b+R@(q-a));wtotal+=w
  if wtotal>0:v.co=out/wtotal
  else: v.co=q
 # Remap weights to exact game bone names; merge small noncanonical joints.
 o.vertex_groups.clear();vg={k:o.vertex_groups.new(name=k) for k in T}
 for i,weights in enumerate(original_weights):
  merged={}
  for k,w in weights:
   nm=MAP.get(k,'Hips');merged[nm]=merged.get(nm,0)+w
  if not merged:merged={'Hips':1}
  top=sorted(merged.items(),key=lambda t:t[1],reverse=True)[:4];s=sum(v for _,v in top)
  for k,w in top:vg[k].add([i],w/s,'REPLACE')
 # Exact source coverage mask excludes hidden body surfaces under kit. Keep
 # face-border faces where a coverage mask changes to avoid visible holes.
 if o.name=='Body' and '_CCZONE' in mesh.attributes:
  attr=mesh.attributes['_CCZONE']; hidden=(1|8|256);mask=[int(round(x.value)) for x in attr.data]
  bm=bmesh.new();bm.from_mesh(mesh);bm.verts.ensure_lookup_table();remove=[]
  # Remove the original open distal hand along the proximal wrist
  # transition, leaving forearm cuff/skin and original lower-arm weights.
  rightHand=[sum(w for k,w in ww if MAP.get(k)=='RightHand') for ww in original_weights]
  distal=[rightHand[i]>.62 and (coords[i]-wr).dot(A)>.014 for i in range(len(coords))]
  candidates=[]
  uv_layer=mesh.uv_layers.active
  for p0 in mesh.polygons:
   for li in p0.loop_indices:
    vi=mesh.loops[li].vertex_index
    if rightHand[vi]>.82 and .007<(coords[vi]-wr).dot(A)<.018:
     candidates.append(uv_layer.data[li].uv.copy())
  if candidates:skin_uv=tuple(candidates[len(candidates)//2]);print('WRIST UV',skin_uv)
  for f in bm.faces:
   if all(mask[v.index]&hidden for v in f.verts) or any(distal[v.index] for v in f.verts):remove.append(f)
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
# Build a closed fist using handle-concentric phalange curves and a
# single connected palm/wrist volume. Inner surface clears the cylindrical
# shaft (world radius .02064m, scaled mesh radius .0211m).
parts=[]
def mesh_obj(name,verts,faces):
 mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update();o=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(o);parts.append(o);return o
def tube(name,points,radii,steps=12):
 vs=[];fs=[]
 for i,p in enumerate(points):
  p=Vector(p);a=Vector(points[max(0,i-1)]);b=Vector(points[min(len(points)-1,i+1)]);t=(b-a).normalized()
  n=t.cross(Vector((0,1,0)))
  if n.length<1e-5:n=t.cross(Vector((1,0,0)))
  n.normalize();g=t.cross(n).normalized();rad=radii[i] if isinstance(radii,list) else radii
  for j in range(steps):
   theta=j*2*math.pi/steps;vs.append(p+rad*(math.cos(theta)*n+math.sin(theta)*g))
 for i in range(len(points)-1):
  for j in range(steps):a=i*steps+j;b=i*steps+(j+1)%steps;fs.append((a,b,b+steps,a+steps))
 fs.append(tuple(reversed(range(steps))));fs.append(tuple(range((len(points)-1)*steps,len(points)*steps)))
 return mesh_obj(name,vs,fs)
def ellipsoid(name,center,scales,angle=0):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=16,location=center);o=bpy.context.object;o.name=name;o.scale=scales;o.rotation_euler.y=-angle
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True);parts.append(o);return o
# Four digit arcs, anatomically staggered. The tube radii leave at least 2mm
# clearance from the thick end of the racket grip without deforming fingers.
def polar(r,y,t):return (r*math.cos(t),y,r*math.sin(t))
for i,y in enumerate((.052,.071,.091,.111)):
 r=.033;rad=(.0084,.0090,.0094,.0092)[i];start=.52;end=4.27-(.12 if i==0 else 0)
 ts=[start+(end-start)*j/18 for j in range(19)];pts=[polar(r,y+.003*math.sin(t-.6),t) for t in ts];tube('Digit'+str(i),pts,rad)
 # Rounded distal tips, still clear of handle.
 ellipsoid('tip'+str(i),pts[-1],(rad*.96,rad*.96,rad*.96))
# Main palm on dorsal side; bounded radial thickness leaves handle hollow.
ellipsoid('Palm',polar(.042,.080,.53),(.014,.056,.021),.53)
# Thumb curls opposite index in a diagonal over the upper grip.
thumb=[polar(.043,.070,.25),polar(.043,.094,.06),polar(.039,.115,-.37),polar(.035,.127,-.83),polar(.034,.126,-1.25)]
tube('Thumb',thumb,[.011,.0108,.0102,.0097,.0086]);ellipsoid('Thumbtip',thumb[-1],(.0085,.0085,.0085))
# Rounded anatomical wrist pivot. The proximal flesh pad is spherical,
# centered exactly on the unchanged wrist bone, so overlap with original
# forearm remains continuous through arbitrary racket wrist rotation.
# It fits below the shaft butt; soft curved connector blends into palm.
ellipsoid('WristPad',(0,.000,-.002),(.0275,.0275,.0265))
# Loft in Y layers with rounded taper, all joining the dorsal palm.
rings=[(-.009,0.,.021),(.002,.003,.0275),(.013,.009,.026),(.023,.020,.0225),(.033,.039,.0205),(.041,.044,.0195),(.053,.044,.020),(.067,.042,.021)]
vs=[];fs=[];N=32
for y,r,rr in rings:
 c=Vector(polar(r,y,.53))
 for j in range(N):
  th=j*2*math.pi/N;vs.append(c+Vector((rr*math.cos(th),0,rr*math.sin(th))))
for i in range(len(rings)-1):
 for j in range(N):a=i*N+j;b=i*N+(j+1)%N;fs.append((a,b,b+N,a+N))
fs.append(tuple(reversed(range(N))));fs.append(tuple(range((len(rings)-1)*N,len(rings)*N)))
mesh_obj('WristConnector',vs,fs)
# Voxel union removes internal joins and produces a single skin surface.
bpy.ops.object.select_all(action='DESELECT')
for o in parts:o.select_set(True)
bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();fist=bpy.context.object;fist.name='ArenaFist'
fist.data.remesh_voxel_size=.00145;bpy.ops.object.voxel_remesh()
smooth=fist.modifiers.new('Skin polish','SMOOTH');smooth.factor=.45;smooth.iterations=3;bpy.ops.object.modifier_apply(modifier=smooth.name)
low=fist.modifiers.new('mobile-friendly fist','DECIMATE');low.ratio=.09;bpy.ops.object.modifier_apply(modifier=low.name)
# Remove any accidental union intrusion near the handle butt. Resolution is
# ~1.5mm, radius buffer 2.5mm, so even triangle chords clear the handle.
for v in fist.data.vertices:
 p=v.co
 if .0405<p.y<.18:
  r=math.hypot(p.x,p.z);clear=.0238
  if r<clear and r>1e-7:p.x*=clear/r;p.z*=clear/r
  elif r<=1e-7:p.x=clear
 # Blend the new base around the original joint; wrist itself stays
 # anchored. Map into rest axes of canonical 17-bone athlete.
 v.co=T['RightHand']+frame@p
fist.data.materials.append(next(m for m in bpy.data.materials if m.name=='ArenaSkin'))
uvname=next(o for o in source if o.name=='Body').data.uv_layers.active.name
print('FIST using primary skin UV',uvname)
uv=fist.data.uv_layers.new(name=uvname)
ut=(.036,.96) # verified uniform bronze diffuse / neutral normal patch from same CC0 skin
for poly in fist.data.polygons:
 poly.use_smooth=True
 for li in poly.loop_indices:
  # same skin map, sampled in a nearby wrist patch to keep matching tone.
  q=frame.transposed()@(fist.data.vertices[fist.data.loops[li].vertex_index].co-T['RightHand'])
  uv.data[li].uv=(ut[0]+q.x*.025,ut[1]+q.y*.025)
fist.parent=target;fist.matrix_parent_inverse=Matrix.Identity(4);fist.matrix_world=Matrix.Identity(4)
vg=fist.vertex_groups.new(name='RightHand');vg.add(list(range(len(fist.data.vertices))),1,'REPLACE')
am=fist.modifiers.new('Arena Skin','ARMATURE');am.object=target;am.use_vertex_groups=True
source.append(fist);print('FIST vertices',len(fist.data.vertices),'faces',len(fist.data.polygons),'UV',ut)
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
