/* Shared browser/referee numeric match rules. No DOM, renderer, or wall-clock.
   Control state and random decisions are passed by the caller. */
import {solveTrajectory,samplePosition,tuneTouchDurationPure} from './shuttle-physics.js';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export const HIT_ZONE_RADIUS=.60;
export const GROUND_CONTACT_HEIGHT=2.42;
export function contactHeight(jumpRemaining=0){return GROUND_CONTACT_HEIGHT+(jumpRemaining>0?Math.sin((1-clamp(jumpRemaining/.62,0,1))*Math.PI)*.57:0);}
export function withinPhysicalReach(actor,ball,maxY){const lift=Math.max(0,maxY-GROUND_CONTACT_HEIGHT),shoulderY=1.31+lift;return Math.hypot(ball.x-(actor.x+actor.side*.17),ball.y-shoulderY,ball.z-(actor.z-actor.side*.06))<=1.18;}
export const manualReleaseBuffer=technique=>['lungeNet','diveNet'].includes(technique)?.62:.28;
export const timingQuality=(t,dist)=>clamp(1-Math.max(0,Math.abs(t-.68)-.14)*1.3-Math.max(0,dist-.58)*.22,0.2,1);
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
export function atContactMarker(actor,f){return Math.hypot(actor.x-f.plan.zone.x,actor.z-f.plan.zone.z)<=HIT_ZONE_RADIUS;}
export function contactEligible(actor,f,ball,t,{manual,maxY}){
 const delta=(t-f.plan.t)*f.duration,early=manual?.16:.09,late=manual?.24:.15;
 return atContactMarker(actor,f)&&delta>=-early&&delta<=late&&ball.z*actor.side>.48&&ball.y>.42&&ball.y<=maxY&&Math.hypot(actor.x-ball.x,actor.z-ball.z)<=1.24&&withinPhysicalReach(actor,ball,maxY);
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
export function planInterception(actor,f,{mode,cfg,manual,reaction}){
 let best=null;
 for(let t=Math.max(manual?.55:.40,(f.t||0)/f.duration+.015);t<=.94;t+=.02){const c=samplePosition(f,t),seconds=t*f.duration;
  if(c.z*actor.side<.82||c.y<.48||c.y>cfg.contact||Math.abs(c.x)>3.15)continue;
  const zone=zoneForPosition(c,actor,mode);if(!withinPhysicalReach({...actor,x:zone.x,z:zone.z},c,cfg.contact))continue;const d=Math.hypot(actor.x-zone.x,actor.z-zone.z);
  const delay=(f.t||0)>0?0:reaction;
  const slack=Math.max(0,seconds-(f.t||0)-delay)*cfg.speed+HIT_ZONE_RADIUS*.8-d;
  const cost=t*1.65+Math.max(0,-slack)*4.5-Math.min(2.9,c.y)*.105+d*.06;
  if(!best||cost<best.cost)best={t,c,zone,slack,cost};
 }
 if(best)return best;const c=samplePosition(f,.86);return {t:.86,c,zone:zoneForPosition(c,actor,mode),slack:-10,cost:10+Math.hypot(actor.x-c.x,actor.z-c.z)};
}
export function serviceSign(side,score){return side*(score%2===0?1:-1);}
// In doubles the receiver is the player in the diagonally opposite service
// court: receiving team's right player at an even SERVING score, left at odd.
export function doublesServiceCourtActor(right,left,servingScore){return servingScore%2===0?right:left;}
export function servicePositionLegal(actor,score,mode){
 const z=actor.z*actor.side,x=actor.x*serviceSign(actor.side,score),width=mode==='doubles'?3.05:2.59;
 return x>.02&&x<=width+.022&&z>=1.98-.022&&z<=(mode==='doubles'?5.94:6.70)+.022;
}
export function isGameWon(points,winner,target){const cap=target===21?30:target+4;return (points[winner]>=target&&points[winner]-points[1-winner]>=2)||points[winner]>=cap;}
export function planShot({start,side,shot,stroke,serve,quality,power,tactical,aim,controlled,jumping,energy,difficulty,mode,from,viewTilt=0,random}){
 let nextEnergy=energy;
 let tx=0,tz=0,duration=0;
 const choose=(a,b)=>a+random()*(b-a);
 if(serve){const short=shot==='drop';tx=(start.x>=0?-1:1)*choose(.65,1.45);tz=-side*(short?choose(2.28,2.85):choose(4.85,5.65));duration=short?1.20:1.82;}
 else if(shot==='smash'){tx=aim*choose(1.38,2.02);tz=-side*choose(3.05,4.85);duration=controlled?(jumping?.60:.70):[.95,.86,.78,.70][difficulty];}
 else if(shot==='drop'){tx=aim*choose(.55,1.75);tz=-side*choose(1.35,2.5);duration=1.18;}
 else if(shot==='net'){tx=aim*choose(.3,1.35);tz=-side*choose(.78,1.55);duration=1.10+Math.max(0,Math.abs(start.z)-2.0)*.03;}
 else if(shot==='drive'){tx=aim*choose(1.05,1.95);tz=-side*choose(3.7,5.4);duration=.94;}
 else {tx=aim*choose(.65,1.9);tz=-side*choose(5.1,5.75);duration=1.84;}
 if(tactical){tx=tactical.x;tz=tactical.z;duration=tactical.duration;}else if(mode==='doubles'&&!serve)tx*=1.22;
 // Low serve should skim the tape rather than float a metre above it.
 // Solve the real drag trajectory against the low net-clearance target.
 if(serve&&shot==='drop'&&!tactical)duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},1.64,.48,1.70);
 if(stroke==='forehand'&&power<.70&&start.y>1.2){tz*=.82;duration*=.92;}
 if(!serve&&!tactical&&stroke==='forehand'&&controlled&&power<.38){tz=-side*choose(3.4,4.0);duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},1.79,.65,1.42);}if(stroke==='backhand'){tz*=power<.70?.82:.94;duration*=1.04;}
 if(stroke==='backhandSmash'){duration*=1.14;tz*=.94;}
 if(stroke==='backhandDrop'){duration*=1.07;tx*=.91;}
 if(stroke==='net'||stroke==='lungeNet'||stroke==='diveNet'){tz=-side*Math.min(Math.abs(tz),1.55);}
 // Aim for a tight touch shot when the position allows it. Mistimed or
 // over/undercharged returns alter this setup and can still hit net/out.
 if(!serve&&!tactical&&(shot==='drop'||shot==='net')&&(shot==='drop'||Math.abs(start.z)<3.0)){
  const ideal=shot==='net'?1.64:1.78,desired=ideal+clamp(viewTilt*.04,-.09,.16);
  duration=tuneTouchDurationPure(start,{x:tx,y:.035,z:tz},desired,shot==='net'?.47:.55,shot==='net'?1.20:1.45);
 }


 // Timing, charge, stamina and reach affect depth and directional error.
 // Lower contact on a smash produces a flatter downward shot and may hit the tape.
 if(controlled){
   const q=serve?1:quality,hard=serve?0:power-.58,over=serve?0:Math.max(0,power-.8),sweet=!serve&&power>=.54&&power<=.76,error=serve?0:(1-q)*(sweet?.69:1)+over*1.50;
   tx+=aim*(hard*.78+error*.92);tz-=side*(hard*(['drop','net'].includes(shot)?1.5:3.45)+error*.84);
   duration*=1-hard*.24;
   if(!serve){duration*=1-error*.14;if(shot==='smash'&&sweet)duration*=.94;const cost=(shot==='smash'?7:shot==='drive'?4:2)*(1+Math.max(0,hard)*.5+(over>0?.30:0));nextEnergy=clamp(energy-cost,0,100);if(nextEnergy<22){duration*=1.07;tz+=side*.55;}}

 }
 if(mode==='practice'&&from===1)duration*=1.14;
 const intended={x:tx,y:.035,z:tz},velocity=solveTrajectory(start,intended,duration);return {velocity,duration,nextEnergy,intended};

}
