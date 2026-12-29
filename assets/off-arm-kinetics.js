/* Original non-racket support arm. The right arm, contact solver, body,
 * movement, racket and service pinch are untouched. Coordinates are actual
 * shoulder-relative metres, not a fixed root-height wrist animation. */
import * as THREE from '../three.module.min.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const angleDistance=(a,b,deg)=>Math.sqrt(a*a+b*b-2*a*b*Math.cos(deg*Math.PI/180));
export function freeArmSupport({shoulder,otherShoulder,authored,right,forward,upper,lower,uncommitted=false,speed=0,gaitOffset=[0,0,0],stroke='ready',reach=null,swinging=false,remaining=null}){
 const outward=right.clone().negate(),bodyOut=shoulder.clone().sub(otherShoulder);bodyOut.y=0;if(bodyOut.lengthSq()<.01)bodyOut.copy(outward);bodyOut.normalize();
 const from=authored.clone().sub(shoulder),high=from.y>.12,rear=stroke?.startsWith('rearBackhand'),serve=stroke==='shortServe'||stroke==='flickServe',overhead=['clear','smash','jumpSmash','drop'].includes(stroke);
 // A live low dive support is not a dangling ready arm: retain its existing
 // brace/recovery trajectory, including low support near the court.
 if(reach==='dive'){const h=clamp((authored.y-shoulder.y+.08)/.38,0,1);return {target:authored.clone(),hint:outward.multiplyScalar(.26+.46*h).add(V(0,-.95+h*1.14,0)),mode:'dive-support'};}
 let offset=from.clone(),mode='counterbalance';
 if(uncommitted&&!high){
  // Active ready hand is beside the lower chest, with forward forearm and
  // relaxed elbow, not hanging near hip. Real foot phase drives modest
  // front/back pump and side counterbalance during directional movement.
  const run=clamp(speed/5.6,0,1),lateral=.135+.052*run+clamp(-gaitOffset[0],-.035,.055),ahead=.255+clamp(-gaitOffset[2],-.13,.13),rise=-.135-.018*run+clamp(gaitOffset[1],-.015,.050);
  offset=outward.clone().multiplyScalar(lateral).addScaledVector(forward,ahead).add(V(0,rise,0));mode='active-ready';
 }else if(high&&overhead&&!swinging){mode='shuttle-point';}
 else{
  // Preserve authored directional counterweight while removing the
  // root-height wrist drop. Let the racket arm dominate true reach.
  const floor=reach==='lunge'?-.205:serve?-.145:rear?-.170:overhead?-.18:-.155;
  offset.y=Math.max(offset.y,floor);
  // A compact service release otherwise folds the elbow nearly shut;
  // move the free hand naturally toward the body side and ready height.
  if(serve&&swinging){const along=offset.dot(bodyOut);if(along<.095)offset.addScaledVector(bodyOut,.095-along);}
 }
 // Avoid crossing the torso when the hand is not intentionally reaching
 // for the shuttle. Preserve long backward/forward counterbalance paths.
 if(mode!=='shuttle-point'&&!reach){const along=offset.dot(bodyOut),depth=Math.abs(offset.dot(forward));if(along<.065&&depth<.235&&offset.y<.18&&offset.y>-.28)offset.addScaledVector(bodyOut,.065-along);}
 // Anatomical link-radius constraint preserves a recognizable bend at
 // rear-court counterbalance, and prevents a folded service followthrough.
 // A high pointing arm may extend naturally but never lock dead straight.
 const minAngle=mode==='active-ready'?73:serve&&swinging?68:reach==='lunge'?58:62,maxAngle=mode==='active-ready'?118:mode==='shuttle-point'?153:rear?143:148;
 const lo=angleDistance(upper,lower,minAngle),hi=angleDistance(upper,lower,maxAngle),raw=offset.length();
 // Keep the intentional wrist height when a short horizontal guide needs
 // more elbow room; expand the horizontal counterweight, never re-drop it.
 const distance=clamp(raw,lo,hi);if(Math.abs(raw-distance)>1e-6){offset.y=clamp(offset.y,-distance+.002,distance-.002);const planar=Math.hypot(offset.x,offset.z),wanted=Math.sqrt(Math.max(0,distance*distance-offset.y*offset.y));if(planar<1e-6){offset.x=outward.x*wanted;offset.z=outward.z*wanted;}else{offset.x*=wanted/planar;offset.z*=wanted/planar;}}
 const target=shoulder.clone().add(offset),h=clamp((target.y-shoulder.y+.08)/.38,0,1);
 // Down/out elbow under the raised wrist creates visible forearm support.
 // A high pointing arm keeps its original upward/outward pole.
 const hint=mode==='shuttle-point'||h>.55?outward.clone().multiplyScalar(.26+.46*h).add(V(0,-.95+h*1.14,0)):bodyOut.clone().multiplyScalar(mode==='active-ready'?.34:.43).add(V(0,-1,0)).addScaledVector(forward,mode==='active-ready'?-.14:0);
 return {target,hint,mode};
}
