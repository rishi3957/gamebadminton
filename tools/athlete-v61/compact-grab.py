"""Prune unused old body geometry/textures from retargeted candidate.
No vertex reorder/deduplication, no animation conversion, no rig changes.
Retained accessor binary payloads are copied byte-for-byte.
"""
import copy,json,struct,sys,hashlib
from pathlib import Path
p=Path(sys.argv[1]);out=Path(sys.argv[2]);b=p.read_bytes();L=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+L]);raw=b[28+L:]
# Current asset single mesh with native grip, donor body, shoes and seams.
usedm=sorted({r['material'] for m in g['meshes'] for r in m['primitives']})
mm={k:i for i,k in enumerate(usedm)}
g['materials']=[g['materials'][i] for i in usedm]
for m in g['meshes']:
 for r in m['primitives']:r['material']=mm[r['material']]
# Texture references are all glTF standard + material extension texture
# info fields; recursively visit *Texture dicts with index.
def texrefs(x):
 if isinstance(x,dict):
  for k,v in x.items():
   if k.endswith('Texture') and isinstance(v,dict) and 'index' in v:yield v
   else:yield from texrefs(v)
 elif isinstance(x,list):
  for v in x:yield from texrefs(v)
refs=list(texrefs(g['materials']));usedt=sorted({r['index'] for r in refs});tm={k:i for i,k in enumerate(usedt)}
for r in refs:r['index']=tm[r['index']]
g['textures']=[g['textures'][i] for i in usedt]
usedi=sorted({r['source'] for r in g['textures']});im={k:i for i,k in enumerate(usedi)}
for r in g['textures']:r['source']=im[r['source']]
g['images']=[g['images'][i] for i in usedi]
# Preserve exact all canonical mesh and animation accessor data (IDs can
# remap, exact bytes and metadata apart from buffer offsets unchanged).
ua=set()
for m in g['meshes']:
 for r in m['primitives']:
  ua.update(r['attributes'].values());ua.add(r['indices'])
  for t in r.get('targets',[]):ua.update(t.values())
for s in g['skins']:
 if 'inverseBindMatrices' in s:ua.add(s['inverseBindMatrices'])
for a in g['animations']:
 for s in a['samplers']:ua.update([s['input'],s['output']])
ua=sorted(ua);am={k:i for i,k in enumerate(ua)}
for m in g['meshes']:
 for r in m['primitives']:
  r['attributes']={k:am[v] for k,v in r['attributes'].items()};r['indices']=am[r['indices']]
  if 'targets' in r:r['targets']=[{k:am[v] for k,v in t.items()}for t in r['targets']]
for s in g['skins']:
 if 'inverseBindMatrices'in s:s['inverseBindMatrices']=am[s['inverseBindMatrices']]
for a in g['animations']:
 for s in a['samplers']:s['input']=am[s['input']];s['output']=am[s['output']]
g['accessors']=[g['accessors'][i] for i in ua]
uv=set()
for a in g['accessors']:
 if 'bufferView'in a:uv.add(a['bufferView'])
 if 'sparse'in a:uv.update([a['sparse']['indices']['bufferView'],a['sparse']['values']['bufferView']])
for i in g['images']:uv.add(i['bufferView'])
uv=sorted(uv);vm={k:i for i,k in enumerate(uv)}
for a in g['accessors']:
 if 'bufferView'in a:a['bufferView']=vm[a['bufferView']]
 if 'sparse'in a:
  for k in ['indices','values']:a['sparse'][k]['bufferView']=vm[a['sparse'][k]['bufferView']]
for i in g['images']:i['bufferView']=vm[i['bufferView']]
new=bytearray();views=[]
for i in uv:
 old=g['bufferViews'][i];d=copy.deepcopy(old);data=raw[old.get('byteOffset',0):old.get('byteOffset',0)+old['byteLength']]
 new.extend(b'\0'*((-len(new))%4));d['byteOffset']=len(new);new.extend(data);views.append(d)
g['bufferViews']=views;new.extend(b'\0'*((-len(new))%4));g['buffers'][0]['byteLength']=len(new)
j=json.dumps(g,separators=(',',':')).encode();j+=b' '*((-len(j))%4)
out.write_bytes(struct.pack('<4sII',b'glTF',2,12+8+len(j)+8+len(new))+struct.pack('<I4s',len(j),b'JSON')+j+struct.pack('<I4s',len(new),b'BIN\0')+new)
print('compact',len(b),'→',out.stat().st_size,'bytes, exact retained buffer views',len(views),'sha',hashlib.sha256(out.read_bytes()).hexdigest())
