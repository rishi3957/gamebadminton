import {athleticStance,visualFootTarget,solveBentLeg,visualStrokeFootTarget,visualGazeAngles,visualServeArm,visualPlantCompression,MAX_PLANT_COMPRESSION,athleticFootOrder} from '../server/footwork-visual.js';
import {visualFootTarget as priorFoot,athleticFootOrder as priorOrder} from './fixtures/footwork-v52-reference.mjs';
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

const commonAth={x:0,z:3,yaw:0,vx:3,vz:0,dt:1/60,ground:.077,athletic:true};
const al=athleticStance({...commonAth,side:-1}),ar=athleticStance({...commonAth,side:1});
assert.ok(Math.abs(ar.x-al.x-.44)<1e-8,'wide athletic ready stance');
assert.ok(Math.abs(ar.z-al.z)>.09,'staggered ready feet');
assert.ok(athleticStance({...commonAth,side:1,split:.30}).x>ar.x,'split step widens stance');
const trail=visualFootTarget(null,{...commonAth,side:-1,phase:0}),lead=visualFootTarget(null,{...commonAth,side:1,phase:.5});
assert.ok(lead.target.x-lead.position.x>trail.target.x-trail.position.x,'side-step leading foot takes longer reach');
const reversed=visualFootTarget(null,{...commonAth,vx:-3,side:-1,phase:0}),revTrail=visualFootTarget(null,{...commonAth,vx:-3,side:1,phase:.5});
assert.ok(reversed.position.x-reversed.target.x>revTrail.position.x-revTrail.target.x,'mirrored leading/trailing foot on reverse');
console.log('ATHLETIC READY / CHASSE PASS: wide staggered stance, split widening, mirrored lead/trail reach');

// Normal manual top speed, lateral chassé, stop, reversal and return.
// No movement of either foot between consecutive planted world-space samples.
const speedFixture={x:0,z:3,yaw:0,vx:0,vz:0,dt:1/60,ground:.077,athletic:true};
let x=-2,steps=[null,null],planted=0,swings=0;
for(const [speed,duration] of [[5.6,34],[0,30],[-5.6,34],[0,30]]){
 for(let tick=0;tick<duration;tick++){x+=speed/60;steps=steps.map((last,i)=>{
  const next=visualFootTarget(last,{...speedFixture,x,vx:speed,phase:i*.5,side:i===0?-1:1});
  if(last&&!last.swing&&!next.swing){assert.equal(next.position.x,last.position.x);assert.equal(next.position.z,last.position.z);planted++;}
  if(next.swing)swings++;return next;
 });}
}
assert.ok(planted>50&&swings>50);
console.log('NORMAL SPEED CROSS / STOP / REVERSE PASS',{planted,swings});


