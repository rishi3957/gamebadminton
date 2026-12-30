import assert from 'node:assert/strict';
import {badmintonStrokeNames,visualStrokeVariants,kineticWhipClock,sampleKineticWhipStroke,sampleBadmintonStroke,isKineticWhipStroke,strokePreparationWindow,strokeTorsoYaw} from '../assets/badminton-kinetics.js';
import {ribbonStyle,ribbonEnvelope} from '../assets/racket-whip-ribbon.mjs';
const types=[...badmintonStrokeNames,...visualStrokeVariants],distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
for(const type of types){
 assert(isKineticWhipStroke(type),type);
 const clock=kineticWhipClock(type,'prep',1),peaks=Object.values(clock.peaks);
 assert.equal(peaks.length,5);for(let i=1;i<5;i++)assert.ok(Math.abs(peaks[i]-peaks[i-1]-.04)<1e-8,type+' stagger');
 assert.equal(peaks[4],strokePreparationWindow(type));assert.equal(clock.progress,.52);
 assert.equal(kineticWhipClock(type,'post',0).progress,.52);
 const hit=sampleBadmintonStroke({type,phase:'prep',t:1});
 assert.deepEqual(sampleKineticWhipStroke({type,phase:'prep',t:1}),hit);
 assert.deepEqual(sampleKineticWhipStroke({type,phase:'post',t:0,impact:hit}),hit);
 assert.deepEqual(sampleKineticWhipStroke({type,phase:'post',t:1}),sampleBadmintonStroke({type,phase:'post',t:1}));
 let prev;
 for(let i=0;i<=240;i++){
  const p=sampleKineticWhipStroke({type,phase:'dry',t:i/240});
  assert.ok(Object.values(p).flat().every(Number.isFinite),type+' finite');
  const len=distance(p.hand,p.tip);assert.ok(len>.48&&len<.78,type+' racket length '+len);
  if(prev)assert.ok(distance(p.tip,prev.tip)<.23,type+' no jump in racket motion');prev=p;
  if(/^backhand|^rearBackhand/.test(type)){const y=strokeTorsoYaw(type,p);assert.ok(Object.values(y).every(x=>x>=-1e-8),type+' signed local turn');}
 }
 assert.ok(ribbonEnvelope(.52,type)>0);assert.equal(ribbonEnvelope(.34,type),0);assert.equal(ribbonEnvelope(.61,type),0);
}
for(const [drop,smash] of [['drop','smash'],['backhandDrop','backhandSmash'],['rearBackhandDrop','rearBackhandSmash'],['fakeSmashDrop','smash']]){
 for(let i=0;i<=42;i++){
  const t=i/100/.52;
  assert.deepEqual(sampleKineticWhipStroke({type:drop,phase:'prep',t}),sampleKineticWhipStroke({type:smash,phase:'prep',t}),drop+' same windup '+i);
 }
 const v=type=>{const a=sampleKineticWhipStroke({type,phase:'prep',t:.999}),b=sampleKineticWhipStroke({type,phase:'prep',t:1});return distance(a.tip,b.tip);};
 assert.ok(v(drop)<v(smash),drop+' is checked at impact');
}
assert.ok(ribbonStyle('smash').width>ribbonStyle('drop').width);
assert.ok(ribbonEnvelope(.52,'smash')>ribbonEnvelope(.52,'net'));
for(const type of ['forehandLift','backhandLift']){
 const impact=sampleKineticWhipStroke({type,phase:'prep',t:1}),carry=sampleKineticWhipStroke({type,phase:'post',t:.28});
 assert.ok(carry.tip[1]>impact.tip[1]+.20,type+' upward carry');
}
console.log('V82 ALL 26 KINETIC STROKES PASS: phased clock, 5 links, late deception, bounded trajectory, distinct release & ribbon');
