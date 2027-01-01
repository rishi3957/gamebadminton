// A 120 Hz screen must not make the game submit duplicate frames. Keep
// phase-locked deadlines, but discard missed deadlines instead of bursting
// multiple renders on adjacent refreshes after a stall.
export function createFramePacer(){
 let next=null,last=null,rate=null;
 return {reset(){next=last=rate=null;},due(now,hz){
  const period=1000/hz,tolerance=.6;
  if(rate!==hz||next===null||now<last){rate=hz;last=now;next=now+period;return true;}
  if(now+tolerance<next||now-last<period*.55)return false;
  const missed=Math.max(1,Math.floor((now+tolerance-next)/period)+1);
  next+=missed*period;last=now;return true;
 }};
}
// Midrange Android hardware should target a true 60 Hz gameplay presentation.
// 30 Hz remains intentional for budget devices or a user comparison override.
export function frameTarget({android,constrained,requested}){
 return requested===30||android&&constrained?30:60;
}
