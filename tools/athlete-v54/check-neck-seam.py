"""Assert actual visible female neck stitch edges are shared across both cuts.

No render/physics/animation edits. Quantization 0.01mm is deliberately below
the original float32 practical tolerance and physical contact gate scale.
"""
import collections,json,struct,sys
from pathlib import Path
import numpy as np
raw=Path(sys.argv[1]).read_bytes();length=struct.unpack_from('<I',raw,12)[0];g=json.loads(raw[20:20+length]);buf=raw[28+length:]
def arr(k):
 a=g['accessors'][k];v=g['bufferViews'][a['bufferView']]
 dt={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']]
 dim={'VEC3':3,'VEC4':4,'SCALAR':1}[a['type']]
 return np.ndarray((a['count'],dim),dtype=dt,buffer=buf,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',dim*np.dtype(dt).itemsize),np.dtype(dt).itemsize)).copy()
edges=collections.Counter()
for p in g['meshes'][0]['primitives']:
 if g['materials'][p['material']]['name'] not in ['ArenaSkinHead','ArenaRocketHead','ArenaHair']:continue
 pos=arr(p['attributes']['POSITION']);tris=arr(p['indices']).reshape(-1,3)
 for t in pos[tris]:
  for x,y in zip(t,np.roll(t,-1,axis=0)):
   a,b=tuple(np.round(x,5)),tuple(np.round(y,5))
   if a!=b:edges[tuple(sorted((a,b)))]+=1
for cut,count in [(1.485,183),(1.50045,48)]:
 ring=[k for k in edges if all(abs(x[1]-cut)<.00002 for x in k)]
 assert len(ring)==count and all(edges[k]==2 for k in ring),(cut,len(ring),[k for k in ring if edges[k]!=2])
 print(f'y={cut}m: {len(ring)} exact geometric ring edges; all shared by exactly two triangles')
