"""Retarget the actual CC0 Grab3D female mesh (not a visual reference).
Use exact V60 canonical hand/palm and sole geometry, donor fused body/hair/kit,
source UV and normal atlas; no donor generic locomotion replacing court clips.
"""
import copy,collections,hashlib,io,json,os,struct,sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import distance_transform_edt
from PIL import Image,ImageDraw,ImageFilter
base=Path(sys.argv[1]);donor=Path(sys.argv[2]);sourceglb=Path(sys.argv[3]);out=Path(sys.argv[4])
def read(p):
 b=p.read_bytes();L=struct.unpack_from('<I',b,12)[0];return b,json.loads(b[20:20+L]),bytearray(b[28+L:])
raw,g,buf=read(base);srcRaw,srcG,srcBuf=read(sourceglb);s=json.loads(donor.read_text())
def arr(k):
 a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];return np.ndarray((a['count'],n),dtype=d,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(d).itemsize),np.dtype(d).itemsize)).copy()
def view(data,target=None):
 buf.extend(b'\0'*((-len(buf))%4));x={'buffer':0,'byteOffset':len(buf),'byteLength':len(data)}
 if target:x['target']=target
 buf.extend(data);g['bufferViews'].append(x);return len(g['bufferViews'])-1
def acc(a,c,typ,target=34962,bounds=False):
 x={'bufferView':view(a.tobytes(),target),'componentType':c,'type':typ,'count':len(a)}
 if bounds:x.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 g['accessors'].append(x);return len(g['accessors'])-1
target={}
def walk(i,p):
 n=g['nodes'][i];q=p+np.array(n.get('translation',[0,0,0]));target[n['name']]=q
 for c in n.get('children',[]):walk(c,q)
for i in g['scenes'][0]['nodes']:walk(i,np.zeros(3))
names=[g['nodes'][i]['name'] for i in g['skins'][0]['joints']]
S={k:np.array(v) for k,v in s['bones'].items()}
p0=np.array([x['p'] for x in s['vertices']],np.float64);uv=np.array([x['uv'] for x in s['vertices']],np.float64);idx=np.array(s['indices'],np.int32).reshape(-1,3)
sourceNames=list(S);sourceW=np.zeros((len(p0),len(sourceNames)))
for i,v in enumerate(s['vertices']):
 for k,w in v['w']:
  if k in sourceNames:sourceW[i,sourceNames.index(k)]+=w
sourceW/=np.maximum(sourceW.sum(1,keepdims=True),1e-10)
def sm(lo,hi,x):
 q=np.clip((x-lo)/(hi-lo),0,1);return q*q*(3-2*q)
def unit(v):return v/max(np.linalg.norm(v),1e-10)
def seg(p,a,b,A,B):
 d=b-a;D=B-A;u=unit(d);v=unit(D);cross=np.cross(u,v);theta=np.arctan2(np.linalg.norm(cross),np.dot(u,v));R=Rotation.from_rotvec(unit(cross)*theta).as_matrix() if np.linalg.norm(cross)>1e-9 else np.eye(3)
 t=((p-a)@d)/(d@d);rad=p-a-t[:,None]*d;return A+t[:,None]*D+rad@R.T,t
