/* Actual fixed-tick recovery fixtures, original target scheduling reproduced
 * exactly before enabling the renderer-only recovery support option.
 * Planar support uses measured hip coordinates from each recorded pose;
 * visible IK and contact accuracy require separate real WebGL regression. */
import fs from 'node:fs';
import {visualFootTarget as v48Foot,visualStrokeFootTarget as v48Stroke,athleticFootOrder as v48Order} from './fixtures/footwork-v48-reference.mjs';
import assert from 'node:assert/strict';
import {visualFootTarget,visualStrokeFootTarget,athleticFootOrder,visualPlantCompression,reachablePlantCompression} from '../server/footwork-visual.js';
const source=JSON.parse(fs.readFileSync(new URL('./fixtures/rear-stroke-recovery.json',import.meta.url)));
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
function replay(rows,recovering){let feet=rows[0].targets.map((f,i)=>{const p={x:f.position[0],y:f.position[1],z:f.position[2]};return {phase:i*.5,position:p,from:{...p},target:{...p},lastRoot:{x:rows[0].root[0],z:rows[0].root[1]},swing:false};}),maxPlanar=0,overlap=0,mismatch=0,maxErr=0,maxFootSpeed=0,plantDrift=0;
 for(const r of rows.slice(1)){if(r.dt<=0)continue;const [x,z]=r.root,[vx,vz]=r.velocity,yaw=r.yaw,support=recovering&&r.swing>0,order=(recovering?athleticFootOrder:v48Order)({vx,vz,yaw,targets:feet,recovering:support});
  for(const i of order){const prior=feet[i],input={x,z,yaw,vx,vz,dt:r.dt,side:i===0?-1:1,phase:i*.5,ground:.077,athletic:true,otherFoot:feet[1-i],recovering:support};feet[i]=(recovering?(r.swing>0?visualStrokeFootTarget:visualFootTarget):(r.swing>0?v48Stroke:v48Foot))(feet[i],input);
   const d=Math.hypot(...['x','y','z'].map(k=>feet[i].position[k]-prior.position[k]));maxFootSpeed=Math.max(maxFootSpeed,d/r.dt);if(!prior.swing&&!feet[i].swing)plantDrift=Math.max(plantDrift,d);
   const raw=r.targets[i];if(raw){const err=dist(Object.values({x:feet[i].position.x,y:feet[i].position.y,z:feet[i].position.z}),raw.position);if(err>1e-6||feet[i].swing!==raw.swing)mismatch++;maxErr=Math.max(maxErr,err);}
   if(!feet[i].swing){const h=r.hips[i];maxPlanar=Math.max(maxPlanar,Math.hypot(feet[i].position.x-h[0],feet[i].position.z-h[2]));}
  }if(feet.every(f=>f.swing))overlap++;
 }return {maxPlanar,overlap,mismatch,maxErr,maxFootSpeed,plantDrift};
}
const glb=fs.readFileSync(new URL('../assets/court-athlete.glb',import.meta.url)),asset=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12))),len=n=>Math.hypot(...asset.nodes.find(x=>x.name===n).translation)*.98,armReach=len('RightLowerArm')+len('RightHand')+.582;
for(const f of source){const old=replay(f.rows,false),candidate=replay(f.rows,true);assert.equal(old.mismatch,0,'exact previous target and swing flags reproduced');assert.equal(old.maxErr,0);assert.ok(old.maxPlanar>.52&&old.overlap>=7);assert.ok(candidate.maxPlanar<.40&&candidate.overlap===0);assert.equal(candidate.plantDrift,0);assert.ok(candidate.maxFootSpeed<17,'bounded fast game recovery step, no foot teleport');
 const plants=f.impact.feet.flatMap((foot,i)=>foot.swing?[]:[{hip:{x:f.impact.hips[i][0],y:f.impact.hips[i][1],z:f.impact.hips[i][2]},ankle:{x:foot.position[0],y:foot.position[1],z:foot.position[2]},length:len(i?'RightLowerLeg':'LeftLowerLeg')+len(i?'RightFoot':'LeftFoot')}]),need=visualPlantCompression(plants),shoulder=f.impact.shoulder.slice(),src={x:shoulder[0],y:shoulder[1],z:shoulder[2]},target={x:f.impact.target[0],y:f.impact.target[1],z:f.impact.target[2]},applied=reachablePlantCompression(need,src,target,armReach);shoulder[1]-=applied;
 assert.ok(applied>=0&&applied<=need&&need<=.09&&dist(shoulder,f.impact.target)<=armReach-.012+1e-10,'impact compression keeps actual racket chain reachable');
 const maxImpactLockError=Math.max(...plants.map(p=>Math.max(0,Math.hypot(p.hip.x-p.ankle.x,p.hip.y-applied-p.ankle.y,p.hip.z-p.ankle.z)-(p.length-.004))));
 assert.ok(maxImpactLockError<.035,'bounded flex keeps recorded plant within visible tolerance without stretching');
 console.log('GROUNDED RECOVERY TRACE',JSON.stringify({name:f.name,old,candidate,impactCompression:need,applied,maxImpactLockError,armReach,distanceAfter:dist(shoulder,f.impact.target)}));
}
// Genuine sprint is outside the recovery single-support budget. Enabling
// the visual recovery flag may not change its ordinary motion schedule.
let normal=[null,null],flagged=[null,null];for(let tick=0;tick<60;tick++){const vx=8.2,vz=-2.0,yaw=-.2,x=tick*vx/60,z=tick*vz/60;
 for(const [feet,recovering] of [[normal,false],[flagged,true]])for(const i of athleticFootOrder({vx,vz,yaw,targets:feet,recovering}))feet[i]=visualFootTarget(feet[i],{x,z,yaw,vx,vz,dt:1/60,ground:.077,athletic:true,side:i===0?-1:1,phase:i*.5,otherFoot:feet[1-i],recovering});
 assert.deepEqual(normal,flagged,'no changed sprint schedule');
}
console.log('GROUNDED RECOVERY SPRINT UNCHANGED');

import {overheadPreparationRise} from '../assets/badminton-kinetics.js';
assert.equal(overheadPreparationRise(1.5712186666666672),0,'actual long-chase overhead hold must not immediately raise pelvis');
assert.equal(overheadPreparationRise(.35),0);assert.ok(overheadPreparationRise(.2)>.5&&overheadPreparationRise(.2)<1);assert.ok(overheadPreparationRise(.08)>.999999);
console.log('OVERHEAD PREPARATION EXTENSION PASS: full height reserved for the actual final windup');
