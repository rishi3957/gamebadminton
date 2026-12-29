import assert from 'node:assert/strict';
import fs from 'node:fs';
import {scoreCallTokens,acceptScorePoint} from '../arena-score-speech.mjs';
import {isGameWon} from '../server/match-rules.js';
const point=(points,winner,previousServer,extra={})=>({mode:'singles',matchId:'m',gameNumber:1,points,winner,previousServer,servingSide:winner,...extra});
assert.deepEqual(scoreCallTokens(point([1,0],0,0)),['n1','n0']);
assert.deepEqual(scoreCallTokens(point([1,2],1,0)),['service','n2','n1']);
assert.deepEqual(scoreCallTokens(point([1,1],0,1)),['service','tie1']);
assert.deepEqual(scoreCallTokens(point([20,20],1,0)),['service','tie20']);
assert.deepEqual(scoreCallTokens(point([21,20],0,1,{gamePoint:true})),['service','n21','n20','gamePoint']);
assert.deepEqual(scoreCallTokens(point([11,5],0,0,{interval:true})),['n11','n5','interval']);
assert.deepEqual(scoreCallTokens(point([7,11],1,1,{interval:true,changeEnds:true})),['n11','n7','changeEnds']);
assert.deepEqual(scoreCallTokens(point([20,19],0,0,{gamePoint:true,matchPoint:true})),['n20','n19','matchPoint']);
assert.deepEqual(scoreCallTokens(point([29,30],1,0,{gameComplete:true,matchComplete:true})),['rivalMatch','n30','n29']);
assert.deepEqual(scoreCallTokens(point([21,18],0,1,{gameComplete:true})),['yourGame','n21','n18']);
assert.deepEqual(scoreCallTokens(point([1,0],0,0,{mode:'practice'})),[]);
assert.deepEqual(scoreCallTokens(point([1,0],0,0,{servingSide:1})),[]);
const state={matchId:'m',gameNumber:0,total:0};assert.equal(acceptScorePoint(state,point([1,0],0,0)),true);assert.equal(acceptScorePoint(state,point([1,0],0,0)),false);
assert.equal(acceptScorePoint(state,point([1,1],1,0)),true);assert.equal(acceptScorePoint(state,point([1,0],0,0)),false);
assert.equal(acceptScorePoint(state,point([1,0],0,0,{gameNumber:2})),true);assert.equal(acceptScorePoint(state,point([21,19],0,0)),false);assert.equal(acceptScorePoint(state,point([2,0],0,0,{gameNumber:2,matchId:'old'})),false);
const m=JSON.parse(fs.readFileSync(new URL('../assets/umpire-score-bank.json',import.meta.url))),wav=fs.readFileSync(new URL('../assets/umpire-score-bank.wav',import.meta.url));
assert.equal(m.version,1);assert.equal(m.sampleRate,16000);assert.equal(wav.subarray(0,4).toString(),'RIFF');assert.equal(wav.subarray(8,12).toString(),'WAVE');assert.equal(wav.readUInt16LE(22),1);assert.equal(wav.readUInt32LE(24),16000);assert.equal(wav.readUInt16LE(34),16);assert.equal(wav.length,44+m.frames*2);assert.equal(Object.keys(m.clips).length,71);assert.ok(wav.length<2300000);
for(const [k,c] of Object.entries(m.clips)){assert.ok(c.frames>1600&&c.start>=0&&c.start+c.frames<=m.frames,k);let peak=0;for(let j=c.start;j<c.start+c.frames;j++)peak=Math.max(peak,Math.abs(wav.readInt16LE(44+j*2)));assert.ok(peak>4000&&peak<24000,k+' bounded audible PCM');}
let cases=0;
for(const target of [7,15,21])for(let i=0;i<=30;i++)for(let j=0;j<=30;j++)for(const winner of [0,1]){const points=[i,j];if(!points[winner])continue;const before=points.slice();before[winner]--;if(isGameWon(before,0,target)||isGameWon(before,1,target))continue;const next=points.slice();next[winner]++;const gameComplete=isGameWon(points,winner,target),gamePoint=!gameComplete&&isGameWon(next,winner,target);for(const token of scoreCallTokens(point(points,winner,1-winner,{gameComplete,gamePoint,interval:target===21&&points[winner]===11})))assert.ok(m.clips[token],token);cases++;}
console.log('UMPIRE SCORE SPEECH PASS',JSON.stringify({cases,clips:Object.keys(m.clips).length,bytes:wav.length,seconds:m.frames/m.sampleRate,monotonicDedupe:true}));
