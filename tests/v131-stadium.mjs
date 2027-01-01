import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../three.module.min.js';
import {STADIUMS,buildStadium} from '../assets/stadium-architecture.mjs';
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide}),scene=new THREE.Scene(),protectedVolume=new THREE.Box3(new THREE.Vector3(-3.05,0,-6.7),new THREE.Vector3(3.05,4.55,6.7));
for(const id of ['delhi','tokyo']){
 const venue=buildStadium(THREE,id,{premiumCrowdMaterial:material});scene.add(...venue.groups);scene.updateMatrixWorld(true);
 let photos=0,uvs=0;for(const group of venue.groups)group.traverse(o=>{
  if(o.name!=='PremiumIndependentCrowdRows')return;photos++;assert.equal(o.material,material);
  const pos=o.geometry.getAttribute('position'),uv=o.geometry.getAttribute('uv');
  assert.equal(pos.count,uv.count);uvs+=uv.count;assert.ok([...uv.array].every(n=>Number.isFinite(n)&&n>=0&&n<=1));
  const box=new THREE.Box3().setFromObject(o);assert.ok(!box.intersectsBox(protectedVolume));
 });
 assert.ok(venue.stats.premiumRows>=35&&photos>=5&&uvs>100);
 assert.ok(venue.stats.people>=600&&venue.stats.roof>12);
 const fallback=buildStadium(THREE,id);assert.equal(fallback.stats.premiumRows,0);assert.equal(fallback.stats.people,venue.stats.people);
 venue.dispose();fallback.dispose();assert.equal(scene.children.length,0);
 console.log('Premium independent rows',id,venue.stats.premiumRows,venue.stats.people);
}
const unchanged={jakarta:[492,488,2256],seoul:[550,474,2301],alpine:[96,51,598],coast:[48,27,356]};
for(const [id,expected] of Object.entries(unchanged)){const g=buildStadium(THREE,id,{premiumCrowdMaterial:material});assert.deepEqual([g.stats.seats,g.stats.people,g.stats.architecture],expected);assert.equal(g.stats.premiumRows,0);g.dispose();}
const asset=fs.readFileSync(new URL('../assets/arena-crowd-premium-v131.webp',import.meta.url));assert.equal(asset.subarray(8,12).toString(),'WEBP');assert.ok(asset.length<300_000);
material.dispose();console.log('V131 STADIUM PASS: both premium crowds, fallback, actual separate row meshes, original court clearance and unchanged other arenas.');
