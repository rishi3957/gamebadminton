import assert from 'node:assert/strict';
import {solveTrajectory,samplePosition,netCrossingPosition,tuneTouchDurationPure,legalLandingPure,landingFaultReason,tryTapeGraze,velocityAtPosition,TAPE_GRAZE_CHANCE,TAPE_GRAZE_HEIGHT,TAPE_GRAZE_MARGIN} from '../server/shuttle-physics.js';
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),speed=a=>Math.hypot(a.x,a.y,a.z),near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<=e,`${a} != ${b}`);
function random(seed){let state=seed>>>0||0x9e3779b9;return ()=>{state^=state<<13;state^=state>>>17;state^=state<<5;return (state>>>0)/4294967296;};}
function fixture(shot,side=1,wanted=1.55,x=0){
 const a={x,y:shot==='drop'?2.45:1.9,z:side*(shot==='drop'?3.6:2.4)},b={x:x+.2,y:.035,z:-side*(shot==='drop'?2.1:4.3)};
 // Bisection over the same actual drag solver for deterministic crossing
 // fixtures; ordinary production shot planning is not altered.
 let lo=.42,hi=1.8;for(let i=0;i<22;i++){const mid=(lo+hi)/2,v=solveTrajectory(a,b,mid),c=netCrossingPosition({a,b:v.landing,...v,duration:mid});if(c.p.y<wanted)lo=mid;else hi=mid;}
 const duration=(lo+hi)/2,velocity=solveTrajectory(a,b,duration),flight={a,b:velocity.landing,...velocity,duration,shot,serve:false,crossedNet:false};
 const cross=netCrossingPosition(flight);flight.t=cross.t*duration;near(cross.p.y,wanted,.001);return {flight,cross};
}
const fixtures=[fixture('drop',1),fixture('drop',-1),fixture('drive',1),fixture('drive',-1),fixture('drive',1,1.55,2.70)];
for(const {flight,cross} of fixtures){
 const ordinary=JSON.stringify(flight),values=[.01,.8,.5,.5,.5,.5];let i=0;const grazed=tryTapeGraze(flight,()=>values[i++]??.5,cross);assert.ok(grazed);
 assert.equal(JSON.stringify(flight),ordinary,'pure helper never mutates input');
 const changed={...flight,...grazed},g=changed.tapeGraze,c2=netCrossingPosition(changed);near(c2.t*changed.duration,g.contactTime);near(c2.p.z,0);near(c2.p.y,cross.p.y);
 for(let j=0;j<=20;j++){const seconds=g.contactTime*j/20;const original=samplePosition(flight,seconds/flight.duration),actual=samplePosition(changed,seconds/changed.duration);assert.ok(distance(original,actual)<.0002,'original pre-tape path is exactly retained');}
 assert.ok(distance(samplePosition(changed,c2.t),g.contact)<.000001,'continuous tape contact');
 const landing=samplePosition(changed,1);assert.ok(distance(landing,changed.b)<1e-8);near(landing.y,.035);
 assert.ok(speed(g.outgoing)<=speed(g.incoming)*.55+1e-8,'impact loses kinetic energy');assert.ok(g.outgoing.z*g.incoming.z>0,'forward dribble');
 assert.equal(legalLandingPure(changed,'singles'),Math.abs(landing.x)<=2.612&&Math.abs(landing.z)<=6.722&&flight.a.z*landing.z<0);
 const tangent=velocityAtPosition(changed,c2.t);assert.ok(tangent.z*g.outgoing.z>0,'post-impact cork tangent faces physical velocity');
 // A same-side rebound is not silently made successful.
 let calls=0;const bounced=tryTapeGraze(flight,()=>calls++===0?.01:calls===2?.01:.5,cross),bf={...flight,...bounced};
 assert.ok(bf.tapeGraze.rebound&&bf.b.z*flight.a.z>0);assert.equal(legalLandingPure(bf,'singles'),false);assert.equal(landingFaultReason(bf),'NET FAULT');
 assert.ok(netCrossingPosition(bf),'a same-side rebound still has the real tape collision');
 const miss=tryTapeGraze(flight,()=>.06,cross);assert.equal(miss,null);assert.equal(tryTapeGraze({...flight,crossedNet:true},()=>0,cross),null);assert.equal(tryTapeGraze({...flight,t:flight.t-.02},()=>0,cross),null);
 assert.equal(tryTapeGraze({...flight,serve:true},()=>{throw Error('serve must not consume RNG')},cross),null);
 for(const shot of ['clear','smash','net'])assert.equal(tryTapeGraze({...flight,shot},()=>{throw Error('unrelated shot must not consume RNG')},cross),null);
}
for(const height of [1.48,1.62]){const {flight,cross}=fixture('drop',1,height);assert.equal(tryTapeGraze(flight,()=>{throw Error('outside tape margin')},cross),null);assert.equal(cross.p.y<=1.55,height<1.55);}
const edge=fixture('drive',1,1.55,3.22);assert.equal(tryTapeGraze(edge.flight,()=>{throw Error('outside net width')},edge.cross),null);
// Identical seed gives identical selected impulses, and sufficiently long
// seeded trials approach 6%. Include real legal, rebound and sideline OUT.
const trials=12000;
function census(seed){const rng=random(seed);let selected=0,rebound=0,legal=0,out=0,dmin=Infinity,dmax=0;const signatures=[];for(let i=0;i<trials;i++){const {flight,cross}=fixtures[i%fixtures.length],result=tryTapeGraze(flight,rng,cross);if(!result)continue;selected++;const f={...flight,...result};if(result.tapeGraze.rebound)rebound++;if(legalLandingPure(f,'singles'))legal++;else if(landingFaultReason(f)==='OUT')out++;const d=Math.abs(result.b.z);dmin=Math.min(dmin,d);dmax=Math.max(dmax,d);if(signatures.length<20)signatures.push([i,result.b,result.tapeGraze.outgoing]);}return {selected,rebound,legal,out,dmin,dmax,signatures};}
const c=census(0x12345678);assert.deepEqual(c,census(0x12345678));assert.ok(Math.abs(c.selected/trials-TAPE_GRAZE_CHANCE)<.009);assert.ok(c.rebound>0&&c.legal>0&&c.out>0);assert.ok(c.dmax>c.dmin+.3);
console.log('TAPE GRAZE PASS',JSON.stringify({...c,signatures:undefined,rate:c.selected/trials,fixtures:fixtures.length}));
