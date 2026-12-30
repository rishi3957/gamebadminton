/* Original recovery timeout, renderer only. The bottle is rigidly held
 * by the nondominant hand; the dominant racket, fixed timestep and scoring
 * remain authoritative. All distances below are in world metres. */
import * as THREE from '../three.module.min.js';
import {mountStadiumProp} from './stadium-reference.mjs?v=101';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>t*t*(3-2*t),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion();
const ease=(t,a,b)=>smooth(clamp((t-a)/(b-a),0,1));
export const RECOVERY_SECONDS=3.5;
const PALM=V(-.010780,-.919853,.392115).normalize(),NORMAL=V(-.12445735,-.38785428,-.91327945).normalize();
const AXIS=PALM.clone().cross(NORMAL).normalize();
const GRIP_FRAME=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(PALM,NORMAL,AXIS));
const CENTER=PALM.clone().multiplyScalar(.068).addScaledVector(NORMAL,.024);
const NOZZLE=V(0,.132,0);
export const RECOVERY_STAGES=Object.freeze({arrive:.76,wipeStart:.92,wipeEnd:1.50,drinkStart:1.72,drinkEnd:2.67,returnStart:2.83,end:RECOVERY_SECONDS});
const {arrive,returnStart}=RECOVERY_STAGES;
const pulse=(t,a,b,c)=>ease(t,a,b)*(1-ease(t,b,c));
export function recoveryTravel(t){
 const out=ease(t,0,arrive),back=ease(t,returnStart,RECOVERY_SECONDS);
 return {fraction:out*(1-back),walking:t<arrive||t>returnStart,returning:t>returnStart};
}
export function sampleRecoveryAnimation(state){
 if(!state||!Number.isFinite(state.elapsed)||state.elapsed<0||state.elapsed>=RECOVERY_SECONDS)return null;
 const t=state.elapsed,gesture=state.walking?0:1,
  towelReach=ease(t,.72,.91)*(1-ease(t,1.52,1.68))*gesture,
  towelGrip=ease(t,.87,.96)*(1-ease(t,1.50,1.59))*gesture,
  wipe=ease(t,.95,1.06)*(1-ease(t,1.38,1.52))*gesture,
  wipeSide=ease(t,1.13,1.39),
  bottleReach=ease(t,1.59,1.75)*(1-ease(t,2.66,2.80))*gesture,
  grip=ease(t,1.69,1.78)*(1-ease(t,2.60,2.70))*gesture,
  raise=ease(t,1.76,2.00)*(1-ease(t,2.42,2.64))*gesture,
  sip=ease(t,1.94,2.04)*(1-ease(t,2.39,2.49))*gesture,
  gulp1=pulse(t,2.035,2.10,2.165)*gesture,gulp2=pulse(t,2.195,2.27,2.35)*gesture,
  swallow=gulp1+gulp2,
  carry=ease(t,.06,.30)*(1-ease(t,3.24,3.50)),
  rest=ease(t,.59,.90)*(1-ease(t,1.68,1.88)),
  heave=(.5+.5*Math.sin((t-.63)*Math.PI*5.0))*rest,
  breath=pulse(t,2.63,2.83,3.10),
  aura=ease(t,2.24,2.62)*(1-ease(t,2.98,3.36));
 const pickup=Math.max(towelReach,bottleReach);
 return {elapsed:t,side:state.side<0?-1:1,station:state.station??null,stationYaw:state.stationYaw??0,
  bottle:grip>.001,towel:towelGrip>.001,bottleRaise:raise,bottleReach,towelReach,towelGrip,wipe,wipeSide,sip,swallow,gulp1,gulp2,deep:breath,carry,grip,rest,heave,aura,
  bottleScale:1,towelScale:1,leftRelax:1-.78*Math.max(grip,towelGrip),
  hipPitch:.035*carry+.10*rest+.055*pickup-.065*breath,
  spinePitch:.04*carry+.075*rest-.05*breath,
  chestPitch:.018*carry+.035*rest-.028*heave-.09*breath-.024*swallow,
  headTilt:-.09*raise-.26*sip+.024*swallow+.025*rest,
  racketDrop:-.23*carry,racketBack:.08*carry};
}
export function recoveryHeadLandmarks(head,female=false){return {mouth:head.localToWorld(head.userData.proceduralMouth?V(...head.userData.proceduralMouth):female?V(0,-.04,.118):V(0,-.01,.122)),brow:head.localToWorld(head.userData.proceduralBrow?V(...head.userData.proceduralBrow):female?V(0,.075,.108):V(0,.105,.107))};}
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
 // Bench item positions are fixed in court/world coordinates. Both props
 // meet the off hand on pickup/drop, before the hand follows facial landmarks.
 const station=sample.station?V(...sample.station):null,stationYaw=sample.stationYaw;
 const sr=V(Math.cos(stationYaw),0,-Math.sin(stationYaw)),sf=V(-Math.sin(stationYaw),0,-Math.cos(stationYaw));
 const towelRest=station?.clone().addScaledVector(sr,-.44).addScaledVector(sf,.13).add(V(0,1.015,0));
 const bottleRest=station?.clone().addScaledVector(sr,-.44).addScaledVector(sf,.37).add(V(0,1.11,0));
 const bottleGrip=bottleRest?bottleRest.clone().sub(CENTER.clone().applyQuaternion(gripRotation(up,forward))):low;
 const neck=mouth.clone().add(V(0,-.17,0)).addScaledVector(right,-.095);
 const wipePoint=brow.clone().addScaledVector(right,.055-.15*sample.wipeSide).lerp(neck,sample.wipeSide);
 const wipeNormal=wipePoint.clone().sub(shoulder).normalize();
 const towelPalm=wipeNormal.clone().lerp(forward.clone().negate(),.32).normalize();
 const towelRot=Q().setFromUnitVectors(PALM,towelPalm);
 const towelCentre=PALM.clone().multiplyScalar(.088);
 const wipeWrist=wipePoint.clone().addScaledVector(forward,.018).sub(towelCentre.clone().applyQuaternion(towelRot));
 const towelWrist=towelRest?towelRest.clone().sub(towelCentre.clone().applyQuaternion(towelRot)):low;
 const target=normal.clone().lerp(low,sample.carry*.96)
  .lerp(towelWrist,sample.towelReach).lerp(wipeWrist,sample.wipe)
  .lerp(bottleGrip,sample.bottleReach).lerp(drink,sample.bottleRaise);
 const propRotation=sample.towelGrip>.001?towelRot:rotation;
 return {target,mouth,brow,lip,axis,rotation:propRotation,towelRest,bottleRest,towelCentre,wipePoint};
}
// Preserve a realistic wrist bend. The anatomical cap takes priority over
// cosmetic aim if a reach is physically impossible; bottle never detaches.
export function recoveryPropOrientation(rotation,wrist,forearm,sample,info){
 const grip=Math.max(sample.grip,sample.towelGrip??0);if(!grip)return rotation;
 const q=rotation.clone().slerp(info.rotation,grip).normalize(),arm=forearm.clone().normalize(),palm=PALM.clone().applyQuaternion(q),angle=arm.angleTo(palm),max=72*Math.PI/180;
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
function createTowel(){
 const towel=new THREE.Group();towel.name='ArenaRecoveryTowel';
 // Folded terry cloth, rounded hem and delicate woven stripe detail.
 const cloth=new THREE.MeshStandardMaterial({color:0xf8fcff,roughness:1}),hem=new THREE.MeshStandardMaterial({color:0xd5e2e4,roughness:1});
 mesh(new THREE.BoxGeometry(.22,.024,.145,6,1,5),cloth,towel);
 mesh(new THREE.BoxGeometry(.222,.011,.146),cloth,towel,[0,-.014,.005]);
 for(const x of [-.104,.104])mesh(new THREE.BoxGeometry(.006,.006,.145),hem,towel,[x,.015,0]);
 for(const z of [-.051,-.043,.043,.051])mesh(new THREE.BoxGeometry(.215,.003,.003),hem,towel,[0,.014,z]);
 return towel;
}
function createStation(){
 const group=new THREE.Group();group.name='ArenaHydrationStation';
 const frame=new THREE.MeshStandardMaterial({color:0x263e4b,roughness:.55,metalness:.48}),surface=new THREE.MeshStandardMaterial({color:0x354a55,roughness:.8}),seat=new THREE.MeshStandardMaterial({color:0x125663,roughness:.8});
 // Narrow equipment stand, plus an unmistakable padded technical-chair.
 mesh(new THREE.BoxGeometry(.43,.055,.55),surface,group,[-.44,.943,-.25]);
 for(const x of [-.62,-.26])for(const z of [-.04,-.46])mesh(new THREE.BoxGeometry(.032,.91,.032),frame,group,[x,.46,z]);
 const chair=new THREE.Group();chair.position.set(-.88,0,.44);group.add(chair);
 mesh(new THREE.BoxGeometry(.49,.085,.46),seat,chair,[0,.49,0]);
 mesh(new THREE.BoxGeometry(.49,.36,.055),seat,chair,[0,.78,.23]);
 for(const x of [-.195,.195])for(const z of [.20,-.19])mesh(new THREE.BoxGeometry(.035,.45,.035),frame,chair,[x,.235,z]);
 for(const x of [-.21,.21])mesh(new THREE.BoxGeometry(.036,.34,.036),frame,chair,[x,.66,.22]);
 void mountStadiumProp(chair,'chair',{scale:1.05,yaw:Math.PI,replace:true});
 const cooler=new THREE.Group(),crate=new THREE.Group();cooler.position.set(-.79,0,1.07);crate.position.set(-.55,0,-.71);group.add(cooler,crate);
 void mountStadiumProp(cooler,'cooler',{scale:.82,yaw:Math.PI/2});
 void mountStadiumProp(crate,'crate',{scale:.90});
 const towel=createTowel(),bottle=createBottle();group.add(towel,bottle);
 towel.position.set(-.44,1.015,-.13);bottle.position.set(-.44,1.11,-.37);bottle.visible=true;
 return {group,towel,bottle};
}
function createHydrationFx(){
 const group=new THREE.Group();group.name='ArenaHydrationEffects';
 const material=new THREE.MeshBasicMaterial({color:0x8cf8d2,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});
 const aura=mesh(new THREE.RingGeometry(.74,.78,36),material,group,[0,.025,0]);aura.rotation.x=-Math.PI/2;
 const drops=[];for(let i=0;i<10;i++){const m=new THREE.MeshBasicMaterial({color:i%2===0?0xc6eaff:0x6ce4e7,transparent:true,opacity:0,depthWrite:false});drops.push(mesh(new THREE.SphereGeometry(.013,6,5),m,group));}
 group.visible=false;return {group,aura,drops};
}
export function updateRecoveryProps(viz,sample,info){
 const hand=viz.bones.LeftHand;
 if(!sample){if(viz.recoveryProps){for(const p of ['bottle','towel'])viz.recoveryProps[p].visible=false;viz.recoveryProps.station.group.visible=false;viz.recoveryProps.fx.group.visible=false;}return;}
 if(!viz.recoveryProps){
  const bottle=createBottle(),towel=createTowel(),station=createStation(),fx=createHydrationFx();
  hand.add(bottle,towel);const actorRoot=viz.group.parent,scene=actorRoot?.parent;
  // The equipment is fixed in world space, rather than walking with a rig.
  if(scene)scene.add(station.group,fx.group);viz.recoveryProps={bottle,towel,station,fx};
 }
 const {bottle,towel,station,fx}=viz.recoveryProps;
 const towelHeld=sample.towel&&sample.towelGrip>.55,bottleHeld=sample.bottle&&sample.grip>.55;
 bottle.visible=bottleHeld;towel.visible=towelHeld;
 const scale=hand.getWorldScale(V());
 bottle.position.set(CENTER.x/scale.x,CENTER.y/scale.y,CENTER.z/scale.z);bottle.quaternion.setFromUnitVectors(V(0,1,0),AXIS);bottle.scale.set(1/scale.x,1/scale.y,1/scale.z);
 towel.position.set(info.towelCentre.x/scale.x,info.towelCentre.y/scale.y,info.towelCentre.z/scale.z);
 towel.quaternion.setFromUnitVectors(V(0,1,0),PALM);towel.scale.set(1/scale.x,1/scale.y,1/scale.z);
 bottle.updateMatrixWorld(true);towel.updateMatrixWorld(true);
 station.group.visible=!!sample.station;station.towel.visible=!towelHeld;station.bottle.visible=!bottleHeld;
 if(sample.station){station.group.position.set(...sample.station);station.group.rotation.y=sample.stationYaw;station.group.updateMatrixWorld(true);}
 const t=sample.elapsed,root=viz.group.parent;
 fx.group.visible=sample.aura>.001||sample.sip>.001;
 fx.group.position.copy(root?.getWorldPosition(V())??V());
 fx.aura.material.opacity=.17*sample.aura;fx.aura.scale.setScalar(1+.13*Math.sin(t*6));
 for(let i=0;i<fx.drops.length;i++){
  const p=fx.drops[i],u=(t*3.2+i*.19)%1,a=i*2.399963,spread=.06+.13*u;
  const local=info.mouth.clone().sub(fx.group.position);
  p.position.copy(local).add(V(Math.cos(a)*spread,.035+.09*Math.sin(Math.PI*u)-.19*u*u,Math.sin(a)*spread));
  p.material.opacity=.34*sample.sip*Math.sin(Math.PI*u);p.scale.setScalar(.7+.5*u);
 }
}
