/* PlayerNew FBX: original uploaded mesh, original bind skeleton. Fresh
 * procedural badminton motion, with independent foot plants and exact
 * hand-mounted racket alignment. No previous character clips are used. */
import * as THREE from '../three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {loadCachedModel} from './model-cache.mjs?v=103';
import {clone} from './vendor/SkeletonUtils.js';
import {createPlayerNewRacket} from './playernew-equipment.mjs';
import {samplePlayerNewStroke,playerNewPrepDuration} from './playernew-strokes.mjs';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),Y=V(0,1,0),W=o=>o.getWorldPosition(V()),clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),ease=x=>{x=clamp(x);return x*x*(3-2*x)},damp=(a,b,dt,k)=>a+(b-a)*(1-Math.exp(-Math.max(0,dt)*k));
const names={Hips:'Hips',Spine:'Spine',MidSpine:'Spine1',Chest:'Spine2',Neck:'Neck',Head:'Head',RightShoulder:'RightShoulder',RightUpperArm:'RightArm',RightLowerArm:'RightForeArm',RightHand:'RightHand',LeftShoulder:'LeftShoulder',LeftUpperArm:'LeftArm',LeftLowerArm:'LeftForeArm',LeftHand:'LeftHand',RightUpperLeg:'RightUpLeg',RightLowerLeg:'RightLeg',RightFoot:'RightFoot',LeftUpperLeg:'LeftUpLeg',LeftLowerLeg:'LeftLeg',LeftFoot:'LeftFoot'};
const boneName=s=>s.replace(/^mixamorig[:_]?/i,'');
const ready={hand:[.37,1.07,.31],tip:[.70,1.43,.66],off:[-.24,1.08,.29],elbow:[.67,-.55,.22],twist:0,lean:.13,roll:0,hip:[0,0,0],hipYaw:0,hipLoad:0,kneeBend:37*Math.PI/180,wristRoll:0,gripPitch:0};
const service={...ready,hand:[.18,.91,.22],tip:[.02,1.24,.69],off:[-.11,1.25,.32],elbow:[.73,-.55,.22],lean:.08,kneeBend:20*Math.PI/180};
function bindMap(rig){const raw={},bones={},used=new Set();rig.traverse(o=>{if(o.isBone)raw[boneName(o.name)]=o;});for(const [k,n] of Object.entries(names)){if(!raw[n])throw Error('PlayerNew missing '+n);bones[k]=raw[n];used.add(raw[n]);}for(const [k,b] of Object.entries(raw))if(!used.has(b))bones['source:'+k]=b;return{raw,bones};}
let pending;
export function loadPlayerNewAthlete(){return pending??=(async()=>{const t=await loadCachedModel(new GLTFLoader(),new URL('./playernew-fbx.glb',import.meta.url));t.scene.updateMatrixWorld(true);const {raw}=bindMap(t.scene);if(Object.keys(raw).length<37)throw Error('PlayerNew source skeleton incomplete');const box=new THREE.Box3().setFromObject(t.scene);t.playerNewHeight=box.max.y-box.min.y;t.playerNewFloor=box.min.y;return t;})().catch(e=>{pending=null;throw e;});}
function worldQ(b,q){b.quaternion.copy(b.parent.getWorldQuaternion(Q()).invert().multiply(q));b.updateMatrixWorld(true);}
function aim(b,c,target){const origin=W(b),a=W(c).sub(origin),d=target.clone().sub(origin);if(a.lengthSq()<1e-10||d.lengthSq()<1e-10)return;worldQ(b,Q().setFromUnitVectors(a.normalize(),d.normalize()).multiply(b.getWorldQuaternion(Q())));}
function solveTwo(start,target,a,b,pole){const dir=target.clone().sub(start),raw=dir.length();if(raw<1e-6)dir.set(0,-1,0);else dir.multiplyScalar(1/raw);const d=clamp(raw,Math.abs(a-b)+.002,a+b-.002),p=pole.clone().addScaledVector(dir,-pole.dot(dir));if(p.lengthSq()<1e-9)p.set(0,0,1).addScaledVector(dir,-dir.z);if(p.lengthSq()<1e-9)p.set(1,0,0).addScaledVector(dir,-dir.x);p.normalize();const x=(a*a-b*b+d*d)/(2*d);return[start.clone().addScaledVector(dir,x).addScaledVector(p,Math.sqrt(Math.max(0,a*a-x*x))),start.clone().addScaledVector(dir,d)];}
function limb(v,a,b,c,target,pole){const o=v.bones,j=solveTwo(W(o[a]),target,v.lengths[b],v.lengths[c],pole);aim(o[a],o[b],j[0]);aim(o[b],o[c],j[1]);return W(o[c]);}
function frame(root){const yaw=root.rotation.y,right=V(Math.cos(yaw),0,-Math.sin(yaw)),forward=V(-Math.sin(yaw),0,-Math.cos(yaw));return{right,forward,at:(p)=>root.position.clone().addScaledVector(right,p[0]).add(V(0,p[1],0)).addScaledVector(forward,p[2]),dir:p=>right.clone().multiplyScalar(p[0]).add(V(0,p[1],0)).addScaledVector(forward,p[2]),unpoint:p=>{const d=p.clone().sub(root.position);return[d.dot(right),d.y,d.dot(forward)]}};}
function installGrip(viz){
 const {raw}=viz.playerNewState,hand=viz.bones.RightHand,scale=hand.getWorldScale(V()).x;
 // Fit the handle across the actual palm from the source finger/ thumb
 // bases in hand-local centimeters; use the original wrist and rigid mount.
 const index=hand.worldToLocal(W(raw.RightHandIndex1)),thumb=hand.worldToLocal(W(raw.RightHandThumb1));
 const shaft=V(.92,.37,.12).normalize(),normal=V(0,0,1).addScaledVector(shaft,-shaft.z).normalize(),across=shaft.clone().cross(normal).normalize();
 viz.racket.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(across,shaft,normal));
 const palm=index.clone().lerp(thumb,.34);palm.z+=.018/scale;viz.racket.position.copy(palm).addScaledVector(shaft,-.065/scale);
 viz.racket.scale.setScalar((viz.racket.userData.recommendedScale||.83)/scale);viz.racket.updateMatrixWorld(true);
}
export function makePlayerNewAthlete(template,actor,color='#83d146',scale=.98,number='07'){
 const group=new THREE.Group();group.name='PlayerNewFreshRig';group.rotation.y=Math.PI;
 const s=1.82*scale/(template.playerNewHeight||1.8995);group.scale.setScalar(s);actor.root.add(group);
 const rig=clone(template.scene);group.add(rig);rig.position.y-=template.playerNewFloor??-.95164;const {raw,bones}=bindMap(rig);
 const skeletons=new Set(),meshes=[];rig.traverse(o=>{if(o.isSkinnedMesh){o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;skeletons.add(o.skeleton);meshes.push(o);}});
 actor.root.updateMatrixWorld(true);const rest=Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,{position:b.position.clone(),rotation:b.quaternion.clone(),scale:b.scale.clone()}])),lengths=Object.fromEntries(Object.entries(bones).map(([k,b])=>[k,b.parent?.isBone?W(b).distanceTo(W(b.parent)):0]));
 const inv=group.getWorldQuaternion(Q()).invert(),footFrames={},datum={};
 for(const side of ['Left','Right']){footFrames[side]=inv.clone().multiply(bones[side+'Foot'].getWorldQuaternion(Q()));datum[side]=W(bones[side+'Foot']).y-actor.root.position.y;}
 const racket=createPlayerNewRacket({color:actor.racketMaterial?.color?'#'+actor.racketMaterial.color.getHexString():color,gripColor:'#f9f8f2'});racket.name='PlayerNewRacket';bones.RightHand.add(racket);
 const playerNewState={raw,meshes,footFrames,datum,feet:[],phase:0,stepIndex:1,lastRoot:null,lastYaw:null,hipY:0,sway:0,pose:null,handQ:null,contactPose:null,anchors:[],clock:0,reach:0};
 const viz={playerNew:true,playerNewState,group,rig,model:rig,bones,rest,lengths,racket,racketMaterial:racket.userData.frameMaterial,skeletons,scale:s*.01,contactQARows:[],motions:{},sportsMotion:null,soleProbe:null,handMorph:null,tints:[],appearanceTints:[],visualStroke:'ready'};
 installGrip(viz);if(actor.body)actor.body.visible=false;return viz;
}
function reset(v){for(const [k,b] of Object.entries(v.bones))b.quaternion.copy(v.rest[k].rotation);}
function rot(b,pitch=0,yaw=0,roll=0){b.quaternion.multiply(Q().setFromEuler(new THREE.Euler(pitch,yaw,roll,'YXZ')));}
function lowProfile(type,height){return Number.isFinite(height)&&height<1.65?({clear:'forehandLift',forehand:'forehandLift',backhand:'backhandLift',drop:'lowDrop',backhandDrop:'backhandLowDrop'}[type]??type):type;}
function guide(viz,actor,info){
 const state=viz.playerNewState,base=info.serving?service:ready;
 let type=actor.swing>0?actor.stroke:info.preview,phase='ready',t=0,pose=base,hit=!!(actor.swing>0&&actor.swingMode==='contact'&&actor.contactPos&&state.lastContact!==actor.contactPos);
 if(actor.swing>0){phase=actor.swingMode==='dry'?'dry':hit?'contact':'post';t=hit?0:clamp(actor.swingAge/Math.max(.12,actor.strokeDuration));}
 else if(info.serving&&info.serveCharge>0){phase='prep';type=info.preview||'shortServe';t=clamp(info.serveCharge/.48);}
 else if(!info.serving&&info.preview){phase='prep';const window=playerNewPrepDuration(lowProfile(type,info.plannedContact?.y??info.previewContact?.y));t=clamp(1-(info.remaining??window)/window);}
 const F=frame(actor.root),impact=hit?{point:F.unpoint(actor.contactPos),outgoing:actor.visualOutgoing?F.unpoint(actor.root.position.clone().add(actor.visualOutgoing)):null}:phase==='post'?state.contactPose:null;
 const profile=lowProfile(type,(actor.swing>0&&actor.contactPos?actor.contactPos.y:info.plannedContact?.y??info.previewContact?.y));
 if(phase!=='ready')pose=samplePlayerNewStroke(profile,phase,t,{base,impact,duration:actor.strokeDuration})||base;
 return {pose,type:type||'ready',profile:profile||'ready',phase,t,hit,base};
}
function usePose(viz,g,dt){const s=viz.playerNewState;if(!s.pose||g.hit){s.pose={...g.pose};return s.pose;}const a=1-Math.exp(-Math.max(0,dt)*29);for(const [k,x] of Object.entries(g.pose)){if(Array.isArray(x))s.pose[k]=x.map((n,i)=>damp(s.pose[k]?.[i]??n,n,dt,29));else if(Number.isFinite(x))s.pose[k]=(s.pose[k]??x)+(x-(s.pose[k]??x))*a;}return s.pose;}
function stance(viz,actor,F,serving,reach=0){const d=viz.playerNewState.datum,lateral=Math.abs((actor.vx||0)*F.right.x+(actor.vz||0)*F.right.z),width=serving?.18:.24-.075*clamp(lateral/3)+.06*reach;return ['Left','Right'].map((side,i)=>F.at([(i?1:-1)*width,d[side],i?(serving?.095:.10+.22*reach):-.055-.09*reach]));}
function stepTargets(viz,actor,F,info,dt){
 const s=viz.playerNewState,m=actor.motion||{},speed=Math.hypot(actor.vx||0,actor.vz||0),pos=actor.root.position,yaw=actor.root.rotation.y;
 const lunge=Math.max(0,m.lunge||0),dive=Math.max(0,m.dive||0),reach=ease(clamp(lunge/.40))* .85+ease(clamp(dive/.48))*.95;
 const base=stance(viz,actor,F,info.serving,reach),reset=!s.lastRoot||Math.hypot(pos.x-s.lastRoot.x,pos.z-s.lastRoot.z)>1.12||Math.abs(Math.atan2(Math.sin(yaw-(s.lastYaw??yaw)),Math.cos(yaw-(s.lastYaw??yaw))))>1.4||s.lastPhase!=='ready'&&info.phase==='ready';
 s.lastRoot=pos.clone();s.lastYaw=yaw;s.lastPhase=info.phase;
 if(reset||s.feet.length!==2)s.feet=base.map(p=>({p:p.clone(),from:p.clone(),to:p.clone(),age:0,duration:0,swing:false}));
 if(m.jump>0||pos.y>.07){for(const [i,f] of s.feet.entries()){f.p.copy(base[i]).addScaledVector(F.forward,i?.04:-.07);f.p.y+=Math.sin(Math.PI*clamp(1-(m.jump||0)/.62))*(i?.105:.14);f.swing=false;}return s.feet;}
 const vel=V(actor.vx||0,0,actor.vz||0),move=speed>.16,split=m.split||0;
 const lead=move?vel.clone().normalize().multiplyScalar(clamp(speed*.095,.02,.30)):V();
 for(let i=0;i<2;i++){const f=s.feet[i];if(f.swing){f.age+=dt;const u=clamp(f.age/f.duration);f.p.copy(f.from).lerp(f.to,ease(u));f.p.y+=Math.sin(Math.PI*u)*clamp(.065+speed*.015,.07,.14);if(u>=1){f.p.copy(f.to);f.swing=false;}}}
 if(!s.feet.some(f=>f.swing)){
  const dst=base.map(p=>p.clone().add(lead));const errors=s.feet.map((f,i)=>Math.hypot(f.p.x-dst[i].x,f.p.z-dst[i].z));
  const order=move?errors[0]===errors[1]?[s.stepIndex,1-s.stepIndex]:errors[0]>errors[1]?[0,1]:[1,0]:errors[0]>errors[1]?[0,1]:[1,0];
  const i=order[0],threshold=move?clamp(.105+speed*.012,.12,.19):.065;
  if(errors[i]>threshold||lunge>0&&errors[i]>.10){const f=s.feet[i];f.from.copy(f.p);f.to.copy(dst[i]);f.age=0;f.duration=clamp(.23-speed*.029,.095,.23);f.swing=true;s.stepIndex=1-i;}
 }
 // A visual foot may replant when the real root moves beyond its support
 // radius. Never make a stretched leg or change authoritative coordinates.
 for(let i=0;i<2;i++){const f=s.feet[i],delta=f.p.clone().sub(base[i]);delta.y=0;if(delta.length()>.45){f.p.copy(base[i]).addScaledVector(delta.normalize(),.40);f.swing=false;}if(split>0&&!move)f.p.y=base[i].y+Math.sin(Math.PI*clamp(split/.36))*.055;}
 return s.feet;
}
function solveHeight(viz,targets,knee){const b=viz.bones,values=[],support=[];for(const [i,side] of ['Left','Right'].entries()){const h=W(b[side+'UpperLeg']),p=targets[i].p,a=viz.lengths[side+'LowerLeg'],l=viz.lengths[side+'Foot'],d=Math.sqrt(a*a+l*l+2*a*l*Math.cos(knee*Math.PI/180)),xz=Math.hypot(h.x-p.x,h.z-p.z);if(xz<d){const y=p.y+Math.sqrt(d*d-xz*xz)-h.y;values.push(y);if(!targets[i].swing)support.push(y);}}
 // Lowest weight-bearing leg determines body height. An average lets the
 // shorter, wider support leg hover just above its actual floor contact.
 return values.length?clamp(Math.min(...values,...support),-.35,.12):-.18;}
