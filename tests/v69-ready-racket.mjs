import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {readyStanceGain,readyPelvisCorrection,readyArmGuides} from '../assets/body-balance.js';
import {attachSolvedRacket} from '../assets/pro-athlete.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const q=(x,y,z)=>new THREE.Quaternion().setFromEuler(new THREE.Euler(x,y,z));
const upper=.39097,lower=.39055;
for(let i=0;i<101;i++){
 const h=.77+i*.0008,legs=[{hip:{x:-.10,y:h,z:0},ankle:{x:-.238,y:.13,z:.065},upper,lower},{hip:{x:.10,y:h,z:0},ankle:{x:.238,y:.13,z:-.065},upper,lower}];
 const correction=readyPelvisCorrection(legs);
 for(const l of legs){const d=Math.hypot(l.hip.x-l.ankle.x,l.hip.y+correction-l.ankle.y,l.hip.z-l.ankle.z),flex=Math.acos(THREE.MathUtils.clamp((d*d-upper*upper-lower*lower)/(2*upper*lower),-1,1))*180/Math.PI;assert.ok(Math.abs(flex-36)<1e-7);}
}
assert.equal(readyStanceGain({speed:0}),1);
for(const change of [{active:false},{speed:.72},{preparing:.42},{fatigue:.42}])assert.equal(readyStanceGain(change),0);
const guides=readyArmGuides({gain:1,hand:[0,0,0],tip:[0,0,0],off:[0,0,0]});
assert.ok(guides.hand[1]>=1.2&&guides.hand[2]<-.3&&guides.tip[1]>1.45&&guides.off[1]>1.1);
const readyShaft=V(...guides.tip).sub(V(...guides.hand));
assert.ok(guides.hand[0]>.30&&readyShaft.x<-.08&&readyShaft.y>.25&&readyShaft.z<-.30,'receiving wrist stays outside with the racket pointing forward, up and in');
const root=new THREE.Group(),model=new THREE.Group(),hand=new THREE.Bone(),racket=new THREE.Group();root.add(model);model.add(hand);hand.add(racket);model.scale.setScalar(.98);
let maxOrigin=0,maxTip=0,maxQ=0;
for(let i=0;i<240;i++){
 const t=i*.133;root.position.set(Math.sin(t),.1,Math.cos(t)*4);root.quaternion.copy(q(.01,Math.sin(t)*2,.02));model.quaternion.copy(q(0,Math.PI,0));hand.position.set(.3,.4,-.2);hand.quaternion.copy(q(Math.sin(t)*1.8,Math.cos(t)*2,Math.sin(t*2)));
 root.updateMatrixWorld(true);
 const origin=V(.2*Math.cos(t),1.2+Math.sin(t)*.4,-2+Math.cos(t)),targetQ=q(Math.sin(t)*2,t,.3);
 attachSolvedRacket(racket,hand,root,origin,targetQ);
 const tip=racket.localToWorld(V(0,.63,0)),targetTip=V(0,.63*.86,0).applyQuaternion(targetQ).add(origin);
 maxOrigin=Math.max(maxOrigin,racket.getWorldPosition(V()).distanceTo(origin));maxTip=Math.max(maxTip,tip.distanceTo(targetTip));maxQ=Math.max(maxQ,racket.getWorldQuaternion(new THREE.Quaternion()).angleTo(targetQ));
 assert.equal(racket.parent,hand);
}
assert.ok(maxOrigin<1e-9&&maxTip<1e-9&&maxQ<1e-6);
console.log('V69 READY / ACTUAL HAND PARENT TRANSFORM PASS',{maxOrigin,maxTip,maxQ});
import {visualFootTarget,athleticFootOrder} from '../server/footwork-visual.js';
const walk=exhausted=>{let targets=[null,null],x=0,z=0,maxLift=0,planted=0,drift=0;
 for(let i=0;i<150;i++){x+=1.5/60;const prev=targets.slice();for(const k of athleticFootOrder({vx:1.5,vz:0,yaw:0,targets})){targets[k]=visualFootTarget(targets[k],{x,z,yaw:0,vx:1.5,vz:0,side:k===0?-1:1,dt:1/60,phase:k*.5,ground:.13,athletic:true,otherFoot:targets[1-k],exhausted});const f=targets[k];if(f.swing)maxLift=Math.max(maxLift,f.position.y-.13);else if(prev[k]&&!prev[k].swing){planted++;drift=Math.max(drift,Math.hypot(f.position.x-prev[k].position.x,f.position.z-prev[k].position.z));}}}
 return {maxLift,planted,drift};
};
const fresh=walk(false),tired=walk(true);assert.ok(tired.maxLift<fresh.maxLift*.60&&tired.maxLift>.02&&tired.planted>0&&tired.drift<1e-9);
console.log('V69 EXHAUSTED LOW SHOE LIFT PASS',{fresh,tired});
