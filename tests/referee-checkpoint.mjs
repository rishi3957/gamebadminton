import assert from 'node:assert/strict';
import {AuthoritativeMatch,replayAuthoritativeMatch} from '../server/authoritative-match.mjs';
const match=new AuthoritativeMatch({seed:823,mode:'singles',target:7});
let restored=null,prefix=[],seq=[0,0],served='',shot='';
const comparable=s=>JSON.stringify({tick:s.tick,phase:s.phase,points:s.points,gameScores:s.gameScores,shuttle:s.shuttle,actors:s.actors,serverSlot:s.serverSlot,receiverSlot:s.receiverSlot,marker:s.marker});
const input=(slot,p)=>{const e={...p,seq:++seq[slot]};match.accept(slot,e);if(restored)restored.accept(slot,e);};
for(let i=0;i<30000&&match.phase!=='result';i++){
 const s=match.snapshot(),sum=s.points[0]+s.points[1],token=s.gameNumber+':'+sum+':'+s.rally;
 if(s.phase==='ready'&&served!==token){served=token;input(s.serverSlot,{action:'shot',shot:sum%2?'drop':'clear',power:.58});}
 if(i%6===0){
  for(let slot=0;slot<2;slot++){const a=s.actors[slot],side=slot%2===0?1:-1;let dx=0,dz=0;
   if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible){dx=s.marker.x-a.x;dz=s.marker.z-a.z;const d=Math.hypot(dx,dz);if(d<.20)dx=dz=0;else{dx/=d;dz/=d;}}
   input(slot,{moveX:dx*side,moveZ:dz*side});
   if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible&&s.rally<3+sum%3&&shot!==token){shot=token;input(slot,{action:'shot',shot:'clear',power:.63});}
  }
 }
 if(i===180){prefix=match.ledger.events.slice();const state=JSON.parse(JSON.stringify(match.checkpoint()));assert.ok(state.ledger.eventCount===prefix.length&&!state.ledger.events);restored=AuthoritativeMatch.restore(state);}
 match.step();if(restored){restored.step();assert.equal(comparable(match.snapshot()),comparable(restored.snapshot()),'checkpoint divergence at '+i);}
}
assert.ok(restored&&match.phase==='result'&&restored.phase==='result');
await assert.rejects(()=>restored.finalize(),/Missing trusted event prefix/);
const first=await match.finalize(),second=await restored.finalize(prefix);assert.equal(first.digest,second.digest);assert.deepEqual(first.gameScores,second.gameScores);
assert.equal((await replayAuthoritativeMatch(second.replay)).digest,first.digest);
console.log('COMPACT REFEREE CHECKPOINT PASS',{score:first.gameScores,priorEvents:prefix.length,finalEvents:second.replay.events.length,digest:first.digest.slice(0,12)});
