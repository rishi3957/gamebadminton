"""Original proportion refit of V56's licensed athletic female body and kit.
No new source mesh, runtime motion or skeleton changes. Apply the same smooth
coordinate map to visible skin and clothes, protect canonical neck/face,
native hand contacts, every hand/foot-influenced point, shoes and UV topology.
"""
import json,struct,os,sys,hashlib
from pathlib import Path
import numpy as np
from scipy.spatial import cKDTree
base=Path(sys.argv[1]);out=Path(sys.argv[2]);b=base.read_bytes();L=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+L]);buf=bytearray(b[28+L:]);factor=float(os.environ.get('ARENA_FEMALE_REFIT_SCALE','1'))
def arr(k):
 a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];dt={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];return np.ndarray((a['count'],n),dtype=dt,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(dt).itemsize),np.dtype(dt).itemsize)).copy()
def append(a,bounds=False):
 buf.extend(b'\0'*((-len(buf))%4));g['bufferViews'].append({'buffer':0,'byteOffset':len(buf),'byteLength':a.nbytes,'target':34962});buf.extend(a.tobytes())
 d={'bufferView':len(g['bufferViews'])-1,'componentType':5126,'type':'VEC3','count':len(a)}
 if bounds:d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 g['accessors'].append(d);return len(g['accessors'])-1
bones={}
def walk(i,p):
 n=g['nodes'][i];q=p+np.array(n.get('translation',[0,0,0]));bones[n['name']]=q
 for c in n.get('children',[]):walk(c,q)
for i in g['scenes'][0]['nodes']:walk(i,np.zeros(3))
names=[g['nodes'][i]['name'] for i in g['skins'][0]['joints']]
def sm(lo,hi,x):
 q=np.clip((x-lo)/(hi-lo),0,1);return q*q*(3-2*q)
def shape(p):
 q=p.copy();x,y,z=p.T;ax=np.abs(x)
 # Softer shoulder profile and athletic upper-body proportion. Torso
 # waist remains natural; hip-to-shoulder ratio is the main distinction.
 chest=sm(1.09,1.16,y)*(1-sm(1.405,1.465,y))*(1-sm(.155,.208,ax))
 q[:,0]-=.115*x*chest
 q[:,2]-=.065*(z+.0225)*chest
 # Slight natural front fabric contour through the upper torso, suited
 # to a performance jersey, without sculpted/exposed anatomy.
 front=sm(1.17,1.235,y)*(1-sm(1.31,1.375,y))*sm(.025,.065,ax)*(1-sm(.135,.182,ax))*sm(.010,.065,z)
 q[:,2]+=.009*front
 # Sloped relaxed shoulder crest; actual collar edge and lining remain
 # unchanged. Preserve space around the canonical upper-arm joint.
 shoulder=sm(.083,.143,ax)*(1-sm(.225,.285,ax))*sm(1.338,1.417,y)*(1-sm(1.452,1.485,y))
 q[:,1]-=.018*shoulder
 # More natural adult athletic female pelvis and hip silhouette with
 # gradual transition to the same jersey hem and below-waist shorts.
 waist=sm(.995,1.055,y)*(1-sm(1.11,1.195,y))*(1-sm(.175,.225,ax))
 q[:,0]-=.038*x*waist
 hip=sm(.755,.86,y)*(1-sm(.975,1.075,y))*sm(.018,.085,ax)*(1-sm(.195,.235,ax))
 q[:,0]+=.103*x*hip
 rear=hip*(1-sm(-.085,-.025,z))
 q[:,2]-=.011*rear
 # Independent radial refinement around actual canonical limb axes.
 # This keeps the bones fixed inside body volume and maintains smooth
 # limb attachment. Skin and jersey/shorts share exactly one map.
 for side in ['Left','Right']:
  sign=1 if side=='Left' else -1
  a,e=bones[side+'UpperArm'],bones[side+'LowerArm'];d=e-a;v=p-a;t=(v@d)/(d@d);r=v-t[:,None]*d
  influence=sm(-.14,.08,t)*(1-sm(.26,.44,t))*sm(.129,.19,sign*x)*(1-sm(.135,.20,np.linalg.norm(r,axis=1)))
  q-=r*(.26*influence)[:,None]
  a,e=bones[side+'UpperLeg'],bones[side+'LowerLeg'];d=e-a;v=p-a;t=(v@d)/(d@d);r=v-t[:,None]*d
  influence=sm(-.08,.14,t)*(1-sm(.52,.86,t))*sm(.011,.064,sign*x)*(1-sm(.125,.19,np.linalg.norm(r,axis=1)))
  q+=r*(.085*influence)[:,None]
  a,e=bones[side+'LowerLeg'],bones[side+'Foot'];d=e-a;v=p-a;t=(v@d)/(d@d);r=v-t[:,None]*d
  influence=sm(.07,.24,t)*(1-sm(.57,.78,t))*sm(.034,.069,sign*x)
  q-=r*(.08*influence)[:,None]
 # Preserve actual collar bore smoothly from midclavicle into neckline;
 # the exact collar facing and explicit edge vertices are additionally
 # frozen below. No alterations to canonical face/neck geometry.
 protect=sm(1.405,1.455,y)*(1-sm(.083,.127,ax))
 delta=(q-p)*(1-protect[:,None])*factor
 length=np.linalg.norm(delta,axis=1);delta*=np.minimum(1,.037/np.maximum(length,1e-9))[:,None]
 return p+delta
