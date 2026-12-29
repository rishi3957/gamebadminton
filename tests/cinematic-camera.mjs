import assert from 'node:assert/strict';
import {cameraRetreat,easeRetreat,highClearFov,heavySmashCue,winningOpportunity,provablyUnreachable,eligibleImpactSlowMotion,slowClockStep} from '../assets/cinematic-camera.mjs';
const rnd=(()=>{let s=1234567;return()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296})();
let cases=0;
for(const aspect of [.46,.65,.8,1,1.33,1.8,2.1,2.6])for(const fov of [39,46,52,64])for(let i=0;i<500;i++){
 const points=Array.from({length:5},()=>({x:(rnd()-.5)*15,y:(rnd()-.5)*14,z:(rnd()-.75)*22,radius:rnd()*.25}));
 const d=cameraRetreat(points,{aspect,fov});const t=Math.tan(fov*Math.PI/360);
 for(const p of points){assert.ok(-p.z+d-p.radius>=.25-1e-8);assert.ok((Math.abs(p.x)+p.radius)/((-p.z+d-p.radius)*t*aspect)<=.78+1e-10);assert.ok((Math.abs(p.y)+p.radius)/((-p.z+d-p.radius)*t)<=.78+1e-10);cases++;}
}
assert.equal(easeRetreat(0,4,.016),4);assert.ok(easeRetreat(4,0,.016)<4);assert.equal(easeRetreat(4,0,.016,true),0);
assert.equal(highClearFov({height:2.8}),0);assert.equal(highClearFov({height:5.4}),3.8);assert.equal(highClearFov({height:5.4,enabled:false}),0);
let maxZoom=0,maxPitch=0;
for(let j=0;j<=160;j++){const q=heavySmashCue({shot:'smash',side:0,speed:300,power:1,elapsed:j/1000});maxZoom=Math.max(maxZoom,q.zoom);maxPitch=Math.max(maxPitch,Math.abs(q.pitch));}
assert.ok(maxZoom>=1.02&&maxZoom<1.03);assert.ok(maxPitch<.0044);
for(const change of [{serve:true},{side:1},{shot:'clear'},{speed:219},{power:.67},{elapsed:.17},{reduced:true},{enabled:false}])assert.deepEqual(heavySmashCue({shot:'smash',side:0,speed:300,power:1,elapsed:.07,...change}),{zoom:1,pitch:0});
const rule=(p,s,t)=>p[s]>=(t===21?30:t+4)||(p[s]>=t&&p[s]-p[1-s]>=2);
assert.ok(winningOpportunity({points:[20,18],side:0,target:21,isGameWon:rule}));assert.ok(!winningOpportunity({points:[20,20],side:0,target:21,isGameWon:rule}));assert.ok(winningOpportunity({points:[29,29],side:0,target:21,isGameWon:rule}));
const proof={receivers:[{x:0,z:-6,maxSpeed:14}],marker:{x:2,z:-1},remaining:.25};
assert.ok(provablyUnreachable(proof));assert.ok(!provablyUnreachable({...proof,remaining:.5}));assert.ok(!provablyUnreachable({...proof,receivers:[...proof.receivers,{x:2,z:-2,maxSpeed:5}]}));assert.ok(!provablyUnreachable({...proof,receivers:[]}));
const slow={mode:'singles',side:0,legal:true,netClear:true,opportunity:true,unreachable:true};
assert.ok(eligibleImpactSlowMotion(slow));for(const change of [{side:1},{network:true},{mode:'practice'},{mode:'doubles'},{serve:true},{legal:false},{netClear:false},{opportunity:false},{unreachable:false},{reduced:true}])assert.ok(!eligibleImpactSlowMotion({...slow,...change}));
for(const step of [1/120,1/60,1/30,.1,.17,.51,1]){let remaining=.6,sim=0,wall=0;while(wall<1-1e-9){const dt=Math.min(step,1-wall),q=slowClockStep(remaining,dt);remaining=q.remaining;sim+=q.simulation;wall+=dt;}assert.ok(Math.abs(sim-.55)<1e-10);assert.ok(remaining<1e-10);}
assert.deepEqual(slowClockStep(.4,.08,{active:false}),{remaining:0,simulation:.08,slowWall:0});
console.log('Cinematic camera fit '+cases+' point validations, heavy smash and exact .25x/.6s slow window pass');
