import assert from 'node:assert/strict';
import {planShot} from '../server/match-rules.js';
import {samplePosition,netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
let count=0,maxDuration=0,maxApex=0;
for(const side of [-1,1])for(const depth of [1.2,3.4,5.5])for(const [stroke,profile,y,limit] of [
 ['forehand','clear',2.35,2.12],['backhand','clear',2.35,2.12],['lift','lift',1.25,2.12],
 ['forehand','attackClear',2.35,1.92],['forehand','punchClear',2.35,1.78]
])for(const length of [.48,.75,.89,1]){
 const a={x:.4*side,y,z:depth*side};
 const p=planShot({start:a,side,shot:'clear',stroke,quality:1,power:.65,controlled:true,aim:0,energy:100,difficulty:1,mode:'singles',from:side===1?0:1,swipeAim:0,poweredSwipe:true,swipeLength:length,rallyProfile:profile,localFatigue:true,random:()=>.5});
 const f={a,b:p.velocity.landing,...p.velocity,duration:p.duration};
 const apex=Math.max(...Array.from({length:121},(_,i)=>samplePosition(f,i/120).y));
 const cross=netCrossingPosition(f);
 assert.ok(Math.abs(-side*f.b.z-6.70*length)<.10,JSON.stringify({side,depth,profile,length,b:f.b}));
 assert.ok(f.duration<=limit+.001,JSON.stringify({side,depth,profile,length,duration:f.duration,limit}));
 assert.ok(apex<6.7 && cross?.p.y>1.55,JSON.stringify({side,depth,profile,length,apex,cross}));
 assert.ok(legalLandingPure(f,'singles'));
 maxDuration=Math.max(maxDuration,f.duration);maxApex=Math.max(maxApex,apex);count++;
}
console.log('V149 flight time and real court-depth PASS',{count,maxDuration,maxApex});
// Representative front-court deep clear: this was a 3-second ~11 m lob.
const a={x:.4,y:2.35,z:1.2},p=planShot({start:a,side:1,shot:'clear',stroke:'forehand',quality:1,power:.65,controlled:true,aim:0,energy:100,difficulty:1,mode:'singles',from:0,swipeAim:0,poweredSwipe:true,swipeLength:.89,rallyProfile:'clear',random:()=>.5});
assert.ok(p.duration>1.1&&p.duration<1.8);
console.log('Representative clear',p.duration,'seconds',p.velocity.landing);
