import assert from 'node:assert/strict';
import {visualFootTarget,visualStrokeFootTarget,athleticFootOrder,fastChaseGait,classifyCourtTravel,athleticSwingStyle,sampleAthleticSwing,sampleVisualSplit} from '../server/footwork-visual.js';
import {visualFootTarget as priorFoot,athleticFootOrder as priorOrder} from './fixtures/footwork-v52-reference.mjs';
import {sampleCourtTravel,easeSupportDynamics} from '../assets/gait-dynamics.js';
const dt=1/60,ground=.130;
function replay(sequence,{foot=visualFootTarget,order=athleticFootOrder,grounded=false,settled=0}={}){
 let feet=[null,null],x=0,z=0,tick=0,starts=0,dual=0,dualRun=0,maxDualRun=0,airRun=0,maxAirRun=0,maxFootSpeed=0,minSpan=Infinity,locks=0,drift=0,unsafeStarts=0,duration=0,land=[];
 for(const [vx,vz,n,flags={}] of sequence)for(let t=0;t<n;t++,tick++){
  const yaw=vx?-.20*Math.sign(vx):0,prev=feet.slice();x+=vx*dt;z+=vz*dt;
  for(const i of order({vx,vz,yaw,targets:feet,recovering:flags.recovering})){
   const p=foot(prev[i],{x,z,yaw,vx,vz,side:i?1:-1,dt,phase:i*.5,ground,athletic:true,otherFoot:feet[1-i],...flags});
   if(prev[i]&&!prev[i].swing&&!p.swing){locks++;drift=Math.max(drift,Math.hypot(p.position.x-prev[i].position.x,p.position.y-prev[i].position.y,p.position.z-prev[i].position.z));assert.equal(p.footYaw,prev[i].footYaw);}
   if(prev[i]?.swing&&!p.swing)land.push(Math.hypot(p.position.x-prev[i].position.x,p.position.z-prev[i].position.z)*60);
   if(prev[i]&&tick>=settled&&Math.hypot(vx,vz)>.2){maxFootSpeed=Math.max(maxFootSpeed,Math.hypot(p.position.x-prev[i].position.x,p.position.y-prev[i].position.y,p.position.z-prev[i].position.z)*60);if(!prev[i].swing&&p.swing){starts++;duration+=p.swingDuration;}}
   feet[i]=p;
  }
  if(feet.every(f=>f.swing)){
   dual++;dualRun++;maxDualRun=Math.max(maxDualRun,dualRun);
   if(!prev.every(f=>f?.swing)&&foot===visualFootTarget&&(!fastChaseGait(vx,vz,yaw,flags.recovering)||flags.split||flags.lunge||grounded))unsafeStarts++;
   if(!prev.every(f=>f?.swing)&&feet.some(f=>f.swingDir&&(f.swingDir.x*vx+f.swingDir.z*vz)<0))unsafeStarts++;
  }else dualRun=0;
  if(feet.every(f=>f.position.y>ground+.02)){airRun++;maxAirRun=Math.max(maxAirRun,airRun);}else airRun=0;
  minSpan=Math.min(minSpan,Math.hypot(feet[0].position.x-feet[1].position.x,feet[0].position.z-feet[1].position.z));
 }
 return {starts,meanSwing:duration/starts,maxFootSpeed,dual,maxDualRun,maxAirRun,minSpan,locks,drift,unsafeStarts,landMean:land.reduce((a,b)=>a+b,0)/land.length,landPeak:Math.max(0,...land)};
}
const stable=[[0,0,30],[5.6,0,150]],base=replay(stable,{foot:priorFoot,order:priorOrder,settled:60}),candidate=replay(stable,{settled:60});
assert.ok(candidate.starts<base.starts*.82&&candidate.meanSwing>base.meanSwing*1.5&&candidate.maxFootSpeed<base.maxFootSpeed*.83,'visible chase cadence materially slower with less foot acceleration');
assert.ok(candidate.dual>0&&candidate.maxDualRun<=4&&candidate.maxAirRun<=3&&candidate.unsafeStarts===0&&candidate.drift===0&&candidate.minSpan>.12);
for(const s of [1.5,2.5,3.2]){const q=replay([[0,0,20],[s,0,90],[0,0,18],[-s,0,90]]);assert.equal(q.dual,0,'ordinary shuffle no flight');assert.equal(q.drift,0);}
const turn=replay([[0,0,24],[5.6,0,37],[-5.6,0,32],[0,0,10],[5.6,0,40],[0,0,18]]);
assert.equal(turn.unsafeStarts,0,'no new aerial transition during stop or opposite-direction reversal');
assert.ok(turn.maxDualRun<=4&&turn.maxAirRun<=3&&turn.drift===0);
const recover=replay([[0,0,20],[5.6,0,45,{recovering:true}],[-5.6,0,40,{recovering:true}]],{foot:visualStrokeFootTarget,grounded:true});
assert.equal(recover.dual,0,'grounded stroke/recovery never enters chase crossover');assert.equal(recover.drift,0);
const splitMove=replay([[0,0,20],[5.6,0,28,{split:.2}]],{});assert.equal(splitMove.dual,0,'moving split boost does not add an independent chase aerial');
let left=null,right=null;for(let i=0;i<45;i++){left=sampleCourtTravel(left,{dt,speed:4,localForward:-2.6,localSide:-3});right=sampleCourtTravel(right,{dt,speed:4,localForward:-2.6,localSide:3});}
assert.ok(right.hipYaw<-.27&&left.hipYaw>.27&&right.chestYaw>0&&left.chestYaw<0,'rear corner body turns visibly and chest counterbalances');
assert.ok(right.height<-.02&&right.kneeGain>.70);
assert.equal(sampleCourtTravel(right,{active:false,speed:4}).hipYaw,0,'impact/serve/reach zero');
const preload=sampleCourtTravel(null,{split:.36*(1-.09)});assert.ok(preload.height<-.01&&preload.hipPitch>.04);
const airborne=[{swing:true,swingStyle:{fastChase:true},position:{y:.20}},{swing:true,swingStyle:{fastChase:true},position:{y:.21}}];const up=sampleCourtTravel(right,{dt,speed:5.6,localSide:5.6,feet:airborne});assert.ok(up.airHeight>.025);assert.equal(sampleCourtTravel(up,{dt,speed:5.6,localSide:5.6,feet:[airborne[0],{swing:false}]}).airHeight,0);
const lateAir=airborne.map(f=>({...f,swingDuration:.18,swingAge:.17})),late=sampleCourtTravel(up,{dt,speed:5.6,localSide:5.6,feet:lateAir});
assert.ok(late.airHeight<up.airHeight*.15&&late.airHeight>0,'rise eases before first shoe plants');
const smoothSupport=easeSupportDynamics({height:.024},{height:0},dt,true);
assert.ok(smoothSupport.height>0&&smoothSupport.height<.024);
assert.equal(easeSupportDynamics(smoothSupport,{height:0},dt,false).height,0,'impact/serve/reach reset instantly');
const lead=athleticSwingStyle({vx:3,vz:0,side:1}),trail=athleticSwingStyle({vx:3,vz:0,side:-1});assert.ok(lead.peak<trail.peak&&sampleAthleticSwing(lead,lead.peak,0,1).lift<sampleAthleticSwing(trail,trail.peak,0,-1).lift,'lead low first, follow heel higher later');
const fastLead=athleticSwingStyle({vx:5.6,vz:0,side:1}),fastTrail=athleticSwingStyle({vx:5.6,vz:0,side:-1}),backpedal=athleticSwingStyle({vx:0,vz:5.6,side:1}),corner=athleticSwingStyle({vx:3.96,vz:3.96,side:1});
assert.ok(Math.PI-fastLead.yaw>.8&&Math.PI-fastTrail.yaw>.15,'fast lead toes open toward travel and trail follows');
assert.ok(fastLead.lift>.14&&fastTrail.lift>.19&&fastTrail.peak<.5&&fastTrail.pitch>.6,'early heel fold rather than dragging the trailing foot');
assert.ok(backpedal.lift<.12&&backpedal.pitch<.35,'quick low rear steps, no high knee marching');
assert.ok(Math.PI-corner.yaw>.8&&corner.lift>.15,'rear corner opens the leading foot');
const contactLead=athleticSwingStyle({vx:5.6,vz:0,side:1,groundedStroke:true});
assert.ok(Math.PI-contactLead.yaw<.43&&contactLead.lift<=.12,'grounded stroke styles remain protected');
console.log('COURT FOOTWORK REALISM PASS',JSON.stringify({base,candidate,turn,recover,splitMove,preload,rearYaw:right.hipYaw}));

