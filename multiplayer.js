/* Independent Supabase multiplayer transport. Casual/unranked; no simulated opponents. */
const actionSet=new Set(['shot','jump','lunge','dive','sprint','split']);
const shotSet=new Set(['clear','forehand','backhand','drive','drop','net','smash']);
// Invite links contain only a room code, never a token or player identity.
function parseArenaRoomCode(value,base=globalThis.location?.href){
 const text=String(value??'').trim();if(!text)return null;
 if(/^\d{6}$/.test(text))return text;
 try{const u=new URL(text,base),code=u.searchParams.get('room');return ['https:','http:'].includes(u.protocol)&&/^\d{6}$/.test(code||'')?code:null;}catch{return null;}
}
function arenaRoomInviteLink(code,base=globalThis.location?.href){
 if(!/^\d{6}$/.test(String(code)))return null;
 try{const u=new URL(base);if(!['https:','http:'].includes(u.protocol))return null;u.search='';u.hash='';u.searchParams.set('room',code);return u.href;}catch{return null;}
}
// Core validates technique against named strokes; only a bounded identifier reaches it.
function sanitizeArenaInput(payload,requireSeq=false) {
  if(!payload||typeof payload!=='object'||Array.isArray(payload))return null;
  if(requireSeq&&(!Number.isSafeInteger(payload.seq)||payload.seq<1))return null;
  const out={};if(requireSeq)out.seq=payload.seq;if(typeof payload.matchId==='string'&&payload.matchId.length<=80&&payload.matchId.length>0)out.matchId=payload.matchId;
  if(Number.isFinite(payload.moveX)&&Number.isFinite(payload.moveZ)){
    const clamp=n=>Math.max(-1,Math.min(1,n));out.moveX=clamp(payload.moveX);out.moveZ=clamp(payload.moveZ);if(typeof payload.assist==='boolean')out.assist=payload.assist;if(typeof payload.autoReach==='boolean')out.autoReach=payload.autoReach;
  }
  if(actionSet.has(payload.action)){
    if(payload.action!=='shot')out.action=payload.action;
    else if(shotSet.has(payload.shot)&&Number.isFinite(payload.power)){
      out.action='shot';out.shot=payload.shot;if(['attack','defend','smash','auto'].includes(payload.smart))out.smart=payload.smart;out.power=Math.max(.05,Math.min(1,payload.power));
      if(typeof payload.technique==='string'&&/^[a-zA-Z][a-zA-Z0-9]{0,31}$/.test(payload.technique))out.technique=payload.technique;
      const g=payload.swipe;if(g&&typeof g==='object'&&['forehand','backhand','drive','drop','net','smash'].includes(g.type)&&Number.isFinite(g.velocity)&&Number.isFinite(g.aim))out.swipe={type:g.type,velocity:Math.max(0,Math.min(8,g.velocity)),...(Number.isFinite(g.length)?{length:Math.max(0,Math.min(1.25,g.length))}:{}),aim:Math.max(-1,Math.min(1,g.aim)),backhand:g.backhand===true,downward:g.downward===true,...(Number.isFinite(g.launchMultiplier)?{launchMultiplier:Math.max(0,Math.min(1,g.launchMultiplier))}:{}),...(g.serve===true&&Number.isFinite(g.elevation)?{serve:true,elevation:Math.max(-1,Math.min(1,g.elevation))}:{})};
      const a=payload.stickAim;if(!out.swipe&&a&&typeof a==='object'&&Number.isFinite(a.x)&&Number.isFinite(a.depth))out.stickAim={x:Math.max(-1,Math.min(1,a.x)),depth:Math.max(-1,Math.min(1,a.depth))};
    }
  }
  return out.action||Object.hasOwn(out,'moveX')?out:null;
}
class LatestQueue {
  constructor(send,{maxActions=0,maxAge=400,now=()=>Date.now()}={}) {
    this.send=send;this.maxActions=maxActions;this.maxAge=maxAge;this.now=now;
    this.latest=null;this.actions=[];this.inFlight=false;
  }
  enqueue(payload,discrete=false){
    if(discrete&&this.maxActions){if(this.actions.length===this.maxActions)this.actions.shift().resolve(false);}
    return new Promise(resolve=>{
      const job={payload,resolve,at:this.now()};
      if(discrete&&this.maxActions)this.actions.push(job);
      else{this.latest?.resolve(false);this.latest=job;}
      this.drain();
    });
  }
  clear(){
    for(const j of this.actions)j.resolve(false);this.actions=[];this.latest?.resolve(false);this.latest=null;
    // Maintain inFlight across reset: no unbounded sends while underlying promise is stalled.
  }
  async drain(){
    if(this.inFlight)return;
    this.inFlight=true;
    try{
      while(this.actions.length||this.latest){
        const job=this.actions.shift()||this.latest;if(job===this.latest)this.latest=null;
        if(this.now()-job.at>this.maxAge){job.resolve(false);continue;}
        try{job.resolve(await this.send(job.payload));}catch{job.resolve(false);}
      }
    }finally{this.inFlight=false;}
  }
}

