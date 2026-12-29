import struct,json,numpy as np,sys,io
from PIL import Image
from pathlib import Path
src=Path(sys.argv[1]).read_bytes(); n=struct.unpack_from('<I',src,12)[0]; g=json.loads(src[20:20+n]); data=src[28+n:]; v=np.frombuffer(data,dtype='<f4',count=7270*3).reshape(-1,3); norm=np.frombuffer(data,dtype='<f4',offset=87240,count=7270*3).reshape(-1,3); uv=np.frombuffer(data,dtype='<f4',offset=174480,count=7270*2).reshape(-1,2); faces=np.frombuffer(data,dtype='<u2',offset=232640,count=23640).reshape(-1,3)
mask=v[:,2]<.11; assert not np.any(mask[faces].any(1)&~mask[faces].all(1))
keep=faces[mask[faces].all(1)]; assert len(keep)<7880
# Weld duplicates for separating frame component, retaining all source UVs.
u,inv=np.unique(np.round(v,6),axis=0,return_inverse=True); parent=list(range(len(u)))
def find(x):
 while parent[x]!=x:parent[x]=parent[parent[x]];x=parent[x]
 return x
for a,b,c in inv[keep]:
 a=find(a);parent[find(b)]=a;parent[find(c)]=a
roots=np.array([find(x) for x in inv]); frame=roots[np.argmax(v[:,0])]; groups=[keep[roots[keep[:,0]]!=frame],keep[roots[keep[:,0]]==frame]]
assert len(groups[1])>0
# Local pivot and stringbed match the existing .63-Y contact and .31 x .394 head.
x,y,z=v.T; xp=np.array([-.000309812,.2127,.4389,.664887488]); yp=np.array([0,.28,.433,.827]); sy=np.interp(x,xp,yp); sx=np.interp(x,[0,.2127,.4389,.665],[1.67,1.67,1.5578,1.5578]); center=np.interp(x,[0,.2127,.4389,.665],[.0155,.01335,.0066,.0066]); sz=np.interp(x,[0,.2127,.4389,.665],[1.54,1.54,1.0,1.0]); pos=np.column_stack((z*sx,sy,(y-center)*sz)).astype('<f4'); longitudinal=np.diff(yp)/np.diff(xp); slope=longitudinal[np.clip(np.searchsorted(xp,x)-1,0,2)]; no=np.column_stack((norm[:,2]/sx,norm[:,0]/slope,norm[:,1]/sz));no=(no/np.maximum(1e-8,np.linalg.norm(no,axis=1)[:,None])).astype('<f4')
out=bytearray(); views=[]; access=[]
def view(blob,target=None):
 while len(out)%4:out.append(0)
 i=len(views);views.append(dict(buffer=0,byteOffset=len(out),byteLength=len(blob)));out.extend(blob)
 if target:views[-1]['target']=target
 return i
def accessor(a,typ,ctype,target,bounds=False):
 i=len(access);access.append(dict(bufferView=view(a.tobytes(),target),componentType=ctype,count=len(a),type=typ))
 if bounds:access[-1].update(min=a.min(0).tolist(),max=a.max(0).tolist())
 return i
prims=[]
for i,f in enumerate(groups):
 inds,remap=np.unique(f,return_inverse=True); p=pos[inds]; attr={'POSITION':accessor(p,'VEC3',5126,34962,True),'NORMAL':accessor(no[inds],'VEC3',5126,34962),'TEXCOORD_0':accessor(uv[inds],'VEC2',5126,34962)}; ix=accessor(remap.ravel().astype('<u2'),'SCALAR',5123,34963); prims.append(dict(attributes=attr,indices=ix,material=i))
for im in g['images']:
 old=g['bufferViews'][im['bufferView']];original=data[old['byteOffset']:old['byteOffset']+old['byteLength']]; image=Image.open(io.BytesIO(original)); image.thumbnail((1024,1024),Image.Resampling.LANCZOS); encoded=io.BytesIO();image.save(encoded,format='JPEG',quality=92,subsampling=0,optimize=True);im['bufferView']=view(encoded.getvalue())
g['materials']=[g['materials'][0],dict(g['materials'][0],name='Grab3DFrame')];g['nodes']=[dict(mesh=0,name='Grab3DRacket')];g['scenes']=[dict(nodes=[0])];g['meshes']=[dict(name='Grab3DRacket',primitives=prims)];g['accessors']=access;g['bufferViews']=views
while len(out)%4:out.append(0)
g['buffers']=[dict(byteLength=len(out))];j=json.dumps(g,separators=(',',':')).encode();j+=b' ' *((-len(j))%4)
Path(sys.argv[2]).write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(out))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(out),b'BIN\0')+out)
print('retained racket triangles',len(keep),'removed shuttle',len(faces)-len(keep),'frame',len(groups[1]),'bounds',pos[mask].min(0),pos[mask].max(0))
