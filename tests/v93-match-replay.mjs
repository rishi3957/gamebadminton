import assert from 'node:assert/strict';
import {MatchReplayArchive,replayTimeline,timelineSample} from '../assets/match-replay.mjs';
const a=new MatchReplayArchive(160);
let t=0;
for(let point=1;point<=14;point++){
 const game=point>7?2:1,score=[0,(point-1)%7+1];
 const first=t;
 for(let i=0;i<2300;i++){a.push({t:t++,frame:{mode:'singles',gameNumber:game,points:score,rally:8},anchor:i%250===0});}
 a.push({t:t++,frame:{mode:'singles',gameNumber:game,points:score,rally:8},final:true,point:{number:point,game,points:score,winner:1,matchComplete:point===14}});
 assert.equal(a.clips.at(-1).frames[0].t,first);
 assert.equal(a.clips.at(-1).frames.at(-1).t,t-1);
 t+=5000;
}
assert.equal(a.clips.length,14);assert.equal(a.winning.number,14);assert.ok(a.frameCount<=a.budget);
for(const c of a.clips){assert.ok(c.frames.length>=2);assert.equal(c.frames.at(-1).final,true);}
const tl=replayTimeline(a.clips,{holdMs:350});
assert.equal(timelineSample(tl,0).segment.clip.number,1);
assert.equal(timelineSample(tl,tl.duration).segment.clip.number,14);
const first=tl.segments[0],second=tl.segments[1];
assert.equal(timelineSample(tl,second.start-.001).segment.clip.number,1);
assert.equal(timelineSample(tl,second.start).segment.clip.number,2);
assert.equal(timelineSample(tl,first.end-1).local,first.actual);
a.reset();assert.equal(a.clips.length,0);assert.equal(a.frameCount,0);
a.push({t:100,final:true,point:{number:1,reason:'SERVICE TIMEOUT',winner:1,matchComplete:true},frame:{mode:'singles',gameNumber:1,points:[0,1],rally:0}});
assert.equal(a.winning.frames.length,1);assert.equal(replayTimeline(a.clips).duration,500);
console.log('MATCH REPLAY ARCHIVE PASS: full long rallies, adaptive budget, game chapters, exact endpoints, point cuts, timeout, reset');
