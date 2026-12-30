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
x,y,z=p.T
ymap=PchipInterpolator([-.953,-.8,-.48,-.06,.10,.31,.55,.65,.72,.950],[0,.119,.516,.949,1.075,1.278,1.353,1.529,1.577,1.793])
body=np.stack([x*.93,ymap(y),z*.94+.015],axis=1)
q=body.copy();W=np.zeros((len(p),len(names)))
def add(key,val):W[:,names.index(key)]+=val
hs=sm(.955,1.10,q[:,1]);sc=sm(1.10,1.31,q[:,1]);cn=sm(1.38,1.53,q[:,1])*(1-sm(.058,.12,np.abs(x)));nh=sm(1.49,1.59,q[:,1])
add('Hips',1-hs);add('Spine',hs*(1-sc));add('Chest',hs*sc*(1-cn));add('Neck',hs*sc*cn);W*=1-nh[:,None];add('Head',nh)
# T-pose source landmarks measured against its actual mesh. Smooth blend
# between anatomical segments avoids seams at joints or shirt edge.
for side,sign in [('Left',1),('Right',-1)]:
 a=np.array([sign*.20,.553,-.043]);e=np.array([sign*.502,.561,-.052]);h=np.array([sign*.738,.557,-.033])
 A,E,H=[target[side+k] for k in ['UpperArm','LowerArm','Hand']]
 # Curl distal right fingers towards the palm for a natural racket grip;
 # the left hand remains relaxed and extended.
 source=p.copy()
 if side=='Right':
  distal=sign*source[:,0]-.810;f=np.clip(distal,0,.125);theta=f/.078
  source[:,0]-=sign*(f-.078*np.sin(theta));source[:,1]-=.078*(1-np.cos(theta))
 u,t=seg(source,a,e,A,E);f,tf=seg(source,e,h,E,H);blend=sm(.76,1.16,t)
 shape=u*(1-blend[:,None])+f*blend[:,None]
 am=sm(.147,.29,sign*x)*sm(.36,.48,y)*(1-sm(.655,.725,y))
 q=q*(1-am[:,None])+shape*am[:,None];W*=1-am[:,None]
 hb=sm(.82,1.06,tf);add(side+'UpperArm',am*(1-blend));add(side+'LowerArm',am*blend*(1-hb));add(side+'Hand',am*blend*hb)
# Lower-body mapping preserves actual shoes/toe direction and puts the
# outsole on exactly the same canonical ground datum.
left=sm(-.048,.048,x);legMask=1-sm(-.21,-.035,y);newLeg=np.zeros_like(q);legW=np.zeros_like(W)
for side,sign,mix in [('Left',1,left),('Right',-1,1-left)]:
 a=np.array([sign*.116,-.06,-.030]);e=np.array([sign*.151,-.48,-.059]);h=np.array([sign*.173,-.80,-.057])
 A,E,H=[target[side+k] for k in ['UpperLeg','LowerLeg','Foot']]
 u,t=seg(p,a,e,A,E);f,tf=seg(p,e,h,E,H);blend=sm(.75,1.18,t)
 shape=u*(1-blend[:,None])+f*blend[:,None]
 foot=(p-h)*np.array([.94,H[1]/(h[1]-p[:,1].min()),.94])+H
 footBlend=sm(.78,1.08,tf);shape=shape*(1-footBlend[:,None])+foot*footBlend[:,None]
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
g['asset']={'version':'2.0','generator':'OnlyBadminton PlayerNew canonical rig adapter','extras':{'sourceUrl':'https://badmintongo.live/models/characters/athlete-pro-5.glb?v=4','sourceSha256':hashlib.sha256(sb).hexdigest(),'canonicalRigSha256':hashlib.sha256(cb).hexdigest(),'sourceHasSkin':False,'sourceTriangles':len(tris),'sourceLicenseMetadata':s['asset'].get('copyright'),'retarget':'Original user-supplied mesh, UV and embedded textures; fitted to existing 17 Arena joints and 16 original animation clips.'}}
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
