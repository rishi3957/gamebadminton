/* Bounded, timestamp-ordered instant replay. O(1) appends; no shift or
   cloning of the whole rally during play. Snapshots are owned by recorder. */
export const REPLAY_MAX_FRAMES=1801; // thirty seconds + one endpoint at 60Hz
export class ReplayRing {
 constructor(capacity=REPLAY_MAX_FRAMES){this.capacity=Math.max(2,Math.trunc(capacity));this.frames=new Array(this.capacity);this.head=0;this.length=0;}
 clear(){this.frames.fill(undefined);this.head=0;this.length=0;}
 at(i){if(i<0)i+=this.length;return i>=0&&i<this.length?this.frames[(this.head+i)%this.capacity]:undefined;}
 push(item){
  if(!Number.isFinite(item?.t))return false;
  const last=this.at(-1);
  if(last&&item.t<last.t)return false;
  if(last&&item.t===last.t){
   // Keep the exact launch/impact pose when the post-step sample has
   // identical time; the terminal point always owns its final timestamp.
   if(item.final||!last.anchor&&item.anchor)this.frames[(this.head+this.length-1)%this.capacity]=item;
   return true;
  }
  if(this.length<this.capacity){this.frames[(this.head+this.length)%this.capacity]=item;this.length++;}
  else{this.frames[this.head]=item;this.head=(this.head+1)%this.capacity;}
  return true;
 }
 toArray(){return Array.from({length:this.length},(_,i)=>this.at(i));}
}
export function replayTimeSample(frames,ms){
 if(!frames?.length)return null;
 const first=frames[0].t,end=frames.at(-1).t,at=Math.max(first,Math.min(end,Number.isFinite(ms)?ms:first));
 let lo=0,hi=frames.length-1;
 while(lo<hi){const mid=(lo+hi+1)>>1;if(frames[mid].t<=at)lo=mid;else hi=mid-1;}
 const index=lo,a=frames[index],b=frames[Math.min(index+1,frames.length-1)],alpha=b.t>a.t?(at-a.t)/(b.t-a.t):0;
 return {index,a,b,alpha,at,duration:end-first};
}
