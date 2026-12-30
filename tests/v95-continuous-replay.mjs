import assert from 'node:assert/strict';
import {MatchReplayArchive,continuousReplayTimeline,continuousGapAt,continuousGapBetween,replayTimeline,timelineSample,estimateReplayFrameBytes} from '../assets/match-replay.mjs';
import {replayTimeSample} from '../assets/replay-buffer.mjs';
const archive=new MatchReplayArchive(120,4*1024*1024);
const item=(t,number,phase,points,extra={})=>({t,frame:{mode:'singles',gameNumber:1,phase,points,rally:phase==='flight'?2:0,actors:[]},...extra,...(extra.final?{point:{number,game:1,points,winner:1,matchComplete:number===3}}:{})});
for(let n=1;n<=3;n++){
 const begin=(n-1)*3000+100;
 for(let t=begin;t<begin+1200;t+=100)archive.push(item(t,n,t===begin?'point':'ready',[0,n-1],{timelineOnly:true,anchor:t===begin||t===begin+100}));
 for(let t=begin+1200;t<begin+2800;t+=50)archive.push(item(t,n,'flight',[0,n-1],{anchor:t===begin+1200}));
 archive.push(item(begin+2800,n,'point',[0,n],{final:true}));
}
assert.equal(archive.clips.length,3);assert.equal(archive.winning.number,3);
const timeline=continuousReplayTimeline(archive.clips,archive.gaps);
assert.equal(timeline.origin,100);assert.equal(timeline.duration,8800);
assert.ok(timeline.duration>replayTimeline(archive.clips).duration);
assert.equal(timeline.segments.length,3);assert.equal(timelineSample(timeline,0).segment.clip.number,1);
assert.equal(timelineSample(timeline,timeline.duration).segment.clip.number,3);
const breakSample=replayTimeSample(timeline.frames,3200);
assert.equal(breakSample.a.frame.phase,'ready');assert.deepEqual(breakSample.a.frame.points,[0,1]);
for(const c of archive.clips){assert.equal(c.frames[0].frame.phase,'flight');assert.ok(c.leadIn.length>0);assert.ok(c.frames.at(-1).final);}
const unique=new Set(archive.clips.flatMap(c=>[...c.leadIn,...c.frames]));assert.equal(unique.size,archive.frameCount);assert.ok(timeline.frames.every(f=>unique.has(f)));
assert.equal(archive.estimatedBytes,[...unique].reduce((n,f)=>n+estimateReplayFrameBytes(f),0));
archive.markGap(3300,3900);const partial=continuousReplayTimeline(archive.clips,archive.gaps);assert.equal(continuousGapAt(partial,3500),true);assert.equal(continuousGapAt(partial,3900),false);assert.equal(continuousGapBetween(partial,3200,4000),true);assert.equal(continuousGapBetween(partial,3900,4000),false);assert.ok(archive.partial);
const count=archive.frameCount;archive.push(item(9200,4,'ready',[0,3],{timelineOnly:true}));archive.push(item(9300,4,'flight',[0,3]));archive.discardPending();assert.equal(archive.frameCount,count);
assert.equal(archive.pendingLead.length,0);assert.equal(archive.pending.length,0);
console.log('V95 CONTINUOUS REPLAY PASS: actual time, phase/score, shared frames, isolated points, marked gaps');
