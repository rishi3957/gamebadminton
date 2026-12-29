/* Six distinct directional selections. Coordinates are CSS pixels, independent
   of render scale and device pixel ratio. Lower diagonals choose the nearer
   side/Smash; an actual swipe must cross the dead zone. */
export const SWIPE_DIRECTIONS=Object.freeze([
 ['forehand',0,-1,'↑','CLEAR'],['drop',1,-1,'↗','DROP'],['drive',1,0,'→','DRIVE'],
 ['smash',0,1,'↓','SMASH'],['backhand',-1,0,'←','BH'],['net',-1,-1,'↖','NET']
]);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// Native event time survives a slow render frame. Older browser events
// may use epoch time; normalize both and reject stale/future bad timestamps.
export function swipeEventTime(stamp,now,origin){
 if(Number.isFinite(stamp)&&stamp>1e12&&Number.isFinite(origin))stamp-=origin;
 return Number.isFinite(stamp)&&stamp>=0&&stamp<=now+1&&stamp>=now-10000?Math.min(stamp,now):now;
}
const gestureTime=e=>swipeEventTime(e.timeStamp,performance.now(),performance.timeOrigin);
export function swipeDeadZone(width,height){const size=Math.min(width,height);return Number.isFinite(size)&&size>0?clamp(size*.095,12,24):18;}
/* One monotonic swipe charge from directional selection, separate from
   historical button/key quick-tap semantics. The actual serve is fixed .58. */
export function swipePower(ms,{type='forehand',stamina=100,backhand=false,serving=false}={}){
 if(serving)return .58;
 stamina=clamp(Number.isFinite(stamina)?stamina:100,0,100);
 const ceiling=stamina>=60?1:.56+.44*stamina/60,base=Math.min(type==='forehand'&&!backhand?.32:.58,ceiling);
 const duration=650+(100-stamina)*3.2,t=clamp(((Number.isFinite(ms)?ms:0)-82)/(duration-82),0,1);
 return base+(ceiling-base)*t;
}
export function swipeDirection(dx,dy,deadZone=18,previous=null){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<deadZone)return null;
 let selected=null,best=-Infinity;
 for(const [type,x,y] of SWIPE_DIRECTIONS){const dot=(dx*x+dy*y)/Math.hypot(x,y);if(dot>best){best=dot;selected=type}}
 // A deliberate turn still selects immediately, but small angular tremor
 // around a sector edge does not restart a held charge.
 if(previous&&previous!==selected){
  const spec=SWIPE_DIRECTIONS.find(d=>d[0]===previous),len=Math.hypot(dx,dy);
  if(spec){const [,x,y]=spec,prior=(dx*x+dy*y)/Math.hypot(x,y),a=Math.acos(clamp(best/len,-1,1)),b=Math.acos(clamp(prior/len,-1,1));if(b-a<8*Math.PI/180)return previous;}
 }
 return selected;
}
export function installSwipeShotMode(actions){
 const STORE='arena.shot-input-mode.v1',doc=document,body=doc.body,shots=doc.querySelector('.touch-shots');
 if(!shots)return null;
 const pad=doc.createElement('div');pad.id='arena-swipe-pad';pad.hidden=true;pad.setAttribute('role','group');pad.setAttribute('aria-label','Swipe shot pad: up clear, up-right drop, right drive, down smash, left backhand, up-left net. Hold after swiping for power, release to strike.');
 pad.innerHTML='<div class="swipe-guide" aria-hidden="true">'+SWIPE_DIRECTIONS.map(([type,x,y,arrow,label])=>'<span data-swipe-choice="'+type+'"><b>'+arrow+'</b><small>'+label+'</small></span>').join('')+'<span class="swipe-centre"><strong>SWIPE</strong><small>HOLD / RELEASE</small></span></div><div class="swipe-selected" hidden><span class="swipe-name" role="status" aria-live="polite"></span><small class="swipe-power" aria-hidden="true"></small></div>';
 shots.append(pad);
 let mode='buttons';try{if(localStorage.getItem(STORE)==='swipe')mode='swipe'}catch{}
 let gesture=null,menuObserver=null;
 function display(type){
  const label=pad.querySelector('.swipe-name'),serving=actions.isServing();
  for(const e of pad.querySelectorAll('[data-swipe-choice]')){e.classList.toggle('selected',e.dataset.swipeChoice===type);const spec=SWIPE_DIRECTIONS.find(d=>d[0]===e.dataset.swipeChoice);e.querySelector('small').textContent=serving?(spec[0]==='backhand'||spec[0]==='drop'||spec[0]==='net'?'SHORT':'FLICK'):actions.guideLabel?.(spec[0],spec[4])||spec[4]}
  pad.dataset.selected=type||'';pad.dataset.serving=String(serving);label.parentElement.hidden=!type;
  label.textContent=type?(serving?(type==='backhand'||type==='drop'||type==='net'?'SHORT SERVE':'FLICK SERVE'):actions.label(type)):'';
  if(!type){pad.dataset.power='';pad.querySelector('.swipe-power').textContent='';}
 }
 function cancel(){
  if(gesture){const old=gesture;gesture=null;actions.cancel(old);try{if(pad.hasPointerCapture(old.id))pad.releasePointerCapture(old.id)}catch{}}
  display(null);pad.classList.remove('gesturing');
 }
 function select(type,now=performance.now()){
  if(!gesture||!type||type===gesture.type)return;
  const g=gesture;g.type=type;g.started=now;
  g.powerAt=(at=performance.now())=>swipePower(at-g.started,{type:g.type,stamina:actions.stamina(),backhand:actions.backhand(),serving:g.state.serving});
  g.paintPower=power=>{const n=String(Math.round(power*100));if(pad.dataset.power!==n){pad.dataset.power=n;pad.querySelector('.swipe-power').textContent=' · '+n+'%';}};
  display(type);actions.select(type,g.started,g);g.paintPower(g.powerAt(now));
 }
 function begin(e){
  if(mode!=='swipe'||gesture||e.button!==0&&e.pointerType!=='touch')return;
  const state=actions.begin();if(!state)return;
  if(e.cancelable)e.preventDefault();
  const bounds=pad.getBoundingClientRect();gesture={id:e.pointerId,x:e.clientX,y:e.clientY,type:null,started:0,state,deadZone:swipeDeadZone(bounds.width,bounds.height)};pad.dataset.deadZone=String(gesture.deadZone);pad.classList.add('gesturing');display(null);
  try{pad.setPointerCapture(e.pointerId)}catch{}
 }
 function move(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  if(e.cancelable)e.preventDefault();
  if(!actions.valid(gesture.state)){cancel();return}
  const type=swipeDirection(e.clientX-gesture.x,e.clientY-gesture.y,gesture.deadZone,gesture.type);if(type)select(type,gestureTime(e));else if(gesture.type){actions.cancel(gesture);gesture.type=null;gesture.started=0;display(null)}
 }
 function release(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  if(e.cancelable)e.preventDefault();
  // Final displacement is authoritative; returning inside the dead zone
  // cancels the selection rather than accidentally playing a shot.
  const current=gesture,now=gestureTime(e),type=swipeDirection(e.clientX-current.x,e.clientY-current.y,current.deadZone,current.type);
  if(type&&actions.valid(current.state)){select(type,now);current.releasedAt=now;const power=current.powerAt(now);current.paintPower(power);gesture=null;actions.release(type,current.started,current,power);display(null);pad.classList.remove('gesturing');}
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
