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
