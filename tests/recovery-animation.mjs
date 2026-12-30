import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {sampleRecoveryAnimation,recoveryHandTarget,recoveryPropOrientation,updateRecoveryProps} from '../assets/recovery-animation.js';
assert.equal(sampleRecoveryAnimation(null),null);assert.equal(sampleRecoveryAnimation({elapsed:2.5}),null);
let previous=null,bottleSamples=0,sipSamples=0,breathPeak=0;
for(let i=0;i<150;i++){const p=sampleRecoveryAnimation({elapsed:i/60,side:1});
 assert.ok(p.bottleRaise>=0&&p.bottleRaise<=1&&p.sip>=0&&p.sip<=1&&!p.towel);
 if(p.bottle)bottleSamples++;if(p.sip>.95)sipSamples++;breathPeak=Math.max(breathPeak,p.deep);
 if(previous)for(const key of ['bottleRaise','sip','deep','carry','racketDrop','grip','headTilt'])assert.ok(Math.abs(p[key]-previous[key])<.18,'bounded gesture continuity '+key);
 previous=p;
}
assert.ok(bottleSamples>90&&sipSamples>=18&&breathPeak>.96);
assert.equal(sampleRecoveryAnimation({elapsed:1.4,walking:true}).bottleRaise,0);
const head=new THREE.Object3D();head.position.set(0,1.58,0);head.updateMatrixWorld(true);
const shoulder=new THREE.Vector3(-.18,1.36,0),normal=new THREE.Vector3(-.35,1.04,.24),forward=new THREE.Vector3(0,0,1),right=new THREE.Vector3(1,0,0);
const parts={head,shoulder,normal,forward,right},drink=sampleRecoveryAnimation({elapsed:1.46}),hold=sampleRecoveryAnimation({elapsed:.76});
const group=new THREE.Group(),hand=new THREE.Object3D(),viz={group,bones:{LeftHand:hand,Head:head}};group.add(hand);group.scale.setScalar(.98);
for(const female of [false,true]){
 const a=recoveryHandTarget(drink,{...parts,female}),b=recoveryHandTarget(hold,{...parts,female});
 assert.ok(a.target.distanceTo(a.mouth)<.23&&a.target.y>b.target.y+.18);
 const localPalm=new THREE.Vector3(-.010780,-.919853,.392115).normalize(),wanted=localPalm.clone().applyQuaternion(a.rotation),rot=recoveryPropOrientation(new THREE.Quaternion(),a.target,wanted,drink,a);
 hand.position.copy(group.worldToLocal(a.target.clone()));hand.quaternion.copy(rot);group.updateMatrixWorld(true);updateRecoveryProps(viz,drink,a);
 const bottle=viz.recoveryProps.bottle;assert.ok(bottle.visible);assert.equal(bottle.parent,hand);
 const nozzle=bottle.localToWorld(new THREE.Vector3(0,.132,0));assert.ok(nozzle.distanceTo(a.lip)<1e-6,'actual valve at lip '+nozzle.distanceTo(a.lip));
 const reverse=wanted.clone().negate(),limited=recoveryPropOrientation(new THREE.Quaternion(),a.target,reverse,drink,a);
 assert.ok(localPalm.clone().applyQuaternion(limited).angleTo(reverse)<72.01*Math.PI/180,'anatomical left wrist cap');
}
updateRecoveryProps(viz,null,null);assert.ok(!viz.recoveryProps.bottle.visible);
console.log('V77 COURT SIDE DRINK ANIMATION PASS',JSON.stringify({bottleSamples,sipSamples,breathPeak}));