prims=g['meshes'][0]['primitives'];mainJersey=next(p for p in reversed(prims) if g['materials'][p['material']]['name']=='ArenaJersey')
lining=next((p for p in prims if p is not mainJersey and g['materials'][p['material']]['name']=='ArenaJersey'),None)
linTree=cKDTree(arr(lining['attributes']['POSITION'])) if lining else None
for r in prims:
 kind=g['materials'][r['material']]['name']
 if kind not in ['ArenaSkin','ArenaShorts','ArenaJersey'] or (kind=='ArenaJersey' and r is not mainJersey):continue
 a=r['attributes'];p=arr(a['POSITION']).astype(np.float64);n=arr(a['NORMAL']).astype(np.float64);js=arr(a['JOINTS_0']);ws=arr(a['WEIGHTS_0'])
 protected=np.array([any(names[j] in ['LeftHand','RightHand','LeftFoot','RightFoot'] and w>1e-6 for j,w in zip(js,ww)) for js,ww in zip(js,ws)])
 # Keep all actual native lower arm skin and wrist even where some
 # vertices have no hand influence. Foot/shoe attachments remain exact.
 if kind=='ArenaSkin':
  protected|=np.array([any(names[j] in ['LeftLowerArm','RightLowerArm'] and w>.01 for j,w in zip(js,ww)) for js,ww in zip(js,ws)])
  protected|=(p[:,1]<.245)|((np.abs(p[:,0])>.235)&(p[:,1]<1.12))
 if kind=='ArenaJersey' and linTree is not None:
  protected|=(linTree.query(p,k=1)[0]<.00001)
  protected|=((np.abs(p[:,0])<.09)&(p[:,1]>1.44))
 q=shape(p);q[protected]=p[protected]
 delta=np.linalg.norm(q-p,axis=1);change=delta>1e-9
 # Smooth Jacobian normal transform; unchanged normals remain exact.
 h=.00008;J=np.empty((len(p),3,3))
 for i in range(3):
  step=np.zeros(3);step[i]=h;J[:,:,i]=(shape(p+step)-shape(p-step))/(2*h)
 det=np.linalg.det(J);assert det[change].min()>.20,(kind,det[change].min())
 nn=np.linalg.solve(np.transpose(J,(0,2,1)),n[:,:,None])[:,:,0];nn/=np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
 nn[~change]=n[~change];assert not np.any(delta[protected]>0)
 a['POSITION']=append(q.astype(np.float32),True);a['NORMAL']=append(nn.astype(np.float32))
 print(kind,'moved',sum(change),'/',len(p),'protected',sum(protected),'max mm',round(delta.max()*1000,3),'min differential det',round(det[change].min(),4))
g['asset']['extras']['femaleAthleticBodyRefit']='Original natural athletic female torso/shoulder/hip/limb and existing performance-kit silhouette; exact V56 canonical rig, native hands and shoes, collar/neck/face.'
g['buffers'][0]['byteLength']=len(buf);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);buf.extend(b'\0'*((-len(buf))%4))
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(buf))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print('SHA256',hashlib.sha256(out.read_bytes()).hexdigest())