// Reproduce the observed long-render-frame crossing: target was immutable,
// but the visible left shoe lifted/slid 3.759cm because offset .37758 missed
// the old fixed .38 emergency threshold while the lead foot was airborne.
const observedRoot={x:1.4653055555555554,z:3.85,yaw:-.38087639350788277};
const observedPlant={x:.8630990677405664,y:.077,z:3.8258256073768817};
const observedPrevious={phase:.3,position:observedPlant,from:observedPlant,target:observedPlant,lastRoot:{x:observedRoot.x-5.6/60,z:observedRoot.z},swing:false,plantAge:.12,swingAge:0,swingDuration:.14};
const observedInput={...observedRoot,vx:5.6,vz:0,side:-1,dt:1/60,phase:0,ground:.077,athletic:true,otherFoot:{swing:true,swingAge:.06,position:{x:1.683075035908596,y:.21592093389935435,z:3.8715552331881593}}};
const observedStance=athleticStance(observedInput),oldOffset=Math.hypot(observedStance.x-observedPlant.x,observedStance.z-observedPlant.z);
assert.ok(oldOffset<.38&&oldOffset>.377,'recorded fixed threshold edge reproduced');
const sameSchedule=visualFootTarget(observedPrevious,observedInput);assert.ok(!sameSchedule.swing,'keep original lead/trail schedule');assert.deepEqual(sameSchedule.position,observedPlant);
// The recorded ankle error ray and fixed GLB link lengths reconstruct the
// limiting hip center (the old frame did not log actual leg roots). This is
// an explicit derived geometry fixture, not a measured hip coordinate.
const renderedShoe={x:.9005925942545205,y:.1308806029915217,z:3.8231605059610656},err={x:renderedShoe.x-observedPlant.x,y:renderedShoe.y-observedPlant.y,z:renderedShoe.z-observedPlant.z},errLen=Math.hypot(err.x,err.y,err.z);
const linkLength=(.39894582964582437+.39851865749596066)*.98,limit=linkLength-.004;
const hip={x:renderedShoe.x+err.x/errLen*limit,y:renderedShoe.y+err.y/errLen*limit,z:renderedShoe.z+err.z/errLen*limit},compression=visualPlantCompression([{hip,ankle:observedPlant,length:linkLength}]);
assert.ok(compression>.08&&compression<=MAX_PLANT_COMPRESSION);assert.ok(Math.hypot(hip.x-observedPlant.x,hip.y-compression-observedPlant.y,hip.z-observedPlant.z)<linkLength-.004,'knee flex restores reachable planted ankle');
// Replay a deterministic lead/trail order using both current feet. Count
// only moving chassé ticks: stopped settling must not dilute double-airborne
// ratio. Prior V40 manual 5.6m/s was 40 one / 20 both = 33.3%; actual 854
// captured manual movement below was 27 one /21 both = 43.75%.
function cadence(rows,initial=null,foot=visualFootTarget,orderFeet=athleticFootOrder){let feet=initial||[null,null],one=0,both=0,none=0,plantCount=0,run=0,maxRun=0,airRun=0,maxAirRun=0;
 for(const {root:[x,z],velocity:[vx,vz],yaw,stage} of rows){const order=orderFeet({vx,vz,yaw,targets:feet});
  for(const j of order){const prev=feet[j],next=foot(prev,{x,z,yaw,vx,vz,dt:1/60,ground:.077,athletic:true,side:j===0?-1:1,phase:j*.5,otherFoot:feet[1-j]});feet[j]=next;
   if(prev&&!prev.swing&&!next.swing){assert.equal(next.position.x,prev.position.x);assert.equal(next.position.z,prev.position.z);plantCount++;}}
  if(stage==='cross'||stage==='reverse'){const n=feet.filter(f=>f.swing).length;if(n===2){both++;run++;maxRun=Math.max(maxRun,run);}else{run=0;if(n===1)one++;else none++;}if(feet.every(f=>f.position.y>.097)){airRun++;maxAirRun=Math.max(maxAirRun,airRun);}else airRun=0;}else{run=0;airRun=0;}
 }
 return {one,both,none,plantCount,ratio:both/(one+both),maxRun,maxAirRun};
}
function synthetic(speed){let x=0,rows=[];for(const [vx,n,stage] of [[0,18,'ready'],[speed,34,'cross'],[0,30,'stop'],[-speed,34,'reverse'],[0,30,'settle']])for(let t=0;t<n;t++){x+=vx/60;rows.push({root:[x,3.85],velocity:[vx,0],yaw:vx?-.38*Math.sign(vx):0,stage});}return rows;}
const speeds=[3,4,5.6,6.6,8.2],synth=speeds.map(speed=>({speed,...cadence(synthetic(speed))}));
for(const r of synth){assert.ok(r.plantCount>70&&r.one>15,'actual support at speed '+r.speed+': '+JSON.stringify(r));if(r.speed<3.7)assert.equal(r.both,0,'ordinary grounded shuffle has zero dual swing');else if(r.speed<6.8){assert.ok(r.both>0&&r.maxRun<=4&&r.maxAirRun<=3,'only short intentional chase aerial handover <=.067s, actual airborne <=.05s');}else assert.ok(r.ratio<=.30,'legacy sprint cadence unchanged');}
const priorSynth=speeds.map(speed=>({speed,...cadence(synthetic(speed),null,priorFoot,priorOrder)}));for(const r of priorSynth){assert.ok(r.plantCount>80&&r.one>20&&r.ratio<=.30);if(r.speed<6.8)assert.equal(r.both,0);}
import fs from 'node:fs';
const recorded=JSON.parse(fs.readFileSync(new URL('./fixtures/gait-854-replay.json',import.meta.url),'utf8'));
const initial=recorded.initial.targets.map((f,i)=>{const p={x:f.position[0],y:f.position[1],z:f.position[2]};return {phase:i*.5,position:p,from:{...p},target:{...p},lastRoot:{x:recorded.initial.root[0],z:recorded.initial.root[1]},swing:f.swing,plantAge:f.plantAge,swingAge:f.swingAge,swingDuration:f.swingDuration};});
const actualReplay=cadence(recorded.rows,initial,priorFoot,priorOrder);assert.equal(actualReplay.both,0,'recorded actual normal chassé zero overlap');assert.ok(actualReplay.one>20&&actualReplay.ratio<=.30,'recorded browser lateral trajectory improved from .4375: '+JSON.stringify(actualReplay));
console.log('ANATOMICAL PLANT REACH / SINGLE-LEG CHASSE SUPPORT PASS',{oldOffset,compression,synthetic:synth,priorSynthetic:priorSynth,actualReplay});

