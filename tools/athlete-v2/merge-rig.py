#!/usr/bin/env python3
"""Repack only new mesh/material data into identical original Arena rig and animation tracks.
Sources and license in PROVENANCE.md. No runtime code copied or modified."""
import json,struct,hashlib,copy,io,sys,os
from pathlib import Path
from PIL import Image,ImageFilter
import numpy as np
O=Path(os.environ.get('ARENA_BUILD',str(Path(__file__).resolve().parent))); original=Path(os.environ.get('ARENA_MINT',str(O/'mint-original.glb'))); donor=O/'donor-athlete.glb'; out=O/'arena-athlete-v2.glb'
def read(p):
 b=p.read_bytes();assert b[:4]==b'glTF';n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);n2,k=struct.unpack_from('<II',b,20+n);assert k==0x004e4942;return j,bytearray(b[28+n:28+n+n2])
A,ab=read(original); B,bb=read(donor)
# Blender joins the original skin's source UV layers in exporter order,
# not active layer order. The sculpted grip's uniform UV patch is exported
# in TEXCOORD_1. ArenaSkin samples TEXCOORD_0, so copy only the verified
# grip marker UV values into its primary UV view. Geometry is unchanged.
skinPrim=next(p for p in B['meshes'][0]['primitives'] if B['materials'][p['material']]['name']=='ArenaSkin')
attrs=skinPrim['attributes'];a0=B['accessors'][attrs['TEXCOORD_0']];a1=B['accessors'][attrs['TEXCOORD_1']]
assert a0['componentType']==5126 and a1['componentType']==5126 and a0['count']==a1['count']
v0=B['bufferViews'][a0['bufferView']];v1=B['bufferViews'][a1['bufferView']]
off0=v0.get('byteOffset',0)+a0.get('byteOffset',0);off1=v1.get('byteOffset',0)+a1.get('byteOffset',0);stride0=v0.get('byteStride',8);stride1=v1.get('byteStride',8)
fixed=0
for i in range(a0['count']):
 u,v=struct.unpack_from('<ff',bb,off1+i*stride1)
 if .03<u<.04 and .03<v<.05:
  struct.pack_into('<ff',bb,off0+i*stride0,u,v);fixed+=1
assert 3000<fixed<4000,('unexpected sculpted grip UV count',fixed)
print('Corrected primary grip UVs',fixed)
if 'min' in a0 or 'max' in a0:
 uv=np.array([struct.unpack_from('<ff',bb,off0+i*stride0) for i in range(a0['count'])])
 a0['min']=uv.min(axis=0).tolist();a0['max']=uv.max(axis=0).tolist()

assert [A['nodes'][i]['name'] for i in A['skins'][0]['joints']]==[B['nodes'][i]['name'] for i in B['skins'][0]['joints']]
# Rebase shoe soles to canonical ground with same ankle skin weight. Original
# donor geometry imported at its natural ankle-to-sole depth; Mint ankle is
# slightly higher, so align soles by -3.784cm only for shoe vertices.
shoe=next(p for p in B['meshes'][0]['primitives'] if B['materials'][p['material']]['name']=='ArenaShoes');a=B['accessors'][shoe['attributes']['POSITION']];v=B['bufferViews'][a['bufferView']];assert a['componentType']==5126
p0=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',12);delta=a['min'][1]+.002
for i in range(a['count']):
 k=p0+i*stride+4;y=struct.unpack_from('<f',bb,k)[0];struct.pack_into('<f',bb,k,y-delta)
a['min'][1]-=delta;a['max'][1]-=delta
# New source donor primitives and licensed skins/texture assets. Keep original
# node transforms, bind matrices, animation channels and original clip samples.
J={k:copy.deepcopy(A[k]) for k in ['nodes','skins','animations','scenes','scene']};J['asset']={'version':'2.0','generator':'Arena original athletic kit derivative / Blender + Python','copyright':'CC0 1.0. Body/garments/hair: MakeHuman/CharacterCreator; male skin: Margaret Toigo and Mindfront (CC0); skeleton and locomotion: Mint + Mesh2Motion (CC0).','extras':{'originalRigSha256':hashlib.sha256(original.read_bytes()).hexdigest(),'characterCreatorCommit':'e41b9b4368fe923ea2d83e4e635b898ce233d815','build':'Baked independent athlete mesh retargeted to exact 17-bone Arena rest skeleton. Original clips unchanged.'}}
J['accessors']=[];J['bufferViews']=[]; buffer=bytearray();vmap={};amap={}
def add_view(raw,src=None):
 buffer.extend(b'\0'*((-len(buffer))%4));d={'buffer':0,'byteOffset':len(buffer),'byteLength':len(raw)}
 if src:
  for k in ['byteStride','target','name']:
   if k in src:d[k]=src[k]
 buffer.extend(raw);J['bufferViews'].append(d);return len(J['bufferViews'])-1
def append_view(which,i):
 key=(which,i)
 if key not in vmap:
  o,raw=(A,ab) if which=='A' else (B,bb);src=o['bufferViews'][i];off=src.get('byteOffset',0);vmap[key]=add_view(raw[off:off+src['byteLength']],src)
 return vmap[key]