// Rounded ankle lift at genuine toe-off/landing retains exact end points
// while suppressing the prior instantaneous vertical velocity at takeoff.
for(const input of [{vx:3,vz:0,side:1},{vx:5.6,vz:0,side:-1},{vx:0,vz:-4,side:1},{vx:0,vz:4,side:-1}]){
 const style=athleticSwingStyle({...input,side:input.side??1});
 assert.ok(style.natural);
 const eps=1e-5,a=sampleAthleticSwing(style,eps,0,1),b=sampleAthleticSwing(style,1-eps,0,1);
 assert.ok(a.lift/eps<.08&&b.lift/eps<.08,'rounded vertical velocity at toe-off/landing');
 assert.ok(Math.abs(sampleAthleticSwing(style,style.peak??.5,0,1).lift-style.lift)<1e-9);
}

// The terminal swing now settles to its already selected reachable floor
// point instead of chasing a fresh target on each final airborne sample.
// V64 measured 9.8–13.1m/s horizontal final-frame speed on reversal.
const abrupt=replay([[0,0,30],[5.6,0,43],[-5.6,0,43],[0,0,25]]);
const release=replay([[0,0,30],[0,-5.6,45],[0,0,25]]);
assert.ok(abrupt.landPeak<5&&abrupt.landMean<1.65&&abrupt.drift===0,'bounded reversal touchdown velocity');
assert.ok(turn.landPeak<5&&turn.landMean<1.8&&turn.maxFootSpeed<19&&turn.drift===0,'settling and re-acceleration never introduce a new fast shoe snap');
assert.ok(release.landPeak<2.2&&release.drift===0,'forward stop does not drag planted foot');
console.log('TERMINAL SHOE BRAKING PASS',JSON.stringify({abrupt,release,turn}));

