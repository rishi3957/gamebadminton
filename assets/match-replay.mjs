/* Match archive: every scored rally, interpolated at a lower sample rate
   than the live last-point ring. Adaptive thinning retains every point,
   exact endpoints and (where possible) stroke anchors, not only recent play. */
export const MATCH_REPLAY_FRAME_BUDGET=12000;
export const MATCH_REPLAY_SAMPLE_MS=50;
export class MatchReplayArchive{
 constructor(budget=MATCH_REPLAY_FRAME_BUDGET){this.budget=Math.max(24,budget);this.reset();}
 reset(){this.clips=[];this.pending=[];this.sampleMs=MATCH_REPLAY_SAMPLE_MS;this.frameCount=0;this.anchors=true;}
 push(item){
  if(!Number.isFinite(item?.t))return;
  const previous=this.pending.at(-1);
  if(previous&&item.t<previous.t)return;
  if(previous?.t===item.t){
   if(item.final||item.anchor&&!previous.anchor)this.pending[this.pending.length-1]=item;
  }else if(!previous||item.final||item.anchor&&this.anchors||item.t-previous.t>=this.sampleMs-.01){
   this.pending.push(item);this.frameCount++;
  }
  if(item.final){
   const meta=item.point||{},frame=item.frame;
   this.clips.push({frames:this.pending,number:meta.number??this.clips.length+1,game:meta.game??frame.gameNumber??1,points:[...(meta.points||frame.points)],winner:meta.winner??null,reason:meta.reason||'',winning:!!meta.matchComplete,rally:frame.rally,mode:frame.mode});
   this.pending=[];
  }
  if(this.frameCount>this.budget)this.compact();
 }
 compact(){
  // A legal match has at most 177 scored points. A first/final pair per
  // clip is always affordable even if an extreme match needs thinning.
  while(this.frameCount>this.budget){
   this.sampleMs*=1.5;
   let count=0;
   const thin=frames=>{
    let kept=[];
    for(let i=0;i<frames.length;i++){
     const f=frames[i];
     if(i===0||i===frames.length-1||this.anchors&&f.anchor||f.t-kept.at(-1).t>=this.sampleMs-.01)kept.push(f);
    }
    count+=kept.length;return kept;
   };
   for(const clip of this.clips)clip.frames=thin(clip.frames);
   this.pending=thin(this.pending);
   if(count>=this.frameCount){
    this.frameCount=count;
    if(this.anchors){this.anchors=false;continue;}
    const minimum=this.clips.reduce((n,c)=>n+Math.min(2,c.frames.length),Math.min(2,this.pending.length));
    // Never discard a clip solely to meet an artificially tiny test budget.
    if(count<=minimum)break;
    continue;
   }
   this.frameCount=count;
  }
 }
 discardPending(){this.frameCount-=this.pending.length;this.pending=[];}
 get winning(){return this.clips.findLast(c=>c.winning)||null;}
}
export function replayTimeline(clips,{holdMs=0}={}){
 let duration=0;
 const segments=clips.filter(c=>c.frames.length).map(clip=>{
  const actual=clip.frames.at(-1).t-clip.frames[0].t;
  const span=Math.max(500,actual+holdMs),start=duration;
  duration+=span;
  return {clip,start,end:duration,actual};
 });
 return {segments,duration};
}
export function timelineSample(timeline,ms){
 const segs=timeline?.segments;if(!segs?.length)return null;
 const at=Math.max(0,Math.min(timeline.duration,Number.isFinite(ms)?ms:0));
 let lo=0,hi=segs.length-1;
 while(lo<hi){const mid=(lo+hi+1)>>1;if(segs[mid].start<=at)lo=mid;else hi=mid-1;}
 const segment=segs[lo],local=Math.min(segment.actual,at-segment.start);
 return {segment,local,index:lo,at};
}
