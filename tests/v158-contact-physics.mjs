import assert from 'node:assert/strict';
import {timingQuality,contactTimingGrade} from '../server/match-rules.js';
import {solveTrajectory,launchTrajectory,netCrossingPosition,samplePosition,velocityAtPosition} from '../server/shuttle-physics.js';

// Planned-time precision applies equally to a long clear, quick drive,
// early forecourt return, and a late overhead: no fixed flight-fraction bias.
for(const duration of [.45,.9,1.68])for(const planT of [.43,.55,.68,.91]){
 const c={planT,duration,contactT:planT,markerDistance:.1,speed:0};
 assert.equal(timingQuality(planT,.4,c),1);
 for(const delta of [-.20,.17]){
  const q=timingQuality(planT+delta/duration,.4,c);
  assert(q<.93&&q>.7);
  assert.equal(contactTimingGrade({releaseDelta:delta,contactDelta:0,markerDistance:.1}),delta<0?'EARLY':'LATE');
 }
 assert(timingQuality(planT,.8,{...c,markerDistance:.52,speed:4.7})<timingQuality(planT,.8,{...c,markerDistance:.52,speed:0}));
 assert(timingQuality(planT,.9,{...c,markerDistance:.55,contactT:planT+.15/duration})<timingQuality(planT,.4,c));
}
assert.equal(timingQuality(.68,.3),1,'legacy two-argument contract unchanged');

// Compare optimized path-segment crossing to the original fixed 18-step
// normalized sampler for ordinary forward trajectories; precision is
// deliberately retained for deterministic replay/AI and tape thresholds.
function legacyCross(f){
 if(f.a.z*f.b.z>=0)return null;let lo=0,hi=1;
 for(let i=0;i<18;i++){const mid=(lo+hi)*.5;if(samplePosition(f,mid).z*f.a.z>0)lo=mid;else hi=mid;}
 const t=(lo+hi)*.5;return {t,p:samplePosition(f,t)};
}
let crossings=0,solves=0;
for(const side of [-1,1])for(const height of [.6,1.25,2.42,2.8])for(const z of [.85,2.8,5.8])for(const depth of [.4,3.9,6.55])for(const duration of [.62,.95,1.68]){
 const a={x:1.8,y:height,z:z*side},intended={x:-1.8,y:.035,z:-side*depth},p=solveTrajectory(a,intended,duration),f={a,b:p.landing,...p,duration};
 const c=netCrossingPosition(f),old=legacyCross(f);assert.deepEqual(c,old,'old normalized crossing precision preserved');assert(c&&Math.abs(c.p.z)<.0002);
 assert(Number.isFinite(p.vx)&&Number.isFinite(p.vy)&&Number.isFinite(p.vz));
 assert(Math.abs(samplePosition(f,1).z-p.landing.z)<.00001);
 for(const angle of [-35,-12,0,15,25]){
  const q=launchTrajectory(a,0,-side,35,angle);assert(q);
  const g={a,b:q.landing,...q},cross=netCrossingPosition(g);assert.deepEqual(cross,legacyCross(g));
  if(cross){assert(Math.abs(cross.p.z)<.0002);crossings++;}
  const trace=[0,.1,.5,.9,1].map(t=>samplePosition(g,t));
  assert(trace.every(pos=>Object.values(pos).every(Number.isFinite)));
  const early=velocityAtPosition(g,.05),late=velocityAtPosition(g,.9);
  assert(Math.hypot(early.x,early.y,early.z)>Math.hypot(late.x,late.y,late.z),'drag loses speed on physical forward launches');
 }solves++;
}
console.log('V158 plan-relative quality, legacy crossing compatibility, real drag and mirrored complete paths PASS',{solves,crossings});
