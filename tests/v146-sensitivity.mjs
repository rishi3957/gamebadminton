import assert from 'node:assert/strict';
import {calibrateSwipeLength,loadSwipeSensitivity,saveSwipeSensitivity,SWIPE_SENSITIVITY_STORE} from '../assets/swipe-sensitivity.mjs';
import {swipeLength,swipePower,swipeDeadZone,serveSwipeDeadZone} from '../assets/swipe-shot.mjs';
import {rallyTargetDepth} from '../server/rally-context.mjs';
const storage={map:new Map([['arena.swipe-sensitivity.v1','60']]),getItem(k){return this.map.get(k)},setItem(k,v){this.map.set(k,v)}};
assert.equal(loadSwipeSensitivity(storage),100,'rollback-era settings must not unexpectedly change V145 default');
assert.equal(saveSwipeSensitivity(1000,storage),1000);assert.equal(loadSwipeSensitivity(storage),1000);assert.equal(storage.map.get(SWIPE_SENSITIVITY_STORE),'1000');
assert.equal(saveSwipeSensitivity(0,storage),0);assert.equal(loadSwipeSensitivity(storage),0);assert.equal(saveSwipeSensitivity(-5,storage),0);assert.equal(calibrateSwipeLength(.5,0),.125);assert.equal(calibrateSwipeLength(1,0),1);
assert.equal(calibrateSwipeLength(.5,100),.5);assert.equal(calibrateSwipeLength(.5,20),.2);assert.equal(calibrateSwipeLength(.1,1000),1);assert.equal(calibrateSwipeLength(.5,1000),1.25);
for(const [w,h] of [[390,844],[844,390]])for(const raw of [.055,.2,.5,.8,1]){
 const d=swipeDeadZone(w,h)+raw*(Math.max(160,Math.min(w,h)*.55)-swipeDeadZone(w,h));
 for(const s of [0,20,100,200,500,1000]){const l=swipeLength(d,w,h,s);assert.ok(Math.abs(l-calibrateSwipeLength(raw,s))<1e-8);assert.ok(rallyTargetDepth(l)<=8.375+1e-8);}
 assert.equal(swipePower(d,{width:w,height:h,velocity:1,sensitivity:20}),swipePower(d,{width:w,height:h,velocity:1,sensitivity:1000}));
 const serveD=serveSwipeDeadZone(w,h)+raw*(Math.max(160,Math.min(w,h)*.55)-serveSwipeDeadZone(w,h));
 const powers=[0,20,100,200,500,1000].map(sensitivity=>swipePower(serveD,{width:w,height:h,velocity:1,serving:true,sensitivity}));
 for(let i=1;i<powers.length;i++)assert.ok(powers[i]>=powers[i-1]);if(raw<1)assert.ok(powers[0]<powers.at(-1));
}
console.log('V146 sensitivity: preserved default, real gain, rally depth, unchanged rally power, calibrated serve PASS');
