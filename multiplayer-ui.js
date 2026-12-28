(() => {
  const overlay=document.createElement('dialog');overlay.className='arena-online';
  overlay.innerHTML=`<div class="arena-online-shell">
  <header><div><span class="arena-online-kicker">CASUAL REAL-TIME MULTIPLAYER</span><h2>Play online</h2></div><button class="arena-online-close" aria-label="Close">✕</button></header>
  <p class="arena-online-status" role="status">Unranked matches with real players. No bots in online rooms.</p>
  <div class="arena-online-setup"><label>Player name<input name="displayName" maxlength="30" value="Guest"></label>
  <label>Match type<select name="mode"><option value="singles">Singles (2 players)</option><option value="doubles">Doubles (4 players)</option></select></label>
  <div class="arena-online-row"><button data-action="create" class="primary">Create private room</button><button data-action="matchmake">Find public match</button></div>
  <label>Room code<input name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" placeholder="000000"></label><button data-action="join">Join room</button>
  <small>Share the room code with trusted friends. Rooms expire after prolonged disconnection. Match results are casual and unranked.</small></div>
  <div class="arena-online-lobby" hidden><div class="arena-online-code">ROOM <strong></strong></div><ul></ul>
  <div class="arena-online-row"><button data-action="ready" class="primary">Ready</button><button data-action="start" hidden disabled>Start match</button></div>
  <button data-action="reconnect">Reconnect</button><button data-action="leave">Leave room</button></div>
  </div>`;
  document.body.append(overlay);
  const q=s=>overlay.querySelector(s);
  const status=q('.arena-online-status'),setup=q('.arena-online-setup'),lobby=q('.arena-online-lobby');
  let network=null,busy=false,matchOptions={};
  const setStatus=(state,message)=>{status.textContent=message;status.dataset.state=state;if(state==='playing'&&overlay.open){window.ArenaCareer?.hide();overlay.close();}if(state==='closed'&&window.Arena?.getStats?.()?.phase!=='result'){window.Arena?.openMenu();if(!overlay.open)overlay.showModal();}if((state==='error'||state==='reconnecting')&&network?.active&&!overlay.open)overlay.showModal();};
  const renderResult=record=>{
    const el=document.getElementById('onlineResultStatus');if(!el)return;el.hidden=false;
    const state=record?.status;
    el.textContent=state==='agreed'?'Result agreed by all '+record.expected+' players · casual match receipt':state==='disputed'?'Players reported different scores · result not confirmed':state==='closed_unconfirmed'?'Room closed before every player confirmed · no result receipt':state==='pending'?'Waiting for score agreement · '+record.count+'/'+record.expected+' players':state==='submitting'?'Recording casual result…':state==='retry'?'Result agreement pending · reconnect to retry':'Result receipt unavailable · casual match only';
    if(state==='agreed')window.ArenaCup?.confirmedReceipt?.(record);
  };
  const renderRoom=(room,member,role)=>{
    setup.hidden=!!room;lobby.hidden=!room;
    if(!room)return;
    q('.arena-online-code strong').textContent=room.code;try{sessionStorage.setItem('arena-last-room',room.code);}catch{}
    const ul=q('ul');ul.replaceChildren();
    for(let slot=0;slot<(room.mode==='singles'?2:4);slot++){
      const item=room.members.find(m=>m.slot===slot);const li=document.createElement('li');
      const player=document.createElement('span');player.textContent=(slot%2?'Far ':'Near ')+(slot<2?'1':'2')+' · '+(item?.name||'Waiting for player')+(item?.id===member?.id?' (You)':'');
      const ready=document.createElement('b'); ready.textContent=item?(item.connected===false?'Away':item.ready?'Ready':'Not ready'):'Open';ready.dataset.ready=String(!!item?.ready);li.append(player,ready);ul.append(li);
    }
    q('[data-action=ready]').textContent=member?.ready?'Not ready':'Ready';
    q('[data-action=ready]').disabled=room.status!=='lobby';
    const start=q('[data-action=start]');start.hidden=role!=='host';start.disabled=room.status!=='lobby'||room.members.length!==(room.mode==='singles'?2:4)||!room.members.every(m=>m.ready&&m.connected!==false);
  };
  async function getNetwork(){
   if(!network)network=await window.ArenaNetwork.createArenaNetwork({onStatus:setStatus,onRoom:renderRoom,onResult:renderResult,onError:e=>console.error('Arena online:',e.message)});
   return network;
  }
  const run=async action=>{
    if(busy)return;
    busy=true;const el=q('[data-action='+action+']');if(el)el.setAttribute('aria-busy','true');
    try {
      await getNetwork();
      if(action==='ready')await network.ready(!network.member.ready);
      else if(action==='start')await network.start();
      else if(action==='reconnect')await network.ensureTransport(true);
      else if(action==='leave'){const playing=network.active;await network.leave();try{sessionStorage.removeItem('arena-last-room');}catch{}renderRoom(null);if(playing)window.Arena?.openMenu();}
      else {
        const code=q('[name=code]').value.trim();
        if(action==='join'&&!/^\d{6}$/.test(code))throw Error('Enter the six-digit room code.');
        await network.enter(action,{name:q('[name=displayName]').value,mode:q('[name=mode]').value,options:matchOptions,code});
      }
    }catch(e){setStatus('error',e.message);if(network?.room)renderRoom(network.room,network.member,network.role);}
    finally{busy=false;if(el)el.removeAttribute('aria-busy');}
  };
  overlay.querySelectorAll('[data-action]').forEach(el=>el.addEventListener('click',()=>run(el.dataset.action)));
  q('.arena-online-close').onclick=()=>overlay.close();
  window.ArenaMultiplayer={
    open(options={}){
      const {graphics,...rules}=options;matchOptions=rules;try{if(!q('[name=code]').value)q('[name=code]').value=sessionStorage.getItem('arena-last-room')||'';}catch{} if(options.mode==='singles'||options.mode==='doubles')q('[name=mode]').value=options.mode;
      if(!overlay.open)overlay.showModal();
      if(network?.room)renderRoom(network.room,network.member,network.role);
    },
    leave:()=>network?.leave(),
    getNetwork,
    async joinAssignedRoom(code,name){
      const n=await getNetwork();
      if(n.room&&n.room.code!==code){if(window.Arena?.getStats?.()?.phase==='result'||n.room.status==='closed')await n.leave();else throw Error('Leave the current match before joining your cup room.');}
      this.open({mode:'singles'});q('[name=code]').value=code;q('[name=displayName]').value=name||'Guest';
      if(!n.room)await n.enter('join',{code,name:name||'Guest'});
      else renderRoom(n.room,n.member,n.role);
    },
    get network(){return network;}
  };
  document.querySelectorAll('[data-arena-online]').forEach(el=>el.addEventListener('click',()=>window.ArenaMultiplayer.open()));
})();
