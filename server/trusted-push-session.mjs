/* Portable trusted push match: no Node HTTP/socket imports. Both host adapters
 * use the exact same canonical state, auth, checkpoint and replay rules. */
import {AuthoritativeMatch,replayAuthoritativeMatch} from './authoritative-match.mjs';
const bounded=(v,choices,def)=>choices.includes(v)?v:def;
export async function createTrustedPushSession({code,bootstrapToken,authenticate,rpc,seed=crypto.getRandomValues(new Uint32Array(1))[0],intervalMs=1000/60,disconnectMs=15000,joinTimeoutMs=45000}){
 if(!/^\d{6}$/.test(code)||!bootstrapToken||typeof authenticate!=='function'||typeof rpc!=='function')throw Error('Trusted configuration required');
 const owner=crypto.randomUUID(),user=await authenticate(bootstrapToken),access=async id=>rpc('arena_referee_access',{p_code:code,p_user:id});
 const a=user?await access(user):null;
 if(!a||a.roomStatus!=='playing'||a.admitted!==true||a.slot!==0||a.options?.refereeExperimental!==true||a.options?.refereeTransport!=='push'||a.session)throw Error('Experimental room is unavailable');
 const lease=await rpc('arena_referee_claim_worker',{p_code:code,p_owner:owner});if(!lease)throw Error('Another trusted worker owns this match');
 const mode=a.mode,target=bounded(a.options.target,[7,15,21],21),games=bounded(a.options.games,[1,3],1),slots=mode==='doubles'?4:2;
 const match=new AuthoritativeMatch({seed,mode,target,games,matchId:'push-'+code});
 let version=await rpc('arena_referee_init',{p_code:code,p_checkpoint:match.checkpoint()});
 if(version!==0)throw Error('Existing referee state');
 const clients=new Map(),sockets=new Set();
 const joinedBy=Date.now()+joinTimeoutMs;
 let timer,started=false,holdSince=null,closed=false,aborted=false,finishing=false,finished=null,saveWork=null,savedCount=0,savedTick=0;
 let resolve;const result=new Promise(r=>resolve=r);
 const send=(ws,value)=>{try{if(ws.readyState===1&&(ws.bufferedAmount??0)<128*1024)ws.send(JSON.stringify(value));}catch{}};
 const broadcast=value=>{for(const ws of clients.values())send(ws,value);};
 const connected=()=>clients.size===slots&&[...clients.values()].every(ws=>ws.readyState===1);
 async function abort(reason){
  if(aborted||finished)return;aborted=true;clearInterval(timer);
  try{await saveWork;}catch{}try{await rpc('arena_referee_abort_worker',{p_code:code,p_owner:owner});}catch{}
  broadcast({kind:'aborted',reason,ranked:false});resolve({status:'aborted',reason,ranked:false});
 }
 async function checkpoint(){
  if(saveWork)await saveWork;
  if(aborted||closed)return;
  const cp=match.checkpoint(),events=match.ledger.events.slice(savedCount),v=version;
  saveWork=(async()=>{const next=await rpc('arena_referee_commit',{p_code:code,p_version:v,p_checkpoint:cp,p_events:events});
   if(next==null)throw Error('Concurrent writer or stale state');
   version=Number(next);savedCount+=events.length;savedTick=cp.tick;
   if(!await rpc('arena_referee_worker_heartbeat',{p_code:code,p_owner:owner}))throw Error('Worker lost its room');
  })();
  try{await saveWork;}finally{saveWork=null;}
 }
 async function complete(){
  if(finishing||aborted)return;finishing=true;clearInterval(timer);
  try{
   await checkpoint();const stored=await rpc('arena_referee_read_events',{p_code:code});
   const final=await match.finalize(),check=await replayAuthoritativeMatch({...final.replay,events:stored});
   if(check.digest!==final.digest||JSON.stringify(check.gameScores)!==JSON.stringify(final.gameScores)||check.winningSide!==final.winningSide)throw Error('Independent replay failed');
   if(!await rpc('arena_referee_verify',{p_code:code,p_version:version,p_digest:final.digest,p_scores:final.gameScores,p_winner:final.winningSide}))throw Error('Verification was not committed');
   finished={kind:'verified',status:'verified_push',ranked:false,digest:final.digest,gameScores:final.gameScores,winningSide:final.winningSide,events:stored.length};
   broadcast(finished);resolve(finished);
  }catch{await abort('Trusted result verification failed');}
 }
 function tick(){
  if(closed||aborted||finishing||finished)return;
  if(!connected()){
   if(!started&&Date.now()>joinedBy){void abort('Participant join timeout');return;}
   if(started&&holdSince===null){holdSince=Date.now();broadcast({kind:'paused',reason:'Waiting for participant'});}
   if(holdSince!==null&&Date.now()-holdSince>disconnectMs)void abort('Participant reconnect timeout');
   return;
  }
  if(!started){started=true;broadcast({kind:'started',ranked:false,slots,snapshot:match.snapshot()});}
  if(holdSince!==null){holdSince=null;broadcast({kind:'resumed',snapshot:match.snapshot()});}
  // If storage stalls, pause rather than let minutes of uncommitted play
  // accumulate. The browser-hosted casual path is entirely independent.
  if(match.tick-savedTick>240&&saveWork)return;
  if(match.tick>=72000){void abort('Experimental match time limit');return;}
  match.step();
  if(match.tick%6===0||match.phase==='result')broadcast({kind:'snapshot',snapshot:match.snapshot()});
  if(match.phase==='result'){void complete();return;}
  if(match.tick-savedTick>=120&&!saveWork)void checkpoint().catch(()=>abort('Trusted checkpoint failed'));
 }
 // A standard WebSocket interface is provided by the host adapter. First
 // message auth owns the slot, never a client-supplied slot/tick.
 function attachSocket(ws,initialMessage=null){
  if(closed||aborted||sockets.size>=slots+6){ws.close(1008,'Match unavailable');return false;}
  sockets.add(ws);
  let slot=null,authInFlight=false;
  const deadline=setTimeout(()=>{if(slot===null)ws.close(1008,'Authentication required');},5000);
  const handle=async raw=>{
   let body;try{const data=typeof raw==='string'?raw:new TextDecoder().decode(raw);if(data.length>8192){ws.close(1009,'Message too large');return;}body=JSON.parse(data);}catch{return;}
   if(slot===null){
    if(authInFlight)return;
    if(body?.kind!=='join'||typeof body.token!=='string'||body.token.length>8192){ws.close(1008,'Authentication required');return;}
    authInFlight=true;
    try{const id=await authenticate(body.token),member=id?await access(id):null;
     if(!member||member.roomStatus!=='playing'||member.admitted!==true||!Number.isInteger(member.slot)||member.slot<0||member.slot>=slots||member.options?.refereeTransport!=='push')throw Error('Not eligible');
     if(ws.readyState!==1)return;
     slot=member.slot;const prior=clients.get(slot);if(prior&&prior!==ws)prior.close(1000,'Reconnected elsewhere');clients.set(slot,ws);clearTimeout(deadline);
     send(ws,{kind:'joined',slot,slots,started,ranked:false,lastSeq:match.ledger.lastSeq.get(slot)||0,snapshot:match.snapshot()});
     if(finished)send(ws,finished);
    }catch{ws.close(1008,'Authentication failed');}
    return;
   }
   if(clients.get(slot)!==ws||!started||!connected()||closed||aborted||finishing||body?.kind!=='input')return;
   try{const e=match.accept(slot,body.input);send(ws,{kind:'accepted',tick:e.tick,seq:e.seq});}catch(e){send(ws,{kind:'rejected',reason:e.message});}
  };
  ws.addEventListener('message',event=>{void handle(event.data);});
  ws.addEventListener('close',()=>{sockets.delete(ws);clearTimeout(deadline);if(slot!==null&&clients.get(slot)===ws)clients.delete(slot);});
  ws.addEventListener('error',()=>{});
  if(initialMessage!==null)void handle(initialMessage);
  return true;
 }
 timer=setInterval(tick,Math.max(1,intervalMs));
 return {attachSocket,result,async close(){
  if(!finished&&!aborted)await abort('Worker closed');closed=true;clearInterval(timer);
  for(const ws of sockets){try{ws.close(1000,'Match ended');}catch{}}sockets.clear();
 }};
}
