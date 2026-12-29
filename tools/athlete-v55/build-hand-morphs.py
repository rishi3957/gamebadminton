"""Original, bounded hand shape deltas on the existing native CC0 grip.
No model/rebind replacement. Both shipped assets have identical hand vertices.
Run: python tools/athlete-v55/build-hand-morphs.py (numpy/scipy).
"""
import base64,json,struct,pathlib,numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import dijkstra
ROOT=pathlib.Path(__file__).resolve().parents[2]
def read(file):
 b=file.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);raw=b[28+n:];nodes=j['nodes'];names=[nodes[i]['name'] for i in j['skins'][0]['joints']];points={}
 def rec(i,p):
  q=p+np.array(nodes[i].get('translation',[0,0,0]));points[nodes[i].get('name','')]=q
  for c in nodes[i].get('children',[]):rec(c,q)
 for i in j['scenes'][0]['nodes']:rec(i,np.zeros(3))
 p=next(p for p in j['meshes'][0]['primitives'] if j['materials'][p['material']]['name']=='ArenaSkin');a=p['attributes']
 def acc(k):
  a=j['accessors'][k];v=j['bufferViews'][a['bufferView']];dt={5126:'f4',5123:'u2',5121:'u1',5125:'u4'}[a['componentType']];c={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];return np.ndarray((a['count'],c),dtype=dt,buffer=raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',np.dtype(dt).itemsize*c),np.dtype(dt).itemsize)).copy()
 pos=acc(a['POSITION']);idx=acc(a['JOINTS_0']);w=acc(a['WEIGHTS_0']);return pos,acc(a['NORMAL']),acc(p['indices']).reshape(-1,3),{s:np.sum((idx==names.index(s+'Hand'))*w,axis=1) for s in ('Left','Right')},points
pos,normal,tri,W,points=read(ROOT/'assets/court-athlete.glb');female=read(ROOT/'assets/court-athlete-female.glb');sel=(W['Left']>.85)|(W['Right']>.85);assert np.array_equal(pos[sel],female[0][sel]),'identical native hand vertices both sexes'
# The V61 fused donor replaces only unused old body faces. Every original
# native hand/digit triangle remains present for exact morph construction.
maleHand=tri[np.all(sel[tri],axis=1)];femaleTriangles={tuple(t) for t in female[2]}
assert all(tuple(t) in femaleTriangles for t in maleHand),'all original native hand triangles both sexes'
smooth=lambda x:np.clip(x,0,1)**2*(3-2*np.clip(x,0,1))
F=np.array([[-.004664,-.941518,.33693],[.356337,.313252,.880283],[-.934346,.124166,.334036]])
g=(pos-points['RightHand'])@F.T;hy=(g[:,1]*.98-.04)/.86;rad=np.linalg.norm(g[:,[0,2]],axis=1);clear=(rad*.98/.86-(.024+(.018-.024)*hy/.28))*.86
# Pressure only on real native digit skin, never the proximal wrist or palm.
amount=np.minimum(.003,np.maximum(0,(clear-.0015)*.65))*smooth((hy-.005)/.016)*smooth((W['Right']-.87)/.11);amount[(hy<=.005)|(hy>=.28)]=0
rdelta=np.zeros_like(g);rdelta[:,[0,2]]=-g[:,[0,2]]/np.maximum(rad[:,None],1e-8)*amount[:,None]/.98;rdelta=rdelta@F
# Check actual native triangle samples against the tapered handle at every
# pressure. Rotation about the circular grip axis leaves this clearance.
for pressure in np.linspace(0,1,9):
 v=(pos+pressure*rdelta-points['RightHand'])@F.T*.98;v[:,1]-=.04;v/=.86;t=v[tri[np.all(W['Right'][tri]>.85,axis=1)]];mn=1.
 for i in range(13):
  for k in range(13-i):
   q=t[:,0]*(i/12)+t[:,1]*(k/12)+t[:,2]*(1-(i+k)/12);q=q[(q[:,1]>.005)&(q[:,1]<.28)]
   if len(q):mn=min(mn,float((np.hypot(q[:,0],q[:,2])-(.024+(.018-.024)*q[:,1]/.28)).min()* .86))
 assert mn>.00035,('native squeeze triangle clearance',pressure,mn)
 print('pressure',round(pressure,3),'minimum continuous triangle clearance m',round(mn,6))
# Native opposite-hand thumb and index are normally in a cork pinch.
# Geodesic labels keep their separate digit surfaces even where tips nearly
# overlap in Euclidean space, then rotate gently around their own bases.
P=np.array([-.010780,-.919853,.392115]);P/=np.linalg.norm(P);Q=np.array([-.083279,-.081122,.045800]);T=Q-P*(Q@P);T/=np.linalg.norm(T);N=np.cross(P,T);U=np.stack([T,P,N]);local=(pos-points['LeftHand'])@U.T
s=np.flatnonzero(W['Left']>.85);vertices,inv=np.unique(np.round(pos[s],6),axis=0,return_inverse=True);mv=np.full(len(pos),-1);mv[s]=inv;tr=mv[tri];tr=tr[np.all(tr>=0,axis=1)];E=np.concatenate([tr[:,[0,1]],tr[:,[1,2]],tr[:,[2,0]]]);E=np.unique(np.sort(E,axis=1),axis=0);E=E[E[:,0]!=E[:,1]];dist=np.linalg.norm(vertices[E[:,0]]-vertices[E[:,1]],axis=1);M=coo_matrix((np.r_[dist,dist],(np.r_[E[:,0],E[:,1]],np.r_[E[:,1],E[:,0]])),shape=(len(vertices),len(vertices))).tocsr();ll=(vertices-points['LeftHand'])@U.T
seeds=[np.argmin(np.linalg.norm(ll-x,axis=1)) for x in ([.072,.080,-.010],[.053,.100,-.006])];d=dijkstra(M,indices=seeds)[:,inv];u=local[s];t,p,n=u.T
thumb=smooth((d[1]-d[0]-.004)/.025)*smooth((t-.018)/.035)*smooth((p-.035)/.025)
index=smooth((d[0]-d[1]-.004)/.025)*smooth((t-.025)/.03)*smooth((p-.073)/.025)*smooth((.033-n)/.02)
# Thumb opens down/out, index lengthens away from pinch. Remaining relaxed
# fingers gain a small curl and gather naturally (not a paddle or fist).
q=u.copy();norm=normal[s]@U.T
for weight,pivot,angle in [(thumb,[.025,.040],-.32),(index,[.005,.075],.23)]:
 a=weight*angle;cs=np.cos(a);sn=np.sin(a);v=q[:,:2]-pivot; q[:,0]=pivot[0]+v[:,0]*cs-v[:,1]*sn;q[:,1]=pivot[1]+v[:,0]*sn+v[:,1]*cs;v=norm[:,:2].copy();norm[:,0]=v[:,0]*cs-v[:,1]*sn;norm[:,1]=v[:,0]*sn+v[:,1]*cs
other=smooth((n-.025)/.02)*smooth((p-.065)/.035)*smooth((t+.008)/.025);q[:,0]+=.007*other;q[:,1]-=.003*other;q[:,2]+=(.044-n)*.13*other
ldelta=np.zeros_like(pos);ldelta[s]=(q-u)@U;ndelta=np.zeros_like(pos);ndelta[s]=norm@U-normal[s]
assert np.linalg.norm(ldelta,axis=1).max()<.028 and np.isfinite(ldelta).all()
print('left relaxed maximum displacement m',np.linalg.norm(ldelta,axis=1).max(),'thumb/index seeds',ll[seeds].tolist())
from scipy.spatial.distance import cdist
thumbTip=(thumb>.75)&(u[:,0]>.060);indexTip=(index>.75)&(u[:,0]>.055);oldGap=cdist(pos[s][thumbTip],pos[s][indexTip]).min();new=pos[s]+ldelta[s];newGap=cdist(new[thumbTip],new[indexTip]).min();assert oldGap<.004 and newGap>.02;print('free thumb/index distal surface separation m',oldGap,newGap)
# Dense Three morph attributes are reconstructed once per shared geometry;
# compact sparse transport avoids larger GLB files and preserves skinning.
def pack(x,scale):
 y=np.round(x/scale).astype('<i2');i=np.flatnonzero(np.any(y!=0,axis=1));v=np.column_stack([i,y[i]]).astype('<i2');return base64.b64encode(v.tobytes()).decode()
record={'count':len(pos),'positionScale':.00001,'normalScale':.0001,'right':pack(rdelta,.00001),'left':pack(ldelta,.00001),'leftNormal':pack(ndelta,.0001),'signature':[[int(i),*map(float,pos[i])] for i in [2846,2672,3717]]}
out=ROOT/'assets/native-hand-morphs.js';out.write_text('/* Generated by tools/athlete-v55/build-hand-morphs.py from identical existing CC0 native hand geometry. */\nexport const nativeHandMorphs='+json.dumps(record,separators=(',',':'))+';\n')
