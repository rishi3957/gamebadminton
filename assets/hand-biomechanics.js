/* Original grip phases and native free-hand release. No changes to the
 * shuttle, exact racket-centre IK, eligibility or match state. */
import * as THREE from '../three.module.min.js';
import {nativeHandMorphs as DATA} from './native-hand-morphs.js?v=79';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=x=>{x=clamp(x,0,1);return x*x*(3-2*x);};
const Y=V(0,1,0),PALM=V(.328765,.922665,.201501).normalize(),LEFT_PALM=V(-.010780,-.919853,.392115).normalize(),LEFT_NORMAL=V(-.12445735,-.38785428,-.91327945).normalize();
export const GRIP_REST=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-.004664,-.941518,.33693),V(.356337,.313252,.880283),V(-.934346,.124166,.334036)));
const shape=(packed,scale,count)=>{const raw=atob(packed),data=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)data[i]=raw.charCodeAt(i);const buf=new DataView(data.buffer),a=new Float32Array(count*3);for(let i=0;i<raw.length;i+=8){const index=buf.getUint16(i,true)*3;for(let j=0;j<3;j++)a[index+j]=buf.getInt16(i+2+2*j,true)*scale;}return new THREE.BufferAttribute(a,3);};
export function installNativeHandMorphs(rig){let mesh=null;rig.traverse(o=>{if(mesh||!o.isSkinnedMesh||o.material?.name!=='ArenaSkin')return;const geo=o.geometry,pos=geo.attributes.position;if(pos.count!==DATA.count||DATA.signature.some(([i,x,y,z])=>Math.hypot(pos.getX(i)-x,pos.getY(i)-y,pos.getZ(i)-z)>.00001))return;
 if(!geo.userData.arenaNativeHandMorph){geo.morphTargetsRelative=true;geo.morphAttributes.position=[shape(DATA.right,DATA.positionScale,pos.count),shape(DATA.left,DATA.positionScale,pos.count)];geo.morphAttributes.normal=[new THREE.BufferAttribute(new Float32Array(pos.count*3),3),shape(DATA.leftNormal,DATA.normalScale,pos.count)];geo.userData.arenaNativeHandMorph=true;}
 o.updateMorphTargets();mesh=o;});return mesh;}
export function setNativeHandShape(mesh,rightPressure=0,leftRelax=0){if(mesh?.morphTargetInfluences){mesh.morphTargetInfluences[0]=clamp(rightPressure,0,1);mesh.morphTargetInfluences[1]=clamp(leftRelax,0,1);}}
// Moderate forehand V grip and thumb-side backhand grip are distinct, but
// no handle is translated/slid through the palm. Pressure rises at release.
export function sampleGripProfile(type,{remaining=null,swingAge=0,swinging=false,impact=false,holding=false}={}){
 const rear=type?.startsWith('rearBackhand')||type==='backhand'||type==='backhandDrive'||type==='backhandLift'||type==='backhandLowDrop',serve=type==='shortServe'||type==='flickServe',net=type==='net'||type==='lungeNet'||type==='diveNet'||type==='forehandLowDrop',overhead=['clear','smash','jumpSmash','drop'].includes(type);
 const prep=Number.isFinite(remaining)&&remaining<.32?smooth((.32-remaining)/.26):0,release=swinging?smooth(1-clamp(swingAge/.20,0,1)):0,phase=impact?1:Math.max(prep,release);
 const roll=rear?-.32-.10*phase:serve?-.29-.07*phase:net?-.19-.08*phase:overhead?.16-.12*phase:type==='drive'?.12:.045;
 const pressure=impact?.96:swinging?.28+.67*release:holding?.24+.36*prep:.18+.47*prep;
 return {roll,pressure,preferredWrist:serve||net?57:rear?64:overhead?67:57};
}
// Choose the grip's relative roll about the exact racket shaft, constrained
// by the true native palm axis. The racket plane and position stay fixed.
export function chooseNativeGripRoll(racketQ,forearm,profile,previous=0,dt=1/60){
 const f=forearm.clone().normalize().applyQuaternion(racketQ.clone().invert()),target=clamp(profile.roll,-.47,.47),limit=clamp(dt/(1/60),.7,2)*.105,lo=Math.max(-.47,previous-limit),hi=Math.min(.47,previous+limit),cap=profile.preferredWrist*Math.PI/180,bend=a=>{const c=Math.cos(a),s=Math.sin(a);return Math.acos(clamp(f.x*(PALM.x*c+PALM.z*s)+f.y*PALM.y+f.z*(-PALM.x*s+PALM.z*c),-1,1));};
 let best=0,cost=Infinity;const test=a=>{const b=bend(a);if(b>89*Math.PI/180)return;const q=Math.abs(a-target)*.88+Math.abs(a-previous)*.38+Math.max(0,b-cap)*3.2+Math.max(0,b-73*Math.PI/180)*8;if(q<cost){best=a;cost=q;}};
 for(let i=0;i<=12;i++)test(lo+(hi-lo)*i/12);test(clamp(target,lo,hi));
 // In a rare changed forearm plane, preserving anatomy takes priority over
 // the relative-roll stepping envelope; the original zero grip is fallback.
 if(!Number.isFinite(cost)||bend(best)>74*Math.PI/180){for(let i=0;i<=24;i++)test(-.47+.94*i/24);test(0);}
 return {roll:best,wristBend:bend(best),q:racketQ.clone().multiply(Q().setFromAxisAngle(Y,best)).multiply(GRIP_REST.clone().invert())};
}
// Free hand follows the forearm with soft wrist flex and a bounded palm roll,
// contrasting the pinched service hand. It never changes elbow/wrist origin.
export function freeHandOrientation(current,forearm,bodyRight,forward,high=0,previous=null,dt=1/60){
 const f=forearm.clone().normalize(),oldAxis=LEFT_PALM.clone().applyQuaternion(current),goal=oldAxis.clone().lerp(f,.52).normalize(),q=Q().setFromUnitVectors(oldAxis,goal).multiply(current);
 const wanted=bodyRight.clone().lerp(forward,clamp(high,0,1)*.65),n=LEFT_NORMAL.clone().applyQuaternion(q);n.addScaledVector(goal,-n.dot(goal));wanted.addScaledVector(goal,-wanted.dot(goal));if(n.lengthSq()>.002&&wanted.lengthSq()>.002){n.normalize();wanted.normalize();const a=Math.atan2(goal.dot(n.clone().cross(wanted)),n.dot(wanted));q.premultiply(Q().setFromAxisAngle(goal,clamp(a,-.24,.24)));}
 if(previous){const prevAxis=LEFT_PALM.clone().applyQuaternion(previous),transport=Q().setFromUnitVectors(prevAxis,goal).multiply(previous),diff=transport.angleTo(q),alpha=Math.min(1-Math.exp(-Math.max(.016,dt)*18),diff>1e-6?.22/diff:1);return transport.slerp(q,alpha).normalize();}return q.normalize();
}
