import assert from 'node:assert/strict';
import {rallyTargetDepth,rallyTargetZone} from '../server/rally-context.mjs';
import {planShot} from '../server/match-rules.js';
import {netCrossingPosition} from '../server/shuttle-physics.js';
assert.equal(rallyTargetDepth(0),0);assert.equal(rallyTargetDepth(1),6.7);assert.equal(rallyTargetZone(rallyTargetDepth(1.1)),'over');
for(let i=1;i<=125;i++)assert.ok(rallyTargetDepth(i/100)>rallyTargetDepth((i-1)/100));
let count=0;
for(const side of [-1,1])for(const depth of [1.2,3.4,5.5])for(const [shot,stroke,profile] of [['drop','drop','drop'],['clear','forehand','clear'],['smash','smash','halfSmash'],['drive','drive','drive']]){
 for(const length of [.12,.19,.26,.42,.48,.54,.75,.82,.89]){
 const start={x:.4*side,y:2.35,z:depth*side},power=.65;
 const p=planShot({start,side,shot,stroke,quality:1,power,controlled:true,aim:0,energy:100,difficulty:1,mode:'singles',from:side===1?0:1,swipeAim:0,poweredSwipe:true,swipeLength:length,rallyProfile:profile,localFatigue:true,random:()=>.5});
 const landed=-side*p.velocity.landing.z,expected=rallyTargetDepth(length);assert.ok(Math.abs(landed-expected)<.1,JSON.stringify({side,depth,shot,length,landed,expected}));
 const cross=netCrossingPosition({a:start,b:p.velocity.landing,...p.velocity,duration:p.duration});assert.ok(cross&&cross.p.y>1.55,JSON.stringify({side,depth,shot,length,cross}));count++;
 }
}
console.log('V145 physical court-depth calibration PASS',count);
