import assert from 'node:assert/strict';
import {sampleGaitDynamics} from '../assets/gait-dynamics.js';
import {sampleLocomotionArms} from '../assets/body-balance.js';
const swing=(i,u)=>[0,1].map(j=>({swing:i===j,swingAge:u*.16,swingDuration:.16}));
const zero={height:0,side:0,hipYaw:0,chestYaw:0,hipRoll:0,chestRoll:0};
let range={height:[Infinity,-Infinity],side:[Infinity,-Infinity]},maxDelta=0;
for(const [speed,localForward,localSide] of [[1.1,1.1,0],[3.3,3.3,0],[5.6,0,5.6],[5.6,0,-5.6],[4.4,-3.2,3.0],[5.6,-5.6,0]]){
 const input={speed,localForward,localSide};let prev;
 for(let n=0;n<=100;n++){const u=n/100,a=sampleGaitDynamics(swing(0,u),input),b=sampleGaitDynamics(swing(1,u),input);
  for(const k of ['side','hipYaw','chestYaw','hipRoll','chestRoll'])assert.ok(Math.abs(a[k]+b[k])<1e-12,'mirrored support');
  assert.equal(a.height,b.height);
  assert.ok(Math.abs(a.height)<.03&&Math.abs(a.side)<.023&&Math.abs(a.chestYaw)<.05&&Math.abs(a.chestRoll)<.02);
  if(n===0||n===100)assert.ok(Object.values(a).every(x=>Math.abs(x)<1e-12),'exact handover zero');
  if(prev)maxDelta=Math.max(maxDelta,...Object.keys(a).map(k=>Math.abs(a[k]-prev[k])));
  for(const k of ['height','side']){range[k][0]=Math.min(range[k][0],a[k],b[k]);range[k][1]=Math.max(range[k][1],a[k],b[k]);}
  prev=a;
 }
 const mid=swing(0,.45),normal=sampleGaitDynamics(mid,input),prep=sampleGaitDynamics(mid,{...input,preparing:.75});
 assert.ok(Math.abs(prep.side)<Math.abs(normal.side)*.20,'smooth stroke preparation taper');
 assert.deepEqual(sampleGaitDynamics(mid,{...input,preparing:1}),zero);
 assert.deepEqual(sampleGaitDynamics(mid,{...input,active:false}),zero);
 assert.deepEqual(sampleGaitDynamics(swing(-1,.4),input),zero,'both planted gets no artificial bob');
 assert.deepEqual(sampleGaitDynamics(swing(0,.4).map(x=>({...x,swing:true})),input),zero,'both airborne gets no support pulse');
}
assert.ok(range.height[0]<-.024&&range.height[1]>.01&&range.side[0]<-.02&&range.side[1]>.02);
assert.ok(maxDelta<.003,'smooth phase offsets');
const j=sampleGaitDynamics(swing(0,.25),{speed:5.6,localSide:5.6}),short=swing(0,.25).map(x=>({...x,swingDuration:.034,swingAge:.034*.25})),k=sampleGaitDynamics(short,{speed:5.6,localSide:5.6});
assert.ok(Math.abs(k.height)<Math.abs(j.height)*.35&&Math.abs(k.side)<Math.abs(j.side)*.65,'short support runway dampens bob');
const a=sampleLocomotionArms(swing(0,.5),{speed:5.6,localForward:-5,localSide:1}),b=sampleLocomotionArms(swing(1,.5),{speed:5.6,localForward:-5,localSide:1});
assert.ok(a.off[2]*b.off[2]<0&&Math.abs(a.off[2])>Math.abs(a.hand[2])*1.8,'opposite arm, off-arm wider with racket ready');
console.log('GAIT DYNAMICS PASS',JSON.stringify({range,maxDelta,rearArms:[a,b]}));

// Directional braking/turning loads persist through the actual stop/settle
// interval instead of immediately standing upright when speed reaches zero.
const {sampleCourtTravel}=await import('../assets/gait-dynamics.js');
let locomotion=null,base=null;
for(let i=0;i<24;i++)locomotion=sampleCourtTravel(locomotion,{speed:4,localForward:4,feet:swing(0,.3)});
base=locomotion;
for(let i=0;i<6;i++)locomotion=sampleCourtTravel(locomotion,{speed:4-i*.55,localForward:4-i*.55,accelForward:-20,feet:swing(0,.35+i*.05)});
assert.ok(locomotion.load>.70&&locomotion.height<base.height-.017,'visible brake load during deceleration');
const brake=locomotion;
locomotion=sampleCourtTravel(locomotion,{speed:0,feet:swing(0,.8)});
assert.ok(locomotion.load>.5&&locomotion.height<-.02,'load persists at stop');
for(let i=0;i<45;i++)locomotion=sampleCourtTravel(locomotion,{speed:0,feet:swing(-1,0)});
assert.ok(locomotion.load<.003&&Math.abs(locomotion.height)<.001,'no endless post-stop crouch');
const direction={speed:3.5,localForward:3.5,accelSide:20};
let turn=null;for(let i=0;i<10;i++)turn=sampleCourtTravel(turn,direction);
assert.ok(turn.load>.5&&turn.hipRoll>.02&&turn.side>.007,'lean into actual directional acceleration');
const inactive=sampleCourtTravel(turn,{...direction,active:false});
assert.ok(Object.values(inactive).every(x=>x===0),'action/contact owns pose');
console.log('BRAKING AND REDIRECTION PASS',JSON.stringify({base,brake,turn,settled:locomotion}));
let instant=null;for(let i=0;i<30;i++)instant=sampleCourtTravel(instant,{speed:5.6,localForward:5.6});
instant=sampleCourtTravel(instant,{speed:0,feet:swing(0,.6)});
assert.ok(instant.load>.25&&instant.lastSpeed===0,'actual instant key release triggers brake load even with zero current velocity');
