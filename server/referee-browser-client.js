/* Staged render-only referee client. Public casual rooms still use Supabase
 * Realtime. Hosted pilot is fail-closed unless a trusted release configuration
 * explicitly pins a WSS origin; no ranked UI or production host is configured. */
class RefereeSocketClient{
 constructor({url,getToken,arena=globalThis.Arena,onStatus=()=>{},onVerified=()=>{},onSnapshot=()=>{},reconnect=false}){
  this.url=url;this.getToken=getToken;this.arena=arena;this.onStatus=onStatus;this.onVerified=onVerified;this.onSnapshot=onSnapshot;this.seq=0;this.started=false;this.joined=false;this.connected=false;this.socket=null;this.reconnect=reconnect;this.retries=0;this.generation=0;this.terminal=false;this.explicitClose=false;this.pending=null;
 }
 connect(){
  if(this.pending||this.socket?.readyState<=WebSocket.OPEN||this.terminal)return this.pending;
  this.explicitClose=false;clearTimeout(this.retryTimer);const generation=++this.generation;
  this.pending=(async()=>{
   let token;try{token=await this.getToken();if(typeof token!=='string'||!token||token.length>8192)throw Error('Access token unavailable');}
   catch{if(generation===this.generation)this.onStatus('auth_required');return;}
   if(this.explicitClose||generation!==this.generation)return;
   const socket=new WebSocket(this.url);this.socket=socket;this.joined=false;this.connected=false;
   socket.onopen=()=>{if(this.socket!==socket)return;socket.send(JSON.stringify({kind:'join',token}));this.onStatus('connecting');};
   socket.onmessage=e=>{
    if(this.socket!==socket||this.explicitClose)return;
    let m;try{m=JSON.parse(e.data);}catch{return;}
    if(m.kind==='joined'){
     if(!Number.isInteger(m.slot)||m.slot<0||m.slot>3)return;
     this.slot=m.slot;this.seq=Math.max(this.seq,m.lastSeq||0);this.joined=true;this.retries=0;this.onStatus('joined');if(m.started)this.start(m.snapshot);return;
    }
    if(!this.joined)return;
    if(m.kind==='started'){this.start(m.snapshot);return;}
    if(m.kind==='snapshot'){if(this.started){this.arena.applySnapshot(m.snapshot);this.onSnapshot(m.snapshot);}return;}
    if(m.kind==='paused'){this.connected=false;this.arena.setNetworkConnected(false);this.onStatus('paused');return;}
    if(m.kind==='resumed'){this.connected=true;this.arena.setNetworkConnected(true);this.arena.applySnapshot(m.snapshot);this.onStatus('playing');return;}
    if(m.kind==='verified'){
     if(m.ranked!==false)return;this.terminal=true;this.connected=false;this.onVerified(m);this.onStatus(m.status==='verified_push'?'verified_push':'verified_local');return;
    }
    if(m.kind==='aborted'){this.terminal=true;this.connected=false;this.arena.setNetworkConnected(false);this.onStatus('aborted');return;}
    if(m.kind==='rejected')this.onStatus('rejected');
   };
   socket.onclose=()=>{
    if(this.socket!==socket||this.explicitClose)return;
    this.joined=false;this.connected=false;this.socket=null;
    this.arena.setNetworkConnected(false);if(this.terminal)return;
    this.onStatus('closed');
    if(this.reconnect&&this.started&&this.retries<4){const delay=500*2**this.retries++;this.onStatus('reconnecting');this.retryTimer=setTimeout(()=>void this.connect(),delay);}
   };
  })().finally(()=>{if(generation===this.generation)this.pending=null;});
  return this.pending;
 }
 start(snapshot){
  if(!snapshot||!Array.isArray(snapshot.actors)||snapshot.actors.length!==4)return;
  if(!this.started){
   this.arena.connectNetwork({role:'guest',localSlot:this.slot,sendInput:input=>this.sendInput(input)});
   this.arena.startMatch({mode:snapshot.mode,target:snapshot.target,games:snapshot.gamesMax,difficulty:snapshot.difficulty,footwork:'manual',multiplayer:true});
   this.started=true;
  }
  this.connected=true;this.arena.setNetworkConnected(true);this.arena.applySnapshot(snapshot);this.onSnapshot(snapshot);this.onStatus('playing');
 }
 sendInput(input){
  if(this.socket?.readyState!==WebSocket.OPEN||!this.started||!this.joined||!this.connected||this.terminal)return false;
  const payload={...input,seq:++this.seq};
  if(payload.technique==null)delete payload.technique;
  if(payload.assist===true)payload.assist=false;
  this.socket.send(JSON.stringify({kind:'input',input:payload}));return true;
 }
 close(){this.explicitClose=true;this.generation++;this.pending=null;clearTimeout(this.retryTimer);this.socket?.close();this.socket=null;this.arena.disconnectNetwork();this.started=this.joined=this.connected=false;}
}
export class LocalRefereeClient extends RefereeSocketClient{
 constructor({url,token,...options}){
  const target=new URL(url);if(target.protocol!=='ws:'||!['127.0.0.1','localhost'].includes(target.hostname)||target.username||target.password)throw Error('Local referee test only');
  super({...options,url:target.href,getToken:async()=>token,reconnect:false});
 }
}
export class HostedRefereeClient extends RefereeSocketClient{
 constructor({roomCode,ticket,supabase,...options}){
  // The release operator pins one approved host in the trusted app static
  // config. Do not accept a URL from a room, link, ticket, player or server.
  const configured=globalThis.ARENA_SUPABASE_CONFIG?.refereePilotOrigin;
  if(!configured||typeof configured!=='string')throw Error('Hosted referee not enabled');
  let origin;try{origin=new URL(configured);}catch{throw Error('Invalid trusted referee origin');}
  if(origin.protocol!=='wss:'||origin.username||origin.password||origin.pathname!=='/'||origin.search||origin.hash||!/^\d{6}$/.test(roomCode)||typeof ticket!=='string'||!/^\d{10}\.[A-Za-z0-9_-]{16}\.[A-Za-z0-9_-]{43}$/.test(ticket))throw Error('Invalid hosted referee configuration');
  if(typeof supabase?.auth?.getSession!=='function')throw Error('Supabase authentication required');
  const url=new URL('/referee/'+roomCode,origin);url.searchParams.set('ticket',ticket);
  super({...options,url:url.href,reconnect:true,getToken:async()=>{const {data,error}=await supabase.auth.getSession();if(error)throw Error('Session unavailable');return data?.session?.access_token;}});
 }
}
