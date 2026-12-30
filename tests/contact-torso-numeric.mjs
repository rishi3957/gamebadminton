/* Three actual launch rows: Bob V43 adaptive 3b168a5, Arrow V44 b851c02.
 * Reconstruct the authored no-action torso from recorded actor/hip state and
 * shipped rest GLB. First assert the reconstructed shoulder matches observed
 * shoulder; then test the proposed rotation against that real world target.
 * This is numeric reconstruction, not a rendered regression or match result. */
import fs from 'node:fs';import assert from 'node:assert/strict';import * as THREE from '../three.module.min.js';
import {sampleBadmintonStroke} from '../assets/badminton-kinetics.js';import {torsoReachTurn,torsoReachLimits} from '../assets/contact-torso.js';
import {solveVisualContactChain} from '../assets/contact-chain.js';
const V=(...x)=>new THREE.Vector3(...x),Q=()=>new THREE.Quaternion(),rot=(x,y,z)=>Q().setFromEuler(new THREE.Euler(x,y,z)),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const glb=fs.readFileSync(new URL('../assets/court-athlete.glb',import.meta.url)),asset=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12))),offset=name=>V(...asset.nodes.find(x=>x.name===name).translation).multiplyScalar(.98);
function seedArm(shoulder,desired,lens,hint){let axis=desired.clone().sub(shoulder),raw=axis.length();if(raw<.0001)axis.set(0,-1,0),raw=1;axis.normalize();let d=clamp(raw,Math.abs(lens[0]-lens[1])+.008,lens[0]+lens[1]-.004),h=hint.clone().addScaledVector(axis,-hint.dot(axis));if(h.lengthSq()<1e-6)h=V(0,0,1).addScaledVector(axis,-axis.z);h.normalize();const p=(d*d+lens[0]**2-lens[1]**2)/(2*d),r=Math.sqrt(Math.max(0,lens[0]**2-p*p));return [shoulder.clone().addScaledVector(axis,p).addScaledVector(h,r),shoulder.clone().addScaledVector(axis,d)];}
const rows=JSON.parse(fs.readFileSync(process.argv[2]??new URL('./fixtures/actual-contact-edge-rows.json',import.meta.url))).rows;
// The V43 rows are immutable historical measurements. Reconstruct
// their exact original backhand release, not V80's corrected left coil.
// V80 has a separate signed live native regression for the current pose.
for(const row of rows){const d=row.diagnostics,pose=sampleBadmintonStroke({type:d.stroke,phase:'prep',t:1});if(d.stroke==='backhand')pose.twist=.10;const [vx,vz]=d.velocity,yaw=d.yaw,localX=vx*Math.cos(yaw)-vz*Math.sin(yaw),localForward=-vx*Math.sin(yaw)-vz*Math.cos(yaw),hip=V(...d.shoulderShift.hipAfter),hipQ=rot(0,Math.PI+yaw,0).multiply(rot(-pose.lean*.18-clamp(localForward*.018,-.11,.11),-pose.twist*.18-pose.hipLead,clamp(localX*.025,-.14,.14)+pose.tilt*.22));
 const spine=hip.clone().add(offset('Spine').applyQuaternion(hipQ)),spineQ=hipQ.clone().multiply(rot(-pose.lean*.42,-pose.twist*.26+pose.hipLead*.30,pose.tilt*.28));
 let chest=spine.clone().add(offset('Chest').applyQuaternion(spineQ)),chestQ=spineQ.clone().multiply(rot(-pose.lean*.58,-pose.twist*.56+pose.hipLead*.70,pose.tilt*.50));
 let shoulder=chest.clone().add(offset('RightUpperArm').applyQuaternion(chestQ));const observed=V(...row.shoulder),target=V(...row.target),original=shoulder.distanceTo(target),given=d.chain.distanceToTarget,reconstructionError=shoulder.distanceTo(observed);
 assert.ok(reconstructionError<1e-8,`actual ${row.stroke} shoulder mismatch ${reconstructionError}`);
 const lens=d.chain.lens,desiredHand=V(...d.poseSeed.desiredHand),tipHint=V(...d.poseSeed.tipHint),right=V(Math.cos(yaw),0,-Math.sin(yaw)),forward=V(-Math.sin(yaw),0,-Math.cos(yaw));
 const solve=(a)=>{const high=clamp((desiredHand.y-a.y+.07)/.38,0,1),hint=right.clone().multiplyScalar(.30+.50*high).add(V(0,-.95+high*1.20,0)).lerp(right.clone().multiplyScalar(pose.elbow[0]).add(V(0,pose.elbow[1],0)).addScaledVector(forward,-pose.elbow[2]),.64),[elbow,wrist]=seedArm(a,desiredHand,lens,hint),chain=solveVisualContactChain(a,elbow,wrist,tipHint,target,lens,{capture:true});
  // Visible tip is 0.2mm shorter than the nominal model link.
  const racketTip=chain.j[3].clone().addScaledVector(chain.j[3].clone().sub(chain.j[2]).normalize(),-.0002);
  return {error:racketTip.distanceTo(target),chain,elbow,wrist,hint};
 };
 const base=solve(shoulder);assert.ok(base.hint.distanceTo(V(...d.poseSeed.elbowHint))<1e-8);assert.ok(base.elbow.distanceTo(V(...d.chain.seed[1]))<1e-8);assert.ok(base.wrist.distanceTo(V(...d.chain.seed[2]))<1e-8);assert.ok(Math.abs(base.error-row.error)<1e-8);
 const desired=d.chain.reach-.020,turns=[];
 for(const [name,maxAngle] of Object.entries(torsoReachLimits)){const pivot=name==='Spine'?spine:chest,turn=torsoReachTurn(pivot,shoulder,target,desired,maxAngle);if(!turn)continue;const rr=shoulder.distanceTo(pivot);if(name==='Spine')chest.sub(pivot).applyQuaternion(turn.rotation).add(pivot);shoulder=turn.after;assert.ok(Math.abs(shoulder.distanceTo(pivot)-rr)<1e-12);assert.ok(turn.angle<=maxAngle+1e-12);turns.push({name,angle:turn.angle,distance:turn.distance});}
 const distance=shoulder.distanceTo(target),clampBefore=Math.max(0,given-(d.chain.reach-.004)),clampAfter=Math.max(0,distance-(d.chain.reach-.004));
 const candidate=solve(shoulder),candidateError=candidate.error;
 assert.ok(distance<original);assert.ok(clampAfter<.005);assert.ok(candidateError<.014);assert.ok(candidateError<base.error/3);
 console.log(JSON.stringify({stroke:row.stroke,seq:row.seq,reconstructionError,distanceBefore:given,distanceAfter:distance,clampBefore,clampAfter,errorBefore:base.error,errorAfter:candidateError,iterations:candidate.chain.iterations,turns},null,2));
 const inside=shoulder.clone().add(V(.6,0,0));assert.equal(torsoReachTurn(spine,shoulder,inside,desired,.2),null);assert.equal(torsoReachTurn(spine,shoulder,shoulder.clone().sub(spine).multiplyScalar(4).add(spine),desired,.2),null);
}
// Geometric sweep across directions: no candidate may increase distance,
// change any rigid radius or introduce an arbitrary antipodal bend.
let seed=0xa7551;const random=()=>((seed=(seed*1664525+1013904223)>>>0)/2**32);
let adjusted=0;
for(let i=0;i<1000;i++){
 const pivot=V(0,1,0),shoulder=V(.15,.28,-.08).add(pivot),target=V(2*random()-1,2*random()-1,2*random()-1).normalize().multiplyScalar(.4+random()*1.4).add(shoulder),limit=.2,desired=1.095;
 const turn=torsoReachTurn(pivot,shoulder,target,desired,limit);if(!turn)continue;adjusted++;
 assert.ok(turn.distance<shoulder.distanceTo(target));assert.ok(turn.angle<=limit+1e-12);assert.ok(Math.abs(turn.after.distanceTo(pivot)-shoulder.distanceTo(pivot))<1e-12);
 assert.ok(turn.distance>=desired-1e-10);
}
assert.ok(adjusted>300);
console.log('CONTACT TORSO GEOMETRY PASS',adjusted,'bounded improving turns from 1000 deterministic directions');