class ArenaNetwork {
  constructor({client,arena=globalThis.Arena,onStatus=()=>{},onRoom=()=>{},onError=()=>{},onResult=()=>{},resultReceipts=false,pollMs=1200,heartbeatMs=10000,autoReconnect=true}={}) {
    this.client=client; this.arena=arena; this.onStatus=onStatus; this.onRoom=onRoom; this.onError=onError; this.onResult=onResult;this.resultReceipts=!!resultReceipts;this.resultState=null;this.resultPayload=null;this.resultPromise=null;this.lastResultCheck=0;this.resultUnsubscribe=null;this.resultErrors=0;this.activeMatchId=null;this.lastAcceptedSnapshotSeq=-1;this.roomPollMisses=0;this.receiptRoundClosed=false;this.pollMs=pollMs;
    this.inputSeq=0; this.sendFailures=0;this.heartbeatMs=heartbeatMs;this.autoReconnect=autoReconnect;
    this.lastHeartbeat=0;this.lastSnapshotAt=0;this.lastInputAt=new Map();this.clockBySlot=new Map();this.rateBySlot=new Map();this.repairDelay=1000;this.repairTimer=null;
    this.snapshotQueue=new LatestQueue(payload=>this.send(this.stateChannel,'snapshot',payload),{maxAge:500});
    this.inputQueue=new LatestQueue(payload=>this.send(this.inputChannel,'input',{...payload,seq:(this.inputSeq=Math.max(this.inputSeq+1,Date.now()*1000)),sentAt:Date.now()}),{maxActions:4,maxAge:450}); this.channels=[]; this.subscribed=new Set(); this.expectedChannels=0; this.room=null; this.user=null; this.active=false; this.readyTransport=false; this.pollTimer=null; this.state=null; this.generation=0;
  }
  status(state,message){this.state=state; this.onStatus(state,message);}
  // Supabase can recover its socket itself; explicitly rebuild if it has not.
  interrupted(message){
    if(!this.room||this.closing||this.leaving)return;
    this.readyTransport=false;this.lastHeartbeat=0;
    this.snapshotQueue.clear();this.inputQueue.clear();
    this.arena?.setNetworkConnected?.(false);
    if(this.state!=='reconnecting')this.status('reconnecting',message);
    this.scheduleRepair();
  }
  restored(){
    if(!this.room||this.closing||this.leaving)return;
    clearTimeout(this.repairTimer);this.repairTimer=null;this.readyTransport=true;this.sendFailures=0;this.repairDelay=1000;
    this.lastSnapshotAt=Date.now();this.lastHeartbeat=0;this.arena?.setNetworkConnected?.(true);
    this.status(this.active?'playing':'lobby',this.active?'Live match reconnected':'Live connection established');
    this.onRoom(this.room,this.member,this.role);
  }
  scheduleRepair(){
    if(!this.autoReconnect||this.repairTimer||this.repairPromise||this.leaving||!this.room)return;
    this.repairTimer=setTimeout(async()=>{
      this.repairTimer=null;
      if(!this.room||this.readyTransport||this.leaving)return;
      try{await this.ensureTransport(true);}catch(e){
        this.onError(e);this.scheduleRepair();
      }
    },this.repairDelay);
  }
  acceptInput(slot,payload){
    if(!this.active||!this.readyTransport||this.role!=='host'||![1,2,3].includes(slot)||!this.room.members.some(m=>m.slot===slot))return false;
    const clean=sanitizeArenaInput(payload,true);if(!clean||clean.matchId&&this.activeMatchId&&clean.matchId!==this.activeMatchId)return false;
    const now=Date.now();
    // Use relative clock lag to discard old traffic without requiring exact clock synchronization.
    // This is a casual stale-input filter, not anti-cheat: sender timestamps can be falsified.
    if(Number.isFinite(payload.sentAt)){
      const offset=now-payload.sentAt,baseline=this.clockBySlot.get(slot);
      if(baseline!==undefined&&offset-baseline>1800)return false;
      this.clockBySlot.set(slot,Math.min(offset,baseline??offset));
    }
    let r=this.rateBySlot.get(slot);
    if(!r||now-r.start>=1000){r={start:now,count:0,actions:0};this.rateBySlot.set(slot,r);}
    if(++r.count>45||(clean.action&&++r.actions>12))return false;
    if(clean.seq<=(this.lastInputAt.get(slot)??0))return false;
    this.lastInputAt.set(slot,clean.seq);return this.arena.receiveInput(slot,clean);
  }
  async auth(){
    let {data,error}=await this.client.auth.getSession(); if(error) throw error;
    if(!data.session){
      // A lost refresh/session must not replace a live anonymous identity.
      if(this.room&&this.user?.id)throw Error('Room session temporarily unavailable');
      ({data,error}=await this.client.auth.signInAnonymously()); if(error) throw error;
    }
    if(!data.session?.access_token) throw Error('Unable to establish guest session');
    if(this.room&&this.user?.id&&this.user.id!==data.session.user?.id)throw Error('Room session identity changed');
    this.user=data.session.user; await this.client.realtime.setAuth(data.session.access_token);
    if(!this.authSubscription){
      const {data:subscription}=this.client.auth.onAuthStateChange?.((event,session)=>{
        if(session?.access_token) setTimeout(()=>{if(this.room&&this.user?.id!==session.user?.id)return;this.client.realtime.setAuth(session.access_token);},0);
      })||{};
      this.authSubscription=subscription?.subscription;
    }
  }
  async rpc(name,args){
    const {data,error}=await this.client.rpc(name,args); if(error) throw Error(error.message||String(error));return data;
  }
  async enter(action,{name='Guest',mode='singles',options={},code='',isPublic=false}={}){
    if(this.room) throw Error('Leave your current room first');
    if(this.leaving||this.setupInFlight||this.repairPromise)throw Error('Previous connection is still closing. Try again shortly.');
    this.status('connecting','Signing in as guest…');
    try {
      await this.auth();
      const args=action==='join'?{p_code:code.trim(),p_display_name:name}:{p_mode:mode,p_options:options,p_display_name:name,...(action==='create'?{p_public:isPublic}:{})};
      this.room=await this.rpc({join:'arena_join_room',create:'arena_create_room',matchmake:'arena_matchmake'}[action],args);
      if(this.room.status==='playing'&&this.room.members.some(m=>m.id===this.user.id&&m.slot===0)){
        // A refreshed host has lost authoritative game state; never silently reset a live score.
        await this.leave();throw Error('Host session restarted; the former match was closed. Create a fresh room.');
      }
      try{await this.setup();}catch(err){this.poll();this.interrupted('Live connection interrupted; retrying…');throw err;}this.poll();return this.room;
    }catch(err){this.status('error',err.message);throw err;}
  }
  async subscribe(topic,event,handler){
    const channel=this.client.channel(topic,{config:{private:true,broadcast:{self:false,ack:true}}});
    this.channels.push(channel);
    if(event)channel.on('broadcast',{event},({payload})=>{if(this.channels.includes(channel)&&!this.closing&&!this.leaving)handler(payload);});
    await new Promise((resolve,reject)=>{
      let done=false;
      const timer=setTimeout(()=>{done=true;reject(Error('Realtime subscription timed out'));},12000);
      channel.subscribe(status=>{
        if(!this.channels.includes(channel)||this.leaving)return;
        if(status==='SUBSCRIBED'){
          clearTimeout(timer);this.subscribed.add(channel);if(!done){done=true;resolve();}if(this.room&&!this.closing&&this.expectedChannels&&this.subscribed.size===this.expectedChannels&&!this.repairPromise&&!this.setupInFlight)this.restored();
        } else if(['CHANNEL_ERROR','TIMED_OUT','CLOSED'].includes(status)){
          clearTimeout(timer);this.subscribed.delete(channel);if(!done){done=true;reject(Error('Realtime unavailable: '+status));}
          else if(this.room && !this.closing){this.interrupted('Realtime reconnecting…');}
        }
      });
    });return channel;
  }
  async setup(){
    if(!this.room||this.leaving) throw Error('Missing room');
    this.setupInFlight=true;try{
    this.member=this.room.members.find(m=>m.id===this.user.id);
    if(!this.member) throw Error('Not in room');
    this.role=this.member.slot===0?'host':'guest';
    this.expectedChannels=this.role==='host'?(this.room.mode==='doubles'?4:2):2;
    this.status('connecting','Connecting live game channel…');
    const topic='arena:'+this.room.code;
    this.stateChannel=await this.subscribe(topic+':state',this.role==='guest'?'snapshot':null,payload=>{
      if(!payload||typeof payload!=='object'||!Number.isSafeInteger(payload.seq))return;
      if(!this.active){if(!this.pendingSnapshot||payload.seq>this.pendingSnapshot.seq)this.pendingSnapshot=payload;return;}
      this.applyLiveSnapshot(payload);

    });
    if(this.leaving||!this.room)throw Error('Room left');
    if(this.role==='host'){
      let slots=this.room.mode==='doubles'?[1,2,3]:[1];
      await Promise.all(slots.map(slot=>this.subscribe(topic+':input:'+slot,'input',payload=>{
        this.acceptInput(slot,payload);
      })));
    } else {
      this.inputChannel=await this.subscribe(topic+':input:'+this.member.slot,null);
    }
    if(this.leaving||!this.room)throw Error('Room left');if(this.subscribed.size!==this.expectedChannels)throw Error('Not all live channels connected');this.restored();
    if(this.room.status==='playing') this.activate();
    }finally{this.setupInFlight=false;}
  }
  applyLiveSnapshot(payload){
    // A delayed old-round packet cannot change the current input epoch or
    // make the watchdog believe a frozen guest received a fresh snapshot.
    if(payload.seq<=this.lastAcceptedSnapshotSeq)return false;
    try{if(this.arena.applySnapshot(payload)===false)return false;}catch(e){this.onError(e);return false;}
    this.lastAcceptedSnapshotSeq=payload.seq;this.lastSnapshotAt=Date.now();
    if(typeof payload.matchId==='string'&&this.activeMatchId!==payload.matchId){this.inputQueue.clear();this.activeMatchId=payload.matchId;}
    if(payload.receiptEligible===false)this.receiptRoundClosed=true;
    return true;
  }
  isRoomRecord(data,code){return data&&data.code===code&&Array.isArray(data.members)&&['lobby','playing','closed'].includes(data.status);}
  async closeFromServer(code,gen,message){
    if(!this.room||this.room.code!==code||gen!==this.generation)return;
    // Hold the live court and scoreboard instead of silently switching to
    // an offline bot or sending the player back to the Home/Join screens.
    const preserveGame=this.active&&['ready','flight','point','ending','nextgame','interval','recovery'].includes(this.arena.getStats?.()?.phase);
    if(preserveGame){this.readyTransport=false;this.arena?.setNetworkConnected?.(false);}
    if(this.resultPayload)await Promise.race([this.checkResult(),new Promise(resolve=>setTimeout(resolve,1500))]);
    if(!this.room||this.room.code!==code||gen!==this.generation)return;
    await this.leave(false,{preserveGame});this.status('closed',message);
  }
  poll(){
    clearTimeout(this.pollTimer);
    const gen=++this.generation;
    const tick=async()=>{
      if(!this.room||gen!==this.generation)return;
      try {
        let data;
        const now=Date.now();
        if(now-this.lastHeartbeat>=this.heartbeatMs&&!this.heartbeatUnavailable){
          try{data=await this.rpc('arena_heartbeat',{p_code:this.room.code,p_connected:this.readyTransport});this.lastHeartbeat=now;}
          catch(e){if(/Could not find the function|PGRST202|function.*does not exist/i.test(e.message)){this.heartbeatUnavailable=true;this.onError(Error('Heartbeat migration not installed; room expiry disabled.'));}else throw e;}
        }
        if(data===undefined)data=await this.rpc('arena_room_json',{p_code:this.room.code});
        if(gen!==this.generation)return;
        const code=this.room.code;
        if(this.isRoomRecord(data,code)&&data.status==='closed'){await this.closeFromServer(code,gen,'Room closed by a player or expired after a disconnection.');return;}
        if(!this.isRoomRecord(data,code)||!data.members.some(m=>m.id===this.user.id)){
          // Null can also mean auth unavailable. Confirm repeated misses
          // with a fresh authenticated direct query, never one ambiguous
          // poll. The existing realtime game keeps running if healthy.
          this.roomPollMisses++;
          if(this.readyTransport&&this.state!=='checking')this.status('checking','Checking room connection…');
          if(this.roomPollMisses>=3){
            await this.auth();
            // Supabase getSession is local; getUser verifies the token and
            // identity with Auth before interpreting a null room RPC.
            if(typeof this.client.auth.getUser==='function'){
              const {data:verified,error}=await this.client.auth.getUser();
              if(error||verified?.user?.id!==this.user.id)throw Error('Room authentication could not be verified');
            }
            if(!this.room||this.room.code!==code||gen!==this.generation)return;
            const confirmed=await this.rpc('arena_room_json',{p_code:code});
            if(!this.room||this.room.code!==code||gen!==this.generation)return;
            if(confirmed===null||this.isRoomRecord(confirmed,code)&&(confirmed.status==='closed'||!confirmed.members.some(m=>m.id===this.user.id))){await this.closeFromServer(code,gen,'Room no longer available to this session.');return;}
            if(this.isRoomRecord(confirmed,code)&&confirmed.members.some(m=>m.id===this.user.id))data=confirmed;
            else throw Error('Room status temporarily unavailable');
          }else{
            if(this.room&&gen===this.generation)this.pollTimer=setTimeout(tick,this.pollMs);
            return;
          }
        }
        this.roomPollMisses=0;
        this.room=data;this.member=data.members.find(m=>m.id===this.user.id);this.onRoom(this.room,this.member,this.role);
        if(this.state==='checking'&&this.readyTransport)this.status(this.active?'playing':'lobby',this.active?'Live room confirmed':'Live connection established');
        if(data.status==='playing'&&!this.active && this.readyTransport) this.activate();
        if(this.resultPayload&&now-this.lastResultCheck>3000)await this.checkResult();
        if(!this.room||gen!==this.generation)return;
        if(this.active&&this.role==='guest'&&this.readyTransport&&this.lastSnapshotAt&&now-this.lastSnapshotAt>10000)this.interrupted('No live game update received; retrying…');
      } catch(e){this.onError(e);if(this.room&&gen===this.generation)this.interrupted('Lobby connection interrupted; retrying…');}
      if(this.room&&gen===this.generation)this.pollTimer=setTimeout(tick,this.pollMs);
    };this.pollTimer=setTimeout(tick,this.pollMs);
  }
  emitResult(record){this.resultState=record;this.onResult({...record,matchId:record?.matchId??this.resultPayload?.p_match_id});}
  async submitResult(stats){
    if(!this.resultReceipts||!this.room||!this.member||!this.active||stats?.phase!=='result')return;
    if(this.receiptRoundClosed||this.resultPayload&&this.resultPayload.p_match_id!==stats?.matchId){this.onResult({status:'rematch_casual',matchId:stats?.matchId});return;}
    if(this.resultPromise)return this.resultPromise;
    const code=this.room.code,slot=this.member.slot;
    if(typeof stats.matchId!=='string'||!Array.isArray(stats.gameScores)||!stats.gameScores.length)return;
    this.resultPayload={p_code:code,p_match_id:stats.matchId,p_game_scores:stats.gameScores.map(score=>slot%2?[...score].reverse():[...score])};
    this.emitResult({status:'submitting'});
    this.resultPromise=this.rpc('arena_submit_match_receipt',this.resultPayload).then(r=>{if(this.room?.code===code){this.resultErrors=0;this.emitResult(r||{status:'unavailable'});}return r;}).catch(e=>{if(this.room?.code===code){this.resultErrors++;this.emitResult({status:this.resultErrors>=5?'unavailable':'retry',message:e.message});}this.onError(e);return null;}).finally(()=>{this.resultPromise=null;});
    return this.resultPromise;
  }
  async checkResult(){
    if(!this.resultPayload||!this.room||this.resultPromise||['agreed','disputed','closed_unconfirmed','unavailable'].includes(this.resultState?.status))return;
    const code=this.room.code;this.lastResultCheck=Date.now();
    try{
      const r=await this.rpc('arena_match_receipt',{p_code:code});
      if(this.room?.code!==code)return;
      if(r?.submitted){this.resultErrors=0;this.emitResult(r);}
      else if(this.resultPayload){const again=await this.rpc('arena_submit_match_receipt',this.resultPayload);if(this.room?.code===code){this.resultErrors=0;this.emitResult(again||{status:'unavailable'});}}
    }catch(e){if(this.room?.code===code){this.resultErrors++;this.emitResult({status:this.resultErrors>=5?'unavailable':'retry',message:e.message});}}
  }
  async ensureTransport(force=false){
    if(this.readyTransport&&!force)return;
    clearTimeout(this.repairTimer);this.repairTimer=null;
    if(this.repairPromise)return this.repairPromise;
    this.repairPromise=(async()=>{
      if(!this.room)throw Error('Join a room first');
      this.readyTransport=false;this.lastHeartbeat=0;this.sendFailures=0;this.arena?.setNetworkConnected?.(false);this.snapshotQueue.clear();this.inputQueue.clear();this.status('reconnecting','Rebuilding live connection…');
      this.closing=true;
      const old=this.channels.splice(0);this.subscribed.clear();
      try{await Promise.allSettled(old.map(c=>this.client.removeChannel(c)));}finally{this.closing=false;}
      if(this.leaving||!this.room)throw Error('Room left');
      if(this.client.realtime?.disconnect)this.client.realtime.disconnect();
      await this.auth();if(this.leaving||!this.room)throw Error('Room left');await this.setup();
      if(!this.readyTransport)throw Error('Realtime connection not ready. Try reconnect again.');
    })();
    try{await this.repairPromise;}catch(e){this.repairDelay=Math.min(this.repairDelay*2,15000);throw e;}finally{this.repairPromise=null;if(!this.readyTransport)this.scheduleRepair();}
  }
  gameReady(){
    if(!this.arena?.connectNetwork||!this.arena?.startMatch)return false;
    const graphics=this.arena.getGraphics?.();
    return !graphics?.webgl||graphics.modelStatus==='ready';
  }
  async ready(value=true){
    await this.ensureTransport();
    if(value&&!this.gameReady())throw Error('Your game is still loading. Wait for the athlete model or switch to Lite mode.');
    this.room=await this.rpc('arena_set_ready',{p_code:this.room.code,p_ready:value});this.member=this.room.members.find(m=>m.id===this.user.id);this.onRoom(this.room,this.member,this.role);return this.room;
  }
  async start(){
    if(this.role!=='host')throw Error('Only the host can start');await this.ensureTransport();
    if(!this.gameReady())throw Error('Your game is still loading. Wait for the athlete model or switch to Lite mode.');
    this.room=await this.rpc('arena_start_room',{p_code:this.room.code});this.activate();return this.room;
  }
  activate(){
    if(this.active||!this.readyTransport) return;
    if(!this.arena?.connectNetwork||!this.arena?.startMatch)throw Error('Game does not support multiplayer integration');
    // A guest can receive the host's start while its native assets are
    // loading. Keep the subscribed room/pending snapshot and let polling
    // retry; never announce PLAYING for an engine that failed to start.
    if(!this.gameReady()){this.status('connecting','Room started • waiting for your athlete model…');return false;}
    this.active=true;
    try{
      this.resultUnsubscribe?.();this.resultPayload=this.resultState=null;this.lastResultCheck=0;this.resultErrors=0;this.activeMatchId=null;this.lastAcceptedSnapshotSeq=-1;this.receiptRoundClosed=false;
      if(this.resultReceipts&&this.arena.on)this.resultUnsubscribe=this.arena.on('matchEnd',stats=>{void this.submitResult(stats);});
      this.arena.connectNetwork({
        role:this.role,localSlot:this.member.slot,members:this.room.members.map(m=>({slot:m.slot,name:m.name})),remoteSlots:this.room.members.filter(m=>m.slot!==this.member.slot).map(m=>m.slot),
        cancelInput:()=>this.inputQueue.clear(),
        sendInput:payload=>{if(this.active&&this.readyTransport&&this.role==='guest'){const clean=sanitizeArenaInput(payload);if(clean)return this.inputQueue.enqueue(clean,!!clean.action);}},
        sendSnapshot:snapshot=>{if(this.active&&this.readyTransport&&this.role==='host'){if(typeof snapshot.matchId==='string')this.activeMatchId=snapshot.matchId;return this.snapshotQueue.enqueue(this.receiptRoundClosed?{...snapshot,receiptEligible:false}:snapshot);}}

      });
      if(this.arena.startMatch({...this.room.options,mode:this.room.mode,multiplayer:true})===false)throw Error('Game could not start. Wait for model loading and reconnect.');
      if(this.role==='guest'&&this.pendingSnapshot){this.applyLiveSnapshot(this.pendingSnapshot);this.pendingSnapshot=null;}
      this.status('playing','Live match connected');this.onRoom(this.room,this.member,this.role);
    }catch(e){this.active=false;this.resultUnsubscribe?.();this.resultUnsubscribe=null;this.arena?.disconnectNetwork?.();this.status('error',e.message);throw e;}
  }
  restart(){
    if(!this.active||this.role!=='host'||!this.readyTransport||this.room?.status!=='playing')return false;
    if(!this.arena?.restartOnlineMatch)return false;
    const previous=this.receiptRoundClosed;
    // DB receipts are immutable and one per room. Restarting an unfinished
    // round preserves eligibility; rematches after completion are casual.
    if(this.arena.getStats?.()?.phase==='result'||this.resultPayload)this.receiptRoundClosed=true;
    this.snapshotQueue.clear();this.inputQueue.clear();
    if(!this.arena.restartOnlineMatch()){this.receiptRoundClosed=previous;return false;}
    return true;
  }
  async send(channel,event,payload){
    if(!channel||!this.readyTransport||!this.subscribed.has(channel))return false;
    try{const result=await channel.send({type:'broadcast',event,payload});if(result!=='ok')throw Error('Send failed: '+result);if(!this.channels.includes(channel)||this.leaving)return false;this.sendFailures=0;return true;}
    catch(e){if(!this.channels.includes(channel)||this.leaving)return false;this.onError(e);if(++this.sendFailures>=3&&this.readyTransport)this.interrupted('Connection interrupted; retrying…');return false;}
  }
  async leave(notify=true,{preserveGame=false}={}){
    this.leaving=true;this.closing=true;this.generation++;clearTimeout(this.pollTimer);clearTimeout(this.repairTimer);this.repairTimer=null;this.snapshotQueue.clear();this.inputQueue.clear();this.readyTransport=false;
    if(this.resultPromise)await Promise.race([this.resultPromise,new Promise(resolve=>setTimeout(resolve,1500))]);
    if(notify&&this.room){try{await this.rpc('arena_leave_room',{p_code:this.room.code});}catch(e){this.onError(e);}}
    this.active=false;this.readyTransport=false;this.resultUnsubscribe?.();this.resultUnsubscribe=null;this.resultPayload=null;this.activeMatchId=null;this.receiptRoundClosed=false;
    if(!preserveGame&&this.arena?.disconnectNetwork)this.arena.disconnectNetwork();
    await Promise.allSettled(this.channels.splice(0).map(c=>this.client.removeChannel(c)));
    this.channels=[];this.subscribed.clear();this.expectedChannels=0;this.room=null;this.member=null;this.pendingSnapshot=null;this.role=null;this.inputSeq=0;this.rateBySlot.clear();this.lastInputAt.clear();this.clockBySlot.clear();this.lastHeartbeat=0;this.lastSnapshotAt=0;this.roomPollMisses=0;this.lastAcceptedSnapshotSeq=-1;this.closing=false;this.leaving=false;this.status('idle','Not in a room');this.onRoom(null,null,null);
  }
}
async function createArenaNetwork(options={}){
  let client=options.client;
  if(!client){
    const config=globalThis.ARENA_SUPABASE_CONFIG;
    if(!config?.url||!config?.anonKey)throw Error('Online multiplayer has not been configured on this deployment.');
    const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
    client=createClient(config.url,config.anonKey,{auth:{persistSession:true,detectSessionInUrl:false,storage:window.sessionStorage,storageKey:'arena-guest-auth'},realtime:{worker:true,params:{eventsPerSecond:30}}});
  }
  return new ArenaNetwork({resultReceipts:globalThis.ARENA_SUPABASE_CONFIG?.resultReceipts===true,...options,client});
}
if(typeof module!=='undefined')module.exports={ArenaNetwork,createArenaNetwork,LatestQueue,sanitizeArenaInput,parseArenaRoomCode,arenaRoomInviteLink};
if(typeof window!=='undefined')window.ArenaNetwork={ArenaNetwork,createArenaNetwork,parseArenaRoomCode,arenaRoomInviteLink};
