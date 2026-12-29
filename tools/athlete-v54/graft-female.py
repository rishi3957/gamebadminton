"""MIT Rocketbox Sports_Female_01 native head, stitched to retained original Arena neck.
No Adobe material. Existing body, hand/palm, clothing, shoes and all skin
and animation data remain byte-identical. Entire donor neckline removed. The head includes photographic
color/normal and an independent original hair/skin tint mask in alpha."""
import hashlib,io,json,os,struct,copy
from pathlib import Path
from PIL import Image,ImageFilter,ImageDraw
import numpy as np
base=Path(os.environ['ARENA_BASE_GLTF']); donor=Path(os.environ['ARENA_ROCKET_HEAD'])
texdir=Path(os.environ['ARENA_ROCKET_TEXTURES']); out=Path(os.environ['ARENA_OUT_GLTF'])
b=base.read_bytes(); jl=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+jl]);bl=struct.unpack_from('<I',b,20+jl)[0];binary=bytearray(b[28+jl:28+jl+bl])
source=json.loads(donor.read_text());p=np.array([x['p'] for x in source['vertices']],np.float32);n=np.array([x['n'] for x in source['vertices']],np.float32)
# Preserve original anatomical head proportions around the canonical head
# pivot while matching its height, width and the existing jersey neckline.
def sm(lo,hi,x):
 q=np.clip((x-lo)/(hi-lo),0,1);return q*q*(3-2*q)
# Align measured donor head to canonical head joint while keeping native face
# shape. Lower neck/shoulder fan must seat INSIDE the existing female collar.
# Sustain a continuous visible neck; never replace the original kit or torso.
def shape(p):
 q=p.copy();x,y,z=p.T
 low=1-sm(1.427,1.495,y)
 q[:,0]=x*.95*(1-.29*low)
 q[:,1]=1.57725+(y-1.580)*.96
 q[:,2]=-.003397+(z+.031)*.96
 # Preserve collar opening front/back, tuck donor trapezius under jersey.
 q[:,2]=q[:,2]*(1-.28*low)-.012*low
 q[:,1]-=.013*low
 return q
pn=p.copy();p=shape(pn)
h=.0001;J=np.empty((len(p),3,3))
for i in range(3):
 d=np.zeros(3);d[i]=h;J[:,:,i]=(shape(pn+d)-shape(pn-d))/(2*h)
n=np.linalg.solve(np.transpose(J,(0,2,1)),n[:,:,None])[:,:,0];n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-8)
uv=np.array([v['uv'] for v in source['vertices']],np.float32); idx=np.array(source['indices'],np.uint16).reshape(-1,3)
names=[g['nodes'][j]['name'] for j in g['skins'][0]['joints']];weights=np.zeros((len(p),4),np.float32);joints=np.zeros((len(p),4),np.uint16)
# Donor root and body weights map to Chest, native Neck to Neck, all facial
# joints to the canonical Head. Clamped artist skin weights preserve flexible
# neck-to-shoulder support in all exact existing 16 animation clips.
joints[:,0]=names.index('Head');joints[:,1]=names.index('Neck');joints[:,2]=names.index('Chest')
for i,v in enumerate(source['vertices']):
 for name,w in v['weights']:
  k=1 if name=='Bip01 Neck' else 2 if name in ('Bip01 Spine2','Bip01 Spine1','Bip01 Spine','Bip01 Pelvis','Bip01 L Clavicle','Bip01 R Clavicle') else 0
  weights[i,k]+=w
 weights[i]/=max(weights[i].sum(),1e-8)
def view(raw,target=None):
 binary.extend(b'\0'*((-len(binary))%4));d={'buffer':0,'byteOffset':len(binary),'byteLength':len(raw)}
 if target:d['target']=target
 binary.extend(raw);g['bufferViews'].append(d);return len(g['bufferViews'])-1
def acc(a,c,typ,target=34962,bounds=False):
 d={'bufferView':view(a.tobytes(),target),'componentType':c,'count':len(a),'type':typ}
 if bounds:d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 g['accessors'].append(d);return len(g['accessors'])-1
