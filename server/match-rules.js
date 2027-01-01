/* Shared browser/referee numeric match rules. No DOM, renderer, or wall-clock.
   Control state and random decisions are passed by the caller. */
import {solveTrajectory,solveBackhandSmash,launchTrajectory,samplePosition,tuneTouchDurationPure,netCrossingPosition} from './shuttle-physics.js?v=158';
import {rallyTargetDepth} from './rally-context.mjs?v=145';
export {rallyContactContext,contextualRallyStroke,rallyTacticBias,RALLY_LABELS,swipeSpeedBand,rallyTargetDepth,rallyTargetZone,rallyStrokeDurationScale,rallyStrokeEnergyScale,spinNetWobble} from './rally-context.mjs?v=145';
export {netExchangeContext,netEscapeDuration,netExchangeBias,netTacticalPool} from './ai-net-tactics.mjs?v=158';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const HIT_ZONE_RADIUS=.60;
export const GROUND_CONTACT_HEIGHT=2.42;
// Local symmetrical fatigue. Ordinary court coverage is affordable; costly
// explosive efforts, repeated reversals and long rallies accumulate fatigue.
export const localFormatMultiplier=totalGames=>totalGames===3?.75:1.8;
export const localFatigueSeverity=energy=>clamp((30-energy)/30,0,1);
export const localFatigueSpeed=(energy,exhausted=false)=>exhausted?.30:1-.45*localFatigueSeverity(energy);
export const localFatigueAcceleration=(energy,exhausted=false)=>exhausted?.30:1-.52*localFatigueSeverity(energy);
export const localFatigueRecovery=(energy,exhausted=false)=>exhausted?.48:1-.35*localFatigueSeverity(energy);
export const localFatigueReach=(energy,exhausted=false)=>exhausted?.79:1-.14*localFatigueSeverity(energy);
export const localMovementCost=(distance,effort='normal',motion=null)=>{
 const d=Math.max(0,distance),rate=effort==='sprint'?.25:effort==='reach'?.31:.15;
 if(!motion||!d)return d*rate;
 const a=Math.hypot(motion.previousVX||0,motion.previousVZ||0),b=Math.hypot(motion.vx||0,motion.vz||0);
 const dot=a>1.5&&b>1.5?clamp(((motion.previousVX||0)*(motion.vx||0)+(motion.previousVZ||0)*(motion.vz||0))/(a*b),-1,1):1;
 // A measured change of direction, not input spam or time at a wall.
 const turn=.055*(1-dot)*clamp(Math.min(a,b)/5.2,0,1);
 return d*rate+turn;
};
export const localStrokeCost=(shot,power=.58,stroke=shot)=>{
 const cost=(stroke==='jumpSmash'||stroke==='behindBack'||stroke==='tweener')?1.9:stroke==='backhandSmash'?1.65:stroke==='reverseSlice'?.58:stroke==='fakeSmashDrop'?.86:stroke==='diveNet'?1.7:stroke==='lungeNet'?1.4:shot==='smash'?1.15:['clear','drive'].includes(shot)?.45:.18;
 return cost*(.82+.34*clamp(power,0,1));
};
export const localActionCost=action=>({jump:1.05,lunge:1.10,dive:1.7,sprint:.42,split:.21}[action]||0);
// One allocation per competitor/team over the entire match. Best-of-three
// cooldown counts completed rallies across game boundaries, not game score.
export const localBoosterAllocation=totalGames=>totalGames===3?5:2;
export const localBoosterCooldown=totalGames=>totalGames===3?6:0;
export const localBoosterEnergy=energy=>clamp(energy+37.5,0,100);
export function localBoosterAvailable({totalGames,used=0,completedPoints=0,lastUsedPoint=null,energy=100}){
 return energy<100&&used<localBoosterAllocation(totalGames)&&(lastUsedPoint===null||completedPoints-lastUsedPoint>=localBoosterCooldown(totalGames));
}
export function localShouldUseBooster({totalGames,used,completedPoints,lastUsedPoint,energy,gameNumber=1,points=[0,0],target=21}){
 if(!localBoosterAvailable({totalGames,used,completedPoints,lastUsedPoint,energy}))return false;
 if(energy<30)return true;
 if(totalGames!==3||gameNumber<2||energy>62.5||[0,1].some(side=>isGameWon(points,side,target)))return false;
 // At deuce, a tied score is not a game point; either side must actually
 // be able to close the game with their next point (including score cap).
 return [0,1].some(side=>isGameWon(points.map((n,i)=>n+(i===side?1:0)),side,target));
}
export function localExhaustedShot(shot,stroke,height,depth,exhausted){
 if(!exhausted||shot!=='smash')return null;
 const drop=height>=1.72&&Math.abs(depth)<3.3;
 return {shot:drop?'drop':'clear',stroke:drop?'drop':/^backhand/i.test(stroke||'')?'backhand':'forehand',power:.42};
}
export function contactHeight(jumpRemaining=0){return GROUND_CONTACT_HEIGHT+(jumpRemaining>0?Math.sin((1-clamp(jumpRemaining/.62,0,1))*Math.PI)*.57:0);}
export function withinPhysicalReach(actor,ball,maxY,reachScale=1){const lift=Math.max(0,maxY-GROUND_CONTACT_HEIGHT),shoulderY=1.31+lift;return Math.hypot(ball.x-(actor.x+actor.side*.17),ball.y-shoulderY,ball.z-(actor.z-actor.side*.06) )<=1.18*reachScale;}
export const manualReleaseBuffer=technique=>['lungeNet','diveNet'].includes(technique)?.62:.28;
export function timingQuality(t,dist,context=null){
 const reachPenalty=Math.max(0,dist-.58)*.22;
 // Gesture input is judged against the actual predicted contact time,
 // not a fixed fraction (.68) of every shuttle flight. Preserve the old
 // two-argument contract for callers that do not have an interception plan.
 if(!context||![context.planT,context.duration].every(Number.isFinite)||context.duration<=0)
  return clamp(1-Math.max(0,Math.abs(t-.68)-.14)*1.3-reachPenalty,.2,1);
 const {planT,duration}=context,release=Math.abs(t-planT)*duration;
 const contact=Number.isFinite(context.contactT)?Math.abs(context.contactT-planT)*duration:0;
 const marker=Number.isFinite(context.markerDistance)?Math.max(0,context.markerDistance):0;
 const run=Number.isFinite(context.speed)?Math.max(0,context.speed):0;
 // True perfect contact remains full-quality. Early buffering, late
 // saves, off-centre reaching and high momentum at a stretched stance
 // progressively reduce control instead of making impossible shots legal.
 const balancePenalty=Math.max(0,run-2.4)*.025*clamp((marker-.25)/.35,0,1);
 return clamp(1-Math.max(0,release-.055)*.90-Math.max(0,contact-.075)*.45
  -Math.max(0,marker-.25)*.12-reachPenalty-balancePenalty,.2,1);
}
// Feedback is relative to the actual planned interception, not a universal
// fraction of a varying flight. A buffered early release is legal but not
// perfect. Preserve timingQuality/trajectory and contact eligibility.
export function contactTimingGrade({releaseDelta,contactDelta,markerDistance}){
 if(![releaseDelta,contactDelta,markerDistance].every(Number.isFinite)||markerDistance<0)return 'GOOD';
 if(releaseDelta<-.115)return 'EARLY';
 if(releaseDelta>.115)return 'LATE';
 if(markerDistance>.46||Math.abs(contactDelta)>.165)return 'STRETCH';
 if(Math.abs(releaseDelta)<=.055&&Math.abs(contactDelta)<=.075&&markerDistance<=.25)return 'PERFECT';
 return 'GOOD';
}