# Source head and neck auto-rig pivots do not coincide with court rig.
# Preserve actual donor head silhouette and height, softly align torso
# anchors and jaw with the canonical visible head/shoulder arrangement.
ymap=PchipInterpolator([-.02,.15,.53,.887,.9735,1.335,1.4485,1.721],[ -.02,.119,.516,.9135,.9495,1.353,1.495,1.722])
zmap=PchipInterpolator([0,.90,1.10,1.335,1.4485,1.72],[0,.010,.014,.018,.034,.034])
x,y,z=p0.T;body=p0.copy();body[:,0]+=.0035;body[:,1]=ymap(y);body[:,2]+=zmap(np.clip(y,0,1.72))
# Canonical torso weighting is naturally distributed across core joints,
# not the donor auto-rig's over-broad clavicle weights. Actual long braid
# follows head with gradual lower tail support, retaining original form.
W=np.zeros((len(p0),len(names)))
def add(w,k,v):w[:,names.index(k)]+=v
sy=body[:,1];hs=sm(.975,1.13,sy);sc=sm(1.13,1.31,sy);cn=sm(1.394,1.50,sy)*(1-sm(.055,.12,np.abs(x)));nh=sm(1.475,1.55,sy)
headSrc=sourceW[:,sourceNames.index('Head')]+sourceW[:,sourceNames.index('head_end')]+sourceW[:,sourceNames.index('headfront')]
head=np.maximum(nh,sm(.30,.75,headSrc)*sm(1.31,1.44,y))
# Lower braided tail flexes with Neck/Chest instead of rigidly entering back.
tail=(1-sm(1.41,1.53,y))*sm(.10,.17,-z)*sm(1.20,1.32,y)
head*=1-.48*tail
add(W,'Hips',1-hs);add(W,'Spine',hs*(1-sc));add(W,'Chest',hs*sc*(1-cn));add(W,'Neck',hs*sc*cn)
W*=1-head[:,None];add(W,'Head',head)
q=body.copy();arms=np.zeros(len(p0));legs=np.zeros(len(p0))
for side,sign in [('Left',1),('Right',-1)]:
 A,E,H=target[side+'UpperArm'],target[side+'LowerArm'],target[side+'Hand']
 a,e,h=S[side+'Arm'],S[side+'ForeArm'],S[side+'Hand']
 u,t=seg(p0,a,e,A,E);f,tf=seg(p0,e,h,E,H);blend=sm(.74,1.15,t)
 shape=u*(1-blend[:,None])+f*blend[:,None]
 # Fully preserve identifiable donor upper and forearm radial geometry,
 # length/axis only mapped to existing fixed hand contact chain.
 am=sm(.135,.222,sign*x)*sm(.87,.985,y);am*=1-sm(1.425,1.51,y)
 # Arm-source weights verify geometry classification near torso.
 sourceArm=sum(sourceW[:,sourceNames.index(side+k)] for k in ['Arm','ForeArm','Hand'])
 am=np.maximum(am,sourceArm*sm(.13,.205,sign*x)*sm(.84,.97,y))
 am=np.clip(am,0,1);arms=np.maximum(arms,am)
 q=q*(1-am[:,None])+shape*am[:,None];W*=1-am[:,None]
 hb=sm(.82,1.03,tf)
 add(W,side+'UpperArm',am*(1-blend));add(W,side+'LowerArm',am*blend*(1-hb));add(W,side+'Hand',am*blend*hb)
 A,E,H=target[side+'UpperLeg'],target[side+'LowerLeg'],target[side+'Foot']
 a,e,h=S[side+'UpLeg'],S[side+'Leg'],S[side+'Foot']
 u,t=seg(p0,a,e,A,E);f,tf=seg(p0,e,h,E,H);blend=sm(.75,1.17,t)
 shape=u*(1-blend[:,None])+f*blend[:,None]
 lm=(1-sm(.82,.965,y))*sm(.005,.068,sign*x)*(1-arms)
 lm=np.clip(lm,0,1);legs=np.maximum(legs,lm)
 q=q*(1-lm[:,None])+shape*lm[:,None];W*=1-lm[:,None]
 fb=sm(.80,1.06,tf);add(W,side+'UpperLeg',lm*(1-blend));add(W,side+'LowerLeg',lm*blend*(1-fb));add(W,side+'Foot',lm*blend*fb)
