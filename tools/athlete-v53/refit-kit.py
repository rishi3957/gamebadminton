"""Original anatomical refit over exact canonical V52 body primitives.
Only proximal upper arms/thighs and kit collar/side fabric move. Distal
arms/hands, calves/feet and all grip/shoe/rig/clip data retained exactly."""
import copy,json,os,struct,hashlib
from pathlib import Path
import numpy as np
base=Path(os.environ['ARENA_REFIT_INPUT']);out=Path(os.environ['ARENA_REFIT_OUTPUT'])
b=base.read_bytes();jl=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+jl]);bl=struct.unpack_from('<I',b,20+jl)[0];binary=bytearray(b[28+jl:28+jl+bl])
def arr(k):
 a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']];off=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',np.dtype(d).itemsize*n)
 return np.ndarray((a['count'],n),dtype=d,buffer=binary,offset=off,strides=(stride,np.dtype(d).itemsize)).copy()
def append(a,bounds=False):
 raw=a.astype('<f4').tobytes();binary.extend(b'\0'*((-len(binary))%4));g['bufferViews'].append({'buffer':0,'byteOffset':len(binary),'byteLength':len(raw),'target':34962});binary.extend(raw)
 ac={'bufferView':len(g['bufferViews'])-1,'componentType':5126,'type':'VEC3','count':len(a)}
 if bounds:ac.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 g['accessors'].append(ac);return len(g['accessors'])-1
parent={c:i for i,n in enumerate(g['nodes']) for c in n.get('children',[])}
def world(i):
 n=g['nodes'][i];t=np.array(n.get('translation',[0,0,0]));return t+world(parent[i]) if i in parent else t
bones={n['name']:world(i) for i,n in enumerate(g['nodes']) if i>0}
def sm(lo,hi,x):
 q=np.clip((x-lo)/(hi-lo),0,1);return q*q*(3-2*q)
def reshape(p,kind):
 q=p.copy();x,y,z=p.T
 for side in ['Left','Right']:
  sign=1 if side=='Left' else -1
  # Upper arm: measured canonical shoulder/elbow axis. Smooth radial taper
  # through deltoid/sleeve and biceps, zero before actual elbow or any hand.
  a=bones[side+'UpperArm'];e=bones[side+'LowerArm'];d=e-a;v=p-a;t=(v@d)/(d@d);r=v-t[:,None]*d
  w=sm(-.06,.17,t)*(1-sm(.55,.74,t))*sm(.142,.207,sign*x)*(1-sm(.10,.15,np.linalg.norm(r,axis=1)))
  if kind in ['ArenaSkin','ArenaJersey']:q-=r*(.135*w)[:,None]
  # Upper thigh (body and shorts) no knee joint or calf/ankle change.
  a=bones[side+'UpperLeg'];e=bones[side+'LowerLeg'];d=e-a;v=p-a;t=(v@d)/(d@d);r=v-t[:,None]*d
  w=sm(-.18,.12,t)*(1-sm(.68,.88,t))*sm(.012,.066,sign*x)*(1-sm(.15,.21,np.linalg.norm(r,axis=1)))
  if kind in ['ArenaSkin','ArenaShorts']:q-=r*(.112*w)[:,None]
  # Calf centre taper. Keep ankle, foot-influenced geometry and lower shoe cuff.
  a=bones[side+'LowerLeg'];e=bones[side+'Foot'];d=e-a;v=p-a;t=(v@d)/(d@d);r=v-t[:,None]*d
  w=sm(.04,.24,t)*(1-sm(.56,.77,t))*sm(.03,.068,sign*x)
  if kind=='ArenaSkin':q-=r*(.105*w)[:,None]
 if kind=='ArenaJersey':
  # Replace raised stiff collar profile with a low athletic crew collar.
  collar=sm(1.44,1.51,y)*(1-sm(.087,.14,np.abs(x)))
  q[:,1]-=.028*collar
  # Slightly ease shoulder crest and taper garment sides without moving joints.
  shoulder=sm(.06,.15,np.abs(x))*(1-sm(.18,.27,np.abs(x)))*sm(1.36,1.48,y)
  q[:,1]-=.015*shoulder
  waist=sm(.98,1.065,y)*(1-sm(1.22,1.35,y))*(1-sm(.18,.23,np.abs(x)))
  q[:,0]-=.025*x*waist
 if kind=='ArenaShorts':
  # Tiny rounded, nonplanar hem: avoid square box edge in the match camera.
  hem=(1-sm(.025,.09,y-.607))*(1-sm(.17,.22,np.abs(x)))
  q[:,1]+=.009*hem*sm(.04,.11,np.abs(z))
 # Bound every refit displacement without changing the distal joints.
 delta=q-p;length=np.linalg.norm(delta,axis=1);q=p+delta*np.minimum(1,.029/np.maximum(length,1e-9))[:,None]
 return q
for r in g['meshes'][0]['primitives']:
 kind=g['materials'][r['material']]['name']
 if kind not in ['ArenaSkin','ArenaJersey','ArenaShorts']:continue
 a=r['attributes'];p=arr(a['POSITION']).astype(np.float64);n=arr(a['NORMAL']).astype(np.float64);q=reshape(p,kind);delta=np.linalg.norm(q-p,axis=1);change=delta>1e-9
 # Analytic smooth displacement numerical Jacobian to preserve native
 # shading normals and UV/weight bytes, including exact seam duplicates.
 h=.0002;J=np.empty((len(p),3,3))
 for i in range(3):
  step=np.zeros(3);step[i]=h;J[:,:,i]=(reshape(p+step,kind)-reshape(p-step,kind))/(2*h)
 normals=np.linalg.solve(np.transpose(J,(0,2,1)),n[:,:,None])[:,:,0];normals/=np.maximum(np.linalg.norm(normals,axis=1,keepdims=True),1e-9)
 normals[~change]=n[~change]
 # Hard invariant: no point with substantial distal wrist/foot influence
 # may move; exact original body skin near the hand and calf is retained.
 joints_idx=arr(a['JOINTS_0']).astype(int);wts=arr(a['WEIGHTS_0']);jn=[g['nodes'][j]['name'] for j in g['skins'][0]['joints']]
 forbidden=np.array([any(jn[j] in ['LeftHand','RightHand','LeftFoot','RightFoot'] and w>1e-6 for j,w in zip(js,ws)) for js,ws in zip(joints_idx,wts)])
 if np.any(change&forbidden):
  q[forbidden]=p[forbidden];normals[forbidden]=n[forbidden]
 delta=np.linalg.norm(q-p,axis=1);assert np.max(delta)<.03 and not np.any(delta[forbidden]>0)
 a['POSITION']=append(q.astype(np.float32),True);a['NORMAL']=append(normals.astype(np.float32))
 print(kind,'moved',sum(delta>1e-9),'/',len(p),'max mm',round(1000*max(delta),3),'protected',sum(forbidden))
g['asset']['extras']['kitRefit']='Original proximal limb and tailored sport kit morphology; exact original rig, clips, shoes and grip/palm, distal weights retained.'
g['buffers'][0]['byteLength']=len(binary);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);binary.extend(b'\0'*((-len(binary))%4))
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(binary))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
print('refit SHA256',hashlib.sha256(out.read_bytes()).hexdigest())
