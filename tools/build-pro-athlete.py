#!/usr/bin/env python3
"""Make a lean badminton athlete from Mint's CC0 17-bone rigged GLB.
Preserves UVs, textures, skin weights, inverse binds and motion clips. Only
moves the existing rest mesh radially around its joints, with softly blended
normal transforms. Input and provenance in assets/PROVENANCE.md.
"""
import hashlib,json,math,struct,sys
from pathlib import Path
src,dest=map(Path,sys.argv[1:3]);data=src.read_bytes();assert data[:4]==b'glTF'
ln,typ=struct.unpack_from('<II',data,12);assert typ==0x4E4F534A
j=json.loads(data[20:20+ln]);pos=20+ln;n,t=struct.unpack_from('<II',data,pos);assert t==0x004E4942;buf=bytearray(data[pos+8:pos+8+n])
assert 'CC0' in j['asset'].get('copyright','')
p=j['meshes'][0]['primitives'][0];attrs=p['attributes']
def add(a,b):return tuple(x+y for x,y in zip(a,b))
def sub(a,b):return tuple(x-y for x,y in zip(a,b))
def mul(a,k):return tuple(x*k for x in a)
def dot(a,b):return sum(x*y for x,y in zip(a,b))
def unit(a):return mul(a,1/max(1e-9,math.sqrt(dot(a,a))))
parents={c:i for i,node in enumerate(j['nodes']) for c in node.get('children',[])}
def world(i):
 own=tuple(j['nodes'][i].get('translation',[0,0,0]));return add(world(parents[i]),own) if i in parents else own
joints=j['skins'][0]['joints'];nodes={j['nodes'][i]['name']:i for i in joints}
scales={'LeftUpperArm':.84,'RightUpperArm':.84,'LeftLowerArm':.88,'RightLowerArm':.88,'LeftUpperLeg':.90,'RightUpperLeg':.90,'LeftLowerLeg':.94,'RightLowerLeg':.94}
axes={}
for name,s in scales.items():
 i=nodes[name];child=j['nodes'][i]['children'][0];a=world(i);axes[i]=(a,unit(sub(world(child),a)),s)
def get(name):
 a=j['accessors'][attrs[name]];v=j['bufferViews'][a['bufferView']];return v.get('byteOffset',0)+a.get('byteOffset',0),v['byteStride'],a['count']
po,ps,cnt=get('POSITION');no,ns,_=get('NORMAL');jo,js,_=get('JOINTS_0');wo,ws,_=get('WEIGHTS_0');lo=[math.inf]*3;hi=[-math.inf]*3
for k in range(cnt):
 x=struct.unpack_from('<3f',buf,po+k*ps);normal=struct.unpack_from('<3f',buf,no+k*ns);ids=struct.unpack_from('<4B',buf,jo+k*js);weights=struct.unpack_from('<4f',buf,wo+k*ws);v=[0.,0.,0.];nm=[0.,0.,0.]
 for idx,w in zip(ids,weights):
  if w<=0:continue
  i=joints[idx];name=j['nodes'][i]['name'];pt=x;nn=normal
  if i in axes:
   a,d,s=axes[i];rel=sub(x,a);along=mul(d,dot(rel,d));radial=sub(rel,along);pt=add(a,add(along,mul(radial,s)));alongN=mul(d,dot(normal,d));nn=add(alongN,mul(sub(normal,alongN),1/s))
  elif name in ('Hips','Spine','Chest'):
   # Lean athletic torso; gradually taper near shoulders so the continuous
   # neck/arm surface remains clean. Preserve joint centers and hip height.
   blend=max(0,min(1,(.23-abs(x[0]))/.11));sx=1-.075*blend;sz=1-.065*blend;pt=(x[0]*sx,x[1],x[2]*sz);nn=(normal[0]/sx,normal[1],normal[2]/sz)
  for axis in range(3):v[axis]+=w*pt[axis];nm[axis]+=w*nn[axis]
 total=sum(weights);assert .98<total<1.02;v=[a/total for a in v];nn=unit(nm);struct.pack_into('<3f',buf,po+k*ps,*v);struct.pack_into('<3f',buf,no+k*ns,*nn)
 for axis in range(3):lo[axis]=min(lo[axis],v[axis]);hi[axis]=max(hi[axis],v[axis])
a=j['accessors'][attrs['POSITION']];a['min']=lo;a['max']=hi;j['asset']['extras']={'arenaDerivative':'Lean athletic shape around original joints; source CC0 Mint and Mesh2Motion','sourceSha256':hashlib.sha256(data).hexdigest()}
js=json.dumps(j,separators=(',',':')).encode();js+=b' '*((-len(js))%4);buf+=b'\0'*((-len(buf))%4);out=struct.pack('<4sII',b'glTF',2,12+8+len(js)+8+len(buf))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(buf),0x004E4942)+buf;dest.write_bytes(out);print('Athlete derivative',cnt,'vertices',lo,hi,hashlib.sha256(out).hexdigest())
