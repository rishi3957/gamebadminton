/* Uploaded Mixamo character: the original skinned mesh, native 52-bone
 * hierarchy and Walking/Running clips. Rotation-only animation, always.
 * Arena's authoritative actor root, contact and clock are not modified. */
import * as THREE from '../three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {loadCachedModel} from './model-cache.mjs?v=103';
import {clone} from './vendor/SkeletonUtils.js';
import {createBadmintonRacket} from './procedural-racket.js?v=86';
import {sampleKineticWhipStroke,strokePreparationWindow,strokeBasePose,blendStrokePose,visualStrokeType,strokeTorsoYaw,isKineticWhipStroke,kineticWhipClock} from './badminton-kinetics.js?v=86';
import {solveVisualContactChain} from './contact-chain.js?v=86';
import {torsoReachTurn,torsoReachLimits} from './contact-torso.js?v=86';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),W=o=>o.getWorldPosition(V()),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),smooth=n=>{n=clamp(n);return n*n*(3-2*n);},damp=(a,b,dt,k=18)=>a+(b-a)*(1-Math.exp(-Math.max(0,dt)*k));
const strip=n=>n.replace(/^mixamorig[:_]?/i,'');
const canonical={Hips:'Hips',Spine:'Spine',Chest:'Spine2',Neck:'Neck',Head:'Head',RightUpperArm:'RightArm',RightLowerArm:'RightForeArm',RightHand:'RightHand',LeftUpperArm:'LeftArm',LeftLowerArm:'LeftForeArm',LeftHand:'LeftHand',RightUpperLeg:'RightUpLeg',RightLowerLeg:'RightLeg',RightFoot:'RightFoot',LeftUpperLeg:'LeftUpLeg',LeftLowerLeg:'LeftLeg',LeftFoot:'LeftFoot'};
const IDLE={hand:[.36,1.10,-.31],tip:[-.09,1.27,-.60],off:[-.28,1.10,-.25],elbow:[.85,.02,-.06],twist:0,lean:.17};
const SERVE={hand:[.25,.83,.02],tip:[.16,1.10,-.44],off:[-.1,1.25,-.29],twist:.18,lean:.08};
const CONTACT_QA=typeof location!=='undefined'&&new URLSearchParams(location.search).has('contactqa');
function boneMap(rig){const raw={},bones={},used=new Set();rig.traverse(o=>{if(o.isBone)raw[strip(o.name)]=o;});for(const [key,name] of Object.entries(canonical)){const b=raw[name];if(!b)throw Error('Missing Mixamo bone '+name);bones[key]=b;used.add(b);}for(const [name,b] of Object.entries(raw))if(!used.has(b))bones['mixamorig:'+name]=b;return {bones,raw};}
let templatePromise;
export async function loadMixamoAthlete(){
 if(!templatePromise)templatePromise=(async()=>{
  const t=await loadCachedModel(new GLTFLoader(),new URL('./mixamo-player.glb',import.meta.url));const {raw}=boneMap(t.scene);if(Object.keys(raw).length!==52)throw Error('Expected 52 uploaded Mixamo bones');
  console.info('[Arena Mixamo] source skeleton (52 bones):',Object.keys(raw).map(n=>'mixamorig:'+n));
  const box=new THREE.Box3().setFromObject(t.scene);t.mixamoHeight=box.max.y-box.min.y;t.mixamoFloor=box.min.y;
  // Native source clips contain position/scale channels for EVERY bone.
  // Strip them entirely. Keep actual quaternion tracks byte-for-byte.
  t.rotationClips=Object.fromEntries(t.animations.map(c=>[c.name,new THREE.AnimationClip(c.name,c.duration,c.tracks.filter(t=>t.name.endsWith('.quaternion')).map(t=>t.clone()))]));
  if(!t.rotationClips.Walking||!t.rotationClips.Running)throw Error('Uploaded Walking/Running clips missing');
  t.sportsMotion=null;return t;
 })().catch(e=>{templatePromise=null;throw e;});
 return templatePromise;
}
function worldQ(o,q){o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q));o.updateMatrixWorld(true);}
function aim(a,b,end){
 const start=W(a),old=W(b).sub(start),d=end.clone().sub(start);if(old.lengthSq()<1e-10||d.lengthSq()<1e-10)return;
 worldQ(a,Q().setFromUnitVectors(old.normalize(),d.normalize()).multiply(a.getWorldQuaternion(Q())));
}
function joint(a,end,l1,l2,hint){
 const axis=end.clone().sub(a),raw=axis.length();if(raw<1e-7)axis.set(0,-1,0);else axis.divideScalar(raw);
 const d=clamp(raw,Math.abs(l1-l2)+.004,l1+l2-.003),pole=hint.clone().addScaledVector(axis,-hint.dot(axis));
 if(pole.lengthSq()<1e-8){pole.set(0,0,1).addScaledVector(axis,-axis.z);if(pole.lengthSq()<1e-8)pole.set(1,0,0).addScaledVector(axis,-axis.x);}pole.normalize();
 const x=(d*d+l1*l1-l2*l2)/(2*d);return [a.clone().addScaledVector(axis,x).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-x*x))),a.clone().addScaledVector(axis,d)];
}
function limb(viz,a,b,c,target,hint){const o=viz.bones,l1=viz.lengths[b],l2=viz.lengths[c],j=joint(W(o[a]),target,l1,l2,hint);aim(o[a],o[b],j[0]);aim(o[b],o[c],j[1]);return W(o[c]);}
function restWorld(viz,o){const q=viz.mixamo.restWorld.get(o);return viz.group.getWorldQuaternion(Q()).multiply(q);}
function local(actor,a){return actor.root.localToWorld(V(...a));}
function gripDefault(){
 // Mixamo RightHand local +Y follows its fingers; +X follows thumb/index,
 // +Z is the curl plane. Seat the wrapped handle across the actual palm.
 const shaft=V(.91,.39,.13).normalize(),normal=V(0,0,1).addScaledVector(shaft,-shaft.z).normalize(),x=shaft.clone().cross(normal).normalize(),q=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,shaft,normal)),e=new THREE.Euler().setFromQuaternion(q,'XYZ'),p=V(.006,.114,.020).addScaledVector(shaft,-.060);
 return {rx:e.x,ry:e.y,rz:e.z,px:p.x,py:p.y,pz:p.z,skeleton:false};
}
function applyGrip(viz){
 const g=viz.mixamo.grip;viz.racket.position.set(g.px,g.py,g.pz);viz.racket.rotation.set(g.rx,g.ry,g.rz,'XYZ');
 // Root scale normalizes the uploaded 1.9m body, never a bone.
 viz.racket.scale.setScalar(.86/viz.scale);viz.racket.updateMatrixWorld(true);
}
export function getMixamoGrip(viz){return viz?.mixamo?{...viz.mixamo.grip}:null;}
export function setMixamoGrip(viz,patch={}){
 if(!viz?.mixamo)return false;const g=viz.mixamo.grip;
 for(const k of ['rx','ry','rz','px','py','pz']){const alt=k[0]==='p'?k[1]:k,n=Number(patch[k]??patch[alt]);if(Number.isFinite(n))g[k]=clamp(n,k[0]==='r'?-Math.PI*4:-.35,k[0]==='r'?Math.PI*4:.35);}
 if(typeof patch.skeleton==='boolean')setMixamoSkeleton(viz,patch.skeleton);applyGrip(viz);return getMixamoGrip(viz);
}
export function resetMixamoGrip(viz){if(!viz?.mixamo)return false;const show=viz.mixamo.grip.skeleton;viz.mixamo.grip=gripDefault();setMixamoSkeleton(viz,show);applyGrip(viz);return getMixamoGrip(viz);}
export function setMixamoSkeleton(viz,visible){if(!viz?.mixamo)return false;viz.mixamo.grip.skeleton=!!visible;viz.mixamo.helper.visible=!!visible;if(visible)paintSkeleton(viz);return true;}
export function refreshMixamoSkeleton(viz){if(viz?.mixamo)paintSkeleton(viz);}
function paintSkeleton(viz){const m=viz.mixamo;if(!m.helper.visible)return;viz.group.updateMatrixWorld(true);const a=m.helper.geometry.attributes.position;let i=0;for(const [parent,child] of m.links){const p=viz.group.worldToLocal(W(parent)),q=viz.group.worldToLocal(W(child));a.setXYZ(i++,p.x,p.y,p.z);a.setXYZ(i++,q.x,q.y,q.z);}a.needsUpdate=true;}
function makeFingerAxes(raw,restWorld){const out=[];for(const side of ['Right','Left']){const hand=raw[side+'Hand'];const handQ=hand.getWorldQuaternion(Q());for(const digit of ['Index','Middle','Ring','Pinky','Thumb'])for(let i=1;i<=3;i++){const b=raw[side+'Hand'+digit+i];if(!b)continue;const axis=(digit==='Thumb'?V(.45*(side==='Right'?1:-1),0,side==='Right'?1:-1).normalize():V(side==='Right'?1:-1,0,0)).applyQuaternion(handQ).applyQuaternion(b.getWorldQuaternion(Q()).invert()).normalize();out.push({b,side,digit,i,axis,base:b.quaternion.clone()});}}return out;}
function fingers(viz,pressure=.82,free=.15){for(const f of viz.mixamo.fingers){const amount=f.side==='Right'?pressure:free,ang=f.digit==='Thumb'?[.60,.52,.23][f.i-1]:[1.04,1.17,.57][f.i-1];f.b.quaternion.copy(f.base).multiply(Q().setFromAxisAngle(f.axis,ang*amount));}}
export function makeMixamoAthlete(template,actor,color,scale=.98,number='07',style='mixamo'){
 const group=new THREE.Group();group.name='ArenaMixamoAthlete';group.rotation.y=Math.PI;const factor=1.82/(template.mixamoHeight||1.9)*(Number.isFinite(scale)&&scale>0?scale:.98);group.scale.setScalar(factor);actor.root.add(group);
 const rig=clone(template.scene),{bones,raw}=boneMap(rig);group.add(rig);rig.position.y-=template.mixamoFloor||0;
 const skeletons=new Set(),meshes=[];rig.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;o.castShadow=true;o.receiveShadow=true;skeletons.add(o.skeleton);meshes.push(o);}});
 actor.root.updateMatrixWorld(true);const inv=group.getWorldQuaternion(Q()).invert(),restWorld=new Map(Object.values(raw).map(b=>[b,inv.clone().multiply(b.getWorldQuaternion(Q()))]));
 const rest=Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,{position:b.position.clone(),rotation:b.quaternion.clone(),scale:b.scale.clone()}]));
 const lengths=Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,b.parent?.isBone?W(b).distanceTo(W(b.parent)):0]));
 const racket=createBadmintonRacket({frameColor:actor.racketMaterial?.color?'#'+actor.racketMaterial.color.getHexString():'#28bad1',gripColor:'#f4f4ee'});racket.name='ProRacket';racket.userData.materials.tape.color.set('#eeeee8');bones.RightHand.add(racket);
 const mixer=new THREE.AnimationMixer(rig),walk=mixer.clipAction(template.rotationClips.Walking),run=mixer.clipAction(template.rotationClips.Running);for(const a of [walk,run]){a.enabled=true;a.setLoop(THREE.LoopRepeat,Infinity);a.setEffectiveWeight(0);a.play();}
 const tracks={};for(const [name,c] of Object.entries(template.rotationClips))tracks[name]=Object.fromEntries(c.tracks.map(t=>[strip(t.name.split('.')[0]),t.createInterpolant()]));
 const links=Object.values(raw).filter(b=>b.parent?.isBone).map(b=>[b.parent,b]),lineGeo=new THREE.BufferGeometry();lineGeo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(links.length*6),3).setUsage(THREE.DynamicDrawUsage));const helper=new THREE.LineSegments(lineGeo,new THREE.LineBasicMaterial({color:0x53e7ef,depthTest:false,depthWrite:false,transparent:true,opacity:.9}));helper.name='MixamoSkeletonDebug';helper.renderOrder=100;helper.frustumCulled=false;helper.visible=false;group.add(helper);
 const footData={};for(const s of ['Left','Right']){const foot=bones[s+'Foot'],toe=raw[s+'ToeBase'];footData[s]={ankle:group.worldToLocal(W(foot)).y*factor,toe:group.worldToLocal(W(toe)).y*factor};}
 const grip=gripDefault(),mixamo={raw,boneNames:Object.keys(raw).map(n=>'mixamorig:'+n),restWorld,mixer,walk,run,tracks,clips:template.rotationClips,move:0,runWeight:0,grip,helper,links,feet:footData,fingers:makeFingerAxes(raw,restWorld),meshes,pose:null,previousHand:null,lastRoot:null,lastPhase:null,footGroupY:0};
 const viz={group,rig,bones,rest,lengths,scale:factor,racket,skeletons,soleProbe:null,handMorph:null,tints:[],appearanceTints:[],motions:{},sportsMotion:null,locomotionPhase:0,gaitName:'ready',gaitSample:null,baseRotations:{},pose:null,lastStroke:'ready',mixamo,contactQARows:[],racketMaterial:racket.userData.materials.frame};
 // Keep source geometry/material untouched (optional appearance adapter
 // may clone material separately). All canonical aliases are unique.
 for(const s of skeletons)s.update();actor.body.visible=false;applyGrip(viz);return viz;
}
function readyFootTargets(viz,actor,forward,right){
 return ['Left','Right'].map((s,i)=>{const f=actor.footTargets?.[i],datum=viz.mixamo.feet[s].ankle;
  return f?.position?V(f.position.x,f.position.y+datum-.130,f.position.z):actor.root.position.clone().addScaledVector(right,i? .23:-.23).addScaledVector(forward,i?.065:-.065).add(V(0,datum,0));});
}
function fitLegs(viz,actor,targets,forward,right){
 for(const [i,s] of ['Left','Right'].entries()){limb(viz,s+'UpperLeg',s+'LowerLeg',s+'Foot',targets[i],forward.clone().addScaledVector(right,i?.10:-.10));
  worldQ(viz.bones[s+'Foot'],restWorld(viz,viz.bones[s+'Foot']));const toe=viz.mixamo.raw[s+'ToeBase'];if(toe)toe.quaternion.copy(viz.rest['mixamorig:'+s+'ToeBase'].rotation);}
}
function standHeight(viz,actor,targets,flex=31){
 let y=0,n=0;for(const[i,s]of ['Left','Right'].entries()){const h=W(viz.bones[s+'UpperLeg']),a=targets[i],l1=viz.lengths[s+'LowerLeg'],l2=viz.lengths[s+'Foot'],d=Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(flex*Math.PI/180)),horiz=Math.hypot(h.x-a.x,h.z-a.z);if(horiz<d){y+=a.y+Math.sqrt(d*d-horiz*horiz)-h.y;n++;}}
 return n?clamp(y/n,-.19,.075):0;
}
function clipGround(viz,actor){
 // Cheap root grounding from the native ankle/toe landmarks. Rotation-only
 // locomotion retains the authored Mixamo stride; no bones stretch.
 let y=Infinity;for(const s of ['Left','Right']){const a=W(viz.bones[s+'Foot']).y-viz.mixamo.feet[s].ankle,b=W(viz.mixamo.raw[s+'ToeBase']).y-viz.mixamo.feet[s].toe;y=Math.min(y,a,b);}
 return Number.isFinite(y)?clamp(actor.root.position.y-y,-.14,.14):0;
}
function poseGuide(viz,actor,info){
 const base=info.serving?SERVE:IDLE,ball=actor.contactPos||info.plannedContact,raw=actor.swing>0?actor.stroke:info.preview,type=ball?visualStrokeType(raw,ball.y,ball.z,(ball.x-actor.x)*actor.side):raw;
 let pose=strokeBasePose(base),phase=null,t=0,duration=strokePreparationWindow(type);
 if(actor.swing>0){phase=actor.swingMode==='dry'?'dry':'post';t=clamp(actor.swingAge/Math.max(.12,actor.strokeDuration));duration=actor.strokeDuration;}
 else if(info.serving&&info.serveCharge>0){phase='prep';t=clamp(info.serveCharge/.44,0,.83);}
 else if(info.preview&&!info.serving){phase='prep';t=clamp(1-(info.remaining??duration)/duration);}
 if(phase&&isKineticWhipStroke(type))pose=sampleKineticWhipStroke({type,phase,t,base,duration,impact:phase==='post'?viz.contactPose:null});
 return {pose,type:type||'ready',phase,t,duration};
}
function handFrame(viz,wrist,goal,forearm,forward,right,{impulse=null,contact=false,dt=1/60,roll=0}={}){
 const hand=viz.bones.RightHand,axis=goal.clone().sub(wrist).normalize();if(axis.lengthSq()<.5)return;
 const tipLocal=V(0,.63,0).applyQuaternion(viz.racket.quaternion).multiplyScalar(viz.racket.scale.x).add(viz.racket.position).normalize(),localNormal=V(0,0,1).applyQuaternion(viz.racket.quaternion);
 const current=hand.getWorldQuaternion(Q()),old=tipLocal.clone().applyQuaternion(current),base=Q().setFromUnitVectors(old,axis).multiply(current),f=forearm.clone().normalize(),wanted=(impulse?.lengthSq()>1e-7?impulse:forward).clone();wanted.addScaledVector(axis,-wanted.dot(axis));if(wanted.lengthSq()<1e-7)wanted.copy(right).addScaledVector(axis,-right.dot(axis));wanted.normalize();
 let best=base,cost=Infinity;
 // Roll about the wrist-to-stringbed axis (not the shaft alone): even a
 // cross-palm grip offset then keeps the exact shuttle target unchanged.
 for(let i=-12;i<=12;i++){const a=i*Math.PI/12+roll,q=Q().setFromAxisAngle(axis,a).multiply(base),normal=localNormal.clone().applyQuaternion(q),plane=Math.acos(clamp(Math.abs(normal.dot(wanted)),0,1)),bend=f.angleTo(V(0,1,0).applyQuaternion(q)),continuity=viz.mixamo.previousHand?.angleTo(q)??current.angleTo(q),score=plane*(contact?2.4:.85)+Math.max(0,bend-1.18)*3.5+bend*.16+continuity*(contact?.22:.45);if(score<cost){best=q;cost=score;}}
 viz.mixamo.previousHand=best.clone();worldQ(hand,best);
}
function armGuides(viz,actor,info,pose,type,hit,dt,forward,right){
 const shoulder=viz.bones.RightUpperArm,elbow=viz.bones.RightLowerArm,hand=viz.bones.RightHand;
 const hint=right.clone().multiplyScalar(pose.elbow[0]||.5).add(V(0,pose.elbow[1]||-.15,0)).addScaledVector(forward,-(pose.elbow[2]||0));
 const free=actor.swing<=0&&!info.preview&&!info.serving,move=free?viz.mixamo.move:0,guide=local(actor,pose.hand),native=W(hand),wristTarget=guide.clone().lerp(native,.32*move);
 let wrist=limb(viz,'RightUpperArm','RightLowerArm','RightHand',wristTarget,hint),tip=local(actor,pose.tip).add(wristTarget.clone().sub(guide));
 if(info.previewContact&&info.preview&&!info.serving&&!hit&&actor.swing<=0){const k=smooth(clamp((.15-(info.remaining??1))/.12));tip.lerp(info.previewContact,k*.85);}
 handFrame(viz,wrist,tip,wrist.clone().sub(W(elbow)),forward,right,{dt,roll:pose.roll});
 const off=info.serving&&info.shuttle?info.shuttle.clone().add(V(0,.028,0)).addScaledVector(right,-.035):local(actor,pose.off);
 if(move)off.lerp(W(viz.bones.LeftHand),.72*move);
 limb(viz,'LeftUpperArm','LeftLowerArm','LeftHand',off,right.clone().multiplyScalar(free?-.35:-1).add(V(0,free?-.80:-.22,0)).addScaledVector(forward,.18));
 if(!hit)return;
 const target=actor.contactPos,tipWorld=viz.racket.localToWorld(V(0,.63,0)),lens=[viz.lengths.RightLowerArm,viz.lengths.RightHand,W(hand).distanceTo(tipWorld)],max=lens.reduce((n,l)=>n+l,0)-.007;
 // Spine pitch/yaw is still rotation-only. Use the original small upper
 // torso reach turns if the recorded stroke is not long enough.
 for(const [n,limit] of Object.entries(torsoReachLimits)){if(W(shoulder).distanceTo(target)<=max)break;const b=viz.bones[n];if(!b)continue;const turn=torsoReachTurn(W(b),W(shoulder),target,max,limit);if(turn)worldQ(b,turn.rotation.clone().multiply(b.getWorldQuaternion(Q())));}
 let distance=W(shoulder).distanceTo(target);
 if(distance>max+.004){const delta=target.clone().sub(W(shoulder)),shift=delta.multiplyScalar(Math.min(.16,distance-max+.01)/distance);shift.y=clamp(shift.y,-.08,.14);const g=W(viz.group).add(shift);viz.group.position.copy(actor.root.worldToLocal(g));actor.root.updateMatrixWorld(true);}
 const solved=solveVisualContactChain(W(shoulder),W(elbow),W(hand),viz.racket.localToWorld(V(0,.63,0)),target,lens,{strategy:'adaptive'});
 aim(shoulder,elbow,solved.j[1]);aim(elbow,hand,solved.j[2]);wrist=W(hand);
 handFrame(viz,wrist,solved.j[3],wrist.clone().sub(W(elbow)),forward,right,{impulse:actor.visualStrikeVector||actor.visualOutgoing,contact:true,dt,roll:pose.roll});
 const result=viz.racket.localToWorld(V(0,.63,0));viz.lastContact=actor.contactPos;viz.contactPose={...strokeBasePose(pose),hand:actor.root.worldToLocal(wrist.clone()).toArray(),tip:actor.root.worldToLocal(result.clone()).toArray()};viz.impact={seq:(viz.impactSequence=(viz.impactSequence||0)+1),age:actor.swingAge,error:result.distanceTo(target),target:target.toArray(),racket:result.toArray(),shoulder:W(shoulder).toArray(),feet:[W(viz.bones.LeftFoot).toArray(),W(viz.bones.RightFoot).toArray()],stroke:actor.stroke,visualStroke:type,mixamo:true};if(CONTACT_QA){viz.contactQARows.push(viz.impact);if(viz.contactQARows.length>512)viz.contactQARows.shift();}
}
export function updateMixamoAthlete(viz,actor,dt,info){
 if(!viz?.mixamo)return;const m=viz.mixamo,b=viz.bones,speed=Math.hypot(actor.vx||0,actor.vz||0),hit=actor.swing>0&&actor.swingMode==='contact'&&actor.contactPos&&actor.swingAge<.10&&(!viz.lastContact||viz.lastContact.distanceToSquared(actor.contactPos)>1e-10||actor.swingAge<.001&&viz.lastContact!==actor.contactPos),yaw=actor.root.rotation.y,forward=V(-Math.sin(yaw),0,-Math.cos(yaw)),right=V(Math.cos(yaw),0,-Math.sin(yaw));
 const reset=!m.lastRoot||Math.hypot(actor.x-m.lastRoot.x,actor.z-m.lastRoot.z)>1.05||m.lastPhase!=='ready'&&info.phase==='ready';m.lastRoot={x:actor.x,z:actor.z};m.lastPhase=info.phase;if(reset){m.previousHand=null;m.pose=null;}
 const moveGoal=smooth((speed-.15)/.70),runGoal=smooth((speed-2)/2.4);m.move=reset?moveGoal:damp(m.move,moveGoal,dt,13);m.runWeight=reset?runGoal:damp(m.runWeight,runGoal,dt,12);
 // Reset only rotations before mixing native quaternion-only clips.
 for(const [k,rest] of Object.entries(viz.rest))b[k].quaternion.copy(rest.rotation);
 m.walk.setEffectiveWeight(m.move*(1-m.runWeight)).setEffectiveTimeScale(clamp(speed/1.55,.55,2.1));m.run.setEffectiveWeight(m.move*m.runWeight).setEffectiveTimeScale(clamp(speed/4.0,.65,1.55));m.mixer.update(Math.max(0,Math.min(.05,dt||0)));
 viz.group.position.set(0,0,0);viz.group.rotation.set(0,Math.PI,0);
 const g=poseGuide(viz,actor,info);if(hit&&isKineticWhipStroke(g.type))g.pose=sampleKineticWhipStroke({type:g.type,phase:'prep',t:1,base:info.serving?SERVE:IDLE});m.pose=hit||!m.pose?g.pose:blendStrokePose(m.pose,g.pose,1-Math.exp(-Math.max(.016,dt)*24));const pose=m.pose;viz.visualStroke=g.type;viz.whip=g.phase&&isKineticWhipStroke(g.type)?kineticWhipClock(g.type,g.phase,g.t,g.duration):null;viz.reachVisual=null;
 const twist=strokeTorsoYaw(g.type,pose),lean=pose.lean*(1-.55*m.move),strength=actor.swing>0||info.preview||info.serving?1:.75;
 b.Hips.quaternion.multiply(Q().setFromEuler(new THREE.Euler(lean*.45,twist.hip*strength,pose.tilt*.18)));
 b.Spine.quaternion.multiply(Q().setFromEuler(new THREE.Euler(lean*.25,twist.spine*strength,pose.tilt*.25)));
 b.Chest.quaternion.multiply(Q().setFromEuler(new THREE.Euler(lean*.12,twist.chest*strength,pose.tilt*.45)));
 actor.root.updateMatrixWorld(true);
 const grounded=!(actor.motion?.jump>0),targets=readyFootTargets(viz,actor,forward,right),settled=grounded&&(speed<.30||hit)&&!actor.motion?.dive&&!actor.motion?.lunge;
 if(grounded){const wanted=settled?standHeight(viz,actor,targets,info.serving?16:actor.swing>0?18:37):clipGround(viz,actor);m.footGroupY=hit||reset?wanted:damp(m.footGroupY,wanted,dt,20);viz.group.position.y=m.footGroupY;actor.root.updateMatrixWorld(true);if(settled)fitLegs(viz,actor,targets,forward,right);}else m.footGroupY=0;
 // Natural native walk/run lower body remains; original shot guide is a
 // rotation-only upper-body layer with the fixed actual racket mount.
 armGuides(viz,actor,info,pose,g.type,hit,dt,forward,right);if(hit&&settled)fitLegs(viz,actor,targets,forward,right);
 const gaze=info.shuttle||info.opponent;if(gaze&&!hit&&b.Head){const dir=gaze.clone().sub(W(b.Head)).normalize(),wantedYaw=clamp(Math.atan2(dir.dot(right),Math.max(.18,dir.dot(forward))),-.65,.65),pitch=clamp(-Math.asin(clamp(dir.y,-1,1)),-.55,.24);b.Neck.quaternion.multiply(Q().setFromEuler(new THREE.Euler(pitch*.4,-wantedYaw*.45,0)));b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(pitch*.55,-wantedYaw*.55,0)));}
 fingers(viz,hit?1:.88,info.serving?.10:.20+Math.sin((actor.motion?.breathPhase||0)*1.35)*.025);
 actor.root.updateMatrixWorld(true);for(const s of viz.skeletons)s.update();paintSkeleton(viz);
}
export function poseMixamoWalkout(actor,s,saved){
 const viz=actor.pro,m=viz.mixamo,b=viz.bones,root=actor.root;
 root.position.set(s.position[0],0,s.position[1]);root.rotation.set(0,s.yaw,0);actor.shadow.position.x=s.position[0];actor.shadow.position.z=s.position[1];viz.group.position.set(0,0,0);viz.group.rotation.set(0,Math.PI,0);
 const name=s.jog>s.walk?'Running':'Walking',clip=m.clips[name],track=m.tracks[name],cycle=s.jog>s.walk?1.62:1.22,time=clip?.duration?((s.gaitDistance/cycle)%1)*clip.duration:0;
 for(const [k,rest] of Object.entries(viz.rest)){const joint=b[k],t=track?.[strip(joint.name)],q=t?Q().fromArray(t.evaluate(time)):rest.rotation;joint.quaternion.copy(rest.rotation).slerp(q,s.move);}
 root.updateMatrixWorld(true);const fy=clipGround(viz,actor);viz.group.position.y=fy;root.updateMatrixWorld(true);
 const forward=V(-Math.sin(s.yaw),0,-Math.cos(s.yaw)),right=V(Math.cos(s.yaw),0,-Math.sin(s.yaw)),at=(x,y,z)=>root.position.clone().addScaledVector(right,x).add(V(0,y,0)).addScaledVector(forward,z);
 const wave=Math.sin(s.t*Math.PI*7)*s.wave,off=at(-.30,1.07,.13).lerp(at(-.51,1.69+.05*wave,.12),s.wave).lerp(at(-.13,1.27,.23),s.adjust);
 if(s.fist>0)off.lerp(V(-s.side*3.54,1.23,s.side*4.36),s.fist);limb(viz,'LeftUpperArm','LeftLowerArm','LeftHand',off,right.clone().negate().addScaledVector(forward,.28));
 const carry=at(.30+.13*s.warmSwing,.99+.20*Math.abs(s.warmSwing),.17),tip=at(.48+.49*s.warmSwing,1.44+.25*Math.abs(s.warmSwing),.23),contact=V(s.pairX,1.70,0);
 if(s.tap>0){const axis=contact.clone().sub(at(.20,1.19,.34)).normalize(),len=W(b.RightHand).distanceTo(viz.racket.localToWorld(V(0,.81,0)));carry.lerp(contact.clone().addScaledVector(axis,-len),s.tap);tip.lerp(contact,s.tap);}
 const wrist=limb(viz,'RightUpperArm','RightLowerArm','RightHand',carry,right.clone().add(V(0,-.18,0))),prior=m.previousHand;m.previousHand=null;handFrame(viz,wrist,tip,wrist.clone().sub(W(b.RightLowerArm)),forward,right);m.previousHand=prior;fingers(viz,.87,.12*(1-s.wave));
 b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.24*s.nod-.03*s.wave,.40*s.official*s.side-.18*s.wave,0)));
 if(s.settle>0){for(const [k,pose] of Object.entries(saved.ready))if(b[k])b[k].quaternion.slerp(pose.q,s.settle);}
 root.updateMatrixWorld(true);paintSkeleton(viz);return {root:root.position.toArray(),yaw:s.yaw,head:W(b.Head).toArray(),facing:V(0,0,1).applyQuaternion(viz.group.getWorldQuaternion(Q())).toArray(),leftHand:W(b.LeftHand).toArray(),rightHand:W(b.RightHand).toArray(),feet:[W(b.LeftFoot).toArray(),W(b.RightFoot).toArray()],racketTip:viz.racket.localToWorld(V(0,.81,0)).toArray()};
}