W/=np.maximum(W.sum(1,keepdims=True),1e-10)
# Smooth actual donor normals in the reposed geometry; welded positions
# preserve continuous shading across source UV islands.
unique,iv=np.unique(np.round(q,6),axis=0,return_inverse=True);cross=np.cross(q[idx[:,1]]-q[idx[:,0]],q[idx[:,2]]-q[idx[:,0]]);calc=np.zeros_like(unique)
for k in range(3):np.add.at(calc,iv[idx[:,k]],cross)
calc/=np.maximum(np.linalg.norm(calc,axis=1,keepdims=True),1e-10);norm=calc[iv]
# Keep all exact old native hand source positions, normals, UVs and weight
# buffers (5190 vertices and V56 morph-signature indices). Select original
# triangle topology through a pre-existing 20-point complete forearm ring.
old=next(r for r in g['meshes'][0]['primitives'] if g['materials'][r['material']]['name']=='ArenaSkin');oa=old['attributes'];op=arr(oa['POSITION']);on=arr(oa['NORMAL']);ou=arr(oa['TEXCOORD_0']);oj=arr(oa['JOINTS_0']);ow=arr(oa['WEIGHTS_0']);oi=arr(old['indices']).reshape(-1,3)
def dense(j,w):
 d=np.zeros((len(j),len(names)))
 for k in range(4):np.add.at(d,(np.arange(len(j)),j[:,k]),w[:,k])
 return d
owd=dense(oj,ow);selected=np.zeros(len(oi),bool);nativeR={}
up,first,ivold=np.unique(np.round(op,6),axis=0,return_index=True,return_inverse=True)
def ordered(graph,verts,axis):
 assert graph and all(len(v)==2 for v in graph.values()),('ring must be closed',collections.Counter(map(len,graph.values())))
 start=next(iter(graph));order=[start];prev=None;now=start
 while True:
  nx=next(x for x in graph[now] if x!=prev)
  if nx==start:break
  order.append(nx);prev,now=now,nx
 assert len(order)==len(graph),'one continuous loop required'
 r=np.array([verts[x] for x in order]);center=r[:,:3].mean(0)
 U=unit(np.cross(axis,np.array([0.,0.,1.])));V=unit(np.cross(axis,U))
 coords=np.stack([(r[:,:3]-center)@U,(r[:,:3]-center)@V],1)
 angle=np.arctan2(coords[:,1],coords[:,0]);firstI=np.argmin(abs(angle));r=np.roll(r,-firstI,axis=0)
 c=(r[:,:3]-center);xp=c@U;yp=c@V
 if np.sum(xp*np.roll(yp,-1)-yp*np.roll(xp,-1))<0:r=np.concatenate([r[:1],r[:0:-1]])
 return r
for side,sg in [('Left',1),('Right',-1)]:
 A=target[side+'LowerArm'];D=target[side+'Hand']-A;t=((op-A)@D)/(D@D);h=owd[:,names.index(side+'Hand')]
 chosen=(np.mean(t[oi],axis=1)>.70)&(np.mean(sg*op[oi,0],axis=1)>.22);chosen|=np.any(h[oi]>.01,axis=1);selected|=chosen
 edges=collections.Counter(tuple(sorted((a,b))) for tri in ivold[oi[chosen]] for a,b in zip(tri,np.roll(tri,-1)) if a!=b);graph=collections.defaultdict(set)
 for (a,b),cnt in edges.items():
  aa,bb=first[a],first[b]
  if cnt==1 and max(t[aa],t[bb])<.88 and min(t[aa],t[bb])>.52:graph[a].add(b);graph[b].add(a)
 verts={x:np.r_[op[first[x]],on[first[x]],ou[first[x]],owd[first[x]]] for x in graph}
 nativeR[side]=ordered(graph,verts,unit(D));print(side,'exact native ring',len(nativeR[side]),'retained triangles',sum(chosen),'t',t[first[list(graph)]].min(),t[first[list(graph)]].max())
