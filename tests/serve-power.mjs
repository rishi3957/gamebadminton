import assert from 'node:assert/strict';
import {planShot,planSwipeServe,swipeServeShot,swipeServePowerGrade} from '../server/match-rules.js';
import {samplePosition,netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
import {swipePower} from '../assets/swipe-shot.mjs';
const powers=[.05,.18,.28,.30,.35,.40,.45,.58,.72,.85,.90,1],modes=['singles','doubles'];
let n=0,net=0,short=0,long=0,normal=0,peakShort=0,minFlickPeak=Infinity,maxShort=0,minFlick=Infinity;
for(const mode of modes)for(const side of [-1,1])for(const sign of [-1,1])for(const random of [.05,.15,.5,.85,.95])for(const shot of ['drop','clear']){
 const a={x:sign*.85+.12,y:1.15,z:side*3.13},params={start:a,side,shot,stroke:shot==='drop'?'shortServe':'flickServe',serve:true,quality:1,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode,from:side===1?0:1,random:()=>random};let prior=-1,priorSpeed=0;
 for(const power of powers){
  const r=planShot({...params,power,poweredServe:true}),f={a,b:r.velocity.landing,...r.velocity,duration:r.duration,serve:true,serviceLegal:true};
  const depth=Math.abs(f.b.z),cross=netCrossingPosition(f),peak=Math.max(...Array.from({length:121},(_,i)=>samplePosition(f,i/120).y)),speed=Math.hypot(f.vx,f.vy,f.vz);
  assert.ok(cross&&Math.sign(f.b.x)===-Math.sign(a.x));assert.ok(depth>prior+.03,JSON.stringify({shot,power,prior,depth}));assert.ok(speed>priorSpeed-.08,JSON.stringify({shot,power,speed,priorSpeed}));prior=depth;priorSpeed=speed;n++;
  if(shot==='drop'){maxShort=Math.max(maxShort,depth);peakShort=Math.max(peakShort,peak);if(cross.p.y<=1.55)net++;else if(depth<1.958)short++;if(power===.58)assert.ok(cross.p.y>1.55&&cross.p.y<1.72);}
  else {minFlick=Math.min(minFlick,depth);minFlickPeak=Math.min(minFlickPeak,peak);if(depth>(mode==='doubles'?5.962:6.722))long++;if(power===1)assert.ok(!legalLandingPure(f,mode),'deliberate high flick out');}
  if(power===.58){assert.deepEqual(r,planShot({...params,power,poweredServe:false}),'normal .58 baseline unchanged');assert.ok(legalLandingPure(f,mode)&&cross.p.y>1.55);normal++;}
  if(shot==='drop'&&power===.18)assert.ok(cross.p.y<=1.55||!legalLandingPure(f,mode),'weak short genuine fault');
 }
}
assert.ok(maxShort<minFlick&&peakShort<minFlickPeak-.5,JSON.stringify({maxShort,minFlick,peakShort,minFlickPeak}));
assert.ok(net>0&&short>0&&long>0&&normal>0);
for(const [w,h] of [[568,320],[844,390],[393,740]]){let prev=-1;for(let px=0;px<=Math.min(w,h);px++){const p=swipePower(px,{width:w,height:h,serving:true,stamina:5});assert.ok(p>=prev&&p<=1);prev=p;}assert.equal(prev,1);}
console.log('SERVE POWER PASS',JSON.stringify({n,net,short,long,normal,maxShort,minFlick,peakShort,minFlickPeak}));

// V125 free swipe serving: motion affects a continuous real drag path.
// A direction never forces a qualitatively different fixed serve envelope.
let cases=0;
for(const mode of modes)for(const side of [-1,1])for(const sign of [-1,1])for(const aim of [-1,0,1])for(const elevation of [-1,0,1]){
 const a={x:sign*.85+.12,y:1.15,z:side*3.13};
 let depth=-1,speed=0;
 for(const power of [.18,.35,.4,.5,.58,.65,.75,.85,1]){
  const params={start:a,side,mode,power,serve:true,serveSwipe:{aim,elevation},shot:swipeServeShot(power,elevation,mode),energy:100};
  const r=planShot(params),f={a,b:r.velocity.landing,...r.velocity,duration:r.duration,serve:true,serviceLegal:true},cross=netCrossingPosition(f);
  assert.deepEqual(r, {...planSwipeServe(a,side,mode,power,{aim,elevation}),nextEnergy:100});
  // Physics never depend on the internal selected animation label.
  assert.deepEqual(r,planShot({...params,shot:params.shot==='clear'?'drop':'clear'}));
  assert.ok(cross&&Math.sign(f.b.x)===-Math.sign(a.x));
  assert.ok(Math.abs(f.b.z)>depth+.15);depth=Math.abs(f.b.z);
  const v=Math.hypot(f.vx,f.vy,f.vz);assert.ok(v>speed-.3);speed=v;
  if(power===.18)assert.ok(cross.p.y<1.55||!legalLandingPure(f,mode));
  if(power===.5)assert.ok(cross.p.y>1.55&&legalLandingPure(f,mode),JSON.stringify({mode,side,sign,aim,elevation,cross,f}));
  if(power===1)assert.ok(!legalLandingPure(f,mode));
  cases++;
 }
}
const a={x:.97,y:1.15,z:3.13},left=planSwipeServe(a,1,'singles',.58,{aim:-1,elevation:0}),right=planSwipeServe(a,1,'singles',.58,{aim:1,elevation:0});
assert.ok(right.intended.x-left.intended.x>1.8);assert.ok(left.intended.x<0&&right.intended.x<0);
assert.ok(planSwipeServe(a,1,'singles',.58,{aim:0,elevation:1}).intended.z<planSwipeServe(a,1,'singles',.58,{aim:0,elevation:-1}).intended.z);
console.log('V125 free serve continuous depth, real faults, lateral steering and mirrored courts PASS',cases);

// Serving has a wider reliable contact envelope than a rally stroke.
// Actual drag path, all legal server positions, both parity sides and formats.
let reliable=0,minClearance=Infinity;
for(const mode of modes)for(const side of [-1,1])for(const sign of [-1,1])for(const lateral of [.50,1,mode==='doubles'?2.55:2.09])for(const z of [2.48,3.50,mode==='doubles'?5.44:6.20])for(const aim of [-1,0,1])for(const elevation of [-1,0,1])for(const power of [.30,.35,.50,.65,.85]){
 const a={x:sign*lateral+.12,y:1.15,z:side*(z-.37)},r=planSwipeServe(a,side,mode,power,{aim,elevation}),f={a,b:r.velocity.landing,...r.velocity,duration:r.duration,serve:true,serviceLegal:true},c=netCrossingPosition(f);
 assert.ok(c&&c.p.y>1.55&&legalLandingPure(f,mode),JSON.stringify({mode,side,sign,lateral,z,aim,elevation,power,c,landing:f.b}));
 minClearance=Math.min(minClearance,c.p.y-1.55);reliable++;
}
for(const mode of modes)for(const elevation of [-1,0,1]){
 assert.equal(swipeServePowerGrade(mode,.22,elevation).key,'low');
 assert.equal(swipeServePowerGrade(mode,.50,elevation).key,'optimal');
 assert.equal(swipeServePowerGrade(mode,1,elevation).key,'over');
}
console.log('V128 ordinary swipe serves cleared tape and legal diagonal courts',JSON.stringify({reliable,minClearance}));
