/* Original collision-aware renderer-only special-shot IK. All authored
 * candidates retain exact bone/racket lengths; no physical hit is created. */
import * as THREE from '../three.module.min.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const isTrickShot=type=>type==='behindBack'||type==='tweener';
const segPoint=(a,b,p)=>{const d=b.clone().sub(a),t=clamp(p.clone().sub(a).dot(d)/Math.max(1e-9,d.lengthSq()),0,1);return a.clone().addScaledVector(d,t).distanceTo(p);};
// Sample sufficiently densely for links shorter than .6m; use actual body
// and leg world positions, not a screen-space or world-axis approximation.
function clearance(a,b,obstacles,radius=0,start=0,end=1){let min=Infinity;for(let i=0;i<=12;i++){const p=a.clone().lerp(b,start+(end-start)*i/12);for(const o of obstacles)min=Math.min(min,segPoint(o.a,o.b,p)-o.radius-radius);}return min;}
export function trickChainClearance(j,obstacles){
 const [s,e,w,t]=j;
 // Shoulder naturally emerges through its own joint. Beyond the shoulder
 // cap, every forearm, wrist, shaft and stringbed must clear the body.
 return Math.min(clearance(s,e,obstacles,.035,.38),clearance(e,w,obstacles,.037),clearance(w,t,obstacles,.012),clearance(w,t,obstacles,.095,.78,1));
}
function elbowCandidates(s,w,a,b,hint){
 const d=w.clone().sub(s),n=d.length();if(n<Math.abs(a-b)+.001||n>a+b-.001)return [];
 const axis=d.divideScalar(n),along=(a*a-b*b+n*n)/(2*n),height=Math.sqrt(Math.max(0,a*a-along*along)),center=s.clone().addScaledVector(axis,along);
 let u=hint.clone().sub(s).addScaledVector(axis,-hint.clone().sub(s).dot(axis));if(u.lengthSq()<1e-7)u=V(0,1,0).addScaledVector(axis,-axis.y);if(u.lengthSq()<1e-7)u=V(1,0,0).addScaledVector(axis,-axis.x);u.normalize();const v=axis.clone().cross(u);
 return Array.from({length:20},(_,i)=>{const angle=(i===0?0:(i%2?1:-1)*Math.ceil(i/2)*Math.PI/10);return center.clone().addScaledVector(u,height*Math.cos(angle)).addScaledVector(v,height*Math.sin(angle));});
}
export function solveTrickShotChain({type,shoulder,elbowHint,wristHint,tip,lens,obstacles=[],forward,right,origin=V(),corridor=true}){
 const [upper,lower,racket]=lens;if(!isTrickShot(type)||tip.distanceTo(shoulder)>upper+lower+racket+.0001)return null;
 const seed=tip.clone().sub(wristHint).normalize(),dirs=[seed],up=V(0,1,0),back=forward.clone().negate();
 // Search a deterministic sphere with denser candidates biased to the
 // natural rear / between-leg shaft corridor. No authored joint stretch.
 for(let i=0;i<110;i++){const y=1-2*(i+.5)/110,r=Math.sqrt(1-y*y),angle=i*2.399963229728653;dirs.push(right.clone().multiplyScalar(Math.cos(angle)*r).addScaledVector(up,y).addScaledVector(back,Math.sin(angle)*r));}
 // Candidate wrist corridors explicitly distinguish the two actions.
 const at=(x,y,z)=>origin.clone().addScaledVector(right,x).add(V(0,y,0)).addScaledVector(back,z);
 for(const x of (type==='tweener'?[-.15,-.05,.05,.15]:[.08,.18,.28,.38]))for(const y of (type==='tweener'?[.48,.52,.55,.58,.61,.64,.68,.74]:[.72,.84,.96,1.08]))for(const z of (type==='tweener'?[-.24,-.14,-.10,-.06,-.02,.03,.06]:[.14,.24,.34,.44]))dirs.push(tip.clone().sub(at(x,y,z)).normalize());
 let best=null;
 for(const d of dirs){const w=tip.clone().addScaledVector(d,-racket),rel=w.clone().sub(origin),wx=rel.dot(right),wz=rel.dot(back);
  if(corridor&&type==='behindBack'&&(wz<.10||wx<-.10||wx>.52))continue;
  if(corridor&&type==='tweener'&&(Math.abs(wx)>.18||rel.y>.70||rel.y<.45||wz>.10||d.dot(back)<.55))continue;
  for(const e of elbowCandidates(shoulder,w,upper,lower,elbowHint)){
  const fore=w.clone().sub(e).normalize(),bend=fore.angleTo(d);if(bend>95*Math.PI/180)continue;
  const j=[shoulder.clone(),e,w.clone(),tip.clone()];
  const cost=w.distanceToSquared(wristHint)*1.9+e.distanceToSquared(elbowHint)*.65+seed.angleTo(d)**2*.025+Math.max(0,bend-75*Math.PI/180)**2*.12;
  if(best?.safe&&cost>=best.cost)continue;const c=trickChainClearance(j,obstacles),torso=trickShaftTorsoClearance(j,obstacles);
  if(corridor&&type==='behindBack'&&torso<.08)continue;
  if(c>=0&&(!best||!best.safe||cost<best.cost))best={j,clearance:c,cost,safe:true};
  else if(!best||!best.safe&&c>best.clearance)best={j,clearance:c,cost,safe:false};
 }}
 return best;
}

// Exact actual visual frame perimeter/pocket samples after face orientation;
// the racket head is an ellipse, not a solid sphere across both thighs.
export function trickRacketClearance(racket,obstacles){
 let min=Infinity;
 const points=[V(0,.63,0),V(0,.53,0),V(0,.73,0)];
 for(let i=0;i<20;i++){const t=i*Math.PI/10;points.push(V(.154*Math.cos(t),.63+.19*Math.sin(t),0));}
 for(const p of points){racket.localToWorld(p);for(const o of obstacles)min=Math.min(min,segPoint(o.a,o.b,p)-o.radius-.009);}
 return min;
}

export function trickShaftTorsoClearance(j,obstacles){return clearance(j[2],j[3],obstacles.slice(0,2),.012);}
