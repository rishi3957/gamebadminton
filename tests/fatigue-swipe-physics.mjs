import assert from 'node:assert/strict';
import {localFatigueSpeed,localFatigueReach,localMovementCost,contactEligible,planShot} from '../server/match-rules.js';
import {legalLandingPure,netCrossingPosition} from '../server/shuttle-physics.js';
const es=[100,85,75,50,25,0];
for(let i=1;i<es.length;i++){assert.ok(localFatigueSpeed(es[i])<=localFatigueSpeed(es[i-1]));assert.ok(localFatigueReach(es[i])<=localFatigueReach(es[i-1]));}
assert.equal(localFatigueSpeed(100),1);assert.equal(localFatigueReach(100),1);
assert.ok(localFatigueSpeed(25)<1&&localFatigueSpeed(0)>.5&&localFatigueSpeed(0,true)===.30);
const p={x:0,z:3,side:1},f={duration:1,plan:{t:.6,zone:{x:0,z:3}}},high={x:.17,z:2.94,y:2.35},low={...high,y:1.3};
const can=(energy,b)=>contactEligible(p,f,b,.6,{manual:true,maxY:2.42,reachScale:localFatigueReach(energy)});
assert.ok(can(100,high)&&!can(0,high)&&can(0,low),'fatigue shrinks genuine anatomical reach, no invalid zero-energy lockout');
assert.equal(localMovementCost(0),0);assert.ok(localMovementCost(5,'reach')>localMovementCost(5,'sprint')&&localMovementCost(5,'sprint')>localMovementCost(5));assert.ok(localMovementCost(5)>localMovementCost(1));
for(const mode of ['singles','doubles'])for(const side of [1,-1])for(const [shot,stroke,y,z] of [['clear','forehand',2.1,3.5],['clear','backhand',2.1,3.5],['drive','drive',1.85,2.4],['smash','smash',2.3,3.5],['drop','drop',2.35,3.1],['net','net',1.35,1.4]]){
 const params={start:{x:.35*side,y,z:z*side},side,shot,stroke,serve:false,quality:1,aim:side,controlled:true,jumping:false,energy:100,difficulty:1,mode,from:side===1?0:1,random:()=>.5,swipeAim:0,poweredSwipe:true};
 const get=power=>{const r=planShot({...params,power}),f={a:params.start,b:r.velocity.landing,...r.velocity,duration:r.duration,serve:false,serviceLegal:true};return {depth:-side*f.b.z,cross:netCrossingPosition(f)?.p.y??0,legal:legalLandingPure(f,mode),vy:f.vy};};
 const weak=get(.18),normal=get(.58),hard=get(1);
 assert.ok(weak.cross<1.55&&normal.cross>1.55&&normal.legal,JSON.stringify({mode,shot,weak,normal}));
 assert.ok(weak.depth<normal.depth&&normal.depth<hard.depth);
 if(['clear','drive','smash'].includes(shot))assert.ok(!hard.legal&&hard.depth>6.722,JSON.stringify({mode,shot,hard}));
 if(shot==='smash')assert.ok(normal.vy<0&&hard.vy<0);
 assert.deepEqual(planShot({...params,power:.58}),planShot({...params,power:.58,poweredSwipe:false}));
 console.log('V65 SWIPE',mode,side,stroke,JSON.stringify({weak,normal,hard}));
}
console.log('V65 FATIGUE AND SWIPE PHYSICS PASS');
