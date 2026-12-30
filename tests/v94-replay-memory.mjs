import assert from 'node:assert/strict';
import {MatchReplayArchive,estimateReplayFrameBytes,MATCH_REPLAY_BYTE_BUDGET} from '../assets/match-replay.mjs';
const budget=4*1024*1024,archive=new MatchReplayArchive(12000,budget),points=95;
let tick=0,previousPeak=0;
for(let point=1;point<=points;point++){
 for(let i=0;i<100;i++){
  const t=tick+=1000/60,final=i===99;
  const item={t,anchor:i===0||i%22===0,final,point:{number:point,game:1,points:[point,0],winner:0,matchComplete:point===points},frame:{mode:'doubles',actors:[{},{},{},{}],rally:4,points:[point,0]},visual:{actors:Array.from({length:4},()=>({group:{},racketHand:{},handShape:[0,0],boneData:new Float32Array(60*7),...(i%8===0?{ribbon:{p:new Float32Array(24*6),c:new Float32Array(24*8)}}:{})}))}};
  assert.ok(estimateReplayFrameBytes(item)>8000);
  archive.push(item);previousPeak=Math.max(previousPeak,archive.estimatedBytes);assert.ok(archive.estimatedBytes<=budget);
 }
}
assert.equal(archive.clips.length,points);assert.equal(archive.winning.number,points);
for(const c of archive.clips){assert.ok(c.frames.length>=2);assert.ok(c.frames[0].anchor);assert.ok(c.frames.at(-1).final);assert.equal(c.frames.at(-1).point.number,c.number);}
assert.ok(archive.frameCount<points*100/3);assert.ok(archive.sampleMs>50);
const measured=archive.clips.reduce((n,c)=>n+c.frames.reduce((x,f)=>x+estimateReplayFrameBytes(f),0),0);assert.equal(archive.estimatedBytes,measured);
archive.reset();assert.equal(archive.estimatedBytes,0);assert.equal(archive.frameCount,0);
assert.ok(MATCH_REPLAY_BYTE_BUDGET===48*1024*1024);
console.log('V94 ARCHIVE MEMORY PASS',JSON.stringify({points,peakBytes:previousPeak,budget}));
