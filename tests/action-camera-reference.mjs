import assert from 'node:assert/strict';
import {actionOrbitGoal,advanceActionOrbit,actionDepthFollow,contactBeaconHeight,landscapeSinglesFraming} from '../assets/action-camera.js';
const center=actionOrbitGoal({x:0,z:3.65});assert.equal(center,0);
const L=actionOrbitGoal({x:-2.6,z:6.55,vx:-5,targetX:-3}),R=actionOrbitGoal({x:2.6,z:6.55,vx:5,targetX:3});assert.equal(L,-R);assert.ok(R>=.33&&R<=.35);
assert.ok(actionOrbitGoal({x:2.6,z:6.55,doubles:true})<=.11);assert.ok(actionOrbitGoal({x:2.6,z:6.55,narrow:true})<=.32);assert.equal(actionOrbitGoal({x:2.6,enabled:false}),0);
let a=L,maxRate=0;for(let i=0;i<150;i++){const old=a;a=advanceActionOrbit(a,R,1/60);maxRate=Math.max(maxRate,Math.abs(a-old)*60);assert.ok(a>old&&a<=R);}assert.ok(maxRate<=.580001&&Math.abs(a-R)<.003);
assert.equal(advanceActionOrbit(0,R,1/60,true),R);
assert.ok(actionOrbitGoal({x:2.6,z:.85})>actionOrbitGoal({x:2.6,z:6.55}));
assert.ok(actionDepthFollow(.85,{portrait:true})< -1.8);assert.ok(actionDepthFollow(6.55,{portrait:true})>1.8);assert.equal(actionDepthFollow(3.65,{portrait:true}),0);
assert.equal(contactBeaconHeight({state:'out'}),0);assert.equal(contactBeaconHeight({state:'other'}),0);assert.ok(contactBeaconHeight({state:'hit',height:2.7})>contactBeaconHeight({state:'hit',height:.6}));
for(const state of ['move','wait','reach','recover','hit'])for(const height of [-2,.45,1.1,2.75,20,NaN])for(const remaining of [-1,.1,1,20,NaN]){const h=contactBeaconHeight({remaining,height,state});assert.ok(h>=.9&&h<=1.7);}
console.log('Action camera symmetrical, bounded, eased and live beacon height', {L,R,maxRate});

const wide=landscapeSinglesFraming();assert.ok(wide.radius<11.65&&wide.height<3.30&&wide.markerSafeX<.76);assert.ok(wide.markerBiasMax<1);
