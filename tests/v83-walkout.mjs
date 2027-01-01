import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {sampleWalkout,walkoutCamera,sampleCoach,WALKOUT_SECONDS} from '../assets/match-walkout.mjs';
const service=[{x:.85,z:3.5,yaw:0},{x:.40,z:-3.85,yaw:Math.PI},{x:-1.35,z:4.55,yaw:0},{x:1.35,z:-4.45,yaw:Math.PI}];
assert.ok(WALKOUT_SECONDS>=9&&WALKOUT_SECONDS<=11);
for(const doubles of [false,true])for(let slot=0;slot<(doubles?4:2);slot++){
 const start=sampleWalkout(0,slot,service[slot],doubles),wave=sampleWalkout(.75,slot,service[slot],doubles),tap=sampleWalkout(5.70,slot,service[slot],doubles),jog=sampleWalkout(7.30,slot,service[slot],doubles),end=sampleWalkout(WALKOUT_SECONDS,slot,service[slot],doubles);
 assert.equal(Math.sign(start.position[0]),slot%2?1:-1);assert.ok(Math.abs(start.position[0])>3.05);assert.ok(wave.wave>.9&&wave.walk>.9);assert.equal(tap.stage,'salute');assert.ok(tap.tap>.99&&Math.abs(tap.position[1])<1);assert.ok(jog.jog>.9);assert.deepEqual(end.position,[service[slot].x,service[slot].z]);assert.ok(Math.abs(Math.sin(end.yaw-service[slot].yaw))<1e-8);assert.equal(end.settle,1);
 let prev=start;for(let i=1;i<=340;i++){const at=sampleWalkout(i*WALKOUT_SECONDS/340,slot,service[slot],doubles);assert.ok(Math.hypot(at.position[0]-prev.position[0],at.position[1]-prev.position[1])<.10);assert.ok(Math.sign(at.position[1])===Math.sign(service[slot].z),'never crosses the net');prev=at;}
}
const dest=[.5,3.2,9],look=[.2,.9,0],cam=walkoutCamera(WALKOUT_SECONDS,dest,look,47,2.1);assert.deepEqual(cam.position,dest);assert.deepEqual(cam.look,look);assert.equal(cam.fov,47);assert.ok(sampleWalkout(2.1,0,service[0]).fist>.9);const lead=sampleWalkout(4.97,0,service[0]);assert.ok(Math.abs(lead.headLead)>Math.abs(lead.shoulderLead)&&Math.abs(lead.shoulderLead)>.01&&Math.abs(lead.headLead)<=.46);assert.ok(sampleWalkout(3.42,0,service[0]).adjust>.9);assert.ok(sampleWalkout(9.05,0,service[0]).warmBounce>.1);for(const side of [1,-1]){assert.equal(sampleCoach(0,side).drop,0);assert.equal(sampleCoach(2.1,side).drop,1);assert.equal(sampleCoach(WALKOUT_SECONDS,side).sit,1);assert.ok(Math.abs(sampleCoach(WALKOUT_SECONDS,side).position[0])>3.05);}
console.log('V84 WALKOUT TIMELINE PASS: gates, coach kit/seat, wave, bench fist bump, net tap, jog, two warm-up swings, service targets and camera');

// The current intro uses deliberate singles spotlight cuts, then a wide
// crane showing both players. Test the intended subject, full shoes/head,
// on portrait and landscape, including the opponent's approach to net.
for(const aspect of [.70,2.13])for(const t of [.10,.72,1.9,2.79,2.8,3.8,5.30,5.59,5.7,7.3,9.05]){
 const camState=walkoutCamera(t,[1.27,2.65,7.17],[.6,.45,-.68],49,aspect),camera=new THREE.PerspectiveCamera(camState.fov,aspect,.1,80);
 camera.position.fromArray(camState.position);camera.lookAt(new THREE.Vector3(...camState.look));camera.updateMatrixWorld(true);
 for(const slot of t<2.8?[0]:t<5.6?[1]:[0,1]){const a=sampleWalkout(t,slot,service[slot]);for(const y of [.035,1.78]){const q=new THREE.Vector3(a.position[0],y,a.position[1]).project(camera);assert.ok(Math.abs(q.x)<.97&&Math.abs(q.y)<.97&&Math.abs(q.z)<1,`cinematic framing t=${t} aspect=${aspect} slot=${slot}: ${q.toArray()}`);}}
}

// Relaxed walking hands: opposite phase, independently moving from their
// shoulder, inside anatomical reach, lowered racket carried clear of legs.
const {walkoutArmGuide}=await import('../assets/match-walkout.mjs');
for(const yaw of [0,Math.PI,1.4])for(const length of [.45,.57,.70]){
 const forward=new THREE.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),right=new THREE.Vector3(Math.cos(yaw),0,-Math.sin(yaw)),shoulder=new THREE.Vector3(0,1.4,0);
 for(const jog of [0,1]){
  const state={move:1,jog},arms=side=>[-1,0,1].map(phase=>walkoutArmGuide(state,shoulder,length,side,forward,right,phase));
  const l=arms('Left'),r=arms('Right'),depth=a=>a.target.clone().sub(shoulder).dot(forward);
  assert.ok(depth(l[0])-depth(l[2])>length*.65&&depth(r[2])-depth(r[0])>length*.65,'both wrists counter-swing');
  for(const a of [...l,...r]){assert.ok(a.target.distanceTo(shoulder)<length);assert.ok(a.target.y<shoulder.y-length*.48);assert.ok(a.pole.dot(forward)<-.95);assert.ok(a.tipAxis.dot(right)>.25);}
  const still=walkoutArmGuide({move:0,jog:0},shoulder,length,'Right',forward,right,1);assert.ok(still.target.y<shoulder.y-length*.94);assert.ok(still.tipAxis.y<-.3);
 }
}
console.log('V113 entrance arm guide PASS: relaxed two-arm counter-swing, jogging flex, mirrored headings, scaled anatomical reach');
