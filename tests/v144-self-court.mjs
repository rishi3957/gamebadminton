import assert from 'node:assert/strict';
import {selfCourtLength,loadSelfCourtSensitivity,saveSelfCourtSensitivity} from '../assets/self-court-sensitivity.mjs';
import {planShot,planSwipeServe} from '../server/match-rules.js';
const travel=(l,d,g)=>selfCourtLength(l,d,g)*13.4;
assert.equal(loadSelfCourtSensitivity({getItem:()=>null}),200);
assert.equal(saveSelfCourtSensitivity(1800,{setItem(){}}),1000);
assert.equal(selfCourtLength(.31,5,100),.31);
for(const depth of [0,.5,2,4,6])for(const gain of [20,100,200,400,1000]){
 let old=-1;
 for(let i=0;i<=100;i++){
  const l=i/100,actual=travel(l,depth,gain);
  assert.ok(actual>=old-1e-9&&actual<=16.75+1e-9);old=actual;
 }
 assert.equal(travel(0,depth,gain),0);
 // At the net the gain changes nothing; beyond it a fixed extra swipe moves 1:1.
 const threshold=depth/(gain/100)/13.4;
 if(threshold+.15<1.1)assert.ok(Math.abs(travel(threshold+.15,depth,gain)-depth-2.01)<1e-7);
}
assert.ok(travel(.30,6,100)<6&&travel(.30,6,200)>6);
for(const side of [1,-1])for(const depth of [2.2,4,5.4])for(const gain of [100,200,400]){
 const start={x:.9,y:1.15,z:depth*side},length=selfCourtLength(.30,depth,gain);
 const flight=planSwipeServe(start,side,'singles',.55,{aim:0,elevation:0,length});
 assert.ok(Math.abs(-side*flight.velocity.landing.z-(length*13.4-depth))<.12);
}
console.log('V144 SELF COURT: monotonic, no free net clearance, independent opposite depth, real serve trajectories PASS');
