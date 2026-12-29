"""Original detailing of the exact V68 CC0 Grab3D racket derivative.

Preserve every original position/normal/index/UV byte; paint only its existing
handle, butt, cone, carbon shaft and T-joint UV islands. Add small dark grommet
faces where the actual original string components terminate at the frame.
Usage: python tools/detail-grab3d-racket.py v68-racket.glb racket.glb
"""
import io,json,math,struct,sys
from pathlib import Path
import numpy as np
from PIL import Image
src=Path(sys.argv[1]).read_bytes();n=struct.unpack_from('<I',src,12)[0];g=json.loads(src[20:20+n]);binary=src[28+n:]
assert len(g['meshes'][0]['primitives'])==2 and g['materials'][1]['name']=='Grab3DFrame'
def acc(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];dt={5126:'<f4',5123:'<u2'}[a['componentType']];d={'VEC3':3,'VEC2':2,'SCALAR':1}[a['type']]
 return np.frombuffer(binary,dtype=dt,count=a['count']*d,offset=v.get('byteOffset',0)+a.get('byteOffset',0)).reshape(-1,d)
body,frame=g['meshes'][0]['primitives'];pos=acc(body['attributes']['POSITION']);uv=acc(body['attributes']['TEXCOORD_0']);faces=acc(body['indices']).reshape(-1,3);ring=acc(frame['attributes']['POSITION'])
# Weld only for classification; the original source vertices/UVs remain intact.
u,inv=np.unique(np.round(pos,6),axis=0,return_inverse=True);parent=np.arange(len(u))
def find(i):
 while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
 return i
for a,b,c in inv[faces]:
 a=find(a);parent[find(b)]=a;parent[find(c)]=a
roots=np.array([find(i) for i in inv]);components={};strings=[]
for r in sorted(set(roots)):
 q=pos[roots==r];lo=q.min(0);hi=q.max(0)
 if lo[1]>.44:strings.append(q);continue
 if hi[1]<.022:kind='butt'
 elif lo[1]<.03 and hi[1]<.25:kind='wrap'
 elif lo[1]>.22 and hi[1]<=.281:kind='cone'
 elif lo[1]>.25 and hi[1]>.40 and hi[1]<.43:kind='shaft'
 elif lo[1]>.40 and hi[1]<.44:kind='joint'
 else:continue
 components[r]=kind
assert set(components.values())=={'butt','wrap','cone','shaft','joint'} and len(strings)>=35
image_index=g['textures'][g['materials'][0]['pbrMetallicRoughness']['baseColorTexture']['index']]['source'];image_view=g['images'][image_index]['bufferView'];view=g['bufferViews'][image_view]
im=Image.open(io.BytesIO(binary[view['byteOffset']:view['byteOffset']+view['byteLength']])).convert('RGB');pixels=np.asarray(im).copy();H,W=pixels.shape[:2];touched={k:np.zeros((H,W),bool) for k in set(components.values())}
def paint(kind,xyz,old):
 x,y,z=xyz.T;angle=np.arctan2(z,x)/(2*np.pi)
 if kind=='wrap':
  phase=np.mod(y/.027+angle,1);seam=phase<.085;edge=(phase>=.085)&(phase<.135);grain=((np.sin(2*np.pi*y/.0037)*np.sin(2*np.pi*angle*58))*3.5)
  col=np.tile([56.,62.,62.],(len(y),1));col+=grain[:,None];col[seam]*=.55;col[edge]*=1.23
 elif kind=='shaft':
  weave=np.sin(2*np.pi*(y/.008+angle*9))*np.sin(2*np.pi*(y/.008-angle*9));col=np.tile([45.,51.,56.],(len(y),1))+weave[:,None]*9
  stripe=(abs(y-.302)<.0018)|(abs(y-.392)<.0016);col[stripe]=[131,190,181]
 elif kind=='cone':
  col=np.tile([46.,55.,58.],(len(y),1));stripe=(y>.258)&(y<.261);col[stripe]=[105,194,170];col[(y>.273)&(y<.276)]=[111,127,127]
 elif kind=='joint':
  col=np.tile([55.,63.,66.],(len(y),1));col[(y>.421)&(y<.424)]=[125,175,161]
 else:
  col=np.tile([35.,42.,46.],(len(y),1));col[(y>.005)&(y<.008)]=[100,189,165]
 # Preserve gentle original baked tonal variation without its bright paint.
 shade=.78+.22*(old.mean(1)/255);return np.clip(col*shade[:,None],0,255).astype(np.uint8)
for f in faces:
 kind=components.get(roots[f[0]])
 if not kind:continue
 q=uv[f]*np.array([W-1,H-1]);x0=max(0,int(np.floor(q[:,0].min())));x1=min(W-1,int(np.ceil(q[:,0].max())));y0=max(0,int(np.floor(q[:,1].min())));y1=min(H-1,int(np.ceil(q[:,1].max())))
 if x1<x0 or y1<y0:continue
 A=np.column_stack((q[1]-q[0],q[2]-q[0]));det=np.linalg.det(A)
 if abs(det)<1e-7:continue
 yy,xx=np.mgrid[y0:y1+1,x0:x1+1];p=np.column_stack((xx.ravel()+.5,yy.ravel()+.5));b=(p-q[0])@np.linalg.inv(A).T;weights=np.column_stack((1-b.sum(1),b));mask=(weights>=-.004).all(1)
 if not mask.any():continue
 X=xx.ravel()[mask];Y=yy.ravel()[mask];xyz=weights[mask]@pos[f];pixels[Y,X]=paint(kind,xyz,pixels[Y,X]);touched[kind][Y,X]=True
