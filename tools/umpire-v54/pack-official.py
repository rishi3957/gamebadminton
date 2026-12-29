"""Pack baked MIT Rocketbox seated court official, static mesh + head pivot.
No skeleton, animation or source FBX/texture downloads in public runtime."""
import os,io,json,struct,hashlib
from pathlib import Path
from PIL import Image
import numpy as np
src=json.load(open(os.environ['ARENA_UMPIRE_JSON']));tex=Path(os.environ['ARENA_UMPIRE_TEXTURES']);out=Path(os.environ['ARENA_UMPIRE_GLB'])
g={'asset':{'version':'2.0','generator':'Arena V54 original seated pose / Blender + Python','copyright':'Microsoft Rocketbox Business_Male_02, Copyright (c) 2020 Microsoft, MIT. Notice: assets/ROCKETBOX-LICENSE.md. Original posed derivative.'},'scene':0,'scenes':[{'nodes':[0,1]}],'nodes':[{'name':'OfficialBody','mesh':0},{'name':'OfficialHeadPivot','translation':src['headPivot'],'children':[2,3]},{'name':'OfficialHead','mesh':1},{'name':'OfficialHairCards','mesh':2}],'meshes':[],'materials':[],'images':[],'textures':[],'samplers':[{'magFilter':9729,'minFilter':9987,'wrapS':33071,'wrapT':33071}],'bufferViews':[],'accessors':[],'buffers':[]}
blob=bytearray()
def view(raw,target=None):
 blob.extend(b'\0'*((-len(blob))%4));d={'buffer':0,'byteOffset':len(blob),'byteLength':len(raw)}
 if target:d['target']=target
 blob.extend(raw);g['bufferViews'].append(d);return len(g['bufferViews'])-1
def acc(data,ctype,typ,target,bounds=False):
 a=np.asarray(data,dtype={5126:'<f4',5123:'<u2'}[ctype]);d={'bufferView':view(a.tobytes(),target),'componentType':ctype,'count':len(a),'type':typ}
 if bounds:d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 g['accessors'].append(d);return len(g['accessors'])-1
for i,part in enumerate(src['parts']):
 name=part['material'];im=Image.open(tex/(name+'_color.tga'))
 alpha=i==2;im=im.convert('RGBA' if alpha else 'RGB');im.thumbnail((768 if not alpha else 512,)*2,Image.Resampling.LANCZOS);bio=io.BytesIO()
 if alpha:im.save(bio,format='PNG',optimize=True);mime='image/png'
 else:im.save(bio,format='JPEG',quality=88,subsampling=0,optimize=True);mime='image/jpeg'
 g['images'].append({'bufferView':view(bio.getvalue()),'mimeType':mime})
 g['textures'].append({'source':i,'sampler':0})
 mat={'name':name,'pbrMetallicRoughness':{'baseColorTexture':{'index':i},'metallicFactor':0,'roughnessFactor':.82}}
 if alpha:mat.update(alphaMode='MASK',alphaCutoff=.32,doubleSided=True)
 g['materials'].append(mat)
 verts=part['vertices'];attrs={'POSITION':acc([v['p']for v in verts],5126,'VEC3',34962,True),'NORMAL':acc([v['n']for v in verts],5126,'VEC3',34962),'TEXCOORD_0':acc([v['uv']for v in verts],5126,'VEC2',34962)}
 g['meshes'].append({'name':name,'primitives':[{'attributes':attrs,'indices':acc(part['indices'],5123,'SCALAR',34963),'material':i}]})
g['buffers']=[{'byteLength':len(blob)}];g['asset']['extras']={'sourceCommit':'0943055db6ec570bcef9f2c8b41c9e5467c808f9','bodyScale':src['scale'],'posedBounds':src['bounds'],'staticTriangles':sum(len(p['indices'])//3 for p in src['parts']),'seatFootBottom':src['bounds'][1][0]}
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4);blob.extend(b'\0'*((-len(blob))%4));out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(blob))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(blob),b'BIN\0')+blob)
print('bytes',out.stat().st_size,'sha256',hashlib.sha256(out.read_bytes()).hexdigest())
