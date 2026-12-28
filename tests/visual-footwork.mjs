import {visualFootTarget,solveBentLeg,visualStrokeFootTarget,visualGazeAngles,visualServeArm} from '../server/footwork-visual.js';
import assert from 'node:assert/strict';
let left=null,right=null,plants=0,lifts=0,phaseDifference=0,previous=null;
for(let i=0;i<180;i++){const t=i/60,x=t*1.6,z=2,yaw=0,vx=1.6,vz=0,dt=1/60,common={x,z,yaw,vx,vz,dt,ground:.077};
 left=visualFootTarget(left,{...common,side:-1,phase:0});
 right=visualFootTarget(right,{...common,side:1,phase:.5});
 if(previous&&!left.swing&&!previous.swing&&Math.hypot(left.position.x-(x-.15),left.position.z-z)<.49){assert(Math.hypot(left.position.x-previous.position.x,left.position.z-previous.position.z)<.00001);plants++;}
 if(left.position.y>.085||right.position.y>.085)lifts++;
 if(left.swing!==right.swing)phaseDifference++;
 const hip={x:x-.118,y:.825,z},ik=solveBentLeg(hip,left.position,{x:0,y:0,z:-1});assert(ik);
 assert(Math.abs(Math.hypot(ik.knee.x-hip.x,ik.knee.y-hip.y,ik.knee.z-hip.z)-.42)<1e-8);
 assert(Math.abs(Math.hypot(ik.knee.x-ik.ankle.x,ik.knee.y-ik.ankle.y,ik.knee.z-ik.ankle.z)-.42)<1e-8);
 previous=left;
}
assert(plants>20&&lifts>30&&phaseDifference>30);
let teleported=visualFootTarget(left,{x:-2,z:-4,yaw:Math.PI,vx:0,vz:0,side:-1,dt:1/60,phase:0});
assert(Math.hypot(teleported.position.x+2,teleported.position.z+4)<.2);
console.log('VISUAL FOOTWORK PASS: planted stance, alternating swing, fixed bone lengths, teleport reset',{plants,lifts,phaseDifference});

const holdInput={x:0,z:2,yaw:0,vx:0,vz:0,side:-1,dt:1/60,phase:0,ground:.077};
let hold={phase:.65,swing:true,position:{x:-.22,z:2.09,y:.14},lastRoot:{x:0,z:2}};
for(let i=0;i<30;i++){hold=visualStrokeFootTarget(hold,holdInput);assert.equal(hold.position.x,-.22);assert.equal(hold.position.z,2.09);}
assert(Math.abs(hold.position.y-.077)<.0001);
const fast=visualStrokeFootTarget(hold,{...holdInput,x:2,vx:5});assert(Math.abs(fast.position.x-1.85)<.2,'moving strike releases old foot lock');
let gaze={yaw:0,pitch:0};for(let i=0;i<60;i++)gaze=visualGazeAngles({x:1,y:1.5,z:-3},gaze,1/60);assert(gaze.yaw<-.2&&gaze.pitch>.3&&gaze.pitch<.53);
for(let i=0;i<60;i++)gaze=visualGazeAngles({x:-1,y:-5,z:2},gaze,1/60);assert(gaze.yaw<=.62&&gaze.pitch>=-.30&&gaze.yaw>0);
console.log('STROKE STANCE/GAZE PASS: grounded stance held, toe lowered, large motion releases, bounded head tracking');
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
for(const side of [1,-1]){
 const shoulder={x:-.21*side,y:1.39,z:0},shuttle={x:.15,y:1.25,z:-.33*side};
 const q=visualServeArm(shoulder,shuttle,{x:-side,y:-.65,z:0});assert(q);assert(Math.abs(dist(shoulder,q.elbow)-.29)<1e-8);assert(Math.abs(dist(q.elbow,q.wrist)-.26)<1e-8);assert(Math.abs(dist(q.wrist,shuttle)-.075)<1e-8);
 const reach=visualServeArm(shoulder,{x:3,y:2,z:4},{x:-side,y:-.65,z:0});assert(reach.reachLimited);assert(dist(shoulder,reach.wrist)<.55);
}
console.log('SERVE HAND PASS: mirrored elbow bend, fixed limb lengths, reachable shuttle and safe reach limit');
