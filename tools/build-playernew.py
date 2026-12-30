"""Retarget the user-supplied static T-pose PlayerNew to the Arena's existing
17-joint armature. Keep original topology, UVs, texture bytes and canonical
motion clips. This is a new derived asset, not a replacement for any athlete.
Usage: python tools/build-playernew.py <source.glb> [output.glb]
Requires NumPy and SciPy.
"""
import copy,hashlib,json,struct,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.interpolate import PchipInterpolator
root=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1]);out=Path(sys.argv[2]) if len(sys.argv)>2 else root/'assets/playernew.glb'
base=root/'assets/court-athlete.glb'
def read(path):
 b=path.read_bytes();assert b[:4]==b'glTF'
 n=struct.unpack_from('<I',b,12)[0]
 return b,json.loads(b[20:20+n]),bytearray(b[28+n:])
sb,s,bufs=read(src);cb,g,buf=read(base)
def arr(doc,data,k):
 a=doc['accessors'][k];v=doc['bufferViews'][a['bufferView']]
 d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
 n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']]
 return np.ndarray((a['count'],n),dtype=d,buffer=data,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(d).itemsize),np.dtype(d).itemsize)).copy()
def addview(data,target=None):
 buf.extend(b'\0'*((-len(buf))%4));v={'buffer':0,'byteOffset':len(buf),'byteLength':len(data)}
 if target:v['target']=target
 buf.extend(data);g['bufferViews'].append(v);return len(g['bufferViews'])-1
def addacc(a,ctype,typ,target=34962,bounds=False):
 a=np.ascontiguousarray(a);v={'bufferView':addview(a.tobytes(),target),'componentType':ctype,'type':typ,'count':len(a)}
 if bounds:v.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 g['accessors'].append(v);return len(g['accessors'])-1
assert len(s['meshes'])==1 and not s.get('skins') and len(s['meshes'][0]['primitives'])==1
prim=s['meshes'][0]['primitives'][0];at=prim['attributes']
p=arr(s,bufs,at['POSITION']).astype(float);uv=arr(s,bufs,at['TEXCOORD_0']);tris=arr(s,bufs,prim['indices']).reshape(-1,3).astype(np.int64)
assert len(p)==47310 and len(tris)==59848,'Expected exact supplied T-pose topology'
# Original Arena skeleton world positions, including canonical bone rotations.
target={}
def walk(i,M):
 n=g['nodes'][i];T=np.eye(4);T[:3,3]=n.get('translation',[0,0,0]);T[:3,:3]=Rotation.from_quat(n.get('rotation',[0,0,0,1])).as_matrix()@np.diag(n.get('scale',[1,1,1]));T=M@T
 target[n['name']]=T[:3,3]
 for j in n.get('children',[]):walk(j,T)
for i in g['scenes'][0]['nodes']:walk(i,np.eye(4))
names=[g['nodes'][i]['name'] for i in g['skins'][0]['joints']]
def sm(lo,hi,v):
 u=np.clip((v-lo)/(hi-lo),0,1);return u*u*(3-2*u)
def unit(v):return v/max(np.linalg.norm(v),1e-12)
def seg(q,a,b,A,B):
 d=b-a;D=B-A;u=unit(d);v=unit(D);c=np.cross(u,v);theta=np.arctan2(np.linalg.norm(c),np.dot(u,v));R=Rotation.from_rotvec(unit(c)*theta).as_matrix() if np.linalg.norm(c)>1e-9 else np.eye(3)
 t=((q-a)@d)/(d@d);rad=q-a-t[:,None]*d
 return A+t[:,None]*D+.94*rad@R.T,t
# Fit the T-pose to anatomical landmarks in the original mesh coordinate
# system. These fractions are independently calibrated to PlayerNew's
# measured silhouette, rather than adopting another character's runtime rig.
lo=p.min(0);hi=p.max(0);height=hi[1]-lo[1];half=(hi[0]-lo[0])/2;cx=(hi[0]+lo[0])/2
x,y,z=p.T
ny=(y-lo[1])/height
def Y(f):return lo[1]+height*f
def X(f):return cx+half*f
def section_center(axis,at,window,mask):
 pts=p[(np.abs(p[:,axis]-at)<window)&mask]
 assert len(pts)>10
 return (np.quantile(pts,.10,axis=0)+np.quantile(pts,.90,axis=0))/2
