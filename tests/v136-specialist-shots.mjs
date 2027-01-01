import assert from 'node:assert/strict';
import {rallyContactContext,contextualRallyStroke,swipeSpeedBand,spinNetWobble,rallyStrokeDurationScale,rallyStrokeEnergyScale,RALLY_LABELS,rallyTargetDepth,rallyTargetZone} from '../server/rally-context.mjs';
import {resolveSwipeStroke} from '../assets/swipe-intent.mjs';
import {swipeLength,swipePower} from '../assets/swipe-shot.mjs';
import {swipeTrailLift} from '../assets/swipe-style.mjs';
import {planShot} from '../server/match-rules.js';
import {netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';
const W=390,H=844,dead=W*.028,full=W*.55,px=l=>dead+l*(full-dead);
const play=({side=1,hand=.43,depth=3.15,height=2.35,type='smash',length=.58,velocity=1.48,shot='clear',jump=false,reach=null,forward=.3}={})=>{
 const ball={x:hand*side,y:height,z:depth*side},actor={x:0,z:(depth+forward)*side,side},ctx=rallyContactContext({actor,ball,incoming:{vx:0,vy:-2,vz:shot==='smash'?14:4},incomingShot:shot,jump,reach});
 const base=resolveSwipeStroke(type,{height,depth,lateral:hand,velocity,length,jump}),r=contextualRallyStroke(base,{type,velocity,length},ctx);
 const power=swipePower(px(length),{width:W,height:H,velocity});
 const p=planShot({start:ball,side,shot:r.shot,stroke:r.technique,quality:1,power,controlled:true,aim:1,energy:100,difficulty:1,mode:'singles',from:side===1?0:1,swipeAim:0,poweredSwipe:true,swipeLength:length,rallyProfile:r.profile,random:()=>.5});
 const f={a:ball,b:p.velocity.landing,...p.velocity,duration:p.duration};
 return {...r,power,speed:Math.hypot(f.vx,f.vy,f.vz),depth:-f.b.z*side,net:netCrossingPosition(f)?.p.y,legal:legalLandingPure(f,'singles'),cost:100-p.nextEnergy};
};
assert.deepEqual([.35,.85,1.48,2.5].map(swipeSpeedBand),['slow','controlled','fast','very-fast']);
for(const side of [1,-1])for(const hand of [.43,-.43]){
 let a=play({side,hand}),b=play({side,hand,velocity:2.8});
 assert.ok(a.variant.endsWith('HalfSmash')&&b.variant.endsWith('Smash')&&!b.variant.includes('Half'),JSON.stringify({a,b}));
 assert.ok(b.speed>a.speed*1.18&&b.power>a.power&&b.cost>a.cost,JSON.stringify({a,b}));
 assert.ok(a.net>1.55&&b.net>1.55&&a.legal&&b.legal,JSON.stringify({a,b}));
 console.log('HALF VS FULL',side,hand,a.variant,a.speed.toFixed(1),b.variant,b.speed.toFixed(1));
 a=play({side,hand,height:1.68,type:'drive',length:.52});b=play({side,hand,height:1.68,type:'drive',length:.52,velocity:2.8});
 assert.ok(a.variant.endsWith('Drive')&&!a.variant.includes('Power')&&b.variant.endsWith('PowerDrive')&&b.speed>a.speed,JSON.stringify({a,b}));
 a=play({side,hand,type:'forehand',length:.7});b=play({side,hand,type:'forehand',length:.7,velocity:2.8});
 assert.ok(a.variant.endsWith('AttackingClear')&&b.variant.endsWith('PunchClear')&&b.speed>a.speed,JSON.stringify({a,b}));
 const push=play({side,hand,height:1.60,depth:1.4,type:'drive',length:.35,velocity:1.48});
 const spin=play({side,hand,height:1.35,depth:1.4,type:'net',length:.17,velocity:.4});
 const normalNet=play({side,hand,height:1.35,depth:1.4,type:'forehand',length:.17,velocity:.4});
 const kill=play({side,hand,height:2.05,depth:1.15,type:'smash',length:.25,velocity:2.8});
 assert.ok(push.variant.endsWith('Push')&&push.shot==='drive'&&spin.variant.endsWith('SpinningNet')&&spin.shot==='net'&&normalNet.variant.endsWith('Net')&&!normalNet.variant.includes('Spinning'),JSON.stringify({push,spin,normalNet}));
 assert.ok(push.depth>spin.depth&&kill.variant.endsWith('NetKill'),JSON.stringify({push,spin,kill}));
 assert.ok(play({side,hand,height:1.1,depth:3,type:'smash',velocity:3,length:.7}).shot!=='smash');
 assert.ok(play({side,hand,height:1.0,depth:1.4,type:'forehand',velocity:3,length:.7,reach:'dive'}).variant.endsWith('DiveLift'));
}
assert.ok(rallyStrokeDurationScale('halfSmash')<1&&rallyStrokeEnergyScale('halfSmash')<1);
assert.ok(Math.hypot(...Object.values(spinNetWobble(.12)))>Math.hypot(...Object.values(spinNetWobble(.9))));
assert.equal(swipeTrailLift([[50,300],[62,280]],390,844),136.5);
assert.equal(swipeTrailLift([[50,30],[62,12]],390,844),6);
assert.equal(Object.keys(RALLY_LABELS).length,54);
const power=(l,v)=>swipePower(px(l),{width:W,height:H,velocity:v});
// Short fast flicks must not immediately saturate power. At fixed
// length, speed remains monotonic; at fixed speed, length does too.
assert.ok(power(.13,6)<.66&&power(.8,2.8)>power(.8,1.48)+.15&&power(1,6)>.99);
for(const v of [.35,1.48,2.8,6]){let prior=0;for(let l=0;l<=1;l+=.01){const p=power(l,v);assert.ok(p>=prior-1e-9);prior=p;}}
for(const l of [.13,.45,.8,1]){let prior=0;for(let v=0;v<=8;v+=.05){const p=power(l,v);assert.ok(p>=prior-1e-9);prior=p;}}
assert.equal(rallyTargetZone(rallyTargetDepth(.15,1.4)), 'front');
assert.equal(rallyTargetZone(rallyTargetDepth(.55,3.8)), 'mid');
assert.equal(rallyTargetZone(rallyTargetDepth(.85,5)), 'rear');
assert.equal(rallyTargetZone(rallyTargetDepth(1.1,6.7)), 'over');
for(const type of ['forehand','smash','drive','backhand','drop','net'])for(const velocity of [.35,1.48,3]){
 const r=play({type,velocity,length:.55});assert.ok(r.depth<4.46,JSON.stringify({type,velocity,r}));
}
console.log('V136 TARGET CALIBRATION', [.13,.45,.8,1].map(l=>[l,...[.35,1.48,2.8,6].map(v=>Math.round(power(l,v)*100))]));
console.log('V136 SPECIALIST PASS: same contact and gesture, fast vs very fast, both hands and court ends, distinct flight/energy, push/spin/kill, raised trail');
