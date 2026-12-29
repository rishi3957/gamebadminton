import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {sampleRecoveryAnimation,recoveryHandTarget,recoveryPropOrientation,updateRecoveryProps} from '../assets/recovery-animation.js';
assert.equal(sampleRecoveryAnimation(null),null);assert.equal(sampleRecoveryAnimation({elapsed:2.5}),null);
let previous=null,bottleSamples=0,towelSamples=0,breathPeak=0;
for(let i=0;i<150;i++){const p=sampleRecoveryAnimation({elapsed:i/60,side:1});
 assert.ok(p.bottleRaise>=0&&p.bottleRaise<=1&&p.wipe>=0&&p.wipe<=1&&!(p.bottle&&p.towel),'mutually exclusive real props');
 if(p.bottle)bottleSamples++;if(p.towel)towelSamples++;breathPeak=Math.max(breathPeak,p.deep);
 if(previous)for(const key of ['bottleRaise','wipe','deep','carry','racketDrop'])assert.ok(Math.abs(p[key]-previous[key])<.17,'bounded gesture continuity '+key);
 previous=p;
}
assert.ok(bottleSamples>40&&towelSamples>35&&breathPeak>.96);
const walk=sampleRecoveryAnimation({elapsed:.90,walking:true});assert.ok(walk.bottleRaise<.36,'walk remains locomotion priority');
const head=new THREE.Object3D();head.position.set(0,1.58,0);head.updateMatrixWorld(true);
const shoulder=new THREE.Vector3(-.18,1.36,0),normal=new THREE.Vector3(-.35,1.04,.24),forward=new THREE.Vector3(0,0,1),right=new THREE.Vector3(1,0,0);
const parts={head,shoulder,normal,forward,right},drink=sampleRecoveryAnimation({elapsed:1.02}),wipe=sampleRecoveryAnimation({elapsed:1.8});
const a=recoveryHandTarget(drink,parts),b=recoveryHandTarget(wipe,parts);
assert.ok(a.target.distanceTo(a.mouth)<.21&&b.target.distanceTo(b.brow)<.16,'actual head-local landmarks for hand reach');
const group=new THREE.Group(),hand=new THREE.Object3D(),viz={group,bones:{LeftHand:hand,Head:head}};group.add(hand);hand.position.copy(a.target);group.updateMatrixWorld(true);updateRecoveryProps(viz,drink,a);
assert.ok(viz.recoveryProps.bottle.visible&&!viz.recoveryProps.towel.visible);assert.equal(viz.recoveryProps.bottle.parent,group);
updateRecoveryProps(viz,wipe,b);assert.ok(viz.recoveryProps.towel.visible&&!viz.recoveryProps.bottle.visible);updateRecoveryProps(viz,null,null);assert.ok(!viz.recoveryProps.towel.visible&&!viz.recoveryProps.bottle.visible);
console.log('COURT SIDE RECOVERY ANIMATION PASS',JSON.stringify({bottleSamples,towelSamples,breathPeak,drinkWristMouth:a.target.distanceTo(a.mouth),wipeWristBrow:b.target.distanceTo(b.brow)}));

const localPalm=new THREE.Vector3(-.010780,-.919853,.392115).normalize(),wanted=a.mouth.clone().sub(a.target).normalize(),rot=recoveryPropOrientation(new THREE.Quaternion(),a.target,wanted,drink,a);
assert.ok(localPalm.clone().applyQuaternion(rot).angleTo(wanted)<1e-5,'prop palm actual mouth direction');
const reverse=wanted.clone().negate(),limited=recoveryPropOrientation(new THREE.Quaternion(),a.target,reverse,drink,a);
assert.ok(localPalm.clone().applyQuaternion(limited).angleTo(reverse)<72.01*Math.PI/180,'anatomical left wrist cap');
