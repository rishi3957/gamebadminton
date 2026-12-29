/* Original court-side recovery animation and props. Renderer-only:
 * movement, score, energy, shot timing and the racket remain authoritative. */
import * as THREE from '../three.module.min.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion();
const ease=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
export const RECOVERY_SECONDS=2.5;
export function sampleRecoveryAnimation(state){
 if(!state||!Number.isFinite(state.elapsed)||state.elapsed<0||state.elapsed>=RECOVERY_SECONDS)return null;
 const t=clamp(state.elapsed,0,RECOVERY_SECONDS),travel=!!state.walking,gesture=travel?.35:1;
 // Walk with the racket lowered; draw the bottle up to the mouth, lower
 // it, then briefly wipe the forehead with the towel before a deep breath.
 // All transitions are eased, not a sequence of teleported hand keyframes.
 const bottleRaise=ease(t,.84,1.02)*(1-ease(t,1.22,1.40))*gesture,
  wipe=ease(t,1.37,1.67)*(1-ease(t,1.96,2.16))*gesture,
  deep=ease(t,2.04,2.23)*(1-ease(t,2.30,2.49)),
  carry=ease(t,.02,.30)*(1-ease(t,2.24,2.50));
 const bottle=t>=.54&&t<1.43,towel=t>=1.43&&t<2.19;
 return {elapsed:t,side:state.side<0?-1:1,bottle,towel,bottleRaise,wipe,deep,carry,
  bottleScale:bottle?ease(t,.54,.60)*(1-ease(t,1.36,1.43)):0,
  towelScale:towel?ease(t,1.43,1.49)*(1-ease(t,2.12,2.19)):0,
  wipeSide:Math.sin((t-1.67)*Math.PI/.29)*wipe,leftRelax:bottle?.39:towel?.12:1,
  hipPitch:(.045*carry-.035*deep),spinePitch:.065*carry-.040*deep,chestPitch:.025*carry-.075*deep,
  headTilt:-.065*bottleRaise+.025*wipe,racketDrop:-.13*carry,racketBack:.045*carry};
}
// Actual head-space landmarks: rig +Z is forward; positive local Y is up.
// Calibrated to native head mesh bind geometry (not a generic head joint
// offset): the Rocketbox lips sit below its nose at y~-.01; the distinct
// female donor has lower lips at y~-.04. Keep nozzle just outside surface.
export function recoveryHeadLandmarks(head,female=false){return {mouth:head.localToWorld(female?V(0,-.04,.118):V(0,-.01,.122)),brow:head.localToWorld(female?V(0,.075,.108):V(0,.105,.107))};}
export function recoveryHandTarget(sample,{head,shoulder,normal,forward,right,female=false}){
 const {mouth,brow}=recoveryHeadLandmarks(head,female);
 const low=shoulder.clone().addScaledVector(right,-.15).addScaledVector(forward,.14).add(V(0,-.26,0));
 const toward=mouth.clone().sub(shoulder).normalize();
 const drink=mouth.clone().addScaledVector(toward,-.155).addScaledVector(right,-.018);
 const wipe=brow.clone().addScaledVector(brow.clone().sub(shoulder).normalize(),-.088).addScaledVector(right,.042*sample.wipeSide);
 const target=normal.clone().lerp(low,sample.carry*.92).lerp(drink,sample.bottleRaise).lerp(wipe,sample.wipe);
 return {target,mouth,brow};
}
// The neutral free hand normally follows the forearm, but drinking and
// wiping need its real palm aligned toward the prop contact. Rotate only
// the hand, not elbow/wrist origins; preserve a bounded anatomical bend.
export function recoveryPropOrientation(rotation,wrist,forearm,sample,info){
 const amount=Math.max(sample.bottleRaise,sample.wipe);
 if(amount<=0)return rotation;
 const current=V(-.010780,-.919853,.392115).applyQuaternion(rotation).normalize(),target=(sample.bottleRaise>sample.wipe?info.mouth:info.brow).clone().sub(wrist).normalize();
 const wanted=current.clone().lerp(target,amount).normalize(),arm=forearm.clone().normalize(),angle=arm.angleTo(wanted),max=72*Math.PI/180;
 if(angle>max){const turn=Q().setFromUnitVectors(arm,wanted);wanted.copy(arm).applyQuaternion(Q().slerp(turn,max/angle));}
 return Q().setFromUnitVectors(current,wanted).multiply(rotation).normalize();
}
function mesh(geometry,material,parent,pos=[0,0,0]){const o=new THREE.Mesh(geometry,material);o.position.set(...pos);parent.add(o);return o;}
function createProps(parent){
 const blue=new THREE.MeshStandardMaterial({color:0x1a88a1,roughness:.46,metalness:.04}),dark=new THREE.MeshStandardMaterial({color:0x132631,roughness:.65}),white=new THREE.MeshStandardMaterial({color:0xe7f4f5,roughness:.77}),cloth=new THREE.MeshStandardMaterial({color:0xe6e4dc,roughness:1,side:THREE.DoubleSide}),stripe=new THREE.MeshStandardMaterial({color:0x39a3aa,roughness:.92,side:THREE.DoubleSide});
 const bottle=new THREE.Group();bottle.name='ArenaRecoveryBottle';parent.add(bottle);
 mesh(new THREE.CylinderGeometry(.029,.033,.154,12),blue,bottle,[0,-.018,0]);mesh(new THREE.CylinderGeometry(.030,.023,.026,12),blue,bottle,[0,.070,0]);
 mesh(new THREE.CylinderGeometry(.026,.026,.026,12),dark,bottle,[0,.092,0]);mesh(new THREE.CylinderGeometry(.009,.013,.023,10),white,bottle,[0,.115,0]);
 mesh(new THREE.CylinderGeometry(.033,.033,.038,12),white,bottle,[0,-.035,0]);
 const towel=new THREE.Group();towel.name='ArenaRecoveryTowel';parent.add(towel);
 // Folded fabric with a rippled lower edge and woven-color border.
 const vertices=[],uv=[],indices=[],nx=8,ny=5;
 for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){const u=x/nx,vv=y/ny;vertices.push((u-.5)*.188,(.5-vv)*.145+Math.sin(u*Math.PI*3)*.012*vv,Math.sin(u*Math.PI*4)*.009*(.5+vv));uv.push(u,vv);}
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*(nx+1)+x;indices.push(a,a+nx+1,a+1,a+1,a+nx+1,a+nx+2);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();mesh(g,cloth,towel);
 const border=mesh(new THREE.PlaneGeometry(.182,.010),stripe,towel,[0,-.06,.008]);border.rotation.x=.08;
 bottle.visible=towel.visible=false;return {bottle,towel};
}
function place(parent,obj,position,rotation,scale){
 obj.position.copy(parent.worldToLocal(position.clone()));obj.quaternion.copy(parent.getWorldQuaternion(Q()).invert().multiply(rotation));obj.scale.setScalar(scale);obj.updateMatrixWorld(true);
}
export function updateRecoveryProps(viz,sample,info){
 if(!sample){if(viz.recoveryProps)viz.recoveryProps.bottle.visible=viz.recoveryProps.towel.visible=false;return;}
 const props=viz.recoveryProps??(viz.recoveryProps=createProps(viz.group)),hand=viz.bones.LeftHand,wrist=hand.getWorldPosition(V()),palm=V(-.010780,-.919853,.392115).applyQuaternion(hand.getWorldQuaternion(Q())).normalize(),center=wrist.clone().addScaledVector(palm,.071);
 props.bottle.visible=sample.bottle&&sample.bottleScale>.03;props.towel.visible=sample.towel&&sample.towelScale>.03;
 if(props.bottle.visible){const upright=V(0,1,0),toward=info.mouth.clone().sub(center).normalize(),axis=upright.lerp(toward,sample.bottleRaise).normalize();place(viz.group,props.bottle,center,Q().setFromUnitVectors(V(0,1,0),axis),sample.bottleScale);}
 if(props.towel.visible){const q=viz.bones.Head.getWorldQuaternion(Q());place(viz.group,props.towel,center.addScaledVector(V(0,0,1).applyQuaternion(q),.009*sample.wipe),q,sample.towelScale);}
}
