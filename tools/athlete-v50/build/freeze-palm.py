import struct,json,hashlib,copy,os
from pathlib import Path
P=Path(os.environ.get('ARENA_BUILD',str(Path(__file__).resolve().parent)))/'arena-athlete-v2.glb';M=Path(os.environ.get('ARENA_MALE_ASSET',str(Path(__file__).resolve().parents[3]/'assets/court-athlete.glb')))
def read(p):
 b=p.read_bytes();n=struct.unpack_from('<I',b,12)[0];j=json.loads(b[20:20+n]);return j,bytearray(b[28+n:])
A,ab=read(M);B,bb=read(P)
def prim(j):return next(p for p in j['meshes'][0]['primitives'] if j['materials'][p['material']]['name']=='ArenaSkinPalm')
a,b=prim(A),prim(B)
keys=set(a['attributes']);assert keys==set(b['attributes'])
for k in sorted(keys|{'indices'}):
 ai=a['indices'] if k=='indices' else a['attributes'][k];bi=b['indices'] if k=='indices' else b['attributes'][k]
 x,y=A['accessors'][ai],B['accessors'][bi];u,v=A['bufferViews'][x['bufferView']],B['bufferViews'][y['bufferView']]
 assert x['count']==y['count'] and x['type']==y['type'] and x['componentType']==y['componentType'] and u['byteLength']==v['byteLength'];assert x.get('byteOffset',0)==y.get('byteOffset',0)
 o=u.get('byteOffset',0);t=v.get('byteOffset',0);bb[t:t+v['byteLength']]=ab[o:o+u['byteLength']]
 for f in ('min','max'):
  if f in x:y[f]=x[f]
B['asset']['copyright']=B['asset']['copyright'].replace('male skin:','skin atlas:');B['asset']['extras']['build']='Independent female athlete, exact canonical 17-bone rest skeleton and original clips. Original ponytail; distal hands/palm/shoes retained. No proprietary model.'
raw=json.dumps(B,separators=(',',':')).encode();raw+=b' '*((-len(raw))%4);out=struct.pack('<4sII',b'glTF',2,28+len(raw)+len(bb))+struct.pack('<II',len(raw),0x4e4f534a)+raw+struct.pack('<II',len(bb),0x004e4942)+bb;P.write_bytes(out);print(hashlib.sha256(out).hexdigest(),len(out))
