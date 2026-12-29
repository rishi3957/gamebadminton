import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {sampleBodyBalance,chestGazeAngles,sampleNeutralCarriage} from '../assets/body-balance.js';
const dt=1/60,base={dt,vx:0,vz:0,yaw:0,lean:.23,tilt:0};
const ready=sampleBodyBalance(null,base),total=b=>b.hipPitch+b.spinePitch+b.chestPitch;
assert.ok(ready.hipPitch>0&&total(ready)>.16&&total(ready)<.25);
assert.ok(ready.heightLift>.05&&ready.heightLift<.06);
const calibrated=sampleBodyBalance(null,{...base,ankleLift:.05});assert.ok(Math.abs(calibrated.heightLift-ready.heightLift-.05)<1e-10);
const alignedPrep=sampleBodyBalance(null,{...base,ankleLift:.05,preparing:1});assert.equal(alignedPrep.heightLift,0,'calibrated neutral height fully tapers into contact');

const q=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),Math.PI).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),ready.hipPitch));
const up=new THREE.Vector3(0,1,0).applyQuaternion(q);assert.ok(up.z<0,'positive pitch bends the rig physically toward the net');
function settle(previous,input,n=45){let b=previous;for(let i=0;i<n;i++)b=sampleBodyBalance(b.state,{...base,...input});return b;}
const forward=settle(ready,{vz:-5.6}),backward=settle(ready,{vz:5.6});
assert.ok(forward.localForward>5.5&&total(forward)>total(ready)&&forward.pelvisForward>ready.pelvisForward);
assert.ok(backward.localForward<-5.5&&total(backward)>0&&total(backward)<total(ready),'backpedal remains balanced rather than falling rearward');
const brake=sampleBodyBalance(forward.state,base);assert.ok(brake.accelForward<0&&total(brake)<total(ready));assert.ok(Math.abs(total(settle(brake,{}))-total(ready))<.001);
const right=settle(ready,{vx:5.6}),left=settle(ready,{vx:-5.6});assert.ok(right.hipRoll>0&&left.hipRoll<0&&right.pelvisSide>0&&left.pelvisSide<0);
const reverse=sampleBodyBalance(right.state,{...base,vx:-5.6});assert.ok(reverse.accelSide<0&&reverse.hipRoll<0);
const prep=settle(ready,{preparing:.95});assert.ok(prep.heightLift<.01);
const impact=sampleBodyBalance(ready.state,{...base,impact:true,swinging:true});assert.equal(impact.heightLift,0);
const net=sampleBodyBalance(null,{...base,lean:.40,swinging:true});assert.ok(total(net)>total(ready));
const overhead=sampleBodyBalance(null,{...base,lean:-.08,swinging:true});assert.ok(total(overhead)<0&&total(overhead)>-.10,'small intentional overhead loading extension is retained');
const support=sampleBodyBalance(null,{...base,supportForward:.18,supportSide:-.18});assert.ok(support.pelvisForward>ready.pelvisForward&&support.pelvisSide<0);
assert.deepEqual(chestGazeAngles(0,0,1),{yaw:0,pitch:-0});
const gaze=chestGazeAngles(-.5,.4,1);assert.ok(gaze.yaw<0&&gaze.pitch<0,'look right/up in the actual +Z rig frame');
const down=chestGazeAngles(0,-1,1);assert.ok(down.pitch>0&&down.pitch<=.29);
const overheadLook=chestGazeAngles(.02,1,.10);assert.ok(overheadLook.pitch<-.85&&Math.abs(overheadLook.yaw)<.15,'bounded high shuttle look, no arbitrary full yaw');
const far=chestGazeAngles(100,100,-10);assert.ok(far.yaw<=.9&&far.pitch>=-.88);
let b=ready;for(let i=0;i<200;i++){b=sampleBodyBalance(b.state,{...base,dt:i%7===0?0:dt,vx:Math.sin(i*.3)*8,vz:Math.cos(i*.34)*8,yaw:i*.04,lean:Math.sin(i*.2)*.4});assert.ok(Object.values(b.state).every(Number.isFinite));assert.ok(Math.abs(b.pelvisForward)<.07&&Math.abs(b.pelvisSide)<=.05&&Math.abs(b.hipPitch)<=.32);}
const carriage=sampleNeutralCarriage(),halfCarriage=sampleNeutralCarriage({preparing:.21}),zeroCarriage=sampleNeutralCarriage({active:false});
assert.ok(carriage.off[0]>.12&&carriage.off[1]<-.10&&carriage.tip[2]<-.15);
assert.ok(Math.abs(halfCarriage.off[0]-carriage.off[0]/2)<1e-12);
for(const k of ['off','hand','tip'])for(const v of [...zeroCarriage[k],...sampleNeutralCarriage({preparing:.42})[k],...sampleNeutralCarriage({preparing:1})[k]])assert.ok(v===0,'neutral never overrides committed shot/serve/reach');
console.log('BODY BALANCE PASS',JSON.stringify({ready,totalReady:total(ready),forward:total(forward),backward:total(backward),brake:total(brake),right:right.hipRoll,left:left.hipRoll}));