export function moveActor(p,x,z,dt,speed,mode){
 const dx=x-p.x,dz=z-p.z,dist=Math.hypot(dx,dz),k=dist?Math.min(1,dt*speed/dist):0,ox=p.x,oz=p.z;
 p.x=clamp(p.x+dx*k,mode==='doubles'?-3:-2.75,mode==='doubles'?3:2.75);p.z=p.side>0?clamp(p.z+dz*k,.85,6.55):clamp(p.z+dz*k,-6.55,-.85);p.vx=(p.x-ox)/Math.max(dt,.001);p.vz=(p.z-oz)/Math.max(dt,.001);
}
export function zoneForPosition(c,actor,mode){const width=mode==='doubles'?3:2.75;return {x:clamp(c.x,-width,width),z:actor.side*clamp(Math.abs(c.z)+.13,.85,6.55)};}
// Plan the receiver's standing location under the actual right shoulder,
// not directly under the shuttle. At low contacts the ordinary court
// marker is unchanged; higher overhead balls progressively need this
// small anatomical offset. This changes the guide, never the hit radius.
export function contactStanceZone(c,actor,mode){
 const zone=zoneForPosition(c,actor,mode),width=mode==='doubles'?3:2.75,gain=clamp((c.y-1.85)/.48,0,1);
 return {...zone,x:clamp(zone.x-actor.side*.17*gain,-width,width)};
}
// Exact minimum distance from the player's root to a feasible point in
// the intersection of the marker's reserved inner disk and the existing
// shoulder/ball reach disks. Using ring radius alone overstates left-side
// slack at high contact. Keep a planning margin (80% of the legal ring),
// but do not alter contactEligible or the authoritative reach limit.
export function contactApproachDistance(actor,c,zone,maxY,ring=HIT_ZONE_RADIUS*.8,reachScale=1){
 const dy=c.y-(1.31+Math.max(0,maxY-GROUND_CONTACT_HEIGHT)),r2=(1.18*reachScale)**2-dy**2;
 if(r2<0)return Infinity;
 const circles=[{x:zone.x,z:zone.z,r:ring},{x:c.x-actor.side*.17,z:c.z+actor.side*.06,r:Math.sqrt(r2)},{x:c.x,z:c.z,r:1.24*reachScale}],inside=p=>circles.every(q=>Math.hypot(p.x-q.x,p.z-q.z)<=q.r+1e-9);
 if(inside(actor))return 0;
 const choices=[];
 for(const q of circles){const dx=actor.x-q.x,dz=actor.z-q.z,d=Math.hypot(dx,dz);if(d>1e-9)choices.push({x:q.x+dx*q.r/d,z:q.z+dz*q.r/d});choices.push({x:q.x,z:q.z});}
 for(let i=0;i<circles.length;i++)for(let j=i+1;j<circles.length;j++){
  const a=circles[i],b=circles[j],dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
  if(d<1e-9||d>a.r+b.r+1e-9||d<Math.abs(a.r-b.r)-1e-9)continue;
  const u=(a.r*a.r-b.r*b.r+d*d)/(2*d),h=Math.sqrt(Math.max(0,a.r*a.r-u*u)),x=a.x+dx*u/d,z=a.z+dz*u/d;
  choices.push({x:x-dz*h/d,z:z+dx*h/d},{x:x+dz*h/d,z:z-dx*h/d});
 }
 return Math.min(Infinity,...choices.filter(inside).map(q=>Math.hypot(actor.x-q.x,actor.z-q.z)));
}
export function atContactMarker(actor,f){return Math.hypot(actor.x-f.plan.zone.x,actor.z-f.plan.zone.z)<=HIT_ZONE_RADIUS;}
export function contactEligible(actor,f,ball,t,{manual,maxY,reachScale=1,frontReach=false}){
 const delta=(t-f.plan.t)*f.duration,early=manual?.16:.09,late=manual?.24:.15;
 return atContactMarker(actor,f)&&delta>=-early&&delta<=late&&ball.z*actor.side>(frontReach?.12:.48)&&ball.y>.42&&ball.y<=maxY&&Math.hypot(actor.x-ball.x,actor.z-ball.z)<=1.24*reachScale&&withinPhysicalReach(actor,ball,maxY,reachScale);
}
// One shared feedback decision. Position alone never claims a valid hit.
export function markerFeedback({legal=true,incoming=true,selected=true,inside=false,eligible=false,recovering=false,remaining=0,early=.16,late=.24}){
 if(!legal)return {state:'out',color:0xff6b6b};
 if(!incoming||!selected)return {state:'other',color:0xe19b86};
 if(recovering)return {state:'recover',color:0xffb347};
 if(eligible)return {state:'hit',color:0x78ff45};
 if(remaining < -late)return {state:'late',color:0xff6b6b};
 if(!inside)return {state:'move',color:0xffd64d};
 if(remaining>early)return {state:'wait',color:0x4acfff};
 return {state:'reach',color:0xffb347};
}
export function planInterception(actor,f,{mode,cfg,manual,reaction,stanceAligned=false,backhandStance=false,frontReach=false}){
 let best=null;const reachScale=cfg.reachScale??1;
 for(let t=Math.max(manual?.55:.40,(f.t||0)/f.duration+.015);t<=.94;t+=.02){const c=samplePosition(f,t),seconds=t*f.duration;
  if(c.z*actor.side<(frontReach?.14:.82)||c.y<.48||c.y>cfg.contact||Math.abs(c.x)>3.15)continue;
  const zone=stanceAligned?contactStanceZone(c,actor,mode):zoneForPosition(c,actor,mode);if(!withinPhysicalReach({...actor,x:zone.x,z:zone.z},c,cfg.contact,reachScale))continue;// An overhead guide should not advertise a ring edge that is unreachable
  // at its intended contact time. Prefer the next genuine lower sample
  // rather than asking for a late adjustment while already inside the ring.
  if(stanceAligned&&c.y>1.85){
   const shoulderOffset=Math.hypot(zone.x-(c.x-actor.side*.17),zone.z-(c.z+actor.side*.06)),dy=c.y-(1.31+Math.max(0,cfg.contact-GROUND_CONTACT_HEIGHT));
   if(Math.hypot(dy,shoulderOffset+HIT_ZONE_RADIUS*reachScale)>1.18*reachScale)continue;
  }
  const d=Math.hypot(actor.x-zone.x,actor.z-zone.z),approach=stanceAligned||frontReach?contactApproachDistance(actor,c,zone,cfg.contact,HIT_ZONE_RADIUS*.8*reachScale,reachScale):Math.max(0,d-HIT_ZONE_RADIUS*.8);if(!Number.isFinite(approach))continue;
  const delay=(f.t||0)>0?0:reaction;
  const slack=stanceAligned||frontReach?Math.max(0,seconds-(f.t||0)-delay)*cfg.speed-approach:Math.max(0,seconds-(f.t||0)-delay)*cfg.speed+HIT_ZONE_RADIUS*.8-d;
  const cost=t*1.65+Math.max(0,-slack)*4.5-Math.min(2.9,c.y)*.105+d*.06;
  if(!best||cost<best.cost)best={t,c,zone,slack,cost};
 }
 if(best){
  // Local tactical AI can stop on the racket-side shoulder of a high-left
  // incoming ball rather than chasing directly underneath it. This is a real
  // move target inside the existing court, not an enlarged contact window.
  // Retain the original plan when the offset is outside anatomical reach,
  // fatigue limits, or the available movement time.
  if(backhandStance&&(manual?stanceAligned&&(best.c.x-actor.x)*actor.side<-.32:highBackhandContact((best.c.x-actor.x)*actor.side,best.c.y))){
   const width=mode==='doubles'?3:2.75,zone={...best.zone,x:clamp(best.c.x+actor.side*(manual?.43:.28),-width,width)};
   const d=Math.hypot(actor.x-zone.x,actor.z-zone.z),oldD=Math.hypot(actor.x-best.zone.x,actor.z-best.zone.z);
   const oldApproach=contactApproachDistance(actor,best.c,best.zone,cfg.contact,HIT_ZONE_RADIUS*.8*reachScale,reachScale),newApproach=contactApproachDistance(actor,best.c,zone,cfg.contact,HIT_ZONE_RADIUS*.8*reachScale,reachScale);
   const slack=(stanceAligned||frontReach)?best.slack+oldApproach-newApproach:best.slack+oldD-d;
   if((best.c.x-zone.x)*actor.side<-.20&&Number.isFinite(slack)&&slack>=.12&&
      withinPhysicalReach({...actor,x:zone.x,z:zone.z},best.c,cfg.contact,reachScale)){
    return {...best,zone,slack,cost:best.cost+Math.max(0,-slack)*4.5-Math.max(0,-best.slack)*4.5+(d-oldD)*.06};
   }
  }
  return best;
 }const c=samplePosition(f,.86);return {t:.86,c,zone:stanceAligned?contactStanceZone(c,actor,mode):zoneForPosition(c,actor,mode),slack:-10,cost:10+Math.hypot(actor.x-c.x,actor.z-c.z)};
}
// Distinct grounded reach actions. The planner compares the same marker
// and anatomical contact gate at the same predicted contact, not arbitrary
// distance thresholds or guaranteed hits. It never queues a racket stroke.
// Game pacing aid only: ease incoming AI flight playback without changing
// the solved trajectory, landing rule, stroke aim, or online authority.
export const incomingFlightRate=({online=false,mode='singles',difficulty=0,from=0}={})=>!online&&mode!=='practice'&&from===1?(difficulty===0?.87:difficulty===1?.89:1):1;
export const REACH_SPEED={lunge:10,dive:13.2};
export function chooseAutomaticReach(actor,plan,{remaining,normalSpeed,lungeSpeed=REACH_SPEED.lunge,diveSpeed=REACH_SPEED.dive,acceleration=Infinity,currentVX=0,currentVZ=0,maxY=GROUND_CONTACT_HEIGHT,reachScale=1,lungeAvailable=true,diveAvailable=true}={}){
 const ball=plan?.c,zone=plan?.zone;if(!ball||!zone||![actor?.x,actor?.z,actor?.side,ball.x,ball.y,ball.z,zone.x,zone.z,remaining,normalSpeed,lungeSpeed,diveSpeed,reachScale].every(Number.isFinite))return null;
 if(remaining<.065||remaining>.44||ball.y<.50||ball.y>1.48||ball.z*actor.side<.82)return null;
 const dx=zone.x-actor.x,dz=zone.z-actor.z,d=Math.hypot(dx,dz);if(d<.70)return null;
 const vx=(currentVX*dx+currentVZ*dz)/d;
 const feasible=p=>Math.hypot(p.x-zone.x,p.z-zone.z)<=HIT_ZONE_RADIUS*.83&&Math.hypot(p.x-ball.x,p.z-ball.z)<=1.24*reachScale&&withinPhysicalReach(p,ball,maxY,reachScale);
 if(feasible(actor))return null;
 const canReach=(speed,seconds)=>{
  let progress=0,velocity=Math.max(0,vx);
  // Mirror normal local acceleration and braking, or constant authoritative
  // online speed. Stop at the planned zone, never teleport or widen a ring.
  while(seconds>1e-8&&progress<d-1e-8){const dt=Math.min(1/60,seconds),left=d-progress;velocity=Math.min(speed,Math.max(speed*.52,velocity+acceleration*dt),Math.sqrt(2*32*left));if(!Number.isFinite(acceleration))velocity=speed;progress+=Math.min(left,velocity*dt);seconds-=dt;}
  return feasible({...actor,x:actor.x+dx*progress/d,z:actor.z+dz*progress/d});
 };
 // Preserve ordinary running whenever it could reach by a modest late
 // contact. Even a lunge must be necessary, physically attainable and low.
 if(canReach(normalSpeed,remaining+.065))return null;
 if(lungeAvailable&&canReach(lungeSpeed,remaining+.025))return 'lunge';
 // Dive only for a low forward/lateral emergency beyond practical lunge
 // reach; no backwards, overhead, out-of-reach, or exhausted dive.
 const lateral=Math.abs(dx),forward=-dz*actor.side;
 if(diveAvailable&&remaining<=.33&&ball.y<=1.15&&d>=1.15&&forward>=-.45&&(lateral>=.75||forward>=1.15)&&canReach(diveSpeed,remaining+.025))return 'dive';
 return null;
}
// Arena house service clock (not a BWF mandated duration).
export const SERVICE_GRACE_SECONDS=7,SERVICE_COUNTDOWN_SECONDS=5;
export const SERVICE_LIMIT_SECONDS=SERVICE_GRACE_SECONDS+SERVICE_COUNTDOWN_SECONDS;
export function serviceCountdown(elapsed){
 return elapsed+1e-7<SERVICE_GRACE_SECONDS?null:Math.max(0,Math.ceil(SERVICE_LIMIT_SECONDS-elapsed-1e-7));
}
export function serviceSign(side,score){return side*(score%2===0?1:-1);}
// In doubles the receiver is the player in the diagonally opposite service
// court: receiving team's right player at an even SERVING score, left at odd.
export function doublesServiceCourtActor(right,left,servingScore){return servingScore%2===0?right:left;}
// Service COURT occupancy differs from shuttle landing: feet must remain
// inside the lines, while a shuttle touching a boundary is in. Keep half
// a metre of clearance for the athlete's planted stance and shoe length.
export const SERVICE_STANCE_MARGIN=.50;
export function servicePositionLegal(actor,score,mode){
 const z=actor.z*actor.side,x=actor.x*serviceSign(actor.side,score),width=mode==='doubles'?3.05:2.59;
 return x>.02&&x<width-.02&&z>1.98+.02&&z<(mode==='doubles'?5.94:6.70)-.02;
}
export function serviceStancePosition(actor,x,z,score,mode,partner=false,margin=SERVICE_STANCE_MARGIN){
 const sign=serviceSign(actor.side,score)*(partner?-1:1),width=mode==='doubles'?3.05:2.59,back=mode==='doubles'?5.94:6.70;
 return {x:sign*clamp(x*sign,margin,width-margin),z:actor.side*clamp(z*actor.side,1.98+margin,back-margin)};
}
export function constrainServiceStance(actor,score,mode,partner,beforeX,beforeZ,dt){
 const pos=serviceStancePosition(actor,actor.x,actor.z,score,mode,partner);
 actor.x=pos.x;actor.z=pos.z;
 actor.vx=(actor.x-beforeX)/Math.max(dt,.001);actor.vz=(actor.z-beforeZ)/Math.max(dt,.001);
}
// Doubles partners may position anywhere on their own half, except
// directly screening the receiver's eye-to-held-shuttle sightline during
// delivery. This narrow geometric check is not a second service box.
export const SERVICE_SIGHTLINE_CLEARANCE=.43;
export function servicePartnerObstructs(partner,serving,receiving,held=null){
 if(!partner||!serving||!receiving||partner===serving||partner===receiving)return false;
 const sx=held?.x??serving.x+.12,sz=held?.z??serving.z-serving.side*.37,dx=receiving.x-sx,dz=receiving.z-sz,l2=dx*dx+dz*dz;
 if(l2<1e-6)return false;
 const t=((partner.x-sx)*dx+(partner.z-sz)*dz)/l2;
 if(t<=0||t>=1)return false;
 return Math.hypot(partner.x-(sx+t*dx),partner.z-(sz+t*dz))<SERVICE_SIGHTLINE_CLEARANCE;
}
export function servicePartnerClearPosition(partner,serving,receiving,held=null){
 if(!servicePartnerObstructs(partner,serving,receiving,held))return {x:partner.x,z:partner.z};
 const sx=held?.x??serving.x+.12,sz=held?.z??serving.z-serving.side*.37,dx=receiving.x-sx,dz=receiving.z-sz,len=Math.hypot(dx,dz),t=((partner.x-sx)*dx+(partner.z-sz)*dz)/(len*len),cx=sx+t*dx,cz=sz+t*dz,nx=-dz/len,nz=dx/len;
 const choices=[];
 for(const sign of [-1,1])for(const margin of [SERVICE_SIGHTLINE_CLEARANCE+.055,.65,.90]){
  const q={x:clamp(cx+sign*nx*margin,-3,3),z:partner.side*clamp((cz+sign*nz*margin)*partner.side,.85,6.55)};
  if(!servicePartnerObstructs({...partner,...q},serving,receiving,held))choices.push(q);
 }
 choices.sort((a,b)=>Math.hypot(a.x-partner.x,a.z-partner.z)-Math.hypot(b.x-partner.x,b.z-partner.z));
 return choices[0]||{x:partner.x,z:partner.z};
}
export function isGameWon(points,winner,target){const cap=target===21?30:target+4;return (points[winner]>=target&&points[winner]-points[1-winner]>=2)||points[winner]>=cap;}
// A serving swipe is one continuous stroke, not a directional short/flick
// selector. The angle steers within the diagonal service box, and travel
// plus active speed control depth and lift. Internal stroke names only
// choose the existing low/high animation; they do not select physics.
// A service-specific continuous calibration: common gentle/medium
// strokes clear the tape with room for the shorter doubles back line.
// A barely moving gesture can still fail; a fully overhit serve can go out.
// Angle nudges both lift and depth rather than picking a fixed serve type.
export function swipeServeProfile(mode,power,elevation=0){
 const p=clamp(Number.isFinite(power)?power:.58,.18,1),effort=(p-.18)/.82;
 const tilt=clamp(Number.isFinite(elevation)?elevation:0,-1,1),back=mode==='doubles'?5.94:6.70;
 const depth=1.25+(back+.55-1.25)*effort**.80+.26*tilt*effort;
 const wanted=1.42+.20*clamp((p-.22)/.10,0,1)+.95*effort**2+.16*tilt*effort;
 return {depth,wanted,back};
}
export function swipeServePowerGrade(mode,power,elevation=0){
 const {depth,wanted,back}=swipeServeProfile(mode,power,elevation);
 return wanted<1.60||depth<2.03?{label:'NET / SHORT RISK',key:'low'}:depth>back-.04?{label:'LONG SERVE RISK',key:'over'}:{label:'SERVE POWER',key:'optimal'};
}
export function swipeServeShot(power,elevation=0,mode='singles'){
 // Only chooses the existing animation based on the continuous intended
 // depth. Never use the animation to decide the flight.
 return swipeServeProfile(mode,power,elevation).depth>=4.45?'clear':'drop';
}
export function planSwipeServe(start,side,mode,power,gesture){
 const elevation=clamp(Number.isFinite(gesture?.elevation)?gesture.elevation:0,-1,1),aim=clamp(Number.isFinite(gesture?.aim)?gesture.aim:0,-1,1);
 const width=mode==='doubles'?3.05:2.59,sign=start.x>=0?-1:1;
 const x=sign*width*.5+aim*(width*.5-.23);
 const {depth,wanted}=swipeServeProfile(mode,power,elevation);
 const intended={x,y:.035,z:-side*depth};
 // Unlike the six-iteration legacy touch solver, refine the serve net
 // crossing to millimetres. Near-tape normal serves should not randomly
 // lose several centimetres just because the server/target lane moved.
 let lo=.48,hi=2.45;
 for(let i=0;i<10;i++){
  const mid=(lo+hi)*.5,velocity=solveTrajectory(start,intended,mid);
  const c=netCrossingPosition({a:start,b:velocity.landing,...velocity,duration:mid});
  if(!c||c.p.y<wanted)lo=mid;else hi=mid;
 }
 const duration=(lo+hi)*.5;
 return {velocity:solveTrajectory(start,intended,duration),duration,intended};
}
// Calibrate an actual impulse from the gesture's power. Given the intended
// landing, vary the launch angle through the existing quadratic-drag
// integrator. Thus a stronger short flick is still short; long weak
// strokes may fall short when their real impulse cannot reach the target.
function measuredRallyFlight(start,intended,reference,{shot,stroke,power,quality=1,rallyProfile=null,preciseDepth=false,measuredGesture=false}){
 const force=clamp((power-.18)/.82,0,1);
 let base=Math.hypot(reference.vx,reference.vy,reference.vz);
 // A lofted clear aimed at the SAME midcourt distance must not become
 // weaker merely because it uses a higher arc than a checked drop.
 // Use the tight-flight impulse as a floor before choosing the loft.
 if(shot==='clear'){
  const flat=solveTrajectory(start,intended,tuneTouchDurationPure(start,intended,1.82,.33,2.10));
  base=Math.max(base,Math.hypot(flat.vx,flat.vy,flat.vz)*.96);
 }
 const cap=rallyProfile==='netKill'?86:rallyProfile==='halfSmash'?86:rallyProfile==='stickSmash'?76:['powerDrive','powerCounterDrive'].includes(rallyProfile)?94:rallyProfile==='push'?47:rallyProfile==='punchClear'?82:rallyProfile==='spinNet'?20:shot==='smash'?125:shot==='drive'?78:shot==='clear'?72:shot==='drop'?49:28;
 const touch=shot==='drop'||shot==='net';
 const weakSmashGain=shot==='smash'&&preciseDepth ? .32+.68*clamp((power-.18)/.22,0,1) : 1;
 const requestedSpeed=weakSmashGain*Math.min(cap*(.48+.52*force),base*(touch?.94+.19*force:.86+.48*force))*(stroke==='backhandSmash'?.875:1)*(rallyProfile==='diveLift'?.88:rallyProfile==='lungeLift'?.94:rallyProfile==='slice'?.96:rallyProfile==='halfSmash'?.86:rallyProfile==='stickSmash'?.90:['powerDrive','powerCounterDrive'].includes(rallyProfile)?1.10:rallyProfile==='punchClear'?1.10:rallyProfile==='spinNet'?.96:1);
 // The inverse solver used to borrow a full-strength launch just to
 // satisfy a deep target, even when the actual power meter read 18%.
 // Bound the real impulse by charge at the low end for EVERY swipe shot.
 // Short legal touches still fit; weak deep shots can fall short/net.
 const normalLimit=Math.max(35,cap*1.20);
 const minImpulse=shot==='smash'?12.5:shot==='net'?9:shot==='drop'?10:12;
 const chargeRamp=clamp((power-.18)/.22,0,1);
 const weakLimit=measuredGesture?minImpulse+(normalLimit-minImpulse)*chargeRamp**2:normalLimit;
 const speed=Math.min(requestedSpeed,weakLimit);
 // A quadratic-drag shot can reach the same depth using two radically
 // different arcs. Prefer the shorter branch: a high clear is useful,
 // but a 3-second, 10-metre lob makes even ordinary rallies float.
 const maxFlight=shot==='clear'?(rallyProfile==='punchClear'?1.40:rallyProfile==='attackClear'?1.52:1.68):1.75;
 const clearMin=(rallyProfile==='punchClear'?1.98:rallyProfile==='attackClear'?2.10:2.35)-Math.max(0,force-.5)*.38;
 const hangPenalty=t=>Math.max(0,t-maxFlight)*7;
 const deliberate=quality>=.65&&power>=.32&&power<=.90&&Math.abs(intended.z)<=6.70;
 const span=Math.hypot(intended.x-start.x,intended.z-start.z),nominal=-Math.atan2(reference.vy,Math.hypot(reference.vx,reference.vz))*180/Math.PI;
 // A clean overhead smash is downward where geometry allows; deep
 // contacts can require a much shallower strike to reach the net.
 const lower=shot==='clear'?-78:shot==='smash'?Math.min(-8,nominal-17):Math.max(-78,nominal-(touch?14:28)),upper=shot==='smash'?Math.max(30,nominal+20):Math.min(64,nominal+28);
 let best=null;
 const trial=angle=>{
  const v=launchTrajectory(start,reference.ux,reference.uz,speed,angle);if(!v)return null;
  const delta=Math.hypot(v.landing.x-start.x,v.landing.z-start.z)-span;
  const cross=netCrossingPosition({a:start,b:v.landing,...v});
  // Choose the closest natural arc, preferring a legal net path only
  // within a small range tolerance. Do not invent energy or clamp landing.
  const netFault=!cross||cross.p.y<=1.55&&Math.abs(cross.p.x)<=3.19;
  // With a controlled, accurately aimed return choose a safe angle if
  // it is available within a small target tolerance. Never manufacture
  // power, snap a landing to the court or make extreme shots fault-free.
  const penalty=netFault?(deliberate?.45:.22):Math.abs(delta)>.45&&deliberate?.18:0;
  const arcPenalty=shot==='clear'&&cross?Math.max(0,clearMin-cross.p.y)*1.3:0;
  const rank=Math.abs(delta)+Math.abs(angle-nominal)*.004+penalty+arcPenalty+hangPenalty(v.duration);
  if(!best||rank<best.rank)best={v,rank};
  return {angle,delta};
 };
 let previous=null;
 for(let i=0;i<=16;i++){
  const q=trial(lower+(upper-lower)*i/16);
  if(q&&previous&&q.delta*previous.delta<0){let a=previous,b=q;for(let j=0;j<10;j++){const mid=trial((a.angle+b.angle)*.5);if(!mid)break;if(a.delta*mid.delta<=0)b=mid;else a=mid;}}
  previous=q;
 }
 trial(clamp(nominal,lower,upper));
 const chosen=best?.v||reference;
 if(!preciseDepth||quality<.40||power<.15)return chosen;
 // A fixed impulse/angle search can hit a range ceiling, producing nearly
 // identical landings for several different swipes. Invert the real drag
 // solver at the requested landing instead. Choose the feasible flight
 // closest to the gesture's requested speed and stroke's nominal arc.
 // Do not teleport the shuttle, change its sampled path, or alter faults
 // from contact eligibility, exhaustion, deliberate overhit or poor timing.
 const clearance=v=>netCrossingPosition({a:start,b:v.landing,...v});
 const error=v=>Math.hypot(v.landing.x-intended.x,v.landing.z-intended.z);
 const beforeNet=start.z*intended.z>=0;
 const safe=v=>{if(beforeNet)return start.z*v.landing.z>=0;const c=clearance(v);return c&&c.p.y>1.555;};
 if(error(chosen)<.025&&safe(chosen)&&chosen.duration<=maxFlight&&(shot!=='clear'||(clearance(chosen)?.p.y??0)>=clearMin))return chosen;
 let exact=null;
 const maxExactImpulse=Math.min(weakLimit,normalLimit*(shot==='smash'&&power<.40?weakSmashGain:1));
 const evaluate=t=>{
  const v=solveTrajectory(start,intended,t),actualSpeed=Math.hypot(v.vx,v.vy,v.vz);
  if(error(v)>.025||Math.abs(v.landing.y-intended.y)>.025||!safe(v)||actualSpeed>maxExactImpulse||shot==='smash'&&power<.30&&actualSpeed>speed*1.20)return;
  const angle=-Math.atan2(v.vy,Math.hypot(v.vx,v.vz))*180/Math.PI;
  const rank=Math.abs(actualSpeed-speed)/Math.max(6,speed)+Math.abs(angle-nominal)*.002+hangPenalty(t)
   // A clear or lift still needs visible loft. Favor the intended arc
   // over either the extreme lob or a flat, drive-like alternative.
   +(shot==='clear'?Math.max(0,clearMin-(clearance(v)?.p.y??0))*1.7+Math.abs(t-reference.duration*(1.12-.25*force))*.40:0);
  if(!exact||rank<exact.rank)exact={v:{...v,duration:t},rank,t};
 };
 const minTime=.28,maxTime=maxFlight;
 // Re-solve the same physical target at a bounded flight time. Never
 // accelerate its animation independently or snap its landing point.
 evaluate(clamp(reference.duration,minTime,maxTime));
 for(let i=0;i<=32;i++)evaluate(minTime+(maxTime-minTime)*i/32);
 if(exact){
  const center=exact.t,step=(maxTime-minTime)/32;
  for(let i=-5;i<=5;i++)evaluate(clamp(center+i*step/5,minTime,maxTime));
  return exact.v;
 }
 // Extreme deep/cross-court contacts can require more duration at the
 // available impulse. Retain a real trajectory rather than losing depth.
 for(let i=1;i<=20;i++)evaluate(maxTime+((shot==='clear'?3.2:2.95)-maxTime)*i/20);
 if(exact)return exact.v;
 // An extreme over-length swipe can request more travel than the racket
 // can physically supply. At that ceiling retain its farthest feasible
 // forward path rather than folding a longer swipe into an in-court shot.
 if(!beforeNet&&Math.abs(intended.z)>6.70&&quality>=.65&&power>=.30){
  let far=safe(chosen)?chosen:null;
  const maxImpulse=maxExactImpulse;
  for(let angle=-75;angle<=45;angle+=2.5){
   const candidate=launchTrajectory(start,reference.ux,reference.uz,maxImpulse,angle);
   if(candidate&&safe(candidate)&&(!far||error(candidate)<error(far)))far=candidate;
  }
  if(far)return far;
 }
 return chosen;
}
function compactClearFlight(start,intended,reference,duration,limit=1.62){
 if(duration<=limit)return {...reference,duration};
 const originalCross=netCrossingPosition({a:start,b:reference.landing,...reference,duration});
 if(!originalCross||originalCross.p.y<=1.555)return {...reference,duration};
 const target=intended,oldSpeed=Math.hypot(reference.vx,reference.vy,reference.vz),maxSpeed=Math.max(86,oldSpeed*1.12);
 // Preserve a genuine clear above the tape, not a flattened net fault.
 // If a low, deep contact physically needs longer, retain that flight.
 const minHeight=Math.min(originalCross.p.y,2.10);
 for(let t=limit;t<duration-.008;t+=.045){
  const q=solveTrajectory(start,target,t),cross=netCrossingPosition({a:start,b:q.landing,...q,duration:t});
  if(Math.hypot(q.landing.x-target.x,q.landing.y-target.y,q.landing.z-target.z)>.010||!cross||cross.p.y<minHeight||Math.hypot(q.vx,q.vy,q.vz)>maxSpeed)continue;
  return {...q,duration:t};
 }
 return {...reference,duration};
}
// An explicit calibration multiplies the FINAL physical launch, after the
// inverse targeting solver has chosen its real speed and angle. Reintegrate
// the trajectory instead of letting target inversion cancel the adjustment.
// Non-swipe, default 1× and authoritative legacy inputs remain unchanged.
export function scaleSwipeLaunch(start,velocity,multiplier=1){
 const factor=clamp(Number.isFinite(multiplier)?multiplier:1,0,1.5);
 if(factor===1)return velocity;
 const base=Math.hypot(velocity.vx,velocity.vy,velocity.vz),horizontal=Math.hypot(velocity.vx,velocity.vz);
 const angle=-Math.atan2(velocity.vy,horizontal)*180/Math.PI;
 const speed=Math.min(150,base*factor);
 return launchTrajectory(start,velocity.ux,velocity.uz,speed,angle)||velocity;
}
export function planShot({start,side,shot,stroke,serve,quality,power,tactical,aim,controlled,jumping,energy,difficulty,mode,from,viewTilt=0,swipeAim=null,stickAim=null,poweredServe=false,serveSwipe=null,poweredSwipe=false,swipeLength=null,rallyProfile=null,localFatigue=false,exhausted=false,launchMultiplier=1,random}){
 if(serve&&serveSwipe&&!tactical){const result=planSwipeServe(start,side,mode,power,serveSwipe),velocity=scaleSwipeLaunch(start,result.velocity,launchMultiplier);return {...result,velocity,duration:velocity.duration??result.duration,nextEnergy:energy};}
 let nextEnergy=energy;
 let tx=0,tz=0,duration=0;
 const choose=(a,b)=>a+random()*(b-a);
 if(serve){const short=shot==='drop';tx=(start.x>=0?-1:1)*choose(.65,1.45);
  const base=short?choose(2.28,2.85):choose(4.85,5.65),p=clamp(Number.isFinite(power)?power:.58,.05,1),delta=poweredServe?p-.58:0;
  // Separate depth envelopes: even the hardest short stays a low
  // forecourt serve, and the weakest flick still has a deep high arc.
  // Never clamp to the legal service box; the line/net award the fault.
  const depth=base+delta*(short?(delta<0?3.1:1.8):(delta<0?2.0:5.4));
  tz=-side*depth;duration=short?1.20:1.82+(poweredServe?delta*.20:0);
 }
 else if(shot==='smash'){tx=aim*choose(1.38,2.02);tz=-side*choose(3.05,4.85);duration=controlled?(jumping?.60:.70):[.95,.86,.78,.70][difficulty];}
 else if(shot==='drop'){tx=aim*choose(.55,1.75);tz=-side*choose(1.35,2.5);duration=1.18;}
 else if(shot==='net'){tx=aim*choose(.3,1.35);tz=-side*choose(.78,1.55);duration=1.10+Math.max(0,Math.abs(start.z)-2.0)*.03;}
 else if(shot==='drive'){tx=aim*choose(1.05,1.95);tz=-side*choose(3.7,5.4);duration=.94;}
 else {tx=aim*choose(.65,1.9);tz=-side*choose(5.1,5.75);duration=1.84;}
 if(tactical){tx=tactical.x;tz=tactical.z;duration=tactical.duration;}else if(mode==='doubles'&&!serve)tx*=1.22;
 const deceptive=!serve&&isDeceptiveTrick(stroke);
 // The armed cardinal gesture selects the deception; its direction is
 // not a second steering vector. Reverse slice changes court lane,
 // fake-smash checks the racket and plays a straight frontcourt drop.
 if(deceptive&&!tactical){tx=stroke==='reverseSlice'?(start.x>=.10?-1:start.x<=-.10?1:-side)*(mode==='doubles'?2.32:1.92):clamp(start.x,-2.05,2.05);tz=-side*(stroke==='reverseSlice'?1.95:1.30);}
 // Swipe placement is court-relative. Preserve the lane on a vertical
 // stroke, blend toward the chosen sideline for diagonal/horizontal aim.
 // No post-trajectory clamp: timing and overcharge can still cause faults.
 // Right analog stick targets a lane and a feasible depth within the
 // chosen shot family; it never supplies contact, extra reach or power.
 const stick=controlled&&!tactical&&!deceptive&&!Number.isFinite(swipeAim)&&stickAim&&Number.isFinite(stickAim.x)&&Number.isFinite(stickAim.depth)?{x:clamp(stickAim.x,-1,1),depth:clamp(stickAim.depth,-1,1)}:null;
 const directed=!serve&&!tactical&&controlled&&(Number.isFinite(swipeAim)||!!stick);
 const shapes={lift:{arc:3.14},clear:{arc:2.95},attackClear:{arc:2.38},punchClear:{arc:2.18},halfSmash:{arc:1.88},stickSmash:{arc:1.72,span:[.65,3.85]},powerDrive:{arc:1.73},powerCounterDrive:{arc:1.70},push:{arc:1.76,span:[1.12,3.72]},spinNet:{arc:1.67,span:[.42,1.64]},slice:{arc:1.75,span:[.62,2.95]},block:{arc:1.69,span:[.46,2.45]},counterDrive:{arc:1.76},netKill:{arc:1.63,span:[.58,2.95]},lungeBlock:{arc:1.70,span:[.45,2.1]},diveBlock:{arc:1.73,span:[.40,1.9]},lungeLift:{arc:3.10},diveLift:{arc:3.18}};
 const shape=Object.hasOwn(shapes,rallyProfile)?shapes[rallyProfile]:null;
 const measuredGesture=poweredSwipe&&directed&&Number.isFinite(swipeLength);
 const measured=!serve&&!tactical&&controlled&&!isTrickStroke(stroke)&&(measuredGesture||!!shape),extent=measured?(measuredGesture?clamp(swipeLength,0,1.25):clamp(.25+.65*power+(stick?.depth||0)*.22,.12,1.05)):0;
 const lateral=directed?(deceptive?(stroke==='reverseSlice'?(start.x>=.10?-1:start.x<=-.10?1:-side):0):stick?stick.x:clamp(swipeAim,-1,1)):0;
 const width=mode==='doubles'?3.05:2.59,lane=width-.45,anchor=clamp(start.x,-width+.08,width-.08);
 const sideLane=lateral>0?Math.max(anchor,lane):Math.min(anchor,-lane);
 if(directed)tx=anchor+(sideLane-anchor)*Math.abs(lateral);
 // Service always remains in the diagonal service court; a stick nudges
 // within that box while the user's short/flick choice still sets depth.
 if(serve&&stick){
  const sign=start.x>=0?-1:1;
  tx=sign*width*.5+stick.x*(width*.5-.23);
  tz-=side*stick.depth*(shot==='drop'?.24:.48);
 }

 // Low serve should skim the tape rather than float a metre above it.
 // Solve the real drag trajectory against the low net-clearance target.
 if(serve&&shot==='drop'&&!tactical){
  const p=clamp(Number.isFinite(power)?power:.58,.05,1);
  // Undercharge lowers tape clearance; above the normal window a short
  // serve gets more forward speed/depth, not a flick's high arc.
  const wanted=poweredServe?(p<.30?1.6064+(p-.30)*1.4:1.64+(p-.58)*.12):1.64;
  duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},wanted,.48,1.70);
 }
 if(stroke==='forehand'&&power<.70&&start.y>1.2){tz*=.82;duration*=.92;}
 if(!serve&&!tactical&&stroke==='forehand'&&controlled&&power<.38){tz=-side*choose(3.4,4.0);duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},1.79,.65,1.42);}if(stroke==='backhand'){tz*=power<.70?.82:.94;duration*=1.04;}

 if(stick&&!serve&&!measured){
  const halfRange=shot==='net'?.34:shot==='drop'?.65:shot==='smash'?.95:1.05;
  tz=-side*Math.max(.32,Math.abs(tz)+halfRange*stick.depth);
 }
 if(stroke==='backhandDrop'){duration*=1.07;if(!directed)tx*=.91;}
 if(shot==='net'&&(stroke==='net'||stroke==='lungeNet'||stroke==='diveNet')){tz=-side*Math.min(Math.abs(tz),1.55);}
 // Aim for a tight touch shot when the position allows it. Mistimed or
 // over/undercharged returns alter this setup and can still hit net/out.
 if(!serve&&!tactical&&(shot==='drop'||shot==='net')&&(shot==='drop'||Math.abs(start.z)<3.0)){
  const ideal=stroke==='reverseSlice'?1.73:stroke==='fakeSmashDrop'?1.70:shot==='net'?1.64:1.78,desired=ideal+clamp(viewTilt*.04,-.09,.16);
  duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},desired,shot==='net'?.47:.55,shot==='net'?1.20:1.45);
 }


 // Measured rally gesture: stroke length sets the actual destination,
 // rather than letting a fast short flick use a fixed deep shot envelope.
 // Preserve legacy serve, AI, buttons, trick and older room input paths.
 if(measured){
  const span=shape?.span||(shot==='net'?[.48,1.95]:shot==='drop'?[.62,3.20]:shot==='clear'?[1.55,5.05]:shot==='drive'?[1.25,5.45]:[1.35,5.25]);
  tz=-side*(measuredGesture?(extent<=1?Math.min(rallyTargetDepth(1)-.015,rallyTargetDepth(extent,rallyProfile,shot)):rallyTargetDepth(extent,rallyProfile,shot)):Math.min(7.55,span[0]+span[1]*extent));
  if(directed)tx=anchor+(tx-anchor)*(.38+.62*clamp(extent/.65,0,1));
  // Use a real drag solve, with a longer, higher arc for controlled
  // touches versus an attack. The actual launch power is solved below.
  const wanted=shape?.arc??(shot==='clear'?2.85:shot==='smash'?1.74:shot==='drive'?1.81:shot==='net'?1.70:1.81);
  duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},wanted,.33,shot==='clear'?1.68:2.10);
 }
 // Timing, charge, stamina and reach affect depth and directional error.
 // Lower contact on a smash produces a flatter downward shot and may hit the tape.
 if(controlled){
   const q=serve?1:quality,hard=serve?0:power-.58,over=serve?0:Math.max(0,power-.8),sweet=!serve&&power>=.54&&power<=.76,error=serve?0:(1-q)*(sweet?.69:1)+over*1.50;
   if(measuredGesture){
    // Length and direction are the target, not the power meter. The old
    // overcharge term pushed an otherwise valid 100%-power smash wide even
    // with perfect aim. Only impaired timing contributes placement error.
    tx+=Math.sign(lateral)*Math.abs(lateral)*.72*(1-q)*(1-q)*(.18+.82*clamp((power-.18)/.32,0,1));
   }else if(directed){
    // Deliberate steering already supplies lateral displacement. Do not
    // compound normal touch timing with a second full cross-court error.
    // Full error returns as a player overcharges, so OUT remains possible.
    const sensitivity=.35+.65*clamp((power-.76)/.20,0,1),offset=(hard*.78+error*.92)*sensitivity;
    tx+=Math.sign(lateral)*Math.max(-.4*Math.abs(tx-anchor),offset*Math.abs(lateral));
   }else tx+=aim*(hard*.78+error*.92);tz-=side*(measuredGesture?0:measured?error*.28:hard*(['drop','net'].includes(shot)?1.5:3.45)+error*.84);
   if(!measured)duration*=1-hard*.24;
   if(!serve){duration*=1-error*(measured?.045:.14);if(shot==='smash'&&sweet&&!measured)duration*=.94;const cost=(stroke==='backhandSmash'?9:shot==='smash'?7:shot==='drive'?4:2)*(1+Math.max(0,hard)*.5+(over>0?.30:0));nextEnergy=clamp(energy-cost*(rallyProfile==='halfSmash'?.79:rallyProfile==='stickSmash'?.72:['powerDrive','powerCounterDrive'].includes(rallyProfile)?1.12:1),0,100);if(!localFatigue&&nextEnergy<22){duration*=1.07;tz+=side*.55;}}

 }
 // Local free swipes control the actual launch path. A tiny valid gesture
 // may fail to lift over the tape; moderate strokes preserve distinct
 // shot envelopes; deliberate overcharge can travel beyond the baseline.
 if(poweredSwipe&&directed&&!measured){
  const weak=clamp((.34-power)/.16,0,1),excess=clamp((power-.86)/.14,0,1);
  if(weak>0){
   const depth=Math.max(.26,Math.abs(tz)*(1-.38*weak));
   tz=-side*depth;tx=start.x+(tx-start.x)*(1-.30*weak);
   const nominal=solveTrajectory(start,{x:tx,y:.035,z:tz},duration);
   const crossing=netCrossingPosition({a:start,b:nominal.landing,...nominal,duration});
   if(crossing){
    const tape=weak>=.5?1.36+.29*(1-weak):crossing.p.y+(1.505-crossing.p.y)*weak*2;
    const desired=Math.min(crossing.p.y,tape);
    duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},desired,.28,Math.max(.30,duration));
   }
  }
  if(excess>0){
   const deep=['clear','drive'].includes(shot)?1.85:shot==='smash'?1.55:.82;
   tz-=side*deep*excess;
   // A hard return can land beyond the lines without requesting absurd
   // launch speeds from the drag solver (especially full cross-court drives).
   if(['clear','drive','smash'].includes(shot)){
    const limit=shot==='clear'?7.55:shot==='drive'?7.35:7.25;
    const d=Math.abs(tz);if(d>limit)tz=-side*(limit+.10*Math.tanh(d-limit));
    if(shot==='drive')duration=Math.max(duration,.88+.10*excess);
   }
  }
 }
 // Local fatigue affects every athlete (including AI tactical shots) via
 // the same trajectory model; random spread is seeded and only sampled when tired.
 if(localFatigue&&!serve){
  const tired=exhausted?1:localFatigueSeverity(energy);
  if(tired>0){
   const spread=.38*tired;tx+=(random()*2-1)*spread;tz+=(random()*2-1)*spread*.72;
   if(shot==='smash'){
    tz+=side*.65*tired;duration*=1+.19*tired;
   }else if(exhausted){
    if(shot==='clear')tz=-side*clamp(Math.abs(tz),2.8,4.45);
    else if(shot==='drive')tz=-side*clamp(Math.abs(tz),2.8,4.7);
    duration*=1+.12*tired;
   }
  }
 }
 // An extremely undercharged touch lacks the forward impulse to cross.
 // Let the real floor/side rules determine the fault (no scored shortcut).
 if(localFatigue&&!serve&&controlled&&shot==='net'&&power<=.08)tz=side*Math.max(.05,Math.abs(start.z)*.16);
 if(mode==='practice'&&from===1)duration*=1.14;
 const intended={x:tx,y:.035,z:tz},backhand=!serve&&shot==='smash'&&stroke==='backhandSmash';
 const reference=solveTrajectory(start,intended,duration);let velocity=measured?measuredRallyFlight(start,intended,{...reference,duration},{shot,stroke,power,quality,rallyProfile,preciseDepth:measuredGesture&&!exhausted,measuredGesture}):backhand?solveBackhandSmash(start,intended,duration,{mode,clean:quality>=.80&&power>=.34&&power<=.80,reference}):!serve&&shot==='clear'&&mode!=='practice'?compactClearFlight(start,intended,reference,duration):reference;
 if(measuredGesture)velocity=scaleSwipeLaunch(start,velocity,launchMultiplier);
 if(Number.isFinite(velocity.duration))duration=velocity.duration;
 return {velocity,duration,nextEnergy,intended};

}

