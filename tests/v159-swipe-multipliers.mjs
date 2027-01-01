import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {DEFAULT_MULTIPLIERS,sanitizeMultipliers,loadSwipeMultipliers,saveSwipeMultipliers} from '../assets/swipe-multipliers.mjs';
import {swipeLength,swipePower,swipePowerBreakdown,swipeLateralAim,swipeDeadZone} from '../assets/swipe-shot.mjs';
import {calibrateSwipeVelocity,calibrateSwipeLength} from '../assets/swipe-sensitivity.mjs';
import {planShot} from '../server/match-rules.js';
import {legalLandingPure,netCrossingPosition} from '../server/shuttle-physics.js';
const {sanitizeArenaInput}=createRequire(import.meta.url)('../multiplayer.js');
const storage={m:new Map(),getItem(k){return this.m.get(k)},setItem(k,v){this.m.set(k,v)}};
assert.deepEqual(loadSwipeMultipliers(storage),DEFAULT_MULTIPLIERS);
const edited={length:.9,velocity:.5,lengthPower:.8,velocityPower:.3,power:.7,aim:.6,launch:.85};
const current={...DEFAULT_MULTIPLIERS,length:.9,launch:.85};
assert.deepEqual(saveSwipeMultipliers(edited,storage),current);assert.deepEqual(loadSwipeMultipliers(storage),current);
assert.equal(sanitizeMultipliers({launch:999}).launch,1.5);assert.equal(sanitizeMultipliers({length:-5}).length,0);
assert.equal(sanitizeMultipliers({velocity:NaN}).velocity,1);
assert.equal(sanitizeMultipliers({length:5}).length,1);
assert.equal(sanitizeMultipliers({length:3,velocity:3,lengthPower:3,velocityPower:3,power:3,aim:3,launch:3}).velocity,3);
assert.equal(calibrateSwipeLength(.5,100,3),.5);
assert.equal(calibrateSwipeLength(.5,100,0),0);
assert.equal(calibrateSwipeLength(.5,100,.01),.005);
storage.m.set('arena.swipe-multipliers.v1',JSON.stringify({length:5,velocity:3,lengthPower:.3,velocityPower:.2,power:.5,aim:2,launch:.83}));
assert.equal(loadSwipeMultipliers(storage).length,1);
assert.deepEqual(loadSwipeMultipliers(storage),{...DEFAULT_MULTIPLIERS,launch:.83});
for(const [width,height] of [[390,844],[844,390],[320,640],[1200,800]]){
 const d=swipeDeadZone(width,height)+.55*(Math.max(160,Math.min(width,height)*.55)-swipeDeadZone(width,height));
 const opt={width,height,velocity:1.7};const base=swipePower(d,opt);
 const power=(key,m)=>swipePower(d,{...opt,multipliers:{[key]:m}});
 assert.ok(Math.abs(swipeLength(d,width,height,100,.5)-.275)<1e-9);
 assert.equal(power('length',.5),base); // rally target length isn't the effort
 assert.equal(power('aim',.3),base);
 assert.equal(power('launch',.2),base);
 for(const key of ['velocity','lengthPower','velocityPower','power']){assert.ok(power(key,.4)<base);assert.ok(power(key,1.5)>base);}
 assert.equal(power('power',0),.18);
 assert.equal(swipePowerBreakdown(d,{...opt,multipliers:{velocityPower:0}}).velocityBonus,0);
 assert.equal(calibrateSwipeVelocity(2,100,.4),.8);
 assert.equal(swipeLateralAim(70,100,12,.5),.5);
 assert.ok(swipePower(d,{...opt,serving:true,multipliers:{length:.5}})<swipePower(d,{...opt,serving:true}));
 assert.equal(swipePower(d,{...opt,serving:true,fixedServe:true,multipliers:edited}),.58);
}
const start={x:0,y:2.35,z:3},options={start,side:1,shot:'clear',stroke:'forehand',serve:false,quality:.9,power:.58,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:0,swipeAim:0,poweredSwipe:true,swipeLength:1.08,random:()=>.5};
const speed=r=>Math.hypot(r.velocity.vx,r.velocity.vy,r.velocity.vz);
const legal=r=>{const f={a:start,b:r.velocity.landing,...r.velocity,duration:r.duration};return legalLandingPure(f,'singles')&&(netCrossingPosition(f)?.p.y??0)>1.55;};
const before=planShot(options),depthTuned=planShot({...options,swipeLength:calibrateSwipeLength(1.08,100,.9)}),impulseTuned=planShot({...options,launchMultiplier:.85});
assert(!legal(before));assert(legal(depthTuned));assert(legal(impulseTuned));assert.ok(Math.abs(speed(impulseTuned)/speed(before)-.85)<1e-9);assert.equal(impulseTuned.intended.z,before.intended.z);assert.ok(Math.abs(impulseTuned.velocity.landing.z)<Math.abs(before.velocity.landing.z));
const nonSwipe={...options,poweredSwipe:false,swipeAim:null};assert.deepEqual(planShot(nonSwipe),planShot({...nonSwipe,launchMultiplier:.5}));
const serve={...options,start:{x:1,y:1.15,z:2.5},serve:true,serveSwipe:{aim:0,elevation:1},power:.6};const a=planShot(serve),b=planShot({...serve,launchMultiplier:.8});assert.ok(Math.abs(speed(b)/speed(a)-.8)<1e-9);
const packet={action:'shot',shot:'clear',power:.58,swipe:{type:'forehand',velocity:2,aim:0,length:1.08,launchMultiplier:1.5}};
assert.equal(sanitizeArenaInput(packet).swipe.launchMultiplier,1);assert.equal(sanitizeArenaInput({...packet,swipe:{...packet.swipe,launchMultiplier:.4}}).swipe.launchMultiplier,.4);
console.log('V159 seven independent multipliers, 108% length and 58% power calibration PASS',{originalDepth:-before.velocity.landing.z,depthAt09:-depthTuned.velocity.landing.z,depthAt085Launch:-impulseTuned.velocity.landing.z,originalKmh:Math.round(speed(before)*3.6),launchAt085Kmh:Math.round(speed(impulseTuned)*3.6)});
