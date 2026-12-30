import assert from 'node:assert/strict';
import {isOverheadWhipStroke,overheadWhipClock,sampleOverheadWhipStroke,sampleBadmintonStroke,strokePreparationWindow} from '../assets/badminton-kinetics.js';
import {appendRibbonSample,ribbonEnvelope,RIBBON_MAX_SAMPLES,RIBBON_LIFETIME} from '../assets/racket-whip-ribbon.mjs';
const types=['clear','drop','smash','jumpSmash','backhandSmash','backhandDrop','rearBackhand','rearBackhandSmash','rearBackhandDrop'];
const distance=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const angle=(a,b)=>{const v=a.tip.map((x,i)=>x-a.hand[i]),w=b.tip.map((x,i)=>x-b.hand[i]);return Math.acos(Math.max(-1,Math.min(1,v.reduce((n,x,i)=>n+x*w[i],0)/Math.hypot(...v)/Math.hypot(...w))));};
for(const type of types){
 assert.ok(isOverheadWhipStroke(type));
 const load=overheadWhipClock(type,'prep',0),hit=overheadWhipClock(type,'prep',1),release=overheadWhipClock(type,'post',0),rest=overheadWhipClock(type,'post',1);
 assert.equal(load.progress,0);assert.equal(hit.progress,.52);assert.equal(release.progress,.52);assert.equal(rest.progress,1);
 const peaks=Object.values(hit.peaks);
 for(let k=1;k<peaks.length;k++)assert.ok(peaks[k]-peaks[k-1]>=.039&&peaks[k]-peaks[k-1]<=.041,type+' actual 40 ms proximal/distal schedule');
 assert.equal(peaks.at(-1),strokePreparationWindow(type));
 assert.equal(overheadWhipClock(type,'prep',.35/.52).phase,'whip');
 assert.equal(overheadWhipClock(type,'post',(.56-.52)/.48).phase,'follow-through');
 const step=overheadWhipClock(type,'prep',.84).joints;
 assert.ok(step.trunk>=step.shoulder&&step.shoulder>=step.elbow&&step.elbow>=step.wrist,type+' wrist lags forearm');
 assert.deepEqual(sampleOverheadWhipStroke({type,phase:'prep',t:1}),sampleBadmintonStroke({type,phase:'prep',t:1}));
 assert.deepEqual(sampleOverheadWhipStroke({type,phase:'post',t:1}),sampleBadmintonStroke({type,phase:'post',t:1}));
 const impact=sampleBadmintonStroke({type,phase:'prep',t:1});impact.hand[0]+=.06;impact.tip[0]+=.06;
 assert.deepEqual(sampleOverheadWhipStroke({type,phase:'post',t:0,impact}),impact,'exact actual contact poses retained');
 for(const phase of ['prep','post']){
  let prev=sampleOverheadWhipStroke({type,phase,t:0}),peakAngle=0,late=0,mid=0;
  for(let i=1;i<=120;i++){const pose=sampleOverheadWhipStroke({type,phase,t:i/120}),a=angle(prev,pose);
   assert.ok(distance(pose.hand,pose.tip)>.48&&distance(pose.hand,pose.tip)<.78,'racket guide length stays anatomical');
   assert.ok(Number.isFinite(a)&&a<.26,'smooth bounded spherical swing step '+type+' '+phase+' '+a);
   if(i>96)late+=a;if(i>=50&&i<=73)mid+=a;
   peakAngle=Math.max(peakAngle,a);prev=pose;
  }
  if(phase==='post')assert.ok(late<mid,'finish decelerates instead of rushing at recovery');
 }
 assert.equal(overheadWhipClock(type,'dry',.52).progress,.52);
}
for(const type of ['drive','net','behindBack','tweener','reverseSlice','fakeSmashDrop'])assert.ok(!isOverheadWhipStroke(type),'ordinary compact/trick timing unchanged');
assert.equal(ribbonEnvelope(.35),0);assert.equal(ribbonEnvelope(.60),0);assert.ok(ribbonEnvelope(.52)>.20&&ribbonEnvelope(.52)<.4);
let state=null;
for(let i=0;i<20;i++)state=appendRibbonSample(state,{progress:.35+i*.012,dt:1/60,tip:[i*.06,1.9,0],edge:[.09,0,0]});
assert.ok(state.samples.length<=RIBBON_MAX_SAMPLES);
assert.ok(state.samples.every(s=>state.clock-s.clock<=RIBBON_LIFETIME+1e-8));
assert.deepEqual(state.samples.at(-1).tip,[19*.06,1.9,0]);
state=appendRibbonSample(state,{progress:.35,dt:1/60,tip:[99,2,2],edge:[.09,0,0]});
assert.equal(state.samples.length,1,'new swing/teleport cannot join old arc');
state=appendRibbonSample(state,{progress:.61,dt:1/60,tip:[99,2,2],edge:[.09,0,0]});
assert.equal(state.samples.length,0,'no residual ribbon after acceleration');
console.log('V81 WHIP PASS: exact contact, phased easing, 40ms joint peaks, late wrist and bounded real-tip ribbon');
