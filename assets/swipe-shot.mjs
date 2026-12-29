/* Six distinct directional selections. Coordinates are CSS pixels, independent
   of render scale and device pixel ratio. Lower diagonals choose the nearer
   side/Smash; an actual swipe must cross the dead zone. */
export const SWIPE_DIRECTIONS=Object.freeze([
 ['forehand',0,-1,'↑','CLEAR'],['drop',1,-1,'↗','DROP'],['drive',1,0,'→','DRIVE'],
 ['smash',0,1,'↓','SMASH'],['backhand',-1,0,'←','BH'],['net',-1,-1,'↖','NET']
]);
export function swipeDirection(dx,dy,deadZone=18){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<deadZone)return null;
 let selected=null,best=-Infinity;
 for(const [type,x,y] of SWIPE_DIRECTIONS){const dot=(dx*x+dy*y)/Math.hypot(x,y);if(dot>best){best=dot;selected=type}}
 return selected;
}
export function installSwipeShotMode(actions){
 const STORE='arena.shot-input-mode.v1',doc=document,body=doc.body,shots=doc.querySelector('.touch-shots');
 if(!shots)return null;
 const pad=doc.createElement('div');pad.id='arena-swipe-pad';pad.hidden=true;pad.setAttribute('role','group');pad.setAttribute('aria-label','Swipe shot pad: up clear, up-right drop, right drive, down smash, left backhand, up-left net. Hold after swiping for power, release to strike.');
 pad.innerHTML='<div class="swipe-guide" aria-hidden="true">'+SWIPE_DIRECTIONS.map(([type,x,y,arrow,label])=>'<span data-swipe-choice="'+type+'"><b>'+arrow+'</b><small>'+label+'</small></span>').join('')+'<span class="swipe-centre"><strong>SWIPE</strong><small>HOLD / RELEASE</small></span></div><div class="swipe-selected" role="status" aria-live="polite"></div>';
 shots.append(pad);
 let mode='buttons';try{if(localStorage.getItem(STORE)==='swipe')mode='swipe'}catch{}
 let gesture=null,menuObserver=null;
 function display(type){
  const label=pad.querySelector('.swipe-selected'),serving=actions.isServing();
  for(const e of pad.querySelectorAll('[data-swipe-choice]')){e.classList.toggle('selected',e.dataset.swipeChoice===type);const spec=SWIPE_DIRECTIONS.find(d=>d[0]===e.dataset.swipeChoice);e.querySelector('small').textContent=serving?(spec[0]==='backhand'||spec[0]==='drop'||spec[0]==='net'?'SHORT':'FLICK'):actions.guideLabel?.(spec[0],spec[4])||spec[4]}
  pad.dataset.selected=type||'';pad.dataset.serving=String(serving);
  label.textContent=type?(serving?(type==='backhand'||type==='drop'||type==='net'?'SHORT SERVE':'FLICK SERVE'):actions.label(type)):'';
 }
 function cancel(){
  if(gesture){const old=gesture;gesture=null;actions.cancel(old);try{if(pad.hasPointerCapture(old.id))pad.releasePointerCapture(old.id)}catch{}}
  display(null);pad.classList.remove('gesturing');
 }
 function select(type){
  if(!gesture||!type)return;if(!gesture.started)gesture.started=performance.now();
  if(type!==gesture.type){gesture.type=type;actions.select(type,gesture.started,gesture);display(type)}
 }
 function begin(e){
  if(mode!=='swipe'||gesture||e.button!==0&&e.pointerType!=='touch')return;
  const state=actions.begin();if(!state)return;
  if(e.cancelable)e.preventDefault();
  gesture={id:e.pointerId,x:e.clientX,y:e.clientY,type:null,started:0,state};pad.classList.add('gesturing');display(null);
  try{pad.setPointerCapture(e.pointerId)}catch{}
 }
 function move(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  if(e.cancelable)e.preventDefault();
  if(!actions.valid(gesture.state)){cancel();return}
  const type=swipeDirection(e.clientX-gesture.x,e.clientY-gesture.y);if(type)select(type);else if(gesture.type){actions.cancel(gesture);gesture.type=null;gesture.started=0;display(null)}
 }
 function release(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  if(e.cancelable)e.preventDefault();
  // Final displacement is authoritative; returning inside the dead zone
  // cancels the selection rather than accidentally playing a shot.
  const current=gesture,type=swipeDirection(e.clientX-current.x,e.clientY-current.y);
  if(type&&actions.valid(current.state)){select(type);gesture=null;actions.release(type,current.started,current);display(null);pad.classList.remove('gesturing');}
  else cancel();
 }
 pad.addEventListener('pointerdown',begin);pad.addEventListener('pointermove',move);pad.addEventListener('pointerup',release);
 for(const name of ['pointercancel','lostpointercapture'])pad.addEventListener(name,e=>{if(gesture?.id===e.pointerId)cancel()});
 pad.addEventListener('contextmenu',e=>e.preventDefault());
 window.addEventListener('resize',cancel);window.addEventListener('blur',cancel);
 function sync(){
  body.classList.toggle('arena-swipe-mode',mode==='swipe');pad.hidden=mode!=='swipe';display(null);
  for(const input of doc.querySelectorAll('[data-arena-shot-input]'))input.value=mode;
  window.ArenaTouchLayout?.apply();
 }
 function set(next){
  if(!['buttons','swipe'].includes(next)||!actions.canSwitch())return false;
  cancel();mode=next;try{localStorage.setItem(STORE,mode)}catch{}sync();return true;
 }
 function addEntry(root){
  if(!root||root.querySelector('[data-arena-shot-input]'))return;
  const wrap=doc.createElement('label');wrap.className='arena-shot-input-pref';
  wrap.innerHTML='<span>Shot input</span><select data-arena-shot-input aria-label="Shot input mode"><option value="buttons">Buttons</option><option value="swipe">Swipe gestures</option></select><small>Swipe: ↑ Clear · ↗ Drop · → Drive · ↓ Smash · ← Backhand · ↖ Net. Start on the pad; hold after choosing for power.</small>';
  const input=wrap.querySelector('select');input.value=mode;input.addEventListener('change',()=>{if(!set(input.value))input.value=mode});root.append(wrap);
 }
 function menus(){
  const career=doc.querySelector('#arena-career');if(career){const card=[...career.querySelectorAll('.ac-card')].find(e=>e.querySelector('h2')?.textContent==='Controls');if(card)addEntry(card)}
  addEntry(doc.querySelector('#pauseOverlay .panel'));
 }
 function observeCareer(){const career=doc.querySelector('#arena-career');if(!career||menuObserver)return false;menuObserver=new MutationObserver(menus);menuObserver.observe(career,{childList:true,subtree:true});menus();return true}
 menus();if(!observeCareer()){const observer=new MutationObserver(()=>{if(observeCareer())observer.disconnect()});observer.observe(body,{childList:true})}
 // Serve state and BH modifier share the game's existing state; do not
 // duplicate mechanics nor create separate shot buttons.
 const obs=new MutationObserver(()=>{if(!gesture)display(null);else display(gesture.type)});
 obs.observe(shots,{attributes:true,attributeFilter:['class']});
 const bh=doc.querySelector('#bhToggle');if(bh)obs.observe(bh,{attributes:true,attributeFilter:['aria-pressed']});
 const api={get:()=>mode,set,cancel};window.ArenaSwipeMode=api;sync();return api;
}
