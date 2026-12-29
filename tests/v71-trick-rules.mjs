import assert from 'node:assert/strict';
import {emergencyTrick,trickChance,localStrokeCost,isTrickStroke,planShot,contactEligible} from '../server/match-rules.js';
import {netCrossingPosition} from '../server/shuttle-physics.js';
const base={localX:-.42,localZ:.29,height:.91,energy:80,speed:3,lateral:-2,forward:2,lunge:false,remaining:.06,shuttleSpeed:12};
assert.equal(emergencyTrick(base),'behindBack');
for(const change of [{energy:15},{localX:-.25},{localZ:-.11},{height:1.36},{height:.59},{remaining:.121},{speed:0},{shuttleSpeed:7.9},{lateral:0,forward:-2}])assert.equal(emergencyTrick({...base,...change}),null,JSON.stringify(change));
assert.equal(emergencyTrick({...base,speed:0,remaining:.4,manual:true}),'behindBack');
const low={...base,localX:.03,localZ:.36,height:.58,lunge:true};assert.equal(emergencyTrick(low),'tweener');
assert.equal(emergencyTrick({...low,lunge:false,forward:-2}),'tweener');
assert.equal(emergencyTrick({...low,lunge:false,forward:2}),null);assert.equal(emergencyTrick({...low,height:.75}),null);assert.equal(emergencyTrick({...low,localX:.25}),null);
assert.equal(emergencyTrick({...low,lunge:false,forward:0,speed:0,manual:true}), 'tweener');assert.equal(emergencyTrick({...low,manual:true,energy:15}),null);
assert.deepEqual([0,1,2,3].map(trickChance),[0,0,.25,.50]);
for(const stroke of ['behindBack','tweener'])for(const power of [.05,.58,1])assert.equal(localStrokeCost('clear',power,stroke),localStrokeCost('smash',power,'jumpSmash'));
for(const side of [-1,1])for(const stroke of ['behindBack','tweener'])for(const shot of ['clear','drop']){
 const start={x:side*-.4,y:stroke==='tweener'?.60:1.0,z:side*3.2},p=planShot({start,side,shot,stroke,serve:false,quality:1,power:.58,aim:side,controlled:true,jumping:false,energy:90,difficulty:2,mode:'singles',from:side===1?0:1,swipeAim:side*.80,poweredSwipe:true,localFatigue:true,random:()=>.5});
 assert.equal(Math.sign(p.intended.x),side);assert.equal(Math.sign(p.intended.z),-side);assert.ok(Math.abs(p.intended.z)<6.7);const crossing=netCrossingPosition({a:start,b:p.velocity.landing,...p.velocity,duration:p.duration});assert.ok(crossing&&crossing.p.y>1.55,JSON.stringify({side,stroke,shot,crossing}));
}
// Strict contact gate remains authoritative, even when emergency conditions match.
const actor={x:0,z:3,side:1},f={duration:1,plan:{zone:{x:0,z:3},t:.8}};assert.ok(contactEligible(actor,f,{x:-.40,y:1,z:3.3},.8,{manual:true,maxY:2.42}));assert.equal(contactEligible({...actor,x:2},f,{x:-.4,y:1,z:3.3},.8,{manual:true,maxY:2.42}),false);assert.equal(contactEligible(actor,f,{x:-.4,y:1,z:3.3},.3,{manual:true,maxY:2.42}),false);
console.log('V71 trick rule parity, timing, reach, cost, trajectory PASS');
