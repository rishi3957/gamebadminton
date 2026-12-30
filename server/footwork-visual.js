/* Renderer-independent visual gait/leg solver. No scoring or movement authority.
 * A stance foot stays in its world-space position until toe-off; the other
 * foot follows a smooth arc. Extreme displacement resets visual foot lock. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Direction-specific badminton stance and chasse targets are original visual
// motion only. The body remains facing the net when sidestepping/backpedalling.
export function athleticStance({x,z,yaw,side,ground=.075,serving=false,split=0,lunge=0,vx=0,vz=0}){
 const ready=1-clamp(Math.hypot(vx,vz)/1.2,0,1),spread=serving?.165:.22+.018*ready+Math.min(.064,Math.max(0,split)*.20);
 const stagger=serving?side*.145:side*(.055+.010*ready),rx=Math.cos(yaw),rz=-Math.sin(yaw),fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 return {x:x+rx*side*spread+fx*stagger,z:z+rz*side*spread+fz*stagger,y:ground};
}
// The shipped athlete's exact armature link lengths are supplied by the
// renderer. Keep at most 9cm visual crouch reserve to preserve planted shoes
// without changing the lead/trail schedule or root movement.
export const MAX_PLANT_COMPRESSION=.09;
// Exact visible-leg compression uses actual upper-leg joints and fixed bone
// lengths. Lowering the pelvis into knee flexion preserves both sole targets
// instead of silently accepting an IK-clamped raised/sliding planted shoe.
export function visualPlantCompression(plants,{max=MAX_PLANT_COMPRESSION,margin=.008}={}){
 let needed=0;
 for(const {hip,ankle,length} of plants){if(!hip||!ankle||!Number.isFinite(length)||length<=margin)continue;
  const horizontal=Math.hypot(ankle.x-hip.x,ankle.z-hip.z),vertical=Math.max(0,hip.y-ankle.y);
  const maxVertical=Math.sqrt(Math.max(0,(length-margin)**2-horizontal*horizontal));
  needed=Math.max(needed,vertical-maxVertical);
 }
 return clamp(needed,0,max);
}
// The planted-leg correction at a true contact may not exhaust the
// existing arm/racket chain. Solve the remaining vertical slack exactly,
// preserving a margin above the production chain's 4mm reach clamp.
export function reachablePlantCompression(required,shoulder,target,reach,reserve=.012){
 if(!Number.isFinite(required)||required<=0||!shoulder||!target||reach<=reserve)return 0;
 const horizontal2=(target.x-shoulder.x)**2+(target.z-shoulder.z)**2,dy=target.y-shoulder.y,budget2=(reach-reserve)**2-horizontal2;
 if(budget2<=0)return 0;
 const vertical=Math.sqrt(budget2),upper=vertical-dy,lower=-vertical-dy,applied=Math.min(required,upper);
 return applied>0&&applied>=lower?applied:0;
}
// Normal lateral chassé uses an explicit single-support handover. Process
// the currently lifted shoe first so a landing this tick may be followed
// by the other shoe's toe-off, without producing an artificial aerial tick.
// A fast directional chase is a genuine crossover with a short aerial
// handover; slow shuffles and every grounded-stroke recovery retain locks.
export function fastChaseGait(vx,vz,yaw,recovering=false){const speed=Math.hypot(vx,vz);return !recovering&&speed>=3.7&&speed<6.8&&Math.abs(vx*Math.cos(yaw)-vz*Math.sin(yaw))/speed>.72;}
function closeSupportGait(vx,vz,yaw,recovering=false){const speed=Math.hypot(vx,vz);return speed>.20&&speed<6.8&&(recovering||speed<2.55||Math.abs(vx*Math.cos(yaw)-vz*Math.sin(yaw))/speed>.72)&&!fastChaseGait(vx,vz,yaw,recovering);}
export function athleticFootOrder({vx,vz,yaw,targets,recovering=false}){const lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw),fallback=lateral>.2?[1,0]:[0,1];
 if((closeSupportGait(vx,vz,yaw,recovering)||fastChaseGait(vx,vz,yaw,recovering))&&targets?.[0]&&targets?.[1]&&!!targets[0].swing!==!!targets[1].swing)return targets[0].swing?[0,1]:[1,0];return fallback;
}
// Horizontal support allowance comes from the .7815m visible leg at the
// existing bounded .09m knee/hip compression. Reserve several centimetres
// for posture variation and discrete 60Hz travel before the next toe-off.
const SUPPORT_REACH=.47,SUPPORT_RESERVE=.025;
function supportBudget(foot,input,speed,forward){
 if(!foot||foot.swing||speed<=.2)return Infinity;
 const {x,z,yaw,side,vx,vz}=input,rx=Math.cos(yaw),rz=-Math.sin(yaw),lateral=vx*rx+vz*rz;
 const hipShift=-side*.103+clamp(lateral*.008,-.04,.04); // other, planted leg
 const dx=x+rx*hipShift-foot.position.x,dz=z+rz*hipShift-foot.position.z;
 const along=dx*forward.x+dz*forward.z,perp2=Math.max(0,dx*dx+dz*dz-along*along);
 // A high contact carries the pelvis a little taller during recovery.
 // With .7815m limb reach, .65m vertical separation and joint margin,
 // horizontal support is about .42m instead of the low-ready .47m.
 const reach=input.recovering?.42:SUPPORT_REACH;
 return Math.max(0,Math.sqrt(Math.max(0,reach*reach-perp2))-along-SUPPORT_RESERVE)/speed;
}
// Independently authored directional swing-foot biomechanics. These are
// render-only trajectory additions: the immutable plant target and physical
// root are untouched. The lead shoe opens low; the trailing shoe folds up
// behind the athlete on a chassé/rear retreat rather than sliding sideways.
const wrapAngle=x=>Math.atan2(Math.sin(x),Math.cos(x));
const yawLerp=(a,b,t)=>a+wrapAngle(b-a)*t;
// Velocity in the net-facing local basis. Small orthogonal components
// should not turn a side shuffle into a rear crossover. The profile is
// chosen once at actual toe-off; a moving foot can adjust only its target.
export function classifyCourtTravel({vx=0,vz=0,yaw=0}={}){
 const speed=Math.hypot(vx,vz),lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw),along=-vx*Math.sin(yaw)-vz*Math.cos(yaw);
 if(speed<=.20)return {name:'settle',speed,lateral,along};
 const share=Math.abs(lateral)/speed,forwardShare=along/speed;
 const name=share>.76&&Math.abs(forwardShare)<.50?'shuffle':forwardShare<0?(share>.30?'rearCross':'backpedal'):share>.30?'forwardDiagonal':speed>=4.8?'forwardSprint':'forward';
 return {name,speed,lateral,along,share,forwardShare};
}
export function athleticSwingStyle({vx=0,vz=0,yaw=0,side=1,recovering=false,split=0,lunge=0,groundedStroke=false}={}){
 const travel=classifyCourtTravel({vx,vz,yaw}),{speed,lateral,along}=travel,lead=side*lateral>0;recovering=recovering&&speed<6.8;
 if(speed<=.20)return {name:'settle',yaw: yaw+Math.PI-side*.12,lift:.065,backArc:0,crossArc:0,pitch:.13,natural:!recovering&&!groundedStroke&&!split&&!lunge,landingControl:!recovering&&!groundedStroke&&!split&&!lunge};
 const share=Math.abs(lateral)/speed,back=along<-.18,fastChase=fastChaseGait(vx,vz,yaw,recovering)&&!split&&!lunge&&!groundedStroke,measured=!recovering&&!groundedStroke&&(speed<4.45||fastChase),rearTravel=back&&speed>=3.7&&speed<6.8&&!recovering&&!split&&!lunge&&!groundedStroke;
 if(travel.name==='shuffle')return {name:lead?'chasseLead':'chasseTrail',yaw:yaw+Math.PI-side*.11-Math.sign(lateral)*(fastChase?(lead?.83:.31):lead?.30:.09),
  lift:fastChase?(lead?.142:.192):lead?clamp(.055+speed*.010,.07,.12):clamp(.084+speed*.016,.11,.178),backArc:lead?-.022:clamp(.05+speed*.012,.07,measured?.125:.115),crossArc:0,pitch:fastChase?(lead?.32:.68):lead?.25:measured?.55:.49,peak:fastChase?(lead?.40:.46):measured?(lead?.42:.53):null,fastChase,natural:!recovering&&!groundedStroke&&!split&&!lunge,landingControl:speed<6.8&&!recovering&&!groundedStroke&&!split&&!lunge};
 if(travel.name==='backpedal')return {name:'backpedal',yaw:yaw+Math.PI-side*.12-Math.sign(lateral||side)*.035,
  lift:clamp(.070+speed*.006,.075,.108),backArc:.028,pitch:clamp(.19+speed*.022,.20,.32),crossArc:0,peak:.43,fastChase:false,natural:!recovering&&!groundedStroke&&!split&&!lunge,landingControl:speed<6.8&&!recovering&&!groundedStroke&&!split&&!lunge};
 if(back)return {name:'rearCross',yaw:yaw+Math.PI-side*.12-Math.sign(lateral||side)*(rearTravel&&share>.32?(lead?.85:.58):measured&&share>.32?.38:.20),
  lift:rearTravel?(share>.32?(lead?.165:.195):.108):clamp(.085+speed*.017,.115,.194),backArc:clamp(.045+speed*.008,.045,.105),crossArc:share>.32&&!lead?-.045:0,pitch:rearTravel?(share>.32?.66:.32):measured?.58:.53,peak:rearTravel?.43:measured?.47:null,fastChase,natural:!recovering&&!groundedStroke&&!split&&!lunge,landingControl:speed<6.8&&!recovering&&!groundedStroke&&!split&&!lunge};
 if(travel.name==='forwardDiagonal'&&!recovering&&!groundedStroke&&!split&&!lunge)return {name:'forwardDiagonal',yaw:yaw+Math.PI-side*.11-Math.sign(lateral)*(lead?.34:.20),
  lift:clamp(.076+speed*.016,.095,.170),backArc:lead?.025:.075,crossArc:lead?.014:-.018,pitch:lead?.30:.44,peak:lead?.41:.48,fastChase,natural:true,landingControl:speed<6.8};
 if(travel.name==='forwardSprint'&&!recovering&&!groundedStroke&&!split&&!lunge)return {name:'forwardSprint',yaw:yaw+Math.PI-side*.09-Math.sign(lateral)*.07,
  lift:clamp(.088+speed*.017,.14,.20),backArc:.062,crossArc:0,pitch:.43,peak:.42,fastChase:false,natural:true,landingControl:speed<6.8};
 return {name:recovering?'recovery':'forward',yaw:yaw+Math.PI-side*.11-Math.sign(lateral)*.10,
  lift:clamp(.078+speed*.014,.085,.174),backArc:recovering?.035:0,crossArc:0,pitch:recovering?.37:.30,peak:measured?.44:null,fastChase,natural:!recovering&&!groundedStroke&&!split&&!lunge,landingControl:speed<6.8&&!recovering&&!groundedStroke&&!split&&!lunge};
}
// Close chassé/crossover may pass near the support shoe. Only move the
// airborne trajectory, never the planted partner. A short depth detour
// keeps the two shoe centres clear without changing physical root travel.
function separateSwingLanding(target,other,yaw,side){
 if(!other||other.swing)return target;const dx=target.x-other.position.x,dz=target.z-other.position.z,d=Math.hypot(dx,dz),min=.168;
 if(d>=min)return target;
 const rx=Math.cos(yaw)*side,rz=-Math.sin(yaw)*side,ux=d>.025?dx/d:rx,uz=d>.025?dz/d:rz;
 return {...target,x:other.position.x+ux*min,z:other.position.z+uz*min};
}
function clearSwingArc(position,other,style,q,yaw,side){
 if(!other||other.swing&&!style.fastChase||q<=0||q>=1)return position;
 const dx=position.x-other.position.x,dz=position.z-other.position.z,d=Math.hypot(dx,dz),min=other.swing?.125:.145;
 if(d>=min)return position;
 const fx=-Math.sin(yaw),fz=-Math.cos(yaw),sign=style.name==='chasseTrail'||style.name==='rearCross'?-1:1;
 // The authored depth arc already gives a direction around the support
 // shoe; preserve that side, expanding only the short clearance radius.
 const ux=d>.012?dx/d:fx*sign,uz=d>.012?dz/d:fz*sign,gate=smooth(clamp(q/.10,0,1))*smooth(clamp((1-q)/.10,0,1)),correction=(min-d)*gate;
 return {...position,x:position.x+ux*correction,z:position.z+uz*correction};
}
export function sampleAthleticSwing(style,q,yaw,side){
 q=clamp(q,0,1);const p=style.peak,phase=p?(q<p?q*.5/p:.5+(q-p)*.5/(1-p)):q,wave=Math.sin(Math.PI*phase),arc=wave*wave,landing=clamp((q-.62)/.38,0,1);
 // Heel rises rapidly after toe-off, ankle extends while airborne; mild
 // toe-up prepares flat touchdown. Both pitch and arcs are exactly zero
 // at take-off/landing, so they cannot move or rotate a planted shoe.
 const ankleWave=style.natural?wave**1.35:wave;
 const pitch=style.pitch*ankleWave*(1-smooth(landing))-.085*Math.sin(Math.PI*landing)**(style.natural?1.5:1);
 const rx=Math.cos(yaw),rz=-Math.sin(yaw),fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 return {lift:style.lift*Math.pow(Math.max(0,wave),style.natural?1.45:p?1.14:.84),pitch,
  x:-fx*style.backArc*arc+rx*side*style.crossArc*arc,z:-fz*style.backArc*arc+rz*side*style.crossArc*arc};
}
// Athletic locomotion: a visible stance shoe is immutable in world space.
// At running speed, shorten the weight-bearing interval and begin toe-off
// before reach is exhausted. Only a lifted foot may chase a new target.
// Stopping uses a real settling step, not dragging both soles into place.
function athleticStep(previous,input){
 const {x,z,yaw,vx,vz,side,dt,phase,ground=.075,lunge=0,split=0,groundedStroke=false,otherFoot=null,recovering=false}=input,step=clamp(dt,0,.05);
 const speed=Math.hypot(vx,vz),moving=speed>.20,recoverySupport=recovering&&speed<6.8,lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw),along=-vx*Math.sin(yaw)-vz*Math.cos(yaw),shuffle=moving&&Math.abs(lateral)/speed>.72,lead=side*lateral>0;
 const forward=moving?{x:vx/speed,z:vz/speed}:{x:0,z:0},rest=athleticStance(input);
 // Running/court chassé has a shorter stance at higher velocity. The
 // predicted landing is ahead of the *future* pelvis, not the current one.
 // In a lateral chassé the lead shoe must re-establish support before
 // the trailing shoe closes. Limit airborne root travel to an anatomical
 // support span (lead ~.45m, trailing close ~.54m). At manual speeds that
 // means a fast lead step, not a long two-legged hop. True sprint/other
 // directions retain the original gait timing.
 // The first grounded recovery step can be diagonal/forward rather
 // than lateral. Use the same single-support anatomical runway during a
 // genuine stroke follow-through instead of leaving a locked trail shoe
 // behind until a long running swing completes. Ordinary running is unchanged.
 const fastChase=fastChaseGait(vx,vz,yaw,recovering)&&!split&&!lunge&&!groundedStroke,closeSupport=closeSupportGait(vx,vz,yaw,recovering)||(!fastChase&&shuffle&&(split>0||lunge>0||groundedStroke)),measuredPace=!recovering&&!groundedStroke&&speed<4.45;
 const normalDuration=fastChase?clamp(.265-speed*.012,.17,.22):measuredPace?clamp(.31-speed*.021,.185,.285):clamp(.235-speed*.017,.105,.215),supportTime=closeSupport||fastChase?supportBudget(otherFoot,input,speed,forward):Infinity;
 // Limit the lift not merely by speed but by how long the other planted
 // leg can anatomically support the moving pelvis. Fast first/turn steps
 // land sooner; the established support shoe's target is never dragged.
 const duration=moving?(fastChase?clamp(Math.min(normalDuration,.70/speed+.055,supportTime+.065),.075,.22):closeSupport?clamp(Math.min(normalDuration,(measuredPace?(lead?.55:.62):(lead?.45:.54))/speed,supportTime),.034,.215):normalDuration):.17;
 const oldAhead=moving?clamp(speed*(recoverySupport?.036:shuffle?(lead?.075:closeSupport?.058:.039):along<-.15?.045:.063),.05,recoverySupport?.23:(lead||!closeSupport)?.32:.30):0;
 // At genuine walk/chase pace the closing foot lands nearer the moving
 // centre of mass rather than perpetually taking a tiny catch-up step.
 // Larger but attainable placements buy stance time, not sliding.
 const ahead=(measuredPace||fastChase)&&moving?clamp(speed*(shuffle?(lead?.115:.105):along<-.15?.088:.095),.07,shuffle?(lead?.37:.35):.38):oldAhead;
 const predicted=remaining=>({x:rest.x+forward.x*(ahead+speed*remaining),z:rest.z+forward.z*(ahead+speed*remaining),y:ground});
 const baseYaw=Number.isFinite(previous?.footYaw)?previous.footYaw:yaw+Math.PI-side*.12,baseStyle=athleticSwingStyle(input),style=input.exhausted&&!groundedStroke&&!split&&!lunge?{...baseStyle,name:'exhaustedStep',lift:Math.max(.026,baseStyle.lift*.43),pitch:baseStyle.pitch*.42,backArc:baseStyle.backArc*.32,crossArc:baseStyle.crossArc*.30}:baseStyle;
 const fresh=()=>({phase,position:{...rest},from:{...rest},target:predicted(0),lastRoot:{x,z},swing:false,plantAge:phase*.21,swingAge:0,swingDuration:duration,footYaw:yaw+Math.PI-side*.12,footPitch:0,swingStyle:null});
 // Legitimate point reset/teleport is distinct from ordinary running.
 if(!previous||dist(previous.lastRoot,{x,z})>1.05)return fresh();
 if(step===0)return {...previous,lastRoot:{x,z}};
 const p=previous.position,age=(previous.plantAge||0)+step,offset=dist(p,rest);
 if(previous.swing){
  const d=previous.swingDuration||duration,age0=previous.swingAge||0,remaining=Math.max(0,d-age0);
  // If a reversal or a faster root consumes the support reserve earlier
  // than predicted, advance the existing swing to its reachable landing
  // rather than lifting the other shoe while both are still airborne.
  // An old settle/other-direction swing may not borrow chase flight time.
  // On abrupt reversal, land it within the current support runway first.
  const stableCarry=fastChase&&previous.swingStyle?.fastChase&&previous.swingDir&&previous.swingDir.x*forward.x+previous.swingDir.z*forward.z>.91;
  const pace=(closeSupport||fastChase)&&Number.isFinite(supportTime)?clamp(remaining/Math.max(step,supportTime+(stableCarry?.06:0)),1,3):1;
  const elapsed=Math.min(d,age0+step*pace),q=elapsed/d;
  // Adapt the destination only during swing; on reversal the already
  // lifted foot can land at the corrected position without dragging.
  const want=predicted(Math.max(0,d-elapsed)),a=1-Math.exp(-step*28);
  // Late stable flight aims at the already selected ground, not an
  // endlessly moving landing goal. Redirection still adapts while airborne.
  const natural=!!previous.swingStyle?.landingControl&&speed<6.8&&!recovering&&!groundedStroke&&!split&&!lunge;
  const contactEase=natural?1-.72*smooth(clamp((q-.64)/.36,0,1)):1;
  let target=separateSwingLanding({x:lerp(previous.target.x,want.x,a*contactEase),z:lerp(previous.target.z,want.z,a*contactEase),y:ground},otherFoot,yaw,side);
  const activeStyle=previous.swingStyle||style,fromYaw=Number.isFinite(previous.fromYaw)?previous.fromYaw:baseYaw;
  // The style is selected at toe-off; the free foot may adapt its landing
  // direction smoothly, never snapping its heel arc on a reversal.
  const targetYaw=yawLerp(Number.isFinite(previous.targetYaw)?previous.targetYaw:activeStyle.yaw,style.yaw,a);
  if(q>=1){
   // The old solver could teleport a shoe >20cm on a reversed final
   // frame. If the previous airborne ankle is already near attainable
   // support, plant there rather than skid to a newly predicted point.
   if(natural){
    const dx=target.x-p.x,dz=target.z-p.z,stepDistance=Math.hypot(dx,dz),maxLanding=step*2.65;
    if(stepDistance>maxLanding){
     const k=maxLanding/stepDistance,candidate={x:p.x+dx*k,z:p.z+dz*k,y:ground};
     const hipX=x+Math.cos(yaw)*side*.103,hipZ=z-Math.sin(yaw)*side*.103;
     if(Math.hypot(candidate.x-hipX,candidate.z-hipZ)<.41&&(!otherFoot||otherFoot.swing||dist(candidate,otherFoot.position)>=.145))target=candidate;
    }
   }
   return {phase:0,position:target,from:target,target,lastRoot:{x,z},swing:false,plantAge:0,swingAge:0,swingDuration:duration,footYaw:targetYaw,footPitch:0,swingStyle:null};}
  const k=smooth(q),swingPose=sampleAthleticSwing(activeStyle,q,previous.swingYaw??yaw,side);
  let position=clearSwingArc({x:lerp(previous.from.x,target.x,k)+swingPose.x,z:lerp(previous.from.z,target.z,k)+swingPose.z,y:ground+swingPose.lift},otherFoot,activeStyle,q,previous.swingYaw??yaw,side);
  // An urgent phase catch-up can advance several nominal samples in a
  // single tick. Cap the planar free-foot rate while preserving lift and
  // the support shoe; if close to its partner retain the clearance detour.
  if(natural){
   const dx=position.x-p.x,dz=position.z-p.z,d=Math.hypot(dx,dz),max=step*17.5;
   if(d>max){const k=max/d,next={...position,x:p.x+dx*k,z:p.z+dz*k};
    if(!otherFoot||dist(next,otherFoot.position)>=.145)position=next;}
  }
  return {phase:.48+.52*q,position,from:previous.from,target,lastRoot:{x,z},swing:true,plantAge:0,swingAge:elapsed,swingDuration:d,footYaw:yawLerp(fromYaw,targetYaw,k),footPitch:swingPose.pitch,swingStyle:activeStyle,swingYaw:previous.swingYaw??yaw,swingDir:previous.swingDir,fromYaw,targetYaw};
 }
 // A locked foot never changes X/Z or drifts while planted. Trigger
 // toe-off before the visible leg reaches full extension.
 const reach=moving?(fastChase?clamp(.40-speed*.013,.32,.38):measuredPace?clamp(.43-speed*.017,.35,.40):clamp(.33-speed*.018,.22,.32)):.115;
 const period=moving?(fastChase?clamp(.32-speed*.021,.18,.25):measuredPace?clamp(.405-speed*.035,.245,.355):clamp(.27-speed*.025,.105,.24)):Infinity;
 // A stationary strike resets the stance ages. On the first actual
 // moving recovery tick, release the lead shoe rather than waiting
 // for the root to consume the other shoe's entire reachable runway.
 const initialRecovery=recoverySupport&&moving&&previous.plantAge==null&&side===(lateral>.2?1:-1);
 const ownBudget=(recoverySupport||measuredPace||fastChase)&&moving?supportBudget(previous,{...input,side:-side},speed,forward):Infinity;
 const readyToStep=moving?(offset>reach||age>period||initialRecovery||ownBudget<(measuredPace||fastChase?.055:.045)):(offset>.115&&age>.09);
 // Lead/trail scheduling avoids synchronized hops: the second foot waits
 // until its partner lands, except when the moving root would otherwise
 // overextend the leg. A sprint can have a brief natural aerial interval.
 const partnerAir=otherFoot?.swing===true;
 // Normal chassé never starts a second aerial phase. The swinging
 // partner is scheduled against this shoe's support budget above and is
 // processed first. True sprint retains its prior emergency aerial step.
 const remainingPartner=(otherFoot?.swingDuration||0)-(otherFoot?.swingAge||0);
 const carriedDir=otherFoot?.swingDir,stableDirection=carriedDir&&carriedDir.x*forward.x+carriedDir.z*forward.z>.91;
 const chaseFlight=fastChase&&partnerAir&&otherFoot.swingStyle?.fastChase&&stableDirection&&Number.isFinite(otherFoot.swingDuration)&&otherFoot.swingDuration>0&&remainingPartner<=.065&&((ownBudget<.065)||offset>reach);
 const emergency=!closeSupport&&!fastChase&&moving&&offset>.38&&(otherFoot?.swingAge||0)>.035;
 const start=readyToStep&&(!partnerAir||chaseFlight||emergency);
 if(start){const target=separateSwingLanding(predicted(duration),otherFoot,yaw,side);return {phase:.48,position:{...p},from:{...p},target,lastRoot:{x,z},swing:true,plantAge:0,swingAge:0,swingDuration:duration,footYaw:baseYaw,footPitch:0,swingStyle:style,swingYaw:yaw,swingDir:forward,fromYaw:baseYaw,targetYaw:style.yaw};}
 return {phase:moving?Math.min(.47,age/period*.48):0,position:{x:p.x,z:p.z,y:ground},from:previous.from,target:previous.target,lastRoot:{x,z},swing:false,plantAge:age,swingAge:0,swingDuration:duration,footYaw:baseYaw,footPitch:0,swingStyle:null};
}
export function visualFootTarget(previous,{x,z,yaw,vx,vz,side,dt,phase,ground=.075,athletic=false,serving=false,split=0,lunge=0,otherFoot=null,recovering=false,groundedStroke=false,exhausted=false}){
 if(athletic)return athleticStep(previous,{x,z,yaw,vx,vz,side,dt,phase,ground,athletic,serving,split,lunge,otherFoot,recovering,groundedStroke,exhausted});
 const speed=Math.hypot(vx,vz),moving=speed>.2,lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw),along=-vx*Math.sin(yaw)-vz*Math.cos(yaw);
 const sideShare=speed>.001?Math.abs(lateral)/speed:0,shuffle=athletic&&sideShare>.72;
 const period=1/(athletic?(shuffle?1.85:1.60)+speed*.25:1.4+speed*.21);
 const spread=.15+(Math.abs(vx)>.65?Math.min(.07,Math.abs(vx)*.012):0);
 const forward=speed>.001?{x:vx/speed,z:vz/speed}:{x:0,z:0};
 const rest=athletic?athleticStance({x,z,yaw,side,ground,serving,split,lunge}):{x:x+Math.cos(yaw)*side*spread,z:z-Math.sin(yaw)*side*spread,y:ground};
 // The leading foot reaches outward on a chasse; the trail follows instead
 // of taking an equally large crossing stride. Backwards steps stay short.
 const lead=side*lateral>0,stepFactor=shuffle?(lead?.46:.21):athletic&&along<-.15?.29:.36;
 const ahead=moving?Math.min(lead&&lunge>0?.52:.46,speed*period*(athletic?stepFactor:.35)):0;
 const goal={x:rest.x+forward.x*ahead,z:rest.z+forward.z*ahead,y:ground};
 const reset=!previous||dist(previous.position,rest)>.66||dist(previous.lastRoot,{x,z})>1.05;
 if(reset)return {phase,position:{...rest},from:{...rest},target:{...goal},lastRoot:{x,z},swing:false};
 if(!moving){
  // Settle gently into a comfortably planted ready stance without toe skating.
  const k=1-Math.exp(-Math.min(.05,dt)*11),p=previous.position;
  const position={x:lerp(p.x,rest.x,k),z:lerp(p.z,rest.z,k),y:lerp(p.y,ground,k)};
  return {phase,position,from:{...position},target:{...rest},lastRoot:{x,z},swing:false};
 }
 const t=(previous.phase+clamp(dt,0,.05)/period)%1, swing=t>=.48;
 let from=previous.from,target=previous.target,position=previous.position;
 if(swing&&!previous.swing){from={...position};target={...goal};}
 if(swing){const q=(t-.48)/.52,k=smooth(q);position={x:lerp(from.x,target.x,k),z:lerp(from.z,target.z,k),y:ground+Math.sin(Math.PI*q)*(athletic?Math.min(.16,shuffle?.044+speed*.009:.065+speed*.016):Math.min(.19,.065+speed*.018))};}
 else if(previous.swing){position={...target,y:ground};}
 // If a turning sprint outruns the visual foot, gently catch up before the
 // leg reaches its anatomical extension instead of stretching the skeleton.
 if(dist(position,rest)>.53){const q=.53/dist(position,rest);position={x:lerp(rest.x,position.x,q),z:lerp(rest.z,position.z,q),y:position.y};}
 return {phase:t,position,from,target,lastRoot:{x,z},swing};
}
// Equal-length two-bone IK. Bend plane is determined by the player-facing
// knee hint, never a world-space fixed knee direction.
export function solveBentLeg(hip,ankle,hint,length=.42){
 const vx=ankle.x-hip.x,vy=ankle.y-hip.y,vz=ankle.z-hip.z;
 const raw=Math.max(.00001,Math.hypot(vx,vy,vz)),distance=clamp(raw,.09,length*2-.005),dx=vx/raw,dy=vy/raw,dz=vz/raw;
 if(raw<.0001)return null;
 const project=hint.x*dx+hint.y*dy+hint.z*dz;
 let px=hint.x-project*dx,py=hint.y-project*dy,pz=hint.z-project*dz;
 const n=Math.hypot(px,py,pz);if(n<.0001)return null;px/=n;py/=n;pz/=n;
 const h=Math.sqrt(Math.max(0,length*length-(distance/2)**2));
 return {knee:{x:hip.x+dx*distance/2+px*h,y:hip.y+dy*distance/2+py*h,z:hip.z+dz*distance/2+pz*h},ankle:{x:hip.x+dx*distance,y:hip.y+dy*distance,z:hip.z+dz*distance}};
}

// Grounded strokes preserve the previous stance instead of resetting both
// feet to a canned animation each time contact starts. A lifted lead foot
// settles down; a moving/overextended athlete resumes ordinary gait.
export function visualStrokeFootTarget(previous, input){
 const {x,z,yaw,vx,vz,side,dt,phase,ground=.075}=input;
 const rest=input.athletic?athleticStance(input):{x:x+Math.cos(yaw)*side*.15,z:z-Math.sin(yaw)*side*.15,y:ground};
 if(!previous||Math.hypot(vx,vz)>.65||dist(previous.position,rest)>.47||dist(previous.lastRoot,{x,z})>.55)return visualFootTarget(previous,{...input,groundedStroke:true});
 const p=previous.position,k=1-Math.exp(-clamp(dt,0,.05)*22);
 const position={x:p.x,z:p.z,y:lerp(p.y,ground,k)};
 return {phase:previous.phase??phase,position,from:{...position},target:{...position},lastRoot:{x,z},swing:false,footYaw:previous.footYaw??yaw+Math.PI-input.side*.12,footPitch:0,swingStyle:null};
}
// Right-foot crossover for a high backhand power stroke. Begin only
// after the ordinary chase has settled on two genuine support targets.
// The left foot stays locked; the right foot lifts, pivots and plants.
// Physical player root, contact window and movement are not touched.
export function sampleBackhandPivotFoot(previous,state,{active=false,remaining=Infinity,speed=0,x,z,yaw,dt=1/60,ground=.130}={}){
 if(!active||speed>.90||!previous?.[0]||!previous?.[1]||state&&Math.hypot(x-state.root.x,z-state.root.z)>.20)return {state:null,targets:null};
 if(!state){
  // Retarget the dominant foot only when the other is genuinely supporting.
  // An AI or player braking out of chase can complete an already lifted
  // right foot without waiting for both shoes to settle first.
  if(remaining>.42||remaining<.13||previous[0].swing)return {state:null,targets:null};
  const right=previous[1],rx=Math.cos(yaw),rz=-Math.sin(yaw),bx=Math.sin(yaw),bz=Math.cos(yaw);
  const target={x:x-rx*.105+bx*.25,z:z-rz*.105+bz*.25,y:ground};
  if(Math.hypot(target.x-previous[0].position.x,target.z-previous[0].position.z)<.19)return {state:null,targets:null};
  const yawFrom=right.footYaw??yaw+Math.PI,wanted=yaw+Math.PI-1.12;
  state={root:{x,z},from:{...right.position},target,age:0,duration:clamp(remaining-.025,.105,.16),yawFrom,yawTo:yawFrom+Math.atan2(Math.sin(wanted-yawFrom),Math.cos(wanted-yawFrom))};
 }
 const duration=state.duration??.16,age=Math.min(duration,state.age+Math.max(0,dt)),u=clamp(age/duration,0,1),k=u*u*(3-2*u),from=state.from,target=state.target;
 const pos={x:lerp(from.x,target.x,k),z:lerp(from.z,target.z,k),y:lerp(from.y,ground,k)+Math.max(.025,.075-Math.max(0,from.y-ground)*.6)*Math.sin(Math.PI*u)};
 const left={...previous[0],lastRoot:{x,z}};
 const right={...previous[1],position:pos,from:{...from},target:{...target},lastRoot:{x,z},swing:u<1,footYaw:lerp(state.yawFrom,state.yawTo,k),footPitch:.17*Math.sin(Math.PI*u),swingStyle:'backhandPivot'};
 return {state:{...state,age},targets:[left,right]};
}

// Relative attention target in the athlete's own body frame. Bounded head
// motion avoids 180-degree flips when the shuttle passes behind the player.
export function visualGazeAngles(target, previous={yaw:0,pitch:0},dt=1/60){
 const horizontal=Math.max(.08,Math.hypot(target.x,target.z));
 const wantedYaw=clamp(-Math.atan2(target.x,-Math.min(-.08,target.z)), -.62,.62);
 const wantedPitch=clamp(Math.atan2(target.y,horizontal),-.30,.52);
 const alpha=1-Math.exp(-clamp(dt,0,.05)*11);
 return {yaw:lerp(previous.yaw,wantedYaw,alpha),pitch:lerp(previous.pitch,wantedPitch,alpha)};
}

// Unequal-length visual arm IK for the free hand holding the shuttle before
// service. The canonical serve point and game physics do not depend on this.
export function visualServeArm(shoulder,shuttle,hint,upper=.29,lower=.26,hand=.075){
 const vx=shuttle.x-shoulder.x,vy=shuttle.y-shoulder.y,vz=shuttle.z-shoulder.z,raw=Math.hypot(vx,vy,vz);if(raw<.0001)return null;
 const dx=vx/raw,dy=vy/raw,dz=vz/raw,d=clamp(raw-hand,Math.abs(upper-lower)+.008,upper+lower-.006);
 const projected=hint.x*dx+hint.y*dy+hint.z*dz;let hx=hint.x-dx*projected,hy=hint.y-dy*projected,hz=hint.z-dz*projected;
 const n=Math.hypot(hx,hy,hz);if(n<.0001)return null;hx/=n;hy/=n;hz/=n;
 const a=(upper*upper-lower*lower+d*d)/(2*d),b=Math.sqrt(Math.max(0,upper*upper-a*a));
 return {elbow:{x:shoulder.x+dx*a+hx*b,y:shoulder.y+dy*a+hy*b,z:shoulder.z+dz*a+hz*b},wrist:{x:shoulder.x+dx*d,y:shoulder.y+dy*d,z:shoulder.z+dz*d},reachLimited:raw-hand>d+.001};
}

// A stationary badminton split step is an intentional two-foot takeoff,
// distinct from the normal single-support chassé. This renderer-only sample
// leaves the actor's physical root and any return/contact rules untouched.
export function sampleVisualSplit(remaining){
 const t=clamp(1-remaining/.36,0,1),takeoff=.18,landing=.70;
 const air=t>takeoff&&t<landing,u=clamp((t-takeoff)/(landing-takeoff),0,1);
 const hop=air?.064*Math.sin(Math.PI*u):0;
 const pre=t<takeoff?.055*Math.sin(Math.PI*t/takeoff):0;
 const post=t>landing?.055*Math.sin(Math.PI*(t-landing)/(1-landing)):0;
 return {t,air,spread:smooth(u),hop,body:hop-pre-post};
}
export function visualSplitTargets(previous,state,input){
 const {remaining,x,z,yaw,speed,ground,serving,swinging}=input;
 const s=sampleVisualSplit(remaining),eligible=remaining>0&&!serving&&!swinging&&speed<.20;
 if(!state&&eligible&&s.t<.20&&previous?.every(f=>f&&!f.swing)){
  const from=previous.map(f=>({...f.position})),rx=Math.cos(yaw),rz=-Math.sin(yaw);
  const target=from.map((p,i)=>{const side=i===0?-1:1,rest=athleticStance({x,z,yaw,side,ground});return {...rest,x:rest.x+rx*side*.084,z:rest.z+rz*side*.084};});
  state={from,target,fromYaw:previous.map((f,i)=>f.footYaw??yaw+Math.PI-(i===0?-1:1)*.12),targetYaw:previous.map((f,i)=>yaw+Math.PI-(i===0?-1:1)*.28)};
 }
 if(!state)return {state:null,targets:null,body:0};
 // On a directional step or shot during the hop, re-establish support at
 // the CURRENT foot locations; never reset/snap x/z to a new stance.
 if(!eligible||remaining<=0){
  const targets=previous.map(f=>{const p={...f.position,y:ground};return {...f,position:p,from:p,target:p,lastRoot:{x,z},swing:false,plantAge:0,swingAge:0,footPitch:0,swingStyle:null};});
  return {state:null,targets,body:0};
 }
 const targets=previous.map((f,i)=>{
  const a=state.from[i],b=state.target[i],p={x:lerp(a.x,b.x,s.spread),z:lerp(a.z,b.z,s.spread),y:ground+s.hop};
  return {...f,position:p,from:a,target:b,lastRoot:{x,z},swing:s.air,plantAge:0,swingAge:s.air?(s.t-.18)*.36:0,swingDuration:.52*.36,footYaw:yawLerp(state.fromYaw[i],state.targetYaw[i],s.spread),footPitch:s.air?.12*Math.sin(Math.PI*clamp((s.t-.18)/.52,0,1)):0,swingStyle:null};
 });
 return {state,targets,body:s.body};
}

// Renderer-only automatic receiver timing. A .34s tactical cue is mapped
// continuously onto the authored .52s lunge track, never starts at its low
// keyframe. If actual contact happens within the planted plateau, hold that
// pose briefly; do not rewind early/late hits or affect contact eligibility.
export function automaticVisualFootwork(previous,{clock=0,dt=0,splitUntil=0,lungeUntil=0,impactHoldUntil=0,eligible=true,manual=false,swinging=false}={}){
 const zero={split:0,lunge:0,state:null};
 if(!eligible||manual)return zero;
 const t=clamp(dt,0,.05),cue=Number.isFinite(lungeUntil)&&lungeUntil>0;
 // The automatic reaction hop is compressed into the first 100ms of the cue;
 // a long stationary manual split keeps its original .36s animation.
 let state=previous,split=!swinging?clamp((splitUntil-clock-.26)*3.6,0,.36):0;
 if(!cue)return {...zero,split};
 if(state?.until!==lungeUntil&&!(state&&swinging&&impactHoldUntil>clock)){
  if(lungeUntil<=clock)return {...zero,split};
  state={until:lungeUntil,elapsed:clamp(clock-(lungeUntil-.34),0,.34),hold:0};
 }else{
  const progress=state.elapsed/.34;
  const canHold=impactHoldUntil>clock&&swinging&&progress>=.34&&progress<=.62&&state.hold<.08;
  const held=canHold?Math.min(t,.08-state.hold):0;
  state={...state,until:lungeUntil,elapsed:Math.min(.34,state.elapsed+t-held),hold:state.hold+held};
 }
 const lunge=Math.max(0,.52*(1-state.elapsed/.34));
 return {split:lunge>0?0:split,lunge,state:lunge>0?state:null};
}