// True local opposing strike may arm visual split; manual jump/reach and
// actual swing always win. Auto lunge uses full authored track from t=0.
const {automaticVisualFootwork}=await import('../server/footwork-visual.js');
const splitCue=automaticVisualFootwork(null,{clock:1,splitUntil:1.36});
assert.ok(splitCue.split>.35&&splitCue.lunge===0);
assert.equal(automaticVisualFootwork(null,{clock:1,splitUntil:1.36,swinging:true}).split,0);
assert.equal(automaticVisualFootwork(null,{clock:1,splitUntil:1.36,manual:true}).split,0);
let auto=automaticVisualFootwork(null,{clock:2,lungeUntil:2.34});
assert.ok(Math.abs(auto.lunge-.52)<1e-9,'automatic lunge begins in neutral, not abruptly at low pose');
for(let i=1;i<=8;i++)auto=automaticVisualFootwork(auto.state,{clock:2+i/60,dt:1/60,lungeUntil:2.34});
const before=auto.lunge;
for(let i=9;i<=12;i++)auto=automaticVisualFootwork(auto.state,{clock:2+i/60,dt:1/60,lungeUntil:2.39,impactHoldUntil:2.22,swinging:true});
assert.equal(auto.lunge,before,'true impact hold freezes only the existing low plant, even when timer extends');
for(let i=13;i<=30;i++)auto=automaticVisualFootwork(auto.state,{clock:2+i/60,dt:1/60,lungeUntil:2.39,swinging:true});
assert.equal(auto.lunge,0,'automatic lunge recovers to neutral, hold bounded');
// Auto reaction fits inside four fixed stationary ticks, not the full
// manual .36s action. Physically visible airborne targets exist before chase.
let autoHop=0,autoAir=0;
for(let i=1;i<=6;i++){
 const cue=automaticVisualFootwork(null,{clock:i/60,dt:1/60,splitUntil:.36});
 const visual=sampleVisualSplit(cue.split);
 autoHop=Math.max(autoHop,visual.hop);if(visual.air)autoAir++;
}
assert.ok(autoAir>=2&&autoHop>.05,'automatic opponent-strike split reaches an actual foot-hop apex before acceleration');
assert.equal(automaticVisualFootwork(null,{clock:.12,splitUntil:.36}).split,0,'automatic reaction hop is finished before chase');
console.log('AUTOMATIC QUICK SPLIT HOP PASS',{autoHop,autoAir});

