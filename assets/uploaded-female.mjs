/* Optional uploaded female model. The existing V113 canonical pose driver
 * supplies actual movement, stroke/recovery and walkout curves. This adapter
 * retargets those guides onto the untouched 41-joint FBX skin by rotations
 * only; no old PlayerNew motion module or new gameplay authority. */
import * as THREE from '../three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {loadCachedModel} from './model-cache.mjs?v=170';
import {clone} from './vendor/SkeletonUtils.js';
import {makeProAthlete,updateProAthlete} from './pro-athlete.js?v=171';
import {serveRacketGuide,sourceServePinch} from './serve-stance.mjs?v=123';
import {alignSourceSole,sourceSoleHeight} from './source-leg-ik.mjs?v=181';
import {readyPelvisCorrection} from './body-balance.js?v=122';
import {createBadmintonRacket} from './procedural-racket.js?v=170';
import {poseWalkout,rememberWalkout,isUprightEntrance,footGuide,uprightWalkoutHeight,walkoutLegMetrics,fitWalkoutLeg,walkoutSolePelvisAdjustment} from './match-walkout.mjs?v=166';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),Y=V(0,1,0),W=o=>o.getWorldPosition(V()),clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},damp=(a,b,dt,k)=>a+(b-a)*(1-Math.exp(-Math.max(0,dt)*k));
// Zero-GC scratch objects for hot per-frame retargeting & collision queries.
const _sv1=new THREE.Vector3(),_sv2=new THREE.Vector3(),_sv3=new THREE.Vector3(),_sv4=new THREE.Vector3(),_sv5=new THREE.Vector3(),_sv6=new THREE.Vector3();
const _sq1=new THREE.Quaternion(),_sq2=new THREE.Quaternion(),_sq3=new THREE.Quaternion(),_sq4=new THREE.Quaternion();
const names={Hips:'Hips',Spine:'Spine',MidSpine:'Spine1',Chest:'Spine2',Neck:'Neck',Head:'Head',RightShoulder:'RightShoulder',RightUpperArm:'RightArm',RightLowerArm:'RightForeArm',RightHand:'RightHand',LeftShoulder:'LeftShoulder',LeftUpperArm:'LeftArm',LeftLowerArm:'LeftForeArm',LeftHand:'LeftHand',RightUpperLeg:'RightUpLeg',RightLowerLeg:'RightLeg',RightFoot:'RightFoot',LeftUpperLeg:'LeftUpLeg',LeftLowerLeg:'LeftLeg',LeftFoot:'LeftFoot'};
const boneName=s=>s.replace(/^mixamorig[:_]?/i,'');
function bindMap(rig){const raw={},bones={},used=new Set();rig.traverse(o=>{if(o.isBone)raw[boneName(o.name)]=o;});for(const [k,n] of Object.entries(names)){if(!raw[n])throw Error('PlayerNew missing '+n);bones[k]=raw[n];used.add(raw[n]);}for(const [k,b] of Object.entries(raw))if(!used.has(b))bones['source:'+k]=b;return{raw,bones};}
let pending;
export function loadUploadedFemale(){return pending??=(async()=>{const t=await loadCachedModel(new GLTFLoader(),new URL('./uploaded-female.glb',import.meta.url));t.scene.updateMatrixWorld(true);const {raw}=bindMap(t.scene);if(Object.keys(raw).length<37)throw Error('PlayerNew source skeleton incomplete');const box=new THREE.Box3().setFromObject(t.scene);t.playerNewHeight=box.max.y-box.min.y;t.playerNewFloor=box.min.y;return t;})().catch(e=>{pending=null;throw e;});}
const retargetedTemplates=new Map();
export function loadRetargetedTemplate(url,expectedBones=52){
 const key=String(url);if(!retargetedTemplates.has(key))retargetedTemplates.set(key,(async()=>{const t=await loadCachedModel(new GLTFLoader(),url);t.scene.updateMatrixWorld(true);const {raw}=bindMap(t.scene);if(Object.keys(raw).length!==expectedBones)throw Error('Uploaded source skeleton expected '+expectedBones+' joints');const box=new THREE.Box3().setFromObject(t.scene);t.playerNewHeight=box.max.y-box.min.y;t.playerNewFloor=box.min.y;return t;})().catch(e=>{retargetedTemplates.delete(key);throw e;}));return retargetedTemplates.get(key);
}
// All intermediate queries use Three's ancestry-updating world accessors.
 // Publish the complete source tree at the end of retarget; shiftGroup
 // publishes it before the skinned sole probes require every bone matrix.
