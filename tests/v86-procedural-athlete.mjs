import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../three.module.min.js';
import {CANONICAL_PLAYER_JOINTS,createBadmintonPlayer,PROCEDURAL_GRIP_REST,setProceduralHandShape,updateIdle,updateFootwork,playForehandSwing,playBackhandSwing,playSmash} from '../assets/procedural-player.js';
import {GRIP_REST} from '../assets/hand-biomechanics.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const close=(a,b,e=1e-9)=>assert.ok(Math.abs(a-b)<e,`${a} != ${b}`);
// Authoring-time rig comparison only: browser builder has no GLB loader,
// fetch, textures or skinned meshes. This ensures exact arena solver lengths.
const glb=fs.readFileSync(new URL('../assets/court-athlete.glb',import.meta.url)),old=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)));
const expected=Object.keys(CANONICAL_PLAYER_JOINTS),arena=createBadmintonPlayer({arenaRig:true,shirtColor:0x156fce,skinColor:0xc69b77,shortsColor:0x253442,shoeColor:0xeeeeff,number:23});
assert.equal(expected.length,17);assert.deepEqual(Object.keys(arena.bones),expected);assert.equal(arena.root.rotation.y,0);
for(const name of expected){const i=old.nodes.findIndex(n=>n.name===name),node=old.nodes[i],parent=old.nodes.find(n=>n.children?.includes(i));const actual=arena.bones[name];assert.ok(actual.isGroup);assert.equal(actual.parent.name,name==='Hips'?arena.root.name:parent.name);assert.deepEqual(actual.position.toArray(),node.translation);assert.deepEqual(actual.quaternion.toArray(),[0,0,0,1]);}
assert.equal(arena.rightShoulder,arena.rightUpperArm);assert.equal(arena.leftElbow,arena.leftForearm);assert.equal(arena.rightShoe,arena.rightFoot);
assert.equal(arena.torso,arena.bones.Chest);assert.equal(arena.racketSocket.parent,arena.bones.RightHand);assert.deepEqual(arena.racketSocket.position.toArray(),[0,0,0]);assert.deepEqual(arena.racketSocket.quaternion.toArray(),[0,0,0,1]);
const solo=createBadmintonPlayer({visor:true});close(solo.root.rotation.y,Math.PI);assert.ok(PROCEDURAL_GRIP_REST.angleTo(GRIP_REST)<1e-5);assert.ok(solo.racketSocket.quaternion.angleTo(PROCEDURAL_GRIP_REST)<1e-7);close(solo.racketSocket.position.length(),.04/.98,1e-7);
assert.ok(arena.materials.shirt.isMeshStandardMaterial);assert.equal(arena.materials.shirt.color.getHex(),0x156fce);
let meshes=0,vertices=0;
arena.root.traverse(o=>{assert.deepEqual(o.scale.toArray(),[1,1,1]);if(o.isSkinnedMesh){assert.ok(o.userData.articulatedHandMesh,'only independently jointed hands use a skin batch');const w=o.geometry.attributes.skinWeight;for(let i=0;i<w.count;i++)assert.deepEqual([w.getX(i),w.getY(i),w.getZ(i),w.getW(i)],[1,0,0,0]);}if(o.isMesh){meshes++;assert.ok(o.castShadow);const g=o.geometry;vertices+=g.attributes.position.count;assert.ok(g.attributes.position.array.every(Number.isFinite));assert.ok(g.attributes.normal.array.every(Number.isFinite));}});
// Independent phalanges retain rigid weights in exactly two hand draws.
assert.ok(meshes<=75&&meshes>=30);assert.ok(vertices>10000&&vertices<50000);
const box=new THREE.Box3().setFromObject(arena.root);assert.ok(box.max.y>1.73&&box.max.y<1.79);assert.ok(box.max.x-box.min.x>.65);assert.ok(Math.abs(box.min.y)<.012);
for(const side of ['Left','Right']){const g=arena.soleMeshes[side].geometry;g.computeBoundingBox();close(g.boundingBox.min.y,-.125,2e-8);assert.equal(arena.soleMeshes[side].parent,arena.bones[side+'Foot']);}
setProceduralHandShape(arena,1,0);assert.deepEqual(arena.gripState,[1,0]);assert.ok(arena.leftFingers[0].quaternion.angleTo(arena.pinchIndex)<1e-6);arena.setHandShape(.3,1);close(arena.gripState[0],.818);close(arena.gripState[1],1);
const lengths=Object.fromEntries(expected.filter(k=>k!=='Hips').map(k=>[k,solo.bones[k].position.length()]));
const floor=()=>{solo.root.updateMatrixWorld(true);let low=Infinity;for(const sole of Object.values(solo.soleMeshes)){const p=sole.geometry.attributes.position;for(let i=0;i<p.count;i++)low=Math.min(low,sole.localToWorld(V().fromBufferAttribute(p,i)).y);}return low;};
function verifyRigid(){solo.root.updateMatrixWorld(true);for(const [name,l] of Object.entries(lengths)){const b=solo.bones[name];close(b.getWorldPosition(V()).distanceTo(b.parent.getWorldPosition(V())),l,1e-8);}close(floor(),0,1e-8);}
let body=[];for(let i=0;i<150;i++){updateIdle(solo,1/60);body.push(solo.chest.quaternion.x);if(i%30===0)verifyRigid();}assert.ok(Math.max(...body)-Math.min(...body)>.005);
const readyTip=solo.racketSocket.localToWorld(V(0,.63,0)),readyHead=solo.head.getWorldPosition(V());assert.ok(readyTip.x-readyHead.x>.27,'racket stays outside the face in standalone ready');
for(let i=0;i<60;i++){updateFootwork(solo,1/60,{vx:1,vz:2});if(i%10===0)verifyRigid();}
for(const [swing,sign] of [[playForehandSwing,-1],[playBackhandSwing,1],[playSmash,-1]]){let t=0,samples=[];do{t=swing(solo,1/60);samples.push({t,y:solo.chest.rotation.y,w:solo.rightWrist.quaternion.clone()});verifyRigid();}while(t<1&&samples.length<100);assert.equal(t,1);assert.ok(samples.some(x=>sign*x.y>.15));assert.ok(samples[8].w.angleTo(samples[Math.floor(samples.length*.55)].w)>.1);assert.ok(solo.anim.stroke===null);}
console.log('V86 procedural athlete PASS',{meshes,vertices,height:box.max.y,canonicalJoints:expected.length,rigidAnimation:'idle/feet/forehand/backhand/smash'});
