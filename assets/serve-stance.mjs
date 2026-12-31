/* Render-only compact backhand service carriage. The live bird is never
 * moved; the racket and holding hand are guided around that actual point.
 * Source fingers use rotation-only IK at their real anatomical lengths. */
import * as THREE from '../three.module.min.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),W=o=>o.getWorldPosition(V()),clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function serveRacketGuide(ball,shoulder,right,forward,length,armLength,charge=0,flick=false){
 const load=clamp(charge/.44,0,1),k=load*load*(3-2*load);
 const tip=ball.clone().addScaledVector(forward,-.018-.075*k).addScaledVector(right,-.14+.035*k).add(V(0,-.18-(flick?.055:.023)*k,0));
 // A backhand server holds the handle in front of the waist, with the
 // head across the body under the cork. Find a reachable point on the
 // fixed shaft sphere rather than forcing a straight elbow/backward wrist.
 const preferred=shoulder.clone().addScaledVector(right,.07+.045*k).addScaledVector(forward,.22-.06*k).add(V(0,-.27,0));
 // Closed-form projection onto the shaft sphere and the true arm's
 // reachable cone. Continuous with charge; no sampled-pose jumps.
 const c=shoulder.clone().sub(tip),d=c.length(),axis=c.clone().normalize();
 let u=preferred.clone().sub(tip).normalize();
 if(d>.001){
  const maxReach=armLength*.76,minReach=armLength*.38;
  const low=clamp((length*length+d*d-maxReach*maxReach)/(2*length*d),-1,1),high=clamp((length*length+d*d-minReach*minReach)/(2*length*d),low,1),dot=u.dot(axis),want=clamp(dot,low,high);
  if(Math.abs(want-dot)>.00001){const tangent=u.clone().addScaledVector(axis,-dot);if(tangent.lengthSq()<1e-7)tangent.copy(right).addScaledVector(axis,-right.dot(axis));u=axis.clone().multiplyScalar(want).addScaledVector(tangent.normalize(),Math.sqrt(Math.max(0,1-want*want))).normalize();}
 }
 const best=tip.clone().addScaledVector(u,length),shaft=tip.clone().sub(best).normalize(),arm=best.clone().sub(shoulder),reach=arm.length(),ray=arm.normalize(),basePole=right.clone().multiplyScalar(.58).add(V(0,-.82,0)).addScaledVector(forward,-.12);
 let natural=basePole.clone().addScaledVector(ray,-basePole.dot(ray));if(natural.lengthSq()<1e-6)natural.copy(forward).addScaledVector(ray,-forward.dot(ray));natural.normalize();
 let pole=natural,bestCost=Infinity;
 // Keep a low elbow, but choose the redundant arm circle that aligns
 // the forearm with the cross-palm shaft instead of folding the wrist.
 const h=Math.sqrt(Math.max(0,(armLength*.50)**2-(reach*.50)**2));
 for(let i=-6;i<=6;i++){const radial=natural.clone().applyAxisAngle(ray,i*Math.PI/12),elbow=shoulder.clone().addScaledVector(ray,reach*.50).addScaledVector(radial,h),fore=best.clone().sub(elbow).normalize(),a=fore.angleTo(shaft),cost=3*Math.max(0,a-1.32)**2+.22*(1-Math.cos(i*Math.PI/12))+9*Math.max(0,elbow.y-shoulder.y+.045)**2;if(cost<bestCost){bestCost=cost;pole=radial;}}
 return {hand:best,tip,pole};
}
export function servePinchDirection(right,forward){return right.clone().multiplyScalar(.38).addScaledVector(forward,.40).add(V(0,.83,0)).normalize();}
function worldQ(o,q){o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q));o.updateMatrixWorld(true);}
function digit(raw,name){
 const a=[1,2,3].map(i=>raw['LeftHand'+name+i]);if(a.some(b=>!b))return null;
 const end=raw['LeftHand'+name+'4'];
 return {bones:a,tip:()=>end?W(end):a[2].localToWorld(V(0,a[2].position.length()*.80,0)),length:W(a[0]).distanceTo(W(a[1]))+W(a[1]).distanceTo(W(a[2]))+(end?W(a[2]).distanceTo(W(end)):a[2].localToWorld(V(0,a[2].position.length()*.80,0)).distanceTo(W(a[2])))};
}
function fitDigit(d,target){
 for(let i=0;i<12;i++)for(let j=2;j>=0;j--){const b=d.bones[j],p=W(b),old=d.tip().sub(p),goal=target.clone().sub(p);if(old.lengthSq()<1e-8||goal.lengthSq()<1e-8)continue;const rot=Q().setFromUnitVectors(old.normalize(),goal.normalize());worldQ(b,Q().slerp(rot,.70).multiply(b.getWorldQuaternion(Q())));}
}
const pinchCache=new WeakMap();
export function sourceServePinch(raw,hand,cork,right,forward,fitArm){
 const index=digit(raw,'Index'),thumb=digit(raw,'Thumb');if(!index||!thumb)return null;
 const wrist=W(hand),ib=W(index.bones[0]),tb=W(thumb.bones[0]),long=ib.clone().sub(wrist).normalize(),across=ib.clone().sub(tb).normalize();
 // Close toward a common point just past the index MCP that is within
 // the source thumb's actual reach, with opposing pads at cork width.
 const center=ib.clone().addScaledVector(long,.014).addScaledVector(across,-.010),delta=center.clone().sub(tb);
 if(delta.length()>thumb.length*.90)center.copy(tb).addScaledVector(delta.normalize(),thumb.length*.90);
 let rotations=pinchCache.get(hand),digits=[...index.bones,...thumb.bones];
 if(!rotations){fitDigit(index,center.clone().addScaledVector(across,.010));fitDigit(thumb,center.clone().addScaledVector(across,-.010));rotations=digits.map(b=>b.quaternion.clone());pinchCache.set(hand,rotations);}
 else{digits.forEach((b,i)=>b.quaternion.copy(rotations[i]));hand.updateMatrixWorld(true);}
 const mid=index.tip().add(thumb.tip()).multiplyScalar(.5),local=hand.worldToLocal(mid.clone()),size=mid.distanceTo(wrist);
 if(size<.035)return null;
 const direction=servePinchDirection(right,forward),wanted=cork.clone().addScaledVector(direction,-size),fitted=fitArm(wanted);
 const grip=hand.localToWorld(local.clone()).sub(fitted),axis=cork.clone().sub(fitted);
 if(grip.lengthSq()>1e-8&&axis.lengthSq()>1e-8)worldQ(hand,Q().setFromUnitVectors(grip.normalize(),axis.normalize()).multiply(hand.getWorldQuaternion(Q())));
 return {pinch:index.tip().add(thumb.tip()).multiplyScalar(.5),gap:index.tip().distanceTo(thumb.tip())};
}
