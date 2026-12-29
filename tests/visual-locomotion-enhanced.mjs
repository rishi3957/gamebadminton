import assert from 'node:assert/strict';
import {athleticStance,athleticSwingStyle,sampleAthleticSwing,visualFootTarget,athleticFootOrder,visualSplitTargets} from '../server/footwork-visual.js';
import {sampleBodyBalance,sampleLocomotionArms} from '../assets/body-balance.js';
const dt=1/60,ground=.13;
const lead=athleticSwingStyle({vx:5.6,vz:0,yaw:0,side:1}),trail=athleticSwingStyle({vx:5.6,vz:0,yaw:0,side:-1}),rear=athleticSwingStyle({vx:1.8,vz:4.8,yaw:0,side:-1});
assert.equal(lead.name,'chasseLead');assert.equal(trail.name,'chasseTrail');assert.equal(rear.name,'rearCross');
const low=sampleAthleticSwing(lead,.5,0,1),kick=sampleAthleticSwing(trail,.5,0,-1),cross=sampleAthleticSwing(rear,.5,0,-1);
assert.ok(kick.lift>low.lift+.045&&kick.pitch>.42&&kick.z>.10,'trailing heel visibly folds behind, lead stays low');
assert.ok(cross.pitch>.48&&cross.lift>.15&&cross.z>.07,'rear crossover has airborne heel/behind arc');
for(const s of [lead,trail,rear])for(const q of [0,1]){const a=sampleAthleticSwing(s,q,0,1);assert.ok(Math.abs(a.lift)<1e-8&&Math.abs(a.pitch)<1e-8&&Math.abs(a.x)+Math.abs(a.z)<1e-8);}
const stance=(vx,vz)=>[-1,1].map(side=>athleticStance({x:0,z:0,yaw:0,side,ground,vx,vz}));
assert.ok(stance(0,0)[1].x-stance(0,0)[0].x>.47,'neutral ready visibly wider');assert.ok(Math.abs(stance(5.6,0)[1].x-stance(5.6,0)[0].x-.44)<1e-9,'travelling support span unchanged');
let feet=[null,null],x=0,z=0,locks=0,swings=0,dual=0,slowDual=0,dualRun=0,maxDualRun=0,maxPitch=0,maxLift=0,trailSamples=0,rearSamples=0,minSpread=Infinity,turnLocks=0;
for(const [vx,vz,yaw,n] of [[0,0,0,30],[2.6,0,-.38,32],[0,0,0,20],[5.6,0,-.38,38],[0,0,0,20],[-5.6,0,.38,38],[0,0,0,30],[3.0,4.2,.12,30],[0,0,0,30]]){
 for(let tick=0;tick<n;tick++){
  x+=vx*dt;z+=vz*dt;const order=athleticFootOrder({vx,vz,yaw,targets:feet});
  for(const j of order){const old=feet[j],f=visualFootTarget(old,{x,z,yaw,vx,vz,side:j===0?-1:1,dt,phase:j*.5,ground,athletic:true,otherFoot:feet[1-j]});feet[j]=f;
   assert.ok([f.position.x,f.position.y,f.position.z,f.footYaw,f.footPitch].every(Number.isFinite));
   if(old&&!old.swing&&!f.swing){assert.deepEqual(f.position,old.position);assert.equal(f.footYaw,old.footYaw,'plant rotation is immutable even when actor pivots');assert.equal(f.footPitch,0);locks++;if(Math.abs(yaw)>0.1)turnLocks++;}
   if(f.swing){swings++;maxPitch=Math.max(maxPitch,f.footPitch);maxLift=Math.max(maxLift,f.position.y-ground);if(f.swingStyle?.name==='chasseTrail')trailSamples++;if(f.swingStyle?.name==='rearCross')rearSamples++;}
  }
  const airborne=feet.filter(f=>f.swing).length;if(Math.abs(vx)>5&&vz===0&&airborne===2){dual++;dualRun++;maxDualRun=Math.max(maxDualRun,dualRun);}else dualRun=0;if(Math.abs(vx)>2&&Math.abs(vx)<3.7&&vz===0&&airborne===2)slowDual++;
  minSpread=Math.min(minSpread,Math.hypot(feet[0].position.x-feet[1].position.x,feet[0].position.z-feet[1].position.z));
 }
}
assert.ok(locks>100&&turnLocks>20&&swings>80&&dual>0&&maxDualRun<=4&&slowDual===0&&trailSamples>5&&rearSamples>5&&maxPitch>.42&&maxLift>.13);
assert.ok(minSpread>.08,'no extreme shoe center overlap during mirrored chase fixtures');
const a=sampleLocomotionArms([{swing:true,swingAge:.08,swingDuration:.16},{swing:false}],{speed:5,localForward:2,localSide:1});
const b=sampleLocomotionArms([{swing:false},{swing:true,swingAge:.08,swingDuration:.16}],{speed:5,localForward:2,localSide:1});
assert.ok(a.off[2]>0&&a.hand[2]<0&&b.off[2]<0&&b.hand[2]>0,'actual swing side drives opposite arm carriage');
assert.deepEqual(sampleLocomotionArms([{swing:false},{swing:false}],{speed:0}),{off:[0,0,0],hand:[0,0,0],tip:[0,0,0]});
let balance=null,range=[Infinity,-Infinity],roll=0;for(let i=0;i<120;i++){balance=sampleBodyBalance(balance?.state,{dt,vx:0,vz:0,lean:.23});range[0]=Math.min(range[0],balance.pelvisSide);range[1]=Math.max(range[1],balance.pelvisSide);roll=Math.max(roll,Math.abs(balance.chestRoll));}
assert.ok(range[0]<-.008&&range[1]>.008&&roll>0,'restrained idle support weight shifts and shoulder counterbalance');
console.log('DIRECTIONAL LOCOMOTION PASS',{locks,turnLocks,swings,dual,slowDual,maxDualRun,trailSamples,rearSamples,maxPitch,maxLift,minSpread,readyShift:range});
