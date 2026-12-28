/* Staged stateless referee endpoint, not connected to public clients.
 * Auth and database are supplied by the trusted runtime; never the request.
 * Request-driven clock is a prototype, not a low-latency push service. */
import {AuthoritativeMatch,replayAuthoritativeMatch} from './authoritative-match.mjs';
const json=(status,value)=>new Response(JSON.stringify(value),{status,headers:{'content-type':'application/json','cache-control':'no-store'}});
const validUuid=s=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const maxTick=72000;
const rule=(options,key,values,def)=>values.includes(options?.[key])?options[key]:def;
export function createRefereeHttp({authenticate,rpc,randomSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0]}){
 if(typeof authenticate!=='function'||typeof rpc!=='function')throw Error('Trusted runtime is required');
 return async function handler(request){
  if(request.method!=='POST')return json(405,{error:'POST required'});
  const auth=request.headers.get('authorization')||'';
  if(!/^Bearer [^\s]+$/.test(auth)||auth.length>8192)return json(401,{error:'Authentication required'});
  let user;
  try{user=await authenticate(auth.slice(7));}catch{return json(401,{error:'Authentication failed'});}
  if(!validUuid(user))return json(401,{error:'Authentication failed'});
  if(Number(request.headers.get('content-length'))>4096)return json(413,{error:'Request too large'});
  let body;
  try{const raw=await request.text();if(raw.length>4096)return json(413,{error:'Request too large'});body=JSON.parse(raw);}catch{return json(400,{error:'Invalid JSON'});}
  if(!body||typeof body.code!=='string'||!/^\d{6}$/.test(body.code)||!['state','input'].includes(body.kind))return json(400,{error:'Invalid request'});
  if(body.kind==='input'&&(!body.input||typeof body.input!=='object'||Array.isArray(body.input)))return json(400,{error:'Invalid input'});
  const code=body.code,access=()=>rpc('arena_referee_access',{p_code:code,p_user:user});
  try{
   for(let attempt=0;attempt<4;attempt++){
    const a=await access();
    if(!a)return json(403,{error:'Not a match member'});
    if(a.roomStatus!=='playing'||a.admitted!==true||a.options?.refereeExperimental!==true||a.options?.refereeTransport==='push')return json(409,{error:'Experimental referee not enabled for this room'});
    if(!a.session){
     const sim=new AuthoritativeMatch({seed:randomSeed(),mode:a.mode,target:rule(a.options,'target',[7,15,21],21),games:rule(a.options,'games',[1,3],1),matchId:'referee-'+code});
     await rpc('arena_referee_init',{p_code:code,p_checkpoint:sim.checkpoint()});continue;
    }
    const s=a.session,sim=AuthoritativeMatch.restore(s.checkpoint);
    const snapshot=()=>({...sim.snapshot(),seq:Number(s.version)+1});
    if(s.status==='verified')return json(200,{ranked:false,status:'verified',snapshot:snapshot(),slot:a.slot,...a.verifiedResult});
    if(s.status==='finished'){
     const events=await rpc('arena_referee_read_events',{p_code:code});
     const final=await sim.finalize(events),check=await replayAuthoritativeMatch(final.replay);
     if(final.digest!==check.digest||JSON.stringify(final.gameScores)!==JSON.stringify(check.gameScores)||final.winningSide!==check.winningSide)return json(409,{error:'Replay mismatch'});
     const verified=await rpc('arena_referee_verify',{p_code:code,p_version:s.version,p_digest:final.digest,p_scores:final.gameScores,p_winner:final.winningSide});
     if(!verified)continue;
     return json(200,{ranked:false,status:'verified',slot:a.slot,snapshot:snapshot(),digest:final.digest,gameScores:final.gameScores});
    }
    if(s.status!=='active')return json(409,{error:'Match not active'});
    // Time comes from Postgres, not from JS client clocks or client-supplied ticks.
    const elapsed=Date.parse(a.serverTime)-Date.parse(s.createdAt),target=Math.floor(elapsed*60/1000);
    if(!Number.isFinite(target)||target>maxTick||target-sim.tick>600)return json(409,{error:'Referee clock expired or stalled'});
    for(let tick=sim.tick;tick<target&&sim.phase!=='result';tick++)sim.step();
    let event=null;
    if(body.kind==='input'&&sim.phase!=='result'){
     try{event=sim.accept(a.slot,body.input);}catch(e){return json(400,{error:e.message});}
    }
    if(sim.tick===s.tick&&!event)return json(200,{ranked:false,status:s.status,slot:a.slot,snapshot:snapshot()});
    const version=await rpc('arena_referee_commit',{p_code:code,p_version:s.version,p_checkpoint:sim.checkpoint(),p_events:event?[event]:[]});
    if(version==null)continue;
    return json(200,{ranked:false,status:sim.phase==='result'?'finished':'active',slot:a.slot,accepted:event?{tick:event.tick,seq:event.seq}:null,snapshot:{...sim.snapshot(),seq:Number(version)+1}});
   }
   return json(409,{error:'Concurrent updates; retry state'});
  }catch{return json(503,{error:'Trusted storage unavailable'});}
 };
}
