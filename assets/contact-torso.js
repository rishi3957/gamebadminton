/* Renderer-only anatomical torso reach. Rotate existing rigid links about
 * their own bone pivots; never translate pelvis, lengthen links or change
 * contact eligibility. The input shoulder is sampled after legacy hip reach. */
import * as THREE from '../three.module.min.js';
export const torsoReachLimits=Object.freeze({Spine:.20,Chest:.25});
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function torsoReachTurn(pivot,shoulder,target,desiredDistance,maxAngle){
 const from=shoulder.clone().sub(pivot),to=target.clone().sub(pivot),r=from.length(),s=to.length(),before=shoulder.distanceTo(target);
 if(before<=desiredDistance||r<.01||s<.01)return null;
 const a=from.divideScalar(r),b=to.divideScalar(s),axis=a.clone().cross(b),cos=clamp(a.dot(b),-1,1),initial=Math.acos(cos);
 // A nearly collinear antipodal configuration has no unique anatomical
 // bend direction. Preserve the authored posture rather than invent one.
 if(initial<1e-6||axis.lengthSq()<1e-10)return null;
 const final=Math.acos(clamp((r*r+s*s-desiredDistance*desiredDistance)/(2*r*s),-1,1));
 const angle=Math.min(maxAngle,Math.max(0,initial-final));if(angle<1e-5)return null;
 const rotation=new THREE.Quaternion().setFromAxisAngle(axis.normalize(),angle),after=shoulder.clone().sub(pivot).applyQuaternion(rotation).add(pivot),distance=after.distanceTo(target);
 if(distance>=before-1e-6)return null;
 return {rotation,angle,after,distance};
}
