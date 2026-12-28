#!/usr/bin/env python3
"""Create fitted short-sleeve sport-shirt and looser shorts geometry from the
existing CC0 skinned athlete. All original skin weights, UVs, texture maps,
joints and animation clips are preserved. The runtime adds original garment
colour and piping using rest-space regions, independently of reference art.
"""
import hashlib,json,math,struct,sys
from pathlib import Path
src,dst=map(Path,sys.argv[1:3]);data=src.read_bytes()
assert data[:4]==b'glTF';n=struct.unpack_from('<I',data,12)[0];j=json.loads(data[20:20+n]);off=20+n;ln,kind=struct.unpack_from('<II',data,off);assert kind==0x004e4942
buf=bytearray(data[off+8:off+8+ln]);assert 'CC0' in j['asset'].get('copyright','')
attrs=j['meshes'][0]['primitives'][0]['attributes']
def acc(key):
 a=j['accessors'][attrs[key]];v=j['bufferViews'][a['bufferView']];return v.get('byteOffset',0)+a.get('byteOffset',0),v['byteStride'],a['count']
def smooth(a,b,t):
 f=max(0,min(1,(t-a)/(b-a)));return f*f*(3-2*f)
def vecsub(a,b):return [x-y for x,y in zip(a,b)]
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def unit(a):
 k=max(1e-9,math.sqrt(dot(a,a)));return [x/k for x in a]
po,ps,cnt=acc('POSITION');no,ns,_=acc('NORMAL')
lo=[float('inf')]*3;hi=[-float('inf')]*3;shirts=shorts=0
for i in range(cnt):
 x=list(struct.unpack_from('<3f',buf,po+i*ps));p=x.copy();side=1 if x[0]>=0 else -1
 shoulder=[side*.179,1.352,-.061];direction=unit([side*.140,-.323,.010]);r=vecsub(x,shoulder);t=dot(r,direction);rad=[r[k]-direction[k]*t for k in range(3)]
 sleeve=smooth(.115,.180,abs(x[0]))*smooth(-.11,-.045,t)*(1-smooth(.158,.185,t))*smooth(.99,1.12,x[1])*(1-smooth(.12,.17,math.sqrt(dot(rad,rad))))
 if sleeve>.001:
  # Smooth outward cloth thickness, small seam ridge near sleeve cuff.
  k=.072*sleeve+.030*math.exp(-((t-.147)/.020)**2)*sleeve
  for q in range(3):p[q]+=rad[q]*k
  shirts+=1
 # Loosen fabric around torso while preserving neck/waist transition and
 # silhouette. The body is fused, so no separate intersecting cloth skin.
 torso=smooth(.94,1.03,x[1])*(1-smooth(1.43,1.54,x[1]))*(1-smooth(.18,.25,abs(x[0])))
 p[0]*=1+.045*torso;p[2]*=1+.055*torso
 short=smooth(.70,.75,x[1])*(1-smooth(.94,1.00,x[1]))
 if short>.001:
  center=side*.113;p[0]=center+(p[0]-center)*(1+.085*short);p[2]*=1+.09*short;shorts+=1
 struct.pack_into('<3f',buf,po+i*ps,*p)
 for k in range(3):lo[k]=min(lo[k],p[k]);hi[k]=max(hi[k],p[k])
a=j['accessors'][attrs['POSITION']];a['min']=lo;a['max']=hi
j['asset'].setdefault('extras',{}).update({'arenaCourtKit':'Original sport-shirt and shorts silhouette derivative, CC0 source retained','kitInputSha256':hashlib.sha256(data).hexdigest()})
js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);buf+=b'\0'*((-len(buf))%4)
out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(buf))+struct.pack('<II',len(js),0x4e4f534a)+js+struct.pack('<II',len(buf),0x004e4942)+buf;dst.write_bytes(out)
print('court athlete',cnt,'vertices',shirts,'sleeve',shorts,'shorts',hashlib.sha256(out).hexdigest())
