import assert from 'node:assert/strict';
import {planSwipeServe,planShot,swipeServePowerGrade,swipeServeShot,serviceStancePosition,servicePositionLegal} from '../server/match-rules.js';
import {rallyTravelDistance,rallyTargetDepth} from '../server/rally-context.mjs';
import {swipeLength,swipePower,swipeDeadZone,serveSwipeDeadZone} from '../assets/swipe-shot.mjs';
import {swipeDistanceReadout} from '../assets/swipe-distance-meter.mjs';
import {netCrossingPosition,legalLandingPure,landingFaultReason} from '../server/shuttle-physics.js';
import {createRequire} from 'node:module';
const {sanitizeArenaInput}=createRequire(import.meta.url)('../multiplayer.js');
const W=390,H=844,px=(raw,serving=false)=>{const dead=serving?serveSwipeDeadZone(W,H):swipeDeadZone(W,H);return dead+(Math.max(160,W*.55)-dead)*raw;};
for(const serving of [false,true]){
 let prev=-Infinity;
 for(let raw=.01;raw<=1.25;raw+=.01){const actual=swipeLength(px(raw,serving),W,H,serving);assert.ok(actual>=prev-1e-9);prev=actual;}
 assert.ok(Math.abs(swipeLength(px(.1,serving),W,H,serving)-.0604)<1e-8);
 assert.ok(Math.abs(swipeLength(px(.5,serving),W,H,serving)-.35)<1e-8);
 assert.ok(Math.abs(swipeLength(px(1,serving),W,H,serving)-1)<1e-8);
}
const run=({side=1,score=0,mode='singles',depth,length,aim=0,power=.6,elevation=0})=>{
 const actor={side,x:side*(score%2?-1:1),z:side*(depth+.37)};
 assert.ok(servicePositionLegal(actor,score,mode));
 const start={x:actor.x+.12,y:1.15,z:side*depth};
 const serveSwipe={aim,elevation,length},r=planShot({start,side,mode,power,serve:true,serveSwipe,shot:swipeServeShot(power,elevation,mode,{length,originDepth:depth}),energy:100});
 assert.deepEqual(r,{...planSwipeServe(start,side,mode,power,serveSwipe),nextEnergy:100});
 const f={a:start,b:r.velocity.landing,...r.velocity,duration:r.duration,serve:true,serviceLegal:true};
 return {depth:-f.b.z*side,x:f.b.x,travel:depth-f.b.z*side,net:netCrossingPosition(f)?.p.y,legal:legalLandingPure(f,mode),fault:landingFaultReason(f),speed:Math.hypot(f.vx,f.vy,f.vz)};
};
let n=0;
for(const side of [1,-1])for(const score of [0,1])for(const mode of ['singles','doubles']){
 const back=mode==='doubles'?5.94:6.7;
 // Same measured swipe: valid front serve, own-side fault from the rear.
 const a=run({side,score,mode,depth:2.15,length:.34}),b=run({side,score,mode,depth:5.05,length:.34});
 assert.ok(a.depth>1.98&&a.legal&&a.net>1.55&&b.depth<0&&!b.legal&&b.fault==='NET FAULT',JSON.stringify({a,b}));
 assert.ok(Math.abs(a.travel-b.travel)<.025,JSON.stringify({a,b}));
 const short=run({side,score,mode,depth:2.15,length:.23}),tiny=run({side,score,mode,depth:2.15,length:.10});
 assert.ok(short.depth>0&&!short.legal&&short.fault==='SERVICE FAULT'&&tiny.depth<0&&!tiny.legal);
 assert.ok(run({side,score,mode,depth:5.05,length:.65}).legal);
 for(const depth of [2.15,3.13,5.05])for(const power of [.25,.55,.90])for(const elevation of [-.8,0,.8]){
  let last=-Infinity;
  for(const target of [.20,1.75,2.05,2.4,2.75,3.2,3.65,4.1,4.6,5.1,back-.16,back+.35]){
   const length=(target+depth)/13.4,r=run({side,score,mode,depth,length,aim:.5,power,elevation});
   assert.ok(Math.abs(r.depth-target)<.05&&r.depth>last+.1,JSON.stringify({mode,side,score,depth,power,elevation,target,r,last}));
   if(target>=1.98&&target<=back)assert.ok(r.legal&&r.net>1.55,JSON.stringify({target,r,depth,power,elevation}));
   else assert.equal(r.legal,false);
   last=r.depth;n++;
  }
 }
 const slow=run({side,score,mode,depth:3.13,length:.5,power:.35}),fast=run({side,score,mode,depth:3.13,length:.5,power:.9});
 assert.ok(Math.abs(slow.depth-fast.depth)<.02&&fast.speed>slow.speed,JSON.stringify({slow,fast}));
 const left=run({side,score,mode,depth:3.13,length:.5,aim:-1}),right=run({side,score,mode,depth:3.13,length:.5,aim:1});
 assert.ok(right.x>left.x+1.8&&left.legal&&right.legal);
}
assert.equal(swipeServePowerGrade('doubles',.55,0,{length:.34,originDepth:5.05}).key,'low');
assert.equal(swipeServePowerGrade('doubles',.55,0,{length:.34,originDepth:2.15}).key,'optimal');
assert.equal(swipeDistanceReadout(.34,1.5,3.1,5.94).band,'short');
assert.equal(swipeDistanceReadout(.75,6.1,3.1,5.94).band,'over');
for(const mode of ['singles','doubles'])for(const depth of [2.15,3.13,mode==='singles'?6.13:5.05])for(const length of [1,1.1,1.25]){const r=run({mode,depth,length,power:1,aim:-1});assert.ok(!r.legal&&r.speed<=75.001,JSON.stringify({mode,depth,length,r}));}
assert.equal(sanitizeArenaInput({action:'shot',shot:'clear',power:.6,swipe:{type:'forehand',velocity:2,length:.34,aim:0,serve:true,elevation:0}}).swipe.length,.34);
console.log('V139',n,'actual serve trajectories: measured position, continuous target, low/short/long faults, diagonal odd/even, pace and 60% fine sensitivity PASS');
