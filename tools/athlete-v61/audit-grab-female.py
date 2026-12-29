"""Semantic exact-byte invariants after GLB compaction, donor cuff closure,
and canonical hand/shoe/motion contract."""
import json,struct,sys,collections
from pathlib import Path
import numpy as np
def read(p):
 b=Path(p).read_bytes();L=struct.unpack_from('<I',b,12)[0];return json.loads(b[20:20+L]),b[28+L:]
def arr(g,b,k):
 a=g['accessors'][k];v=g['bufferViews'][a['bufferView']];d={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}[a['type']];return np.ndarray((a['count'],n),dtype=d,buffer=b,offset=v.get('byteOffset',0)+a.get('byteOffset',0),strides=(v.get('byteStride',n*np.dtype(d).itemsize),np.dtype(d).itemsize)).copy()
A,ab=read(sys.argv[1]);B,bb=read(sys.argv[2]);assert A['nodes']==B['nodes'];assert A['skins'][0]['joints']==B['skins'][0]['joints'];assert np.array_equal(arr(A,ab,A['skins'][0]['inverseBindMatrices']),arr(B,bb,B['skins'][0]['inverseBindMatrices']))
for a,b in zip(A['animations'],B['animations']):
 assert a['name']==b['name'] and a['channels']==b['channels']
 for x,y in zip(a['samplers'],b['samplers']):
  assert x.get('interpolation')==y.get('interpolation')
  for k in ['input','output']:assert np.array_equal(arr(A,ab,x[k]),arr(B,bb,y[k]))
assert len(A['animations'])==len(B['animations'])==16
def prim(g,k):return next(p for p in g['meshes'][0]['primitives'] if g['materials'][p['material']]['name']==k)
names=[A['nodes'][i]['name'] for i in A['skins'][0]['joints']]
for k in ['ArenaSkin','ArenaSkinPalm','ArenaShoes','ArenaLaces']:
 a,b=prim(A,k),prim(B,k)
 assert a['attributes'].keys()==b['attributes'].keys()
 for name in a['attributes']:assert np.array_equal(arr(A,ab,a['attributes'][name]),arr(B,bb,b['attributes'][name]))
 i,j=arr(A,ab,a['indices']).reshape(-1,3),arr(B,bb,b['indices']).reshape(-1,3)
 if k!='ArenaSkin':assert np.array_equal(i,j)
 else:
  ji=arr(A,ab,a['attributes']['JOINTS_0']);w=arr(A,ab,a['attributes']['WEIGHTS_0']);hand=np.sum(np.isin(ji,[names.index('LeftHand'),names.index('RightHand')])*w,axis=1)>.01
  orig={tuple(x)for x in i};new={tuple(x)for x in j};assert new<=orig and {tuple(x)for x in i[np.any(hand[i],axis=1)]}<=new
  print('native hand primitive exact attributes; every contact-weighted original triangle retained',len(j),'from',len(i))
 print(k,'all attributes exact')
g=prim(B,'ArenaGrabBody');p=arr(B,bb,g['attributes']['POSITION']);w=arr(B,bb,g['attributes']['WEIGHTS_0']);j=arr(B,bb,g['attributes']['JOINTS_0']);assert np.max(j)<17 and np.max(np.abs(w.sum(1)-1))<1e-5
# Cuffs: seam ring boundary edges must be shared with real donor/native
# triangles using welded geometric position at 0.01mm precision.
C=collections.Counter();weights=collections.defaultdict(list)
for r in B['meshes'][0]['primitives']:
 k=B['materials'][r['material']]['name']
 if k not in ['ArenaGrabBody','ArenaSkin','ArenaSkinHead']:continue
 a=r['attributes'];pos=arr(B,bb,a['POSITION']);idx=arr(B,bb,r['indices']).reshape(-1,3);ji=arr(B,bb,a['JOINTS_0']);w=arr(B,bb,a['WEIGHTS_0'])
 d=np.zeros((len(pos),17))
 for t in range(4):np.add.at(d,(np.arange(len(pos)),ji[:,t]),w[:,t])
 for i,q in enumerate(pos):weights[tuple(np.round(q,5))].append(d[i])
 for tri in pos[idx]:
  for x,y in zip(tri,np.roll(tri,-1,axis=0)):
   a,b=tuple(np.round(x,5)),tuple(np.round(y,5))
   if a!=b:C[tuple(sorted((a,b)))]+=1
seams=[r for r in B['meshes'][0]['primitives'] if B['materials'][r['material']]['name']=='ArenaSkinHead'];assert len(seams)==2
for r in seams:
 pos=arr(B,bb,r['attributes']['POSITION']);n=len(pos)-20;bad=[];err=0
 for ring in [pos[:n],pos[n:]]:
  for x,y in zip(ring,np.roll(ring,-1,axis=0)):
   a,b=tuple(np.round(x,5)),tuple(np.round(y,5));k=tuple(sorted((a,b)))
   if C[k]!=2:bad.append((k,C[k]))
  for x in ring:
   ws=weights[tuple(np.round(x,5))];err=max(err,max(np.linalg.norm(a-b,ord=1) for a in ws for b in ws))
 print('cuff',len(pos),'donor/native cut edges',n,20,'bad shared edges',len(bad),'max joint weight L1 discrepancy',err)
 assert not bad and err<.0002
print('17 exact canonical joints and 16 exact original clip data; donor visible vertices',len(p),'triangles',arr(B,bb,g['indices']).size//3)
