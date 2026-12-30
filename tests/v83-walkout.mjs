import assert from 'node:assert/strict';
import {sampleWalkout,walkoutCamera,sampleCoach,WALKOUT_SECONDS} from '../assets/match-walkout.mjs';
const service=[{x:.85,z:3.5,yaw:0},{x:.40,z:-3.85,yaw:Math.PI},{x:-1.35,z:4.55,yaw:0},{x:1.35,z:-4.45,yaw:Math.PI}];
assert.ok(WALKOUT_SECONDS>=9&&WALKOUT_SECONDS<=11);
for(const doubles of [false,true])for(let slot=0;slot<(doubles?4:2);slot++){
 const start=sampleWalkout(0,slot,service[slot],doubles),wave=sampleWalkout(.75,slot,service[slot],doubles),tap=sampleWalkout(5.70,slot,service[slot],doubles),jog=sampleWalkout(7.30,slot,service[slot],doubles),end=sampleWalkout(WALKOUT_SECONDS,slot,service[slot],doubles);
 assert.equal(Math.sign(start.position[0]),slot%2?1:-1);assert.ok(Math.abs(start.position[0])>3.05);assert.ok(wave.wave>.9&&wave.walk>.9);assert.equal(tap.stage,'salute');assert.ok(tap.tap>.99&&Math.abs(tap.position[1])<1);assert.ok(jog.jog>.9);assert.deepEqual(end.position,[service[slot].x,service[slot].z]);assert.ok(Math.abs(Math.sin(end.yaw-service[slot].yaw))<1e-8);assert.equal(end.settle,1);
 let prev=start;for(let i=1;i<=340;i++){const at=sampleWalkout(i*WALKOUT_SECONDS/340,slot,service[slot],doubles);assert.ok(Math.hypot(at.position[0]-prev.position[0],at.position[1]-prev.position[1])<.10);assert.ok(Math.sign(at.position[1])===Math.sign(service[slot].z),'never crosses the net');prev=at;}
}
const dest=[.5,3.2,9],look=[.2,.9,0],cam=walkoutCamera(WALKOUT_SECONDS,dest,look,47,2.1);assert.deepEqual(cam.position,dest);assert.deepEqual(cam.look,look);assert.equal(cam.fov,47);assert.ok(sampleWalkout(2.1,0,service[0]).fist>.9);assert.ok(sampleWalkout(3.42,0,service[0]).adjust>.9);assert.ok(sampleWalkout(9.05,0,service[0]).warmBounce>.1);for(const side of [1,-1]){assert.equal(sampleCoach(0,side).drop,0);assert.equal(sampleCoach(2.1,side).drop,1);assert.equal(sampleCoach(WALKOUT_SECONDS,side).sit,1);assert.ok(Math.abs(sampleCoach(WALKOUT_SECONDS,side).position[0])>3.05);}
console.log('V84 WALKOUT TIMELINE PASS: gates, coach kit/seat, wave, bench fist bump, net tap, jog, two warm-up swings, service targets and camera');