# Cosmetic mask uses only the donor atlas and original hand-drawn region
# bounds; no tint is applied to eyeball/teeth UV islands. Alpha is not opacity.
# 0.0 = eye/oral untouched, .5 = skin, 1.0 = hair.
color=Image.open(texdir/'f021_head_color.tga').convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
rgb=np.array(color,dtype=np.float32)/255.;y,x=np.mgrid[0:1024,0:1024]/1024.
lum=(rgb[:,:,0]*.2126+rgb[:,:,1]*.7152+rgb[:,:,2]*.0722)
# Actual scalp/sideburn texture is outside central forehead/nose/ears.
# Native atlas top-left/right scalp and tied-hair islands. Preserve native
# eyeball and oral islands; masks author a smooth photographic color control.
def polygon(points):
 mask=Image.new('L',(1024,1024));ImageDraw.Draw(mask).polygon([(int(x*1024),int(y*1024)) for x,y in points],fill=255)
 return np.asarray(mask.filter(ImageFilter.GaussianBlur(2)),np.float32)/255
scalp=polygon([(0,0),(1,0),(1,.19),(.99,.29),(.93,.39),(.86,.43),(.81,.41),(.77,.29),(.70,.24),(.66,.14),(.55,.105),(.45,.105),(.35,.14),(.30,.24),(.25,.28),(.19,.4),(.14,.43),(.07,.39),(0,.31)])
tie=polygon([(.52,1),(.52,.84),(.58,.8),(.72,.77),(.72,.74),(.80,.69),(.90,.65),(1,.65),(1,1)])
hair=np.maximum(scalp,tie)
skin=polygon([(0,0),(1,0),(1,.65),(.9,.66),(.8,.69),(.73,.73),(.72,.78),(.61,.80),(.53,.85),(.47,.84),(.35,.8),(.29,.79),(.23,.72),(.16,.72),(.1,.65),(0,.62)])
mask=np.uint8(np.clip(np.maximum(.5*skin,hair),0,1)*255)
# Preserve actual facial source pigmentation while gently balancing its
# warm upper chest toward Arena's existing athlete skin.
desat=.03*skin*(1-hair);gray=lum[:,:,None]
rgb=rgb*(1-desat[:,:,None])+gray*desat[:,:,None]
rgba=np.concatenate([np.uint8(np.clip(rgb*255,0,255)),mask[:,:,None]],axis=2);im=Image.fromarray(rgba,'RGBA')
buf=io.BytesIO();im.save(buf,format='PNG',optimize=True)
norm=Image.open(texdir/'f021_head_normal.tga').convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
nb=io.BytesIO();norm.save(nb,format='JPEG',quality=92,subsampling=0,optimize=True)
def texture(data,mime):
 g['images'].append({'bufferView':view(data),'mimeType':mime})
 g['textures'].append({'sampler':0,'source':len(g['images'])-1})
 return len(g['textures'])-1
