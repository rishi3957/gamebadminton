import assert from 'node:assert/strict';
import fs from 'node:fs';
import {organicVertex,refineOrganicGeometry,sampleLivingMotion,ORGANIC_CLOTH_GLSL} from '../assets/athlete-organic.mjs';
import * as THREE from '../three.module.min.js';
function canonical(name){
 const b=fs.readFileSync(new URL('../assets/'+name,import.meta.url)),len=b.readUInt32LE(12),j=JSON.parse(b.subarray(20,20+len)),base=28+len;
 return j.meshes.flatMap(m=>m.primitives.map(p=>{
  const a=j.accessors[p.attributes.POSITION],v=j.bufferViews[a.bufferView],o=base+(v.byteOffset??0)+(a.byteOffset??0),points=Array.from({length:a.count},(_,i)=>[0,4,8].map(k=>b.readFloatLE(o+i*(v.byteStride??12)+k)));
  return {kind:j.materials[p.material].name,points};
 }));
}
for(const f of ['court-athlete.glb','court-athlete-female.glb','court-athlete-female-original.glb']){
 let changed=0,maximum=0;
 for(const {kind,points} of canonical(f))for(const p of points){const q=organicVertex(kind,...p),d=Math.hypot(...q.map((v,i)=>v-p[i]));assert.ok(d<.012&&q.every(Number.isFinite));maximum=Math.max(maximum,d);if(d>1e-7)changed++;
  if(kind==='ArenaShoes'||kind==='ArenaSkinPalm'||kind==='ArenaLaces'||kind==='ArenaRocketHead'||kind==='ArenaSkin'&&(p[1]<.295||p[1]>.94&&p[1]<.992||p[1]<.91&&p[1]>.69))assert.equal(d,0,'shoe, wrist/grip and face geometry exact');}
 assert.ok(changed>40,f+' real rest vertices refined');console.log(f,{changed,maxMm:maximum*1000});
}
const geo=new THREE.BufferGeometry(),p=new THREE.Float32BufferAttribute([.18,.40,-.06,.15,.42,-.08,.12,.43,-.04],3);geo.setAttribute('position',p);geo.setAttribute('normal',new THREE.Float32BufferAttribute([0,0,1,0,0,1,0,0,1],3));
assert.ok(refineOrganicGeometry({geometry:geo,material:{name:'ArenaSkin'}}));const once=p.array.slice();assert.equal(refineOrganicGeometry({geometry:geo,material:{name:'ArenaSkin'}}),false);assert.deepEqual(p.array,once);
let s=null,first,rows=[];for(let i=0;i<360;i++){const q=sampleLivingMotion(s,{dt:1/60,seed:.43,speed:0,active:true,yawIntent:i<90?0:.65});s=q.state;if(i===91)first=q;rows.push(q);}
assert.ok(first.state.head>first.state.shoulder&&first.state.shoulder>first.state.hip,'head leads shoulders, hips follow');assert.ok(Math.max(...rows.map(x=>x.chestPitch))-Math.min(...rows.map(x=>x.chestPitch))>.022,'continuous breath');assert.ok(Math.max(...rows.map(x=>x.hipSide))-Math.min(...rows.map(x=>x.hipSide))>.012,'visible weight transfer');
assert.ok(Math.max(...rows.map(x=>x.leftRelax))-Math.min(...rows.map(x=>x.leftRelax))>.10,'finger relaxation');
const committed=sampleLivingMotion(s,{dt:1/60,active:false});for(const k of ['hipYaw','chestYaw','hipSide','chestPitch','pressure','leftRelax'])assert.equal(Math.abs(committed[k]),0,'committed pose authority');
assert.match(ORGANIC_CLOTH_GLSL,/fwidth/);console.log('V84 organic geometry, exact grip/sole, breathing, overlapping orienting stages, finger movement and contact gates PASS');
