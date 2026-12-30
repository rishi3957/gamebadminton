/* Original renderer-only racket face/orientation mechanics. The physical
 * solver owns shuttle velocity, hit time and racket-center position. This
 * module only selects roll about an already solved shaft, constrained by
 * the native wrist-to-middle-knuckle axis in the calibrated grip frame. */
import * as THREE from '../three.module.min.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const Y=V(0,1,0),Z=V(0,0,1),PALM=V(.328765,.922665,.201501).normalize(),radial=Math.hypot(PALM.x,PALM.z),palmRadial=V(PALM.x,0,PALM.z).normalize();
const project=(v,d)=>v.clone().addScaledVector(d,-v.dot(d));
const signed=(a,b,d)=>Math.atan2(d.dot(a.clone().cross(b)),clamp(a.dot(b),-1,1));
function frame(d,n){const z=project(n,d).normalize(),x=d.clone().cross(z).normalize();return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,d,z)).normalize();}
function transported(previous,d){if(!previous)return null;const old=Y.clone().applyQuaternion(previous);return Q().setFromUnitVectors(old,d).multiply(previous).normalize();}
function gripConstraint(q,d,forearm,maxBend){
 const p=project(forearm,d),len=p.length();if(len<1e-7)return q.clone();p.multiplyScalar(1/len);
 const r=palmRadial.clone().applyQuaternion(q),theta=signed(r,p,d),need=(Math.cos(maxBend)-forearm.dot(d)*PALM.y)/(len*radial);
 if(need<=-1)return q.clone();const limit=Math.acos(clamp(need,-1,1));
 // Near the antipode the two equality solutions are equivalent. Taper to
 // the centre of the feasible arc to avoid a discontinuous side switch.
 const edge=clamp((Math.abs(theta)-Math.PI*145/180)/(Math.PI*25/180),0,1),bound=limit*(1-edge*edge*(3-2*edge));
 const delta=Math.sign(theta)*Math.max(0,Math.abs(theta)-bound);return Q().setFromAxisAngle(d,delta).multiply(q).normalize();
}
const planeError=(q,n)=>Math.acos(clamp(Math.abs(Z.clone().applyQuaternion(q).dot(n)),-1,1));
export function racketFaceOrientation({shaft,forearm,forward,right,roll=0,previous=null,impulse=null,aimWeight=1,contact=false,dt=1/60,maxWrist=72,whip=0}){
 const d=shaft.clone().normalize(),f=forearm.clone().normalize(),old=transported(previous,d);if(d.lengthSq()<.5||f.lengthSq()<.5)return {q:old||Q(),planeError:null,impulseProjection:0,wristBend:0};
 let ref=project(forward,d),strength=ref.length();const priorNormal=old?Z.clone().applyQuaternion(old):null;
 if(strength<.24){const fallback=priorNormal||project(right,d).normalize();if(ref.lengthSq()<1e-7)ref=fallback.clone();else{ref.normalize();if(ref.dot(fallback)<0)ref.negate();ref.lerp(fallback,1-clamp(strength/.24,0,1));}}
 if(ref.lengthSq()<1e-7)ref=project(V(0,1,0),d);if(ref.lengthSq()<1e-7)ref=project(V(1,0,0),d);ref.normalize();
 let desired=frame(d,ref).multiply(Q().setFromAxisAngle(Y,roll));let target=Z.clone().applyQuaternion(desired),impulseProjection=0;
 if(impulse?.lengthSq()>1e-8&&aimWeight>0){const v=impulse.clone().normalize(),p=project(v,d);impulseProjection=p.length();if(impulseProjection>.055){p.normalize();if(!contact&&p.dot(target)<0)p.negate();target=contact?p:target.lerp(p,clamp(aimWeight,0,1)).normalize();desired=frame(d,target);}}
 const cap=maxWrist*Math.PI/180,candidates=[desired,desired.clone().multiply(Q().setFromAxisAngle(Y,Math.PI))].map(q=>gripConstraint(q,d,f,cap));
 let q=candidates[0],best=Infinity;for(const candidate of candidates){const err=planeError(candidate,target),continuity=old?old.angleTo(candidate):desired.angleTo(candidate),score=err*(contact?1.9:.85)+continuity*(contact?.22:.62);if(score<best){q=candidate;best=score;}}
 // Smooth the non-impact roll on the transported shaft, not the shaft
 // itself. At true contact the best feasible stringbed plane owns the roll.
 if(!contact&&old){const step=Math.max(.016,Math.min(.05,dt)),angle=old.angleTo(q),quick=clamp(whip,0,1),alpha=Math.min(1-Math.exp(-step*(28+14*quick)),angle>1e-7?(.34+.14*quick)*(step/(1/60))/angle:1);q=gripConstraint(old.clone().slerp(q,alpha),d,f,cap);}
 const wristBend=f.angleTo(PALM.clone().applyQuaternion(q));return {q,planeError:contact&&impulseProjection>.055?planeError(q,target):null,impulseProjection,wristBend};
}

