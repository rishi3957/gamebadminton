import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {apparelRegions,APPAREL_GLSL} from '../assets/athlete-apparel.mjs';
const root=process.env.ARENA_ASSET_ROOT||path.resolve(import.meta.dirname,'..');
function glb(name){
 const b=fs.readFileSync(path.join(root,'assets',name)),n=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+n).toString()),s=28+n;
 function points(p){const a=j.accessors[p.attributes.POSITION],v=j.bufferViews[a.bufferView],base=s+(v.byteOffset??0)+(a.byteOffset??0);return Array.from({length:a.count},(_,i)=>{const o=base+i*(v.byteStride||12);return {x:b.readFloatLE(o),y:b.readFloatLE(o+4),z:b.readFloatLE(o+8)};});}
 return j.meshes.flatMap(m=>m.primitives.map(p=>({name:j.materials[p.material].name,points:points(p)})));
}
for(const f of ['court-athlete.glb','court-athlete-female.glb','court-athlete-female-original.glb']){
 const prims=glb(f);let bands=[0,0],socks=[0,0],soles=[0,0],mid=0;
 for(const {name,points} of prims)for(const p of points){
  const a=apparelRegions(p),i=p.x<0?0:1;
  if(['ArenaSkin','ArenaSkinHead','ArenaGrabBody'].includes(name)){
   if(a.wrist>.5)bands[i]++;if(a.sock>.5)socks[i]++;
   if(p.y<.900||p.z>.050||Math.abs(p.x)<.255)assert.equal(a.wrist,0);
   if(p.y>.292)assert.equal(a.sock,0);
  }
  if(name==='ArenaShoes'){if(a.sole>.5)soles[i]++;if(a.midsole>.5)mid++;}
  if(name==='ArenaSkinPalm')assert.equal(a.wrist,0,'exact palm and hand contact region not painted with wrist trim');
 }
 assert.ok(bands.every(n=>n>=20)&&socks.every(n=>n>=15)&&soles.every(n=>n>=20)&&mid>20);
 console.log(f,{bands,socks,soles,mid});
}
assert.ok(APPAREL_GLSL.includes('fwidth')&&APPAREL_GLSL.includes('dFdx'));
console.log('Athletic apparel region guards passed; canonical player/hand/sole positions untouched.');
