import {solveTrajectory,netCrossingPosition,tuneTouchDurationPure,legalLandingPure} from './shuttle-physics.js?v=158';

const frontShot=shot=>shot==='drop'||shot==='net';
const depth=p=>Math.abs(p.z);
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

/** Recognize a real front-to-front exchange, not simply a low shuttle. */
export function netExchangeContext({actor,ball,foes,flight,mode}){
 if(!actor||!ball||!foes?.length||!flight||flight.serve||mode==='practice'||
    !frontShot(flight.shot)||depth(ball)>2.65||depth(actor)>3.15||ball.y>2.20)return null;
 const run=frontShot(actor.lastTactic?.shot)?1+(actor.lastTactic.netRun||0):0;
 // The normal auto-recovery base is around 3.3m; after a front exchange,
 // still recognize that advancing opponent as vulnerable to the rear.
 if(!foes.some(p=>depth(p)<(run?3.55:2.85)))return null;
 // A rear doubles defender protects the back court; do not blindly lift.
 const rearCovered=foes.some(p=>depth(p)>4.25);
 const openRear=!rearCovered&&foes.every(p=>depth(p)<3.7);
 return {actor,ball,foes,mode,openRear,run};
}

/** A physically legal, high-clearance lift from a pressured frontcourt. */
export function netEscapeDuration(ctx,x,z){
 if(!ctx?.openRear)return null;
 const {ball,actor,mode}=ctx,target={x,y:.035,z:-actor.side*z};
 const duration=clamp(tuneTouchDurationPure(ball,target,2.18,.85,2.25),1.25,2.25);
 const velocity=solveTrajectory(ball,target,duration);
 const f={a:ball,b:velocity.landing,...velocity,duration};
 const cross=netCrossingPosition(f);
 return cross&&cross.p.y>1.67&&legalLandingPure(f,mode)?duration:null;
}

/** Reward moving an advancing opponent back, but keep tight net replies
 * available if they are actually valuable or a doubles rear player covers.
 */
export function netExchangeBias(ctx,{shot,x,z,duration,height,legal,aggression}){
 if(!ctx||!ctx.run||!legal||height<1.60)return 0;
 const front=frontShot(shot),deep=Math.abs(z)>4.35;
 if(!ctx.openRear)return front&&ctx.run>1?-.18:0;
 const pressure=.65+.5*aggression,repeat=Math.min(2,ctx.run);
 if(front)return -pressure*(.48+.60*repeat);
 if(deep){
  const target={x,z},nearest=Math.min(...ctx.foes.map(p=>Math.hypot(p.x-target.x,p.z-target.z)));
  return pressure*(.55+.4*repeat)*clamp(nearest/3.25,.5,1.35);
 }
 return 0;
}

/** Seeded RNG remains at the existing caller. Repeated genuine net lock
 * prioritizes only viable attacking pushes or rear lifts; never forces an
 * illegal shot, or one into an occupied backcourt.
 */
export function netTacticalPool(candidates,limit,ctx,aggression){
 const normal=candidates.slice(0,limit);
 if(!ctx?.openRear||ctx.run<(aggression>.3?2:3))return normal;
 const escape=candidates.filter(c=>!frontShot(c.shot)&&Math.abs(c.z)>4.35&&c.netSafe);
 return escape.length?escape.slice(0,limit):normal;
}