assert all(len(x)==20 for x in nativeR.values())
# Preserve every input native hand-contact triangle.
handmask=np.any((owd[:,[names.index('LeftHand'),names.index('RightHand')]]>.01),axis=1)
assert np.all(selected[np.any(handmask[oi],axis=1)])
old['indices']=acc(oi[selected].reshape(-1).astype(np.uint16),5123,'SCALAR',34963)
# Donor mesh clip at the actual target forearm plane and beneath the
# original canonical shoe cuff. Keep source UV/normal/weights at each cut.
V=np.c_[q,norm,uv,W,p0]
def clip_mesh(v,tri,values,eligible,collect=False):
 vs=[];ts=[];lookup={};graph=collections.defaultdict(set);ring={}
 def point(a):
  key=tuple(np.round(a,7))
  if key not in lookup:lookup[key]=len(vs);vs.append(a)
  return lookup[key]
 for t in tri:
  if not eligible(t):
   ts.append([point(v[j]) for j in t]);continue
  poly=[];cuts=[]
  for ia,ib in zip(t,np.roll(t,-1)):
   a,b=v[ia],v[ib];da,db=values[ia],values[ib];ina=da<=0;inb=db<=0
   if ina:poly.append(a)
   if ina!=inb:
    x=(a+(b-a)*da/(da-db)) if ia<ib else (b+(a-b)*db/(db-da));poly.append(x);cuts.append(x)
  if len(poly)>=3:
   ids=[point(a) for a in poly]
   for k in range(1,len(ids)-1):ts.append([ids[0],ids[k],ids[k+1]])
  if collect and len(cuts)==2:
   a,b=[tuple(np.round(x[:3],5)) for x in cuts]
   if a!=b:graph[a].add(b);graph[b].add(a);ring[a]=cuts[0];ring[b]=cuts[1]
 return np.array(vs),np.array(ts),graph,ring
donorR={}
for side,sg in [('Left',1),('Right',-1)]:
 A=target[side+'LowerArm'];D=target[side+'Hand']-A;t=((V[:,:3]-A)@D)/(D@D)
 # Eligible anatomically separated side only; all donor wrist/fingers
 # beyond this plane removed, no donor hand on top of native grip.
 cut=.61;eligible=lambda ids:np.mean(sg*V[ids,0])>.205 and np.mean(V[ids,1])>.69
 V,T,graph,ring=clip_mesh(V,idx if side=='Left' else T,t-cut,eligible,True)
 ends=[k for k,v in graph.items() if len(v)==1];print(side,'unjoined',len(ends),[(a,min(np.linalg.norm(np.array(a)-np.array(b)) for b in ends if a!=b)*1000) for a in ends])
 if len(ends)==2 and np.linalg.norm(np.array(ends[0])-np.array(ends[1]))<.001:
  # Donor decimated UV border has a sub-mm duplicate seam. Weld actual
  # cuff positions/weights while leaving independent source UVs intact.
  a,b=ends;mid=(ring[a]+ring[b])*.5;key=tuple(np.round(mid[:3],6));na=next(iter(graph[a]));nb=next(iter(graph[b]))
  for x in [a,b]:
   sel=np.linalg.norm(V[:,:3]-ring[x][:3],axis=1)<.000015;V[sel,:3]=mid[:3];V[sel,8:8+len(names)]=mid[8:8+len(names)]
  del graph[a],graph[b];graph[na].discard(a);graph[na].add(key);graph[nb].discard(b);graph[nb].add(key);graph[key]={na,nb};ring[key]=mid
  print(side,'weld donor cuff duplicate mm',np.linalg.norm(np.array(a)-np.array(b))*1000)
 donorR[side]=ordered(graph,ring,unit(D));print(side,'donor continuous cut loop',len(donorR[side]))
