"""Original bounded V56 native grip refit on exact V55 male/female GLBs.
No index/UV/rig/clip/weight changes, no external assets. Distal contact remains rigid to canonical RightHand. Proximal shape preserved after visual rejection of the taper.
"""
import json,struct,sys,os,hashlib,collections
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
F=np.array([[-.004664,-.941518,.33693],[.356337,.313252,.880283],[-.934346,.124166,.334036]])
scale=float(os.environ.get('ARENA_GRIP_REFIT_SCALE','1'))
def sm(lo,hi,x):
 q=np.clip((x-lo)/(hi-lo),0,1);return q*q*(3-2*q)
def read(path):
 b=Path(path).read_bytes();l=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+l]);return b,j,bytearray(b[28+l:])
def build(src,dst):
 b,g,buf=read(src);names=[g['nodes'][i]['name'] for i in g['skins'][0]['joints']];points={}
 def walk(i,p):
  n=g['nodes'][i];q=p+np.array(n.get('translation',[0,0,0]));points[n['name']]=q
  for c in n.get('children',[]):walk(c,q)
 for i in g['scenes'][0]['nodes']:walk(i,np.zeros(3))
 wrist=points['RightHand'];rh=names.index('RightHand');rf=names.index('RightLowerArm')
 def arr(k):
  a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];dt={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']];return np.ndarray((a['count'],n),dtype=dt,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(dt).itemsize),np.dtype(dt).itemsize)).copy()
 def append(a,c,typ,bounds=False):
  buf.extend(b'\0'*((-len(buf))%4));g['bufferViews'].append({'buffer':0,'byteOffset':len(buf),'byteLength':a.nbytes,'target':34962});buf.extend(a.tobytes())
  d={'bufferView':len(g['bufferViews'])-1,'componentType':c,'count':len(a),'type':typ}
  if bounds:d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
  g['accessors'].append(d);return len(g['accessors'])-1
 prim={g['materials'][p['material']]['name']:p for p in g['meshes'][0]['primitives']}
 def weightdata(a):
  j=arr(a['JOINTS_0']);w=arr(a['WEIGHTS_0']);return j,w,np.sum((j==rh)*w,1)
 # Measure the exact native skin's wrist cut boundary before any changes.
 native=prim['ArenaSkin'];na=native['attributes'];nativeP=arr(na['POSITION']);nj,nw,nrh=weightdata(na)
 nativeQ=(nativeP-wrist)@F.T;tri=arr(native['indices']).reshape(-1,3)
 unique,first,inv=np.unique(np.round(nativeP,6),axis=0,return_index=True,return_inverse=True)
 edges=collections.Counter(tuple(sorted((x,y))) for t in inv[tri] for x,y in zip(t,np.roll(t,-1)) if x!=y)
 ids=first[np.unique(np.array([v for (x,y),count in edges.items() if count==1 for v in (x,y)],int))]
 z=nativeQ[ids];allids=ids[np.linalg.norm(z,axis=1)<.18];fullSeamTree=cKDTree(nativeQ[allids]);ids=ids[(z[:,0]<.025)&(z[:,1]<.039)&(np.linalg.norm(z,axis=1)<.07)]
 
 def clear(q):
  hy=(q[:,1]*.98-.04)/.86;rad=np.linalg.norm(q[:,[0,2]],axis=1)
  return hy,rad,(rad*.98/.86-(.024+(.018-.024)*hy/.28))*.86
 def shape(q,kind,wh):
  p=q.copy();x,y,z=q.T;hy,rad,clr=clear(q)
  if kind=='ArenaSkinPalm':
   # Preserve the previously calibrated wrist/forearm junction exactly.
   # Aggressive and smooth proximal tapers both exposed its old cut-edge
   # flange in actual native render; only contact-zone palm changes ship.
   # Ease the outward ellipsoid overhang of the generated palm without
   # moving source finger root boundaries or the inner handle-facing arc.
   seamDistance=fullSeamTree.query(q,k=1)[0]
   outer=.22*np.maximum(0,rad-.047)*sm(.041,.059,y)*(1-sm(.11,.14,y))*sm(.007,.020,seamDistance)
   p[:,[0,2]]-=q[:,[0,2]]/np.maximum(rad[:,None],1e-9)*outer[:,None]*scale
   # Move actual interior thenar/hypothenar surface toward the handle
   # while retaining outer volume and visible digit roots.
   amt=np.minimum(.0045,np.maximum(0,(clr-.0009)*.80))*sm(.002,.026,hy)*(1-sm(.008,.020,clr))
  else:
   # Only original native finger-pad points on the shaft, no wrist,
   # free hand, knuckle exterior, UV, topology or other body changes.
   amt=np.minimum(.0030,np.maximum(0,(clr-.0012)*.60))*sm(.88,.99,wh)*sm(.002,.026,hy)*(1-sm(.006,.017,clr))
  amt*=scale;amt[(hy<=.005)|(hy>=.28)]=0
  p[:,[0,2]]-=q[:,[0,2]]/np.maximum(rad[:,None],1e-9)*amt[:,None]/.98
  return p
 for kind in ['ArenaSkin','ArenaSkinPalm']:
  r=prim[kind];a=r['attributes'];p=arr(a['POSITION']);n=arr(a['NORMAL']);j,w,wh=weightdata(a);q=(p-wrist)@F.T;v=shape(q,kind,wh);out=(v-q)@F+p
  changed=np.linalg.norm(out-p,axis=1)>1e-9
  # Transform original smooth normals using local differential of the
  # actual displacement (avoid a new flat-shaded palm faceting seam).
  h=.00005;J=np.empty((len(p),3,3))
  for i in range(3):
   d=np.zeros(3);d[i]=h;J[:,:,i]=(shape(q+d,kind,wh)-shape(q-d,kind,wh))/(2*h)
  nn=n@F.T;nn=np.linalg.solve(np.transpose(J,(0,2,1)),nn[:,:,None])[:,:,0];nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9);nn=nn@F;nn[~changed]=n[~changed]
  out=out.astype(np.float32);nn=nn.astype(np.float32)
  out[~changed]=p[~changed];nn[~changed]=n[~changed]
  a['POSITION']=append(out,5126,'VEC3',True);a['NORMAL']=append(nn,5126,'VEC3')
  print(kind,'moved',int(changed.sum()),'max displacement mm',round(float(np.max(np.linalg.norm(out-p,axis=1))*1000),4))
  if kind=='ArenaSkin':
   assert np.all(out[wh<=.85]==p[wh<=.85]),'non-racket distal geometry unchanged'
   # All native actual racket-side anatomy remains indexed, only selected
   # already fully right-hand-weighted contact pads can change.
   assert np.all(np.linalg.norm(out-p,axis=1)<.0031)
 g['asset']['extras']['gripRefit']='Original native distal shaft-facing contact pad refinement; exact original proximal wrist, weights, index/UV/skeleton/clip topology.'
 g['buffers'][0]['byteLength']=len(buf);data=json.dumps(g,separators=(',',':')).encode();data+=b' '*((-len(data))%4);buf.extend(b'\0'*((-len(buf))%4))
 Path(dst).write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(data)+8+len(buf))+struct.pack('<I4s',len(data),b'JSON')+data+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
 print('asset SHA',hashlib.sha256(Path(dst).read_bytes()).hexdigest())
if __name__=='__main__':build(sys.argv[1],sys.argv[2])