print('painted UV pixels',{k:int(v.sum()) for k,v in touched.items()})
assert all(v.sum()>25 for v in touched.values())
# Two-pixel UV island bleed guard: the original grip was bright yellow.
# Extend only the newly painted pixels at their boundaries so mipmaps do
# not introduce a yellow seam outside the original geometry.
mask=np.logical_or.reduce(list(touched.values()))
for _ in range(2):
 previous=mask.copy();source=pixels.copy()
 for dy,dx in [(0,1),(0,-1),(1,0),(-1,0)]:
  ys=slice(max(0,dy),H+min(0,dy));xs=slice(max(0,dx),W+min(0,dx));ys0=slice(max(0,-dy),H+min(0,-dy));xs0=slice(max(0,-dx),W+min(0,-dx))
  fill=previous[ys0,xs0]&~mask[ys,xs];pixels[ys,xs][fill]=source[ys0,xs0][fill];mask[ys,xs][fill]=True
encoded=io.BytesIO();Image.fromarray(pixels).save(encoded,format='JPEG',quality=92,subsampling=0,optimize=True)
# Repack original bufferViews, retaining accessor indices and original fields.
out=bytearray();views=g['bufferViews'];access=g['accessors']
def blob(data,target=None):
 while len(out)%4:out.append(0)
 i=len(views);entry={'buffer':0,'byteOffset':len(out),'byteLength':len(data)}
 if target:entry['target']=target
 views.append(entry);out.extend(data);return i
for i,v in enumerate(views[:]):
 data=encoded.getvalue() if i==image_view else binary[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]
 while len(out)%4:out.append(0)
 v['byteOffset']=len(out);v['byteLength']=len(data);out.extend(data)
def accessor(a,typ,ctype,target,bounds=False):
 i=len(access);entry={'bufferView':blob(a.tobytes(),target),'componentType':ctype,'count':len(a),'type':typ}
 if bounds:entry.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 access.append(entry);return i
# Place a tiny low-poly black grommet face above each genuine string endpoint.
# The original strings and frame are unchanged, and no detail enters the
# handle/grip region. Do not put duplicate points at shared string corners.
points=[]
for q in strings:
 axis=int(np.argmax(np.ptp(q,axis=0)[:2]));order=np.argsort(q[:,axis]);k=max(3,len(order)//5)
 for idx in [order[:k],order[-k:]]:
  end=q[idx].mean(0);d=np.array([end[0],end[1]-.63]);d/=np.linalg.norm(d);center=end[:2]+d*.0038
  if any(np.linalg.norm(center-p)<.0035 for p in points):continue
  points.append(center)
P=[];N=[];I=[];sides=6;radius=.0021
for center in points:
 d=np.linalg.norm(ring[:,:2]-center,axis=1);near=ring[np.argsort(d)[:12],2]
 for sign in [-1,1]:
  surface=(min(near) if sign<0 else max(near))+sign*.00045
  base=len(P);P.append([center[0],center[1],surface]);N.append([0,0,sign])
  for k in range(sides):
   a=2*np.pi*k/sides;P.append([center[0]+radius*np.cos(a),center[1]+radius*np.sin(a),surface]);N.append([0,0,sign])
  for k in range(sides):
   a=base+1+k;b=base+1+(k+1)%sides;I.extend([base,a,b] if sign>0 else [base,b,a])
P=np.asarray(P,dtype='<f4');N=np.asarray(N,dtype='<f4');I=np.asarray(I,dtype='<u2')
assert len(points)>=60 and P[:,1].min()>.43 and P[:,1].max()<.8279 and np.abs(P[:,0]).max()<.156
material=len(g['materials']);g['materials'].append({'name':'ArenaStringGrommets','doubleSided':False,'pbrMetallicRoughness':{'baseColorFactor':[.038,.051,.052,1],'metallicFactor':.12,'roughnessFactor':.76}})
g['meshes'][0]['primitives'].append({'attributes':{'POSITION':accessor(P,'VEC3',5126,34962,True),'NORMAL':accessor(N,'VEC3',5126,34962)},'indices':accessor(I,'SCALAR',5123,34963),'material':material})
while len(out)%4:out.append(0)
g['buffers'][0]['byteLength']=len(out);g.setdefault('extras',{})['arenaDetail']={'originalTriangles':4392,'actualStringEndpoints':len(points),'grommetTriangles':len(I)//3,'gripGeometryUnchanged':True}
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
Path(sys.argv[2]).write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(out))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(out),b'BIN\0')+out)
print('V69 original detailing',len(points),'actual string endpoints,',len(I)//3,'detail triangles')