# Chest, neck and head use the actual torso proportions of this T-pose.
# The target joints are kept exactly as authored for animation compatibility.
ymap=PchipInterpolator([lo[1],Y(.080),Y(.279),Y(.510),Y(.526),Y(.603),Y(.705),Y(.790),Y(.842),Y(.891),hi[1]],
 [0,.119,.516,.913,.949,1.099,1.278,1.354,1.529,1.577,1.793])
body=np.stack([(x-cx)*.93,ymap(y),z*.94+.015],axis=1)
q=body.copy();W=np.zeros((len(p),len(names)))
def add(key,val):W[:,names.index(key)]+=val
# Source-space torso envelopes: weights do not shift just because the
# target bind pose has a different spine length.
hs=sm(.515,.599,ny);sc=sm(.605,.715,ny);cn=sm(.795,.851,ny)*(1-sm(.045,.084,np.abs(x-cx)/height));nh=sm(.842,.887,ny)
add('Hips',1-hs);add('Spine',hs*(1-sc));add('Chest',hs*sc*(1-cn));add('Neck',hs*sc*cn);W*=1-nh[:,None];add('Head',nh)
landmarks={}
for side,sign in [('Left',1),('Right',-1)]:
 # Measure elbow and wrist centres against the two arms separately so
 # asymmetry in the scan cannot move one character joint off the limb.
 mask=(ny>.73)&(ny<.85)
 a=np.array([X(sign*.213),Y(.791),-.043])
 e=section_center(0,X(sign*.534),.022*half,mask);e[0]=X(sign*.534)
 h=section_center(0,X(sign*.787),.020*half,mask);h[0]=X(sign*.787)
 A,E,H=[target[side+k] for k in ['UpperArm','LowerArm','Hand']]
 landmarks[side+'Arm']=[a.tolist(),e.tolist(),h.tolist()]
 u,t=seg(p,a,e,A,E);f,tf=seg(p,e,h,E,H)
 # A broad elbow envelope prevents the shirt/skin from forming a hard
 # crease at the transition. Distal hand weights are independent of it.
 blend=sm(.76,1.16,t)
 shape=u*(1-blend[:,None])+f*blend[:,None]
 # A model-specific grip: reorient the palm to the original Arena wrist
 # frame, and wrap the distal fingers around the existing shaft axis.
 # This is geometry only; wrist animation and racket IK are unmodified.
 dist=sign*(x-h[0]);dz=z-h[2];dy=y-h[1]
 if side=='Right':
  # Palm axis matches the canonical native-grip frame.
  palm=unit(np.array([.139,0,.990]));cross=unit(np.cross(np.array([0,1,0]),palm))
  flat=dist[:,None]*.79*palm+dz[:,None]*.83*cross+dy[:,None]*.85*np.array([0,1,0])
  # Flex distal digits around a smooth hinge in the direction of the
  # shaft, transporting the finger cross-section with the bend. Keeping
  # arc length proportional to the original digit length avoids crushing
  # fingertips or welding adjacent fingers together.
  shaft=unit(np.array([.356337,.313252,.880283]))
  toward=unit(shaft-palm*np.dot(shaft,palm))
  hingeAxis=unit(np.cross(palm,toward))
  knuckle=.071*height/1.90
  bend=np.maximum(0,dist-knuckle)
  radius=.041*height/1.90
  theta=bend*.79/radius
  offset=dz[:,None]*.83*cross+dy[:,None]*.85*np.array([0,1,0])
  co=np.cos(theta)[:,None];si=np.sin(theta)[:,None]
  transported=offset*co+np.cross(hingeAxis,offset)*si+(offset@hingeAxis)[:,None]*hingeAxis*(1-co)
  curve=knuckle*.79*palm+radius*(si*palm+(1-co)*toward)+transported
  hand=np.where((bend>0)[:,None],curve,flat)+H
 else:
  # Free hand continues naturally out of the forearm in the bind pose.
  hand=f
 wristMix=sm(-.025,.038,dist);shape=shape*(1-wristMix[:,None])+hand*wristMix[:,None]
 # Fit shoulder and underarm together, separating lateral sleeve from
 # chest. Anchor the central jersey to chest rather than dragging it
 # across the pivot with the arm.
 ax=sign*(x-cx)/half
 am=sm(.158,.305,ax)*sm(.718,.768,ny)*(1-sm(.846,.882,ny))
 q=q*(1-am[:,None])+shape*am[:,None];W*=1-am[:,None]
 hb=sm(.82,1.10,tf);add(side+'UpperArm',am*(1-blend));add(side+'LowerArm',am*blend*(1-hb));add(side+'Hand',am*blend*hb)
