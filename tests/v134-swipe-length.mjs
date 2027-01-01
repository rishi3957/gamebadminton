import assert from 'node:assert/strict';
import {swipeLength,swipePower} from '../assets/swipe-shot.mjs';
import {resolveSwipeStroke} from '../assets/swipe-intent.mjs';
import {planShot} from '../server/match-rules.js';
import {netCrossingPosition} from '../server/shuttle-physics.js';
import {createRequire} from 'node:module';
const {sanitizeArenaInput}=createRequire(import.meta.url)('../multiplayer.js');
const W=390,H=844,dead=W*.028,full=W*.55;
const px=l=>dead+l*(full-dead),power=(l,v)=>swipePower(px(l),{width:W,height:H,velocity:v});
assert.ok(Math.abs(swipeLength(px(.45),W,H)-.45)<1e-9);
assert.equal(swipeLength(px(.45),W,H),swipeLength(px(.45),H,W));
assert.ok(power(.12,2.5)>power(.12,.35)&&power(.12,2.5)<power(.9,.35),'short fast swipe remains controlled; speed still increases power at equal length');
const launch=({type='forehand',length=.35,velocity=1,side=1,height=2.35,z=3.4,lateral=.4,aim=0}={})=>{
 const r=resolveSwipeStroke(type,{height,depth:z*side,lateral,velocity,length}),a={x:.4*side,y:height,z:z*side};
 const p=planShot({start:a,side,shot:r.shot,stroke:r.technique,serve:false,quality:1,power:power(length,velocity),aim:side,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:side===1?0:1,swipeAim:aim,poweredSwipe:true,swipeLength:length,random:()=>.5});
 const f={a,b:p.velocity.landing,...p.velocity,duration:p.duration};
 return {shot:r.shot,technique:r.technique,depth:-f.b.z*side,x:f.b.x,speed:Math.hypot(f.vx,f.vy,f.vz),cross:netCrossingPosition(f)?.p.y};
};
for(const side of [1,-1]){
 for(const type of ['forehand','smash','drive','drop','net','backhand']){
  for(const velocity of [.35,1,2.5]){
   const short=launch({side,type,velocity,length:.12}),medium=launch({side,type,velocity,length:.35}),long=launch({side,type,velocity,length:.7});
   assert.ok(short.depth+.3<medium.depth&&medium.depth+.5<long.depth,JSON.stringify({type,velocity,short,medium,long}));
  }
  // Both short and long strokes genuinely respond to velocity at impact.
  for(const length of [.12,.35,.7]){
   const slow=launch({side,type,length,velocity:.35}),fast=launch({side,type,length,velocity:2.5});
   assert.ok(power(length,2.5)>power(length,.35));
   // A slow drop and a faster loft have different launch angles, so
   // raw launch speed need not increase across different shot families.
   // At very short exact targets the minimum feasible impulse may tie.
   if(slow.shot===fast.shot)assert.ok(fast.speed+1e-6>=slow.speed,JSON.stringify({type,length,slow,fast}));
   if(type==='smash'&&length===.7)assert.ok(fast.speed>slow.speed*1.15,JSON.stringify({type,length,slow,fast}));
  }
 }
 assert.equal(launch({side,type:'smash',length:.12,velocity:2.5}).shot,'drop');
 assert.equal(launch({side,type:'smash',length:.7,velocity:2.5}).shot,'smash');
 assert.equal(launch({side,type:'forehand',length:.35,velocity:.35}).shot,'drop');
 assert.equal(launch({side,type:'forehand',length:.7,velocity:.35}).shot,'clear');
 assert.equal(launch({side,type:'drive',length:.35,velocity:2.5}).shot,'drive');
 assert.equal(launch({side,type:'smash',length:.55,velocity:2.5,lateral:-.3}).technique,'backhandSmash');
 assert.equal(launch({side,type:'smash',length:.55,velocity:2.5,height:1.1,z:1.5}).shot,'clear');
 assert.ok(launch({side,type:'forehand',length:.7,velocity:2.5,height:1.1,z:1.5}).speed+1e-6>=launch({side,type:'forehand',length:.7,velocity:.35,height:1.1,z:1.5}).speed);
 const left=launch({side,type:'drive',length:.6,velocity:1.4,aim:-.8}),right=launch({side,type:'drive',length:.6,velocity:1.4,aim:.8});
 assert.ok(left.x<right.x-1);
}
const high={height:2.35,depth:3.4,lateral:.4};
assert.equal(resolveSwipeStroke('smash',{...high,velocity:2.5}).shot,'smash','old clients remain compatible');
assert.equal(sanitizeArenaInput({action:'shot',shot:'clear',power:.7,swipe:{type:'forehand',velocity:2,aim:0,length:7}}).swipe.length,1.25);
assert.equal(sanitizeArenaInput({action:'shot',shot:'clear',power:.7,swipe:{type:'forehand',velocity:2,aim:0,length:NaN}}).swipe.length,undefined);
console.log('V134 THREE-FACTOR SWIPE PASS: actual drag landings, physical speed, shot selection, both sides, low lift and safe network length');
