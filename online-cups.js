/* Real casual tournaments; all scores come from mutually agreed server receipts. */
(() => {
'use strict';
const cfg=globalThis.ARENA_SUPABASE_CONFIG||{};
let cup=null,net=null,dialog=null,busy=false,pollTimer=null,lastReceipt=null;
const rounds=['Quarterfinals','Semifinals','Final'];
const $=s=>dialog.querySelector(s);
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e;};
function status(text){$('.cup-status').textContent=text;}
function remember(code){try{if(code)sessionStorage.setItem('arena-current-cup',code);else sessionStorage.removeItem('arena-current-cup');}catch{}}
function saved(){try{return sessionStorage.getItem('arena-current-cup')||'';}catch{return '';}}
async function network(){net=await window.ArenaMultiplayer.getNetwork();await net.auth();return net;}
function name(id){return cup?.entries.find(e=>e.id===id)?.name||'TBD';}
function poll(){
 clearTimeout(pollTimer);if(!dialog?.open||!cup||['finished','cancelled'].includes(cup.status))return;
 pollTimer=setTimeout(async()=>{if(!dialog?.open)return;if(!busy){try{await fetchCup('get',cup.code,false);}catch(e){status(e.message);}}poll();},4000);
}
function render(){
 const active=!!cup;
 $('.cup-setup').hidden=active;$('.cup-content').hidden=!active;
 if(!active)return;
 $('.cup-code').textContent=cup.code;
 $('.cup-meta').textContent=cup.entries.length+'/8 players · '+cup.target+' points · '+({lobby:'Registration open',playing:'In progress',finished:'Completed',cancelled:'Cancelled'}[cup.status]||cup.status);
 const owner=cup.owner===cup.you;
 $('.cup-start').hidden=!owner||cup.status!=='lobby';$('.cup-start').disabled=cup.entries.length!==8;
 $('.cup-cancel').hidden=!owner||!['lobby','playing'].includes(cup.status);
 $('.cup-leave').hidden=owner||cup.status!=='lobby';
 $('.cup-new').hidden=!['finished','cancelled'].includes(cup.status);
 $('.cup-champion').hidden=cup.status!=='finished';$('.cup-champion').textContent=cup.winner?'🏆 Champion · '+name(cup.winner):'';
 const roster=$('.cup-roster');roster.replaceChildren();
 for(const e of cup.entries){const item=el('span',e.seed+' · '+e.name+(e.id===cup.you?' (You)':''),'cup-person');roster.append(item);}
 const bracket=$('.cup-bracket');bracket.replaceChildren();
 for(let round=1;round<=3;round++){
  const col=el('section',null,'cup-round');col.append(el('h3',rounds[round-1]));
  const matches=cup.matches.filter(m=>m.round===round);
  if(!matches.length){col.append(el('p','Awaiting bracket','cup-muted'));}
  for(const m of matches){
   const item=el('article',null,'cup-match');if([m.a,m.b].includes(cup.you))item.classList.add('cup-your-match');
   const left=el('div',name(m.a),m.winner===m.a&&m.a?'cup-won':'');
   const right=el('div',name(m.b),m.winner===m.b&&m.b?'cup-won':'');
   item.append(left,right);
   const scored=m.scores?.map(s=>s.join('–')).join(' / ');
   item.append(el('small',scored||(m.roomActive?'Live room reserved':m.a&&m.b?'Waiting to play':'Pending previous round')));
   col.append(item);
  }bracket.append(col);
 }
 const match=cup.matches.find(m=>!m.winner&&m.a&&m.b&&[m.a,m.b].includes(cup.you));
 $('.cup-play').hidden=!match||cup.status!=='playing';
 $('.cup-play').textContent=match?((match.roomActive?'Open':'Create')+' match vs '+name(match.a===cup.you?match.b:match.a)):'Open assigned match';
}
async function fetchCup(action,code,show=true){
 const n=await network(),nameInput=$('[name=cupName]').value.trim()||'Guest',target=Number($('[name=cupTarget]').value)||21;
 cup=await n.rpc('arena_cup_action',{p_action:action,p_code:code||null,p_name:nameInput,p_target:target});
 remember(cup?.code);render();
 if(show)status(cup?'Cup '+cup.status+'. Casual, unranked matches.':'Choose a cup to join or create.');
 return cup;
}
async function run(action){
 if(busy)return;busy=true;
 try{
  if(!cfg.onlineCups)throw Error('Online cups are not enabled on this deployment.');
  if(action==='new'){cup=null;remember(null);render();status('Create or join another cup.');return;}
  if(action==='copy'){if(!cup?.code)throw Error('No cup code');try{await navigator.clipboard.writeText(cup.code);status('Cup code copied. Share it with up to seven friends.');}catch{status('Share cup code '+cup.code+' with your friends.');}return;}
  if(action==='create')await fetchCup('create',null);
  else if(action==='join'){
   const code=$('[name=cupCode]').value.trim();if(!/^\d{6}$/.test(code))throw Error('Enter the six-digit cup code.');
   await fetchCup('join',code);
  }else if(action==='cancel'){
   if(!confirm('Cancel this cup? Completed results remain saved.'))return;
   await fetchCup('cancel',cup.code);
  }else if(action==='play'){
   const state=await fetchCup('open',cup.code),m=state.matches.find(m=>!m.winner&&m.room&&m.a&&m.b&&[m.a,m.b].includes(state.you));
   if(!m)throw Error('No match is currently assigned.');
   await window.ArenaMultiplayer.joinAssignedRoom(m.room,name(state.you));dialog.close();
  }else if(['get','start','leave'].includes(action))await fetchCup(action,cup.code);
 }catch(e){status(e.message||'Cup action failed.');}
 finally{busy=false;poll();}
}
function setup(){
 if(dialog)return;
 dialog=document.createElement('dialog');dialog.id='arena-cup-dialog';dialog.className='arena-cup-dialog';
 dialog.innerHTML=`<div class="cup-shell"><header><div><span>ONLYBADMINTON · COMMUNITY</span><h2>Online Cup</h2></div><button class="cup-close" aria-label="Close online cup">✕</button></header><p class="cup-status" role="status">Create or join a private cup.</p>
 <div class="cup-setup"><label>Player name<input name="cupName" maxlength="30" placeholder="Guest"></label><label>Game points<select name="cupTarget"><option value="21">21 points</option><option value="15">15 points</option><option value="7">7 points</option></select></label><button data-cup-action="create" class="primary">Create private cup</button><label>Six-digit cup code<input name="cupCode" inputmode="numeric" maxlength="6" pattern="[0-9]{6}" placeholder="000000"></label><button data-cup-action="join">Join cup</button><small>Eight actual players. Share the cup code with friends. No simulated participants, rating points or money prizes.</small></div>
 <div class="cup-content" hidden><div class="cup-code-card"><span>CUP CODE</span><strong class="cup-code"></strong><button data-cup-action="copy" class="cup-copy">Copy code</button><small class="cup-meta"></small></div><div class="cup-roster"></div><div class="cup-bracket"></div><div class="cup-champion" hidden></div><button class="primary cup-start" data-cup-action="start" hidden>Start bracket</button><button class="primary cup-play" data-cup-action="play" hidden>Open assigned match</button><div class="cup-actions"><button data-cup-action="get">Refresh</button><button class="cup-leave" data-cup-action="leave" hidden>Leave lobby</button><button class="cup-cancel" data-cup-action="cancel" hidden>Cancel cup</button><button class="cup-new" data-cup-action="new" hidden>New cup</button></div><small>Both players must complete the match and agree on the result. A disputed or abandoned room does not advance anyone. The assigned players can start a fresh room after abandoning a match.</small></div></div>`;
 document.body.append(dialog);$('.cup-close').onclick=()=>dialog.close();
 dialog.addEventListener('close',()=>clearTimeout(pollTimer));
 dialog.addEventListener('click',e=>{const b=e.target.closest('[data-cup-action]');if(b&&!b.disabled)void run(b.dataset.cupAction);});
}
window.ArenaCup={
 open(){setup();if(!dialog.open)dialog.showModal();if(!cfg.onlineCups){status('Online cup setup is not yet enabled.');return;}const code=saved();if(code){$('[name=cupCode]').value=code;void fetchCup('get',code).catch(e=>{cup=null;remember(null);render();status(e.message);}).finally(poll);}else render();},
 confirmedReceipt(record){const code=window.ArenaMultiplayer?.network?.room?.options?.cupCode;if(!cfg.onlineCups||!code||record.matchId===lastReceipt)return;lastReceipt=record.matchId;setup();void fetchCup('get',code,false).catch(()=>{});},
 getState:()=>cup
};
})();
