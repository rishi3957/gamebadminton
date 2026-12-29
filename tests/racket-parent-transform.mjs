/* Exact equivalence of the solved root-relative racket transform and
 * direct RightHand parenting under the uniform licensed athlete scale.
 * No scene renderer or gameplay changes. */
import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {chooseNativeGripRoll,GRIP_REST,sampleGripProfile} from '../assets/hand-biomechanics.js';
const V=(...a)=>new THREE.Vector3(...a),Q=()=>new THREE.Quaternion(),E=(...a)=>new THREE.Euler(...a);
const types=['ready','shortServe','flickServe','clear','drive','smash','backhand','backhandDrive','net','lungeNet'];
let maxTip=0,maxPosition=0,maxAxis=0,maxScale=0,cases=0;
for(let i=0;i<240;i++){
 const root=new THREE.Group();root.position.set(Math.sin(i)*1.7,.03,Math.cos(i*.73)*3.9);root.quaternion.setFromEuler(E(0,i*.143,0));
 const group=new THREE.Group();group.scale.setScalar(.98);group.rotation.y=Math.PI;root.add(group);
 const elbow=new THREE.Bone();elbow.position.set(.2,1.05,.12);elbow.rotation.set(Math.sin(i*.13),Math.cos(i*.17),Math.sin(i*.31));group.add(elbow);
 const hand=new THREE.Bone();hand.position.set(.16,.22,.12);elbow.add(hand);
 const desired=Q().setFromEuler(E(Math.sin(i*.45)*2.4,Math.cos(i*.22)*2.1,Math.sin(i*.37)*2.2)),shaft=V(0,1,0).applyQuaternion(desired);
 root.updateMatrixWorld(true);
 const wrist=hand.getWorldPosition(V()),origin=wrist.clone().addScaledVector(shaft,.04),forearm=wrist.clone().sub(elbow.getWorldPosition(V())).normalize();
 const grip=chooseNativeGripRoll(desired,forearm,sampleGripProfile(types[i%types.length],{impact:true}),0,1/60);
 hand.quaternion.copy(elbow.getWorldQuaternion(Q()).invert().multiply(grip.q));hand.updateMatrixWorld(true);
 const oldRacket=new THREE.Object3D(),boneRacket=new THREE.Object3D();root.add(oldRacket);hand.add(boneRacket);
 oldRacket.position.copy(root.worldToLocal(origin.clone()));oldRacket.quaternion.copy(root.getWorldQuaternion(Q()).invert().multiply(desired));oldRacket.scale.setScalar(.86);
 boneRacket.position.copy(hand.worldToLocal(origin.clone()));boneRacket.quaternion.copy(hand.getWorldQuaternion(Q()).invert().multiply(desired));const hs=hand.getWorldScale(V()),rs=root.getWorldScale(V()).multiplyScalar(.86);boneRacket.scale.set(rs.x/hs.x,rs.y/hs.y,rs.z/hs.z);root.updateMatrixWorld(true);
 assert.equal(boneRacket.parent,hand);
 const oldTip=oldRacket.localToWorld(V(0,.63,0)),newTip=boneRacket.localToWorld(V(0,.63,0)),posError=oldRacket.getWorldPosition(V()).distanceTo(boneRacket.getWorldPosition(V())),axisError=V(0,0,1).applyQuaternion(oldRacket.getWorldQuaternion(Q())).distanceTo(V(0,0,1).applyQuaternion(boneRacket.getWorldQuaternion(Q()))),scaleError=oldRacket.getWorldScale(V()).distanceTo(boneRacket.getWorldScale(V()));
 maxTip=Math.max(maxTip,oldTip.distanceTo(newTip));maxPosition=Math.max(maxPosition,posError);maxAxis=Math.max(maxAxis,axisError);maxScale=Math.max(maxScale,scaleError);cases++;
 // Relative grip quaternion is the calibrated rest frame with opposite
 // shaft roll, so rotating the hand cannot slide the handle through fingers.
 const expected=GRIP_REST.clone().multiply(Q().setFromAxisAngle(V(0,1,0),-grip.roll));
 assert.ok(boneRacket.quaternion.angleTo(expected)<1e-6);
}
assert.ok(maxTip<1e-5&&maxPosition<1e-5&&maxAxis<1e-5&&maxScale<1e-5);
console.log('RIGHT HAND PARENT TRANSFORM PASS',{cases,maxTip,maxPosition,maxAxis,maxScale});
