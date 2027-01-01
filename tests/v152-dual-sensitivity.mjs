import assert from 'node:assert/strict';
import {loadSwipeSensitivity,saveSwipeSensitivity,loadSwipePowerSensitivity,saveSwipePowerSensitivity,calibrateSwipeLength,calibrateSwipePowerEffort} from '../assets/swipe-sensitivity.mjs';
import {swipeLength,swipePower,swipeDeadZone} from '../assets/swipe-shot.mjs';
const s={map:new Map(),getItem(k){return this.map.get(k)},setItem(k,v){this.map.set(k,v)}};
assert.equal(loadSwipeSensitivity(s),100);assert.equal(loadSwipePowerSensitivity(s),100);
saveSwipeSensitivity(0,s);saveSwipePowerSensitivity(350,s);
assert.equal(loadSwipeSensitivity(s),0);assert.equal(loadSwipePowerSensitivity(s),350);
saveSwipePowerSensitivity(0,s);assert.equal(loadSwipePowerSensitivity(s),0);assert.equal(loadSwipeSensitivity(s),0);
saveSwipeSensitivity(1000,s);assert.equal(loadSwipePowerSensitivity(s),0);
let count=0;
for(const length of [0,20,100,200,1000])for(const power of [0,20,100,200,1000])for(const distance of [30,70,120,200]){
 const opts={width:390,height:844,velocity:1.2,sensitivity:length,powerSensitivity:power};
 assert.equal(swipePower(distance,opts),swipePower(distance,{...opts,sensitivity:100}),'rally power independent from length calibration');
 const dead=swipeDeadZone(390,844),raw=Math.max(0,Math.min(1.25,(distance-dead)/(390*.55-dead)));assert.ok(Math.abs(swipeLength(distance,390,844,length)-calibrateSwipeLength(raw,length))<1e-10);
 assert.equal(swipePower(distance,{...opts,powerSensitivity:100}),swipePower(distance,{...opts,powerSensitivity:undefined}));
 const low=swipePower(distance,{...opts,powerSensitivity:0}),normal=swipePower(distance,{...opts,powerSensitivity:100}),high=swipePower(distance,{...opts,powerSensitivity:1000});
 assert.ok(low<=normal&&normal<=high);assert.ok(high<=1);
 assert.ok(swipePower(distance,{...opts,stamina:0})<=.56);
 assert.equal(swipePower(distance,{...opts,serving:true,fixedServe:true}),.58);
 assert.ok(swipePower(distance,{...opts,serving:true,powerSensitivity:0})<=swipePower(distance,{...opts,serving:true,powerSensitivity:1000}));
 count++;
}
assert.equal(calibrateSwipeLength(.5,0),.125);assert.equal(calibrateSwipePowerEffort(.5,0),0);
assert.equal(calibrateSwipePowerEffort(1,0),0);assert.equal(calibrateSwipePowerEffort(1,50),.5);assert.equal(calibrateSwipePowerEffort(.5,100),.5);assert.equal(calibrateSwipePowerEffort(.5,1000),1);
console.log('V152 independent length/power sensitivity PASS',count);
