import assert from 'node:assert/strict';
import {planShot,contactHeight,withinPhysicalReach,contactEligible,GROUND_CONTACT_HEIGHT} from '../server/match-rules.js';
import {samplePosition,netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
const profiles=[['shortServe','drop',true,1.15,2.2],['flickServe','clear',true,1.15,2.2],['clear','clear',false,2.1,3.5],['forehand','clear',false,2.1,3.5],['backhand','clear',false,2.1,3.5],['drop','drop',false,2.55,3.1],['net','net',false,1.55,1.4],['drive','drive',false,1.85,2.4],['smash','smash',false,2.9,3.5],['jumpSmash','smash',false,3.1,3.5],['backhandSmash','smash',false,2.9,3.5],['backhandDrop','drop',false,2.55,3.1],['lungeNet','net',false,1.4,1.4],['diveNet','net',false,1.15,1.1]];
let maximumError=0,total=0,netFaults=0,out=0;const base={};
for(const [stroke,shot,serve,y,z] of profiles)for(const mode of ['singles','doubles'])for(const side of [-1,1])for(const power of [.45,.58,.72,.92])for(const quality of [.6,1])for(const r of [.15,.5,.85]){
 const a={x:.8*side,y,z:z*side},p=planShot({start:a,side,shot,stroke,serve,quality,power,aim:1,controlled:true,jumping:stroke==='jumpSmash',energy:100,difficulty:1,mode,from:side===1?0:1,random:()=>r}),f={a,b:p.velocity.landing,...p.velocity,duration:p.duration,serve,serviceLegal:true};
 const error=Math.hypot(f.b.x-p.intended.x,f.b.y-p.intended.y,f.b.z-p.intended.z);assert(error<.012,`${stroke}: target convergence ${error}`);maximumError=Math.max(maximumError,error);total++;
 const cross=netCrossingPosition(f),landing=samplePosition(f,1),launch=samplePosition(f,0);assert(cross&&Math.abs(cross.p.z)<.0002);assert(Math.hypot(launch.x-a.x,launch.y-a.y,launch.z-a.z)<.00001);assert(Math.hypot(landing.x-f.b.x,landing.y-f.b.y,landing.z-f.b.z)<.00001);
 let peak=0;for(let i=0;i<=60;i++){const q=samplePosition(f,i/60);assert(Number.isFinite(q.x)&&Number.isFinite(q.y)&&Number.isFinite(q.z));assert(q.y>=-.015);peak=Math.max(peak,q.y);}
 const speed=3.6*Math.hypot(f.vx,f.vy,f.vz);if(cross.p.y<1.52)netFaults++;if(!legalLandingPure(f,mode))out++;
 if(serve){assert(legalLandingPure(f,mode));assert(cross.p.y>1.55);if(stroke==='shortServe')assert(cross.p.y<1.70,'low serve hugs the tape');}
 if(mode==='singles'&&side===1&&power===.58&&quality===1&&r===.5)base[stroke]={peak,speed,duration:p.duration,depth:Math.abs(f.b.z),cross:cross.p.y};
}
assert(base.shortServe.depth<base.flickServe.depth&&base.shortServe.peak<base.flickServe.peak);
assert(base.clear.peak>base.drive.peak&&base.clear.depth>base.drop.depth);
assert(base.smash.duration<base.clear.duration&&base.smash.speed>base.clear.speed&&base.jumpSmash.speed>base.smash.speed);
assert(base.net.depth<base.drop.depth&&base.net.speed<base.drive.speed);
assert(netFaults>0&&out>0,'mistimed/overpowered shots are not artificially legalized');
console.log('SHOT PHYSICS PASS',{total,maxLandingError:maximumError,netFaults,out,shortServeNet:base.shortServe.cross,clearApex:base.clear.peak,driveApex:base.drive.peak,smashKmh:base.smash.speed,jumpSmashKmh:base.jumpSmash.speed});

const actor={x:0,z:3,side:1},f={duration:1.5,plan:{t:.70,zone:{x:0,z:3}}};
assert.equal(contactHeight(0),GROUND_CONTACT_HEIGHT);assert(contactHeight(.31)>2.98&&contactHeight(.62)===GROUND_CONTACT_HEIGHT);
assert(contactEligible(actor,f,{x:.17,y:2.35,z:2.9},.70,{manual:true,maxY:contactHeight(0)}),'reachable overhead');
assert(!contactEligible(actor,f,{x:.17,y:3.03,z:2.9},.70,{manual:true,maxY:contactHeight(0)}),'grounded athlete cannot hit three-metre shuttle');
assert(contactEligible(actor,f,{x:.17,y:2.82,z:2.9},.70,{manual:true,maxY:contactHeight(.31)}),'jump apex can reach elevated shuttle');
assert(!withinPhysicalReach(actor,{x:1.16,y:2.42,z:2.9},contactHeight(0)),'combined horizontal and vertical reach matters');
console.log('ANATOMICAL CONTACT PASS: grounded high-shot rejection, jump-height-dependent reach');

// Same contact, direction and random seed: tapping a forehand produces a
// flatter shorter return; holding for the optimal window produces a deep clear.
const forehandAt=power=>{const start={x:.8,y:2.1,z:3.5},p=planShot({start,side:1,shot:'clear',stroke:'forehand',serve:false,quality:1,power,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:0,random:()=>.5}),f={a:start,b:p.velocity.landing,...p.velocity,duration:p.duration};return {depth:Math.abs(f.b.z),cross:netCrossingPosition(f).p.y,peak:Math.max(...Array.from({length:61},(_,i)=>samplePosition(f,i/60).y)),f};};
const tap=forehandAt(.32),hold=forehandAt(.72),over=forehandAt(.92);
assert(tap.cross>1.55&&tap.cross<2.1);
assert(hold.depth-tap.depth>2.5&&hold.peak-tap.peak>2);
assert(!legalLandingPure(over.f,'singles'),'overcharged return can go long');
console.log('FOREHAND TAP / HOLD PASS',{tapDepth:tap.depth,holdDepth:hold.depth,tapNet:tap.cross,holdApex:hold.peak});
