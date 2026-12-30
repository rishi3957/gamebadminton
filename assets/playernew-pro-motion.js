/* Procedural motion controller for PlayerNew Pro, built independently.
 * Intent guides, not simulation: Arena's planted feet, exact contact data,
 * trick collision checks, racket face and replay remain authoritative. */
import {sampleKineticWhipStroke,strokeBasePose,blendStrokePose} from './badminton-kinetics.js?v=86';
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),s=u=>{u=clamp(u);return u*u*(3-2*u);},out=u=>1-(1-clamp(u))**3,exp=u=>u<=0?0:u>=1?1:(2**(9*(u-1))-2**-9)/(1-2**-9),lerp=(a,b,t)=>a+(b-a)*t;
const V=(x,y,z)=>[x,y,z],mix=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
const poses={
 fore:{cock:V(.39,1.67,.08),lag:V(.39,1.20,.58),elbow:V(.88,.63,.14),off:V(-.25,1.83,-.28),finish:V(-.27,1.06,-.35),finishTip:V(-.60,.65,-.68)},
 back:{cock:V(-.19,1.67,.04),lag:V(-.56,1.43,.51),elbow:V(-.64,.64,-.18),off:V(-.44,1.15,.13),finish:V(.44,1.24,-.37),finishTip:V(.85,.99,-.78)},
 foreFlat:{cock:V(.41,1.27,.13),lag:V(.88,1.22,.46),elbow:V(.80,.12,.24),off:V(-.42,1.26,-.17),finish:V(-.18,1.35,-.45),finishTip:V(-.64,1.38,-.87)},
 backFlat:{cock:V(-.25,1.33,-.03),lag:V(-.66,1.29,.42),elbow:V(-.47,.14,-.24),off:V(-.48,1.14,.15),finish:V(.21,1.36,-.42),finishTip:V(.70,1.44,-.84)},
 net:{cock:V(.29,.96,-.39),lag:V(.48,.74,-.83),elbow:V(.58,-.55,-.18),off:V(-.48,1.04,.18),finish:V(.34,1.22,-.49),finishTip:V(.42,1.65,-.9)},
 backLow:{cock:V(-.22,.92,-.40),lag:V(-.52,.68,-.83),elbow:V(-.38,-.61,-.16),off:V(-.48,1.04,.18),finish:V(-.23,1.23,-.47),finishTip:V(-.38,1.67,-.91)}
};
const choose=type=>{
 const back=/backhand/i.test(type),over=/smash|clear|drop|rearBackhand|reverseSlice/i.test(type)&&!/low|net/i.test(type),low=/net|lift|lowdrop/i.test(type),soft=/drop|net|slice/i.test(type),power=/smash/i.test(type)&&!soft;
 if(/serve|behindback|tweener/i.test(type))return null;
 return {p:poses[over?(back?'back':'fore'):low?(back?'backLow':'net'):back?'backFlat':'foreFlat'],back,over,low,soft,power,lift:/lift|clear|rearBackhand$/i.test(type)};
};
export function proStrokeGuide({type,phase,t,base,impact,duration=.46}){
 const source=sampleKineticWhipStroke({type,phase,t,base,impact,duration}),spec=choose(type);
 if(!spec)return source;
 const p=spec.p,clock=phase==='prep'?.52*clamp(t):phase==='post'?.52+.48*clamp(t):clamp(t),dt=clamp(duration,.24,.85);
 // Shoulder, elbow and wrist have individually delayed releases. The
 // actual impact still lands on exactly 0.52; no animation clock controls
 // shot eligibility or launch physics.
 if(clock<=.52){
  const lift=out(clock/.33),lead=s((clock-.31)/.20),elbow=s((clock-.35)/.17),wrist=exp((clock-.39)/.13);
  const loaded=spec.over?1:.72,blend=lift*(1-lead)*loaded;
  source.hand=mix(source.hand,p.cock,blend*.75);
  source.tip=mix(source.tip,p.lag,lift*(1-wrist)*loaded*.86);
  source.elbow=mix(source.elbow,p.elbow,lift*(1-elbow)*.75);
  source.off=mix(source.off,p.off,lift*(1-lead)*.55);
  // Additional trunk counter-rotation follows the same fore/back sign
  // convention as the existing court rig.
  const coil=blend*(spec.over?.18:.075);source.twist+=(spec.back?-1:1)*coil;
  source.lean+=spec.over?-.04*blend:.035*blend;
 }else{
  const u=clamp((clock-.52)/.48),stride=out(u/.52)*(1-s((u-.55)/.45));
  const gain=spec.soft?.24:spec.power?.64:spec.lift?.46:.50;
  let finish=p.finish,tip=p.finishTip;
  if(spec.lift){finish=V(p.finish[0],1.55,p.finish[2]);tip=V(p.finishTip[0],1.94,p.finishTip[2]);}
  if(spec.soft){finish=V(lerp(p.cock[0],p.finish[0],.45),spec.over?1.48:1.18,-.44);tip=V(lerp(p.lag[0],p.finishTip[0],.6),spec.over?1.85:1.48,-.90);}
  source.hand=mix(source.hand,finish,stride*gain);
  source.tip=mix(source.tip,tip,stride*gain);
  source.roll*=spec.soft?.82:1.06;
 }
 return source;
}
// Analytic damped spring integration, bounded by the guide's current
// target. Each link has different inertia; contact resets this layer and
// exposes the exact unfiltered impact target.
function step(x,v,target,rate,dt,max){const d=x-target,e=Math.exp(-rate*dt),b=v+rate*d;let value=target+(d+b*dt)*e,vel=(v-rate*b*dt)*e;const delta=value-target;if(Math.abs(delta)>max){value=target+Math.sign(delta)*max;vel*=.3;}return [value,vel];}
const axes={hand:[28,.075],tip:[23,.12],off:[17,.085],hip:[25,.035],elbow:[30,.12]},scalars={twist:[32,.13],lean:[24,.08],roll:[27,.18],hipLead:[34,.12],tilt:[24,.10]};
export function proMotionFlow(state,target,dt,{impact=false,clock=null,rootKey=null}={}){
 const wanted=strokeBasePose(target);dt=clamp(dt,0,.05);
 if(!state||impact||(state.rootKey&&rootKey&&Math.hypot(rootKey[0]-state.rootKey[0],rootKey[1]-state.rootKey[1])>1.1)){
  return {state:{pose:wanted,velocity:{},rootKey},pose:wanted};
 }
 const pose=strokeBasePose(wanted),vel=state.velocity,boost=clock!=null&&clock>.34&&clock<.60?1.8:1;
 for(const [k,[rate,limit]] of Object.entries(axes)){const old=state.pose[k]||pose[k],v=vel[k]||[0,0,0];pose[k]=pose[k].map((a,i)=>{const r=step(old[i],v[i],a,rate*boost,dt,limit);v[i]=r[1];return r[0];});vel[k]=v;}
 for(const [k,[rate,limit]] of Object.entries(scalars)){const r=step(state.pose[k]??pose[k],vel[k]||0,pose[k],rate*boost,dt,limit);pose[k]=r[0];vel[k]=r[1];}
 return {state:{pose,velocity:vel,rootKey},pose};
}

