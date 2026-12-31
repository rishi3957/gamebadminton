import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {createOriginalCourtside} from '../assets/original-courtside.mjs';
const scene=new THREE.Scene(),p=createOriginalCourtside(scene);
assert(scene.children.includes(p.root));
assert.equal(p.footprints.length,7);
for(const b of p.footprints){
 assert(b.min[0]>3.05||b.max[0]<-3.05||b.min[2]>6.7||b.max[2]<-6.7,b.name+': on marked court');
 assert(b.min[1]>-.03,b.name+': below floor');
 assert(b.max[1]<1.8,b.name+': excessive height');
 assert(b.min.every(Number.isFinite)&&b.max.every(Number.isFinite));
}
let heads=0,batches=0;
p.root.traverse(o=>{
 if(o.name==='ArenaOriginalOfficialHead')heads++;
 if(o.name==='ArenaOriginalCourtsideStaticBatch'){batches++;assert(o.geometry.getAttribute('position').count>0);assert(o.geometry.boundingSphere.radius>0);}
});
assert.equal(heads,3);assert(batches<=20);
const h=p.root.getObjectByName('ArenaOriginalOfficialHead'),start=h.rotation.y;
p.update(2,{x:1,z:3,y:2});assert.notEqual(h.rotation.y,start);
const service=p.root.getObjectByName('ArenaOriginalServiceOfficial').getObjectByName('ArenaOriginalOfficialHead');
p.update(0,{x:0,z:0});assert(Math.abs(service.rotation.y)<.03,'service judge looks straight to opposite sideline');
const line=p.root.getObjectByName('ArenaOriginalLineJudge2').getObjectByName('ArenaOriginalOfficialHead');
assert(Math.abs(line.rotation.y)<.46,'reverse baseline judge looks toward court');
p.dispose();assert(!scene.children.includes(p.root));
console.log('Original courtside props PASS',JSON.stringify({batches,heads,footprints:p.footprints}));
