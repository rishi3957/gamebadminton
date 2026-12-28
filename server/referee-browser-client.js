/* Experimental local-only browser adapter. Public casual rooms continue to
 * use Supabase. All players are render-only guests of a referee server.
 * The prototype handshake token is issued locally; no ranked UI or production
 * endpoint is exposed until trusted Supabase authentication is integrated. */
export class LocalRefereeClient{
 constructor({url,token,arena=globalThis.Arena,onStatus=()=>{},onVerified=()=>{},onSnapshot=()=>{}}){
  const target=new URL(url);if(target.protocol!=='ws:'||!['127.0.0.1','localhost'].includes(target.hostname))throw Error('Local referee test only');
  this.url=target.href;this.token=token;this.arena=arena;this.onStatus=onStatus;this.onVerified=onVerified;this.onSnapshot=onSnapshot;this.seq=0;this.started=false;this.socket=null;
 }
 connect(){
  if(this.socket?.readyState<=WebSocket.OPEN)return;
  const socket=new WebSocket(this.url);this.socket=socket;
  socket.onopen=()=>{socket.send(JSON.stringify({kind:'join',token:this.token}));this.onStatus('connecting');};
  socket.onmessage=e=>{
   let m;try{m=JSON.parse(e.data);}catch{return;}
   if(m.kind==='joined'){this.slot=m.slot;this.seq=Math.max(this.seq,m.lastSeq||0);this.onStatus('joined');if(m.started)this.start(m.snapshot);return;}
   if(m.kind==='started'){this.start(m.snapshot);return;}
   if(m.kind==='snapshot'){if(this.started){this.arena.applySnapshot(m.snapshot);this.onSnapshot(m.snapshot);}return;}
   if(m.kind==='paused'){this.arena.setNetworkConnected(false);this.onStatus('paused');return;}
   if(m.kind==='resumed'){this.arena.setNetworkConnected(true);this.arena.applySnapshot(m.snapshot);this.onStatus('playing');return;}
   if(m.kind==='verified'){this.onVerified(m);this.onStatus('verified_local');return;}
   if(m.kind==='aborted'){this.arena.setNetworkConnected(false);this.onStatus('aborted');return;}
   if(m.kind==='rejected')this.onStatus('rejected');
  };
  socket.onclose=()=>{if(this.socket===socket){this.arena.setNetworkConnected(false);this.onStatus('closed');}};
 }
 start(snapshot){
  if(!this.started){
   this.arena.connectNetwork({role:'guest',localSlot:this.slot,sendInput:input=>this.sendInput(input)});
   this.arena.startMatch({mode:snapshot.mode,target:snapshot.target,games:snapshot.gamesMax,difficulty:snapshot.difficulty,footwork:'manual',multiplayer:true});
   this.started=true;
  }
  this.arena.setNetworkConnected(true);this.arena.applySnapshot(snapshot);this.onSnapshot(snapshot);this.onStatus('playing');
 }
 sendInput(input){
  if(this.socket?.readyState!==WebSocket.OPEN||!this.started)return false;
  const payload={...input,seq:++this.seq};
  // Browser hotkeys emit null when no special technique was chosen. The
  // referee accepts an omitted optional technique, never an invalid value.
  if(payload.technique==null)delete payload.technique;
  if(payload.assist===true)payload.assist=false; // server has manual-only rules.
  this.socket.send(JSON.stringify({kind:'input',input:payload}));return true;
 }
 close(){this.socket?.close();this.arena.disconnectNetwork();this.started=false;}
}
