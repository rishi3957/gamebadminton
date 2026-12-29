"""MIT Rocketbox Sports_Male_04 native head, aligned to unchanged Arena rig.
No Adobe material. Existing body, hand/palm, clothing, shoes and all skin
and animation data remain byte-identical. The head includes photographic
color/normal and an independent original hair/skin tint mask in alpha."""
import hashlib,io,json,os,struct,copy
from pathlib import Path
from PIL import Image,ImageFilter
import numpy as np
base=Path(os.environ['ARENA_BASE_GLTF']); donor=Path(os.environ['ARENA_ROCKET_HEAD'])
texdir=Path(os.environ['ARENA_ROCKET_TEXTURES']); out=Path(os.environ['ARENA_OUT_GLTF'])
b=base.read_bytes(); jl=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+jl]);bl=struct.unpack_from('<I',b,20+jl)[0];binary=bytearray(b[28+jl:28+jl+bl])
source=json.loads(donor.read_text());p=np.array([x['p'] for x in source['vertices']],np.float32);n=np.array([x['n'] for x in source['vertices']],np.float32)
# Preserve original anatomical head proportions around the canonical head
# pivot while matching its height, width and the existing jersey neckline.
sy=.92;sx=.95;sz=.94
# Taper upper head height to canonical athlete silhouette, preserving the pivot.
yScale=np.where(p[:,1]>1.5871,.88,sy);p[:,0]*=sx;p[:,1]=1.57725+(p[:,1]-1.5871)*yScale;p[:,2]=-.003397+(p[:,2]-.0081)*sz
# The canonical collar is lower than the donor sleeveless top; extend
# lower neck smoothly while retaining jaw and all facial vertices.
lower=np.clip((1.535-p[:,1])/.060,0,1);p[:,1]-=.040*lower
# Shorter visible neck while keeping head height near the canonical 1.744m.
settle=np.clip((p[:,1]-1.48)/.08,0,1);p[:,1]-=.022*settle*settle*(3-2*settle)
# Small forward flare at native collar intersection removes skin/cloth poke-through.
p[:,2]+=.013*lower*np.clip(p[:,2]/.035,0,1);p[:,0]*=1+.045*lower
n/=np.stack([np.full(len(n),sx),yScale,np.full(len(n),sz)],axis=1);n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),1e-8)
uv=np.array([v['uv'] for v in source['vertices']],np.float32); idx=np.array(source['indices'],np.uint16)
names=[g['nodes'][j]['name'] for j in g['skins'][0]['joints']];weights=np.zeros((len(p),4),np.float32);joints=np.zeros((len(p),4),np.uint16)
joints[:,0]=names.index('Head');joints[:,1]=names.index('Neck')
# Neck blend below the actual head pivot; direct Head ownership above.
w=np.clip((p[:,1]-1.473)/.075,0,1);w=w*w*(3-2*w)
weights[:,0]=w;weights[:,1]=1-w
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
color=Image.open(texdir/'m026_head_color.tga').convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
rgb=np.array(color,dtype=np.float32)/255.;y,x=np.mgrid[0:1024,0:1024]/1024.
lum=(rgb[:,:,0]*.2126+rgb[:,:,1]*.7152+rgb[:,:,2]*.0722)
# Actual scalp/sideburn texture is outside central forehead/nose/ears.
region=(y<.29)|((x<.18)|(x>.82))&(y<.48)|((x<.33)|(x>.67))&(y<.40)
hair=np.clip((.43-lum)/.19,0,1)*region
# Smooth edge at natural hairline. Lower eye and mouth islands remain no-tint.
hair=np.asarray(Image.fromarray(np.uint8(hair*255)).filter(ImageFilter.GaussianBlur(.9)),np.float32)/255
skin=(y<.75).astype(np.float32);mask=np.uint8(np.clip((.5*skin+.5*hair),0,1)*255)
# Skin is photographic, with subtle color balance toward existing licensed
# body complexion. Preserve baked hair and natural eye/teeth as supplied.
desat=.018*skin*(1-hair);gray=lum[:,:,None]
rgb=rgb*(1-desat[:,:,None])+gray*desat[:,:,None]
rgba=np.concatenate([np.uint8(np.clip(rgb*255,0,255)),mask[:,:,None]],axis=2);im=Image.fromarray(rgba,'RGBA')
buf=io.BytesIO();im.save(buf,format='PNG',optimize=True)
norm=Image.open(texdir/'m026_head_normal.tga').convert('RGB').resize((1024,1024),Image.Resampling.LANCZOS)
nb=io.BytesIO();norm.save(nb,format='JPEG',quality=92,subsampling=0,optimize=True)
def texture(data,mime):
 g['images'].append({'bufferView':view(data),'mimeType':mime})
 g['textures'].append({'sampler':0,'source':len(g['images'])-1})
 return len(g['textures'])-1
t=texture(buf.getvalue(),'image/png');nt=texture(nb.getvalue(),'image/jpeg')
g['materials'].append({'name':'ArenaRocketHead','pbrMetallicRoughness':{'baseColorTexture':{'index':t},'baseColorFactor':[1,1,1,1],'metallicFactor':0,'roughnessFactor':.69},'normalTexture':{'index':nt,'scale':.72},'alphaMode':'OPAQUE','doubleSided':False})
mat=len(g['materials'])-1
prim={'attributes':{'POSITION':acc(p,5126,'VEC3',bounds=True),'NORMAL':acc(n.astype(np.float32),5126,'VEC3'),'TEXCOORD_0':acc(uv,5126,'VEC2'),'JOINTS_0':acc(joints,5123,'VEC4'),'WEIGHTS_0':acc(weights,5126,'VEC4')},'indices':acc(idx,5123,'SCALAR',34963),'material':mat}
drop={'ArenaSkinHead','ArenaHair','Eye','Iris','Eyebrow'}
g['meshes'][0]['primitives']=[q for q in g['meshes'][0]['primitives'] if g['materials'][q['material']]['name'] not in drop]+[prim]
# Existing stored data remains byte-for-byte, including all accessors and
# inverse bind/clip bytes. Unused original head views retained for audit.
g['asset']['copyright']+=' Head derivative: Microsoft Rocketbox Sports_Male_04, Copyright (c) 2020 Microsoft, MIT; see assets/ROCKETBOX-LICENSE.md.'
g['asset']['extras']['rocketboxHead']={'source':'https://github.com/microsoft/Microsoft-Rocketbox/tree/0943055db6ec570bcef9f2c8b41c9e5467c808f9/Assets/Avatars/Professions/Sports_Male_04','baseSha256':hashlib.sha256(b).hexdigest()}
g['buffers'][0]['byteLength']=len(binary)
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);binary.extend(b'\0'*((-len(binary))%4))
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(binary))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
print('native head bbox',p.min(0),p.max(0),'triangles',len(idx)//3,'bytes',out.stat().st_size,'sha',hashlib.sha256(out.read_bytes()).hexdigest())
