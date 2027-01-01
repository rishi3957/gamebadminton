import assert from 'node:assert/strict';
import {netExchangeContext,netEscapeDuration,netExchangeBias,netTacticalPool} from '../server/ai-net-tactics.mjs';
import {solveTrajectory,netCrossingPosition,legalLandingPure} from '../server/shuttle-physics.js';

const actor={x:.3,z:-1.8,side:-1,lastTactic:{shot:'net',x:.3,netRun:1}};
const ball={x:.2,y:.85,z:-1.05},foes=[{x:.35,z:1.45}];
const flight={shot:'net',from:0,serve:false};
const input={actor,ball,foes,flight,mode:'singles'};
const ctx=netExchangeContext(input);
assert.equal(ctx.run,2);assert.equal(ctx.openRear,true);
assert.equal(netExchangeContext({...input,foes:[{x:0,z:3.28}]}).openRear,true);
assert.equal(netExchangeContext({...input,actor:{...actor,lastTactic:null},foes:[{x:0,z:3.28}]}),null);
for(const x of [-2.3,0,2.3]){
 const duration=netEscapeDuration(ctx,x,5.85);
 assert.ok(duration>=1.25);
 const velocity=solveTrajectory(ball,{x,y:.035,z:5.85},duration);
 const f={a:ball,b:velocity.landing,...velocity,duration};
 assert.ok(netCrossingPosition(f).p.y>1.67);
 assert.ok(legalLandingPure(f,'singles'));
}
const base={x:0,z:5.85,duration:1.6,height:2.2,legal:true,aggression:.7};
assert.ok(netExchangeBias(ctx,{...base,shot:'clear'})>0);
assert.ok(netExchangeBias(ctx,{...base,shot:'net',z:1.2})<0);
assert.equal(netExchangeBias(ctx,{...base,shot:'clear',legal:false}),0);
for(const variant of [{flight:{...flight,serve:true}},{flight:{...flight,shot:'smash'}},{ball:{...ball,z:-4}},{actor:{...actor,z:-4}},{foes:[{x:0,z:4.8}]},{mode:'practice'}]){
 assert.equal(netExchangeContext({...input,...variant}),null);
}
const doubles=netExchangeContext({...input,mode:'doubles',foes:[foes[0],{x:1.3,z:5.5}]});
assert.equal(doubles.openRear,false);assert.equal(netEscapeDuration(doubles,2.3,5.85),null);
const candidates=[{shot:'drop',z:1.2,netSafe:true},{shot:'net',z:1.3,netSafe:true},{shot:'clear',z:5.8,netSafe:false},{shot:'clear',z:5.8,netSafe:true},{shot:'drive',z:4.7,netSafe:true}];
assert.deepEqual(netTacticalPool(candidates,2,ctx,.7),candidates.slice(3));
assert.deepEqual(netTacticalPool(candidates,2,ctx,.2),candidates.slice(0,2));
assert.deepEqual(netTacticalPool(candidates,2,{...ctx,run:3},.2),candidates.slice(3));
assert.deepEqual(netTacticalPool(candidates,2,doubles,.7),candidates.slice(0,2));
assert.deepEqual(netTacticalPool(candidates.slice(0,3),2,ctx,.7),candidates.slice(0,2));
const fresh=netExchangeContext({...input,actor:{...actor,lastTactic:null}});
assert.equal(fresh.run,0);
assert.equal(netExchangeBias(fresh,{...base,shot:'net',z:1.2}),0);
assert.equal(netExchangeBias(fresh,{...base,shot:'clear'}),0);
assert.deepEqual(netTacticalPool(candidates,2,fresh,.7),candidates.slice(0,2));
console.log('V136 AI net exchange: legal lift, frontcourt pressure, rear doubles coverage, safe deterministic escape pool passed');