// Solve the remaining arm redundancy at a real impact if rolling the grip
// alone cannot present a reasonable stringbed plane. Keep the shoulder,
// exact solved contact, and all three link lengths; only choose another
// elbow on its circle and a nearby wrist on the racket-length sphere.
export function refineContactFaceChain(j,lens,{impulse,forward,right,previous=null,maxWrist=72,maxWristTravel=.18,maxElbowTravel=.23,preferClosed=false}={}){
 const [a,e,w,t]=j,[upper,lower,racket]=lens;if(!impulse?.lengthSq()||!forward||!right)return {j,face:null,changed:false};
 const shaft=t.clone().sub(w).normalize(),forearm=w.clone().sub(e).normalize(),base=racketFaceOrientation({shaft,forearm,forward,right,previous,impulse,contact:true,maxWrist});
 const closedCost=face=>{if(!preferClosed)return 0;const n=Z.clone().applyQuaternion(face.q);if(n.dot(impulse)<0)n.negate();return Math.max(0,n.y+.04);};
 if(base.planeError==null||base.planeError<.28&&base.wristBend<=(maxWrist+.5)*Math.PI/180&&closedCost(base)<.005)return {j,face:base,changed:false};
 const cap=maxWrist*Math.PI/180,score=(face,wd,ed)=> (face.planeError??Math.PI/2)*1.7+Math.max(0,face.wristBend-cap)*3+wd*1.35+ed*.65+(previous?previous.angleTo(face.q)*.07:0)+closedCost(face)*3.6+(preferClosed?1-face.impulseProjection:0);
 let best={j,face:base,changed:false},bestScore=score(base,0,0),axis1=project(right,shaft);if(axis1.lengthSq()<.001)axis1=project(forward,shaft);if(axis1.lengthSq()<.001)axis1=project(V(0,1,0),shaft);axis1.normalize();const axis2=shaft.clone().cross(axis1).normalize();
 for(const angle of [0,4,8,12,16,18]){const theta=angle*Math.PI/180,azimuths=angle===0?1:12;for(let k=0;k<azimuths;k++){
  const az=k*Math.PI*2/azimuths,d=shaft.clone().multiplyScalar(Math.cos(theta)).addScaledVector(axis1,Math.sin(theta)*Math.cos(az)).addScaledVector(axis2,Math.sin(theta)*Math.sin(az)).normalize(),wrist=t.clone().addScaledVector(d,-racket),wd=wrist.distanceTo(w);if(wd>maxWristTravel)continue;
  const axis=wrist.clone().sub(a),distance=axis.length();if(distance<Math.abs(upper-lower)+.002||distance>upper+lower-.001)continue;axis.multiplyScalar(1/distance);
  const p=(distance*distance+upper*upper-lower*lower)/(2*distance),h=Math.sqrt(Math.max(0,upper*upper-p*p)),center=a.clone().addScaledVector(axis,p),hint=project(e.clone().sub(center),axis);if(hint.lengthSq()<1e-8)hint.copy(project(right,axis));if(hint.lengthSq()<1e-8)hint.copy(project(forward,axis));if(hint.lengthSq()<1e-8)continue;hint.normalize();
  for(const swivel of [0,-25,25,-50,50,-75,75]){const elbow=center.clone().addScaledVector(hint.clone().applyAxisAngle(axis,swivel*Math.PI/180),h),ed=elbow.distanceTo(e);if(ed>maxElbowTravel)continue;const fore=wrist.clone().sub(elbow).normalize(),face=racketFaceOrientation({shaft:d,forearm:fore,forward,right,previous,impulse,contact:true,maxWrist});if(face.planeError==null||face.wristBend>cap+.018)continue;const value=score(face,wd,ed);if(value+1e-7<bestScore){bestScore=value;best={j:[a,elbow,wrist,t],face,changed:true,wristTravel:wd,elbowTravel:ed,priorFaceError:base.planeError};}}
 }}
 return best;
}

