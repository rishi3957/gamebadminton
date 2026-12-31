import {highBackhandContact} from '../server/match-rules.js?v=89';
// Interpret the gesture as intent, then resolve technique at the actual
// shuttle contact. Court coordinates are independent of the swipe aim.
// No implicit reach, movement, timing or advantage is granted here.
export function swipeSoftTouch({distance,travelMs,moves,width,height}){
 const edge=Math.min(width,height);
 // A pause after moving is not a slow stroke. Require intentional movement
 // across several events, and normalize speed for the viewport.
 return Number.isFinite(edge)&&edge>0&&moves>=3&&travelMs>=120&&distance<=edge*.26&&distance/(travelMs/1000)/edge<=.82;
}
// Active travel speed, not finger-down duration. A single deliberate flick
// can arrive in one motion event; a pause after it must not soften it.
export function swipeFastAttack({distance,travelMs,moves,width,height}){
 const edge=Math.min(width,height);
 return Number.isFinite(edge)&&edge>0&&Number.isFinite(distance)&&distance>0&&
    (moves<2||travelMs<=0||distance/edge/(travelMs/1000)>.82);
}
// Velocity in short-viewport lengths/second: independent of DPR and orientation.
export function swipeVelocity(distance,travelMs,width,height){
 const edge=Math.min(width,height);
 if(!Number.isFinite(distance)||distance<0||!Number.isFinite(edge)||edge<=0||!Number.isFinite(travelMs))return 0;
 return Math.min(8,distance/edge/Math.max(.016,travelMs/1000));
}
export function swipeTempo(velocity){return velocity<=.65?'soft':velocity>=1.05?'fast':'medium';}
// Deliberate same-direction strokes vary by tempo and actual contact.
// An absent velocity preserves older callers and deterministic legacy inputs.
export function resolveSwipeStroke(gesture,{height,depth,lateral=0,backhand=false,jump=false,soft=false,downward=false,trickRequested=false,fastAttack=true,velocity=null}={}){
 if(!Number.isFinite(height)||!Number.isFinite(depth))return null;
 const tempo=Number.isFinite(velocity)?swipeTempo(velocity):null;
 if(tempo){soft=tempo==='soft';fastAttack=tempo==='fast';}
 const highBH=highBackhandContact(lateral,height),downAttack=gesture==='smash'||downward,attackBH=highBH&&!soft&&fastAttack&&downAttack;
 const high=height>=1.85,low=height<1.52,near=Math.abs(depth)<2.30;
 const bh=backhand||gesture==='backhand'||lateral<-.45;
 let shot=gesture==='forehand'||gesture==='backhand'?'clear':gesture;
 // A slow downward touch is a checked drop, not a full-power smash.
 // The same downward motion on an unreachable overhead height becomes
 // a feasible defensive return, never a phantom downward smash.
 if(attackBH)return {shot:'smash',technique:'backhandSmash',label:'BH SMASH',...(trickRequested?{backhandPriority:true}:{})};
 if(highBH&&downAttack&&(soft||!fastAttack))return {shot:'drop',technique:'backhandDrop',label:'BH '+(height<1.75?'LOW ARM DROP':'OVERHEAD DROP')};
 if(tempo&&!trickRequested){
  // Vertical/side/diagonal inputs express intent, not a fixed shot.
  // High attacks only at overhead height; low strokes remain feasible.
  const touch=near&&height<1.75?'net':'drop';
  if(downAttack){shot=tempo==='fast'?(high?'smash':low?'clear':'drive'):tempo==='soft'?'drop':high?'drop':low?touch:'drive';}
  else if(gesture==='forehand'||gesture==='backhand'){
   shot=tempo==='soft'?(low&&!near?'clear':touch):gesture==='backhand'&&tempo==='fast'&&!high&&!low?'drive':'clear';
  }else if(gesture==='drive'){
   shot=tempo==='soft'?touch:low?'clear':'drive';
  }else if(gesture==='drop'||gesture==='net'){
   shot=tempo==='fast'?(high?'clear':low?'clear':'drive'):gesture==='net'?touch:'drop';
  }
 }else if(gesture==='smash'){
  if(soft)shot='drop';
  else if(!high)shot=low?'clear':'drive';
 }
 // A requested net shot from high/rear contact is a drop to the forecourt.
 if(shot==='net'&&(high||!near))shot='drop';
 let technique=shot,label=shot.toUpperCase();
 if(shot==='clear'){
  technique=bh?'backhand':'forehand';label=low?(bh?'BH LIFT':'FOREHAND LIFT'):(bh?'BH CLEAR':'CLEAR');
 }else if(shot==='drop'){
  technique=bh?'backhandDrop':'drop';
  label=(bh?'BH ':'')+(height<1.75?'LOW ARM DROP':'OVERHEAD DROP');
 }else if(shot==='smash'){
  technique=bh?'backhandSmash':jump?'jumpSmash':'smash';label=bh?'BH SMASH':jump?'JUMP SMASH':'SMASH';
 }else if(shot==='drive'){
  technique=bh?'backhandDrive':'drive';label=bh?'BH DRIVE':'DRIVE';
 }else if(shot==='net'){
  technique='net';label='NET SHOT';
 }
 return {shot,technique,label};
}
