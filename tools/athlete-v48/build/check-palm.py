import struct,json,numpy as np,sys
f=sys.argv[1] if len(sys.argv)>1 else 'arena-athlete-v2.glb';b=open(f,'rb').read();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);raw=b[28+n:];nodes=j['nodes'];joints=j['skins'][0]['joints'];names=[nodes[i]['name'] for i in joints]
pos_dict={}
def rec(i,p):
 q=p+np.array(nodes[i].get('translation',[0,0,0]));pos_dict[nodes[i].get('name','')]=q
 for c in nodes[i].get('children',[]): rec(c,q)
for i in j['scenes'][0]['nodes']:rec(i,np.zeros(3))
p=next(p for p in j['meshes'][0]['primitives'] if j['materials'][p['material']]['name']=='ArenaSkinPalm');at=p['attributes']
def acc(k):
 a=j['accessors'][k];v=j['bufferViews'][a['bufferView']];dt={5126:'f4',5123:'u2',5121:'u1',5125:'u4'}[a['componentType']];count={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];stride=v.get('byteStride',np.dtype(dt).itemsize*count);return np.ndarray((a['count'],count),dtype=dt,buffer=raw,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(stride,np.dtype(dt).itemsize)).copy()
pos=acc(at['POSITION']);ids=acc(p['indices']).reshape(-1,3);idx=acc(at['JOINTS_0']);weights=acc(at['WEIGHTS_0']);W=np.sum((idx==names.index('RightHand'))*weights,axis=1);ids=ids[np.all(W[ids]>.85,axis=1)];F=np.array([[-.004664,-.941518,.33693],[.356337,.313252,.880283],[-.934346,.124166,.334036]]);v=(pos-pos_dict['RightHand'])@F.T*.98;v[:,1]-=.04;v/=.86;tri=v[ids];mn=100;bad=0;cnt=0
for i in range(13):
 for k in range(13-i):
  a=i/12;d=k/12;q=tri[:,0]*a+tri[:,1]*d+tri[:,2]*(1-a-d);q=q[(q[:,1]>.005)&(q[:,1]<.28)];r=np.hypot(q[:,0],q[:,2]);rad=.024+(.018-.024)*q[:,1]/.28;clr=r-rad;mn=min(mn,float(clr.min()));bad+=int((clr<-.001).sum());cnt+=len(clr)
print('triangles',len(tri),'samples',cnt,'inside >1mm',bad,'min clearance',mn)
Q=v[W>.85];Q=Q[(Q[:,1]>.005)&(Q[:,1]<.28)];r=np.hypot(Q[:,0],Q[:,2]);clr=r-(.024+(.018-.024)*Q[:,1]/.28);print('verts',len(Q),'inside',sum(clr<-.001),'min',clr.min())
