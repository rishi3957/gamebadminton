// A 120 Hz screen must not make the game submit duplicate frames. Keep
// phase-locked deadlines, but discard missed deadlines instead of bursting
// multiple renders on adjacent refreshes after a stall.
export function createFramePacer(){
 let next=null,last=null,rate=null,callbackAt=null,callbackPeriod=null;
 return {reset(){next=last=rate=callbackAt=callbackPeriod=null;},due(now,hz){
  const period=1000/hz,tolerance=1.4;
  if(rate!==hz||next===null||now<last){rate=hz;last=callbackAt=now;callbackPeriod=null;next=now+period;return true;}
  const delta=now-callbackAt;callbackAt=now;
  // Native 60 Hz browsers can report slightly early RAF timestamps after
  // a compositor stall. Near the target cadence, accept each native
  // callback instead of losing an entire refresh to a sub-ms deadline.
  // Higher-refresh displays retain the original phase-locked divider.
  if(delta>4&&delta<45&&(callbackPeriod===null||delta<callbackPeriod*1.8))
   callbackPeriod=callbackPeriod===null?delta:callbackPeriod*.82+delta*.18;
  if(callbackPeriod!==null&&Math.abs(callbackPeriod-period)<period*.18&&now-last>=period*.58){
   next=now+period;last=now;return true;
  }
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