const recent=JSON.parse(fs.readFileSync(new URL('./fixtures/gait-811-repeats.json',import.meta.url),'utf8'));
const repeated=recent.traces.map(trace=>{const init=trace.initial.targets.map((f,i)=>{const p={x:f.position[0],y:f.position[1],z:f.position[2]};return {phase:i*.5,position:p,from:{...p},target:{...p},lastRoot:{x:trace.initial.root[0],z:trace.initial.root[1]},swing:f.swing,plantAge:f.plantAge,swingAge:f.swingAge,swingDuration:f.swingDuration};});const result=cadence(trace.rows,init,priorFoot,priorOrder);assert.ok(result.one>20&&result.both===0,'actual recorded 811 trace has true single support');return result;});
console.log('ACTUAL 811 RECORDED TRAJECTORY REPLAY PASS',repeated);

import {sampleBackhandPivotFoot} from '../server/footwork-visual.js';
const pivotStart=[{position:{x:-.24,y:.13,z:.06},swing:false,footYaw:Math.PI},{position:{x:.24,y:.13,z:-.06},swing:false,footYaw:Math.PI}];
let pivotState=null,pivotTargets=pivotStart,maxLift=0;
for(let i=0;i<12;i++){const r=sampleBackhandPivotFoot(pivotTargets,pivotState,{active:true,remaining:.32-i/60,speed:0,x:0,z:0,yaw:0,dt:1/60});pivotState=r.state;pivotTargets=r.targets;assert.ok(pivotTargets);assert.deepEqual(pivotTargets[0].position,pivotStart[0].position);maxLift=Math.max(maxLift,pivotTargets[1].position.y-.13);}
assert.ok(maxLift>.06&&pivotTargets[1].position.x<-.08&&pivotTargets[1].position.z>.24&&!pivotTargets[1].swing);
assert.equal(sampleBackhandPivotFoot(pivotTargets,pivotState,{active:true,remaining:0,speed:1,x:0,z:0,yaw:0}).targets,null,'normal gait resumes on movement');
console.log('V78 DOMINANT FOOT PIVOT PASS',maxLift,pivotTargets[1].position);
// Far-side right-handed athlete mirrors world direction but keeps the
// same actor-local crossover. No separate human-only animation branch.
const mirrorStart=pivotStart.map(f=>({...f,position:{x:-f.position.x,y:f.position.y,z:-f.position.z},footYaw:0}));
let mirrorState=null,mirrorTargets=mirrorStart;
for(let i=0;i<12;i++){const r=sampleBackhandPivotFoot(mirrorTargets,mirrorState,{active:true,remaining:.32-i/60,speed:0,x:0,z:0,yaw:Math.PI,dt:1/60});mirrorState=r.state;mirrorTargets=r.targets;assert.ok(mirrorTargets);assert.deepEqual(mirrorTargets[0].position,mirrorStart[0].position);}
assert.ok(Math.abs(mirrorTargets[1].position.x-.085)<1e-9&&Math.abs(mirrorTargets[1].position.z+.25)<1e-9);