// Receiving carriage: a compact elbow-led guard, not a raised racket
// screen in front of the face. All offsets below are athlete-local,
// independently authored for this rig's measured shoulder/arm lengths.
// The same neutral guide is the beginning and end of the stroke curves.
export const PLAYERNEW_PRO_READY=Object.freeze({hand:Object.freeze([.38,1.04,-.32]),tip:Object.freeze([-.12,1.08,-.60]),off:Object.freeze([-.28,1.04,-.29]),elbow:Object.freeze([1,.12,-.10]),twist:0,lean:.23});
export function proReadyCarriage(shoulder){
 const hand=[shoulder[0]+.17,shoulder[1]-.23,shoulder[2]-.22];
 return {hand,tip:[hand[0]-.50,hand[1]+.035,hand[2]-.29]};
}
// A loaded, approximately 54° knee bend gives this native rig a roughly
// 9–10cm drop from straight-leg standing. Compute it from BOTH genuine
// support ankles and articulated segment lengths, so changing shoe
// positions never changes the foot-lock or stretches the bones.
export function proReadyPelvisCorrection(legs,{flexDegrees=55}={}){
 const radians=clamp(flexDegrees,42,62)*Math.PI/180,offsets=[];
 for(const {hip,ankle,upper,lower} of legs||[]){
  if(!hip||!ankle||!(upper>0&&lower>0))continue;
  const planar=Math.hypot(hip.x-ankle.x,hip.z-ankle.z),reach=Math.sqrt(upper*upper+lower*lower+2*upper*lower*Math.cos(radians));
  if(planar>=reach-.012)continue;
  offsets.push(ankle.y+Math.sqrt(reach*reach-planar*planar)-hip.y);
 }
 return offsets.length?clamp(offsets.reduce((a,b)=>a+b,0)/offsets.length,-.13,.08):0;
}
