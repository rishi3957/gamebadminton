import assert from 'node:assert/strict';
import {planShot} from '../server/match-rules.js';
import {netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
import {swipePower} from '../assets/swipe-shot.mjs';
const make=({side=1,mode='singles',depth=3.4,x=0,aim=1,stroke='smash',length=.65,power=.65,quality=.85}={})=>{
 const a={x:x*side,y:2.5,z:depth*side};
 const p=planShot({start:a,side,shot:'smash',stroke,quality,power,controlled:true,aim,energy:100,difficulty:1,mode,from:side===1?0:1,swipeAim:aim*side,poweredSwipe:true,swipeLength:length,rallyProfile:'smash',localFatigue:true,random:()=>.5});
 return {a,b:p.velocity.landing,...p.velocity,duration:p.duration};
};
let n=0;
for(const mode of ['singles','doubles'])for(const side of [-1,1])for(const depth of [1.2,3.4,5.5])for(const x of [0,mode==='doubles'?2.85:2.4,-(mode==='doubles'?2.85:2.4)])for(const aim of [-1,0,1])for(const stroke of ['smash','backhandSmash'])for(const length of [.45,.65,.89,1])for(const power of [.4,.65,.9,1]){
 const f=make({mode,side,depth,x,aim,stroke,length,power}),cross=netCrossingPosition(f);
 assert.ok(legalLandingPure(f,mode)&&cross?.p.y>1.55,JSON.stringify({mode,side,depth,x,aim,stroke,length,power,b:f.b,cross}));
 assert.ok(Math.abs(-side*f.b.z-length*6.7)<.09);n++;
}
const speed=p=>Math.hypot(p.vx,p.vy,p.vz);
const low=make({power:.18,quality:1}),mid=make({power:.5,quality:1}),high=make({power:1,quality:1});
assert.ok(speed(low)<speed(mid)*.5&&speed(high)>speed(mid)*1.15);
assert.ok(Math.abs(mid.b.x-high.b.x)<.015&&Math.abs(mid.b.z-high.b.z)<.015,'power no longer changes clean placement');
for(const side of [1,-1])assert.ok(!legalLandingPure(make({side,length:1.15,power:.7}),'singles'),'deliberate over-length still out');
assert.ok(!legalLandingPure(make({depth:3.4,x:2.51,aim:1,quality:.05,power:1}),'singles'),'poor contact can still be wide');
const fast={width:390,height:844,velocity:8};
const power=[0,25,50,100,1000].map(powerSensitivity=>swipePower(220,{...fast,powerSensitivity}));
assert.equal(power[0],.18);assert.ok(Math.abs(power[1]-.385)<1e-8&&Math.abs(power[2]-.59)<1e-8);assert.equal(power[3],1);
console.log('V153 smash aim and actual impulse PASS',{n,kmh:[low,mid,high].map(f=>Math.round(speed(f)*3.6)),power});
