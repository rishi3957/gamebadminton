import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../three.module.min.js';
import {shoulderMask,relaxedShoulderVertex,refineRelaxedShoulders} from '../assets/shoulder-contour.mjs';
for(const file of ['court-athlete.glb','court-athlete-female.glb','court-athlete-female-original.glb']){
 const buf=fs.readFileSync(new URL('../assets/'+file,import.meta.url)),len=buf.readUInt32LE(12),doc=JSON.parse(buf.subarray(20,20+len));let changed=0,maxDown=0;
 for(const mesh of doc.meshes)for(const prim of mesh.primitives){const name=doc.materials[prim.material].name;if(!['ArenaJersey','ArenaGrabBody'].includes(name))continue;const a=doc.accessors[prim.attributes.POSITION],v=doc.bufferViews[a.bufferView],o=28+len+(v.byteOffset??0)+(a.byteOffset??0);for(let i=0;i<a.count;i++){
  const p=[0,4,8].map(k=>buf.readFloatLE(o+i*(v.byteStride??12)+k)),q=relaxedShoulderVertex(...p),d=Math.hypot(...p.map((x,i)=>x-q[i]));assert.ok(q.every(Number.isFinite)&&d<.045);if(d>1e-6){changed++;assert.ok(shoulderMask(p[0],p[1])>0);maxDown=Math.max(maxDown,p[1]-q[1]);}if(Math.abs(p[0])<.08||p[1]<1.32||p[1]>1.525)assert.deepEqual(q,p,'collar, sleeve cuff, body exact');}}
 assert.ok(changed>60&&maxDown>.025,file+' upper cap reduced');console.log(file,{changed,maxDown});
}
const p=new THREE.Float32BufferAttribute([.18,1.44,-.10,.08,1.44,-.10,.23,1.29,-.10],3),w=new THREE.Float32BufferAttribute([.3,.7,0,0,.3,.7,0,0,.1,.9,0,0],4),j=new THREE.Uint16BufferAttribute([0,1,2,3,0,1,2,3,0,1,2,3],4),n=new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0],3),g=new THREE.BufferGeometry();g.setAttribute('position',p);g.setAttribute('skinWeight',w);g.setAttribute('skinIndex',j);g.setAttribute('normal',n);
const fake={geometry:g,material:{name:'ArenaJersey'},skeleton:{bones:[{name:'Chest'},{name:'LeftUpperArm'},{name:'Head'},{name:'Hips'}]}};const old=p.array.slice(),oldW=w.array.slice();assert.ok(refineRelaxedShoulders(fake));assert.ok(p.getY(0)<old[1]-.025);assert.ok(w.getX(0)>.45&&w.getY(0)<.55);assert.ok(Math.abs(w.getX(0)+w.getY(0)-1)<1e-6);assert.deepEqual(p.array.slice(3),old.slice(3));assert.deepEqual(w.array.slice(4),oldW.slice(4));assert.ok(Math.abs(new THREE.Vector3().fromBufferAttribute(n,0).length()-1)<1e-6);const once=p.array.slice();assert.equal(refineRelaxedShoulders(fake),false);assert.deepEqual(p.array,once);
console.log('V114 shoulder contour PASS: smooth tapered crest, normalized yoke weights, source bones and non-shoulder surfaces untouched');
