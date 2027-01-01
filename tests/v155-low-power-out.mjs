import assert from 'node:assert/strict';
import {planShot} from '../server/match-rules.js';
import {netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
import {swipeDistanceReadout} from '../assets/swipe-distance-meter.mjs';
let total=0,short=0,maxSpeed=0;
function plan({mode='singles',side=1,z=3.4,x=0,aim=0,shot='clear',stroke='forehand',profile='clear',y=2.35,quality=1,power=.18,length=1}={}){
 const a={x:x*side,y,z:z*side},p=planShot({start:a,side,shot,stroke,quality,power,controlled:true,aim,energy:100,difficulty:1,mode,from:side===1?0:1,swipeAim:aim*side,poweredSwipe:true,swipeLength:length,rallyProfile:profile,localFatigue:true,random:()=>.5});
 return {a,b:p.velocity.landing,...p.velocity,duration:p.duration};
}
for(const mode of ['singles','doubles'])for(const side of [-1,1])for(const z of [1.2,3.4,5.5])for(const x of [0,2.4])for(const aim of [-1,0,1])for(const [shot,stroke,profile,y] of [
 ['smash','smash','smash',2.5],['smash','backhandSmash','smash',2.5],['clear','forehand','clear',2.35],['clear','lift','lift',1.2],['drop','drop','drop',2.35],['drive','drive','drive',2.35],['net','net','spinNet',1.5]
])for(const quality of [1,.55,.35]){
 const f=plan({mode,side,z,x,aim,shot,stroke,profile,y,quality,power:.18,length:1}),speed=Math.hypot(f.vx,f.vy,f.vz),cross=netCrossingPosition(f);
 assert.ok(Math.abs(f.b.z)<=6.722&&Math.abs(f.b.x)<=(mode==='doubles'?3.072:2.612),JSON.stringify({mode,side,z,x,aim,shot,quality,b:f.b,speed}));
 assert.ok(speed<=12.51,JSON.stringify({shot,speed}));if(!cross||cross.p.y<=1.55||Math.abs(f.b.z)<6.3)short++;
 total++;maxSpeed=Math.max(maxSpeed,speed);
}
assert.ok(short>total*.8,'minimum power cannot magically reach every deep target');
const weak=plan(),normal=plan({power:.65}),over=plan({power:.75,length:1.15});
assert.ok(Math.abs(normal.b.z+6.685)<.10&&legalLandingPure(normal,'singles'));
assert.ok(Math.hypot(weak.vx,weak.vy,weak.vz)<Math.hypot(normal.vx,normal.vy,normal.vz)*.7);
assert.ok(!legalLandingPure(over,'singles'),'intentional strong over-length still out');
assert.equal(swipeDistanceReadout(1).percent,100);assert.ok(swipeDistanceReadout(1.003).percent>100);assert.equal(swipeDistanceReadout(1.003).band,'over');
console.log('V155 minimum-power no invented impulse and 100% swipe readout PASS',{total,short,maxKmh:maxSpeed*3.6,weakDepth:weak.b.z,normalDepth:normal.b.z});
