/* Match archive: every scored rally, interpolated at a lower sample rate
   than the live last-point ring. Adaptive thinning retains every point,
   exact endpoints and (where possible) stroke anchors, not only recent play. */
export const MATCH_REPLAY_FRAME_BUDGET=12000;
export const MATCH_REPLAY_SAMPLE_MS=50;
export const MATCH_REPLAY_BREAK_SAMPLE_MS=100;
// Native doubles and racket ribbons vary dramatically in memory per
// frame. Keep a conservative retained-size envelope as well as count;
// every point's endpoints remain even when old visuals are downsampled.
export const MATCH_REPLAY_BYTE_BUDGET=48*1024*1024;
export function estimateReplayFrameBytes(item){
 const actors=item?.frame?.actors||[],visual=item?.visual;
 let bytes=512+actors.length*96;
 if(!visual)return bytes;
 bytes+=384;
 for(const a of visual.actors||[]){
  bytes+=448; // root, shadow, quaternion, object/array storage
  if(a.group)bytes+=160;if(a.racketHand)bytes+=160;if(a.handShape)bytes+=64;
  bytes+=a.boneData?.byteLength||0;
  if(a.bones)bytes+=Object.keys(a.bones).length*176;
  if(a.ribbon)bytes+=128+(a.ribbon.p?.byteLength||0)+(a.ribbon.c?.byteLength||0);
 }
 return bytes;
}
export class MatchReplayArchive{
 constructor(budget=MATCH_REPLAY_FRAME_BUDGET,byteBudget=MATCH_REPLAY_BYTE_BUDGET){this.budget=Math.max(24,budget);this.byteBudget=Math.max(65536,byteBudget);this.reset();}
 reset(){this.clips=[];this.pending=[];this.pendingLead=[];this.gaps=[];this.gapStart=null;this.partial=false;this.sampleMs=MATCH_REPLAY_SAMPLE_MS;this.frameCount=0;this.estimatedBytes=0;this.anchors=true;}
 push(item){
  if(!Number.isFinite(item?.t))return;
  const terminal=this.clips.at(-1)?.frames.at(-1),target=item.timelineOnly&&!item.final?this.pendingLead:this.pending;
  const previous=target.at(-1),latest=this.pending.at(-1)??this.pendingLead.at(-1)??terminal;
  if(latest&&item.t<latest.t||!previous&&terminal&&item.t<=terminal.t)return;
  // Resume a partial recording at its actual next observed timestamp,
  // not a fabricated bridge across missing packets or an unrecorded rally.
  if(this.gapStart!==null){this.markGap(this.gapStart,item.t);this.gapStart=null;}
  const interval=item.timelineOnly?Math.max(MATCH_REPLAY_BREAK_SAMPLE_MS,this.sampleMs):this.sampleMs;
  if(previous?.t===item.t){
   if(item.final||item.anchor&&!previous.anchor){target[target.length-1]=item;this.estimatedBytes+=estimateReplayFrameBytes(item)-estimateReplayFrameBytes(previous);}
  }else if(!previous||item.final||item.anchor&&(this.anchors||item.timelineOnly)||item.t-previous.t>=interval-.01){
   target.push(item);this.frameCount++;this.estimatedBytes+=estimateReplayFrameBytes(item);
  }
  if(item.final){
   const meta=item.point||{},frame=item.frame;
   this.clips.push({frames:this.pending,leadIn:this.pendingLead,number:meta.number??this.clips.length+1,game:meta.game??frame.gameNumber??1,points:[...(meta.points||frame.points)],winner:meta.winner??null,reason:meta.reason||'',winning:!!meta.matchComplete,rally:frame.rally,mode:frame.mode});
   this.pending=[];this.pendingLead=[];
  }
  if(this.overBudget())this.compact();
 }
 markGap(from=null,to=null){
  this.partial=true;
  const last=this.clips.at(-1)?.frames.at(-1)?.t??0;
  const start=Number.isFinite(from)?from:last;
  if(!Number.isFinite(to)){this.gapStart=start;return;}
  if(to<=start)return;
  const previous=this.gaps.at(-1);
  if(previous&&start<=previous.to){previous.from=Math.min(previous.from,start);previous.to=Math.max(previous.to,to);}
  else this.gaps.push({from:start,to});
  // A long reconnect-heavy session cannot grow unbounded diagnostic
  // intervals; coalesce the oldest pair when the bounded list fills.
  if(this.gaps.length>256){const first=this.gaps.shift();this.gaps[0].from=first.from;}
 }
 overBudget(){return this.frameCount>this.budget||this.estimatedBytes>this.byteBudget;}
 compact(){
  // A legal match has at most 177 scored points. A first/final pair per
  // clip is always affordable even if an extreme match needs thinning.
  while(this.overBudget()){
   this.sampleMs*=1.5;
   let count=0,bytes=0;
   const thin=(frames,lead=false)=>{
    let kept=[];
    for(let i=0;i<frames.length;i++){
     const f=frames[i];
     if(i===0||i===frames.length-1||f.anchor&&(this.anchors||lead)||f.t-kept.at(-1).t>=Math.max(lead?MATCH_REPLAY_BREAK_SAMPLE_MS:0,this.sampleMs)-.01)kept.push(f);
    }
    count+=kept.length;for(const f of kept)bytes+=estimateReplayFrameBytes(f);return kept;
   };
   for(const clip of this.clips){clip.frames=thin(clip.frames);clip.leadIn=thin(clip.leadIn||[],true);}
   this.pending=thin(this.pending);this.pendingLead=thin(this.pendingLead,true);
   if(count>=this.frameCount){
    this.frameCount=count;this.estimatedBytes=bytes;
    if(this.anchors){this.anchors=false;continue;}
    const minLead=frames=>frames.reduce((n,f,i)=>n+(i===0||i===frames.length-1||f.anchor?1:0),0);
    const minimum=this.clips.reduce((n,c)=>n+Math.min(2,c.frames.length)+minLead(c.leadIn),Math.min(2,this.pending.length)+minLead(this.pendingLead));
    // Never discard a clip solely to meet an artificially tiny test budget.
    if(count<=minimum)break;
    continue;
   }
   this.frameCount=count;this.estimatedBytes=bytes;
  }
 }
 discardPending(){this.markGap();this.frameCount-=this.pending.length+this.pendingLead.length;for(const f of [...this.pendingLead,...this.pending])this.estimatedBytes-=estimateReplayFrameBytes(f);this.pending=[];this.pendingLead=[];}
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

// Whole-match transport uses actual simulation timestamps, including the
// recorded serve-ready, point, interval and recovery times. All entries
// reference the same archive objects used by the isolated point clips.
export function continuousReplayTimeline(clips,gaps=[]){
 const frames=[],segments=[];
 for(const clip of clips){
  if(!clip.frames.length)continue;
  const samples=[...(clip.leadIn||[]),...clip.frames];
  let entry=null;
  for(const f of samples){
   const previous=frames.at(-1);if(previous&&f.t<previous.t)continue;
   if(previous?.t===f.t){if(f.final||f.anchor&&!previous.anchor)frames[frames.length-1]=f;}
   else frames.push(f);
   if(entry===null)entry=f.t;
  }
  if(entry!==null)segments.push({clip,absoluteStart:entry,absoluteEnd:clip.frames.at(-1).t});
 }
 if(!frames.length)return {segments:[],frames:[],duration:0,origin:0,continuous:true,gaps:[]};
 const origin=frames[0].t,duration=frames.at(-1).t-origin;
 for(let i=0;i<segments.length;i++){
  const s=segments[i];s.start=s.absoluteStart-origin;s.end=i+1<segments.length?segments[i+1].absoluteStart-origin:duration;s.actual=s.end-s.start;
 }
 return {segments,frames,origin,duration,continuous:true,gaps:gaps.map(g=>({...g}))};
}
export function continuousGapAt(timeline,absoluteTime){
 return !!timeline?.continuous&&timeline.gaps.some(g=>absoluteTime>g.from&&absoluteTime<g.to);
}

export function continuousGapBetween(timeline,from,to){
 return !!timeline?.continuous&&timeline.gaps.some(g=>from<g.to&&to>g.from);
}