function fitFeet(viz,F,targets){for(const [i,side] of ['Left','Right'].entries()){const f=targets[i];limb(viz,side+'UpperLeg',side+'LowerLeg',side+'Foot',f.p,F.forward.clone().addScaledVector(F.right,i?.12:-.12));const q=viz.group.getWorldQuaternion(Q()).multiply(viz.playerNewState.footFrames[side]);if(f.swing)q.premultiply(Q().setFromAxisAngle(F.right,-.11*Math.sin(Math.PI*clamp(f.age/f.duration))));worldQ(viz.bones[side+'Foot'],q);}}
function turnTorso(viz,pose,F,actor,dt){const b=viz.bones,s=viz.playerNewState,m=actor.motion||{},v=V(actor.vx||0,0,actor.vz||0),speed=v.length(),breath=Math.sin(s.clock*2.5)*.012,lean=(pose.lean??.13)+speed*.018+(m.exhausted?.18:0),twist=pose.twist??0,roll=(pose.roll??0)*.25+v.dot(F.right)*.018,hip=pose.hipYaw??twist*.42;
 rot(b.Hips,lean*.35,hip,roll*.38);rot(b.Spine,lean*.27+breath,twist*.19,roll*.24);rot(b.MidSpine,lean*.20,twist*.18,roll*.18);rot(b.Chest,lean*.23+breath,twist*.24,roll*.20);
 // Shoulder girdle follows the torso but does not change segment lengths.
 const high=clamp(((pose.hand?.[1]??1.1)-1.3)/.55);rot(b.RightShoulder,-.07*high,0,-.08*high);rot(b.LeftShoulder,.035,0,.025);
}
function orientRacket(viz,wrist,target,F,impulse,roll=0,exact=false){
 const b=viz.bones.RightHand,r=viz.racket,s=viz.playerNewState,axis=target.clone().sub(wrist).normalize();if(axis.lengthSq()<.5)return;
 const gripTip=r.position.clone().add(V(0,.63,0).multiplyScalar(r.scale.x).applyQuaternion(r.quaternion)).normalize(),normal=V(0,0,1).applyQuaternion(r.quaternion),q0=b.getWorldQuaternion(Q());
 const base=Q().setFromUnitVectors(gripTip.clone().applyQuaternion(q0),axis).multiply(q0),goal=(impulse?.lengthSq()>1e-8?impulse:F.forward).clone().normalize(),fore=wrist.clone().sub(W(viz.bones.RightLowerArm)).normalize();
 goal.addScaledVector(axis,-goal.dot(axis)).normalize();if(goal.lengthSq()<.5)goal.copy(F.right);
 let best=base,cost=Infinity;for(let i=-12;i<=12;i++){const q=Q().setFromAxisAngle(axis,i*Math.PI/12+roll*.28).multiply(base),n=normal.clone().applyQuaternion(q),finger=V(0,1,0).applyQuaternion(q),bend=fore.angleTo(finger),score=(1-Math.abs(n.dot(goal)))*(exact?2.8:.64)+Math.max(0,bend-1.15)**2*3+bend*.16+(s.handQ?.angleTo(q)??q0.angleTo(q))*(exact?.18:.62);if(score<cost){best=q;cost=score;}}
 s.handQ=best.clone();worldQ(b,best);
}
// Fresh constrained arm-chain contact fit. Project the target onto a
// reachable wrist sphere and choose the least-deforming elbow/shaft guide.
// No old animation or old contact solver dependency.
const rescueType=t=>t==='behindBack'||t==='tweener';
function segmentDistance(p,a,b){const d=b.clone().sub(a);return p.distanceTo(a.clone().addScaledVector(d,clamp(p.clone().sub(a).dot(d)/Math.max(1e-8,d.lengthSq()))));}
function obstacleSet(viz){const b=viz.bones,P=n=>W(b[n]),h=P('Head'),c=P('Chest'),n=P('Neck'),p=P('Hips'),out=[{a:p,b:c,r:.12},{a:c,b:n,r:.13},{a:h,b:h.clone().add(V(0,.14,0)),r:.10}];for(const s of ['Left','Right'])out.push({a:P(s+'UpperLeg'),b:P(s+'LowerLeg'),r:.075},{a:P(s+'LowerLeg'),b:P(s+'Foot'),r:.053});return out;}
function clearance(j,obs){let min=Infinity;for(let i=0;i<3;i++)for(let k=i===0?5:0;k<=12;k++){const p=j[i].clone().lerp(j[i+1],k/12),radius=i===2?(k>9?.068:.012):.03;for(const o of obs)min=Math.min(min,segmentDistance(p,o.a,o.b)-o.r-radius);}return min;}
export function canAnimatePlayerNewTrick(type,x,height,z,viz,preview=true,actor=null,ball=null){
 const gate=type==='behindBack'?height>=.60&&height<=1.35&&z>=.24&&z<=.72&&Math.abs(x)<=.48:type==='tweener'?height>=.48&&height<=.78&&z>=.43&&z<=.60&&Math.abs(x)<=.16:false;
 if(!gate||!viz?.playerNew)return false;if(preview)return true;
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
function fingers(viz,pressure){const raw=viz.playerNewState.raw;for(const side of ['Right','Left'])for(const digit of ['Index','Thumb'])for(let i=1;i<=3;i++){const b=raw[side+'Hand'+digit+i];if(!b)continue;const a=side==='Right'?pressure:.15;rot(b,(digit==='Thumb'?.34:1.05)*a,0,0);}}
function arms(viz,actor,info,g,pose,F){
 const b=viz.bones,s=viz.playerNewState,pole=F.dir(pose.elbow||ready.elbow),hand=F.at(pose.hand||ready.hand),target=F.at(pose.tip||ready.tip);
 let wrist=limb(viz,'RightUpperArm','RightLowerArm','RightHand',hand,pole);
 const off=info.serving&&info.shuttle&&!g.hit?info.shuttle.clone().addScaledVector(F.right,-.035).add(V(0,.035,0)):F.at(pose.off||ready.off);
 limb(viz,'LeftUpperArm','LeftLowerArm','LeftHand',off,F.right.clone().multiplyScalar(-.56).addScaledVector(F.forward,.42).add(V(0,-.86,0)));
 if(g.hit){const point=actor.contactPos,range=viz.lengths.RightLowerArm+viz.lengths.RightHand+wrist.distanceTo(viz.racket.localToWorld(V(0,.63,0))),d=point.distanceTo(W(b.RightUpperArm));
  if(d>range-.012){const dir=point.clone().sub(W(b.RightUpperArm)).normalize(),shift=dir.multiplyScalar(clamp(d-range+.018,0,.18));shift.y=clamp(shift.y,-.13,.16);viz.group.position.add(shift.clone().applyAxisAngle(Y,-actor.root.rotation.y));actor.root.updateMatrixWorld(true);}
  const solved=contactSolve(viz,point,hand,target,pole,F,g.type);aim(b.RightUpperArm,b.RightLowerArm,solved.e);aim(b.RightLowerArm,b.RightHand,solved.w);wrist=W(b.RightHand);
  orientRacket(viz,wrist,solved.tip,F,actor.visualOutgoing||actor.visualStrikeVector,pose.wristRoll,true);
  const actual=viz.racket.localToWorld(V(0,.63,0));viz.trickSafe=rescueType(g.type)?Number.isFinite(solved.clearance)&&solved.clearance>=0&&actual.distanceTo(point)<.006:null;viz.trickClearance=solved.clearance??null;s.lastContact=point;s.contactPose={point:F.unpoint(point),hand:F.unpoint(wrist),tip:F.unpoint(actual),outgoing:actor.visualOutgoing?F.unpoint(actor.root.position.clone().add(actor.visualOutgoing)):null};viz.impact={seq:++s.impactSequence|| (s.impactSequence=1),stroke:g.type,visualStroke:g.profile||g.type,error:actual.distanceTo(point),target:point.toArray(),racket:actual.toArray(),age:actor.swingAge,playerNew:true};viz.contactQARows.push(viz.impact);if(viz.contactQARows.length>256)viz.contactQARows.shift();
 }else{
  let aimTarget=target;if(g.phase==='prep'&&info.previewContact&&(info.remaining??1)<.10&&!info.serving){const a=ease((.10-info.remaining)/.10)*.55;aimTarget=target.clone().lerp(info.previewContact,a);}
  if(g.phase==='dry'&&rescueType(g.type)){
   const len=wrist.distanceTo(viz.racket.localToWorld(V(0,.63,0))),actualTip=wrist.clone().addScaledVector(aimTarget.clone().sub(wrist).normalize(),len),root=W(b.RightUpperArm),elbow=W(b.RightLowerArm),obs=obstacleSet(viz);
   if(clearance([root,elbow,wrist,actualTip],obs)<.003){for(const mix of [0,.25,.55,.85,1]){const target=actualTip.clone().lerp(F.at([.66,.87,.15]),mix),trial=contactSolve(viz,target,wrist,aimTarget,pole,F,g.type,false);if(Number.isFinite(trial.clearance)&&trial.clearance>=0){aim(b.RightUpperArm,b.RightLowerArm,trial.e);aim(b.RightLowerArm,b.RightHand,trial.w);wrist=W(b.RightHand);aimTarget=trial.tip;break;}}}
  }
  orientRacket(viz,wrist,aimTarget,F,null,pose.wristRoll,false);
 }
 fingers(viz,g.hit?1:.78);if(g.phase==='dry'&&rescueType(g.type))viz.trickClearance=clearance([W(b.RightUpperArm),W(b.RightLowerArm),W(b.RightHand),viz.racket.localToWorld(V(0,.63,0))],obstacleSet(viz));
}
export function updatePlayerNewAthlete(viz,actor,dt,info={}){
 const s=viz.playerNewState,b=viz.bones;dt=clamp(Number.isFinite(dt)?dt:0,0,.1);s.clock+=dt;actor.root.updateMatrixWorld(true);
 const teleported=!s.lastRoot||Math.hypot(actor.root.position.x-s.lastRoot.x,actor.root.position.z-s.lastRoot.z)>1.12,newReady=info.phase==='ready'&&s.lastPhase!=='ready';
 if(teleported||newReady){s.pose=null;s.handQ=null;s.lastContact=null;s.contactPose=null;s.lastPose=false;s.feet=[];s.hipY=0;}
 const F=frame(actor.root),g=guide(viz,actor,info),m=actor.motion||{},rec=m.recovery,speed=Math.hypot(actor.vx||0,actor.vz||0);
 if(rec&&!rec.walking&&speed<.25){const t=(rec.elapsed||0),wipe=ease((t-.45)/.28)*(1-ease((t-1.06)/.30)),drink=ease((t-1.39)/.27)*(1-ease((t-2.28)/.30));g.pose={...ready,off:[-.30+wipe*.24+drink*.18,1.10+wipe*.53+drink*.38,.24+wipe*.04+drink*.07],hand:[.37,.90,.18],tip:[.63,1.31,.30],lean:.13+wipe*.08-drink*.09,kneeBend:24*Math.PI/180};g.type='recovery';g.profile='recovery';}
 const pose=usePose(viz,g,dt),feet=stepTargets(viz,actor,F,info,dt);
 reset(viz);viz.group.position.set(0,0,0);viz.group.rotation.set(0,Math.PI,0);turnTorso(viz,pose,F,actor,dt);actor.root.updateMatrixWorld(true);
 const reach=ease(clamp((m.lunge||0)/.48)),dive=ease(clamp((m.dive||0)/.66)),split=Math.sin(Math.PI*clamp((m.split||0)/.36));
 const bend=clamp((Number.isFinite(pose.kneeBend)?pose.kneeBend*180/Math.PI:info.serving?20:37)+speed*2+reach*28+dive*42+split*14,15,86),wanted=solveHeight(viz,feet,bend);
 s.hipY=s.lastPose?Math.min(wanted+.018,damp(s.hipY,wanted,dt,22)):wanted;s.lastPose=true;viz.group.position.set((pose.hip?.[0]??0)*.28,s.hipY+(pose.hip?.[1]??0)*.26-dive*.13,(pose.hip?.[2]??0)*-.24);
 if(dive){rot(b.Hips,.23*dive,0,-.35*dive);rot(b.Spine,.35*dive,0,-.19*dive);}actor.root.updateMatrixWorld(true);fitFeet(viz,F,feet);
 arms(viz,actor,info,g,pose,F);if(g.hit)fitFeet(viz,F,feet);
 const look=info.phase==='menu'||info.phase==='result'?F.at([0,1.62,4]):info.shuttle;if(look&&!g.hit){const d=look.clone().sub(W(b.Head)).normalize(),yaw=clamp(Math.atan2(d.dot(F.right),Math.max(.15,d.dot(F.forward))),-.7,.7),pitch=clamp(-Math.asin(clamp(d.y,-1,1)),-.42,.22);rot(b.Neck,pitch*.27,-yaw*.32);rot(b.Head,pitch*.55,-yaw*.52);}
 viz.visualStroke=g.profile||g.type;viz.whip=g.phase==='ready'?null:{progress:g.phase==='prep'?.35*g.t:g.phase==='dry'?g.t:g.phase==='contact'?.52:.52+.48*g.t,type:g.type};viz.reachVisual=reach||dive?{kind:dive?'dive':'lunge',weight:Math.max(reach,dive)}:null;
 actor.footTargets=feet.map(f=>({position:f.p.clone(),swing:f.swing,swingAge:f.age,swingDuration:f.duration}));actor.root.updateMatrixWorld(true);for(const sk of viz.skeletons)sk.update();
}
export function getPlayerNewQA(viz){const s=viz?.playerNewState;if(!s)return null;return{boneCount:Object.keys(viz.bones).length,boneNames:Object.keys(s.raw),bindInvariant:Object.entries(viz.bones).every(([k,b])=>b.position.equals(viz.rest[k].position)&&b.scale.equals(viz.rest[k].scale)),feet:s.feet.map(f=>({position:f.p.toArray(),swing:f.swing})),impact:viz.impact??null,hipY:s.hipY,stroke:viz.visualStroke,trickClearance:viz.trickClearance??null,trickSafe:viz.trickSafe??null};}
export function posePlayerNewWalkout(actor,s,saved){
 const viz=actor.pro,b=viz.bones,root=actor.root,state=viz.playerNewState,oldQ=state.handQ;root.position.set(s.position[0],0,s.position[1]);root.rotation.set(0,s.yaw,0);if(actor.shadow){actor.shadow.position.x=s.position[0];actor.shadow.position.z=s.position[1];}
 reset(viz);viz.group.position.set(0,0,0);viz.group.rotation.set(0,Math.PI,0);const F=frame(root),p=s.gaitDistance/(s.jog>s.walk?1.63:1.15),feet=stance(viz,actor,F,false).map((p0,i)=>{const q=(p+i*.5)%1,cycle=q<.58?-.32*q/.58:-.32+.64*ease((q-.58)/.42);p0.addScaledVector(F.forward,cycle*s.move);p0.y+=s.move*(q>.58?Math.sin(Math.PI*(q-.58)/.42)*.11:0);return{p:p0,swing:false};});
 rot(b.Hips,.08*s.move,Math.sin(p*Math.PI*2)*.065*s.move);rot(b.Chest,.06*s.move,-Math.sin(p*Math.PI*2)*.06*s.move+s.shoulderLead*.4);rot(b.Head,.20*s.nod,s.headLead-.18*s.wave);
 root.updateMatrixWorld(true);viz.group.position.y=solveHeight(viz,feet,27)+.025*s.warmBounce;root.updateMatrixWorld(true);fitFeet(viz,F,feet);
 const hand=F.at([.34+.12*s.warmSwing,1.02+.21*Math.abs(s.warmSwing),.21]),tip=F.at([.48+.45*s.warmSwing,1.49,.35]),off=F.at([-.33,1.11,.17]).lerp(F.at([-.50,1.64+.07*Math.sin(s.t*8),.23]),s.wave).lerp(F.at([-.11,1.26,.31]),s.adjust);
 if(s.fist>0)off.lerp(V(-s.side*3.54,1.23,s.side*4.36),s.fist);if(s.tap>0)tip.lerp(V(s.pairX,1.7,0),s.tap);
 const wrist=limb(viz,'RightUpperArm','RightLowerArm','RightHand',hand,F.right.clone().add(V(0,-.35,0)));state.handQ=null;orientRacket(viz,wrist,tip,F,null,0);state.handQ=oldQ;limb(viz,'LeftUpperArm','LeftLowerArm','LeftHand',off,F.right.clone().negate().addScaledVector(F.forward,.18));fingers(viz,.8);
 if(s.settle>0&&saved?.ready)for(const [k,p] of Object.entries(saved.ready))b[k]?.quaternion.slerp(p.q,s.settle);
 root.updateMatrixWorld(true);for(const sk of viz.skeletons)sk.update();return{root:root.position.toArray(),yaw:s.yaw,head:W(b.Head).toArray(),facing:F.forward.toArray(),leftHand:W(b.LeftHand).toArray(),rightHand:W(b.RightHand).toArray(),feet:[W(b.LeftFoot).toArray(),W(b.RightFoot).toArray()],racketTip:viz.racket.localToWorld(V(0,.81,0)).toArray()};
}
