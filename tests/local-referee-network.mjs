/* Actual independent WebSocket clients to a trusted loopback server.
 * Accelerated 4ms wall tick only for bounded prototype verification. */
import assert from 'node:assert/strict';
import {WebSocket} from 'ws';
import {createLocalReferee} from '../server/local-referee-gateway.mjs';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function run(mode){
 const service=await createLocalReferee({mode,target:7,games:1,seed:823,intervalMs:4,disconnectMs:5000});
 const clients=[],count=mode==='doubles'?4:2;
 try{
  const bad=new WebSocket(service.url);await new Promise(r=>bad.once('open',r));bad.send(JSON.stringify({kind:'join',token:'wrong'}));const code=await new Promise(r=>bad.once('close',r));assert.equal(code,1008);
  for(let slot=0;slot<count;slot++){
   const ws=new WebSocket(service.url),client={ws,slot,seq:0,lastServe:'',lastShot:'',result:null,verified:null,paused:0,resumed:0,rejected:0};clients.push(client);
   const emit=input=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({kind:'input',input:{...input,seq:++client.seq,slot:99,tick:999999}}));};
   ws.on('message',raw=>{
    const m=JSON.parse(raw.toString());
    if(m.kind==='joined'){assert.equal(m.slot,slot);client.joined=true;return;}
    if(m.kind==='paused'){client.paused++;return;}if(m.kind==='resumed'){client.resumed++;return;}
    if(m.kind==='rejected'){client.rejected++;return;}
    if(m.kind==='verified'){client.verified=m;return;}
    if(m.kind!=='snapshot'&&m.kind!=='started')return;
    const s=m.snapshot;if(s.phase==='result'){client.result=s;return;}
    const sum=s.points[0]+s.points[1],token=s.gameNumber+':'+sum+':'+s.rally,a=s.actors[slot],side=slot%2===0?1:-1;
    if(s.phase==='ready'&&s.serverSlot===slot&&client.lastServe!==token){client.lastServe=token;emit({action:'shot',shot:sum%2?'drop':'clear',power:.58});}
    let dx=0,dz=0;
    if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible){dx=s.marker.x-a.x;dz=s.marker.z-a.z;const d=Math.hypot(dx,dz);if(d<.2)dx=dz=0;else {const k=Math.min(1,d/.32);dx=dx/d*k;dz=dz/d*k;}}
    emit({moveX:dx*side,moveZ:dz*side});
    if(s.phase==='flight'&&s.receiverSlot===slot&&s.marker.visible&&s.rally<3+sum%3&&client.lastShot!==token){client.lastShot=token;emit({action:'shot',shot:'clear',power:.63});}
   });
   await new Promise(r=>ws.once('open',r));ws.send(JSON.stringify({kind:'join',token:service.credentials[slot]}));
  }
  let timer;const result=await Promise.race([service.result,new Promise(resolve=>{timer=setTimeout(()=>resolve({status:'timeout'}),90000);})]);clearTimeout(timer);assert.equal(result.status,'verified_local');assert.equal(result.ranked,false);
  for(let i=0;i<30&&!clients.every(c=>c.verified&&c.result);i++)await sleep(50);
  for(const c of clients){assert.ok(c.joined&&c.result&&c.verified);assert.equal(c.verified.digest,result.digest);assert.deepEqual(c.result.gameScores,result.gameScores);}
  console.log('TRUSTED LOCAL NETWORK MATCH PASS',{mode,clients:count,score:result.gameScores,digest:result.digest.slice(0,12),events:result.events,rejected:clients.reduce((n,c)=>n+c.rejected,0)});
 }finally{await service.close();}
}
await run('singles');await run('doubles');
