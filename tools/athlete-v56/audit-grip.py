"""Exact geometry/rig invariants, shaft clearance and proximal skin seam
comparison for the original V56 grip refit. Diagnostic CPU rotations are
representative stress tests, not a replacement for actual native poses."""
import sys,json,struct,collections
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
F=np.array([[-.004664,-.941518,.33693],[.356337,.313252,.880283],[-.934346,.124166,.334036]])
def read(path):
 b=Path(path).read_bytes();l=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+l]);buf=b[28+l:];names=[g['nodes'][i]['name'] for i in g['skins'][0]['joints']];pts={}
 def walk(i,p):
  n=g['nodes'][i];q=p+np.array(n.get('translation',[0,0,0]));pts[n['name']]=q
  for c in n.get('children',[]):walk(c,q)
 for i in g['scenes'][0]['nodes']:walk(i,np.zeros(3))
 def arr(k):
  a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];return np.ndarray((a['count'],n),dtype=d,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(d).itemsize),np.dtype(d).itemsize)).copy()
 prim={g['materials'][p['material']]['name']:p for p in g['meshes'][0]['primitives']};data={}
 for k in ['ArenaSkin','ArenaSkinPalm']:
  p=prim[k];a=p['attributes'];pos=arr(a['POSITION']);j=arr(a['JOINTS_0']);w=arr(a['WEIGHTS_0']);data[k]={'p':pos,'q':(pos-pts['RightHand'])@F.T,'norm':arr(a['NORMAL']),'idx':arr(p['indices']).reshape(-1,3),'j':j,'w':w,'right':np.sum((j==names.index('RightHand'))*w,axis=1),'fore':np.sum((j==names.index('RightLowerArm'))*w,axis=1)}
 return g,buf,prim,data
def signed_distance(p,tri):
 # closest surface point on a closed triangle mesh by plane + edge candidates
 a,b,c=np.transpose(tri,(1,0,2));u=b-a;v=c-a;n=np.cross(u,v);norm=np.linalg.norm(n,axis=1);unit=n/np.maximum(norm[:,None],1e-12);ap=p-a
 plane=p-np.sum(ap*unit,axis=1)[:,None]*unit;w=plane-a
 uu=np.sum(u*u,1);uv=np.sum(u*v,1);vv=np.sum(v*v,1);wu=np.sum(w*u,1);wv=np.sum(w*v,1);den=np.maximum(uu*vv-uv*uv,1e-20);s=(vv*wu-uv*wv)/den;t=(uu*wv-uv*wu)/den
 d=np.linalg.norm(plane-p,axis=1);d[(s<0)|(t<0)|(s+t>1)]=np.inf;best=plane.copy()
 for p0,p1 in [(a,b),(b,c),(c,a)]:
  e=p1-p0;z=p0+np.clip(np.sum((p-p0)*e,1)/np.maximum(np.sum(e*e,1),1e-20),0,1)[:,None]*e;dd=np.linalg.norm(z-p,axis=1);sel=dd<d;best[sel]=z[sel];d[sel]=dd[sel]
 i=np.argmin(d);return d[i]*np.sign(np.dot(p-best[i],unit[i]))
def pose(m,R):
 return m['q']*m['right'][:,None]+(m['q']@R.T)*(1-m['right'][:,None])
def shaft(m,R,step=12):
 p=pose(m,R);tri=p[m['idx']];mask=(tri[:,:,1].max(1)*.98-.04>.005*.86)&(tri[:,:,1].min(1)*.98-.04<.28*.86);tri=tri[mask]
 mn=100.;bad=0;count=0
 for i in range(step+1):
  for j in range(step+1-i):
   q=tri[:,0]*(i/step)+tri[:,1]*(j/step)+tri[:,2]*(1-(i+j)/step);hy=(q[:,1]*.98-.04)/.86;r=np.hypot(q[:,0],q[:,2]);clr=r*.98-(.024+(.018-.024)*hy/.28)*.86;v=clr[(hy>.005)&(hy<.28)]
   if len(v):mn=min(mn,v.min());bad+=int((v<-.001).sum());count+=len(v)
 return mn,bad,count
