import assert from 'node:assert/strict';
import {cameraRetreat,winningOpportunity,provablyUnreachable,eligibleImpactSlowMotion,slowClockStep} from '../assets/cinematic-camera.mjs';
const rnd=(()=>{let s=1234567;return()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296})();
let cases=0;
for(const aspect of [.46,.65,.8,1,1.33,1.8,2.1,2.6])for(const fov of [39,46,52,64])for(let i=0;i<500;i++){
 const points=Array.from({length:5},()=>({x:(rnd()-.5)*15,y:(rnd()-.5)*14,z:(rnd()-.75)*22,radius:rnd()*.25}));
 const d=cameraRetreat(points,{aspect,fov});const t=Math.tan(fov*Math.PI/360);
 for(const p of points){assert.ok(-p.z+d-p.radius>=.25-1e-8);assert.ok((Math.abs(p.x)+p.radius)/((-p.z+d-p.radius)*t*aspect)<=.78+1e-10);assert.ok((Math.abs(p.y)+p.radius)/((-p.z+d-p.radius)*t)<=.78+1e-10);cases++;}
}
const rule=(p,s,t)=>p[s]>=(t===21?30:t+4)||(p[s]>=t&&p[s]-p[1-s]>=2);
assert.ok(winningOpportunity({points:[20,18],side:0,target:21,isGameWon:rule}));assert.ok(!winningOpportunity({points:[20,20],side:0,target:21,isGameWon:rule}));assert.ok(winningOpportunity({points:[29,29],side:0,target:21,isGameWon:rule}));
const proof={receivers:[{x:0,z:-6,maxSpeed:14}],marker:{x:2,z:-1},remaining:.25};
assert.ok(provablyUnreachable(proof));assert.ok(!provablyUnreachable({...proof,remaining:.5}));assert.ok(!provablyUnreachable({...proof,receivers:[...proof.receivers,{x:2,z:-2,maxSpeed:5}]}));assert.ok(!provablyUnreachable({...proof,receivers:[]}));
const slow={mode:'singles',side:0,legal:true,netClear:true,opportunity:true,unreachable:true};
assert.ok(eligibleImpactSlowMotion(slow));for(const change of [{side:1},{network:true},{mode:'practice'},{mode:'doubles'},{serve:true},{legal:false},{netClear:false},{opportunity:false},{unreachable:false},{reduced:true}])assert.ok(!eligibleImpactSlowMotion({...slow,...change}));
for(const step of [1/120,1/60,1/30,.1,.17,.51,1]){let remaining=.6,sim=0,wall=0;while(wall<1-1e-9){const dt=Math.min(step,1-wall),q=slowClockStep(remaining,dt);remaining=q.remaining;sim+=q.simulation;wall+=dt;}assert.ok(Math.abs(sim-.55)<1e-10);assert.ok(remaining<1e-10);}
assert.deepEqual(slowClockStep(.4,.08,{active:false}),{remaining:0,simulation:.08,slowWall:0});
console.log('Cinematic camera fit '+cases+' point validations, winning-shot replay and exact .25x/.6s slow window pass');
