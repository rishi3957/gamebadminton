import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../three.module.min.js';
import {createBadmintonRacket} from '../assets/procedural-racket.js';
const base=new URL('../assets/',import.meta.url),dir=new URL('mobile-models/',base);
const size={5121:1,5123:2,5125:4,5126:4,5120:1,5122:2},width={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const read=url=>{const b=fs.readFileSync(url),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n)),bin=b.subarray(28+n);return {b,j,bytes(i){const a=j.accessors[i],v=j.bufferViews[a.bufferView],begin=(v.byteOffset||0)+(a.byteOffset||0);return bin.subarray(begin,begin+a.count*size[a.componentType]*width[a.type]);}};};
for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.glb'))){
 const a=read(new URL(name,base)),b=read(new URL(name,dir));
 assert.deepEqual(a.j.nodes,b.j.nodes,name+' source node/bind transforms');
 assert.deepEqual(a.j.materials,b.j.materials,name+' material contracts');
 assert.deepEqual(a.j.textures,b.j.textures,name+' texture bindings');
 assert.ok(b.b.length<a.b.length*(name==='court-umpire.glb'?.71:.65),name+' asset size reduction');
 for(let i=0;i<(a.j.skins||[]).length;i++){const x=a.j.skins[i],y=b.j.skins[i];assert.deepEqual(x.joints,y.joints);assert.equal(x.skeleton,y.skeleton);assert.deepEqual(a.bytes(x.inverseBindMatrices),b.bytes(y.inverseBindMatrices));}
 for(let i=0;i<(a.j.animations||[]).length;i++){const x=a.j.animations[i],y=b.j.animations[i];assert.deepEqual(x.channels,y.channels);assert.equal(x.name,y.name);for(let k=0;k<x.samplers.length;k++){assert.deepEqual(a.bytes(x.samplers[k].input),b.bytes(y.samplers[k].input));assert.deepEqual(a.bytes(x.samplers[k].output),b.bytes(y.samplers[k].output));}}
 let oldTri=0,newTri=0;
 for(let i=0;i<a.j.meshes.length;i++)for(let k=0;k<a.j.meshes[i].primitives.length;k++){
  const x=a.j.meshes[i].primitives[k],y=b.j.meshes[i].primitives[k];assert.equal(x.material,y.material);const keys=Object.keys(x.attributes);assert.deepEqual(keys,Object.keys(y.attributes));oldTri+=a.j.accessors[x.indices].count/3;newTri+=b.j.accessors[y.indices].count/3;
  const channels=keys.map(n=>{const ax=a.j.accessors[x.attributes[n]],ay=b.j.accessors[y.attributes[n]];assert.equal(ax.componentType,ay.componentType);assert.equal(ax.type,ay.type);return {a:a.bytes(x.attributes[n]),b:b.bytes(y.attributes[n]),stride:size[ax.componentType]*width[ax.type]};});
  const signature=(side,i)=>channels.map(({stride,[side]:buf})=>buf.toString('base64',i*stride,(i+1)*stride)).join('|');
  const countA=a.j.accessors[x.attributes.POSITION].count,countB=b.j.accessors[y.attributes.POSITION].count;
  if(countA===countB&&channels.every(c=>c.a.equals(c.b)))continue;
  const originals=new Set(Array.from({length:countA},(_,i)=>signature('a',i)));
  for(let i=0;i<countB;i++)assert.ok(originals.has(signature('b',i)),name+' must retain source vertex + joint weights + UV + normal exactly');
  const ib=b.bytes(y.indices),ct=b.j.accessors[y.indices].componentType,step=size[ct];for(let p=0;p<ib.length;p+=step)assert.ok(ib.readUIntLE(p,step)<countB);
 }
 if(!name.startsWith('court-')||name==='court-umpire.glb')assert.ok(newTri<=oldTri*.46,name+' triangle budget');
 console.log(name,Math.round(100*(1-b.b.length/a.b.length))+'% fewer bytes',oldTri+' → '+newTri+' triangles');
}
const full=createBadmintonRacket({compact:false}),compact=createBadmintonRacket({compact:true});
const triangles=o=>{let n=0;o.traverse(m=>{if(m.isMesh)n+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;});return n;};
assert.ok(triangles(compact)<triangles(full)*.3);assert.deepEqual(compact.userData.contactPoint,full.userData.contactPoint);
for(const axis of ['x','y','z']){const a=new THREE.Box3().setFromObject(full),b=new THREE.Box3().setFromObject(compact);assert.ok(Math.abs(a.min[axis]-b.min[axis])<.004&&Math.abs(a.max[axis]-b.max[axis])<.004,'racket dimensions');}
console.log('RACKET',triangles(full),'→',triangles(compact),'triangles; V167 mobile model contracts PASS');
