/* Independently authored, render-only reach action trajectories. Coordinates
 * are right/up/forward in the actual action direction, metres relative to
 * game root. No movement speed, hit window, score or collision is changed. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const vMix=(a,b,t)=>a.map((x,i)=>mix(x,b[i],t));
const key=(t,w,hipY,hipForward,pitch,left,right,off,hand,tip,footPitch=[0,0])=>({t,w,hipY,hipForward,pitch,feet:[left,right],off,hand,tip,footPitch});
const neutral=key(0,0,.72,0,0,[-.21,.077,-.055],[.21,.077,.055],[-.40,1.10,.22],[.30,1.12,.39],[.43,1.69,.58]);
const finish={...neutral,t:1};
const tracks={
 // The calibrated .130m ankle datum shortens vertical trail reach.
 // A low front lunge plants closer under the knee (rather than reaching
 // a near-straight leg), while the rear toe trails and stays low. The
 // planted lead anchor is immutable after touchdown; pelvis and racket
 // contact guides remain unchanged.
 lunge:[neutral,
  // Load the support knee before the push. The contact plateau below
  // remains unchanged; this visible preparation is not an extra impulse.
  key(.08,.34,.66,-.015,.17,[-.21,.077,-.14],[.21,.13,.16],[-.43,1.04,.10],[.30,1.05,.44],[.40,1.36,.80],[.05,0]),
  key(.16,.70,.58,.045,.30,[-.19,.085,-.29],[.21,.20,.32],[-.45,.92,-.10],[.29,.94,.51],[.37,.87,1.08],[.14,0]),
  key(.34,1,.52,.045,.49,[-.19,.101,-.585],[.21,.077,.49],[-.43,.84,-.12],[.28,.72,.65],[.34,.54,1.20],[.28,0]),
  key(.56,1,.52,.065,.49,[-.18,.101,-.595],[.21,.077,.49],[-.44,.83,-.13],[.28,.74,.67],[.34,.56,1.22],[.28,0]),
  // After impact, the planted leading foot releases only after the
  // immutable anchor interval. Rear shoe swings under the rising pelvis
  // before the front shoe recovers: a push-step, not both feet snapping.
  key(.68,.83,.57,.075,.42,[-.18,.145,-.43],[.21,.077,.46],[-.45,.88,-.10],[.29,.81,.61],[.36,.81,1.08],[.31,0]),
  key(.81,.59,.65,.043,.22,[-.20,.115,-.22],[.20,.10,.33],[-.41,1.00,.03],[.30,1.02,.43],[.42,1.40,.87],[.12,.05]),
  key(.92,.22,.70,.015,.07,[-.21,.077,-.065],[.21,.11,.15],[-.40,1.08,.18],[.30,1.10,.38],[.43,1.58,.66],[0,.07]),finish],
 dive:[neutral,
  key(.14,.75,.60,.035,.40,[-.18,.10,-.26],[.19,.21,.22],[-.34,.69,.26],[.27,.89,.54],[.34,.88,1.11],[.12,.10]),
  key(.32,1,.37,.09,1.18,[-.17,.16,-.62],[.17,.20,-.70],[-.19,.25,.61],[.19,.44,.82],[.23,.24,1.36],[.30,.32]),
  key(.49,1,.30,.115,1.39,[-.16,.155,-.67],[.16,.18,-.74],[-.18,.19,.65],[.20,.35,.91],[.22,.21,1.47],[.30,.34]),
  key(.64,1,.33,.10,1.23,[-.18,.15,-.58],[.16,.15,-.64],[-.22,.23,.57],[.22,.43,.81],[.27,.34,1.37],[.24,.24]),
  // Prone recovery first tucks a knee under the body while the
  // opposite leg trails; the support arm counterbalances the rise.
  key(.72,.91,.40,.073,.90,[-.18,.13,-.42],[.18,.21,-.23],[-.27,.37,.53],[.23,.56,.74],[.31,.66,1.22],[.22,.24]),
  key(.84,.60,.57,.033,.39,[-.20,.11,-.18],[.20,.14,.04],[-.36,.73,.27],[.27,.88,.48],[.39,1.27,.94],[.10,.09]),
  key(.94,.20,.69,.012,.10,[-.21,.077,-.06],[.21,.09,.10],[-.40,1.04,.20],[.30,1.06,.39],[.43,1.56,.68],[0,.04]),finish]
};
export function sampleReachAction(motion={}){
 const name=(motion.dive||0)>1e-5?'dive':(motion.lunge||0)>1e-5?'lunge':null;
 if(!name)return null;
 const duration=name==='dive'?.72:.52,t=clamp(1-motion[name]/duration,0,1),keys=tracks[name];let i=0;while(i+1<keys.length-1&&t>keys[i+1].t)i++;
 const a=keys[i],b=keys[i+1],k=smooth(clamp((t-a.t)/(b.t-a.t),0,1));
 const o={name,t};for(const field of ['w','hipY','hipForward','pitch'])o[field]=mix(a[field],b[field],k);
 for(const field of ['off','hand','tip','footPitch'])o[field]=vMix(a[field],b[field],k);o.feet=a.feet.map((v,j)=>vMix(v,b.feet[j],k));
 o.plantLead=name==='lunge'&&t>=.34&&t<=.62;
 return o;
}
// A low lunge with a calibrated ankle can become over-compressed when
// the moving pelvis passes its fixed leading shoe. Preserve the plant
// and use only the small vertical reserve required by the actual links.
export function lungeLeadReserve(hip,ankle,upper,lower,minAngle=83,maxLift=.075){
 if(!hip||!ankle||![upper,lower,minAngle,maxLift].every(Number.isFinite)||upper<=0||lower<=0)return 0;
 const minimum2=upper*upper+lower*lower-2*upper*lower*Math.cos(minAngle*Math.PI/180),planar2=(hip.x-ankle.x)**2+(hip.z-ankle.z)**2,vertical=hip.y-ankle.y;
 return clamp(Math.sqrt(Math.max(0,minimum2-planar2))-vertical,0,maxLift);
}
// Prefer the real incoming zone over a camera-relative or net-facing guess.
// Freeze this vector for one visual action so a passed shuttle cannot turn a
// prone athlete backwards during its recovery. Fallback when already at zone.
export function reachActionDirection({x,z,yaw,vx=0,vz=0,target=null}){
 let dx=(target?.x??x)-x,dz=(target?.z??z)-z;if(Math.hypot(dx,dz)<.16){dx=vx;dz=vz;}
 let l=Math.hypot(dx,dz);if(l<.08){dx=-Math.sin(yaw);dz=-Math.cos(yaw);l=1;}
 return {x:dx/l,z:dz/l};
}
export const shortestActionYaw=(from,dir)=>{const wanted=Math.atan2(-dir.x,-dir.z);return Math.atan2(Math.sin(wanted-from),Math.cos(wanted-from));};
