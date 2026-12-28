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
 // Extend only the rear visual toe-off arc by 3.5cm at the low lunge
 // plateau; the leading planted anchor, pelvis and racket are unchanged.
 lunge:[neutral,
  key(.16,.70,.58,.045,.30,[-.19,.085,-.29],[.21,.20,.32],[-.45,.92,-.10],[.29,.94,.51],[.37,.87,1.08],[.14,0]),
  key(.34,1,.52,.045,.49,[-.19,.115,-.565],[.21,.077,.60],[-.43,.84,-.12],[.28,.72,.65],[.34,.54,1.20],[.23,0]),
  key(.56,1,.52,.065,.49,[-.18,.115,-.575],[.21,.077,.60],[-.44,.83,-.13],[.28,.74,.67],[.34,.56,1.22],[.23,0]),
  key(.77,.66,.58,.055,.28,[-.20,.077,-.30],[.20,.13,.39],[-.41,.96,.02],[.30,.95,.48],[.40,1.21,.99],[.04,.06]),finish],
 dive:[neutral,
  key(.14,.75,.60,.035,.40,[-.18,.10,-.26],[.19,.21,.22],[-.34,.69,.26],[.27,.89,.54],[.34,.88,1.11],[.12,.10]),
  key(.32,1,.37,.09,1.18,[-.17,.16,-.62],[.17,.20,-.70],[-.19,.25,.61],[.19,.44,.82],[.23,.24,1.36],[.30,.32]),
  key(.49,1,.30,.115,1.39,[-.16,.155,-.67],[.16,.18,-.74],[-.18,.19,.65],[.20,.35,.91],[.22,.21,1.47],[.30,.34]),
  key(.64,1,.33,.10,1.23,[-.18,.15,-.58],[.16,.15,-.64],[-.22,.23,.57],[.22,.43,.81],[.27,.34,1.37],[.24,.24]),
  key(.80,.72,.52,.045,.48,[-.19,.115,-.31],[.19,.16,-.15],[-.35,.58,.34],[.26,.75,.57],[.35,1.04,1.05],[.12,.08]),finish]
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
export function lungeLeadReserve(hip,ankle,upper,lower,minAngle=70,maxLift=.045){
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
