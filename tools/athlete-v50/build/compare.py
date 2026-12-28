import json,struct,os,numpy as np
from pathlib import Path
from scipy.spatial import cKDTree
def read(p):
 b=open(p,'rb').read();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);bin=b[28+n:]
 def acc(k):
  a=j['accessors'][k];v=j['bufferViews'][a['bufferView']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];d={5126:'<f4',5125:'<u4',5123:'<u2',5121:'u1'}[a['componentType']];return np.ndarray((a['count'],n),dtype=d,buffer=bin,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(d).itemsize),np.dtype(d).itemsize)).copy()
 out={j['materials'][p['material']]['name']:{k:acc(v) for k,v in p['attributes'].items()} for p in j['meshes'][0]['primitives']};return j,out,acc
m=os.environ.get('ARENA_MALE_ASSET',str(Path(__file__).resolve().parents[3]/'assets/court-athlete.glb'));f=str(Path(os.environ.get('ARENA_BUILD',str(Path(__file__).resolve().parent)))/'arena-athlete-v2.glb')
a,A,aa=read(m);b,B,ba=read(f);assert a['nodes']==b['nodes'];assert np.array_equal(aa(a['skins'][0]['inverseBindMatrices']),ba(b['skins'][0]['inverseBindMatrices']));print('nodes equal',a['nodes']==b['nodes']); print('IBMS equal',np.array_equal(aa(a['skins'][0]['inverseBindMatrices']),ba(b['skins'][0]['inverseBindMatrices'])))
for k in ['ArenaShoes','ArenaLaces','ArenaSkinPalm','ArenaSkin']:
 p=A[k]['POSITION'];q=B[k]['POSITION'];ja=A[k]['JOINTS_0'];jb=B[k]['JOINTS_0'];wa=A[k]['WEIGHTS_0'];wb=B[k]['WEIGHTS_0']
 if k!='ArenaSkin':assert np.array_equal(p,q);assert all(np.array_equal(A[k][name],B[k][name]) for name in A[k]);print(k,p.shape,q.shape,np.array_equal(p,q),np.max(cKDTree(q).query(p)[0]));continue
 for ids in [[7],[10],[7,10],[6,7],[9,10],[12,13,15,16]]:
  mask=(wa*np.isin(ja,ids)).sum(axis=1)>.9999; mask2=(wb*np.isin(jb,ids)).sum(axis=1)>.9999
  dp,dq=p[mask],q[mask2];sa=np.lexsort((dp[:,2],dp[:,1],dp[:,0]));sb=np.lexsort((dq[:,2],dq[:,1],dq[:,0]));assert np.array_equal(dp[sa],dq[sb]);assert np.array_equal(wa[mask][sa],wb[mask2][sb]);assert np.array_equal(ja[mask][sa],jb[mask2][sb]);print(k,ids,mask.sum(),mask2.sum(),'exact distal position/joints/weights',True)
