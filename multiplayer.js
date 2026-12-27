/* Independent Supabase multiplayer transport. No simulated online opponents. */
class ArenaNetwork {
  constructor({client,arena=globalThis.Arena,onStatus=()=>{},onRoom=()=>{},onError=()=>{},pollMs=1200}={}) {
    this.client=client; this.arena=arena; this.onStatus=onStatus; this.onRoom=onRoom; this.onError=onError; this.pollMs=pollMs;
    this.inputSeq=0; this.sendFailures=0; this.channels=[]; this.subscribed=new Set(); this.expectedChannels=0; this.room=null; this.user=null; this.active=false; this.readyTransport=false; this.pollTimer=null; this.state=null; this.generation=0;
  }
  status(state,message){this.state=state; this.onStatus(state,message);}
  async auth(){
    let {data,error}=await this.client.auth.getSession(); if(error) throw error;
    if(!data.session){({data,error}=await this.client.auth.signInAnonymously()); if(error) throw error;}
    if(!data.session?.access_token) throw Error('Unable to establish guest session');
    this.user=data.session.user; await this.client.realtime.setAuth(data.session.access_token);
    if(!this.authSubscription){
      const {data:subscription}=this.client.auth.onAuthStateChange?.((event,session)=>{
        if(session?.access_token) setTimeout(()=>this.client.realtime.setAuth(session.access_token),0);
      })||{};
      this.authSubscription=subscription?.subscription;
    }
  }
  async rpc(name,args){
    const {data,error}=await this.client.rpc(name,args); if(error) throw Error(error.message||String(error));return data;
  }
  async enter(action,{name='Guest',mode='singles',options={},code='',isPublic=false}={}){
    if(this.room) throw Error('Leave your current room first');
    this.status('connecting','Signing in as guest…');
    try {
      await this.auth();
      const args=action==='join'?{p_code:code.trim(),p_display_name:name}:{p_mode:mode,p_options:options,p_display_name:name,...(action==='create'?{p_public:isPublic}:{})};
      this.room=await this.rpc({join:'arena_join_room',create:'arena_create_room',matchmake:'arena_matchmake'}[action],args);
      await this.setup();this.poll();return this.room;
    }catch(err){this.status('error',err.message);throw err;}
  }
  async subscribe(topic,event,handler){
    const channel=this.client.channel(topic,{config:{private:true,broadcast:{self:false,ack:true}}});
    this.channels.push(channel);
    if(event)channel.on('broadcast',{event},({payload})=>handler(payload));
    await new Promise((resolve,reject)=>{
      let done=false;
      const timer=setTimeout(()=>{done=true;reject(Error('Realtime subscription timed out'));},12000);
      channel.subscribe(status=>{
        if(status==='SUBSCRIBED'){
          clearTimeout(timer);this.subscribed.add(channel);if(!done){done=true;resolve();}if(this.room&&!this.closing&&this.expectedChannels&&this.subscribed.size===this.expectedChannels){this.readyTransport=true;this.status(this.active?'playing':'lobby',this.active?'Live match reconnected':'Live connection established');this.onRoom(this.room,this.member,this.role);}
        } else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){
          clearTimeout(timer);this.subscribed.delete(channel);if(!done){done=true;reject(Error('Realtime unavailable: '+status));}
          else if(this.room && !this.closing){this.readyTransport=false;this.status('reconnecting','Realtime reconnecting…');}
        }
      });
    });return channel;
  }
  async setup(){
    if(!this.room) throw Error('Missing room');
    this.member=this.room.members.find(m=>m.id===this.user.id);
    if(!this.member) throw Error('Not in room');
    this.role=this.member.slot===0?'host':'guest';
    this.expectedChannels=this.role==='host'?(this.room.mode==='doubles'?4:2):2;
    this.status('connecting','Connecting live game channel…');
    const topic='arena:'+this.room.code;
    this.stateChannel=await this.subscribe(topic+':state',this.role==='guest'?'snapshot':null,payload=>{
      if(!this.active){this.pendingSnapshot=payload;return;}
      this.arena.applySnapshot(payload);
    });
    if(this.role==='host'){
      let slots=this.room.mode==='doubles'?[1,2,3]:[1];
      await Promise.all(slots.map(slot=>this.subscribe(topic+':input:'+slot,'input',payload=>{
        if(this.active) this.arena.receiveInput(slot,payload);
      })));
    } else {
      this.inputChannel=await this.subscribe(topic+':input:'+this.member.slot,null);
    }
    this.readyTransport=true;
    this.status(this.active?'playing':'lobby',this.active?'Live match reconnected':'Live connection established');this.onRoom(this.room,this.member,this.role);
    if(this.room.status==='playing') this.activate();
  }
  poll(){
    clearTimeout(this.pollTimer);
    const gen=++this.generation;
    const tick=async()=>{
      if(!this.room||gen!==this.generation)return;
      try {
        const data=await this.rpc('arena_room_json',{p_code:this.room.code});
        if(gen!==this.generation)return;
        if(!data||data.status==='closed'){await this.leave(false);this.status('closed','Room closed by a player.');return;}
        this.room=data;this.member=data.members.find(m=>m.id===this.user.id);this.onRoom(this.room,this.member,this.role);
        if(data.status==='playing'&&!this.active && this.readyTransport) this.activate();
      } catch(e){this.status('error','Lobby connection failed: '+e.message);}
      if(this.room&&gen===this.generation)this.pollTimer=setTimeout(tick,this.pollMs);
    };this.pollTimer=setTimeout(tick,this.pollMs);
  }
  async ensureTransport(force=false){
    if(this.readyTransport&&!force)return;
    if(this.repairPromise)return this.repairPromise;
    this.repairPromise=(async()=>{
      if(!this.room)throw Error('Join a room first');
      this.readyTransport=false;this.sendFailures=0;this.status('reconnecting','Rebuilding live connection…');
      this.closing=true;
      try{await Promise.all(this.channels.map(c=>this.client.removeChannel(c)));}finally{this.closing=false;}
      this.channels=[];this.subscribed.clear();
      if(this.client.realtime?.disconnect)this.client.realtime.disconnect();
      await this.auth();await this.setup();
      if(!this.readyTransport)throw Error('Realtime connection not ready. Try reconnect again.');
    })();
    try{await this.repairPromise;}finally{this.repairPromise=null;}
  }
  async ready(value=true){
    await this.ensureTransport();
    this.room=await this.rpc('arena_set_ready',{p_code:this.room.code,p_ready:value});this.member=this.room.members.find(m=>m.id===this.user.id);this.onRoom(this.room,this.member,this.role);return this.room;
  }
  async start(){
    if(this.role!=='host')throw Error('Only the host can start');await this.ensureTransport();
    this.room=await this.rpc('arena_start_room',{p_code:this.room.code});this.activate();return this.room;
  }
  activate(){
    if(this.active||!this.readyTransport) return;
    if(!this.arena?.connectNetwork||!this.arena?.startMatch)throw Error('Game does not support multiplayer integration');
    this.active=true;
    try{
      this.arena.connectNetwork({
        role:this.role,localSlot:this.member.slot,remoteSlots:this.room.members.filter(m=>m.slot!==this.member.slot).map(m=>m.slot),
        sendInput:payload=>{if(this.active&&this.role==='guest')return this.send(this.inputChannel,'input',{...payload,seq:++this.inputSeq});},
        sendSnapshot:snapshot=>{if(this.active&&this.role==='host')return this.send(this.stateChannel,'snapshot',snapshot);}
      });
      this.arena.startMatch({...this.room.options,mode:this.room.mode,multiplayer:true});
      if(this.role==='guest'&&this.pendingSnapshot){this.arena.applySnapshot(this.pendingSnapshot);this.pendingSnapshot=null;}
      this.status('playing','Live match connected');this.onRoom(this.room,this.member,this.role);
    }catch(e){this.active=false;this.status('error',e.message);throw e;}
  }
  async send(channel,event,payload){
    if(!channel||!this.readyTransport||!this.subscribed.has(channel))return;
    try{const result=await channel.send({type:'broadcast',event,payload});if(result!=='ok')throw Error('Send failed: '+result);this.sendFailures=0;}
    catch(e){this.onError(e);if(++this.sendFailures>=3&&this.readyTransport){this.readyTransport=false;this.status('reconnecting','Connection interrupted. Reconnect to continue.');}}
  }
  async leave(notify=true){
    this.closing=true;this.generation++;clearTimeout(this.pollTimer);
    if(notify&&this.room){try{await this.rpc('arena_leave_room',{p_code:this.room.code});}catch(e){this.onError(e);}}
    this.active=false;this.readyTransport=false;
    if(this.arena?.disconnectNetwork)this.arena.disconnectNetwork();
    await Promise.all(this.channels.map(c=>this.client.removeChannel(c)));
    this.channels=[];this.subscribed.clear();this.expectedChannels=0;this.room=null;this.member=null;this.pendingSnapshot=null;this.role=null;this.closing=false;this.status('idle','Not in a room');this.onRoom(null,null,null);
  }
}
async function createArenaNetwork(options={}){
  let client=options.client;
  if(!client){
    const config=globalThis.ARENA_SUPABASE_CONFIG;
    if(!config?.url||!config?.anonKey)throw Error('Online multiplayer has not been configured on this deployment.');
    const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    client=createClient(config.url,config.anonKey,{auth:{persistSession:true,storage:window.sessionStorage,storageKey:'arena-guest-auth'},realtime:{worker:true,params:{eventsPerSecond:30}}});
  }
  return new ArenaNetwork({...options,client});
}
if(typeof module!=='undefined')module.exports={ArenaNetwork,createArenaNetwork};
if(typeof window!=='undefined')window.ArenaNetwork={ArenaNetwork,createArenaNetwork};