# Lower limbs use scan-derived centres at the actual knee and ankle,
# with a continuous crotch envelope and a rigid outsole.
left=sm(cx-.044,cx+.044,x);legMask=1-sm(.390,.505,ny);newLeg=np.zeros_like(q);legW=np.zeros_like(W)
for side,sign,mix in [('Left',1,left),('Right',-1,1-left)]:
 mask=sign*(x-cx)>0
 a=np.array([cx+sign*.058*height,Y(.510),-.030])
 e=section_center(1,Y(.279),.021*height,mask);e[1]=Y(.279)
 h=section_center(1,Y(.080),.017*height,mask);h[1]=Y(.080)
 A,E,H=[target[side+k] for k in ['UpperLeg','LowerLeg','Foot']]
 landmarks[side+'Leg']=[a.tolist(),e.tolist(),h.tolist()]
 u,t=seg(p,a,e,A,E);f,tf=seg(p,e,h,E,H);blend=sm(.80,1.20,t)
 shape=u*(1-blend[:,None])+f*blend[:,None]
 foot=(p-h)*np.array([.94,H[1]/(h[1]-lo[1]),.94])+H
 footBlend=sm(.76,1.08,tf);shape=shape*(1-footBlend[:,None])+foot*footBlend[:,None]
 newLeg+=shape*mix[:,None]
 legW[:,names.index(side+'UpperLeg')]+=mix*(1-blend)
 legW[:,names.index(side+'LowerLeg')]+=mix*blend*(1-footBlend)
 legW[:,names.index(side+'Foot')]+=mix*blend*footBlend
q=q*(1-legMask[:,None])+newLeg*legMask[:,None];W=W*(1-legMask[:,None])+legW*legMask[:,None]
q[:,1]=np.maximum(q[:,1],0)
# Weld normals at duplicate UV-seam positions after reposing, while leaving
# source vertex/index/UV ordering otherwise intact.
unique,iv=np.unique(np.round(q,6),axis=0,return_inverse=True)
cross=np.cross(q[tris[:,1]]-q[tris[:,0]],q[tris[:,2]]-q[tris[:,0]]);norm=np.zeros_like(unique)
for k in range(3):np.add.at(norm,iv[tris[:,k]],cross)
norm=norm[iv];bad=np.linalg.norm(norm,axis=1)<1e-10;norm[bad]=arr(s,bufs,at['NORMAL'])[bad];norm/=np.maximum(np.linalg.norm(norm,axis=1,keepdims=True),1e-12)
j=np.argsort(-W,axis=1)[:,:4].astype(np.uint16);w=np.take_along_axis(W,j,axis=1);w/=np.maximum(w.sum(1,keepdims=True),1e-12)
assert np.isfinite(q).all() and np.max(abs(w.sum(1)-1))<1e-6
# Copy the three embedded WebP textures byte-for-byte; retain source PBR
# material and uv layout. Canonical skeleton and clips use original bytes.
g['images']=copy.deepcopy(s['images']);g['textures']=copy.deepcopy(s['textures']);g['samplers']=copy.deepcopy(s.get('samplers',[]))
for img in g['images']:
 v=s['bufferViews'][img['bufferView']];off=v.get('byteOffset',0);img['bufferView']=addview(bufs[off:off+v['byteLength']])
