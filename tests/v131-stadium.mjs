import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../three.module.min.js';
import {STADIUMS,buildStadium} from '../assets/stadium-architecture.mjs';
const material=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,vertexColors:true,alphaTest:.40}),scene=new THREE.Scene(),protectedVolume=new THREE.Box3(new THREE.Vector3(-3.05,0,-6.7),new THREE.Vector3(3.05,4.55,6.7));
// Keep the existing V131 seating layouts and exact occupancy for every venue;
// replace continuous opaque photo rows with the Centre Court's seat-level
// artwork, and make the no-atlas LOD physically seated (not boxes).
const expected={delhi:[636,616],jakarta:[492,488],seoul:[550,474],tokyo:[659,642],alpine:[96,51],coast:[48,27]};
for(const [id,[seats,people]] of Object.entries(expected)){
 const venue=buildStadium(THREE,id,{atlasMaterial:material});scene.add(...venue.groups);scene.updateMatrixWorld(true);
 const photos=[],full=[],low=[];let quads=0,turned=0;
 for(const group of venue.groups)group.traverse(o=>{
  assert.notEqual(o.name,'PremiumIndependentCrowdRows','no continuous photo rows');
  if(o.name==='ArenaSeatedSpectatorsFull')full.push(o);
  if(o.name==='ArenaSeatedSpectatorsLow')low.push(o);
  if(o.name!=='ArenaIndividualSpectatorPortraits')return;photos.push(o);assert.equal(o.material,material);
  const pos=o.geometry.getAttribute('position'),uv=o.geometry.getAttribute('uv'),color=o.geometry.getAttribute('color');
  assert.equal(pos.count,uv.count);assert.equal(color.count,pos.count);assert.ok([...uv.array].every(n=>Number.isFinite(n)&&n>=0&&n<=1));
  // Sixteen atlas tiles, one per person; UV span never covers the crowd row.
  for(let i=0;i<uv.count;i+=4){
   assert.ok(Math.abs(uv.getX(i)-uv.getX(i+1))<=.25);
   assert.ok(Math.abs(uv.getY(i)-uv.getY(i+2))<=.25);
   if(Math.abs(pos.getZ(i)-pos.getZ(i+1))>.01)turned++;
   quads++;
  }
  const box=new THREE.Box3().setFromObject(o);assert.ok(!box.intersectsBox(protectedVolume));
 });
 assert.deepEqual([venue.stats.seats,venue.stats.people,venue.stats.portraitPeople],[seats,people,people]);assert.equal(quads,people);assert.ok(turned>0);
 assert.ok(photos.length>0&&full.length===photos.length&&low.length===photos.length);
 venue.detail(true,false);assert.ok(photos.every(o=>o.visible)&&full.every(o=>!o.visible)&&low.every(o=>!o.visible));
 venue.detail(false,false);assert.ok(photos.every(o=>!o.visible)&&full.every(o=>o.visible)&&low.every(o=>!o.visible));
 venue.detail(false,true);assert.ok(photos.every(o=>!o.visible)&&full.every(o=>!o.visible)&&low.every(o=>o.visible));
 assert.ok(full.every((o,i)=>o.geometry.attributes.position.count>low[i].geometry.attributes.position.count));
 const fallback=buildStadium(THREE,id);assert.equal(fallback.stats.portraitPeople,0);assert.equal(fallback.stats.people,people);
 venue.dispose();fallback.dispose();assert.equal(scene.children.length,0);
 console.log('Centre Court seat-level crowd',id,photos.length,quads,'people; turned:',turned);
}
const asset=fs.readFileSync(new URL('../assets/arena-crowd-v52.webp',import.meta.url));assert.equal(asset.subarray(8,12).toString(),'WEBP');
assert.ok(!fs.existsSync(new URL('../assets/arena-crowd-premium-v131.webp',import.meta.url)));
material.dispose();console.log('V132 STADIUM CROWD PASS: all six exact capacities, separate atlas tiles per seated person, physical full/low fallback and cleanup.');
