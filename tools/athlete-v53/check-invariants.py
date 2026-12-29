"""Fail if the exact V52 rig/clip/hand/sole contract changed."""
import hashlib,json,struct,sys
from pathlib import Path
import numpy as np
def read(path):
 b=Path(path).read_bytes();l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);return b,j,b[28+l:]
def array(j,b,i):
 a=j['accessors'][i];v=j['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'VEC3':3,'VEC4':4,'SCALAR':1,'MAT4':16,'VEC2':2}[a['type']];o=v.get('byteOffset',0)+a.get('byteOffset',0);s=v.get('byteStride',np.dtype(d).itemsize*n);return np.ndarray((a['count'],n),dtype=d,buffer=b,offset=o,strides=(s,np.dtype(d).itemsize)).copy()
ab,A,a=read(sys.argv[1]);bb,B,b=read(sys.argv[2])
assert A['nodes']==B['nodes'] and A['skins']==B['skins'] and A['animations']==B['animations']
assert b[:A['buffers'][0]['byteLength']]==a[:A['buffers'][0]['byteLength']]
mats=lambda j:{j['materials'][p['material']]['name']:p for p in j['meshes'][0]['primitives']}
ma,mb=mats(A),mats(B);names=[A['nodes'][i]['name'] for i in A['skins'][0]['joints']]
for k in ['ArenaShoes','ArenaLaces','ArenaSkinPalm']:assert ma[k]==mb[k]
for k in ['ArenaSkin','ArenaJersey','ArenaShorts']:
 x=ma[k]['attributes'];y=mb[k]['attributes']
 assert {i:v for i,v in x.items()if i not in ['POSITION','NORMAL']}=={i:v for i,v in y.items()if i not in ['POSITION','NORMAL']}
 assert ma[k]['indices']==mb[k]['indices']
 joints=array(A,a,x['JOINTS_0']);weights=array(A,a,x['WEIGHTS_0']);p=array(A,a,x['POSITION']);q=array(B,b,y['POSITION'])
 protected=np.array([any(names[j] in ['LeftHand','RightHand','LeftFoot','RightFoot'] and w>1e-6 for j,w in zip(js,ws)) for js,ws in zip(joints,weights)])
 assert np.array_equal(p[protected],q[protected])
 print(k,'vertices',len(p),'moved',np.count_nonzero(np.any(p!=q,axis=1)),'protected exact',sum(protected),'max mm',float(np.max(np.linalg.norm(q-p,axis=1))*1000))
tri=lambda j:sum(j['accessors'][p['indices']]['count']//3 for p in j['meshes'][0]['primitives'])
print('triangles',tri(A),'->',tri(B),'17 joints and 16 clips exact, old raw buffers preserved')
print('SHA256',hashlib.sha256(bb).hexdigest())
