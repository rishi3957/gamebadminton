import assert from 'node:assert/strict';
import {swipeVelocity,swipeTempo,resolveSwipeStroke} from '../assets/swipe-intent.mjs';
import {swipePower,swipeLateralAim} from '../assets/swipe-shot.mjs';
import {planShot} from '../server/match-rules.js';
import {createRequire} from 'node:module';
const {sanitizeArenaInput}=createRequire(import.meta.url)('../multiplayer.js');
const c={width:844,height:390};
for(const [w,h] of [[390,844],[844,390],[780,1688]]){
 const d=Math.min(w,h)*.20,slow=swipeVelocity(d,440,w,h),fast=swipeVelocity(d,65,w,h);
 assert.equal(swipeTempo(slow),'soft');assert.equal(swipeTempo(fast),'fast');
 assert.ok(swipePower(d,{width:w,height:h,velocity:fast})>swipePower(d,{width:w,height:h,velocity:slow})+.08);
}
for(const velocity of [.25,.5,.85,1.35,2.5,8]){
 let prior=0;for(let d=0;d<=300;d++){const power=swipePower(d,{...c,velocity});assert.ok(power>=prior-1e-10&&power<=1);prior=power;}
 assert.equal(swipePower(200,{...c,velocity,serving:true,fixedServe:true}),.58);
}
const high={height:2.35,depth:3.4,lateral:.4},low={height:1.1,depth:1.5,lateral:.4},mid={height:1.7,depth:3,lateral:.4};
for(const [direction,soft,fast] of [['forehand','drop','clear'],['smash','drop','smash'],['drive','drop','drive'],['backhand','drop','clear'],['net','drop','clear'],['drop','drop','clear']]){
 assert.equal(resolveSwipeStroke(direction,{...high,velocity:.35}).shot,soft);
 assert.equal(resolveSwipeStroke(direction,{...high,velocity:2.5}).shot,fast);
}
assert.equal(resolveSwipeStroke('smash',{...high,lateral:-.21,velocity:2.2}).technique,'backhandSmash');
assert.equal(resolveSwipeStroke('drive',{...high,lateral:-.21,downward:true,velocity:2.2}).technique,'backhandSmash');
assert.equal(resolveSwipeStroke('smash',{...high,lateral:-.21,velocity:.35}).technique,'backhandDrop');
assert.equal(resolveSwipeStroke('smash',{...high,jump:true,velocity:2.2}).technique,'jumpSmash');
assert.equal(resolveSwipeStroke('net',{...low,velocity:.35}).shot,'net');
assert.equal(resolveSwipeStroke('net',{...low,velocity:2.2}).shot,'clear');
assert.equal(resolveSwipeStroke('smash',{...low,velocity:2.2}).shot,'clear');
assert.equal(resolveSwipeStroke('drive',{...mid,velocity:2.2}).shot,'drive');
assert.equal(resolveSwipeStroke('drop',{...low,velocity:.35}).shot,'drop');
const base={start:{x:.4,y:2.35,z:3.4},side:1,serve:false,quality:1,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:0,swipeAim:0,poweredSwipe:true,random:()=>.5};
const launch=velocity=>{const r=resolveSwipeStroke('smash',{...high,velocity});return planShot({...base,shot:r.shot,stroke:r.technique,power:swipePower(80,{...c,velocity})})};
const slow=launch(.35),fast=launch(2.5);
assert.ok(Math.hypot(fast.velocity.vx,fast.velocity.vy,fast.velocity.vz)>Math.hypot(slow.velocity.vx,slow.velocity.vy,slow.velocity.vz));
assert.ok(Math.abs(fast.velocity.landing.z)>Math.abs(slow.velocity.landing.z));
const packet={action:'shot',shot:'smash',power:.7,swipe:{type:'smash',velocity:20,aim:-5,downward:true,backhand:false,extra:'ignored'}};
assert.deepEqual(sanitizeArenaInput(packet).swipe,{type:'smash',velocity:8,aim:-1,downward:true,backhand:false});
assert.equal(sanitizeArenaInput({...packet,swipe:{type:'invalid',velocity:1,aim:0}}).swipe,undefined);
assert.equal(sanitizeArenaInput({...packet,swipe:{type:'smash',velocity:NaN,aim:0}}).swipe,undefined);
assert.equal(swipeLateralAim(50,-50),1);
console.log('V119 swipe tempo, real launch power/depth, context/height/hand and safe casual input PASS');
