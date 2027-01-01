import assert from 'node:assert/strict';
import {planShot,incomingFlightRate} from '../server/match-rules.js';
import {samplePosition,netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
const peak=f=>Math.max(...Array.from({length:121},(_,i)=>samplePosition(f,i/120).y));
let n=0,maxTime=0,maxPeak=0;
for(const side of [-1,1])for(const depth of [1.2,3.4,5.5])for(const [stroke,profile,y,limit] of [
 ['forehand','clear',2.35,1.68],['backhand','clear',2.35,1.68],['lift','lift',1.25,1.68],
 ['forehand','attackClear',2.35,1.52],['forehand','punchClear',2.35,1.40]
])for(const length of [.48,.75,.89,1]){
 const a={x:.4*side,y,z:depth*side},p=planShot({start:a,side,shot:'clear',stroke,quality:1,power:.65,controlled:true,aim:0,energy:100,difficulty:1,mode:'singles',from:side===1?0:1,swipeAim:0,poweredSwipe:true,swipeLength:length,rallyProfile:profile,localFatigue:true,random:()=>.5});
 const f={a,b:p.velocity.landing,...p.velocity,duration:p.duration},h=peak(f);
 assert.ok(Math.abs(-side*f.b.z-6.70*length)<.10,JSON.stringify({side,depth,profile,length,b:f.b}));
 assert.ok(f.duration<=limit+.001,JSON.stringify({side,depth,profile,length,duration:f.duration,limit}));
 assert.ok(h<4.50&&netCrossingPosition(f)?.p.y>1.55&&legalLandingPure(f,'singles'),JSON.stringify({side,depth,profile,length,h}));
 maxTime=Math.max(maxTime,f.duration);maxPeak=Math.max(maxPeak,h);n++;
}
for(const side of [-1,1])for(const z of [1.2,3.4,5.5])for(const y of [1.05,1.45,2.2])for(const mode of ['singles','doubles']){
 const a={x:.4*side,y,z:z*side},tactical={x:-.5*side,z:-5.85*side,duration:2.25};
 const p=planShot({start:a,side,shot:'clear',stroke:'clear',quality:1,power:.58,controlled:false,tactical,aim:0,energy:100,difficulty:1,mode,from:1,random:()=>.5});
 const f={a,b:p.velocity.landing,...p.velocity,duration:p.duration};
 assert.ok(p.duration<=1.68&&p.duration/incomingFlightRate({difficulty:1,from:1})<1.9&&netCrossingPosition(f)?.p.y>1.55&&legalLandingPure(f,mode));
 assert.ok(Math.abs(f.b.z-tactical.z)<.015&&Math.abs(f.b.x-tactical.x)<.015);
 n++;
}
console.log('V152 natural high-flight pacing: real drag, shorter flight, same aim, AI and player',{n,maxTime,maxPeak});
