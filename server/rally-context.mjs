/* Read-only badminton contact context. Shot intent never extends contact
 * reach, changes the receiver, creates a stroke, or moves a player. */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const finite=(n,fallback=0)=>Number.isFinite(n)?n:fallback;
export function rallyContactContext({actor,ball,incoming={},incomingShot=null,playerVelocity={},reach=null,jump=false}={}){
 if(!actor||!ball||![actor.x,actor.z,actor.side,ball.x,ball.y,ball.z].every(Number.isFinite)||Math.abs(actor.side)!==1)return null;
 const side=actor.side,dx=ball.x-actor.x,dz=ball.z-actor.z,lateral=dx*side,forward=-dz*side,distance=Math.hypot(dx,dz);
 const vx=finite(incoming.vx),vy=finite(incoming.vy),vz=finite(incoming.vz),horizontal=Math.hypot(vx,vz),pace=Math.hypot(horizontal,vy);
 const away=distance>.05?-(finite(playerVelocity.vx)*dx+finite(playerVelocity.vz)*dz)/distance:0;
 const depth=Math.abs(ball.z),playerDepth=Math.abs(actor.z),height=ball.y,zone=depth<2.35?'front':depth>4.45?'rear':'mid';
 const behind=forward<-.28,stretch=distance>.96||distance>.76&&away>.9,steep=vy< -3.1&&-vy/Math.max(.1,pace)>.55;
 const smashPressure=incomingShot==='smash'&&(vy<-.25||horizontal>=7.5);
 const drivePressure=incomingShot==='drive'&&horizontal>=7.5;
 const pressure=smashPressure||drivePressure||horizontal>=12.5||steep&&(height<1.45||stretch||behind);
 const constrained=behind||stretch||!!reach;
 return {height,depth,playerDepth,lateral,forward,distance,zone,behind,stretch,away,steep,pace,horizontal,vertical:vy,pressure,smashPressure,drivePressure,constrained,reach:['lunge','dive'].includes(reach)?reach:null,jump:!!jump,incomingShot};
}
// Named variations use existing rig strokes and five physical shot
// families, but have different context and outgoing trajectory profiles.
const pairs=(stem,caption)=>({['forehand'+stem]:'FOREHAND '+caption,['backhand'+stem]:'BACKHAND '+caption});
export const RALLY_LABELS=Object.freeze({
 ...pairs('Clear','CLEAR'),...pairs('AttackingClear','ATTACKING CLEAR'),...pairs('Lift','LIFT'),
 ...pairs('OverheadDrop','OVERHEAD DROP'),...pairs('LowDrop','LOW ARM DROP'),...pairs('SliceDrop','SLICE DROP'),
 ...pairs('Drive','DRIVE'),...pairs('CounterDrive','COUNTER DRIVE'),...pairs('Net','NET SHOT'),...pairs('Block','DEFENSIVE BLOCK'),
 ...pairs('Smash','SMASH'),...pairs('NetKill','NET KILL'),jumpSmash:'JUMP SMASH',
 rearBackhandClear:'REAR BACKHAND CLEAR',rearBackhandDrop:'REAR BACKHAND DROP',rearBackhandSmash:'REAR BACKHAND SMASH',
 ...pairs('LungeBlock','LUNGE BLOCK'),...pairs('LungeLift','LUNGE LIFT'),...pairs('DiveBlock','DIVE SAVE'),...pairs('DiveLift','DIVE LIFT')
});
const result=(shot,technique,variant,profile)=>({shot,technique,variant,profile,label:RALLY_LABELS[variant]});
export function contextualRallyStroke(base,gesture,ctx){
 if(!base||!ctx||gesture?.trickRequested)return base;
 const {height:h,depth,playerDepth,lateral:x,forward,zone,pressure,constrained,behind,stretch,reach,jump}=ctx;
 // Left/right gesture controls direction and intent, not a forced
 // wrong-handed hit on the far side of the actual body.
 const bh=x<(h>=1.65?-.20:-.29)||(x<=.16&&!!gesture?.backhand)||x<-.04&&gesture?.type==='backhand';
 const hand=bh?'backhand':'forehand',withHand=stem=>hand+stem;
 const length=Number.isFinite(gesture?.length)?clamp(gesture.length,0,1.25):.44;
 const speed=finite(gesture?.velocity,.8),button=gesture?.button||null,soft=speed<=.65,fast=speed>=1.05;
 const downward=gesture?.type==='smash'||gesture?.downward===true||button==='smash',sideways=['drive','backhand'].includes(gesture?.type),diagonal=['drop','net'].includes(gesture?.type),up=gesture?.type==='forehand';
 const long=length>=.60,compact=length<.27,force=fast&&length>=.25||speed>=.87&&length>=.68;
 const defend=button==='defend';
 const rearBH=bh&&h>=1.70&&(depth>3.55||behind);
 const clear=(lift=false,attack=false)=>result('clear',bh?'backhand':'forehand',lift?withHand('Lift'):rearBH?'rearBackhandClear':withHand(attack?'AttackingClear':'Clear'),lift?'lift':attack?'attackClear':'clear');
 const drop=(slice=false)=>result('drop',bh?'backhandDrop':'drop',h<1.75?withHand('LowDrop'):rearBH?'rearBackhandDrop':withHand(slice?'SliceDrop':'OverheadDrop'),slice?'slice':'drop');
 const net=()=>result('net',bh?'backhandDrop':'net',withHand('Net'),'net');
 const block=()=>result(zone==='front'?'net':'drop',bh?'backhandDrop':zone==='front'?'net':'drop',withHand('Block'),'block');
 const drive=(counter=false)=>result('drive',bh?'backhandDrive':'drive',withHand(counter?'CounterDrive':'Drive'),counter?'counterDrive':'drive');
 const smash=()=>result('smash',bh?'backhandSmash':jump?'jumpSmash':'smash',bh?(rearBH?'rearBackhandSmash':'backhandSmash'):jump?'jumpSmash':'forehandSmash','smash');
 // Actual active reach takes precedence over speculative standing attacks.
 // A short soft gesture saves low; a long upward/defend gesture lifts.
 if(reach&&h<=1.66){
  const lift=defend||length>=.55&&(up||sideways||diagonal||force)||base.shot==='clear'&&length>=.48;
  return result(lift?'clear':'net',reach==='dive'?'diveNet':'lungeNet',withHand((reach==='dive'?'Dive':'Lunge')+(lift?'Lift':'Block')),reach+(lift?'Lift':'Block'));
 }
 // Net kill is a short, fast downward interception from a reachable
 // above-tape forecourt position, not an impossible low smash.
 if(!defend&&downward&&fast&&length>=.16&&h>=1.62&&depth<=2.05&&playerDepth<=2.7&&forward>=-.10&&!constrained){
  return result('smash',bh?'backhandDrive':'drive',withHand('NetKill'),'netKill');
 }
 // Steep/fast incoming shots at waist/chest level change the same gesture
 // into a block, counter-drive or high defensive lift. Preserve direction
 // and length intent; do not allow an overhead smash below contact height.
 if((pressure||constrained)&&h<1.88){
  if(h<1.35||behind){
   if(defend||long||up&&length>=.32||zone!=='front'&&!compact)return clear(true);
   return block();
  }
  if(defend||long&&up||constrained&&length>=.53)return clear(true);
  if(!constrained&&fast&&!compact&&(sideways||downward||button==='attack'))return drive(true);
  if(compact||soft||constrained)return block();
  return base.shot==='clear'?clear(true):base.shot==='drive'?drive(true):block();
 }
 if(h<1.52){
  if(defend||base.shot==='clear'||long||up&&length>=.32)return clear(true);
  return zone==='front'&&base.shot!=='drop'?net():drop();
 }
 if(base.shot==='smash'){
  if(h<(bh?1.65:1.85)||behind||stretch)return h>=1.45&&!behind&&!stretch?drive(pressure):h>=1.75&&zone==='front'?drop():clear(h<1.75);
  return smash();
 }
 if(base.shot==='clear')return clear(h<1.75,!defend&&fast&&length>=.48&&!constrained&&!pressure);
 if(base.shot==='drive')return drive(pressure);
 if(base.shot==='net')return zone==='front'?net():drop();
 return drop(h>=1.75&&diagonal&&fast&&!long&&!constrained);
}
// AI tactics still decide placement and difficulty. Use actual context
// only for the tactical value, rather than changing the chosen physics
// after a candidate was tested against net/court geometry.
export function rallyTacticBias(shot,ctx){
 if(!ctx)return 0;
 if(ctx.behind&&ctx.stretch&&shot==='smash')return -.24;
 if(ctx.pressure&&ctx.height<1.88)return shot==='clear'?.09:shot==='net'?.07:shot==='drop'?.05:shot==='smash'?-.20:ctx.constrained?-.08:.025;
 return 0;
}
