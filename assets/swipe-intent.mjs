import {highBackhandContact} from '../server/match-rules.js?v=77';
// Interpret the gesture as intent, then resolve technique at the actual
// shuttle contact. Court coordinates are independent of the swipe aim.
// No implicit reach, movement, timing or advantage is granted here.
export function swipeSoftTouch({distance,travelMs,moves,width,height}){
 const edge=Math.min(width,height);
 // A pause after moving is not a slow stroke. Require intentional movement
 // across several events, and normalize speed for the viewport.
 return Number.isFinite(edge)&&edge>0&&moves>=3&&travelMs>=120&&distance<=edge*.26&&distance/(travelMs/1000)/edge<=.82;
}
export function resolveSwipeStroke(gesture,{height,depth,lateral=0,backhand=false,jump=false,soft=false,downward=false,trickRequested=false}={}){
 if(!Number.isFinite(height)||!Number.isFinite(depth))return null;
 const highBH=highBackhandContact(lateral,height),attackBH=highBH&&!soft&&!trickRequested&&(gesture==='smash'||downward);
 const high=height>=1.85,low=height<1.52,near=Math.abs(depth)<2.30;
 const bh=backhand||gesture==='backhand'||lateral<-.45;
 let shot=gesture==='forehand'||gesture==='backhand'?'clear':gesture;
 // A slow downward touch is a checked drop, not a full-power smash.
 // The same downward motion on an unreachable overhead height becomes
 // a feasible defensive return, never a phantom downward smash.
 if(attackBH)return {shot:'smash',technique:'backhandSmash',label:'BH SMASH'};
 if(gesture==='smash'){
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
