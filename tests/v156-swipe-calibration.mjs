import assert from 'node:assert/strict';
import {swipePower,swipeLength,swipeDeadZone} from '../assets/swipe-shot.mjs';
import {calibrateSwipeVelocity,loadSwipeVelocitySensitivity,saveSwipeVelocitySensitivity,loadSwipeVelocityPowerSensitivity,saveSwipeVelocityPowerSensitivity} from '../assets/swipe-sensitivity.mjs';
import {resolveSwipeStroke} from '../assets/swipe-intent.mjs';
const storage={m:new Map(),getItem(k){return this.m.get(k)},setItem(k,v){this.m.set(k,v)}};
assert.equal(loadSwipeVelocitySensitivity(storage),100);assert.equal(loadSwipeVelocityPowerSensitivity(storage),100);
saveSwipeVelocitySensitivity(20,storage);saveSwipeVelocityPowerSensitivity(350,storage);
assert.equal(loadSwipeVelocitySensitivity(storage),20);assert.equal(loadSwipeVelocityPowerSensitivity(storage),350);
saveSwipeVelocitySensitivity(-5,storage);saveSwipeVelocityPowerSensitivity(2000,storage);
assert.equal(loadSwipeVelocitySensitivity(storage),0);assert.equal(loadSwipeVelocityPowerSensitivity(storage),1000);
let checks=0;
for(const [width,height] of [[390,844],[844,390],[320,640],[1200,800]]){
 const edge=Math.min(width,height),dead=swipeDeadZone(width,height),full=Math.max(160,edge*.55),d=l=>dead+l*(full-dead);
 const p=(l,v,opts={})=>swipePower(d(l),{width,height,velocity:v,...opts});
 const old=(t,v)=>.18+.82*(.38*t+(.47+.15*t)*Math.min(1,Math.max(0,(v-.12)/3)))*Math.min(1,t*9)*(.4+.6*t);
 for(const t of [.125,.25,.50,.75])for(const v of [.4,1.5,3,8]){
  assert.ok(p(t,v)<old(t,v));assert.ok(p(t,v,{velocitySensitivity:0})<=p(t,v,{velocitySensitivity:50}));
  assert.ok(p(t,v,{velocitySensitivity:50})<=p(t,v,{velocitySensitivity:100}));
  assert.ok(p(t,v,{velocityPowerSensitivity:0})<=p(t,v,{velocityPowerSensitivity:100}));
  assert.ok(p(t,v,{velocityPowerSensitivity:100})<=p(t,v,{velocityPowerSensitivity:1000}));
  assert.equal(p(t,v,{velocityPowerSensitivity:0}),p(t,0,{velocityPowerSensitivity:0}));
  assert.equal(p(t,v,{powerSensitivity:0}),.18);
  assert.equal(p(t,v,{sensitivity:1000}),p(t,v));
  assert.ok(Math.abs(swipeLength(d(t),width,height)-t)<1e-9);
  checks++;
 }
 assert.equal(p(1,8),1);assert.ok(p(.5,8)<.50);
 assert.ok(p(.5,4,{velocityPowerSensitivity:30})<p(.5,4));
 assert.ok(p(.5,4,{velocitySensitivity:20})<p(.5,4));
 assert.equal(p(.5,4,{serving:true,fixedServe:true,velocityPowerSensitivity:0,powerSensitivity:0}),.58);
 assert.ok(p(.5,4,{serving:true,velocityPowerSensitivity:0})<p(.5,4,{serving:true}));
}
const context={height:2.35,depth:3.4,lateral:.4,length:.6};
assert.equal(resolveSwipeStroke('smash',{...context,velocity:calibrateSwipeVelocity(2,20)}).shot,'drop');
assert.equal(resolveSwipeStroke('smash',{...context,velocity:calibrateSwipeVelocity(2,100)}).shot,'smash');
assert.equal(calibrateSwipeVelocity(2,1000),8);
console.log('V156 independent calibration, reduced velocity bonus, technique selection, service and persistence PASS',checks);
