/* Original recovery timeout, renderer only. The bottle is rigidly held
 * by the nondominant hand; the dominant racket, fixed timestep and scoring
 * remain authoritative. All distances below are in world metres. */
import * as THREE from '../three.module.min.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion();
const ease=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
export const RECOVERY_SECONDS=2.5;
const PALM=V(-.010780,-.919853,.392115).normalize(),NORMAL=V(-.12445735,-.38785428,-.91327945).normalize();
const AXIS=PALM.clone().cross(NORMAL).normalize();
const GRIP_FRAME=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(PALM,NORMAL,AXIS));
const CENTER=PALM.clone().multiplyScalar(.068).addScaledVector(NORMAL,.024);
const NOZZLE=V(0,.132,0);
export function sampleRecoveryAnimation(state){
 if(!state||!Number.isFinite(state.elapsed)||state.elapsed<0||state.elapsed>=RECOVERY_SECONDS)return null;
 const t=state.elapsed,gesture=state.walking?0:1;
 const raise=ease(t,.83,1.22)*(1-ease(t,1.78,2.13))*gesture,
  sip=ease(t,1.20,1.37)*(1-ease(t,1.68,1.85))*gesture,
  carry=ease(t,.08,.34)*(1-ease(t,2.25,2.50)),
  grip=ease(t,.56,.73)*(1-ease(t,2.13,2.27)),
  breath=ease(t,2.03,2.29)*(1-ease(t,2.34,2.50)),
  swallow=ease(t,1.52,1.62)*(1-ease(t,1.63,1.74));
 return {elapsed:t,side:state.side<0?-1:1,bottle:grip>.001,towel:false,bottleRaise:raise,wipe:0,sip,swallow,deep:breath,carry,grip,
  bottleScale:1,towelScale:0,wipeSide:0,leftRelax:1-.78*grip,
  hipPitch:.045*carry-.035*breath,spinePitch:.055*carry-.035*breath,
  chestPitch:.025*carry-.055*breath-.025*swallow,
  headTilt:-.108*raise-.095*sip+.023*swallow,racketDrop:-.19*carry,racketBack:.065*carry};
}
export function recoveryHeadLandmarks(head,female=false){return {mouth:head.localToWorld(female?V(0,-.04,.118):V(0,-.01,.122)),brow:head.localToWorld(female?V(0,.075,.108):V(0,.105,.107))};}
// Bottle axis is perpendicular to the long palm (thumb-side grip axis).
// A single transform defines the intended wrist and prop, preventing an
// independently aimed bottle from sliding through the fingers.
function gripRotation(axis,palm){
 const z=axis.clone().normalize(),x=palm.clone().addScaledVector(z,-palm.dot(z)).normalize(),y=z.clone().cross(x);
 return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)).multiply(GRIP_FRAME.clone().invert());
}
export function recoveryHandTarget(sample,{head,shoulder,normal,forward,right,female=false}){
 const {mouth,brow}=recoveryHeadLandmarks(head,female),up=V(0,1,0);
 const low=shoulder.clone().addScaledVector(right,-.16).addScaledVector(forward,.20).add(V(0,-.29,0));
 const downTilt=.18+.34*sample.sip;
 const sipAxis=forward.clone().negate().addScaledVector(up,-downTilt).normalize();
 const axis=up.clone().lerp(sipAxis,sample.bottleRaise).normalize();
 const palm=forward.clone().lerp(right.clone().multiplyScalar(.60).addScaledVector(up,.80),sample.bottleRaise);
 const rotation=gripRotation(axis,palm);
 const lip=mouth.clone().addScaledVector(forward,.009);
 const drink=lip.clone().addScaledVector(sipAxis,-NOZZLE.y).sub(CENTER.clone().applyQuaternion(gripRotation(sipAxis,right.clone().multiplyScalar(.60).addScaledVector(up,.80))));
 const target=normal.clone().lerp(low,sample.carry*.98).lerp(drink,sample.bottleRaise);
 return {target,mouth,brow,lip,axis,rotation};
}
// Preserve a realistic wrist bend. The anatomical cap takes priority over
// cosmetic aim if a reach is physically impossible; bottle never detaches.
export function recoveryPropOrientation(rotation,wrist,forearm,sample,info){
 if(!sample.grip)return rotation;
 const q=rotation.clone().slerp(info.rotation,sample.grip).normalize(),arm=forearm.clone().normalize(),palm=PALM.clone().applyQuaternion(q),angle=arm.angleTo(palm),max=72*Math.PI/180;
 if(angle>max){const allowed=arm.clone().applyQuaternion(Q().slerp(Q().setFromUnitVectors(arm,palm),max/angle));q.premultiply(Q().setFromUnitVectors(palm,allowed));}
 return q.normalize();
}
function mesh(geometry,material,parent,pos=[0,0,0]){const o=new THREE.Mesh(geometry,material);o.position.set(...pos);parent.add(o);return o;}
function createBottle(){
 const blue=new THREE.MeshStandardMaterial({color:0x22a99c,roughness:.38,metalness:.04}),dark=new THREE.MeshStandardMaterial({color:0x152e35,roughness:.65}),white=new THREE.MeshStandardMaterial({color:0xe8f7ef,roughness:.67}),accent=new THREE.MeshStandardMaterial({color:0xb9ec58,roughness:.65});
 const bottle=new THREE.Group();bottle.name='ArenaRecoveryBottle';
 // Tapered sports squeeze bottle, actual recessed grip band, molded base,
 // collar, push/pull valve and two-color original label, no external branding.
 const profile=[[-.105,.022],[-.101,.029],[-.085,.031],[-.052,.030],[-.038,.025],[.020,.025],[.032,.030],[.063,.030],[.084,.021],[.089,.020]].map(([y,r])=>new THREE.Vector2(r,y));
 mesh(new THREE.LatheGeometry(profile,20),blue,bottle);
 mesh(new THREE.CylinderGeometry(.0254,.0254,.046,20),dark,bottle,[0,-.009,0]);
 for(let y=-.029;y<=.012;y+=.008)mesh(new THREE.TorusGeometry(.0254,.0009,5,20),blue,bottle,[0,y,0]).rotation.x=Math.PI/2;
 mesh(new THREE.CylinderGeometry(.0304,.0304,.027,20),white,bottle,[0,.046,0]);
 mesh(new THREE.CylinderGeometry(.0308,.0308,.006,20),accent,bottle,[0,.0575,0]);
 mesh(new THREE.CylinderGeometry(.023,.023,.018,20),dark,bottle,[0,.091,0]);
 for(let i=0;i<12;i++){const a=i*Math.PI/6,bar=mesh(new THREE.BoxGeometry(.002,.014,.002),blue,bottle,[Math.cos(a)*.023,.091,Math.sin(a)*.023]);bar.rotation.y=-a;}
 mesh(new THREE.CylinderGeometry(.010,.016,.022,16),white,bottle,[0,.111,0]);
 mesh(new THREE.CylinderGeometry(.010,.010,.010,16),dark,bottle,[0,.127,0]);
 bottle.visible=false;return bottle;
}
export function updateRecoveryProps(viz,sample,info){
 if(!sample){if(viz.recoveryProps)viz.recoveryProps.bottle.visible=false;return;}
 const hand=viz.bones.LeftHand;
 if(!viz.recoveryProps){const bottle=createBottle();hand.add(bottle);viz.recoveryProps={bottle};}
 const bottle=viz.recoveryProps.bottle; bottle.visible=sample.bottle&&sample.grip>.55;
 if(!bottle.visible)return;
 // Grip dimensions stay in world metres even in a scaled male/female rig.
 const scale=hand.getWorldScale(V());
 bottle.position.set(CENTER.x/scale.x,CENTER.y/scale.y,CENTER.z/scale.z);
 bottle.quaternion.setFromUnitVectors(V(0,1,0),AXIS);
 bottle.scale.set(1/scale.x,1/scale.y,1/scale.z);bottle.updateMatrixWorld(true);
}
