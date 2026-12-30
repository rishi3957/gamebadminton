import fs from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {ac as Match,M as Rules,ah as Predictor} from '../assets/reference-engine/rules-B5RZs2I4.js';
const source=fs.readFileSync(new URL('../assets/reference-engine/rules-B5RZs2I4.js',import.meta.url));
assert.equal(createHash('sha256').update(source).digest('hex'),'6819013b0c6775caeacafea5371ad5d5bfc039a4e4657c2a7f4f16bce5aa5e16','simulation source byte-identical');
assert.deepEqual(Rules,{POINTS_TO_WIN:15,SERVE_CLOCK_SECONDS:12,SERVE_CLOCK_WARN_SECONDS:5,MAX_POINTS:21,GAMES_TO_WIN_MATCH:2,INTERVAL_POINT:8});
const config=(id,side,slotIndex,isAI)=>({id,name:id,side,slotIndex,isAI,difficulty:'club',loadout:{displayName:id,jerseyColor:'#1646b8',shortsColor:'#18181b',shoeColor:'#f8fafc',racketId:'aero-club'}});
const input=(shotRequest=null,seq=1)=>({moveX:0,moveZ:0,aimX:0,aimZ:4,lookYaw:0,lookPitch:-.31,shotRequest,shotCharge:.45,seq});
for(const format of ['1v1','2v2']){
 const players=[config('you','A',0,false),config('rival','B',0,true)];if(format==='2v2')players.push(config('partner','A',1,true),config('rival2','B',1,true));
 const m=new Match(format,players,1);for(let i=0;i<40;i++)m.step(1/60);assert.equal(m.phase,'pre_serve');
 m.setPlayerInput('you',input('serve_flick'));m.step(1/60);assert.equal(m.phase,'serve_flight');assert.equal(m.shuttle.lastShotType,'serve_flick');assert.ok(Math.hypot(m.shuttle.vel.x,m.shuttle.vel.y,m.shuttle.vel.z)>10);
 const p=new Predictor().predict(m.shuttle,.2,4.5);assert.ok(p.landingTime>0&&Number.isFinite(p.landingPos.z));
 let points=0,steps=0;while(m.phase!=='match_over'&&steps++<160000){m.step(1/60);const s=m.getSnapshot();points=Math.max(points,s.score.pointsA+s.score.pointsB);assert.ok(Number.isFinite(s.shuttle.pos.y));}
 assert.equal(m.phase,'match_over');assert.equal(m.score.gamesA+m.score.gamesB,1);const g=m.score.gameHistory[0];assert.ok(Math.max(g.a,g.b)>=15&&Math.max(g.a,g.b)<=21);
 console.log('EXACT RULES MATCH PASS',format,{points,steps,game:g,winning:m.score.gamesA>m.score.gamesB?'A':'B'});
}