function worldQ(b,q){b.parent.getWorldQuaternion(_sq1);b.quaternion.copy(_sq1.invert().multiply(q));}
function aim(b,c,target){
 b.updateWorldMatrix(true,false);
 _sv1.setFromMatrixPosition(b.matrixWorld);
 if(c.parent===b)_sv2.copy(c.position).applyMatrix4(b.matrixWorld).sub(_sv1);
 else{c.getWorldPosition(_sv2);_sv2.sub(_sv1);}
 _sv3.subVectors(target,_sv1);
 if(_sv2.lengthSq()<1e-10||_sv3.lengthSq()<1e-10)return;
 b.matrixWorld.decompose(_sv4,_sq1,_sv5);
 b.parent.matrixWorld.decompose(_sv4,_sq2,_sv5);
 _sq3.setFromUnitVectors(_sv2.normalize(),_sv3.normalize()).multiply(_sq1);
 b.quaternion.copy(_sq2.invert().multiply(_sq3));
}
function solveTwo(start,target,a,b,pole){_sv1.subVectors(target,start);const raw=_sv1.length();if(raw<1e-6)_sv1.set(0,-1,0);else _sv1.multiplyScalar(1/raw);const d=clamp(raw,Math.abs(a-b)+.002,a+b-.002);_sv2.copy(pole).addScaledVector(_sv1,-pole.dot(_sv1));if(_sv2.lengthSq()<1e-9)_sv2.set(0,0,1).addScaledVector(_sv1,-_sv1.z);if(_sv2.lengthSq()<1e-9)_sv2.set(1,0,0).addScaledVector(_sv1,-_sv1.x);_sv2.normalize();const x=(a*a-b*b+d*d)/(2*d);return[V().copy(start).addScaledVector(_sv1,x).addScaledVector(_sv2,Math.sqrt(Math.max(0,a*a-x*x))),V().copy(start).addScaledVector(_sv1,d)];}
function limb(v,a,b,c,target,pole){const o=v.bones;o[a].getWorldPosition(_sv6);const j=solveTwo(_sv6,target,v.lengths[b],v.lengths[c],pole);aim(o[a],o[b],j[0]);aim(o[b],o[c],j[1]);return W(o[c]);}
function frame(root){const yaw=root.rotation.y,right=V(Math.cos(yaw),0,-Math.sin(yaw)),forward=V(-Math.sin(yaw),0,-Math.cos(yaw));return{right,forward,at:(p)=>root.position.clone().addScaledVector(right,p[0]).add(V(0,p[1],0)).addScaledVector(forward,p[2]),dir:p=>right.clone().multiplyScalar(p[0]).add(V(0,p[1],0)).addScaledVector(forward,p[2]),unpoint:p=>{const d=p.clone().sub(root.position);return[d.dot(right),d.y,d.dot(forward)]}};}
const lockerGrip=(viz,name)=>viz.playerNewState?.localGrip&&typeof window!=='undefined'?window[name]:undefined;
function installGrip(viz){
 const {raw}=viz.playerNewState,hand=viz.bones.RightHand,scale=hand.getWorldScale(V()).x||1;
 // 1. Permanent Blender RacketSocket support: if exported with a RacketSocket
 //    Empty under RightHand, attach straight to it with zero hardcoded offset.
 const socket=hand.getObjectByName?.('RacketSocket');
 if(socket){
  socket.add(viz.racket);viz.racket.position.set(0,0,0);viz.racket.quaternion.identity();
  viz.racket.scale.setScalar(.86/scale);viz.racket.updateMatrixWorld(true);return;
 }
 // 2. Proven V133 grip orientation (keeps Male / PlayerMale / Untitled Male
 //    100% identical to the crisp original grip!) + automatic hand-width
 //    butt-cap & thickness fit for smaller female hands (e.g. Blender Female).
 const index=raw.RightHandIndex1?hand.worldToLocal(W(raw.RightHandIndex1)):V(0,.09/scale,.02/scale);
 const middle=raw.RightHandMiddle1?hand.worldToLocal(W(raw.RightHandMiddle1)):null;
 const pinky=raw.RightHandPinky1?hand.worldToLocal(W(raw.RightHandPinky1)):null;
 const thumb=raw.RightHandThumb1?hand.worldToLocal(W(raw.RightHandThumb1)):V(-.03/scale,.06/scale,.04/scale);
 const full=viz.playerNewState.config?.fingerMode==='full';
 const useBoneFrame=full&&!!middle&&!!pinky;
 const palmWidthWorld=pinky?index.distanceTo(pinky)*scale:0.068;
 const handRatio=clamp(palmWidthWorld/0.068,0.85,1.06);
 let shaft,normal,across,palm,backOffset;
 if(useBoneFrame){
  // Permanent Anatomical Bone-Frame Auto-Grip (skeleton-independent!)
  const palmLen=middle.clone().normalize();
  const rawWidth=index.clone().sub(pinky);
  const palmNorm=new THREE.Vector3().crossVectors(rawWidth,palmLen).normalize();
  const thumbSide=thumb.clone().sub(middle.clone().multiplyScalar(0.55));
  if(palmNorm.dot(thumbSide)<0)palmNorm.negate();
  const palmAcross=rawWidth.clone().addScaledVector(palmLen,-rawWidth.dot(palmLen)).normalize();
  shaft=palmAcross.clone().multiplyScalar(0.86).addScaledVector(palmLen,0.38).addScaledVector(palmNorm,0.18).normalize();
  normal=palmNorm.clone().addScaledVector(shaft,-palmNorm.dot(shaft)).normalize();
  across=shaft.clone().cross(normal).normalize();
  const handleR=0.0145*handRatio;
  palm=index.clone().lerp(pinky,0.48).multiplyScalar(0.72).addScaledVector(palmNorm,(handleR*1.08)/scale);
  backOffset=0.062*handRatio;
 }else{
  shaft=(full?V(.05,.40,.915):V(.92,.37,.12)).normalize();
  normal=(full?V(1,0,0):V(0,0,1)).addScaledVector(shaft,full?-shaft.x:-shaft.z).normalize();
  across=shaft.clone().cross(normal).normalize();
  palm=full?V(-.003,.087,.003):index.clone().lerp(thumb,.34);
  if(full)palm.x-=.017/scale;else palm.z+=.018/scale;
  backOffset=0.065*handRatio;
 }
 viz.racket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,shaft,normal));
 viz.racket.position.copy(palm).addScaledVector(shaft,-backOffset/scale);
 viz.racket.scale.setScalar((.86*handRatio)/scale);
 viz.playerNewState.racketBasePos=viz.racket.position.clone();
 viz.playerNewState.racketBaseQuat=viz.racket.quaternion.clone();
 viz.playerNewState.lastSafeRacketOffset={x:0,y:0,z:0};
 viz.playerNewState.lastSafeRacketEuler={x:0,y:0,z:0};
 viz.racket.updateMatrixWorld(true);
}
function fingerCapsulePad(digit,jointIndex){
 if(digit==='Pinky')return jointIndex===1?.0045:jointIndex===2?.004:.0035;
 if(digit==='Thumb')return jointIndex===1?.006:jointIndex===2?.0055:.0048;
 return jointIndex===1?.006:jointIndex===2?.005:.0042;
}
function handleSignedDist(racket,worldPt){
 const l=racket.worldToLocal(worldPt.clone());
 const cy=clamp(l.y,-.022,.190);
 return Math.hypot(l.x,l.y-cy,l.z)-.021;
}
function minSegmentDist(racket,a,b){
 // A rigid local-space segment has exactly the same interpolated points.
 // Transform its endpoints once, not every collision sample.
 _sv1.copy(a);racket.worldToLocal(_sv1);
 _sv2.copy(b);racket.worldToLocal(_sv2);
 let best=Infinity;
 for(let i=0;i<=5;i++){
  _sv3.copy(_sv1).lerp(_sv2,i/5);const cy=clamp(_sv3.y,-.022,.190),d=Math.hypot(_sv3.x,_sv3.y-cy,_sv3.z)-.021;
  if(d<best)best=d;
 }
 return best;
}
function handHitsRacketCount(viz){
 const raw=viz.playerNewState?.raw,r=viz.racket;if(!raw||!r)return 0;
 r.updateMatrixWorld(true);
 let pen=0;
 const addPen=(a,b,pad)=>{
  if(!a||!b)return;
  const pa=typeof a.getWorldPosition==='function'?W(a):a;
  const pb=typeof b.getWorldPosition==='function'?W(b):b;
  const d=minSegmentDist(r,pa,pb)-pad;
  if(d<0)pen+=-d;
 };
 addPen(raw.RightHand,raw.RightHandMiddle1,.008);
 for(const d of ['Index','Middle','Ring','Pinky','Thumb']){
  const b1=raw['RightHand'+d+1],b2=raw['RightHand'+d+2],b3=raw['RightHand'+d+3];
  addPen(b1,b2,fingerCapsulePad(d,1));
  addPen(b2,b3,fingerCapsulePad(d,2));
  if(b3){
   const p3=W(b3);
   const tip=p3.clone().add(V(0,.024,0).applyQuaternion(b3.getWorldQuaternion(Q())));
   addPen(p3,tip,fingerCapsulePad(d,3));
  }
 }
 return pen;
}
function setRacketPoseRaw(viz,off,re){
 const base=viz.playerNewState.racketBasePos,baseQ=viz.playerNewState.racketBaseQuat;
 const hand=viz.bones?.RightHand,scale=hand?.getWorldScale?.(V())?.x||1;
 const ox=off.x*0.001/scale,oy=off.y*0.001/scale,oz=off.z*0.001/scale;
 viz.racket.position.set(base.x+ox,base.y+oy,base.z+oz);
 if(baseQ){
  viz.racket.quaternion.copy(baseQ);
  if(re.x||re.y||re.z){const D=Math.PI/180;viz.racket.quaternion.multiply(Q().setFromEuler(new THREE.Euler(re.x*D,re.y*D,re.z*D,'YXZ')));}
 }
 viz.racket.updateWorldMatrix(true,false);
}
function applyRacketOffset(viz){
 const s=viz.playerNewState;if(!s?.racketBasePos)return;
 const offRaw=(lockerGrip(viz,'__arenaRacketOffset'))||null;
 const reRaw=(lockerGrip(viz,'__arenaRacketEuler'))||null;
 const targetOff={x:offRaw&&Number.isFinite(offRaw.x)?offRaw.x:0,y:offRaw&&Number.isFinite(offRaw.y)?offRaw.y:0,z:offRaw&&Number.isFinite(offRaw.z)?offRaw.z:0};
 const targetRe={x:reRaw&&Number.isFinite(reRaw.x)?reRaw.x:0,y:reRaw&&Number.isFinite(reRaw.y)?reRaw.y:0,z:reRaw&&Number.isFinite(reRaw.z)?reRaw.z:0};
 const stopOnHandle=!((lockerGrip(viz,'__arenaGripCollide')===false||lockerGrip(viz,'__arenaFreeRacketDrag')===true));
 if(!stopOnHandle){
  setRacketPoseRaw(viz,targetOff,targetRe);
  s.lastSafeRacketOffset=targetOff;s.lastSafeRacketEuler=targetRe;return;
 }
 const safeOff=s.lastSafeRacketOffset||{x:0,y:0,z:0};
 const safeRe=s.lastSafeRacketEuler||{x:0,y:0,z:0};
 // The hand-local racket transform has not changed. Whole-arm motion
 // cannot change this collision relationship, so reuse accepted alignment.
 if(['x','y','z'].every(k=>targetOff[k]===safeOff[k]&&targetRe[k]===safeRe[k])){
  if(targetOff.x||targetOff.y||targetOff.z||targetRe.x||targetRe.y||targetRe.z)setRacketPoseRaw(viz,targetOff,targetRe);
  return;
 }
 setRacketPoseRaw(viz,safeOff,safeRe);
  const safeHits=handHitsRacketCount(viz);
  setRacketPoseRaw(viz,targetOff,targetRe);
  const targetHits=handHitsRacketCount(viz);
  // Treat hand and racket as separate solid objects: allow moving freely ONLY
  // if total capsule penetration depth does NOT increase!
  if(targetHits<=safeHits+1e-5){
   s.lastSafeRacketOffset=targetOff;s.lastSafeRacketEuler=targetRe;return;
  }
  const lerp=(a,b,t)=>({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t});
  let bestT=0;
  for(let i=1;i<=16;i++){
   const t=i/16;
   setRacketPoseRaw(viz,lerp(safeOff,targetOff,t),lerp(safeRe,targetRe,t));
   if(handHitsRacketCount(viz)>safeHits+1e-5)break;
   bestT=t;
  }
  const finalOff=lerp(safeOff,targetOff,bestT),finalRe=lerp(safeRe,targetRe,bestT);
  setRacketPoseRaw(viz,finalOff,finalRe);
  s.lastSafeRacketOffset=finalOff;s.lastSafeRacketEuler=finalRe;
}
function reset(v){for(const [k,b] of Object.entries(v.bones))b.quaternion.copy(v.rest[k].rotation);}
function rot(b,pitch=0,yaw=0,roll=0){b.quaternion.multiply(Q().setFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ')));}
// Zero-GC scratch vectors/quaternions for orientRacket's 25-iteration loop.
const _orAxis=new THREE.Vector3(),_orTip=new THREE.Vector3(),_orNorm=new THREE.Vector3(),_orGoal=new THREE.Vector3(),_orFore=new THREE.Vector3(),_orN=new THREE.Vector3(),_orFinger=new THREE.Vector3(),_orUp=new THREE.Vector3(0,1,0);
const _orQ0=new THREE.Quaternion(),_orBase=new THREE.Quaternion(),_orQ=new THREE.Quaternion(),_orBest=new THREE.Quaternion(),_orSeed=new THREE.Quaternion();
function orientRacket(viz,wrist,target,F,impulse,roll=0,exact=false,serving=false){
 const b=viz.bones.RightHand,r=viz.racket,s=viz.playerNewState;
 _orAxis.subVectors(target,wrist).normalize();if(_orAxis.lengthSq()<.5)return;
 _orTip.set(0,.63*r.scale.x,0).applyQuaternion(r.quaternion).add(r.position).normalize();
 _orNorm.set(0,0,1).applyQuaternion(r.quaternion);
 b.getWorldQuaternion(_orQ0);
 _orSeed.copy(s.handQ??_orQ0);
 _orN.copy(_orTip).applyQuaternion(_orSeed);
 _orBase.setFromUnitVectors(_orN,_orAxis).multiply(_orSeed);
 _orGoal.copy(impulse?.lengthSq()>1e-8?impulse:F.forward).normalize();
 viz.bones.RightLowerArm.getWorldPosition(_orFore);_orFore.subVectors(wrist,_orFore).normalize();
 _orGoal.addScaledVector(_orAxis,-_orGoal.dot(_orAxis)).normalize();if(_orGoal.lengthSq()<.5)_orGoal.copy(F.right);
 const refQ=s.handQ??_orQ0;
 _orBest.copy(_orBase);let cost=Infinity;
 for(let i=-12;i<=12;i++){
  _orQ.setFromAxisAngle(_orAxis,i*Math.PI/12+roll*.28).multiply(_orBase);
  _orN.copy(_orNorm).applyQuaternion(_orQ);
  _orFinger.copy(_orUp).applyQuaternion(_orQ);
  const bend=_orFore.angleTo(_orFinger);
  const score=(1-Math.abs(_orN.dot(_orGoal)))*(exact?2.8:.64)+Math.max(0,bend-1.15)**2*3+bend*.16+refQ.angleTo(_orQ)*(exact?.18:serving?.15:.62)+(serving?1.1*bend+8*Math.max(0,bend-.72)**2:0);
  if(score<cost){_orBest.copy(_orQ);cost=score;}
 }
 if(!s.handQ)s.handQ=_orBest.clone();else s.handQ.copy(_orBest);
 worldQ(b,_orBest);
}
// Fresh constrained arm-chain contact fit. Project the target onto a
// reachable wrist sphere and choose the least-deforming elbow/shaft guide.
// No old animation or old contact solver dependency.
const rescueType=t=>t==='behindBack'||t==='tweener';
function segmentDistance(p,a,b){const d=b.clone().sub(a);return p.distanceTo(a.clone().addScaledVector(d,clamp(p.clone().sub(a).dot(d)/Math.max(1e-8,d.lengthSq()))));}
function obstacleSet(viz){const b=viz.bones,P=n=>W(b[n]),h=P('Head'),c=P('Chest'),n=P('Neck'),p=P('Hips'),out=[{a:p,b:c,r:.12},{a:c,b:n,r:.13},{a:h,b:h.clone().add(V(0,.14,0)),r:.10}];for(const s of ['Left','Right'])out.push({a:P(s+'UpperLeg'),b:P(s+'LowerLeg'),r:.075},{a:P(s+'LowerLeg'),b:P(s+'Foot'),r:.053});return out;}
function clearance(j,obs){let min=Infinity;for(let i=0;i<3;i++)for(let k=i===0?5:0;k<=12;k++){const p=j[i].clone().lerp(j[i+1],k/12),radius=i===2?(k>9?.068:.012):.03;for(const o of obs)min=Math.min(min,segmentDistance(p,o.a,o.b)-o.r-radius);}return min;}
export function canAnimateUploadedFemaleTrick(type,x,height,z,viz,preview=true,actor=null,ball=null){
 const gate=type==='behindBack'?height>=.60&&height<=1.35&&z>=.24&&z<=.72&&Math.abs(x)<=.48:type==='tweener'?height>=.48&&height<=.78&&z>=.43&&z<=.60&&Math.abs(x)<=.16:false;
 if(!gate||!(viz?.uploadedFemale||viz?.retargetedModel))return false;if(preview)return true;
 // Contact after the newly independent full-body load is validated again
 // by this rig's exact fit; preliminary gate only rejects impossible reach.
 if(!actor||!ball)return gate;
 const b=viz.bones,w=W(b.RightHand),len=w.distanceTo(viz.racket.localToWorld(V(0,.63,0)));return W(b.RightUpperArm).distanceTo(ball)<=viz.lengths.RightLowerArm+viz.lengths.RightHand+len+.16;
}
function contactSolve(viz,target,wristHint,tipHint,pole,F,type=null,corridor=true){
 const b=viz.bones,root=W(b.RightUpperArm),elbow=W(b.RightLowerArm),wrist=W(b.RightHand),racketLength=wrist.distanceTo(viz.racket.localToWorld(V(0,.63,0))),a=viz.lengths.RightLowerArm,c=viz.lengths.RightHand;
 const desired=tipHint.clone().sub(wristHint).normalize(),dirs=[desired,target.clone().sub(root).normalize()],obs=rescueType(type)?obstacleSet(viz):null;
 for(let i=0;i<96;i++){const y=1-2*(i+.5)/96,r=Math.sqrt(1-y*y),angle=i*2.39996323;dirs.push(F.right.clone().multiplyScalar(Math.cos(angle)*r).add(V(0,y,0)).addScaledVector(F.forward,Math.sin(angle)*r));}
 let best=null;for(const d of dirs){const w=target.clone().addScaledVector(d,-racketLength),dist=w.distanceTo(root);if(dist>a+c-.001||dist<Math.abs(a-c)+.002)continue;const poles=obs?[pole,F.right.clone(),F.right.clone().addScaledVector(F.forward,-.6),F.right.clone().add(V(0,-1,0)),F.forward.clone().negate(),F.right.clone().negate()]:[pole];for(const p of poles){const [e,end]=solveTwo(root,w,a,c,p),bend=end.clone().sub(e).angleTo(d),rel=F.unpoint(end),shaft=target.clone().sub(end).normalize(),safe=obs?clearance([root,e,end,target],obs):-Infinity;
 if(obs&&((corridor&&(type==='tweener'&&(Math.abs(rel[0])>.26||rel[1]>.85||shaft.dot(F.forward)>-.35)||type==='behindBack'&&(rel[2]>-.05||rel[0]<-.12)))||bend>1.65||safe<0))continue;
 const cost=w.distanceToSquared(wristHint)*2+e.distanceToSquared(elbow)*.4+desired.angleTo(d)**2*.035+Math.max(0,bend-1.32)**2*.25;if(!best||cost<best.cost)best={e,w:end,tip:target,cost,clearance:safe};}}
 if(best)return best;
 const d=target.clone().sub(root).normalize(),w=root.clone().addScaledVector(d,a+c-.003),[e,end]=solveTwo(root,w,a,c,pole);return{e,w:end,tip:end.clone().addScaledVector(d,racketLength),cost:Infinity};
}
function fullFingerAxes(raw){const list=[];for(const side of ['Right','Left']){const hand=raw[side+'Hand'],q=hand.getWorldQuaternion(Q()),sign=side==='Right'?1:-1;const idx1=raw[side+'HandIndex1'],pnk1=raw[side+'HandPinky1'];const hinge=(idx1&&pnk1)?W(idx1).sub(W(pnk1)).normalize().multiplyScalar(sign):V(0,0,sign).applyQuaternion(q);for(const digit of ['Index','Middle','Ring','Pinky','Thumb'])for(let i=1;i<=3;i++){const b=raw[side+'Hand'+digit+i];if(!b)continue;const worldAxis=digit==='Thumb'?V(.35*sign,.1,sign).normalize().applyQuaternion(q):hinge;const axis=worldAxis.clone().applyQuaternion(b.getWorldQuaternion(Q()).invert());list.push({b,side,digit,i,axis});}}return list;}
// Driver's pressure is an expressive stroke value (ready may be .43),
// not a literal open/close command. A player never releases the handle.
// Full-finger source rigs keep a secure relaxed base grasp, then tighten
// slightly on impact. Thumb opposition is fitted to the actual palm socket.
function fullGripThumb(viz,gripAmount=1){
 const raw=viz.playerNewState.raw,h=viz.bones.RightHand,a=raw.RightHandThumb1,b=raw.RightHandThumb2,c=raw.RightHandThumb3;
 if(!a||!b||!c)return;
 const ga=clamp(gripAmount,0,1.25);
 const qa0=a.quaternion.clone(),qb0=b.quaternion.clone(),qc0=c.quaternion.clone();
 const target=h.localToWorld(V(-.035,.084,.052)),tip=h.localToWorld(V(-.039,.108,.042)),pole=V(.12,.20,.96).applyQuaternion(h.getWorldQuaternion(Q()));
 const [e,w]=solveTwo(W(a),target,W(a).distanceTo(W(b)),W(b).distanceTo(W(c)),pole);aim(a,b,e);aim(b,c,w);
 // The distal thumb has no terminal joint; use its actual longitudinal
 // +Y direction. Keep the final pad opposed against the index/handle.
 const q=c.getWorldQuaternion(Q()),current=V(0,1,0).applyQuaternion(q),dir=tip.sub(W(c)).normalize();if(dir.lengthSq()>.5)worldQ(c,Q().setFromUnitVectors(current,dir).multiply(q));
 // Blend thumb pose smoothly with the Finger Grip slider so ALL 5 digits
 // (4 fingers + thumb) open and close TOGETHER as one coordinated grip!
 if(ga<1){
  const t=clamp(ga,0,1);
  const qa1=a.quaternion.clone(),qb1=b.quaternion.clone(),qc1=c.quaternion.clone();
  a.quaternion.copy(qa0).slerp(qa1,t);
  b.quaternion.copy(qb0).slerp(qb1,t);
  c.quaternion.copy(qc0).slerp(qc1,t);
  a.updateMatrixWorld(true);
 }
 // Also prevent thumb from tunneling into the handle during grip close.
 const stopOnHandle=!((lockerGrip(viz,'__arenaGripCollide')===false||lockerGrip(viz,'__arenaFreeRacketDrag')===true));
 if(stopOnHandle&&ga>0&&thumbTouchesHandle(viz,raw)){
  const qaG=a.quaternion.clone(),qbG=b.quaternion.clone(),qcG=c.quaternion.clone();
  const steps=14;let lastSafe=0;
  for(let s=1;s<=steps;s++){
   const t=s/steps;
   a.quaternion.copy(qa0).slerp(qaG,t);b.quaternion.copy(qb0).slerp(qbG,t);c.quaternion.copy(qc0).slerp(qcG,t);
   a.updateMatrixWorld(true);
   if(thumbTouchesHandle(viz,raw)){break;}
   lastSafe=t;
  }
  a.quaternion.copy(qa0).slerp(qaG,lastSafe);b.quaternion.copy(qb0).slerp(qbG,lastSafe);c.quaternion.copy(qc0).slerp(qcG,lastSafe);
  a.updateMatrixWorld(true);
 }
 const te=(lockerGrip(viz,'__arenaThumbEuler'))||null;
 const tTip=(Number.isFinite(lockerGrip(viz,'__arenaThumbTipBend')))?lockerGrip(viz,'__arenaThumbTipBend'):0;
 const tb=(lockerGrip(viz,'__arenaThumbBones'))||null;
 const useAutoThumb=viz.playerNewState.config?.fingerMode==='full';
 {const D=Math.PI/180;
  if(useAutoThumb&&!tb){
   // Universal photo-matched V-Grip thumb with SOLID COLLISION STOP — solved ONCE & cached per athlete
   // so Android stays at full 60 FPS with 0 per-frame search/collision march overhead!
   const liveDrag=lockerGrip(viz,'__arenaFreeRacketDrag')===true;
   const cacheKey=Math.round(gripAmount*20);
   const st=viz.playerNewState;
   if(!liveDrag&&st.autoThumbCache&&st.autoThumbCache.key===cacheKey){
    const specs=[[a,58],[b,42],[c,24]];
    for(let i=0;i<3;i++){
     const hit=st.autoThumbCache.hits[i];
     if(hit)rot(specs[i][0],hit.dir[0]*specs[i][1]*hit.frac*D,hit.dir[1]*specs[i][1]*hit.frac*D,hit.dir[2]*specs[i][1]*hit.frac*D);
    }
    a.updateMatrixWorld(true);
   }else{
    const midTarget=raw.RightHandMiddle2?W(raw.RightHandMiddle2):(viz.racket?viz.racket.localToWorld(V(0,.095,0)):null);
    const handleUp=viz.racket?V(0,1,0).transformDirection(viz.racket.matrixWorld):V(0,1,0);
    const handleFront=viz.racket?V(0,0,1).transformDirection(viz.racket.matrixWorld):V(0,0,1);
    const targetW=midTarget?midTarget.clone().addScaledVector(handleUp,.024).addScaledVector(handleFront,.016):null;
    const hits=[];
    const pickBest=(bone,deg)=>{
     const q0=bone.quaternion.clone();
     let bestDir=null,bestD=targetW?W(c).distanceTo(targetW):Infinity;
     for(const dir of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){
      bone.quaternion.copy(q0);rot(bone,dir[0]*deg*D,dir[1]*deg*D,dir[2]*deg*D);bone.updateMatrixWorld(true);
      const d=targetW?W(c).distanceTo(targetW):Infinity;
      if(d<bestD){bestD=d;bestDir=dir;}
     }
     bone.quaternion.copy(q0);bone.updateMatrixWorld(true);
     if(!bestDir){hits.push(null);return;}
     let lastSafe=0;const steps=16;
     for(let step=1;step<=steps;step++){
      const t=(step/steps)*0.88;
      bone.quaternion.copy(q0);rot(bone,bestDir[0]*deg*t*D,bestDir[1]*deg*t*D,bestDir[2]*deg*t*D);bone.updateMatrixWorld(true);
      if(thumbTouchesHandle(viz,raw)){break;}
      lastSafe=t;
     }
     bone.quaternion.copy(q0);rot(bone,bestDir[0]*deg*lastSafe*D,bestDir[1]*deg*lastSafe*D,bestDir[2]*deg*lastSafe*D);bone.updateMatrixWorld(true);
     hits.push({dir:bestDir,frac:lastSafe});
    };
    pickBest(a,58);pickBest(b,42);pickBest(c,24);
    if(!liveDrag)st.autoThumbCache={key:cacheKey,hits};
   }
  }
  if(tb&&tb.t1){rot(a,tb.t1*D,0,0);a.updateMatrixWorld(true);}if(tTip!==0||tb&&tb.t2){rot(b,(tTip*0.55+(tb?.t2||0))*D,0,0);b.updateMatrixWorld(true);}if(tTip!==0||tb&&tb.t3){rot(c,(tTip*0.85+(tb?.t3||0))*D,0,0);c.updateMatrixWorld(true);}}
 if(te&&(te.x||te.y||te.z)){
  const D=Math.PI/180,tx=(te.x||0)*D,ty=(te.y||0)*D,tz=(te.z||0)*D;
  const stopOnHandle=!((lockerGrip(viz,'__arenaGripCollide')===false||lockerGrip(viz,'__arenaFreeRacketDrag')===true));
  const baseQ=a.quaternion.clone();
  viz.racket?.updateMatrixWorld?.(true);
  if(stopOnHandle){
   // Continuous step-march from 0 -> 1 so the thumb stops at FIRST contact
   // and can NEVER tunnel through the handle to the other side.
   const steps=Math.max(16,Math.ceil(Math.max(Math.abs(tx),Math.abs(ty),Math.abs(tz))/0.06));
   let lastSafe=0;
   for(let s=1;s<=steps;s++){
    const t=s/steps;
    a.quaternion.copy(baseQ);rot(a,tx*t,ty*t,tz*t);a.updateMatrixWorld(true);
    if(thumbTouchesHandle(viz,raw)){
     let lo=lastSafe,hi=t;
     for(let k=0;k<5;k++){
      const mid=(lo+hi)*.5;
      a.quaternion.copy(baseQ);rot(a,tx*mid,ty*mid,tz*mid);a.updateMatrixWorld(true);
      if(thumbTouchesHandle(viz,raw))hi=mid;else lo=mid;
     }
     lastSafe=lo;break;
    }
    lastSafe=t;
   }
   a.quaternion.copy(baseQ);rot(a,tx*lastSafe,ty*lastSafe,tz*lastSafe);a.updateMatrixWorld(true);
  }else{
   a.quaternion.copy(baseQ);rot(a,tx,ty,tz);a.updateMatrixWorld(true);
  }
 }
}
function segmentHitsHandle(racket,a,b,pad=0.006){
 const from=racket.worldToLocal(a.clone()),to=racket.worldToLocal(b.clone()),p=V();
 for(let i=0;i<=4;i++){
  p.copy(from).lerp(to,i/4);const cy=clamp(p.y,-.022,.190);
  if(Math.hypot(p.x,p.y-cy,p.z)<.021+pad)return true;
 }
 return false;
}
function thumbTouchesHandle(viz,raw){
 const r=viz.racket;if(!r)return false;
 const b1=raw.RightHandThumb1,b2=raw.RightHandThumb2,b3=raw.RightHandThumb3;
 if(b1&&b2&&segmentHitsHandle(r,W(b1),W(b2),.005))return true;
 if(b2&&b3&&segmentHitsHandle(r,W(b2),W(b3),.006))return true;
 if(b3){
  const p3=W(b3);
  const tip=p3.clone().add(V(0,.028,0).applyQuaternion(b3.getWorldQuaternion(Q())));
  if(segmentHitsHandle(r,p3,tip,.005))return true;
 }
 return false;
}
function pointHitsHandle(racket,worldPt,pad=0.007){
 const l=racket.worldToLocal(worldPt.clone());
 const cy=clamp(l.y,-.022,.190);
 return Math.hypot(l.x,l.y-cy,l.z)<.021+pad;
}
function fingerPenetration(viz,raw,digit,jointIndex=1){
 const r=viz.racket;if(!r)return 0;
 const b1=raw['RightHand'+digit+1],b2=raw['RightHand'+digit+2],b3=raw['RightHand'+digit+3];
 let pen=0;
 const add=(a,b,pad)=>{const d=minSegmentDist(r,a,b)-pad;if(d<0)pen+=-d;};
 if(jointIndex<=1&&b1&&b2){
  const p1=W(b1),p2=W(b2);
  add(p1.clone().lerp(p2,.35),p2,fingerCapsulePad(digit,1));
 }
 if(jointIndex<=2&&b2&&b3){
  const p2=W(b2),p3=W(b3);
  add(jointIndex===2?p2.clone().lerp(p3,.25):p2,p3,fingerCapsulePad(digit,2));
 }
 if(b3){
  const p3=W(b3);
  const tip=p3.clone().add(V(0,.024,0).applyQuaternion(b3.getWorldQuaternion(Q())));
  add(jointIndex===3?p3.clone().lerp(tip,.2):p3,tip,fingerCapsulePad(digit,3));
 }
 return pen;
}
function fingerTouchesHandle(viz,raw,digit,jointIndex=1){
 return fingerPenetration(viz,raw,digit,jointIndex)>0;
}
function solveFingers(viz,pressure){
 const s=viz.playerNewState,raw=s.raw;
 if(s.fingerAxes){
  const grip=.97+.06*clamp(Number.isFinite(pressure)?pressure:.5);
  // Source index sits on the bevel as a trigger finger; its proximal
  // segment is longer and the handle crosses much higher at this digit.
  // Using the same curl for all four drives its distal joint THROUGH
  // the grip. Individual flex values fit the actual hand/racket radius.
  // Universal photo-matched V-Grip finger ratios (base > mid > relaxed tip — zero over-bent upper bone!)
  const fullMode=viz.playerNewState.config?.fingerMode==='full';
  const grasp=fullMode
   ?{Index:[1.14,.92,.40],Middle:[1.20,1.00,.45],Ring:[1.20,.98,.42],Pinky:[1.15,.92,.38]}
   :{Index:[.73,.28,.39],Middle:[1.02,.91,.76],Ring:[1.16,.92,.62],Pinky:[1.06,.91,.52]};
  const liveGrip=(Number.isFinite(lockerGrip(viz,'__arenaFingerCurl')))?lockerGrip(viz,'__arenaFingerCurl'):null;
  const rightOpen=liveGrip!==null?liveGrip:(fullMode?1.18:1.0);
  const perFinger=(lockerGrip(viz,'__arenaFingerScale'))||null;
  const palmSpread=(Number.isFinite(lockerGrip(viz,'__arenaPalmSpread')))?clamp(lockerGrip(viz,'__arenaPalmSpread'),-1,1):0;
  const knuckleEuler=(lockerGrip(viz,'__arenaKnuckleEuler'))||null;
  const knucklePalm=(Number.isFinite(lockerGrip(viz,'__arenaKnucklePalm')))?lockerGrip(viz,'__arenaKnucklePalm'):0;
  const stopOnHandle=!((lockerGrip(viz,'__arenaGripCollide')===false||lockerGrip(viz,'__arenaFreeRacketDrag')===true));
  const spreadFan={Index:.18,Middle:.05,Ring:-.08,Pinky:-.20};
  const D=Math.PI/180;
  viz.racket?.updateMatrixWorld?.(true);
  for(const f of s.fingerAxes){
   if(f.side==='Right'&&f.digit==='Thumb')continue;
   const digitMul=f.side==='Right'&&perFinger&&Number.isFinite(perFinger[f.digit])?perFinger[f.digit]:1;
   const gain=f.side==='Right'?grip*rightOpen*digitMul:.18,angle=(f.side==='Right'?grasp[f.digit]:f.digit==='Thumb'?[.38,.49,.23]:[.82,1.10,.72])[f.i-1]*gain;
   if(f.side==='Right'&&f.i===1){
    if(knucklePalm!==0)f.b.quaternion.multiply(Q().setFromAxisAngle(f.axis,knucklePalm*D));
    if(palmSpread!==0)rot(f.b,palmSpread*(spreadFan[f.digit]||0),0,0);
    if(knuckleEuler&&(knuckleEuler.x||knuckleEuler.y||knuckleEuler.z)){
     rot(f.b,(knuckleEuler.x||0)*D,(knuckleEuler.y||0)*D,(knuckleEuler.z||0)*D);
    }
    if(knucklePalm!==0||palmSpread!==0||(knuckleEuler&&(knuckleEuler.x||knuckleEuler.y||knuckleEuler.z)))f.b.updateMatrixWorld(true);
   }
   if(f.side==='Right'&&stopOnHandle&&angle>0){
    const baseQ=f.b.quaternion.clone();
    // Solid capsule contact: allow curling only if penetration does NOT increase,
    // and never bypass collision just because the joint started near the handle!
    const basePen=fingerPenetration(viz,raw,f.digit,f.i);
    const steps=Math.max(12,Math.ceil(Math.abs(angle)/0.06));
    let lastSafe=0;
    for(let st=1;st<=steps;st++){
     const a=angle*(st/steps);
     f.b.quaternion.copy(baseQ).multiply(Q().setFromAxisAngle(f.axis,a));
     f.b.updateMatrixWorld(true);
     if(fingerPenetration(viz,raw,f.digit,f.i)>basePen+1e-5){
      let lo=lastSafe,hi=a;
      for(let k=0;k<5;k++){
       const mid=(lo+hi)*.5;
       f.b.quaternion.copy(baseQ).multiply(Q().setFromAxisAngle(f.axis,mid));
       f.b.updateMatrixWorld(true);
       if(fingerPenetration(viz,raw,f.digit,f.i)>basePen+1e-5)hi=mid;else lo=mid;
      }
      lastSafe=lo;break;
     }
     lastSafe=a;
    }
    f.b.quaternion.copy(baseQ).multiply(Q().setFromAxisAngle(f.axis,lastSafe));
    f.b.updateMatrixWorld(true);
   }else{
    f.b.quaternion.multiply(Q().setFromAxisAngle(f.axis,angle));
   }
  }
  const thumbMul=(lockerGrip(viz,'__arenaFingerScale')&&Number.isFinite(lockerGrip(viz,'__arenaFingerScale').Thumb))?lockerGrip(viz,'__arenaFingerScale').Thumb:1;
  viz.bones.RightHand.updateMatrixWorld(true);fullGripThumb(viz,rightOpen*thumbMul);return;
 }
 for(const side of ['Right','Left'])for(const digit of ['Index','Thumb'])for(let i=1;i<=3;i++){const b=raw[side+'Hand'+digit+i];if(!b)continue;const a=side==='Right'?pressure:.15;rot(b,(digit==='Thumb'?.34:1.05)*a,0,0);}}
// Finger collision depends only on the relative palm/socket geometry, not
// the world-space shoulder, wrist or racket direction. Memoize the exact
// collision-resolved LOCAL rotations. The pressure term only changes curl
// by 6%; eight pressure intervals keep the worst angular difference below
// 0.25 degrees while making the per-frame collision march unnecessary.
// Locker/intro still solve exact pressure; every custom grip setting and
// actual socket transform participates in the cache invalidation key.
const fingerGripSettings=['__arenaFingerCurl','__arenaFingerScale','__arenaPalmSpread','__arenaKnuckleEuler','__arenaKnucklePalm','__arenaThumbEuler','__arenaThumbTipBend','__arenaThumbBones','__arenaGripCollide','__arenaFreeRacketDrag'];
function fingers(viz,pressure,live=false){
 const s=viz.playerNewState,r=viz.racket;
 if(!live||!s.fingerAxes)return solveFingers(viz,pressure);
 const p=Math.round(clamp(Number.isFinite(pressure)?pressure:.5)*8)/8;
 // Fast zero-allocation cache check during live play (avoids JSON.stringify per frame).
 const rp=r.position,rq=r.quaternion,rs=r.scale;
 let changed=!s.fingerCache;
 if(!changed){
  const ck=s.fingerCacheVec;
  if(!ck||ck[0]!==rp.x||ck[1]!==rp.y||ck[2]!==rp.z||ck[3]!==rq.x||ck[4]!==rq.y||ck[5]!==rq.z||ck[6]!==rq.w||ck[7]!==rs.x)changed=true;
 }
 if(!changed&&s.localGrip){
  const sig=fingerGripSettings.map(k=>lockerGrip(viz,k));
  const prev=s.fingerCacheSettings;
  if(!prev||sig.some((v,i)=>v!==prev[i])){changed=true;s.fingerCacheSettings=sig;}
 }
 if(changed){
  s.fingerCache=new Map();
  s.fingerCacheVec=[rp.x,rp.y,rp.z,rq.x,rq.y,rq.z,rq.w,rs.x];
 }
 const cached=s.fingerCache.get(p);
 if(cached){s.fingerCacheHits=(s.fingerCacheHits||0)+1;for(let i=0;i<s.fingerAxes.length;i++)s.fingerAxes[i].b.quaternion.copy(cached[i]);return;}
 solveFingers(viz,p);s.fingerCacheMisses=(s.fingerCacheMisses||0)+1;
 s.fingerCache.set(p,s.fingerAxes.map(f=>f.b.quaternion.clone()));
}
// A canonical geometry-only pose source runs the existing V113 athlete
// updater. It is invisible, never a second match actor or an extra draw.
export function makeUploadedFemale(template,actor,driverTemplate,color,scale=.98,number='07'){return makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{modelId:'uploaded-female',boneScale:.01});}
// Hidden pose drivers need the bone tree, racket transform and real sole
// probes, not a second full avatar/racket mesh hierarchy. Keep any node
// with children (e.g. embedded bones) and exact shoe sampling geometry.
// Recovery props are generated later and mirrored to the visible source.
function stripHiddenDriverMeshes(driver){
 const keep=new Set(Object.values(driver.soleProbe?.rigid||{}).flat()),remove=[];
 driver.group.traverse(o=>{if(o.isMesh&&!o.children.length&&!keep.has(o))remove.push(o);});
 for(const o of remove){o.removeFromParent();o.geometry.dispose();}
 // The skin-only digit branches are not used by the canonical wrist/sole/
 // contact solver; scalar hand-pose channels still animate the detached refs.
 for(const hand of [driver.procedural?.model?.rightHandRig,driver.procedural?.model?.leftHandRig])hand?.frame?.removeFromParent();
 driver.skeletons.clear();driver.hiddenMeshCount=remove.length;
}
export function makeRetargetedAthlete(template,actor,driverTemplate,color,scale=.98,number='07',config={}){
 const modelId=config.modelId||'uploaded-female',sourceYaw=config.sourceYaw??Math.PI,displayName=modelId==='uploaded-female'?'UploadedFemale':modelId;
 const driver=makeProAthlete(driverTemplate,actor,color,scale,number,'procedural');driver.group.visible=false;driver.group.name=displayName+'.PoseDriver';stripHiddenDriverMeshes(driver);
 const group=new THREE.Group();group.name=displayName+'.SourceRig';group.rotation.y=sourceYaw;const factor=1.82*scale/(template.playerNewHeight||1.8995);group.scale.setScalar(factor);actor.root.add(group);
 const rig=clone(template.scene);group.add(rig);rig.position.y-=template.playerNewFloor??-.95164;const {raw,bones}=bindMap(rig);
 const skeletons=new Set(),meshes=[];rig.traverse(o=>{if(o.isSkinnedMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;skeletons.add(o.skeleton);meshes.push(o);}});
 actor.root.updateMatrixWorld(true);const rest=Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,{position:b.position.clone(),rotation:b.quaternion.clone(),scale:b.scale.clone()}])),lengths=Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,b.parent?.isBone?W(b).distanceTo(W(b.parent)):0]));
 const aliases=Object.keys(driver.bones).filter(k=>bones[k]),offsets={};for(const k of aliases)offsets[k]=driver.bones[k].getWorldQuaternion(Q()).invert().multiply(bones[k].getWorldQuaternion(Q()));
 const datum={},driverDatum={};for(const side of ['Left','Right']){datum[side]=W(bones[side+'Foot']).y-actor.root.position.y;driverDatum[side]=W(driver.bones[side+'Foot']).y-actor.root.position.y;}
 const racket=createBadmintonRacket({frameColor:color,gripColor:'#f5f4ec'});racket.name=displayName+'.Racket';racket.userData.frameMaterial=racket.userData.materials.frame;bones.RightHand.add(racket);
 const playerNewState={raw,meshes,driver,offsets,datum,driverDatum,localGrip:actor.label==='YOU',handQ:null,lastContact:null,impactSequence:0,config:{...config,modelId,sourceYaw}};
 const viz={uploadedFemale:modelId==='uploaded-female',retargetedModel:modelId,playerNewState,driver,group,rig,model:rig,bones,rest,lengths,racket,racketMaterial:racket.userData.frameMaterial,skeletons,scale:factor*(config.boneScale??.01),contactQARows:[],motions:{},sportsMotion:null,soleProbe:null,handMorph:null,tints:[],appearanceTints:[],visualStroke:'ready'};
 if(config.fingerMode==='full')playerNewState.fingerAxes=fullFingerAxes(raw);installGrip(viz);actor.body.visible=false;return viz;
}
const driverPosition=o=>V().setFromMatrixPosition(o.matrixWorld);
function driverQuaternion(o){o.matrixWorld.decompose(_sv4,_sq4,_sv5);return _sq4;}
function transformFromDriver(viz,k){const {driver,offsets}=viz.playerNewState;return _sq3.copy(driverQuaternion(driver.bones[k])).multiply(offsets[k]);}
function shiftGroup(viz,worldShift){viz.group.parent.getWorldQuaternion(_sq1);viz.group.position.add(_sv1.copy(worldShift).applyQuaternion(_sq1.invert()));viz.group.updateMatrixWorld(true);}
function driverPole(a,b,c){const base=driverPosition(a),dir=driverPosition(c).sub(base).normalize(),el=driverPosition(b).sub(base);return el.addScaledVector(dir,-el.dot(dir)).normalize();}
function retarget(viz,actor,info={},impact=false,walkout=false){
 const s=viz.playerNewState,d=s.driver,b=viz.bones,db=d.bones,F=frame(actor.root);
 reset(viz);viz.group.position.set(0,0,0);viz.group.rotation.set(0,s.config?.sourceYaw??Math.PI,0);actor.root.updateWorldMatrix(true,false);viz.group.updateMatrixWorld(true);
 for(const k of ['Hips','Spine','Chest','Neck','Head'])worldQ(b[k],transformFromDriver(viz,k));
 // Match the driver centre of mass using a visual group translation;
 // rest/bind positions and the authoritative actor root never change.
 shiftGroup(viz,driverPosition(db.Hips).sub(W(b.Hips)));
 const footGoals={};
 for(const side of ['Left','Right']){const n=side+'Foot',p=driverPosition(db[n]);p.y+=s.datum[side]-s.driverDatum[side];footGoals[side]=p;}
 // Keep both target ankles reachable: proportions can differ slightly
 // from the canonical driver, but no source segment is stretched.
 let lower=0;for(const side of ['Left','Right']){const h=W(b[side+'UpperLeg']),p=footGoals[side],l=viz.lengths[side+'LowerLeg']+viz.lengths[side+'Foot']-.004,xz=Math.hypot(p.x-h.x,p.z-h.z);if(xz<l)lower=Math.min(lower,p.y+Math.sqrt(l*l-xz*xz)-h.y);}
 // The uploaded sources have longer legs than the canonical driver.
 // Its hip height alone produces a deep near-squat in receive. Fit the
 // source's own anatomical knee flexion while keeping its locked ankles.
 const readyGain=!walkout&&!impact&&actor.swing<=0&&!info.serving?d.readyGain||0:0,serving=!walkout&&!impact&&actor.swing<=0&&!!info.serving&&!!info.shuttle,serveRelease=!walkout&&actor.swing>0&&['shortServe','flickServe'].includes(actor.stroke)?1-THREE.MathUtils.smoothstep(actor.swingAge,.04,.24):0;
 if((serving||serveRelease>0||readyGain>0)&&actor.footTargets?.every(f=>f&&!f.swing)){
  const legs=['Left','Right'].map(side=>({hip:W(b[side+'UpperLeg']),ankle:footGoals[side],upper:viz.lengths[side+'LowerLeg'],lower:viz.lengths[side+'Foot']}));
  // Athletic upright pro-ready knee flex (20°) — prevents repeated deep squatting.
  const dy=readyPelvisCorrection(legs,{flexDegrees:serving||serveRelease>0?18:20,maxRaise:.22,maxLower:.04})*(serving?1:serveRelease||readyGain);
  s.smoothReadyDy=s.smoothReadyDy==null?dy:s.smoothReadyDy+(dy-s.smoothReadyDy)*.18;
  shiftGroup(viz,V(0,s.smoothReadyDy,0));lower=0;
  for(const side of ['Left','Right']){const h=W(b[side+'UpperLeg']),p=footGoals[side],l=viz.lengths[side+'LowerLeg']+viz.lengths[side+'Foot']-.004,xz=Math.hypot(p.x-h.x,p.z-h.z);if(xz<l)lower=Math.min(lower,p.y+Math.sqrt(l*l-xz*xz)-h.y);}
 }else if(s.smoothReadyDy!=null){
  s.smoothReadyDy*=.82;if(Math.abs(s.smoothReadyDy)<.001)s.smoothReadyDy=null;
  else shiftGroup(viz,V(0,s.smoothReadyDy,0));
 }
 let entranceGuides=null;
 if(walkout&&info.walkoutSample&&isUprightEntrance(info.walkoutSample)){
  const guides=entranceGuides=['Left','Right'].map((side,i)=>{const g=footGuide(info.walkoutSample,i===0,s.datum[side]);footGoals[side]=g.target;return g;});
  shiftGroup(viz,V(0,uprightWalkoutHeight(viz,guides,info.walkoutSample),0));
 }else if(lower<-.001)shiftGroup(viz,V(0,Math.max(-.20,lower),0));
 const fit=()=>{for(const [i,side] of ['Left','Right'].entries()){
  if(entranceGuides){fitWalkoutLeg(viz,side,entranceGuides[i],info.walkoutSample);continue;}
  const a=side+'UpperLeg',l=side+'LowerLeg',f=side+'Foot',pole=driverPole(db[a],db[l],db[f]),shoeQ=transformFromDriver(viz,f),lock=actor.footTargets?.[i],grounded=!(actor.motion?.jump>0);
  const planted=grounded&&(lock&&!lock.swing||side==='Right'&&d.reachVisual?.leadAnchor),low=grounded&&footGoals[side].y-actor.root.position.y<.27;
  const floor=planted?.005:low?Math.max(.005,walkout?sourceSoleHeight(d,side):.005):NaN;
  const fastDatum=!walkout&&!impact?s.datum[side]:null;
  alignSourceSole(viz,side,footGoals[side],pole.lengthSq()>.1?pole:F.forward,F.right,shoeQ,floor,fastDatum);
 }};
 fit();
 if(entranceGuides){const adjustment=walkoutSolePelvisAdjustment(viz,entranceGuides,info.walkoutSample);if(Math.abs(adjustment)>.0001){shiftGroup(viz,V(0,adjustment,0));fit();}}
 const armPole=side=>{const a=side+'UpperArm',l=side+'LowerArm',h=side+'Hand',p=driverPole(db[a],db[l],db[h]);return p.lengthSq()>.1?p:F.right.clone().multiplyScalar(side==='Right'?1:-1).add(V(0,-.5,0));};
 const offTarget=driverPosition(db.LeftHand),offPole=armPole('Left');if(readyGain>0)offTarget.lerp(W(b.LeftUpperArm).addScaledVector(F.right,-.145).addScaledVector(F.forward,.30).add(V(0,-.245,0)),readyGain);
 if(viz.retargetedModel==='playermiii'&&info.phase==='menu'&&!serving&&!walkout&&!impact&&actor.swing<=0){
  // In Locker/menu preview, let the non-racket arm rest naturally down near the hip/thigh.
  // During live gameplay (info.phase!=='menu'), keep the standard badminton ready position!
  const restHand=W(b.LeftUpperArm).addScaledVector(F.right,-.075).addScaledVector(F.forward,.12).add(V(0,-.46,0));
  offTarget.copy(restHand);
  offPole.copy(F.right).multiplyScalar(-.60).addScaledVector(F.forward,-.30).add(V(0,-.75,0));
 }
 limb(viz,'LeftUpperArm','LeftLowerArm','LeftHand',offTarget,offPole);worldQ(b.LeftHand,transformFromDriver(viz,'LeftHand'));
 if(viz.retargetedModel==='playermiii'&&!serving&&!walkout){
  // Straighten non-racket wrist along forearm & turn palm naturally inward toward thigh.
  if(viz.rest.LeftHand)b.LeftHand.quaternion.copy(viz.rest.LeftHand.rotation);
  rot(b.LeftHand,.06,.12,0);
  for(const dig of ['Index','Middle','Ring','Pinky']){
   for(const j of [1,2,3]){
    const k='source:LeftHand'+dig+j,fb=b[k];
    if(fb&&viz.rest[k]){fb.quaternion.copy(viz.rest[k].rotation);rot(fb,j===1?.16:j===2?.22:.14,0,0);}
   }
  }
 }
 const handTarget=driverPosition(db.RightHand),tipTarget=V(0,.63,0).applyMatrix4(d.racket.matrixWorld),pole=armPole('Right'),stroke=d.visualStroke||actor.stroke;
 if(readyGain>0){const guide=W(b.RightUpperArm).addScaledVector(F.right,.105).addScaledVector(F.forward,.36).add(V(0,-.23,0));handTarget.lerp(guide,readyGain);tipTarget.lerp(guide.clone().addScaledVector(F.right,-.10).addScaledVector(F.forward,.37).add(V(0,.29,0)),readyGain);}
 if(serving){const g=serveRacketGuide(info.shuttle,W(b.RightUpperArm),F.right,F.forward,W(b.RightHand).distanceTo(viz.racket.localToWorld(V(0,.63,0))),viz.lengths.RightLowerArm+viz.lengths.RightHand,info.serveCharge,stroke==='flickServe');handTarget.copy(g.hand);tipTarget.copy(g.tip);pole.copy(g.pole);}
 let wrist=limb(viz,'RightUpperArm','RightLowerArm','RightHand',handTarget,pole),tip=tipTarget,solved=null;
 if(impact&&actor.contactPos){
  const point=actor.contactPos,range=viz.lengths.RightLowerArm+viz.lengths.RightHand+wrist.distanceTo(viz.racket.localToWorld(V(0,.63,0))),dist=point.distanceTo(W(b.RightUpperArm));
  if(dist>range-.008){const shift=point.clone().sub(W(b.RightUpperArm)).normalize().multiplyScalar(clamp(dist-range+.013,0,.13));shift.y=clamp(shift.y,-.10,.12);shiftGroup(viz,shift);fit();}
  solved=contactSolve(viz,point,handTarget,tipTarget,pole,F,stroke);aim(b.RightUpperArm,b.RightLowerArm,solved.e);aim(b.RightLowerArm,b.RightHand,solved.w);wrist=W(b.RightHand);tip=solved.tip;
 }else if(rescueType(stroke)&&(actor.swing>0||info.preview)&&!walkout){
  const len=wrist.distanceTo(viz.racket.localToWorld(V(0,.63,0))),actualTip=wrist.clone().addScaledVector(tip.clone().sub(wrist).normalize(),len),obs=obstacleSet(viz);
  if(clearance([W(b.RightUpperArm),W(b.RightLowerArm),wrist,actualTip],obs)<.003){for(const k of [0,.28,.60,1]){const t=actualTip.clone().lerp(F.at([.66,.87,.14]),k),r=contactSolve(viz,t,wrist,tip,pole,F,stroke,false);if(Number.isFinite(r.clearance)&&r.clearance>=0){aim(b.RightUpperArm,b.RightLowerArm,r.e);aim(b.RightLowerArm,b.RightHand,r.w);wrist=W(b.RightHand);tip=r.tip;break;}}}
 }
 // Match the existing driver's string plane as well as its trajectory.
 const normal=V(0,0,1).applyQuaternion(driverQuaternion(d.racket));
 // Keep the base racket pose while orientRacket solves the wrist, so rotating/twisting
 // the racket in the Locker NEVER twists the wrist bone!
 if(viz.playerNewState?.racketBasePos&&(!viz.racket.position.equals(s.racketBasePos)||!viz.racket.quaternion.equals(s.racketBaseQuat)))setRacketPoseRaw(viz,{x:0,y:0,z:0},{x:0,y:0,z:0});
 orientRacket(viz,wrist,tip,F,normal,0,impact,serving);
 applyRacketOffset(viz);
 const we=(lockerGrip(viz,'__arenaWristEuler'))||null;
 const liveWrist=(Number.isFinite(lockerGrip(viz,'__arenaWristAngle')))?lockerGrip(viz,'__arenaWristAngle'):0;
 const wx=we&&Number.isFinite(we.x)?we.x:liveWrist,wy=we&&Number.isFinite(we.y)?we.y:0,wz=we&&Number.isFinite(we.z)?we.z:0;
 if(wx!==0||wy!==0||wz!==0){const D=Math.PI/180;rot(b.RightHand,wx*D,wy*D,wz*D);b.RightHand.updateMatrixWorld(true);}
 fingers(viz,d.gripPressure??.8,!walkout&&info.phase!=='menu'&&info.phase!=='result');
 if(serving)s.servePinch=sourceServePinch(s.raw,b.LeftHand,info.shuttle.clone().add(V(0,.034,0)),F.right,F.forward,target=>limb(viz,'LeftUpperArm','LeftLowerArm','LeftHand',target,F.right.clone().multiplyScalar(-.38).add(V(0,-.92,0)).addScaledVector(F.forward,.16)));else s.servePinch=null;
 if(impact&&actor.contactPos){const point=actor.contactPos,actual=viz.racket.localToWorld(V(0,.63,0));viz.trickSafe=rescueType(stroke)?Number.isFinite(solved?.clearance)&&solved.clearance>=0&&actual.distanceTo(point)<.006:null;viz.trickClearance=solved?.clearance??null;viz.impact={seq:++s.impactSequence,stroke:actor.stroke,visualStroke:stroke,error:actual.distanceTo(point),target:point.toArray(),racket:actual.toArray(),age:actor.swingAge,uploadedFemale:viz.uploadedFemale,retargetedModel:viz.retargetedModel};viz.contactQARows.push(viz.impact);if(viz.contactQARows.length>512)viz.contactQARows.shift();s.lastContact=point;}
 viz.visualStroke=stroke;viz.whip=d.whip;viz.reachVisual=d.reachVisual;actor.root.updateWorldMatrix(true,false);viz.group.updateMatrixWorld(true);
 // Skip redundant manual sk.update() during live play — WebGLRenderer updates
 // bone matrices once right before drawing, saving an entire pass per player.
 if(walkout||impact)for(const sk of viz.skeletons)sk.update();
}
// Existing V113 recovery choreography runs on the hidden driver too.
// Mirror only its handheld prop into the actual source left palm, keeping
// the original station and effects in world space without duplicate props.
function mirrorRecoveryProps(viz){
 const d=viz.driver,props=d.recoveryProps;if(!props)return;const s=viz.playerNewState,b=viz.bones.LeftHand,old=d.bones.LeftHand;
 s.heldProps??={};for(const name of ['bottle','towel']){const model=props[name];if(!model)continue;let copy=s.heldProps[name];if(!copy){copy=model.clone(true);copy.name='UploadedFemale.'+name;b.add(copy);s.heldProps[name]=copy;}
 copy.visible=model.visible;if(!copy.visible)continue;const worldPos=W(model).add(W(b).sub(W(old))),worldQuat=model.getWorldQuaternion(Q()),worldScale=model.getWorldScale(V()),handScale=b.getWorldScale(V());copy.position.copy(b.worldToLocal(worldPos));copy.quaternion.copy(b.getWorldQuaternion(Q()).invert().multiply(worldQuat));copy.scale.set(worldScale.x/handScale.x,worldScale.y/handScale.y,worldScale.z/handScale.z);copy.updateMatrixWorld(true);
 }
}
export function updateUploadedFemale(viz,actor,dt,info){
 const s=viz.playerNewState,d=s.driver,impact=actor.swing>0&&actor.swingMode==='contact'&&actor.contactPos&&actor.swingAge<.10&&s.lastContact!==actor.contactPos;
 if(!s.lastRoot||Math.hypot(actor.x-s.lastRoot.x,actor.z-s.lastRoot.z)>1.05||s.lastPhase!=='ready'&&info.phase==='ready')s.handQ=null;
 s.lastRoot={x:actor.x,z:actor.z};s.lastPhase=info.phase;
 // If visiting Locker after another model, reattach hidden driver only
 // to this actor; no previous athlete variant's own runtime is reused.
 if(d.group.parent!==actor.root)actor.root.add(d.group);d.group.visible=false;
 updateProAthlete(d,actor,dt,info);retarget(viz,actor,info,impact,false);if(info.phase==='recovery'||d.recoveryProps)mirrorRecoveryProps(viz);
}
export function getUploadedFemaleQA(viz){if(!(viz?.uploadedFemale||viz?.retargetedModel))return null;return{boneCount:Object.keys(viz.bones).length,bindInvariant:Object.entries(viz.bones).every(([k,b])=>b.position.equals(viz.rest[k].position)&&b.scale.equals(viz.rest[k].scale)),driver:viz.uploadedFemale?'V113 canonical procedural athlete':'current canonical procedural athlete',model:viz.retargetedModel??'uploaded-female',impact:viz.impact??null,racketParent:viz.racket.parent?.name,visualStroke:viz.visualStroke};}
export function poseUploadedFemaleWalkout(actor,s,visibleSaved=rememberWalkout(actor)){
 const viz=actor.pro,d=viz.driver,proxy={...actor,pro:d},saved=rememberWalkout(proxy),handQ=viz.playerNewState.handQ;
 // V113's actual walk-out choreography is sampled on the canonical
 // driver, then mapped to the uploaded mesh's exact original bone lengths.
 try{poseWalkout(proxy,s,saved);viz.playerNewState.handQ=null;retarget(viz,actor,{walkoutSample:s},false,true);
 if(s.settle>0){for(const t of visibleSaved.transforms){if(t.o===viz.group||t.o===viz.racket)t.o.position.lerp(t.p,s.settle);if(t.o===viz.group||t.o===viz.racket||t.o.isBone)t.o.quaternion.slerp(t.q,s.settle);}actor.root.updateMatrixWorld(true);}
 return{legs:walkoutLegMetrics(viz,s),root:actor.root.position.toArray(),yaw:s.yaw,head:W(viz.bones.Head).toArray(),facing:frame(actor.root).forward.toArray(),leftHand:W(viz.bones.LeftHand).toArray(),rightHand:W(viz.bones.RightHand).toArray(),feet:[W(viz.bones.LeftFoot).toArray(),W(viz.bones.RightFoot).toArray()],racketTip:viz.racket.localToWorld(V(0,.81,0)).toArray()};}
 finally{viz.playerNewState.handQ=handQ;for(const {o,p,q,s:scale,e} of saved.transforms)if(o!==actor.root&&o!==actor.shadow){o.position.copy(p);if(e)o.rotation.copy(e);else o.quaternion.copy(q);o.scale.copy(scale);}if(saved.handShape&&d.handMorph)for(let i=0;i<saved.handShape.length;i++)d.handMorph.morphTargetInfluences[i]=saved.handShape[i];}
}

// Shared retarget family API. Female names remain compatibility aliases.
export const updateRetargetedAthlete=updateUploadedFemale,poseRetargetedWalkout=poseUploadedFemaleWalkout,canAnimateRetargetedTrick=canAnimateUploadedFemaleTrick,getRetargetedQA=getUploadedFemaleQA;