// V71: local, right-handed emergency selection. Axes are actor-relative:
// +X racket side, +Z behind the athlete (towards their own baseline).
export const isRescueTrick=stroke=>stroke==='behindBack'||stroke==='tweener';
export const isDeceptiveTrick=stroke=>stroke==='reverseSlice'||stroke==='fakeSmashDrop';
export const isTrickStroke=stroke=>isRescueTrick(stroke)||isDeceptiveTrick(stroke);
// These two deceptive shots require a real forehand overhead opportunity,
// not emergency hip-height rescue geometry. No extra reach or time.
export function deceptiveTrickEligible({localX,localZ,height,energy,remaining=0}){
 return [localX,localZ,height,energy,remaining].every(Number.isFinite)&&energy>15&&height>=1.85&&localX>=-.20&&localX<=.85&&localZ>=-.85&&localZ<=.18&&remaining>=-.24&&remaining<=.12;
}
export const highBackhandContact=(localX,height)=>Number.isFinite(localX)&&Number.isFinite(height)&&localX<-.20&&height>=1.65;
export const trickChance=difficulty=>difficulty===2?.25:difficulty===3?.50:0;
export function emergencyTrick({localX,localZ,height,energy,speed=0,lateral=0,forward=0,lunge=false,remaining=Infinity,shuttleSpeed=0,manual=false}){
 if(![localX,localZ,height,energy,speed,lateral,forward,remaining,shuttleSpeed].every(Number.isFinite)||energy<=15)return null;
 // Reserve enough time for an ordinary return if the athlete isn't scrambling.
 const urgent=remaining<=.12&&remaining>=-.24;
 const behind=localX<-.25&&localZ>=-.10&&height>=.60&&height<1.35;
 const tweener=Math.abs(localX)<.25&&localZ>=-.06&&height>.42&&height<.75;
 if(behind&&(manual||urgent&&shuttleSpeed>=8&&speed>=1.4&&(Math.abs(lateral)>=1||forward>=1)))return 'behindBack';
 if(tweener&&(manual||urgent&&(lunge||forward< -1.25)))return 'tweener';
 return null;
}

