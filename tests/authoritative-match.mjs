import assert from 'node:assert/strict';
import {AuthoritativeMatch,replayAuthoritativeMatch} from '../server/authoritative-match.mjs';
import {servicePositionLegal} from '../server/match-rules.js';
// All controls are submitted to the independent simulator. No caller writes
// score, position, flight, RNG state or ticks. No network/rank claims.
function drive(match){
 const seq=Array(4).fill(0),shots=new Set(),served=new Set();
 const count=match.mode==='doubles'?4:2;let steps=0;
 for(;steps<65000&&match.phase!=='result';steps++){
  const s=match.snapshot(),sum=s.points[0]+s.points[1],token=s.gameNumber+':'+sum+':'+s.rally;
  if(s.phase==='ready'&&!served.has(token)){served.add(token);match.accept(s.serverSlot,{seq:++seq[s.serverSlot],action:'shot',shot:sum%2?'drop':'clear',power:.58});}
  if(steps%6===0){
   for(let slot=0;slot<count;slot++){
    const a=s.actors[slot],side=slot%2===0?1:-1;
    let dx=0,dz=0;
    if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible){
     dx=s.marker.x-a.x;dz=s.marker.z-a.z;
     const d=Math.hypot(dx,dz);if(d<.20)dx=dz=0;else{const k=Math.min(1,d/.32);dx=dx/d*k;dz=dz/d*k;}
    }
    match.accept(slot,{seq:++seq[slot],moveX:dx*side,moveZ:dz*side});
    if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible&&s.rally<3+sum%3&&!shots.has(token)){
     shots.add(token);match.accept(slot,{seq:++seq[slot],action:'shot',shot:'clear',power:.63});
    }
   }
  }
  match.step();
 }
 assert.ok(steps<65000,'full authoritative match completed');
 const end=match.snapshot();assert.equal(end.phase,'result');
 assert.ok(end.actors.slice(0,count).some(p=>p.hits>0),'actual contact returns');
 return end;
}
for(const mode of ['singles','doubles']){
 const match=new AuthoritativeMatch({seed:823,mode,target:7,games:1});
 const end=drive(match),record=await match.finalize(),replay=await replayAuthoritativeMatch(record.replay);
 assert.equal(record.digest,replay.digest);assert.deepEqual(record.gameScores,replay.gameScores);assert.equal(record.winningSide,replay.winningSide);
 console.log('INDEPENDENT REFEREE MATCH PASS',{mode,score:end.points,ticks:end.tick,hits:end.actors.filter(a=>a.visible).map(a=>a.hits),events:record.replay.events.length,digest:record.digest.slice(0,12)});
}
const serve=new AuthoritativeMatch({seed:24,target:7});let seq=0;
assert.throws(()=>serve.accept(3,{seq:1,action:'shot',shot:'clear',power:.6}),/slot/);
assert.throws(()=>serve.accept(0,{seq:1,assist:true,moveX:0,moveZ:0}),/disabled/);
serve.accept(1,{seq:1,action:'shot',shot:'smash',power:.6});serve.step();assert.equal(serve.phase,'ready','receiver cannot serve');
for(let t=0;t<60;t++){if(t%6===0)serve.accept(0,{seq:++seq,moveX:-1,moveZ:0});serve.step();}
assert.equal(servicePositionLegal({...serve.snapshot().actors[0],side:1},0,'singles'),true,'held wrong-side movement clamps to service court');
serve.accept(0,{seq:++seq,action:'shot',shot:'clear',power:.6});serve.step();
assert.deepEqual(serve.points,[0,0]);assert.equal(serve.phase,'flight');
assert.throws(()=>serve.accept(0,{seq,moveX:0,moveZ:0}),/sequence/);
assert.throws(()=>serve.accept(0,{seq:++seq,moveX:2,moveZ:0}),/bounds/);
console.log('REFEREE REJECTS WRONG SERVER, ILLEGAL SERVICE MOVEMENT, ASSIST, FORGED SLOT, SEQUENCE, MOVEMENT');

// Isolated exhausted-contact fixture for the independent referee prototype.
// This sets synthetic contact coordinates/energy, not an accepted network event.
for(const mode of ['singles','doubles'])for(const from of [0,1]){
 const match=new AuthoritativeMatch({seed:321,mode,target:21,games:1});
 const athlete=match.actors[from],side=athlete.side;athlete.energy=0;
 match.shuttle={x:.4*side,y:1.5,z:1.1*side};
 match.launch(athlete,'net',false,1,.06,'net');
 assert.equal(match.flight.from,from);
 assert(match.flight.b.z*side>0,'same-half landing fixture');
 for(let i=0;i<300&&match.phase==='flight';i++)match.step();
 assert.equal(match.phase,'point');
 assert.equal(match.points[from],0);
 assert.equal(match.points[1-from],1);
 assert.match(match.message,/NET FAULT/);
}
console.log('AUTHORITATIVE OWN HALF NET FAULT PASS: both sides and both formats');
