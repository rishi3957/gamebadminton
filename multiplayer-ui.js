(() => {
  const overlay=document.createElement('dialog');overlay.className='arena-online';
  overlay.innerHTML=`<div class="arena-online-shell">
  <header><div><span class="arena-online-kicker">CASUAL REAL-TIME MULTIPLAYER</span><h2>Play online</h2></div><button class="arena-online-close" aria-label="Close">✕</button></header>
  <p class="arena-online-status" role="status">Unranked matches with real players. No bots in online rooms.</p><p class="arena-online-invite-banner" role="status" hidden></p>
  <div class="arena-online-setup"><label>Player name<input name="displayName" maxlength="30" value="Guest"></label>
  <label>Match type<select name="mode"><option value="singles">Singles (2 players)</option><option value="doubles">Doubles (4 players)</option></select></label>
  <div class="arena-online-row"><button data-action="create" class="primary">Create private room</button><button data-action="matchmake">Find public match</button></div>
  <label>Room code<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="000000" autocomplete="off"></label><button data-action="join">Join room</button>
  <small>Create a private room and send the invite link to a friend, or join with their six-digit code. No account required. Rooms expire after prolonged disconnection. Match results are casual and unranked.</small></div>
  <div class="arena-online-lobby" hidden><div class="arena-online-room-card"><div class="arena-online-code">ROOM CODE <strong></strong></div><span class="arena-online-occupancy"></span><div class="arena-online-share-row"><button type="button" data-invite-action="copy-link" class="primary">Copy invite link</button><button type="button" data-invite-action="copy-code">Copy code</button><button type="button" data-invite-action="share" hidden>Share</button></div><input class="arena-online-invite-link" aria-label="Room invite link" readonly><p class="arena-online-share-feedback" role="status" aria-live="polite"></p></div><p class="arena-online-ready-help">Invite your friends. Everyone must press Ready; the host starts once all slots are filled.</p><ul></ul>
  <div class="arena-online-row"><button data-action="ready" class="primary">Ready</button><button data-action="start" hidden disabled>Start match</button></div>
  <button data-action="reconnect">Reconnect</button><button data-action="leave">Leave room</button></div>
  </div>`;
  document.body.append(overlay);
  const q=s=>overlay.querySelector(s);
  const status=q('.arena-online-status'),setup=q('.arena-online-setup'),lobby=q('.arena-online-lobby');
  let network=null,busy=false,matchOptions={},inviteRoom=null,networkPromise=null;
  const codeInput=q('[name=code]'),nameInput=q('[name=displayName]'),inviteBanner=q('.arena-online-invite-banner'),shareFeedback=q('.arena-online-share-feedback');
  const roomCode=value=>window.ArenaNetwork?.parseArenaRoomCode?.(value,location.href)??null;
  const linkFor=code=>window.ArenaNetwork?.arenaRoomInviteLink?.(code,location.href)??'';
  try{const saved=sessionStorage.getItem('arena-room-display-name');if(saved)nameInput.value=saved.slice(0,30);}catch{}
  function clearInviteQuery(){
    inviteRoom=null;inviteBanner.hidden=true;
    try{const u=new URL(location.href);if(u.searchParams.has('room')){u.searchParams.delete('room');history.replaceState(history.state,'',u.href);}}catch{}
  }
  function forgetRoom(){
    try{sessionStorage.removeItem('arena-last-room');}catch{}
    clearInviteQuery();
  }
  function setInvite(code){
    inviteRoom=code;codeInput.value=code;inviteBanner.textContent='You have been invited to room '+code+'. Enter your name, then tap Join room.';inviteBanner.hidden=false;
  }
  codeInput.addEventListener('paste',e=>{
    const pasted=roomCode(e.clipboardData?.getData('text'));if(pasted){e.preventDefault();codeInput.value=pasted;if(inviteRoom&&pasted!==inviteRoom){inviteRoom=null;inviteBanner.hidden=true;}}
  });
  codeInput.addEventListener('input',()=>{codeInput.value=codeInput.value.replace(/[^0-9]/g,'').slice(0,6);if(inviteRoom&&codeInput.value!==inviteRoom){inviteRoom=null;inviteBanner.hidden=true;}});
  async function copyText(text,what){
    if(!text)return;
    try{if(!navigator.clipboard?.writeText)throw Error('Clipboard unavailable');await navigator.clipboard.writeText(text);shareFeedback.textContent=what+' copied.';return;}catch{}
    const el=q('.arena-online-invite-link'),original=el.value;
    try{el.value=text;el.focus();el.select();el.setSelectionRange(0,text.length);if(document.execCommand?.('copy')){shareFeedback.textContent=what+' copied.';return;}}catch{}finally{el.value=original;}
    el.focus();el.select();shareFeedback.textContent='Clipboard blocked. Select and copy the invite link manually.';
  }
  async function inviteAction(action){
    const code=network?.room?.code,link=linkFor(code);if(!code||!link)return;
    if(action==='copy-code')return copyText(code,'Room code');
    if(action==='share'&&navigator.share){
      try{await navigator.share({title:'OnlyBadminton Arena',text:'Join my private badminton room '+code,url:link});shareFeedback.textContent='Invite shared.';return;}catch(e){if(e?.name==='AbortError')return;}
    }
    return copyText(link,'Invite link');
  }
  overlay.querySelectorAll('[data-invite-action]').forEach(el=>el.addEventListener('click',()=>void inviteAction(el.dataset.inviteAction)));
  q('[data-invite-action=share]').hidden=typeof navigator.share!=='function';
  function waitForArena(){
    if(window.Arena)return Promise.resolve(window.Arena);
    return new Promise((resolve,reject)=>{
      const timer=setTimeout(()=>{window.removeEventListener('arena-ready',ready);reject(Error('Game did not finish loading. Refresh and try again.'));},20000);
      function ready(){clearTimeout(timer);resolve(window.Arena);}
      window.addEventListener('arena-ready',ready,{once:true});
    });
  }
  let explicitRoomOptions=false;
  const notice=document.createElement('aside');notice.id='onlineConnectionNotice';notice.hidden=true;
  notice.innerHTML='<span role="status" aria-live="polite"></span><div><button type="button" data-connection-action="reconnect">RECONNECT</button><button type="button" data-connection-action="exit">LEAVE MATCH</button></div>';
  document.querySelector('#stage')?.append(notice);
  const noticeText=notice.querySelector('[role=status]'),reconnect=notice.querySelector('[data-connection-action=reconnect]'),exit=notice.querySelector('[data-connection-action=exit]');
  const liveCourt=()=>['ready','flight','point','ending','nextgame','interval','recovery'].includes(window.Arena?.getStats?.()?.phase);
  function paintConnection(state,message){
    const waiting=['checking','reconnecting','connecting','error'].includes(state),closed=state==='closed';
    notice.hidden=!(liveCourt()&&(closed||waiting&&network?.active));if(notice.hidden)return;
    notice.dataset.state=state;noticeText.textContent=closed?'ROOM CLOSED · '+message:state==='checking'?'Checking room connection… Match continues if connected.':message||'Reconnecting live match…';
    reconnect.hidden=closed||state==='checking';exit.textContent=closed?'MAIN MENU':'LEAVE MATCH';exit.hidden=state==='checking';
  }
  reconnect.onclick=()=>{if(!network?.room)return;reconnect.disabled=true;Promise.resolve(network.ensureTransport(true)).catch(e=>setStatus('reconnecting',e.message)).finally(()=>{reconnect.disabled=false;});};
  exit.onclick=()=>{notice.hidden=true;window.Arena?.openMenu();};
  const setStatus=(state,message)=>{
    status.textContent=message;status.dataset.state=state;paintConnection(state,message);
    if(state==='playing'&&overlay.open&&!explicitRoomOptions){window.ArenaCareer?.hide();overlay.close();}
    // Losing a transport or a room is not permission to navigate the player
    // away from their live court. The notice offers explicit actions instead.
  };
  const renderResult=record=>{
    const el=document.getElementById('onlineResultStatus');if(!el)return;
    const state=record?.status;
    if(state==='agreed')window.ArenaCup?.confirmedReceipt?.(record);
    if(record?.matchId&&window.Arena?.getStats?.()?.matchId!==record.matchId)return;
    el.hidden=false;
    el.textContent=state==='rematch_casual'?'Casual rematch · first match receipt retained':state==='agreed'?'Result agreed by all '+record.expected+' players · casual match receipt':state==='disputed'?'Players reported different scores · result not confirmed':state==='closed_unconfirmed'?'Room closed before every player confirmed · no result receipt':state==='pending'?'Waiting for score agreement · '+record.count+'/'+record.expected+' players':state==='submitting'?'Recording casual result…':state==='retry'?'Result agreement pending · reconnect to retry':'Result receipt unavailable · casual match only';
  };
  const renderRoom=(room,member,role)=>{
    setup.hidden=!!room;lobby.hidden=!room;
    if(!room)return;
    const roomEl=q('.arena-online-code strong');
    if(roomEl.textContent!==room.code){roomEl.textContent=room.code;shareFeedback.textContent='';}
    const inviteField=q('.arena-online-invite-link'),inviteHref=linkFor(room.code);if(inviteField.value!==inviteHref)inviteField.value=inviteHref;
    const capacity=room.mode==='singles'?2:4,connected=room.members.filter(m=>m.connected!==false).length,readyCount=room.members.filter(m=>m.ready&&m.connected!==false).length;
    q('.arena-online-occupancy').textContent=connected+' / '+capacity+' connected · '+readyCount+' ready';
    clearInviteQuery();try{sessionStorage.setItem('arena-last-room',room.code);}catch{}
    const ul=q('ul');ul.replaceChildren();
    for(let slot=0;slot<(room.mode==='singles'?2:4);slot++){
      const item=room.members.find(m=>m.slot===slot);const li=document.createElement('li');
      const player=document.createElement('span');player.textContent=(slot%2?'Far ':'Near ')+(slot<2?'1':'2')+' · '+(item?.name||'Waiting for player')+(item?.id===member?.id?' (You)':'')+(item?.slot===0?' · Host':'');
      const ready=document.createElement('b'); ready.textContent=item?(item.connected===false?'Away':item.ready?'Ready':'Not ready'):'Open';ready.dataset.ready=String(!!item?.ready);li.append(player,ready);ul.append(li);
    }
    q('[data-action=ready]').textContent=member?.ready?'Not ready':'Ready';
    const loading=!network?.gameReady?.();
    q('[data-action=ready]').disabled=room.status!=='lobby'||!network?.readyTransport||loading&&!member?.ready;
    q('.arena-online-ready-help').textContent=loading?'Preparing your athlete model… Ready becomes available when the game loads.':connected<capacity?'Send the invite link to fill the open slot'+(capacity-connected>1?'s.':'.'):readyCount<capacity?'Everyone is here. Each player must press Ready.':role==='host'?'All players are ready. Start the match.':'All players are ready. Waiting for the host to start.';
    const start=q('[data-action=start]');start.hidden=role!=='host';start.disabled=room.status!=='lobby'||!network?.readyTransport||loading||room.members.length!==capacity||readyCount!==capacity;
  };
  async function getNetwork(){
   if(network)return network;
   if(!networkPromise)networkPromise=(async()=>{
     const arena=await waitForArena();
     arena.on?.('menu',()=>{notice.hidden=true;});arena.on?.('matchStart',()=>{notice.hidden=true;});arena.on?.('matchEnd',()=>{notice.hidden=true;});
     if(!window.ArenaNetwork?.createArenaNetwork)throw Error('Online module unavailable. Refresh and try again.');
     network=await window.ArenaNetwork.createArenaNetwork({arena,onStatus:setStatus,onRoom:renderRoom,onResult:renderResult,onError:e=>console.error('Arena online:',e.message)});
     return network;
   })().finally(()=>{networkPromise=null;});
   return networkPromise;
  }
  const run=async action=>{
    if(busy)return;
    busy=true;const el=q('[data-action='+action+']');if(el)el.setAttribute('aria-busy','true');
    try {
      await getNetwork();
      if(action==='ready')await network.ready(!network.member.ready);
      else if(action==='start')await network.start();
      else if(action==='reconnect')await network.ensureTransport(true);
      else if(action==='leave'){const playing=network.active;await network.leave();forgetRoom();renderRoom(null);if(playing){overlay.close();window.Arena?.openMenu();}}
      else {
        const code=roomCode(codeInput.value);
        if(action==='join'&&!code)throw Error('Enter the six-digit room code or paste an invite link.');
        const name=nameInput.value.trim().slice(0,30)||'Guest';nameInput.value=name;
        try{sessionStorage.setItem('arena-room-display-name',name);}catch{}
        await network.enter(action,{name,mode:q('[name=mode]').value,options:matchOptions,code:code||''});
      }
    }catch(e){setStatus('error',e.message);if(network?.room)renderRoom(network.room,network.member,network.role);}
    finally{busy=false;if(el)el.removeAttribute('aria-busy');}
  };
  overlay.querySelectorAll('[data-action]').forEach(el=>el.addEventListener('click',()=>run(el.dataset.action)));
  codeInput.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();e.stopPropagation();void run('join');}});
  q('.arena-online-close').onclick=()=>overlay.close();
  overlay.addEventListener('close',()=>{explicitRoomOptions=false;});
  window.ArenaMultiplayer={
    open(options={}){
      const {graphics,inviteCode,fromMatch,...rules}=options;if(fromMatch||network?.active)explicitRoomOptions=true;
      if(Object.keys(rules).length)matchOptions=rules;
      const invited=roomCode(inviteCode??inviteRoom);
      if(invited&&!network?.room)setInvite(invited);
      else try{if(!codeInput.value)codeInput.value=roomCode(sessionStorage.getItem('arena-last-room'))||'';}catch{}
      if(options.mode==='singles'||options.mode==='doubles')q('[name=mode]').value=options.mode;
      if(!overlay.open)overlay.showModal();
      if(network?.room)renderRoom(network.room,network.member,network.role);
    },
    async leave(){if(network)await network.leave();forgetRoom();},
    getNetwork,
    async joinAssignedRoom(code,name){
      const n=await getNetwork();
      if(n.room&&n.room.code!==code){if(window.Arena?.getStats?.()?.phase==='result'||n.room.status==='closed')await n.leave();else throw Error('Leave the current match before joining your cup room.');}
      this.open({mode:'singles'});codeInput.value=code;nameInput.value=name||'Guest';
      if(!n.room)await n.enter('join',{code,name:name||'Guest'});
      else renderRoom(n.room,n.member,n.role);
    },
    get network(){return network;}
  };
  document.addEventListener('click',e=>{if(e.target.closest?.('[data-arena-online]'))window.ArenaMultiplayer.open();});
  // Only prefill and open the invitation. The player explicitly chooses
  // their name and taps Join; a link never silently creates a guest session.
  const deepCode=roomCode(new URLSearchParams(location.search).get('room'));
  if(deepCode){
    setInvite(deepCode);
    const openInvite=()=>{
      const show=()=>setTimeout(()=>window.ArenaMultiplayer.open({inviteCode:deepCode}),0);
      if(document.body.classList.contains('arena-booting'))window.addEventListener('arena-boot-ready',show,{once:true});else show();
    };
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',openInvite,{once:true});else openInvite();
  }
})();
