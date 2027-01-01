import assert from 'node:assert/strict';
import {RALLY_LABELS,rallyContactContext,contextualRallyStroke,rallyTacticBias} from '../server/rally-context.mjs';
import {resolveSwipeStroke} from '../assets/swipe-intent.mjs';
import {planShot,chooseSmartButton} from '../server/match-rules.js';
import {netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
import {createRequire} from 'node:module';
const {sanitizeArenaInput}=createRequire(import.meta.url)('../multiplayer.js');
function evaluate({side=1,x=.4,y=1.64,z=3.1,forward=.35,incomingShot='clear',incoming={vx:0,vy:-2,vz:5},playerVelocity={},type='drive',length=.38,velocity=1.5,reach=null,jump=false,button=null}={}){
 const ball={x:x*side,y,z:z*side},actor={x:0,z:(z+forward)*side,side},ctx=rallyContactContext({actor,ball,incoming:{vx:incoming.vx*side,vy:incoming.vy,vz:incoming.vz*side},incomingShot,playerVelocity,reach,jump});
 const gesture={type,length,velocity,button},base=button?chooseSmartButton(button,{height:y,depth:z,lateral:x,jump}):resolveSwipeStroke(type,{height:y,depth:z,lateral:x,length,velocity,jump});
 return {ctx,r:contextualRallyStroke(base,gesture,ctx),ball,actor,gesture};
}
for(const side of [1,-1]){
 const noPressure=evaluate({side}),incoming={vx:0,vy:-4,vz:14},pressure=evaluate({side,incomingShot:'smash',incoming});
 assert.equal(noPressure.r.variant,'forehandDrive');assert.equal(pressure.r.variant,'forehandCounterDrive');
 const soft={side,type:'drive',length:.16,velocity:.4},softNormal=evaluate(soft),softPressure=evaluate({...soft,incomingShot:'smash',incoming});
 assert.equal(softNormal.r.variant,'forehandLowDrop');assert.equal(softPressure.r.variant,'forehandBlock');
 const lift=evaluate({side,y:1.18,type:'forehand',length:.72,velocity:.8,incomingShot:'smash',incoming});assert.equal(lift.r.variant,'forehandLift');
 const kill=evaluate({side,y:1.94,z:1.18,type:'smash',length:.28,velocity:2.2});assert.equal(kill.r.variant,'forehandNetKill');assert.equal(kill.r.technique,'drive');
 assert.notEqual(evaluate({side,y:1.94,z:3.5,type:'smash',length:.28,velocity:2.2}).r.variant,kill.r.variant);
 assert.notEqual(evaluate({side,y:1.94,z:1.18,forward:-.45,type:'smash',length:.28,velocity:2.2}).r.variant,kill.r.variant);
 const bh=evaluate({side,y:2.16,z:5,x:-.48,type:'smash',length:.6,velocity:2.5});assert.equal(bh.r.variant,'rearBackhandSmash');
 assert.equal(evaluate({side,y:2.35,z:3.2,type:'smash',length:.6,velocity:2.5,jump:true}).r.variant,'jumpSmash');
 assert.equal(evaluate({side,x:.4,type:'backhand',y:2.25,length:.75,velocity:.6}).r.variant,'forehandClear','direction must not force the wrong hand');
 for(const reach of ['lunge','dive'])for(const hand of [-.45,.45]){
  const s=evaluate({side,x:hand,y:1.02,z:1.8,type:'net',length:.18,velocity:.4,reach}),l=evaluate({side,x:hand,y:1.02,z:1.8,type:'forehand',length:.7,velocity:1.4,reach});
  assert.ok(s.r.variant.endsWith('Block')&&l.r.variant.endsWith('Lift'));assert.equal(l.r.shot,'clear');assert.equal(s.r.technique,l.r.technique);assert.equal(l.ctx.reach,reach);
 }
 assert.equal(evaluate({side,y:1.35,button:'defend',incomingShot:'smash',incoming}).r.profile,'lift');
 assert.ok(rallyTacticBias('clear',pressure.ctx)>rallyTacticBias('smash',pressure.ctx));
}
// Every advertised named variation must be reachable with a real context
// and the same canonical shot/animation/physics interfaces used by play.
const seen=new Map();
for(const x of [-.7,.4])for(const z of [1.45,2.8,5])for(const y of [.95,1.4,1.70,2.1,2.55])for(const forward of [-.45,.2,.8])for(const incomingShot of ['clear','drive','smash','drop'])for(const type of ['forehand','backhand','smash','drive','net','drop'])for(const length of [.14,.21,.34,.65,.93])for(const velocity of [.35,1,1.5,2.5])for(const reach of [null,'lunge','dive'])for(const jump of [false,true]){
 const candidate=evaluate({x,y,z,forward,incomingShot,type,length,velocity,reach,jump,incoming:{vx:0,vy:-2,vz:incomingShot==='smash'?15:incomingShot==='drive'?11:4}});
 if(!seen.has(candidate.r.variant))seen.set(candidate.r.variant,candidate);
}
assert.deepEqual([...seen.keys()].sort(),Object.keys(RALLY_LABELS).sort());
for(const [name,{r,ball,gesture}] of seen){
 const args={start:ball,side:1,shot:r.shot,stroke:r.technique,quality:1,power:.64,tactical:null,aim:1,controlled:true,jumping:!!r.technique.includes('jump'),energy:100,difficulty:1,mode:'singles',from:0,swipeAim:0,poweredSwipe:true,swipeLength:gesture.length,rallyProfile:r.profile,localFatigue:true,random:()=>.5};
 const p=planShot(args),f={a:ball,b:p.velocity.landing,...p.velocity,duration:p.duration};
 assert.ok([p.duration,f.vx,f.vy,f.vz,f.b.x,f.b.y,f.b.z].every(Number.isFinite),name);
 assert.ok(p.duration>0&&p.duration<5.1&&Math.abs(f.b.y-.035)<.02,name);
 assert.ok(sanitizeArenaInput({action:'shot',shot:r.shot,technique:r.technique,power:.64,swipe:{type:gesture.type,velocity:gesture.velocity,aim:0,length:gesture.length}}),name);
}
// Representative net kill should be downward and land on the opponent's
// side, not become an ordinary deep smash.
const k=evaluate({y:2.10,z:1.15,type:'smash',length:.25,velocity:2.5});
const p=planShot({start:k.ball,side:1,shot:k.r.shot,stroke:k.r.technique,quality:1,power:.8,controlled:true,aim:1,energy:100,difficulty:1,mode:'singles',from:0,swipeAim:0,poweredSwipe:true,swipeLength:.25,rallyProfile:k.r.profile,random:()=>.5});
const f={a:k.ball,b:p.velocity.landing,...p.velocity,duration:p.duration};
assert.ok(f.vy<0&&-f.b.z<3&&legalLandingPure(f,'singles')&&netCrossingPosition(f).p.y>1.55,JSON.stringify({r:k.r,landing:f.b,vy:f.vy}));
assert.equal(sanitizeArenaInput({action:'shot',shot:'clear',power:.6,smart:'defend'}).smart,'defend');
assert.equal(sanitizeArenaInput({action:'shot',shot:'clear',power:.6,smart:'invalid'}).smart,undefined);
console.log('V135 CONTEXT PASS:',seen.size,'named reachable variations, actual drag trajectories, mirrored court, pressure, reach, net kill, hands and host smart intent');
