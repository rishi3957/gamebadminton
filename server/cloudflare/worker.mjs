/* Optional STAGED Cloudflare Workers/SQLite Durable Object adapter.
 * No deployment, configuration, credentials or paid plan have been created.
 * Only opened room capabilities with separately admitted DB rosters can enter.
 * Shared trusted match session is the same tested Node push implementation.
 */
import {createTrustedPushSession} from '../trusted-push-session.mjs';
import {createSupabaseRuntime} from '../supabase-referee-runtime.mjs';
import {verifyPilotTicket} from '../pilot-ticket.mjs';
const deny=(message,status=403)=>new Response(message,{status,headers:{'cache-control':'no-store'}});
const roomPath=/^\/referee\/(\d{6})$/;
export default {
 async fetch(request,env){
  const url=new URL(request.url),m=roomPath.exec(url.pathname);
  if(request.method!=='GET'||!m)return deny('Not found',404);
  if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return deny('WebSocket required',426);
  const allowedOrigin=env.ARENA_ALLOWED_ORIGIN||'https://rishi3957.github.io';
  if(request.headers.get('Origin')!==allowedOrigin)return deny('Origin denied');
  if(!await verifyPilotTicket(m[1],url.searchParams.get('ticket'),env.ARENA_PILOT_SECRET))return deny('Pilot access denied');
  // A signed short-lived capability avoids instantiating a Durable Object
  // for arbitrary public room guesses. The JWT stays in the first WS frame.
  const id=env.ARENA_MATCHES.idFromName('arena-'+m[1]);
  const target=env.ARENA_MATCHES.get(id);
  url.search='';return target.fetch(new Request(url.toString(),request));
 }
};
export class ArenaMatchRoom {
 constructor(state,env){this.state=state;this.env=env;this.session=null;this.starting=null;this.pending=new Set();this.room=null;this.ended=false;}
 async fetch(request){
  const m=roomPath.exec(new URL(request.url).pathname);
  if(!m||request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return deny('WebSocket required',426);
  if(this.ended||this.pending.size>=8||(this.room!==null&&this.room!==m[1]))return deny('Match unavailable',409);
  this.room=m[1];
  const pair=new WebSocketPair(),client=pair[0],socket=pair[1];
  // Standard WebSockets intentionally keep an active match awake. No billing
  // or hibernation claims during play. Close sockets at result or abort.
  socket.accept();
  if(this.session){this.session.attachSocket(socket);return new Response(null,{status:101,webSocket:client});}
  this.pending.add(socket);
  let handled=false;
  const timer=setTimeout(()=>{if(!handled){handled=true;this.pending.delete(socket);socket.close(1008,'Authentication required');}},5000);
  const first=async event=>{
   if(handled)return;
   handled=true;clearTimeout(timer);socket.removeEventListener('message',first);this.pending.delete(socket);
   const raw=typeof event.data==='string'?event.data:'';
   let message;try{if(raw.length>8192)throw Error('Too large');message=JSON.parse(raw);}catch{socket.close(1008,'Authentication required');return;}
   if(message?.kind!=='join'||typeof message.token!=='string'||message.token.length>8192){socket.close(1008,'Authentication required');return;}
   // First player must be the real room organizer (slot zero). Concurrent
   // joiners wait for that one bootstrap; failed bootstrap never creates a
   // browser-owned match. A dead worker cannot restart an existing score.
   let work=this.starting;
   if(!work&&!this.session){
    let runtime;try{runtime=createSupabaseRuntime({url:this.env.SUPABASE_URL,anonKey:this.env.SUPABASE_ANON_KEY,serviceKey:this.env.SUPABASE_SERVICE_ROLE_KEY});}
    catch{socket.close(1011,'Trusted service unavailable');return;}
    work=createTrustedPushSession({...runtime,code:this.room,bootstrapToken:message.token});
    this.starting=work;
   }
   try{
    if(!this.session){
     const session=await work;
     if(!this.session){this.session=session;this.starting=null;
      void session.result.then(async()=>{this.ended=true;await new Promise(r=>setTimeout(r,1200));await session.close();});
     }
    }
    if(socket.readyState===1)this.session.attachSocket(socket,raw);
   }catch{
    if(this.starting===work)this.starting=null;
    socket.close(1008,'Organizer or admitted room required');
   }
  };
  socket.addEventListener('message',event=>{void first(event);},{once:true});
  socket.addEventListener('close',()=>{clearTimeout(timer);this.pending.delete(socket);});
  socket.addEventListener('error',()=>{clearTimeout(timer);this.pending.delete(socket);});
  return new Response(null,{status:101,webSocket:client});
 }
}
