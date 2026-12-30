import assert from 'node:assert/strict';
import {resolveSwipeStroke,swipeFastAttack} from '../assets/swipe-intent.mjs';
import {sampleBackhandSmashDrive} from '../assets/badminton-kinetics.js';
import {sampleBackhandPivotFoot} from '../server/footwork-visual.js';
import {solveTrajectory,solveBackhandSmash,netCrossingPosition,legalLandingPure,velocityAtPosition} from '../server/shuttle-physics.js';
import {impactSpec,renderImpactNoise} from '../arena-impact-fx.mjs';
import {localStrokeCost,highBackhandContact,withinPhysicalReach,planInterception} from '../server/match-rules.js';

const motion={distance:150,travelMs:650,moves:8,width:844,height:390};
assert.equal(swipeFastAttack(motion),false,'long slow motion is not a smash flick');
assert.equal(swipeFastAttack({...motion,travelMs:90}),true);
assert.equal(swipeFastAttack({...motion,travelMs:1500,moves:1}),true,'a hold after a fast one-event flick is not slow travel');
for(const gesture of ['smash','drive','backhand']){
 const context={height:2.20,depth:3.2,lateral:-.22,downward:true,jump:true,trickRequested:true};
 assert.equal(resolveSwipeStroke(gesture,context).technique,'backhandSmash');
 assert.ok(resolveSwipeStroke(gesture,context).backhandPriority);
 assert.equal(resolveSwipeStroke(gesture,{...context,fastAttack:false}).technique,'backhandDrop');
 assert.equal(resolveSwipeStroke(gesture,{...context,soft:true}).technique,'backhandDrop');
}
assert.equal(resolveSwipeStroke('smash',{height:2.2,depth:3.2,lateral:.22,jump:true}).technique,'jumpSmash');

// Physically plausible steep and deep backhand launches preserve exact
// reduced impulse, actual ground landing and quadratic speed decay, for
// either side and both court widths. No clean fallback for a net fault.
for(const side of [-1,1])for(const mode of ['singles','doubles']){
 for(const [y,z,tx,tz,T,minimum,maximum] of [[2.42,1.2,.8,3.4,.60,15,25],[2.352,3.536,2.099,2.960,.685,3,14.99]]){
  const a={x:-.994*side,y,z:z*side},b={x:tx*side,y:.035,z:-tz*side},ref=solveTrajectory(a,b,T);
  const target=solveBackhandSmash(a,b,T,{mode,clean:true,reference:ref}),f={a,b:target.landing,...target};
  const angle=-Math.atan2(f.vy,Math.hypot(f.vx,f.vz))*180/Math.PI,ratio=Math.hypot(f.vx,f.vy,f.vz)/Math.hypot(ref.vx,ref.vy,ref.vz),cross=netCrossingPosition(f);
  assert.ok(Math.abs(ratio-.875)<1e-10,'matched forehand reference impulse');
  assert.ok(angle>=minimum-.000001&&angle<=maximum+.000001,JSON.stringify({angle,minimum,maximum,side,mode}));
  assert.ok(cross?.p.y>1.57&&legalLandingPure(f,mode),JSON.stringify({mode,side,angle,cross,landing:f.b}));
  const mid=velocityAtPosition(f,.40);assert.ok(Math.hypot(mid.x,mid.y,mid.z)<Math.hypot(f.vx,f.vy,f.vz),'aerodynamic deceleration');
  console.log('V79 BACKHAND FLIGHT',mode,side,{angle,ratio,net:cross.p.y,landing:f.b});
 }
}

const load=sampleBackhandSmashDrive({remaining:.22}),rise=sampleBackhandSmashDrive({remaining:0}),impact=sampleBackhandSmashDrive({impact:true});
assert.ok(load.height<-.03&&load.hipPitch>.08&&rise.height>.03&&rise.hipPitch<0,'load to grounded extension');
assert.ok(Math.abs(rise.height-impact.height)<1e-10);
assert.deepEqual(sampleBackhandSmashDrive({swinging:true,swingAge:.36}),{height:0,hipPitch:0,chestPitch:0});
let prev=sampleBackhandSmashDrive({remaining:.42});
for(let i=1;i<=60;i++){const p=sampleBackhandSmashDrive({remaining:.42*(1-i/60)});assert.ok(Math.abs(p.height-prev.height)<.005);prev=p;}

// The crossover can continue a genuine right-foot swing after slowing;
// the left remains locked, and the foot has planted before contact.
for(const sign of [-1,1]){
 const feet=[{position:{x:-.24*sign,y:.13,z:.06*sign},swing:false,footYaw:sign===1?Math.PI:0},{position:{x:.24*sign,y:.16,z:-.06*sign},swing:true,footYaw:sign===1?-Math.PI+.04:.04}];
 const anchor={...feet[0].position};let state=null,targets=feet;
 for(let i=0;i<11;i++){const result=sampleBackhandPivotFoot(targets,state,{active:true,remaining:.19-i/60,speed:.7,x:0,z:0,yaw:sign===1?0:Math.PI,dt:1/60});state=result.state;targets=result.targets;assert.ok(targets);assert.deepEqual(targets[0].position,anchor);}
 assert.equal(targets[1].swing,false);assert.ok(targets[1].position.x*sign<-.10&&targets[1].position.z*sign>.24);
}
// No extra physical reach granted when fatigue or the planned ball makes
// a backhand stance impossible.
for(const side of [-1,1]){
 const actor={x:.75*side,z:3*side,side},a={x:-.9*side,y:1.2,z:-3.5*side},b={x:-.8*side,y:.035,z:4.5*side},T=2.2,v=solveTrajectory(a,b,T),f={a,b:v.landing,...v,duration:T};
 const cfg={contact:2.39,speed:5.85,reachScale:1};
 const plan=planInterception(actor,f,{mode:'singles',cfg,manual:false,reaction:.14,backhandStance:true});
 assert.ok(withinPhysicalReach({...actor,x:plan.zone.x,z:plan.zone.z},plan.c,cfg.contact));
 if(highBackhandContact((plan.c.x-plan.zone.x)*side,plan.c.y))assert.ok(plan.slack>=.12);
}
assert.ok(localStrokeCost('smash',.58,'backhandSmash')>localStrokeCost('smash',.58,'smash'));
for(const side of [0,1]){
 const fore=impactSpec('shot',{stroke:'smash',speed:180,side},80),bh=impactSpec('shot',{stroke:'backhandSmash',speed:180,side},80);
 assert.ok(bh.attack<fore.attack&&bh.resonance>fore.resonance&&bh.duration<fore.duration);
 const wave=renderImpactNoise(bh,48000,7);assert.ok(wave.every(x=>Number.isFinite(x)&&Math.abs(x)<=.9)&&wave.some(x=>Math.abs(x)>.1));
 assert.equal(impactSpec('shot',{stroke:'backhandSmash',speed:180,side},0),null);
}
console.log('V79 BACKHAND UPGRADE PASS: trigger priority, real drag, mirrored planted extension, fatigue and impact');
