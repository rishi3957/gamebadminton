import assert from 'node:assert/strict';
import {SWIPE_SENSITIVITY_STORE,DEFAULT_SWIPE_SENSITIVITY,sanitizeSwipeSensitivity,loadSwipeSensitivity,saveSwipeSensitivity,calibrateSwipeLength,createSwipeSensitivityPanel} from '../assets/swipe-sensitivity.mjs';
import {swipeLength,swipePower,swipeDeadZone,serveSwipeDeadZone} from '../assets/swipe-shot.mjs';
import {rallyTargetDepth,rallyTravelDistance} from '../server/rally-context.mjs';
import {planShot,planSwipeServe} from '../server/match-rules.js';
import {legalLandingPure} from '../server/shuttle-physics.js';
import {createRequire} from 'node:module';
const {sanitizeArenaInput}=createRequire(import.meta.url)('../multiplayer.js');
const storage={value:null,getItem(k){assert.equal(k,SWIPE_SENSITIVITY_STORE);return this.value},setItem(k,v){assert.equal(k,SWIPE_SENSITIVITY_STORE);this.value=v}};
assert.equal(loadSwipeSensitivity(storage),60);assert.equal(DEFAULT_SWIPE_SENSITIVITY,60);
for(const v of [NaN,null,'80',{},Infinity])assert.equal(sanitizeSwipeSensitivity(v),60);
assert.equal(saveSwipeSensitivity(-2,storage),20);assert.equal(loadSwipeSensitivity(storage),20);
assert.equal(saveSwipeSensitivity(111,storage),111);assert.equal(loadSwipeSensitivity(storage),111);
assert.equal(saveSwipeSensitivity(1001,storage),1000);assert.equal(loadSwipeSensitivity(storage),1000);
storage.value='broken';assert.equal(loadSwipeSensitivity(storage),60);
for(const sensitivity of [20,35,60,75,100,101,200,500,1000]){
 let prev=0;for(let raw=0;raw<=1.25;raw+=.005){const l=calibrateSwipeLength(raw,sensitivity);assert.ok(l+1e-10>=prev);prev=l;}
 assert.equal(calibrateSwipeLength(1,sensitivity),Math.min(1.25,Math.max(1,sensitivity/100)));assert.equal(calibrateSwipeLength(1.25,sensitivity),1.25);
}
const W=390,H=844,px=(r,serve)=>{const dead=serve?serveSwipeDeadZone(W,H):swipeDeadZone(W,H);return dead+(W*.55-dead)*r;};
for(const serve of [false,true])for(const raw of [.12,.25,.5,.75,.99]){
 const d=px(raw,serve),a=swipeLength(d,W,H,serve,20),b=swipeLength(d,W,H,serve,60),c=swipeLength(d,W,H,serve,100);
 assert.ok(a<b&&b<c&&Math.abs(b-(.6*raw+.4*raw**3))<1e-9);
 assert.equal(b,swipeLength(d,W,H,serve));assert.equal(b,swipeLength(d,H,W,serve,60));
}
const rows=[];
for(const side of [1,-1])for(const serve of [false,true]){
 const d=px(.5,serve),origin=serve?2.15:1.4,power=swipePower(d,{width:W,height:H,velocity:1.48,serving:serve});
 let prior=-Infinity;
 for(const sensitivity of [20,60,100]){
  const length=swipeLength(d,W,H,serve,sensitivity),start={x:side*.97,y:serve?1.15:2.25,z:side*origin};
  const args={start,side,mode:'singles',power,shot:serve?'drop':'drop',stroke:'drop',quality:1,controlled:true,aim:0,energy:100,difficulty:1,from:side===1?0:1,swipeAim:0,poweredSwipe:true,swipeLength:length,rallyProfile:'drop',random:()=>.5};
  const result=serve?planSwipeServe(start,side,'singles',power,{length,aim:0,elevation:0}):planShot(args);
  const target=rallyTargetDepth(length,origin),depth=-side*result.velocity.landing.z;
  assert.ok(Math.abs(depth-target)<.04&&depth>prior+.8,JSON.stringify({sensitivity,serve,side,target,depth}));
  const packet=sanitizeArenaInput({action:'shot',shot:'drop',power,swipe:{type:'drop',velocity:1.48,length,aim:0,...(serve?{serve:true,elevation:0}:{})}});
  assert.equal(packet.swipe.length,length);
  prior=depth;rows.push({side,serve,sensitivity,length,travel:rallyTravelDistance(length),depth});
 }
}
assert.deepEqual([20,60,100].map(s=>rallyTravelDistance(calibrateSwipeLength(.5,s)).toFixed(2)),['2.68','4.69','6.70']);
for(const raw of [.005,.025,.055,.1,.5,.99,1,1.25]){
 let last=0;for(let s=20;s<=1000;s++){const l=calibrateSwipeLength(raw,s);assert.ok(l>=last-1e-9&&l<=1.25);last=l;}
}
assert.equal(calibrateSwipeLength(.1,1000),1);
assert.equal(calibrateSwipeLength(.25,1000),1.25);
for(const serve of [false,true])for(const side of [1,-1]){
 const d=px(.055,serve),origin=serve?2.15:1.4,power=swipePower(d,{width:W,height:H,velocity:1.48,serving:serve});
 let prior=-Infinity;
 for(const sensitivity of [200,500,1000]){
  const length=swipeLength(d,W,H,serve,sensitivity),start={x:side*.97,y:serve?1.15:2.25,z:side*origin};
  const args={start,side,mode:'singles',power,shot:'drop',stroke:'drop',quality:1,controlled:true,aim:0,energy:100,difficulty:1,from:side===1?0:1,swipeAim:0,poweredSwipe:true,swipeLength:length,rallyProfile:'drop',random:()=>.5};
  const result=serve?planSwipeServe(start,side,'singles',power,{length,aim:0,elevation:0}):planShot(args);
  const target=rallyTargetDepth(length,origin),depth=-side*result.velocity.landing.z;
  assert.ok(Math.abs(length-.055*sensitivity/100)<.00001&&Math.abs(depth-target)<.06&&depth>prior+1.5,JSON.stringify({serve,side,sensitivity,length,target,depth}));
  assert.equal(sanitizeArenaInput({action:'shot',shot:'drop',power,swipe:{type:'drop',velocity:1.48,length,aim:0}}).swipe.length,length);prior=depth;
  console.log('V142 SHORT GESTURE',serve,side,sensitivity,'travel',rallyTravelDistance(length).toFixed(2),'landing',depth.toFixed(2));
 }
}
console.log('V142 monotonic high gain, safe ceiling, same gesture sensitivity: real serve/rally landing, preserved full swipe and network length PASS',JSON.stringify(rows.slice(0,6)));
