/* Shared renderer-only arm/racket FABRIK solver.
 * The rule engine decides whether contact happened. This helper never changes
 * reach, hit eligibility, actor position, shot trajectory, or fixed clock.
 * Input and returned vectors use THREE.Vector3's ordinary vector operations. */
export function solveVisualContactChain(root,elbow,wrist,tipHint,target,lens,{strategy='adaptive',capture=false}={}){
 const dir=tipHint.clone().sub(wrist).normalize();
 const j=[root.clone(),elbow.clone(),wrist.clone(),wrist.clone().addScaledVector(dir,lens[2])];
 const reach=lens.reduce((x,y)=>x+y,0),goal=target.clone(),targetDistance=goal.distanceTo(root),reachable=targetDistance<=reach-.004;
 if(!reachable)goal.copy(root).add(target.clone().sub(root).normalize().multiplyScalar(reach-.004));
 const seed=capture?j.map(p=>p.toArray()):null,seedRacketDir=capture?dir.toArray():null;
 // Retain the original stopping tolerance and clamped-target work limit.
 // Extra convergence is rare and bounded; the normal 24-pass trajectory is
 // identical, and a target still >4mm away at pass24 is the only extension.
 const adaptive=strategy==='adaptive',maxPasses=adaptive?(reachable?128:24):strategy;
 let iterations=0;
 for(let n=0;n<maxPasses;n++){
  iterations=n+1;j[3]=goal.clone();
  for(let i=2;i>=0;i--)j[i]=j[i+1].clone().add(j[i].clone().sub(j[i+1]).normalize().multiplyScalar(lens[i]));
  j[0]=root.clone();
  for(let i=0;i<3;i++)j[i+1]=j[i].clone().add(j[i+1].clone().sub(j[i]).normalize().multiplyScalar(lens[i]));
  const residual=j[3].distanceTo(goal);
  if(residual<.002||(adaptive&&n===23&&residual<=.004))break;
 }
 return {j,goal,reach,reachable,targetDistance,iterations,seed,seedRacketDir};
}

// Native grip palm extends largely along the shaft. Preserve the solved tip
// and all three exact segment lengths, but correct an excessively reversed
// forearm/shaft by choosing another elbow and wrist on the same IK circles.
// This is only visual redundancy resolution, never a hit-eligibility rule.
export function anatomicalGripChain(j,lens){
 const [a,e,w,t]=j,[upper,lower,racket]=lens,fore=w.clone().sub(e).normalize(),shaft=t.clone().sub(w).normalize();
 const angle=fore.angleTo(shaft),toRad=Math.PI/180,begin=95*toRad,end=108*toRad;
 if(angle<=begin)return j;
 const D=t.distanceTo(a);if(D<1e-6)return j;
 const q=Math.min(1,(angle-begin)/(end-begin)),desired=angle+(85*toRad-angle)*q*q*(3-2*q);
 const wanted=Math.sqrt(lower*lower+racket*racket+2*lower*racket*Math.cos(desired));
 const min=Math.max(Math.abs(lower-racket),Math.abs(D-upper))+.0001,max=Math.min(lower+racket,D+upper)-.0001;
 if(max<=min)return j;const combined=Math.max(min,Math.min(max,wanted));
 function joint(start,finish,l1,l2,old){const axis=finish.clone().sub(start),distance=axis.length();if(distance<1e-7)return null;axis.multiplyScalar(1/distance);const fromOld=old.clone().sub(start),plane=fromOld.clone().addScaledVector(axis,-fromOld.dot(axis));if(plane.lengthSq()<1e-8){plane.set(0,1,0).addScaledVector(axis,-axis.y);if(plane.lengthSq()<1e-8)plane.set(1,0,0).addScaledVector(axis,-axis.x);}plane.normalize();const p=(distance*distance+l1*l1-l2*l2)/(2*distance),h=Math.sqrt(Math.max(0,l1*l1-p*p));return start.clone().addScaledVector(axis,p).addScaledVector(plane,h);}
 const elbow=joint(a,t,upper,combined,e);if(!elbow)return j;const wrist=joint(elbow,t,lower,racket,w);if(!wrist)return j;
 // The geometric margin can slightly reduce available bend at a tangent
 // endpoint. Retain the original exact pose if no improvement is possible.
 if(wrist.clone().sub(elbow).angleTo(t.clone().sub(wrist))>=angle-1e-8)return j;
 return [a,elbow,wrist,t];
}