# Keep actual shoe cuff above hidden internal overlap; all original shoe
# sole/geometry remains exact. Trim donor lower leg below 0.17m only.
V,T,_,_=clip_mesh(V,T,.170-V[:,1],lambda ids:True,False)
print('donor visible tris after cuts',len(T),'vertices',len(V))
# Original native skin material tone matched to source using same official
# donor diffuse atlas. Body stays source color and skin cosmetics apply.
def img_from(j,b,tex):
 image=j['images'][j['textures'][tex]['source']];v=j['bufferViews'][image['bufferView']];return Image.open(io.BytesIO(bytes(b[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']]))).convert('RGB')
smat=srcG['materials'][0];atlas=img_from(srcG,srcBuf,smat['pbrMetallicRoughness']['baseColorTexture']['index']).resize((1024,1024),Image.Resampling.LANCZOS)
oldAtlas=img_from(g,buf,g['materials'][old['material']]['pbrMetallicRoughness']['baseColorTexture']['index'])
def srgb(x):return np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4)
def sample(im,uv):
 a=np.asarray(im,np.float64)/255.;x=np.clip((uv[:,0]*a.shape[1]).astype(int),0,a.shape[1]-1);y=np.clip((uv[:,1]*a.shape[0]).astype(int),0,a.shape[0]-1);return srgb(a[y,x])
dc=np.concatenate([sample(atlas,r[:,6:8]) for r in donorR.values()]);oc=np.concatenate([sample(oldAtlas,r[:,6:8]) for r in nativeR.values()])
factor=np.clip(np.median(dc,0)/np.maximum(np.median(oc,0),.001),.30,1.40);print('skin tone linear donor/native/factor',np.round(np.median(dc,0),3),np.round(np.median(oc,0),3),np.round(factor,3))
for r in g['meshes'][0]['primitives']:
 k=g['materials'][r['material']]['name']
 if k in ['ArenaSkin','ArenaSkinPalm']:g['materials'][r['material']]['pbrMetallicRoughness']['baseColorFactor']=list(map(float,factor))+[1]
# Donor UV skin/hair/leggings/tank alpha classification, original RGB
# retained. Classify original source UV islands with geometric region and
# texture hue. Eye/arbitrary white islands remain no tint.
rgb=np.asarray(atlas,np.float32)/255.;R,G,B=rgb.transpose(2,0,1);maskIm=Image.new('L',atlas.size,0);draw=ImageDraw.Draw(maskIm)
for t in T:
 src=V[t,-3:].mean(0);a=V[t,6:8];poly=[(int(np.clip(u*1024,0,1023)),int(np.clip(v*1024,0,1023)))for u,v in a]
 # 1 = leggings; 2 = torso/skin; 3 = head/hair. Per-pixel color
 # segmentation below differentiates tank/skin/hair while preserving eyes.
 region=1 if src[1]<.955 and abs(src[0])<.255 else 3 if src[1]>1.41 or (src[2]<-.12 and src[1]>1.25) else 2
 draw.polygon(poly,fill=region)
region=np.array(maskIm);distance,nearest=distance_transform_edt(region==0,return_indices=True)
# Pad actual source UV island region masks into their original atlas
# gutters; no transparent/zero-mask cracks between adjacent texels.
pad=(region==0)&(distance<=14);region[pad]=region[tuple(nearest[:,pad])]
red=(R>.55)&(R-G>.13)&(R-B>.12)&(B>G*.54)
brown=(R>.22)&(R<.82)&(R>G*1.11)&(G>B*1.08)&~red;dark=(R<.43)&(G<.30)&(B<.23)
mask=np.zeros((1024,1024),np.uint8);mask[(region==1)]=35;mask[(region==2)&red]=216;mask[(region==2)&brown]=95;mask[(region==3)&brown]=95;mask[(region==3)&dark]=155
# Non-tinted pixels outside occupied UV islands preserve baked content.
rgba=np.concatenate([np.asarray(atlas,np.uint8),mask[:,:,None]],2);b0=io.BytesIO();Image.fromarray(rgba,'RGBA').save(b0,format='PNG',optimize=True)
normal=img_from(srcG,srcBuf,smat['normalTexture']['index']).resize((1024,1024),Image.Resampling.LANCZOS);n0=io.BytesIO();normal.save(n0,format='JPEG',quality=91,subsampling=0,optimize=True)
def texture(data,mime):
 g['images'].append({'bufferView':view(data),'mimeType':mime});g['textures'].append({'sampler':0,'source':len(g['images'])-1});return len(g['textures'])-1
tex=texture(b0.getvalue(),'image/png');nt=texture(n0.getvalue(),'image/jpeg')
g['materials'].append({'name':'ArenaGrabBody','pbrMetallicRoughness':{'baseColorTexture':{'index':tex},'metallicFactor':0,'roughnessFactor':.73},'normalTexture':{'index':nt,'scale':.65},'alphaMode':'OPAQUE','doubleSided':True});mat=len(g['materials'])-1
def pack(v,tri,material,color=None):
 j=np.argsort(-v[:,8:8+len(names)],axis=1)[:,:4].astype(np.uint16);w=np.take_along_axis(v[:,8:8+len(names)],j,axis=1);w/=np.maximum(w.sum(1,keepdims=True),1e-10)
 n=v[:,3:6];n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-10)
 attrs={'POSITION':acc(v[:,:3].astype(np.float32),5126,'VEC3',bounds=True),'NORMAL':acc(n.astype(np.float32),5126,'VEC3'),'TEXCOORD_0':acc(v[:,6:8].astype(np.float32),5126,'VEC2'),'JOINTS_0':acc(j,5123,'VEC4'),'WEIGHTS_0':acc(w.astype(np.float32),5126,'VEC4')}
 if color is not None:attrs['COLOR_0']=acc(color.astype(np.float32),5126,'VEC3')
 return {'attributes':attrs,'indices':acc(tri.reshape(-1).astype(np.uint16),5123,'SCALAR',34963),'material':material}
assert len(V)<65536
# Bridge exact cuff rings with a continuous arc-length zipper and matched
# actual source/native skin colors, same canonical vertex weights at edges.
g['materials'].append({'name':'ArenaSkinHead','pbrMetallicRoughness':{'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.73},'doubleSided':False});seammat=len(g['materials'])-1
def arc(r):
 d=np.linalg.norm(r[:,:3]-np.roll(r[:,:3],-1,axis=0),axis=1);return np.r_[0,np.cumsum(d)/sum(d)]
seams=[]
for side in ['Left','Right']:
 a,b=donorR[side][:,:8+len(names)].copy(),nativeR[side].copy();ar,br=arc(a),arc(b);i=j=0;tri=[]
 while i<len(a) or j<len(b):
  aa=i%len(a);bb=j%len(b)+len(a)
  if j==len(b) or (i<len(a) and ar[i+1]<br[j+1]):tri.append([aa,(i+1)%len(a),bb]);i+=1
  else:tri.append([aa,(j+1)%len(b)+len(a),bb]);j+=1
 sv=np.concatenate([a,b]);tri=np.array(tri);sp=sv[tri,:3];cross=np.cross(sp[:,1]-sp[:,0],sp[:,2]-sp[:,0]);D=unit(target[side+'Hand']-target[side+'LowerArm']);rad=sp.mean(1)-sv[:,:3].mean(0);rad-=((rad@D)[:,None])*D
 if np.median(np.sum(cross*rad,axis=1))<0:tri=tri[:,[0,2,1]]
 col=np.concatenate([sample(atlas,a[:,6:8]),sample(oldAtlas,b[:,6:8])*factor])
 seams.append(pack(sv,tri,seammat,col));print(side,'seam bridge',len(tri),'triangles')
# Preserve exact original native grip and sole/foot primitives. Donor body
# replaces old visible head/torso/shorts and leg skin, not a reference-only skin.
keep=['ArenaSkin','ArenaSkinPalm','ArenaShoes','ArenaLaces']
g['meshes'][0]['primitives']=[r for r in g['meshes'][0]['primitives'] if g['materials'][r['material']]['name'] in keep]+[pack(V,T,mat)]+seams
g['asset']['copyright']='CC0 1.0 Grab3D female-athlete-rigged (Meshy AI-assisted, CC0 official source), canonical CC0 native contact hands/soles and court clips; see V61 provenance.'
g['asset']['extras']['grab3d']={'source':'https://grab3d.com/dl/female-athlete-rigged/female-athlete-rigged.glb','sha256':hashlib.sha256(srcRaw).hexdigest(),'baseSha256':hashlib.sha256(raw).hexdigest(),'sourceTriangles':300000,'donorTriangles':len(T),'canonical':'17 joints / 16 original clips'}
g['buffers'][0]['byteLength']=len(buf);j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);buf.extend(b'\0'*((-len(buf))%4))
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(buf))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(buf),b'BIN\0')+buf)
print('retarget SHA',hashlib.sha256(out.read_bytes()).hexdigest(),'size',out.stat().st_size,'visible tris',sum(g['accessors'][p['indices']]['count']//3 for p in g['meshes'][0]['primitives']))
