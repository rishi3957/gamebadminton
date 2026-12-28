import assert from 'node:assert/strict';
import {athleticStance,visualSplitTargets,sampleVisualSplit} from '../server/footwork-visual.js';
const input={x:.12,z:3.4,yaw:.27,speed:0,ground:.130,serving:false,swinging:false};
const feet=()=>[-1,1].map(side=>{const p=athleticStance({...input,side});return {position:p,from:p,target:p,swing:false,lastRoot:{x:input.x,z:input.z}};});
const span=p=>Math.hypot(p[0].position.x-p[1].position.x,p[0].position.z-p[1].position.z);
let old=feet(),state=null,targets=old,peak=0,bodyMin=0,bodyMax=0,air=0,maxSpread=0,locks=0;
for(let i=0;i<=36;i++){
 const r=visualSplitTargets(targets,state,{...input,remaining:.36-i*.01});state=r.state;assert.ok(r.targets,'maintains explicit visual support through landing');
 if(r.targets.every(f=>f.swing))air++;
 peak=Math.max(peak,Math.min(...r.targets.map(f=>f.position.y-.130)));bodyMin=Math.min(bodyMin,r.body);bodyMax=Math.max(bodyMax,r.body);maxSpread=Math.max(maxSpread,span(r.targets));
 if(i>0)for(let j=0;j<2;j++)if(!targets[j].swing&&!r.targets[j].swing){assert.deepEqual(r.targets[j].position,targets[j].position);locks++;}targets=r.targets;
}
assert.ok(peak>=.06&&peak<=.065);assert.ok(maxSpread-span(old)>.15);assert.ok(bodyMin<-.05&&bodyMax>.06);assert.ok(air>=17&&locks>=20);assert.equal(state,null);
const repeated=visualSplitTargets(targets,null,{...input,remaining:.36});assert.ok(repeated.state);assert.ok(span(repeated.state.target.map(position=>({position})))<=maxSpread+1e-8,'repeated split does not grow width indefinitely');
const refused=['serving','swinging'].map(k=>visualSplitTargets(feet(),null,{...input,[k]:true,remaining:.36}));assert.ok(refused.every(x=>!x.state&&!x.targets));assert.equal(visualSplitTargets(feet(),null,{...input,speed:1,remaining:.36}).targets,null);
const start=visualSplitTargets(feet(),null,{...input,remaining:.36}),apex=visualSplitTargets(start.targets,start.state,{...input,remaining:.20});assert.ok(apex.targets.every(f=>f.swing));const interrupt=visualSplitTargets(apex.targets,apex.state,{...input,speed:1.4,remaining:.19});assert.ok(interrupt.targets.every(f=>!f.swing&&f.position.y===.130));for(let j=0;j<2;j++){assert.equal(interrupt.targets[j].position.x,apex.targets[j].position.x);assert.equal(interrupt.targets[j].position.z,apex.targets[j].position.z);}assert.equal(interrupt.state,null);
console.log('VISUAL SPLIT PASS',{peak,bodyMin,bodyMax,spreadIncrease:maxSpread-span(old),air,locks});
