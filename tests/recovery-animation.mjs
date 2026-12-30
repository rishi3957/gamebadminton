import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {sampleRecoveryAnimation,recoveryTravel,recoveryHandTarget,recoveryPropOrientation,updateRecoveryProps} from '../assets/recovery-animation.js';
assert.equal(sampleRecoveryAnimation(null),null);assert.equal(sampleRecoveryAnimation({elapsed:3.5}),null);
let previous=null,bottleSamples=0,sipSamples=0,towelSamples=0,breathPeak=0,gulpPeaks=[0,0],priorTravel=-1;
for(let i=0;i<210;i++){const p=sampleRecoveryAnimation({elapsed:i/60,side:1});
 assert.ok(p.bottleRaise>=0&&p.bottleRaise<=1&&p.sip>=0&&p.sip<=1&&!(p.towel&&p.bottle));
 if(p.bottle)bottleSamples++;if(p.towel)towelSamples++;if(p.sip>.95)sipSamples++;breathPeak=Math.max(breathPeak,p.deep);gulpPeaks[0]=Math.max(gulpPeaks[0],p.gulp1);gulpPeaks[1]=Math.max(gulpPeaks[1],p.gulp2);const travel=recoveryTravel(i/60);assert.ok(travel.fraction>=0&&travel.fraction<=1);if(i>170)assert.ok(travel.fraction<=priorTravel);priorTravel=travel.fraction;
 if(previous)for(const key of ['bottleRaise','sip','deep','carry','racketDrop','grip','headTilt','wipe','towelGrip','gulp1','gulp2'])assert.ok(Math.abs(p[key]-previous[key])<.4,'bounded gesture continuity '+key);
 previous=p;
}
assert.ok(bottleSamples>50&&sipSamples>=18&&towelSamples>=30&&breathPeak>.96&&gulpPeaks.every(x=>x>.95));
assert.equal(sampleRecoveryAnimation({elapsed:2.16,walking:true}).bottleRaise,0);
const head=new THREE.Object3D();head.position.set(0,1.58,0);head.updateMatrixWorld(true);
const shoulder=new THREE.Vector3(-.18,1.36,0),normal=new THREE.Vector3(-.35,1.04,.24),forward=new THREE.Vector3(0,0,1),right=new THREE.Vector3(1,0,0);
const parts={head,shoulder,normal,forward,right},drink=sampleRecoveryAnimation({elapsed:2.16}),hold=sampleRecoveryAnimation({elapsed:1.75});
const scene=new THREE.Scene(),actor=new THREE.Group(),group=new THREE.Group(),hand=new THREE.Object3D(),viz={group,bones:{LeftHand:hand,Head:head}};scene.add(actor);actor.add(group);group.add(hand);group.scale.setScalar(.98);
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
const wipe=sampleRecoveryAnimation({elapsed:1.16,station:[0,0,0]});const handTarget=recoveryHandTarget(wipe,parts);assert.ok(handTarget.target.distanceTo(handTarget.brow)<.25);updateRecoveryProps(viz,wipe,handTarget);assert.ok(viz.recoveryProps.towel.visible&&!viz.recoveryProps.bottle.visible&&!viz.recoveryProps.station.towel.visible&&viz.recoveryProps.station.bottle.visible);assert.equal(viz.recoveryProps.towel.parent,hand);
assert.equal(recoveryTravel(3.5).fraction,0);assert.equal(recoveryTravel(.76).fraction,1);
updateRecoveryProps(viz,null,null);assert.ok(!viz.recoveryProps.bottle.visible&&!viz.recoveryProps.towel.visible&&!viz.recoveryProps.station.group.visible&&!viz.recoveryProps.fx.group.visible);
console.log('V83 HYDRATION AND TOWEL PASS',JSON.stringify({bottleSamples,towelSamples,sipSamples,breathPeak,gulpPeaks}));
