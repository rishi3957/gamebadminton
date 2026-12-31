import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {createOriginalCourtside,ORIGINAL_COURTSIDE_LAYOUT} from '../assets/original-courtside.mjs';
const scene=new THREE.Scene(),p=createOriginalCourtside(scene);
assert(scene.children.includes(p.root));
assert.equal(p.footprints.length,16);
for(const b of p.footprints){
 assert(b.min[0]>3.05||b.max[0]<-3.05||b.min[2]>6.7||b.max[2]<-6.7,b.name+': on marked court');
 assert(b.min[1]>-.03,b.name+': below floor');
 assert(b.max[1]<1.8,b.name+': excessive height');
 assert(b.min.every(Number.isFinite)&&b.max.every(Number.isFinite));
}
const kinds=kind=>ORIGINAL_COURTSIDE_LAYOUT.filter(x=>x[0]===kind);
assert.deepEqual(kinds('judge').map(x=>x.slice(1,3)),[[-4.75,6.7],[4.75,-6.7],[-2.15,-8.1],[2.15,8.1],[4.48,0],[5.42,-2.85]]);
assert.deepEqual(kinds('desk')[0].slice(1,3),[4.82,-2.85]);
for(const kind of ['station','crate','cooler','kit']){const pair=kinds(kind);assert.equal(pair.length,2);assert(pair.every(a=>a[1]<-4.2&&Math.abs(a[2])<4.1));assert.equal(Math.sign(pair[0][2]),-Math.sign(pair[1][2]));}
assert(p.footprints.filter(b=>b.name.includes('HydrationCrate')).every(b=>b.min[1]>.43));
assert(p.footprints.every(b=>Math.max(Math.abs(b.min[0]),Math.abs(b.max[0]))<5.76&&Math.max(Math.abs(b.min[2]),Math.abs(b.max[2]))<8.55),'all props inside widened hoardings');
let heads=0,batches=0;
p.root.traverse(o=>{
 if(o.name==='ArenaOriginalOfficialHead'){heads++;assert(o.children.filter(c=>c.isMesh).length<=2,'batched moving head');}
 if(o.name==='ArenaOriginalCourtsideStaticBatch'){batches++;assert(o.geometry.getAttribute('position').count>0);assert(o.geometry.boundingSphere.radius>0);}
});
assert.equal(heads,6);assert(batches<=20);
const h=p.root.getObjectByName('ArenaOriginalOfficialHead'),start=h.rotation.y;
p.update(2,{x:1,z:3,y:2});assert.notEqual(h.rotation.y,start);
const service=p.root.getObjectByName('ArenaOriginalServiceOfficial').getObjectByName('ArenaOriginalOfficialHead');
p.update(0,{x:0,z:0});assert(Math.abs(service.rotation.y)<.03,'service judge looks straight to opposite sideline');
const line=p.root.getObjectByName('ArenaOriginalLineJudge5').getObjectByName('ArenaOriginalOfficialHead');
assert(Math.abs(line.rotation.y)<.46,'reverse baseline judge looks toward court');
p.dispose();assert(!scene.children.includes(p.root));
console.log('Original courtside props PASS',JSON.stringify({batches,heads,footprints:p.footprints}));