def append_acc(which,i):
 key=(which,i)
 if key in amap:return amap[key]
 o,raw=(A,ab) if which=='A' else (B,bb);acc=copy.deepcopy(o['accessors'][i])
 if 'bufferView' in acc:acc['bufferView']=append_view(which,acc['bufferView'])
 if 'sparse' in acc:
  for k in ['indices','values']:acc['sparse'][k]['bufferView']=append_view(which,acc['sparse'][k]['bufferView'])
 J['accessors'].append(acc);n=len(J['accessors'])-1;amap[key]=n;return n
for skin in J['skins']:skin['inverseBindMatrices']=append_acc('A',skin['inverseBindMatrices'])
for anim in J['animations']:
 for s in anim['samplers']:
  s['input']=append_acc('A',s['input']);s['output']=append_acc('A',s['output'])
J['meshes']=copy.deepcopy(B['meshes']);J['meshes'][0]['name']='ArenaAthleteV2'
for mesh in J['meshes']:
 for p in mesh['primitives']:
  p['attributes']={k:append_acc('B',v) for k,v in p['attributes'].items()};p['indices']=append_acc('B',p['indices'])
  assert not p.get('targets')
J['materials']=copy.deepcopy(B['materials']);J['textures']=copy.deepcopy(B['textures']);J['samplers']=copy.deepcopy(B['samplers']);J['images']=[]
for m in J['materials']:
 name=m['name'];pbr=m['pbrMetallicRoughness']
 # Color factors are LINEAR glTF values; artist/user can tint actual kit
 # surfaces directly. Real separate jersey/shorts/hair/shoe material masks.
 col={'ArenaJersey':[.045,.38,.55,1],'ArenaShorts':[.025,.033,.052,1],'ArenaShoes':[.85,.91,.96,1],'ArenaHair':[.045,.027,.02,1]}.get(name)
 if col:pbr['baseColorFactor']=col
 if name=='ArenaSkin':m.setdefault('extensions',{}).setdefault('KHR_materials_specular',{})['specularFactor']=.32
 if name in ['ArenaJersey','ArenaShorts','ArenaShoes','ArenaSkin']:m['doubleSided']=False
 if name=='Cornea':m['alphaMode']='BLEND'
for i in B['images']:
 x=copy.deepcopy(i);v=B['bufferViews'][i['bufferView']];o=v.get('byteOffset',0);im=Image.open(io.BytesIO(bb[o:o+v['byteLength']]))
 name=i.get('name','')
 # Source PNG skin 4MB each: physically relevant resolution preserved for
 # color 2048 and tangent normal 1024. JPEG on opaque maps only; alpha cards
 # remain PNG. Original denim texture on shorts replaced with subtle
 # independently authored sports fabric weave (no pocket logos/branding).
 if name=='cloth_shorts_albedo':
  w,h=im.size;rng=np.random.default_rng(7201);yy,xx=np.mgrid[:h,:w];v0=np.clip(205+2.8*np.sin(xx*.82)*np.sin(yy*.75)+rng.normal(0,1.4,(h,w)),0,255).astype(np.uint8);im=Image.fromarray(np.repeat(v0[...,None],3,axis=2),'RGB')
 if name=='young_lightskinned_male_diffuse_Bronze':
  im=im.convert('RGB')
 if name=='Aksel_Skin_NRM':im=im.convert('RGB');im.thumbnail((1024,1024),Image.Resampling.LANCZOS)
 if name in ['hair_short02','eyebrow','eyelash']:
  im.thumbnail((1024,1024),Image.Resampling.LANCZOS);fmt='PNG';opts=dict(optimize=True)
 else:
  im=im.convert('RGB');fmt='JPEG';opts=dict(quality=91,subsampling=0,optimize=True)
 b=io.BytesIO();im.save(b,format=fmt,**opts);x['bufferView']=add_view(b.getvalue());x['mimeType']='image/png' if fmt=='PNG' else 'image/jpeg';J['images'].append(x)
J['extensionsUsed']=copy.deepcopy(B.get('extensionsUsed',[]));J['buffers']=[{'byteLength':len(buffer)}]
# Keep mesh node's exact original identity, skin and scene hierarchy.
assert J['nodes'][0]['mesh']==0 and J['nodes'][0]['skin']==0
js=json.dumps(J,separators=(',',':')).encode();js+=b' '*((-len(js))%4);buffer.extend(b'\0'*((-len(buffer))%4));raw=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(buffer))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(buffer),0x004e4942)+buffer;out.write_bytes(raw)
# Verify exact original skeleton data and byte-for-byte animation payloads.
assert J['nodes']==A['nodes']
for i,anim in enumerate(A['animations']):
 for k,s in enumerate(anim['samplers']):
  for attr in ['input','output']:
   oa=A['accessors'][s[attr]];na=J['accessors'][J['animations'][i]['samplers'][k][attr]];ov=A['bufferViews'][oa['bufferView']];nv=J['bufferViews'][na['bufferView']];oo=ov.get('byteOffset',0);no=nv['byteOffset'];assert ab[oo:oo+ov['byteLength']]==buffer[no:no+nv['byteLength']]
tris=sum(J['accessors'][p['indices']]['count']//3 for m in J['meshes'] for p in m['primitives']);print('final',out,len(raw),'triangles',tris,'primitives',sum(len(m['primitives']) for m in J['meshes']),'skin joints',len(J['skins'][0]['joints']),'original animations',len(J['animations']),'sha256',hashlib.sha256(raw).hexdigest())
