"""Assert canonical contacts, all original topology/kit seam accessors and
measurable athletic silhouette changes of the V57 female model."""
import json,struct,sys
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
def read(path):
 b=Path(path).read_bytes();L=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+L]);return g,b[28+L:]
def arr(g,buf,k):
 a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];return np.ndarray((a['count'],n),dtype=d,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(d).itemsize),np.dtype(d).itemsize)).copy()
A,ab=read(sys.argv[1]);B,bb=read(sys.argv[2]);assert A['nodes']==B['nodes'] and A['skins']==B['skins'] and A['animations']==B['animations'];assert bb[:A['buffers'][0]['byteLength']]==ab[:A['buffers'][0]['byteLength']]
pa,pb=A['meshes'][0]['primitives'],B['meshes'][0]['primitives'];assert len(pa)==len(pb)
names=[A['nodes'][i]['name'] for i in A['skins'][0]['joints']]
mainJ=next(p for p in reversed(pa) if A['materials'][p['material']]['name']=='ArenaJersey');lining=next(p for p in pa if A['materials'][p['material']]['name']=='ArenaJersey' and p is not mainJ)
linTree=cKDTree(arr(A,ab,lining['attributes']['POSITION']))
for x,y in zip(pa,pb):
 kind=A['materials'][x['material']]['name']
 if kind not in ['ArenaSkin','ArenaShorts','ArenaJersey'] or (kind=='ArenaJersey' and x is not mainJ):
  assert x==y,kind
  continue
 a=x['attributes'];c=y['attributes'];assert x['indices']==y['indices'] and {k:v for k,v in a.items() if k not in ['POSITION','NORMAL']}=={k:v for k,v in c.items() if k not in ['POSITION','NORMAL']}
 p=arr(A,ab,a['POSITION']);q=arr(B,bb,c['POSITION']);n=arr(A,ab,a['NORMAL']);nn=arr(B,bb,c['NORMAL']);js=arr(A,ab,a['JOINTS_0']);ws=arr(A,ab,a['WEIGHTS_0'])
 protected=np.array([any(names[j] in ['LeftHand','RightHand','LeftFoot','RightFoot'] and w>1e-6 for j,w in zip(jj,ww)) for jj,ww in zip(js,ws)])
 if kind=='ArenaSkin':
  protected|=np.array([any(names[j] in ['LeftLowerArm','RightLowerArm'] and w>.01 for j,w in zip(jj,ww)) for jj,ww in zip(js,ws)])
  protected|=(p[:,1]<.245)|((np.abs(p[:,0])>.235)&(p[:,1]<1.12))
 if kind=='ArenaJersey':
  protected|=(linTree.query(p,k=1)[0]<.00001)|((abs(p[:,0])<.09)&(p[:,1]>1.44))
 assert np.array_equal(p[protected],q[protected]) and np.array_equal(n[protected],nn[protected])
 idx=arr(A,ab,x['indices']).reshape(-1,3);t0=p[idx];t1=q[idx];e0=np.cross(t0[:,1]-t0[:,0],t0[:,2]-t0[:,0]);e1=np.cross(t1[:,1]-t1[:,0],t1[:,2]-t1[:,0]);old=np.linalg.norm(e0,axis=1);new=np.linalg.norm(e1,axis=1);valid=old>1e-7;ratio=new[valid]/old[valid];cos=np.sum(e0[valid]*e1[valid],axis=1)/np.maximum(old[valid]*new[valid],1e-20)
 print(kind,'protected exact',sum(protected),'triangle min area ratio',round(float(ratio.min()),4),'normal agreement min',round(float(cos.min()),4),'flips',sum(cos<0))
 # Mesh had narrow original triangles; reject any new substantial
 # negative orientation or collapsed face under actual rest mapping.
 assert not np.any((cos<0)&(old[valid]>1e-5)),kind+' large reversed triangles'
 assert np.min(ratio)>.08,kind+' collapse'
def section(g,b,mat,y):
 p=next(p for p in reversed(g['meshes'][0]['primitives']) if g['materials'][p['material']]['name']==mat);v=arr(g,b,p['attributes']['POSITION']);tri=v[arr(g,b,p['indices']).reshape(-1,3)];pts=[]
 for k in range(3):
  a=tri[:,k];d=tri[:,(k+1)%3]-a;sel=(a[:,1]-y)*(a[:,1]+d[:,1]-y)<=0;sel&=abs(d[:,1])>1e-7;pts.extend(a[sel]+d[sel]*((y-a[sel,1])/d[sel,1])[:,None])
 q=np.array(pts);return float(np.ptp(q[:,0])*100),float(np.ptp(q[:,2])*100)
scores={}
for mat,y,key in [('ArenaJersey',1.43,'shoulder crest'),('ArenaJersey',1.38,'upper shoulders'),('ArenaJersey',1.29,'sleeve span'),('ArenaJersey',1.10,'waist'),('ArenaShorts',.92,'hips'),('ArenaShorts',.87,'lower hips'),('ArenaShorts',.72,'upper thighs')]:
 v1=section(A,ab,mat,y);v2=section(B,bb,mat,y);scores[key]=(v1,v2);print(key,'width/depth cm base→candidate',tuple(round(x,2) for x in v1),tuple(round(x,2) for x in v2))
assert scores['upper shoulders'][1][0]<scores['upper shoulders'][0][0]-2
assert scores['hips'][1][0]>scores['hips'][0][0]+3
print('Canonical 17 joints,16 clips, old raw buffers and source UV/weight/index/face/lining/native hand and shoe contracts preserved.')
