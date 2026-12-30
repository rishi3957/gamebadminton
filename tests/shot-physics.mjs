import assert from 'node:assert/strict';
import {planShot,contactHeight,withinPhysicalReach,contactEligible,GROUND_CONTACT_HEIGHT} from '../server/match-rules.js';
import {samplePosition,netCrossingPosition,legalLandingPure,landingFaultReason} from '../server/shuttle-physics.js';
const profiles=[['shortServe','drop',true,1.15,2.2],['flickServe','clear',true,1.15,2.2],['clear','clear',false,2.1,3.5],['forehand','clear',false,2.1,3.5],['backhand','clear',false,2.1,3.5],['drop','drop',false,2.55,3.1],['net','net',false,1.55,1.4],['drive','drive',false,1.85,2.4],['smash','smash',false,2.9,3.5],['jumpSmash','smash',false,3.1,3.5],['backhandSmash','smash',false,2.9,3.5],['backhandDrop','drop',false,2.55,3.1],['lungeNet','net',false,1.4,1.4],['diveNet','net',false,1.15,1.1]];
let maximumError=0,total=0,netFaults=0,out=0;const base={};
for(const [stroke,shot,serve,y,z] of profiles)for(const mode of ['singles','doubles'])for(const side of [-1,1])for(const power of [.45,.58,.72,.92])for(const quality of [.6,1])for(const r of [.15,.5,.85]){
 const a={x:.8*side,y,z:z*side},p=planShot({start:a,side,shot,stroke,serve,quality,power,aim:1,controlled:true,jumping:stroke==='jumpSmash',energy:100,difficulty:1,mode,from:side===1?0:1,random:()=>r}),f={a,b:p.velocity.landing,...p.velocity,duration:p.duration,serve,serviceLegal:true};
 const error=Math.hypot(f.b.x-p.intended.x,f.b.y-p.intended.y,f.b.z-p.intended.z);if(stroke!=='backhandSmash'){assert(error<.012,`${stroke}: target convergence ${error}`);maximumError=Math.max(maximumError,error);}else{assert(f.vy<=0,'backhand smash never rises at launch');const baseline=planShot({start:a,side,shot,stroke:'smash',serve,quality,power,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode,from:side===1?0:1,random:()=>r});assert.ok(Math.abs(Math.hypot(f.vx,f.vy,f.vz)/Math.hypot(baseline.velocity.vx,baseline.velocity.vy,baseline.velocity.vz)-.875)<1e-8);}total++;
 const cross=netCrossingPosition(f),landing=samplePosition(f,1),launch=samplePosition(f,0);assert(stroke==='backhandSmash'&&!cross||cross&&Math.abs(cross.p.z)<.0002);assert(Math.hypot(launch.x-a.x,launch.y-a.y,launch.z-a.z)<.00001);assert(Math.hypot(landing.x-f.b.x,landing.y-f.b.y,landing.z-f.b.z)<.00001);
 let peak=0;for(let i=0;i<=60;i++){const q=samplePosition(f,i/60);assert(Number.isFinite(q.x)&&Number.isFinite(q.y)&&Number.isFinite(q.z));assert(q.y>=-.015);peak=Math.max(peak,q.y);}
 const speed=3.6*Math.hypot(f.vx,f.vy,f.vz);if(!cross||cross.p.y<1.52)netFaults++;if(!legalLandingPure(f,mode))out++;
 if(serve){assert(legalLandingPure(f,mode));assert(cross.p.y>1.55);if(stroke==='shortServe')assert(cross.p.y<1.70,'low serve hugs the tape');}
 if(mode==='singles'&&side===1&&power===.58&&quality===1&&r===.5)base[stroke]={peak,speed,duration:p.duration,depth:Math.abs(f.b.z),cross:cross?.p.y};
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


// The court is two distinct halves. Own-half or on-net-plane landing
// fails regardless of the hitter's side or singles/doubles width.
for(const mode of ['singles','doubles'])for(const side of [-1,1]){
 const start={x:.4*side,y:1.5,z:1.1*side};
 const params={start,side,shot:'net',stroke:'net',serve:false,quality:1,power:.06,aim:1,controlled:true,jumping:false,energy:0,difficulty:1,mode,from:side===1?0:1,random:()=>0};
 const q=planShot(params),f={a:start,b:q.velocity.landing,...q.velocity,duration:q.duration,serve:false};
 assert(f.b.z*side>0&&netCrossingPosition(f)===null,'fixture never crosses net');
 assert(!legalLandingPure(f,mode)&&landingFaultReason(f)==='NET FAULT');
 assert(!legalLandingPure({...f,b:{...f.b,z:0}},mode),'landing on net plane is not opponent-half');
 for(const [shot,stroke,serve,y,depth] of [['net','net',false,1.55,1.4],['clear','clear',false,2.1,3.5],['drop','shortServe',true,1.15,2.2]]){
  const a={x:.8*side,y,z:depth*side};
  const v=planShot({...params,start:a,shot,stroke,serve,power:.58,energy:100,random:()=>.5});
  const positive={a,b:v.velocity.landing,...v.velocity,duration:v.duration,serve,serviceLegal:true};
  assert(positive.b.z*side<0&&legalLandingPure(positive,mode),'legal opponent-half '+stroke);
  assert(netCrossingPosition(positive)?.p.y>1.55,'positive control clears net: '+stroke);
 }
 assert(landingFaultReason({...f,b:{...f.b,z:-side*4,x:8}})==='OUT','wide opponent-half shot remains out');
 assert(landingFaultReason({...f,serve:true,b:{...f.b,z:-side*1}})==='SERVICE FAULT','short serve remains service fault');
}
console.log('OWN HALF LANDING RULE PASS: both sides, both formats, net-plane, net/clear/serve controls');

// V78 identical power/height/aim comparator, including AI and both sides.
// High frontcourt contacts can be steep; low rear-court contacts cannot
// cross the tape at that angle without inventing lift.
for(const controlled of [false,true])for(const side of [-1,1]){
 const opts={side,shot:'smash',serve:false,quality:.98,power:.66,aim:side,controlled,jumping:false,energy:100,difficulty:3,mode:'singles',from:side===1?0:1,localFatigue:true,random:()=>.5};
 const start={x:-side*.33,y:2.42,z:side*1.2},fh=planShot({...opts,start,stroke:'smash'}),bh=planShot({...opts,start,stroke:'backhandSmash'}),f={a:start,b:bh.velocity.landing,...bh.velocity,duration:bh.duration};
 const speed=v=>Math.hypot(v.vx,v.vy,v.vz),angle=-Math.atan2(f.vy,Math.hypot(f.vx,f.vz))*180/Math.PI;
 assert.ok(Math.abs(speed(bh.velocity)/speed(fh.velocity)-.875)<1e-8);
 assert.ok(angle>=15-1e-8&&angle<=25+1e-8&&netCrossingPosition(f).p.y>1.55&&legalLandingPure(f,'singles'));
 const low={x:-side*.33,y:1.65,z:side*3.85},q=planShot({...opts,start:low,stroke:'backhandSmash'}),bad={a:low,b:q.velocity.landing,...q.velocity,duration:q.duration};
 assert.ok(bad.vy<=0&&(!netCrossingPosition(bad)||netCrossingPosition(bad).p.y<=1.55),'low deep impossible backhand has real fault rather than magic lift');
 if(controlled){const out=planShot({...opts,start:{x:-side*.33,y:2.25,z:side*2},stroke:'backhandSmash',power:1,swipeAim:side,poweredSwipe:true});assert.ok(!legalLandingPure({a:{x:-side*.33,y:2.25,z:side*2},b:out.velocity.landing,...out.velocity,duration:out.duration},'singles'));}
}
console.log('V78 BACKHAND SMASH PHYSICS PASS: both sides and roles, exact reduced impulse, feasible steep angle, low net, overpower out');
