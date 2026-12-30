/* Original pre-match walk-out choreography. This module operates on visual
 * transforms only; it never reads or writes the authoritative match clock. */
import * as THREE from '../three.module.min.js';
export const WALKOUT_SECONDS=5.65;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),Y=V(0,1,0);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const ramp=(t,a,b)=>smooth((t-a)/(b-a));
const lerp=(a,b,t)=>a+(b-a)*t;
const yawBetween=(a,b,u)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
const toward=(a,b)=>Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]));
// Faster in the middle, a gentle start/stop so strides do not slip into
// a hard position cut. Integrate a linearly ramped velocity profile.
function travel(u,edge=.12){u=clamp(u);if(u<edge)return .5*u*u/edge/(1-edge);if(u>1-edge)return 1-.5*(1-u)**2/edge/(1-edge);return (u-.5*edge)/(1-edge);}
export function sampleWalkout(seconds,slot,service,doubles=false){
 const t=clamp(seconds,0,WALKOUT_SECONDS),side=slot%2===0?1:-1,mate=slot>=2,serviceYaw=Number.isFinite(service.yaw)?service.yaw:side===1?0:Math.PI;
 // The apron is unobstructed at x=4 m; beyond it stand the arena's rails.
 const entry=[-side*3.94,side*(mate?4.25:2.35)],pairX=doubles?(mate?1.0:-.80):0,net=[pairX,side*.76],end=[service.x,service.z];
 const wait=mate?.12:0,arrival=2.64,departure=3.43,jogEnd=5.51;
 const walkU=clamp((t-wait)/(arrival-wait)),jogU=clamp((t-departure)/(jogEnd-departure));
 const path=t<=arrival?[entry,net,travel(walkU,.13)]:t<departure?[net,net,0]:[net,end,travel(jogU,.16)];
 const position=t>=jogEnd?end.slice():[lerp(path[0][0],path[1][0],path[2]),lerp(path[0][1],path[1][1],path[2])];
 const walkYaw=toward(entry,net),jogYaw=toward(net,end),faceNet=side===1?0:Math.PI;
 let yaw=t>=jogEnd?serviceYaw:t<=arrival?yawBetween(walkYaw,faceNet,ramp(t,1.93,arrival)):t<departure?yawBetween(faceNet,jogYaw,ramp(t,3.16,departure)):yawBetween(jogYaw,serviceYaw,ramp(t,4.82,jogEnd));
 const walk=ramp(t,wait,wait+.18)*(1-ramp(t,2.32,arrival)),jog=ramp(t,departure,departure+.18)*(1-ramp(t,5.09,jogEnd)),move=walk+jog;
 const wave=(ramp(t,.12+wait,.48+wait)*(1-ramp(t,1.23+wait,1.66+wait))),nod=ramp(t,2.55,2.80)*(1-ramp(t,2.93,3.12)),tap=ramp(t,2.55,2.93)*(1-ramp(t,3.06,3.30));
 const settle=ramp(t,5.15,WALKOUT_SECONDS);
 return {t,position,yaw,side,pairX,walk,jog,move,wave,nod,tap,settle,stage:t<2.52?'entry':t<3.43?'salute':'service',path:{from:path[0],to:path[1],fraction:path[2]},gaitDistance:Math.hypot(path[1][0]-path[0][0],path[1][1]-path[0][1])*path[2],gaitYaw:t<=arrival?walkYaw:jogYaw};
}
export function walkoutCamera(seconds,gamePosition,gameLook,gameFov,aspect=2.13){
 const t=clamp(seconds,0,WALKOUT_SECONDS),entry=[-3.4,2.18,6.50],meet=[-3.90,1.93,1.26],depart=[-3.5,2.15,2.65];
 const first=ramp(t,0,2.68),second=ramp(t,2.90,3.65),last=ramp(t,3.48,WALKOUT_SECONDS);
 const pos=entry.map((v,i)=>lerp(lerp(v,meet[i],first),depart[i],second));
 const look=[lerp(-.15,0,first),lerp(.99,1.37,first),lerp(.25,0,first)];
 const fov=lerp(aspect<1.4?68:55,aspect<1.4?58:46,first);
 if(t>=WALKOUT_SECONDS)return {position:gamePosition.slice(),look:gameLook.slice(),fov:gameFov};
 return {position:pos.map((v,i)=>lerp(v,gamePosition[i],last)),look:look.map((v,i)=>lerp(v,gameLook[i],last)),fov:lerp(fov,gameFov,last)};
}
const world=o=>o.getWorldPosition(V());
function aim(bone,child,end){const a=world(bone),old=world(child).sub(a).normalize(),d=end.clone().sub(a).normalize();if(old.lengthSq()<.5||d.lengthSq()<.5)return;const w=Q().setFromUnitVectors(old,d).multiply(bone.getWorldQuaternion(Q()));bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(w));bone.updateMatrixWorld(true);}
function solve(a,b,len1,len2,hint){const axis=b.clone().sub(a),raw=axis.length();if(raw<1e-5)axis.set(0,-1,0);else axis.divideScalar(raw);const d=clamp(raw,Math.abs(len1-len2)+.006,len1+len2-.005);let normal=hint.clone().addScaledVector(axis,-hint.dot(axis));if(normal.lengthSq()<1e-5){normal=V(0,0,1).addScaledVector(axis,-axis.z);if(normal.lengthSq()<1e-5)normal=V(1,0,0).addScaledVector(axis,-axis.x);}normal.normalize();const p=(d*d+len1*len1-len2*len2)/(2*d),h=Math.sqrt(Math.max(0,len1*len1-p*p));return [a.clone().addScaledVector(axis,p).addScaledVector(normal,h),a.clone().addScaledVector(axis,d)];}
function limb(pro,upper,lower,last,target,hint){const a=pro.bones[upper],b=pro.bones[lower],c=pro.bones[last];const [joint,end]=solve(world(a),target,pro.rest[lower].position.length()*pro.scale,pro.rest[last].position.length()*pro.scale,hint);aim(a,b,joint);aim(b,c,end);return c;}
function setWorldQ(o,q){o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q));o.updateMatrixWorld(true);}
function footGuide(s,left){
 const dir=V(-Math.sin(s.gaitYaw),0,-Math.cos(s.gaitYaw)),right=V(Math.cos(s.yaw),0,-Math.sin(s.yaw));
 const root=V(s.position[0],0,s.position[1]),forward=V(-Math.sin(s.yaw),0,-Math.cos(s.yaw));
 const base=root.clone().addScaledVector(right,left?-.15:.15).addScaledVector(forward,left?.035:-.035);base.y=.13;
 if(s.move<=.001)return {target:base,pitch:0};
 const running=s.jog>s.walk,cycle=running?1.62:1.22,support=running?.47:.59,lift=running?.15:.09;
 const offset=left?0:.5,phase=s.gaitDistance/cycle+offset,k=Math.floor(phase),f=phase-k,contact=(k-offset+.5*support)*cycle;
 const u=clamp((f-support)/(1-support)),d=contact+cycle*smooth(u)-s.gaitDistance,step=base.clone().addScaledVector(dir,d);step.y+=lift*Math.sin(Math.PI*u);
 return {target:base.lerp(step,s.move),pitch:-.18*Math.sin(Math.PI*u)*s.move};
}
function orientRacket(pro,target){const hand=pro.bones.RightHand,r=pro.racket,start=world(hand),tip=r.localToWorld(V(0,.81,0));const old=tip.sub(start).normalize(),d=target.clone().sub(start).normalize();if(old.lengthSq()<.5||d.lengthSq()<.5)return;setWorldQ(hand,Q().setFromUnitVectors(old,d).multiply(hand.getWorldQuaternion(Q())));}
// Store exact runtime visual rotations before taking over; no updateProAthlete,
// gameplay IK counters, locomotion state, RNG, or foot locks are touched.
export function rememberWalkout(actor){const pro=actor.pro;return {
 transforms:[actor.root,actor.shadow,pro.group,pro.racket,...Object.values(pro.bones)].map(o=>({o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone(),e:o===actor.root||o===pro.group?o.rotation.clone():null})),
 ready:Object.fromEntries(Object.entries(pro.bones).map(([n,o])=>[n,{p:o.position.clone(),q:o.quaternion.clone()}])),
 handShape:pro.handMorph?.morphTargetInfluences?.slice()??null
};}
export function restoreWalkout(actor,saved){for(const {o,p,q,s,e} of saved.transforms){o.position.copy(p);if(e)o.rotation.copy(e);else o.quaternion.copy(q);o.scale.copy(s);}if(saved.handShape&&actor.pro.handMorph?.morphTargetInfluences)for(let i=0;i<saved.handShape.length;i++)actor.pro.handMorph.morphTargetInfluences[i]=saved.handShape[i];actor.root.updateMatrixWorld(true);}
export function poseWalkout(actor,s,saved){
 const pro=actor.pro,b=pro.bones,root=actor.root,ready=saved.ready;
 root.position.set(s.position[0],0,s.position[1]);root.rotation.set(0,s.yaw,0);actor.shadow.position.x=s.position[0];actor.shadow.position.z=s.position[1];
 pro.group.rotation.set(0,Math.PI,0);
 const walk=pro.motions.walk??pro.motions['idle-subtle'],jog=pro.motions.jog??walk,clip=s.jog>s.walk?jog:walk;
 const cycle=s.jog>s.walk?1.62:1.22,clipTime=clip?.duration?((s.gaitDistance/cycle)%1)*clip.duration:0;
 // Actual locomotion clip supplies counter-rotation of torso and shoulders.
 // The world-space foot guides below keep the stance foot planted.
 for(const [name,rest] of Object.entries(pro.rest)){const joint=b[name],track=clip?.tracks?.[name];joint.position.copy(rest.position);const q=track?Q().fromArray(track.evaluate(clipTime)):rest.rotation;joint.quaternion.copy(rest.rotation).slerp(q,s.move);}
 const bob=.018*Math.cos(s.gaitDistance/cycle*4*Math.PI)*s.move+.025*s.jog;
 b.Hips.position.y=(.84+bob)/pro.scale;
 const forward=V(-Math.sin(s.yaw),0,-Math.cos(s.yaw)),right=V(Math.cos(s.yaw),0,-Math.sin(s.yaw));
 root.updateMatrixWorld(true);
 // The stationary salute uses both flat shoes; approach and departure use
 // the same deterministic walking/jogging stance steps, even after seek.
 for(const left of [true,false]){const side=left?'Left':'Right',f=footGuide(s,left),foot=limb(pro,side+'UpperLeg',side+'LowerLeg',side+'Foot',f.target,forward.clone().addScaledVector(right,left?-.12:.12));setWorldQ(foot,Q().setFromAxisAngle(Y,s.yaw+Math.PI).multiply(Q().setFromEuler(new THREE.Euler(f.pitch,0,left?.035:-.035))));}
 const origin=root.position,at=(x,y,z)=>origin.clone().addScaledVector(right,x).add(V(0,y,0)).addScaledVector(forward,z);
 const oscillation=Math.sin(s.gaitDistance/cycle*2*Math.PI)*s.move;
 // The lead hand retains the actual model's racket grip. The other hand
 // lifts in an open-palmed crowd acknowledgment whilst the walk continues.
 const waveOsc=Math.sin(s.t*Math.PI*7)*s.wave;
 let leftTarget=at(-.26,.96,.08-oscillation*.14).lerp(at(-.52-s.wave*.04,1.68+.064*waveOsc,.12),s.wave);
 const leftHand=limb(pro,'LeftUpperArm','LeftLowerArm','LeftHand',leftTarget,right.clone().negate().addScaledVector(forward,.35));
 if(s.wave>.001){leftHand.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.12*s.wave,.10*waveOsc,.26*waveOsc)));leftHand.updateMatrixWorld(true);}
 const carryWrist=at(.26,.93,.08+oscillation*.095),carryTip=at(.44,1.52,.17+oscillation*.11),contact=V(s.pairX,1.70,0);
 const shaftLength=world(b.RightHand).distanceTo(pro.racket.localToWorld(V(0,.81,0))),guide=at(.20,1.19,.34),axis=contact.clone().sub(guide).normalize();
 const tapWrist=contact.clone().addScaledVector(axis,-shaftLength),wristTarget=carryWrist.lerp(tapWrist,s.tap),tipTarget=carryTip.lerp(contact,s.tap);
 limb(pro,'RightUpperArm','RightLowerArm','RightHand',wristTarget,right.clone().addScaledVector(forward,-.16));orientRacket(pro,tipTarget);
 // Brief polite glance / nod towards opponent; head returns gently when
 // changing directions. No fabricated collision with the umpire or net.
 if(s.nod>.001)b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.25*s.nod,.08*s.nod*s.side,0)));
 if(s.wave>.001)b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(-.035*s.wave,-.22*s.wave,0)));
 if(s.settle>0){for(const [name,pose] of Object.entries(ready)){b[name].position.lerp(pose.p,s.settle);b[name].quaternion.slerp(pose.q,s.settle);}}
 if(pro.handMorph?.morphTargetInfluences){pro.handMorph.morphTargetInfluences[0]=lerp(.70,saved.handShape?.[0]??.70,s.settle);pro.handMorph.morphTargetInfluences[1]=lerp(1-.9*s.wave,saved.handShape?.[1]??1,s.settle);}
 root.updateMatrixWorld(true);
 return {root:root.position.toArray(),yaw:s.yaw,head:world(b.Head).toArray(),facing:V(0,0,1).applyQuaternion(pro.group.getWorldQuaternion(Q())).toArray(),leftHand:world(b.LeftHand).toArray(),rightHand:world(b.RightHand).toArray(),feet:[world(b.LeftFoot).toArray(),world(b.RightFoot).toArray()],racketTip:pro.racket.localToWorld(V(0,.81,0)).toArray()};
}
