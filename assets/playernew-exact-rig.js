/* Adapter for the owner-authorized original motion controller and original
 * rig-fitting/skin function. The imported vendor functions are unchanged.
 * Arena retains its own match authority, network, replay and physical root.
 * This optional variant never imports the reference application or audio. */
import * as T from '../three.module.min.js';
import {ao as referenceCharge} from './reference-engine/rules-B5RZs2I4.js';
import {ExactMotionController,ExactSecondaryFlow,exactRigGeometry,exactRacketOffset,exactRacketRotation,exactUpperArmOrder,exactForearmOrder} from './reference-engine/characters-BhVrNo1b.js';
const V=(a)=>new T.Vector3().copy(a),Q=(a)=>new T.Quaternion().copy(a);
const names={hips:'Hips',spine:'Spine',chest:'Chest',neck:'Neck',head:'Head',upperArmR:'RightUpperArm',foreArmR:'RightLowerArm',handR:'RightHand',upperArmL:'LeftUpperArm',foreArmL:'LeftLowerArm',handL:'LeftHand',thighR:'RightUpperLeg',shinR:'RightLowerLeg',footR:'RightFoot',thighL:'LeftUpperLeg',shinL:'LeftLowerLeg',footL:'LeftFoot'};
const parents={spine:'hips',chest:'spine',neck:'chest',head:'neck',upperArmR:'chest',foreArmR:'upperArmR',handR:'foreArmR',upperArmL:'chest',foreArmL:'upperArmL',handL:'foreArmL',thighR:'hips',shinR:'thighR',footR:'shinR',thighL:'hips',shinL:'thighL',footL:'shinL'};
export function buildPlayerNewExact(source){
 const {box,joints:j,meshes}=exactRigGeometry(source),height=Math.max(.2,box.max.y-box.min.y),scale=1.8/height,root=new T.Group(),body=new T.Group(),bones={};
 root.name='PlayerNewExactReferenceRig';body.scale.setScalar(scale);// Move the raw datum to floor zero without changing any joint-to-joint
 // coordinates or original world pose. Arena's existing intro/recovery
 // adapters use a ground-relative hip translation.
 root.add(body);
 // Exact Xf hierarchy, order and original raw joint coordinates. Arena's
 // canonical bone aliases allow its existing replay/intro to read this rig.
 for(const key of Object.keys(names)){const b=new T.Bone(),parent=parents[key];b.name=names[key];b.position.copy(j[key]);if(parent)b.position.sub(j[parent]);else b.position.y-=box.min.y;(parent?bones[parent]:body).add(b);bones[key]=b;}
 bones.upperArmR.rotation.order=exactUpperArmOrder;bones.foreArmR.rotation.order=exactForearmOrder;
 root.updateMatrixWorld(true);const skeleton=new T.Skeleton(Object.values(bones));
 for(const src of meshes){const material=Array.isArray(src.material)?src.material.map(m=>m.clone()):src.material.clone(),mesh=new T.SkinnedMesh(src.geometry.clone().translate(0,-box.min.y,0),material);if(Array.isArray(material))material.forEach(m=>m.name='PlayerNewExactOriginal');else material.name='PlayerNewExactOriginal';mesh.name=src.name;mesh.frustumCulled=false;mesh.castShadow=true;mesh.receiveShadow=true;body.add(mesh);mesh.bind(skeleton);}
 const metrics={thighLen:j.thighR.distanceTo(j.shinR),shinLen:j.shinR.distanceTo(j.footR),footSoleHeight:Math.max(.04,j.footR.y-box.min.y),hipHalfWidth:Math.abs(j.thighR.x-j.hips.x),restHipY:j.hips.y,restHipZ:j.hips.z,groundY:box.min.y,scale,legRest:{hip:bones.thighR.position.toArray(),shin:bones.shinR.position.toArray(),foot:bones.footR.position.toArray()}};
 const meta={metrics,restHip:[j.hips.x,j.hips.y-box.min.y,j.hips.z],racketOffset:V(exactRacketOffset).multiplyScalar(height/1.957),racketRotation:Q(exactRacketRotation),scale};
 root.userData.runtimeRig={source:'authorized original Bf/Xf geometry',joints:17,height:1.8};
 return{scene:root,animations:[],sportsMotion:null,exact:{create:()=>new ExactArenaMotion(meta),meta}};
}
const shot=t=>({shortServe:'serve_low',flickServe:'serve_flick',jumpSmash:'smash',backhandSmash:'backhand_smash',backhandDrop:'backhand_drop',rearBackhand:'backhand',rearBackhandSmash:'backhand_smash',rearBackhandDrop:'backhand_drop',forehandLowDrop:'drop',backhandLowDrop:'backhand_drop',forehandLift:'lift',backhandLift:'backhand',underhand:'lift',reverseSlice:'drop',fakeSmashDrop:'drop'})[t]||(['clear','forehand','backhand','smash','drop','drive','net','lift'].includes(t)?t:null);
const resolvedShot=t=>{const q=shot(t);return q==='backhand_smash'?'smash':q==='backhand_drop'?'drop':q;};
const kind=t=>t==='serve_low'||t==='serve_flick'?t:t?.startsWith('backhand')?'swing_backhand':'swing_'+(t||'forehand');
const duration=t=>({serve_low:.36,serve_flick:.36,smash:.39,backhand_smash:.42,backhand:.44,backhand_drop:.34,clear:.4,lift:.38,drop:.34,net:.36,drive:.25,forehand:.29})[t]||.29;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const object=v=>({x:v?.x||0,y:v?.y||0,z:v?.z||0});
export function exactSimState(actor,info,dt){
 const raw=shot(actor.stroke),pre=shot(info.preview),swinging=actor.swing>0&&!!raw,dry=actor.swingMode==='dry',serve=raw?.startsWith('serve_'),side=actor.side===1?'B':'A',m=actor.motion||{},input=info.exactInput||{},contact=actor.contactPos||info.plannedContact||info.shuttle,energy=input.energy??100,power=input.power??.58;
 const zone=power<referenceCharge.LOW_MAX?'low':power>referenceCharge.OPTIMAL_MAX?'overcharged':'optimal',tier=energy>=75?'fresh':energy>=50?'normal':energy>=25?'fatigued':'exhausted';
 // Reference engine's original recovery duration/table and contact
 // progress, driven by Arena's actual energy and committed input power.
 const d=swinging?(dry?.22:duration(raw)*(serve?1:({fresh:1,normal:1.08,fatigued:1.22,exhausted:1.38}[tier])*(zone==='overcharged'?1.12:1))):duration(raw),contactProgress=serve?.28:raw==='drive'?.22:.27,t=swinging?Math.max(0,d*(dry?1:1-contactProgress)-actor.swingAge):0;
 return {id:input.id||'arena-player',side,isAI:!!input.isAI,difficulty:'world_tour',slotIndex:0,pos:object(actor.root.position),vel:{x:actor.vx||0,y:input.verticalVelocity||0,z:actor.vz||0},facingYaw:actor.root.rotation.y+Math.PI,stamina:energy,staminaTier:tier,grounded:!(m.jump>0),chargeActive:!!pre&&!!input.charging&&!swinging,chargeShotType:pre,chargeHoldTime:input.chargeHold||0,chargeLevel:power,chargeZone:zone,bufferedShot:!swinging&&input.buffered?pre:null,bufferedShotTimer:input.buffered?.25:0,splitStepTimer:m.split||0,splitStepBoostTimer:0,lungeTimer:m.lunge||0,diveTimer:m.dive||0,diveCooldown:0,staminaRegenDelay:0,fatigueTimer:0,swingTimer:t,swingDuration:d,swingKind:kind(raw),swingHand:raw?.startsWith('backhand')?'backhand':'forehand',swingTarget:object(contact),animTime:m.breathPhase||0,animState:swinging?'swing':'idle',lastReleaseCharge:power,lastReleaseZone:zone,lastReleaseShotType:raw,lastReleasePerfect:false,lastReleaseTimer:0};
}
export class ExactArenaMotion{
 constructor(meta){this.meta=meta;this.motion=new ExactMotionController;this.flow=new ExactSecondaryFlow;this.lastRoot=null;this.lastPhase=null;this.lastInput=null;this.lastMatch=null;}
 reset(){this.motion.reset();this.flow.reset();this.lastRoot=null;this.lastPhase=null;}
 apply(viz,actor,info,dt){
  const sim=exactSimState(actor,info,dt),step=clamp(dt||.001,.001,.05),input=info.exactInput||{},old=this.lastRoot;
  if(!old||this.lastMatch!==input.matchId||Math.hypot(sim.pos.x-old.x,sim.pos.z-old.z)>.30&&Math.hypot(sim.vel.x,sim.vel.z)<.01||this.lastPhase!=='ready'&&info.phase==='ready'){this.motion.reset();this.flow.reset();}
  this.lastRoot={...sim.pos};this.lastPhase=info.phase;this.lastMatch=input.matchId;
  const bird={...input.shuttle,pos:object(info.shuttle),vel:object(input.shuttle?.vel),dir:object(input.shuttle?.dir),active:!!input.shuttle?.active,inPlay:!!input.shuttle?.inPlay,lastHitSide:input.shuttle?.lastHitSide??null,lastShotType:resolvedShot(input.shuttle?.lastShotType),timeSinceHit:input.shuttle?.timeSinceHit||0,lastHitBy:input.shuttle?.lastHitBy??null};
  if(actor.swingMode==='contact'&&actor.swing>0&&actor.swingAge<.09){bird.active=true;bird.inPlay=true;bird.lastHitBy=sim.id;bird.lastHitSide=sim.side;bird.lastShotType=resolvedShot(actor.stroke);if(actor.visualOutgoing)bird.vel=object(actor.visualOutgoing);}
  const metrics={...this.meta.metrics,scale:viz.scale},b=Object.fromEntries(Object.entries(names).map(([k,n])=>[k,viz.bones[n]]));
  const {pose}=this.motion.update(sim,step,sim.facingYaw,metrics,info.shuttle||undefined,!!info.serving,bird,info.phase==='ready'&&!info.serving,sim.pos);
  if(!Object.values(pose).every(Number.isFinite))throw Error('Non-finite original reference pose');
  // The original non-pre-rigged CharacterRenderer's exact Euler application.
  const e=pose,r=this.meta.restHip;viz.group.rotation.set(0,Math.PI+e.bodyPivotYaw,0);
  b.hips.position.set(r[0]+e.hipXOffset,r[1]+e.hipYOffset,r[2]+e.hipZOffset);b.hips.rotation.set(e.hipPitch,e.hipYaw,e.hipRoll);
  b.spine.rotation.set(e.spinePitch,e.spineYaw,e.spineRoll);b.chest.rotation.set(e.chestPitch,e.chestYaw,e.chestRoll);b.neck.rotation.set(e.neckPitch*.55,e.neckYaw*.55,e.neckRoll*.5);b.head.rotation.set(e.neckPitch*.45,e.neckYaw*.45,e.neckRoll*.5);
  b.upperArmR.rotation.set(e.armRX,e.armRY,e.armRZ,exactUpperArmOrder);b.foreArmR.rotation.set(e.foreRX,e.foreRY,0,exactForearmOrder);b.handR.rotation.set(e.handRX,e.handRY,e.handRZ);
  b.upperArmL.rotation.set(e.armLX,e.armLY,e.armLZ);b.foreArmL.rotation.set(e.foreLX,e.foreLY,0);b.handL.rotation.set(e.handLX,0,e.handLZ);
  b.thighR.rotation.set(e.thighRX,e.thighRY,e.thighRZ);b.shinR.rotation.set(e.shinRX,0,0);b.footR.rotation.set(e.footRX,e.footRY,e.footRZ);b.thighL.rotation.set(e.thighLX,e.thighLY,e.thighLZ);b.shinL.rotation.set(e.shinLX,0,0);b.footL.rotation.set(e.footLX,e.footLY,e.footLZ);
  viz.racket.position.copy(this.meta.racketOffset);viz.racket.quaternion.copy(this.meta.racketRotation);viz.racket.scale.setScalar(.86/viz.scale);
  actor.root.updateMatrixWorld(true);this.flow.apply({bones:b},viz.group,this.motion.flowShare(sim),step);actor.root.updateMatrixWorld(true);
  this.lastInput={sim,bird,pose:{...pose}};return pose;
 }
}
