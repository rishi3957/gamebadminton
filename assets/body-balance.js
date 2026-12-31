/* Original render-only grounded body balance. The source athlete's local
 * forward is +Z; its visual group is rotated PI into the court actor's -Z.
 * Positive X pitch bends the upright rig toward its physical forward.
 * This does not move the authoritative actor, change reach, or set feet. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=x=>Number.isFinite(x)?x:0;
const approach=(a,b,dt,rate)=>a+(b-a)*(1-Math.exp(-Math.max(0,dt)*rate));
export function sampleBodyBalance(previous,{dt=0,vx=0,vz=0,yaw=0,lean=.23,tilt=0,serving=false,preparing=0,swinging=false,impact=false,supportForward=0,supportSide=0,ankleLift=0}={}){
 dt=clamp(finite(dt),0,.10);vx=finite(vx);vz=finite(vz);yaw=finite(yaw);lean=clamp(finite(lean),-.14,.48);tilt=clamp(finite(tilt),-.24,.24);
 const speed=Math.hypot(vx,vz),right=[Math.cos(yaw),-Math.sin(yaw)],forward=[-Math.sin(yaw),-Math.cos(yaw)],project=(x,z,dir)=>x*dir[0]+z*dir[1];
 const readyPhase=((previous?.readyPhase??0)+dt*.82)%1,readyPulse=serving||swinging||impact?0:(1-clamp(speed/.36,0,1))*(1-clamp(preparing,0,1));
 // Quiet pre-load from one support foot to the other, only millimetres;
 // the visual world-space soles remain stationary.
 const readyShift=Math.sin(readyPhase*Math.PI*2)*.009*readyPulse,readyDip=(1-Math.cos(readyPhase*Math.PI*4))*.0022*readyPulse;

 let ax=previous?.ax??0,az=previous?.az??0;
 if(dt>.001&&previous){let x=(vx-previous.vx)/dt,z=(vz-previous.vz)/dt,n=Math.hypot(x,z);if(n>24){x*=24/n;z*=24/n;}ax=approach(ax,x,dt,15);az=approach(az,z,dt,15);}
 const vf=project(vx,vz,forward),vs=project(vx,vz,right),af=project(ax,az,forward),as=project(ax,az,right);
 // Hip hinge leads the posture. Smaller distributed trunk offsets keep
 // the chest open rather than bending it into an exaggerated hunch.
 const velocityPitch=clamp(vf*.012,-.045,.080),accelPitch=clamp(af*.0045,-.055,.065);
 const hipPitch=clamp(lean*.55+velocityPitch+accelPitch,-.14,.32),spinePitch=lean*.24,chestPitch=lean*.12;
 // Dynamic support-side load follows the actual planted shoe even while
 // travelling; shoulders counterbalance rather than rigidly following pelvis.
 const supportRoll=clamp(supportSide,-.18,.18)*(.07+.10*clamp(speed/4,0,1));
 const sideTilt=clamp(vs*.016+as*.004+supportRoll+readyShift*1.35,-.14,.14),counterRoll=-sideTilt*.34;
 const stationary=1-clamp(speed/1.4,0,1),pelvisForward=clamp(.022+vf*.0055+af*.0016+clamp(supportForward,-.18,.18)*.16*stationary,-.027,.068),pelvisSide=clamp(vs*.0075+as*.0014+clamp(supportSide,-.18,.18)*.17*(.36+.64*stationary)+readyShift,-.05,.05);
 // A ready athlete is flexed at the knees, not seated. Reserve extra
 // standing height only for slow uncommitted movement and taper into the
 // stroke window; existing anatomical planted-shoe solver remains final.
 // A calibrated raised ankle must not consume the intended neutral
 // stance height. Keep this small reserve only during uncommitted
 // receive/movement and taper it with the same real stroke preparation.
 const loadFlex=clamp(Math.hypot(af,as)*.00055+speed*.0019,0,.018);
 const heightTarget=serving||swinging?0:Math.max(0,.014+.043*(1-clamp(speed/4.0,0,1))+clamp(finite(ankleLift),0,.053)-loadFlex-readyDip)*(1-clamp(preparing,0,1));
 const height=impact?0:previous?approach(previous.height??0,heightTarget,dt,14):heightTarget;
 return {state:{vx,vz,ax,az,height,readyPhase},hipPitch,spinePitch,chestPitch,hipRoll:sideTilt+tilt*.22,spineRoll:tilt*.28+counterRoll*.40,chestRoll:tilt*.50+counterRoll*.60,pelvisForward,pelvisSide,heightLift:height,localForward:vf,localSide:vs,accelForward:af,accelSide:as};
}
// Balanced arm carriage when uncommitted. Driven by the actual swing
// foot phase rather than a free-running sine, so recovery and stops blend
// naturally and an upcoming stroke remains authoritative.
export function sampleLocomotionArms(feet,{speed=0,localForward=0,localSide=0}={}){
 const out={off:[0,0,0],hand:[0,0,0],tip:[0,0,0]};
 if(speed<.25||!feet?.length)return out;
 const reverse=localForward<-.25?-1:1,lateral=clamp(localSide/5.6,-1,1),rear=clamp((-localForward-.2)/3,0,1);
 // Both real swing phases contribute, rather than switching to whichever
 // leg appears first in the array during a short crossover. Each term
 // vanishes at its own toe-off/landing, so handover remains continuous.
 for(let i=0;i<feet.length;i++){
  const f=feet[i];if(!f?.swing||!(f.swingDuration>0))continue;
  const u=clamp((f.swingAge||0)/Math.max(.01,f.swingDuration),0,1),wave=Math.sin(Math.PI*u),side=i===1?1:-1,amp=clamp(speed/4.1,.15,1)*wave;
  const runway=clamp((f.swingDuration-.045)/.10,0,1),extra=runway*runway*(3-2*runway),rearSweep=side*rear*.066*amp*extra;
  const contribution={off:[-(.055+.021*extra)*lateral*amp+rearSweep,(.042+.020*extra)*amp,-side*reverse*(.125+(.045+.065*rear)*extra)*amp+localForward*.005*amp],
   hand:[-.026*lateral*amp,-.018*amp,side*reverse*.057*amp],tip:[-.037*lateral*amp,-.018*amp,side*reverse*.075*amp]};
  for(const k of Object.keys(out))for(let j=0;j<3;j++)out[k][j]+=contribution[k][j];
 }
 const bounds={off:[.11,.085,.24],hand:[.05,.038,.075],tip:[.068,.038,.10]};
 for(const k of Object.keys(out))for(let j=0;j<3;j++)out[k][j]=clamp(out[k][j],-bounds[k][j],bounds[k][j]);
 return out;
}
// Angles in the corrected athlete's +Z forward chest frame. A bounded neck
// and head share the gaze, without aiming the spine or altering contact.
export function chestGazeAngles(x,y,z,previous=null,dt=1/60){
 if(![x,y,z].every(Number.isFinite)||Math.hypot(x,y,z)<.02)return previous??{yaw:0,pitch:0};
 const horizontal=Math.hypot(x,z);
 // A nearly vertical shuttle has little meaningful horizontal direction;
 // avoid an arbitrary full side twist while bringing the eyes up. Allow
 // the neck/head to share a larger but bounded overhead extension.
 const yaw=clamp(Math.atan2(x,z),-.90,.90)*(y>0?clamp(horizontal/(y*.45),.35,1):1),pitch=clamp(-Math.atan2(y,Math.max(.04,horizontal)),-.88,.29),alpha=1-Math.exp(-clamp(finite(dt),.003,.1)*15);
 return previous?{yaw:previous.yaw+(yaw-previous.yaw)*alpha,pitch:previous.pitch+(pitch-previous.pitch)*alpha}:{yaw,pitch};
}


// Relaxed athletic neutral carriage, separate from every shot guide.
// Off hand near waist, racket ready diagonally forward rather than upright.
// Fade out before an actual wind-up so serving/pinch/contact are untouched.
export function sampleNeutralCarriage({active=true,preparing=0,speed=0}={}){
 const t=active?1-clamp(preparing/.42,0,1):0,g=t*t*(3-2*t),run=clamp(speed/5.6,0,1);
 return {off:[(.128-.018*run)*g,-.105*g,-.085*g],hand:[.020*g,-.065*g,-.027*g],tip:[.052*g,-.145*g,-.160*g]};
}

// The settled ready pose is calibrated against the actual two-link legs
// and the immutable planted ankle positions, not a fixed arbitrary hip Y.
// It yields a athletic 36-degree knee flexion without moving either shoe.
export function readyStanceGain({speed=0,preparing=0,active=true,fatigue=0}={}){
 if(!active)return 0;
 const smooth=t=>t*t*(3-2*t);
 return (1-smooth(clamp(speed/.72,0,1)))*(1-smooth(clamp(preparing/.42,0,1)))*(1-smooth(clamp(fatigue/.42,0,1)));
}
export function readyPelvisCorrection(legs,{flexDegrees=36,maxRaise=.14,maxLower=.13}={}){
 const target=clamp(flexDegrees,16,46)*Math.PI/180,offsets=[];
 for(const {hip,ankle,upper,lower} of legs||[]){
  if(!hip||!ankle||!(upper>0&&lower>0))continue;
  const planar=Math.hypot(hip.x-ankle.x,hip.z-ankle.z),reach=Math.sqrt(upper*upper+lower*lower+2*upper*lower*Math.cos(target));
  if(planar>=reach-.008)continue;
  offsets.push(ankle.y+Math.sqrt(Math.max(0,reach*reach-planar*planar))-hip.y);
 }
 if(!offsets.length)return 0;
 return clamp(offsets.reduce((a,b)=>a+b,0)/offsets.length,-maxLower,maxRaise);
}
export function readyArmGuides({gain=0,hand,tip,off}){
 const g=clamp(gain,0,1),blend=(a,b)=>a.map((n,i)=>n+(b[i]-n)*g);
 // Receive with the elbow bent below the shoulder and the hand forward
 // at lower-chest level. The racket head sits ahead, diagonally up and
 // in toward centre court, without obscuring the athlete's eyes.
 return {hand:blend(hand,[.34,1.20,-.40]),tip:blend(tip,[.24,1.51,-.77]),off:blend(off,[-.31,1.12,-.31])};
}
