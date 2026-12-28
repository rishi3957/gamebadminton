/* Loopback-only referee prototype. Trusted service owns slot credentials,
 * seed, fixed ticks, physics and replay. No Supabase deployment or ranking. */
import http from 'node:http';
import {randomBytes,randomInt} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';
import {AuthoritativeMatch,replayAuthoritativeMatch} from './authoritative-match.mjs';
export async function createLocalReferee({mode='singles',target=7,games=1,intervalMs=1000/60,seed=randomInt(0,0xffffffff),disconnectMs=15000}={}){
 const slots=mode==='doubles'?4:2;
 const match=new AuthoritativeMatch({mode,target,games,seed,matchId:'local-'+randomBytes(12).toString('hex')});
 const credentials=Array.from({length:slots},()=>randomBytes(32).toString('base64url'));
 const tokenSlots=new Map(credentials.map((token,slot)=>[token,slot]));
 const clients=new Map(),pendingJoinTimers=new Set();
 const server=http.createServer((req,res)=>{res.writeHead(404);res.end('Not found');});
 const wsServer=new WebSocketServer({noServer:true,maxPayload:4096,perMessageDeflate:false});
 let timer=null,started=false,holdSince=null,finished=null,finishing=false,stopped=false,aborted=false;
 let resolveResult;const result=new Promise(resolve=>resolveResult=resolve);
 const send=(ws,msg)=>{if(ws.readyState===WebSocket.OPEN&&ws.bufferedAmount<128*1024)ws.send(JSON.stringify(msg));};
 const broadcast=msg=>{for(const ws of clients.values())send(ws,msg);};
 function allConnected(){return clients.size===slots&&[...clients.values()].every(ws=>ws.readyState===WebSocket.OPEN);}
 function abort(reason){if(finished||aborted)return;aborted=true;clearInterval(timer);broadcast({kind:'aborted',reason,ranked:false});resolveResult({status:'aborted',reason,ranked:false});}
 async function complete(){
  if(finishing||aborted)return;finishing=true;clearInterval(timer);
  try{const authoritative=await match.finalize(),check=await replayAuthoritativeMatch(authoritative.replay);
   if(check.digest!==authoritative.digest||JSON.stringify(check.gameScores)!==JSON.stringify(authoritative.gameScores)||check.winningSide!==authoritative.winningSide)throw Error('Independent replay mismatch');
   finished={status:'verified_local',ranked:false,digest:authoritative.digest,gameScores:authoritative.gameScores,winningSide:authoritative.winningSide,events:authoritative.replay.events.length};
   broadcast({kind:'verified',...finished});resolveResult(finished);
  }catch(e){abort('Replay validation failed');}
 }
 function tick(){
  if(stopped||finished||aborted||finishing)return;
  if(!allConnected()){
   if(started&&holdSince===null){holdSince=Date.now();broadcast({kind:'paused',reason:'Waiting for a disconnected participant'});}
   if(holdSince!==null&&Date.now()-holdSince>disconnectMs)abort('Participant reconnect timeout');
   return;
  }
  if(!started){started=true;broadcast({kind:'started',slots,ranked:false,snapshot:match.snapshot()});}
  if(holdSince!==null){holdSince=null;broadcast({kind:'resumed',snapshot:match.snapshot()});}
  match.step();
  if(match.tick%6===0||match.phase==='result')broadcast({kind:'snapshot',snapshot:match.snapshot()});
  if(match.phase==='result')void complete();
 }
 server.on('upgrade',(req,socket,head)=>{
  // Loopback-only dev service. A production gateway requires Supabase
  // verified JWT/tournament membership, HTTPS and private deployment.
  if(req.url!=='/referee'){socket.destroy();return;}
  wsServer.handleUpgrade(req,socket,head,ws=>wsServer.emit('connection',ws));
 });
 wsServer.on('connection',ws=>{
  let authenticatedSlot=null;
  const joinTimer=setTimeout(()=>{if(authenticatedSlot===null)ws.close(1008,'Authentication required');},5000);
  pendingJoinTimers.add(joinTimer);
  ws.on('message',raw=>{
   let data;try{data=JSON.parse(raw.toString());}catch{send(ws,{kind:'rejected',reason:'Malformed JSON'});return;}
   if(authenticatedSlot===null){
    const slot=data?.kind==='join'&&typeof data.token==='string'?tokenSlots.get(data.token):undefined;
    if(slot===undefined){ws.close(1008,'Authentication failed');return;}
    const old=clients.get(slot);if(old&&old!==ws&&old.readyState===WebSocket.OPEN)old.close(1000,'Reconnected elsewhere');
    authenticatedSlot=slot;clients.set(slot,ws);clearTimeout(joinTimer);pendingJoinTimers.delete(joinTimer);
    send(ws,{kind:'joined',slot,slots,started,ranked:false,lastSeq:match.ledger.lastSeq.get(slot)||0,snapshot:match.snapshot()});if(finished)send(ws,{kind:'verified',...finished});return;
   }
   if(clients.get(authenticatedSlot)!==ws)return;
   if(data?.kind!=='input'||!started||!allConnected()||finished||aborted){send(ws,{kind:'rejected',reason:'Match input unavailable'});return;}
   try{const e=match.accept(authenticatedSlot,data.input);send(ws,{kind:'accepted',tick:e.tick,seq:e.seq});}
   catch(e){send(ws,{kind:'rejected',reason:e.message});}
  });
  ws.on('close',()=>{clearTimeout(joinTimer);pendingJoinTimers.delete(joinTimer);if(authenticatedSlot!==null&&clients.get(authenticatedSlot)===ws)clients.delete(authenticatedSlot);});
  ws.on('error',()=>{});
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 timer=setInterval(tick,Math.max(1,intervalMs));
 return {url:'ws://127.0.0.1:'+server.address().port+'/referee',credentials,result,async close(){
  stopped=true;clearInterval(timer);for(const tm of pendingJoinTimers)clearTimeout(tm);for(const ws of wsServer.clients)ws.terminate();await new Promise(resolve=>wsServer.close(()=>resolve()));await new Promise(resolve=>server.close(()=>resolve()));if(!finished&&!aborted)resolveResult({status:'stopped',ranked:false});
 }};
}