// Four-direction net-facing travel distinguishes straight front/rear paths
// from diagonals using measured local velocity, not stale input flags.
for(const [vx,vz,expected] of [[0,-5.6,'forwardSprint'],[2.8,-3.8,'forwardDiagonal'],[4.5,.7,'shuffle'],[-4.5,-.7,'shuffle'],[0,5.6,'backpedal'],[-2.8,3.8,'rearCross']]){
 const t=classifyCourtTravel({vx,vz,yaw:0});assert.equal(t.name,expected);
 const turn=.32,wx=vx*Math.cos(turn)+vz*Math.sin(turn),wz=-vx*Math.sin(turn)+vz*Math.cos(turn);assert.equal(classifyCourtTravel({vx:wx,vz:wz,yaw:turn}).name,expected,'rotation preserves direction in local frame');
 const p=athleticSwingStyle({vx,vz,yaw:0,side:vx>=0?1:-1});assert.ok(p.name===expected||expected==='shuffle'&&p.name==='chasseLead');
 for(const q of [0,1]){const a=sampleAthleticSwing(p,q,0,1);assert.ok(Math.abs(a.x)+Math.abs(a.z)+Math.abs(a.lift)+Math.abs(a.pitch)<1e-8,'toe-off and landing stay at lock');}
 const run=replay([[0,0,20],[vx,vz,60],[0,0,20],[-vx,-vz,60]]);assert.equal(run.drift,0,'all directional support locks remain exact');assert.ok(run.minSpan>=.12);
}
const frontSprint=athleticSwingStyle({vx:0,vz:-5.6,side:1}),plainRear=athleticSwingStyle({vx:0,vz:5.6,side:1});assert.ok(frontSprint.lift>plainRear.lift+.05&&frontSprint.pitch>plainRear.pitch+.10,'sprint heel folds while backpedal remains low');
let lateralPose=null,diagonalPose=null;for(let i=0;i<60;i++){lateralPose=sampleCourtTravel(lateralPose,{speed:5.6,localSide:5.6});diagonalPose=sampleCourtTravel(diagonalPose,{speed:4,localSide:3,localForward:-2.6});}
assert.ok(Math.abs(lateralPose.hipYaw+lateralPose.chestYaw)<.04&&Math.abs(diagonalPose.hipYaw+diagonalPose.chestYaw)<.10,'chest counterturn stays available to net while hip opens');
console.log('V69 VELOCITY-PROFILE LOCKS PASS', {lateral:lateralPose.hipYaw+lateralPose.chestYaw,rearDiagonal:diagonalPose.hipYaw+diagonalPose.chestYaw});