A,ab,ap,a=read(sys.argv[1]);B,bb,bp,b=read(sys.argv[2]);assert A['nodes']==B['nodes'] and A['skins']==B['skins'] and A['animations']==B['animations'];assert bb[:A['buffers'][0]['byteLength']]==ab[:A['buffers'][0]['byteLength']]
assert len(A['meshes'][0]['primitives'])==len(B['meshes'][0]['primitives'])
for xa,xb in zip(A['meshes'][0]['primitives'],B['meshes'][0]['primitives']):
 if A['materials'][xa['material']]['name'] not in ['ArenaSkin','ArenaSkinPalm']:assert xa==xb
for k in ap:
 if k not in ['ArenaSkin','ArenaSkinPalm']:assert ap[k]==bp[k]
 else:
  x,y=ap[k],bp[k];assert x['indices']==y['indices'] and x['attributes']['TEXCOORD_0']==y['attributes']['TEXCOORD_0']
  assert np.array_equal(a[k]['idx'],b[k]['idx'])
m=a['ArenaSkin'];n=b['ArenaSkin'];assert np.array_equal(m['p'][m['right']<=.85],n['p'][m['right']<=.85]);assert np.array_equal(m['j'],n['j']) and np.array_equal(m['w'],n['w'])
# Preserve the original native left limb and source morph topology, while
# keeping all palm vertices at or beyond 37mm shaft coordinate rigid.
old,new=a['ArenaSkinPalm'],b['ArenaSkinPalm'];distal=old['q'][:,1]>=.037
assert np.array_equal(old['j'],new['j']) and np.array_equal(old['w'],new['w'])
assert np.array_equal(old['p'][~distal],new['p'][~distal]) and np.array_equal(old['norm'][~distal],new['norm'][~distal]),'entire proximal wrist geometry/normal exactly unchanged'
print('exact canonical nodes/skins/16 clips, indices/UV, other meshes, native left arm and all original palm weights/proximal positions retained')
# Identify actual open cut-border vertices of native body. Evaluate only
# anatomical wrist part (the separately generated palm overlaps finger roots).
unique,first,inv=np.unique(np.round(m['p'],6),axis=0,return_index=True,return_inverse=True);edges=collections.Counter(tuple(sorted((x,y))) for tri in inv[m['idx']] for x,y in zip(tri,np.roll(tri,-1)) if x!=y);border=np.array([v for (x,y),cnt in edges.items() if cnt==1 for v in (x,y)],int);ids=first[np.unique(border)];q=m['q'][ids];near=(q[:,0]<.025)&(q[:,1]<.039)&(np.linalg.norm(q,axis=1)<.07);ids=ids[near];print('measured native wrist cut-border vertices',len(ids))
# Compare fully weighted palm in shaft frame across independent stress poses.
worst=1.
for axis in ['x','y','z']:
 for angle in [-75,-45,0,45,75]:
  R=Rotation.from_euler(axis,angle,degrees=True).as_matrix();pa=pose(a['ArenaSkinPalm'],R)[a['ArenaSkinPalm']['idx']];pb=pose(b['ArenaSkinPalm'],R)[b['ArenaSkinPalm']['idx']]
  d0=np.array([signed_distance(q,pa) for q in pose(m,R)[ids]]);d1=np.array([signed_distance(q,pb) for q in pose(n,R)[ids]])
  mn,bad,count=shaft(new,R);worst=min(worst,mn)
  print(axis,angle,'palm shaft sampled clearance mm',round(mn*1000,3),'penetration over1mm',bad,'native cut border outside+ mm base/cand',round(d0.max()*1000,3),round(d1.max()*1000,3),'outside>2mm',sum(d0>.002),sum(d1>.002))
  assert bad==0 and mn>0,'stress palm handle surface penetration'
  assert d1.max()<=d0.max()+.0007,'proximal native wrist cut-border must not materially worsen existing overlap'
print('minimum representative palm clearance mm',round(worst*1000,3))