// Pure badminton shot intent for the three smart Buttons controls. The
// caller owns actual reach, contact timing, movement, charge and legality.
export const isSmartButton=action=>['attack','defend','smash','auto'].includes(action);
export function chooseSmartButton(action,{height=1.2,depth=4,lateral=0,jump=false,serving=false}={}){
 if(!isSmartButton(action))return null;
 if(serving)return action==='defend'?{shot:'drop',technique:'shortServe',label:'SHORT SERVE'}:{shot:'clear',technique:'flickServe',label:'FLICK SERVE'};
 const h=Number.isFinite(height)?height:1.2,z=Number.isFinite(depth)?Math.abs(depth):4,x=Number.isFinite(lateral)?lateral:0;
 const near=z<2.35,high=h>=1.85,bh=x<-.30,highBH=highBackhandContact(x,h);
 const clear=()=>({shot:'clear',technique:bh?'backhand':'forehand',label:h<1.65?(bh?'BACKHAND LIFT':'DEFENSIVE LIFT'):(bh?'BACKHAND CLEAR':'CLEAR')});
 const drop=()=>({shot:'drop',technique:bh?'backhandDrop':'drop',label:bh?'BACKHAND DROP':'DROP SHOT'});
 const net=()=>({shot:'net',technique:'net',label:'NET SHOT'});
 const drive=()=>({shot:'drive',technique:bh?'backhandDrive':'drive',label:bh?'BACKHAND DRIVE':'FLAT DRIVE'});
 const smash=()=>({shot:'smash',technique:highBH||bh?'backhandSmash':jump?'jumpSmash':'smash',label:highBH||bh?'BACKHAND SMASH':jump?'JUMP SMASH':'SMASH'});
 if(action==='auto'){
  // The legacy keyboard assist preserves a genuine racket-side return on
  // the far left, even when a generic net block would also be safe.
  if(bh&&!high&&!highBH)return h>=1.50?drive():clear();
  action=high||highBH?'smash':h<1.35?'defend':'attack';
 }
 // Smash is a directional attacking intent, never a forced overhead at
 // waist height. The UI communicates the actual safe fallback.
 if(action==='smash')return high||highBH?smash():h>=1.50?drive():near&&h>=1.05?net():clear();
 if(action==='defend')return near&&h>=1.25&&h<1.65?net():clear();
 // Attacking placement: checked drop from overhead/deep court, a flat
 // midcourt drive, tight net when reachable, or lift when too low to attack.
 if(near&&h>=1.05&&h<1.65)return net();
 if(high||highBH)return z>=3.75||near?drop():drive();
 if(h>=1.42)return drive();
 return clear();
}
