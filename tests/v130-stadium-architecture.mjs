import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {buildStadium,STADIUMS} from '../assets/stadium-architecture.mjs';
import {renderStadiumApplause} from '../arena-intro-audio.mjs';
const fingerprints=new Set(),styles=new Set(),room=new THREE.Scene();
const protectedCourt=new THREE.Box3(new THREE.Vector3(-3.05,0,-6.7),new THREE.Vector3(3.05,4.55,6.7));
const matrix=new THREE.Matrix4(),world=new THREE.Matrix4(),bound=new THREE.Box3();
for(const [id,profile] of Object.entries(STADIUMS)){
 const stadium=buildStadium(THREE,id);
 room.add(...stadium.groups);room.updateMatrixWorld(true);
 assert.equal(stadium.groups.length,4);assert.ok(stadium.stats.seats>20&&stadium.stats.people>10);
 assert.ok(stadium.stats.architecture>200);
 for(const g of stadium.groups)g.traverse(o=>{
  if(!o.isMesh)return;
  o.geometry.computeBoundingBox();
  if(o.isInstancedMesh)for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,matrix);world.multiplyMatrices(o.matrixWorld,matrix);
   assert.ok(world.elements.every(Number.isFinite));bound.copy(o.geometry.boundingBox).applyMatrix4(world);
   assert.ok(!bound.intersectsBox(protectedCourt),id+' instance entered playing volume');
  }else{bound.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);assert.ok(!bound.intersectsBox(protectedCourt),id+' mesh entered playing volume');}
 });
 styles.add(stadium.stats.style);fingerprints.add(JSON.stringify([stadium.stats.seats,stadium.stats.people,stadium.stats.roof,stadium.stats.architecture]));
 const sample=renderStadiumApplause(8000,3,48084,id);assert.equal(sample[0].length,24000);assert.ok(sample[0].every(x=>Number.isFinite(x)&&Math.abs(x)<=.8));
 if(!profile.roof)assert.equal(stadium.groups[3].children.length,0,'outdoor venue has no roof');
 stadium.dispose();assert.equal(room.children.length,0);
 console.log(id,stadium.stats);
}
assert.equal(styles.size,10);assert.equal(fingerprints.size,10);
console.log('V130 VENUE GEOMETRY PASS: ten distinct layouts; no architecture within the playing volume; original audio and cleanup.');