g['materials']=copy.deepcopy(s['materials']);g['materials'][0]['name']='PlayerNewOriginal'
g['meshes']=[{'name':'PlayerNew','primitives':[{'attributes':{'POSITION':addacc(q.astype('<f4'),5126,'VEC3',bounds=True),'NORMAL':addacc(norm.astype('<f4'),5126,'VEC3'),'TEXCOORD_0':addacc(uv.astype('<f4'),5126,'VEC2'),'JOINTS_0':addacc(j,5123,'VEC4'),'WEIGHTS_0':addacc(w.astype('<f4'),5126,'VEC4')},'indices':addacc(tris.reshape(-1).astype('<u2'),5123,'SCALAR',34963),'material':0}]}]
g['extensionsUsed']=s.get('extensionsUsed',[])
if s.get('extensionsRequired'):g['extensionsRequired']=s['extensionsRequired']
else:g.pop('extensionsRequired',None)
g['asset']={'version':'2.0','generator':'OnlyBadminton PlayerNew canonical rig adapter','extras':{'sourceUrl':'https://badmintongo.live/models/characters/athlete-pro-5.glb?v=4','sourceSha256':hashlib.sha256(sb).hexdigest(),'canonicalRigSha256':hashlib.sha256(cb).hexdigest(),'sourceHasSkin':False,'sourceTriangles':len(tris),'sourceLicenseMetadata':s['asset'].get('copyright'),'rigFitVersion':2,'sourceLandmarks':landmarks,'retarget':'Original user-supplied mesh, UV and embedded textures; anatomy-derived skin envelopes and calibrated grip on unchanged 17 Arena joints and 16 original animation clips.'}}
# Compact unused canonical body payload, keeping animation and inverse-bind
# accessors and the source texture buffers unchanged.
used=set()
for m in g['meshes']:
 for r in m['primitives']:used.update(r['attributes'].values());used.add(r['indices'])
for skin in g['skins']:used.add(skin['inverseBindMatrices'])
for a in g['animations']:
 for sampler in a['samplers']:used.update([sampler['input'],sampler['output']])
used=sorted(used);am={a:i for i,a in enumerate(used)}
for m in g['meshes']:
 for r in m['primitives']:r['attributes']={k:am[v] for k,v in r['attributes'].items()};r['indices']=am[r['indices']]
for skin in g['skins']:skin['inverseBindMatrices']=am[skin['inverseBindMatrices']]
for a in g['animations']:
 for sampler in a['samplers']:sampler['input']=am[sampler['input']];sampler['output']=am[sampler['output']]
g['accessors']=[g['accessors'][i] for i in used]
views=sorted({a['bufferView'] for a in g['accessors']}|{i['bufferView'] for i in g['images']});vm={v:i for i,v in enumerate(views)}
for a in g['accessors']:a['bufferView']=vm[a['bufferView']]
for i in g['images']:i['bufferView']=vm[i['bufferView']]
new=bytearray();vv=[]
for i in views:
 v=copy.deepcopy(g['bufferViews'][i]);off=v.get('byteOffset',0);new.extend(b'\0'*((-len(new))%4));v['byteOffset']=len(new);new.extend(buf[off:off+v['byteLength']]);vv.append(v)
new.extend(b'\0'*((-len(new))%4));g['bufferViews']=vv;g['buffers']=[{'byteLength':len(new)}]
js=json.dumps(g,separators=(',',':')).encode();js+=b' '*((-len(js))%4)
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(new))+struct.pack('<I4s',len(js),b'JSON')+js+struct.pack('<I4s',len(new),b'BIN\0')+new)
print('PlayerNew rigged',out, 'bytes',out.stat().st_size,'bounds',q.min(0),q.max(0),'vertices',len(p),'triangles',len(tris),'joints',len(names),'clips',len(g['animations']))
