import assert from 'node:assert/strict';
import {rallyTargetDepth,rallyTravelDistance,rallyTargetZone,contextualRallyStroke,rallyContactContext} from '../server/rally-context.mjs';
import {resolveSwipeStroke} from '../assets/swipe-intent.mjs';
import {swipePower,swipeLength} from '../assets/swipe-shot.mjs';
import {planShot} from '../server/match-rules.js';
import {netCrossingPosition,legalLandingPure,landingFaultReason} from '../server/shuttle-physics.js';
const W=390,H=844,px=l=>10.92+l*(214.5-10.92);
assert.equal(rallyTravelDistance(1),13.4);
assert.equal(rallyTargetDepth(1,6.7),6.7);
const flight=({length,z=3.5,y=2.3,type='smash',velocity=1.25,side=1,hand=.4})=>{
 const start={x:hand*side,y,z:z*side},ctx=rallyContactContext({actor:{x:0,z:(z+.25)*side,side},ball:start,incoming:{vx:0,vy:-2,vz:4},incomingShot:'clear'});
 const intent={type,length,velocity},r=contextualRallyStroke(resolveSwipeStroke(type,{height:y,depth:z,lateral:hand,velocity,length}),intent,ctx);
 const power=swipePower(px(length),{width:W,height:H,velocity});
 const p=planShot({start,side,shot:r.shot,stroke:r.technique,quality:1,power,controlled:true,aim:0,energy:100,difficulty:1,mode:'singles',from:side===1?0:1,swipeAim:0,poweredSwipe:true,swipeLength:length,rallyProfile:r.profile,localFatigue:true,random:()=>.5});
 const f={a:start,b:p.velocity.landing,...p.velocity,duration:p.duration};
 return {depth:-f.b.z*side,desired:rallyTargetDepth(length,z),travel:z-f.b.z*side,net:netCrossingPosition(f)?.p.y,legal:legalLandingPure(f,'singles'),fault:landingFaultReason(f),shot:r.variant,power,speed:Math.hypot(f.vx,f.vy,f.vz)};
};
// Same gesture from the net, midcourt and rear: measured physical distance
// (not the opponent's fixed zone) determines the landing and net fault.
for(const side of [1,-1])for(const hand of [.4,-.4]){
 const front=flight({side,hand,length:.20,z:1.4,y:1.45,type:'forehand',velocity:1.1});
 const rear=flight({side,hand,length:.20,z:5.3,y:2.25,type:'forehand',velocity:1.1});
 const tiny=flight({side,hand,length:.055,z:1.4,y:1.45,type:'forehand',velocity:1.1});
 assert.ok(front.depth>0&&front.legal&&front.net>1.55,JSON.stringify(front));
 assert.ok(rear.depth<0&&!rear.legal&&rear.fault==='NET FAULT',JSON.stringify(rear));
 assert.ok(tiny.depth<0&&!tiny.legal&&tiny.fault==='NET FAULT',JSON.stringify(tiny));
 assert.ok(Math.abs(front.travel-rear.travel)<.05,JSON.stringify({front,rear}));
 console.log('POSITION CALIBRATION',side,hand,front.depth.toFixed(2),rear.depth.toFixed(2),tiny.depth.toFixed(2));
 // Every third contains multiple distinct targets, not a single canned spot.
 for(const z of [1.4,3.4,5.3])for(const type of ['forehand','smash','drive','drop','net','backhand']){
  let before=-Infinity;
  for(const depth of [.55,.95,1.35,1.85,2.45,2.85,3.25,3.85,4.25,4.75,5.15,5.55,6.15,6.55]){
   const length=(z+depth)/13.4;
   const r=flight({side,hand,z,y:z<2?1.65:2.35,type,length,velocity:1.48});
   assert.ok(Math.abs(r.depth-depth)<.07&&r.depth>before+.24,JSON.stringify({z,type,length,depth,r,before}));
   before=r.depth;
  }
 }
}
for(const [l,z,band] of [[.08,1.4,'net'],[.2,1.4,'front'],[.4,1.4,'mid'],[.5,1.4,'rear'],[.7,1.4,'over']])assert.equal(rallyTargetZone(rallyTargetDepth(l,z)),band);
// Beyond the physical reach ceiling, longer overhits remain out rather
// than reversing back into a playable court landing.
for(const side of [1,-1]){
 let prior=6.7;
 for(const length of [1,1.05,1.10,1.15,1.20,1.25]){
  const r=flight({side,length,z:6.3,y:2.2,type:'forehand',velocity:1.4});
  assert.ok(!r.legal&&r.depth>=prior-.025,JSON.stringify({length,r,prior}));
  prior=r.depth;
 }
}
console.log('V137 CONTINUOUS 1008 actual drag landings: distinct depth, net-relative position and both sides/hands PASS');