// Visual-only elbow-pole continuity between fixed-pose samples. A compact
// wrist target can cross the authored hint's IK plane; both exact branches
// are valid but the opposite elbow is not a plausible one-frame movement.
// Preserve the current shoulder, solved racket-centre and segment lengths.
export function continuousGripChain(j,lens,prior,{forward,right,previous=null,dt=1/60,guideWeight=1}={}){
 if(!prior||!forward||!right)return j;
 const [a,e,w,t]=j,[upper,lower,racket]=lens,shift=a.clone().sub(prior[0]),pe=prior[1].clone().add(shift),pw=prior[2].clone().add(shift),step=clamp(dt/(1/60),.60,2.4);
 const oldS=prior[3].clone().sub(prior[2]).normalize(),newS=t.clone().sub(w).normalize(),rawEd=e.distanceTo(pe),rawWd=w.distanceTo(pw),rawS=oldS.angleTo(newS);
 if(rawEd<.090*step&&rawWd<.075*step&&rawS<.52*step)return j;
 const shaft0=t.clone().sub(pw).normalize(),axis1=project(right,shaft0);if(axis1.lengthSq()<.001)axis1.copy(project(forward,shaft0));if(axis1.lengthSq()<.001)axis1.copy(project(V(0,1,0),shaft0));if(axis1.lengthSq()<.001)return j;axis1.normalize();const axis2=shaft0.clone().cross(axis1).normalize();
 const cap=72*Math.PI/180,faceFor=(elbow,wrist,shaft)=>racketFaceOrientation({shaft,forearm:wrist.clone().sub(elbow).normalize(),forward,right,previous,contact:false,dt});
 const cost=(elbow,wrist,shaft,face)=>{const ed=elbow.distanceTo(pe),wd=wrist.distanceTo(pw),sa=oldS.angleTo(shaft);return ed*2.4+wd*3.2+sa*.12+Math.max(0,ed-.11*step)*8+Math.max(0,wd-.09*step)*8+Math.max(0,sa-.52*step)*.7+(elbow.distanceTo(e)*.48+wrist.distanceTo(w)*.64)*guideWeight+Math.max(0,face.wristBend-cap)*5+(previous?previous.angleTo(face.q)*.12:0);};
 const originalFace=faceFor(e,w,newS);let best=j,bestCost=cost(e,w,newS,originalFace);
 const shaftCandidates=[newS,shaft0];for(const angle of [5,10,18,25])for(let k=0;k<12;k++){const theta=angle*Math.PI/180,az=k*Math.PI/6;shaftCandidates.push(shaft0.clone().multiplyScalar(Math.cos(theta)).addScaledVector(axis1,Math.sin(theta)*Math.cos(az)).addScaledVector(axis2,Math.sin(theta)*Math.sin(az)).normalize());}
 for(const shaft of shaftCandidates){const wrist=t.clone().addScaledVector(shaft,-racket),axis=wrist.clone().sub(a),distance=axis.length();if(distance<Math.abs(upper-lower)+.001||distance>upper+lower-.001)continue;axis.multiplyScalar(1/distance);const p=(distance*distance+upper*upper-lower*lower)/(2*distance),h=Math.sqrt(Math.max(0,upper*upper-p*p)),center=a.clone().addScaledVector(axis,p),pole=project(pe.clone().sub(center),axis);if(pole.lengthSq()<1e-8)pole.copy(project(e.clone().sub(center),axis));if(pole.lengthSq()<1e-8)continue;pole.normalize();const authored=project(e.clone().sub(center),axis),toward=authored.lengthSq()>1e-8?signed(pole,authored.normalize(),axis):0;
  for(const da of [0,-.24,.24,-.48,.48,clamp(toward,-.65*step,.65*step)]){const elbow=center.clone().addScaledVector(pole.clone().applyAxisAngle(axis,da*step),h),face=faceFor(elbow,wrist,shaft);if(face.wristBend>Math.max(cap+.018,originalFace.wristBend+.008))continue;const c=cost(elbow,wrist,shaft,face);if(c+1e-7<bestCost){best=[a,elbow,wrist,t];bestCost=c;}}
 }
 return best;
}