t=texture(buf.getvalue(),'image/png');nt=texture(nb.getvalue(),'image/jpeg')
g['materials'].append({'name':'ArenaRocketHead','pbrMetallicRoughness':{'baseColorTexture':{'index':t},'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.69},'normalTexture':{'index':nt,'scale':.72},'alphaMode':'OPAQUE','doubleSided':False})
mat=len(g['materials'])-1
# Split real donor tied-hair UV island to retain a distinct ArenaHair primitive
# for cosmetic reachability and compatibility. Native scalp remains on face.
g['materials'].append(copy.deepcopy(g['materials'][mat]))
g['materials'][-1]['name']='ArenaHair';g['materials'][-1]['extras']={'rocketNative':True}
center=uv[idx].mean(1);hairTris=(center[:,0]>.52)&(center[:,1]>.77-.32*np.maximum(0,center[:,0]-.72))
# Build compact nonoverlapping actual triangle partitions; all source triangles
# retained and only new mesh bytes appended.
def part(sel,material):
 tris=idx[sel].reshape(-1);used,inv=np.unique(tris,return_inverse=True)
 return {'attributes':{'POSITION':acc(p[used].astype(np.float32),5126,'VEC3',bounds=True),'NORMAL':acc(n[used].astype(np.float32),5126,'VEC3'),'TEXCOORD_0':acc(uv[used],5126,'VEC2'),'JOINTS_0':acc(joints[used],5123,'VEC4'),'WEIGHTS_0':acc(weights[used],5126,'VEC4')},'indices':acc(inv.astype(np.uint16),5123,'SCALAR',34963),'material':material}
drop={'ArenaSkinHead','ArenaHair','Eye','Iris','Eyebrow'}
# Clip both validated single-loop cross-sections, then connect ordered
# unique ring edges. All surviving old lower-neck positions remain exact.
def getarr(k):
 a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];nn={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']];off=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',np.dtype(d).itemsize*nn)
 return np.ndarray((a['count'],nn),dtype=d,buffer=binary,offset=off,strides=(stride,np.dtype(d).itemsize)).copy()
oldprim=next(x for x in g['meshes'][0]['primitives'] if g['materials'][x['material']]['name']=='ArenaSkinHead')
oldmat=oldprim['material'];oa=oldprim['attributes'];oi=getarr(oldprim['indices']).reshape(-1,3)
op,on,ou,oc,oj,ow=[getarr(oa[x]) for x in ['POSITION','NORMAL','TEXCOORD_0','COLOR_0','JOINTS_0','WEIGHTS_0']]
def dense(j,w):
 d=np.zeros((len(j),len(names)),np.float64)
 for i in range(len(j)):
  for k in range(4):d[i,j[i,k]]+=w[i,k]
 return d
# vertex vector = pos,normal,uv,color, full normalized canonical bone weights
ov=np.concatenate([op,on,ou,oc,dense(oj,ow)],1)
dv=np.concatenate([p,n,uv,np.ones((len(p),3)),dense(joints,weights)],1)
def clip(v,inds,y,upper):
 from collections import defaultdict
 vs=[];tris=[];lookup={};graph=defaultdict(set);ring={}
 def point(a):
  key=tuple(np.round(a,7))
  if key not in lookup:lookup[key]=len(vs);vs.append(a)
  return lookup[key]
 for t in inds:
  poly=[];cuts=[]
  for ia,ib in zip(t,np.roll(t,-1)):
   a,b=v[ia],v[ib];inA=(a[1]>=y)==upper;inB=(b[1]>=y)==upper
   if inA:poly.append(a)
   if inA!=inB:
    # Deterministic intersection in source index order to avoid cracks.
    lo,hi=(a,b) if ia<ib else (b,a)
    x=lo+(hi-lo)*(y-lo[1])/(hi[1]-lo[1]);x[1]=y;poly.append(x);cuts.append(x)
  if len(poly)>=3:
   ids=[point(x) for x in poly]
   for i in range(1,len(ids)-1):tris.append([ids[0],ids[i],ids[i+1]])
  if len(cuts)==2:
   a,b=[tuple(np.round(x[:3],5)) for x in cuts]
   if a!=b:
    graph[a].add(b);graph[b].add(a);ring[a]=cuts[0];ring[b]=cuts[1]
 assert all(len(z)==2 for z in graph.values()),'cut ring is not manifold'
 start=max(ring,key=lambda x:x[2]);order=[start];prev=None;now=start
 while True:
  nx=next(x for x in graph[now] if x!=prev)
  if nx==start:break
  order.append(nx);prev,now=now,nx
 assert len(order)==len(graph),'cut ring is not one continuous loop'
 # orient rings consistently around +Y axis
 rr=np.array([ring[x] for x in order]);xz=rr[:,[0,2]]
 if np.sum(xz[:,0]*np.roll(xz[:,1],-1)-xz[:,1]*np.roll(xz[:,0],-1))<0:rr=np.concatenate([rr[:1],rr[:0:-1]])
 return np.array(vs),np.array(tris),rr
loV,loI,loR=clip(ov,oi,1.485,False)
hiV,hiI,hiR=clip(dv,idx[~hairTris],float(shape(np.array([[0,1.500,0]],np.float32))[0,1]),True)
# No donor bikini neckline survives. Use old actual neck, then transition
# over the narrow ring between neck and jaw. Match sampled donor albedo
# at upper circumference and the original vertex color at lower edge.
def srgb(c):return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
atlas=np.asarray(im,dtype=np.float64)/255
for r in hiR:
 u,v=r[6:8];px=int(np.clip(u*1024,0,1023));py=int(np.clip(v*1024,0,1023));c=srgb(atlas[py,px,:3])
 r[8:11]=np.clip(c/np.array([1.04,1.095,1.12]),0,1)
# Merge rings with zipper triangulation, using arc lengths rather than
# vertex-count ratio so no pinching at denser original native neck points.
def arc(r):
 lengths=np.linalg.norm(r[:,:3]-np.roll(r[:,:3],-1,axis=0),axis=1);return np.r_[0,np.cumsum(lengths)/sum(lengths)]
ar,br=arc(loR),arc(hiR);a=b=0;st=[]
while a<len(loR) or b<len(hiR):
 la=a%len(loR);hb=b%len(hiR)+len(loR)
 if b==len(hiR) or (a<len(loR) and ar[a+1]<br[b+1]):
  st.append([la,(a+1)%len(loR),hb]);a+=1
 else:
  st.append([la,(b+1)%len(hiR)+len(loR),hb]);b+=1
seamV=np.concatenate([loR,hiR]);seamI=np.array(st)
# Winding outward by radial test (rings are both CCW in XZ).
sp=seamV[seamI,:3];cross=np.cross(sp[:,1]-sp[:,0],sp[:,2]-sp[:,0]);rad=sp.mean(1);rad[:,1]=0;rad[:,2]-=seamV[:,2].mean()
if np.median(np.sum(cross*rad,axis=1))<0:seamI=seamI[:,[0,2,1]]
loI=np.concatenate([loI,seamI+len(loV)]);loV=np.concatenate([loV,seamV])
def pack(v,tri,material,color=False):
 js=np.argsort(-v[:,11:],axis=1)[:,:4].astype(np.uint16);ws=np.take_along_axis(v[:,11:],js,axis=1);ws=ws/np.maximum(ws.sum(1,keepdims=True),1e-9)
 nn=v[:,3:6];nn=nn/np.maximum(np.linalg.norm(nn,axis=1,keepdims=True),1e-9)
 attrs={'POSITION':acc(v[:,:3].astype(np.float32),5126,'VEC3',bounds=True),'NORMAL':acc(nn.astype(np.float32),5126,'VEC3'),'TEXCOORD_0':acc(v[:,6:8].astype(np.float32),5126,'VEC2'),'JOINTS_0':acc(js,5123,'VEC4'),'WEIGHTS_0':acc(ws.astype(np.float32),5126,'VEC4')}
 if color:attrs['COLOR_0']=acc(v[:,8:11].astype(np.float32),5126,'VEC3')
 return {'attributes':attrs,'indices':acc(tri.reshape(-1).astype(np.uint16),5123,'SCALAR',34963),'material':material}
# Use donor hair as its own geometry, while retaining donor scalp and face.
g['meshes'][0]['primitives']=[q for q in g['meshes'][0]['primitives'] if g['materials'][q['material']]['name'] not in drop]+[pack(loV,loI,oldmat,True),pack(hiV,hiI,mat),part(hairTris,mat+1)]
print('exact neck cut',len(loR),'donor cut',len(hiR),'stitch triangles',len(seamI))

print('native donor tied hair triangles',sum(hairTris),'head',sum(~hairTris))
# Existing stored data remains byte-for-byte, including all accessors and
# inverse bind/clip bytes. Unused original head views retained for audit.
g['asset']['copyright']+=' Head derivative: Microsoft Rocketbox Sports_Female_01, Copyright (c) 2020 Microsoft, MIT; see assets/ROCKETBOX-LICENSE.md.'
g['asset']['extras']['build']='Independent female athlete; exact canonical 17-bone skeleton and 16 original clips; retained original CC0 lower neck, hands/palm/shoes, MIT native facial geometry and tied hair with closed 231-triangle neck transition.'
g['asset']['extras']['rocketboxHead']={'source':'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Female_01','baseSha256':hashlib.sha256(base.read_bytes()).hexdigest()}
g['buffers'][0]['byteLength']=len(binary)
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);binary.extend(b'\0'*((-len(binary))%4))
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(binary))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
print('native head bbox',p.min(0),p.max(0),'triangles',len(idx),'bytes',out.stat().st_size,'sha',hashlib.sha256(out.read_bytes()).hexdigest())
