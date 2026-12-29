/* Local-device touch positions. No game input is attached to editor copies. */
(() => {
 const STORE='arena.touch-layout.v1', selector='#joystick,.mobile-controls button,#assist';
 const key=e=>e.id||e.dataset.mobileShot;
 const orientation=()=>document.body.classList.contains('mobile-landscape')?'landscape':'portrait';
 const controls=()=>Array.from(document.querySelectorAll(selector));
 const box=e=>{const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}};
 const finite=Number.isFinite, gap=3;
 const overlaps=(a,b,g=gap)=>a.x<b.x+b.w+g&&a.x+a.w+g>b.x&&a.y<b.y+b.h+g&&a.y+a.h+g>b.y;
 const getSaved=()=>{try{return JSON.parse(localStorage.getItem(STORE))||{}}catch{return {}}};
 let saved=getSaved(), editor, draft, model, drag, opener, resizeId;
 function measure(){
  const group=document.querySelector('.mobile-controls'),stage=document.querySelector('#stage');if(!group||!stage)return null;
  const items=controls();for(const e of items)e.style.removeProperty('translate');
  group.classList.add('layout-measure');
  const base=Object.fromEntries(items.map(e=>[key(e),box(e)]));
  group.classList.remove('layout-measure');
  if(!base.joystick?.w)return null;
  const court=box(stage),leftKeys=['joystick','lunge','dive','sprint','split'], rightKeys=['backhand','forehand','drop','net','drive','smash','bhToggle','jump'];
  const leftMax=Math.max(...leftKeys.map(k=>base[k].x+base[k].w))+7;
  const rightMin=Math.min(...rightKeys.map(k=>base[k].x))-7;
  const lowestHeader=Math.min(...rightKeys.map(k=>base[k].y),...leftKeys.map(k=>base[k].y));
  const obstacles=[...document.querySelectorAll('.scoreboard,.telemetry,.shot-meter,.callout,.control-head .statusline,.formation-hud,.guided-lesson,.shot-heading .touch-label')].filter(e=>!e.hidden).map(e=>({rect:box(e),name:e.classList.contains('scoreboard')?'Score':e.classList.contains('shot-meter')?'Timing':e.classList.contains('telemetry')?'Stats':''})).filter(o=>o.rect.w>0&&o.rect.h>0);
  return {base,court,leftKeys,rightKeys,leftMax,rightMin,lowestHeader,heading:box(document.querySelector('.shot-heading')),obstacles,w:innerWidth,h:innerHeight,orientation:orientation()};
 }
 function rectOf(m,k,layout){const b=m.base[k],v=layout[k];return {...b,x:b.x+(Array.isArray(v)&&finite(v[0])?v[0]*m.w:0),y:b.y+(Array.isArray(v)&&finite(v[1])?v[1]*m.h:0)}}
 function valid(m,k,r,layout){
  const c=m.court,b=m.base[k],left=m.leftKeys.includes(k),right=m.rightKeys.includes(k);
  const minX=c.x+5,maxX=c.x+c.w-5;
  const minY=Math.max(c.y+45,m.lowestHeader-(m.orientation==='portrait'?50:20),right?m.heading.y:0);
  if(r.x<minX||r.x+r.w>maxX||r.y<minY||r.y+r.h>c.y+c.h-5)return false;
  if(left&&r.x+r.w>m.leftMax||right&&r.x<m.rightMin)return false;
  // Auto-footwork stays out of the playfield; let it move along bottom center.
  if(k==='assist'&&(Math.abs(r.x-b.x)>18||Math.abs(r.y-b.y)>18))return false;
  // Do not move through score, energy, timing or gameplay status.
  if(m.obstacles.some(o=>overlaps(r,o.rect,4)))return false;
  return Object.keys(m.base).every(other=>other===k||!overlaps(r,rectOf(m,other,layout)));
 }
 function safeLayout(m,raw){
  if(!raw||typeof raw!=='object')return {};
  const result={};
  // Iterate until invalid placements (including ones invalidated by another
  // rejected offset) are removed. Defaults are always the fallback.
  for(const [k,v] of Object.entries(raw))if(m.base[k]&&Array.isArray(v)&&v.length===2&&v.every(x=>finite(x)&&Math.abs(x)<1))result[k]=v;
  let changed=true;while(changed){changed=false;for(const k of Object.keys(result))if(!valid(m,k,rectOf(m,k,result),result)){delete result[k];changed=true;}}
  return result;
 }
 function paint(m,layout){const swipe=document.body.classList.contains('arena-swipe-mode')&&document.querySelector('#arena-swipe-pad'),reserved=swipe&&!swipe.hidden?box(swipe):null;for(const e of controls()){const k=key(e),v=layout[k],wouldOverlap=reserved&&['bhToggle','jump','assist','joystick','lunge','dive','sprint','split'].includes(k)&&v&&overlaps(rectOf(m,k,layout),reserved);if(v&&!wouldOverlap)e.style.translate=(v[0]*m.w)+'px '+(v[1]*m.h)+'px';else e.style.removeProperty('translate');}}
 function apply(){if(!document.body.classList.contains('mobile-ui')||editor&&!editor.hidden)return;const m=measure();if(m)paint(m,safeLayout(m,saved[m.orientation]));}
 function labels(k){return {joystick:'MOVE',bhToggle:'BH MOD',assist:'AUTO',backhand:'BACKHAND',forehand:'FOREHAND'}[k]||k.toUpperCase()}
 function placeEditor(){
  const area=editor.querySelector('.arena-layout-items');area.replaceChildren();
  for(const o of model.obstacles){if(!o.name)continue;const e=document.createElement('div');e.className='arena-layout-obstacle';e.textContent=o.name;setRect(e,o.rect);area.append(e)}
  for(const k of Object.keys(model.base)){const e=document.createElement('button');e.type='button';e.className='arena-layout-control';e.dataset.key=k;e.textContent=labels(k);e.setAttribute('aria-label','Move '+labels(k)+' control');setRect(e,rectOf(model,k,draft));area.append(e)}
 }
 function setRect(e,r){Object.assign(e.style,{left:r.x+'px',top:r.y+'px',width:r.w+'px',height:r.h+'px'})}
 function hint(s){editor.querySelector('.arena-layout-help').textContent=s}
 function intro(){hint((document.body.classList.contains('arena-swipe-mode')?'Swipe pad stays fixed. Shot button edits apply in Buttons mode. ':'Drag or swap controls; arrow keys also move. Keep the middle court clear. ')+(model.orientation==='portrait'?'Portrait':'Landscape')+' layout.')}
 function open(e){
  if(!document.body.classList.contains('mobile-ui'))return;
  const arena=window.Arena;if(arena&&arena.getStats().phase!=='menu'&&!arena.isPaused())return;
  opener=e;model=measure();if(!model)return;draft=safeLayout(model,saved[model.orientation]);
  editor.hidden=false;paint(model,draft);placeEditor();intro();editor.querySelector('[data-layout-action=save]').focus({preventScroll:true});
 }
 function close(action){
  if(action==='save'){saved={...saved,[model.orientation]:draft};try{localStorage.setItem(STORE,JSON.stringify(saved))}catch{}}
  editor.hidden=true;drag=null;apply();opener?.focus({preventScroll:true});opener=null;
 }
 function tryMove(k,x,y,e){
  const b=model.base[k],proposal={...b,x,y},next={...draft,[k]:[(x-b.x)/model.w,(y-b.y)/model.h]};
  if(!valid(model,k,proposal,next)){e.dataset.blocked='true';hint('Keep controls separated and away from the center and HUD.');return;}
  delete e.dataset.blocked;draft=next;setRect(e,proposal);intro();
 }
 function init(){
  if(editor)return;editor=document.createElement('div');editor.id='arena-layout-editor';editor.hidden=true;editor.setAttribute('role','dialog');editor.setAttribute('aria-modal','true');editor.setAttribute('aria-label','Customize touch controls');
  editor.innerHTML='<div class="arena-layout-court"></div><div class="arena-layout-items"></div><div class="arena-layout-tools"><strong>Control layout</strong><button type="button" data-layout-action="reset">Reset</button><button type="button" data-layout-action="cancel">Cancel</button><button type="button" data-layout-action="save">Save</button><p class="arena-layout-help" role="status"></p></div>';
  document.body.append(editor);
  editor.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-key]');if(!b||drag)return;e.preventDefault();const r=rectOf(model,b.dataset.key,draft);drag={id:e.pointerId,b,k:b.dataset.key,start:r,dx:e.clientX-r.x,dy:e.clientY-r.y};b.dataset.active='true';b.setPointerCapture(e.pointerId)});
  editor.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)tryMove(drag.k,e.clientX-drag.dx,e.clientY-drag.dy,drag.b)});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])editor.addEventListener(name,e=>{if(drag?.id===e.pointerId){if(name==='pointerup'&&drag.b.dataset.blocked==='true'){
    // An intentional drop on another same-zone control swaps their centers.
    const k=drag.k,side=model.leftKeys.includes(k)?model.leftKeys:model.rightKeys.includes(k)?model.rightKeys:[];
    const other=side.find(n=>{if(n===k)return false;const r=rectOf(model,n,draft);return e.clientX>=r.x&&e.clientX<=r.x+r.w&&e.clientY>=r.y&&e.clientY<=r.y+r.h});
    if(other){const a=drag.start,b=rectOf(model,other,draft),ka=model.base[k],kb=model.base[other];
      const ra={...ka,x:b.x+(b.w-ka.w)/2,y:b.y+(b.h-ka.h)/2},rb={...kb,x:a.x+(a.w-kb.w)/2,y:a.y+(a.h-kb.h)/2};
      const next={...draft,[k]:[(ra.x-ka.x)/model.w,(ra.y-ka.y)/model.h],[other]:[(rb.x-kb.x)/model.w,(rb.y-kb.y)/model.h]};
      if(valid(model,k,ra,next)&&valid(model,other,rb,next)){draft=next;setRect(drag.b,ra);setRect(editor.querySelector('[data-key='+other+']'),rb)}
    }
   }delete drag.b.dataset.active;delete drag.b.dataset.blocked;drag=null;intro()}});
  let toolbarTimer=null,suppressedTap=null;
  function runToolbar(action){if(editor.hidden)return;if(action==='reset'){draft={};placeEditor();intro();}else if(action==='save'||action==='cancel')close(action)}
  // Keep the editor above the court until the completed click. Touch browsers
  // sometimes omit click after a drag; allow a delayed fallback, suppressing
  // any late synthetic click until a new intentional pointerdown occurs.
  editor.addEventListener('pointerup',e=>{const action=e.target.dataset.layoutAction;if(!action||editor.hidden)return;clearTimeout(toolbarTimer);const x=e.clientX,y=e.clientY;toolbarTimer=setTimeout(()=>{if(editor.hidden)return;suppressedTap={x,y,until:performance.now()+1200};runToolbar(action)},450)});
  editor.addEventListener('click',e=>{const action=e.target.dataset.layoutAction;if(!action||editor.hidden)return;clearTimeout(toolbarTimer);e.preventDefault();e.stopImmediatePropagation();runToolbar(action)});
  document.addEventListener('pointerdown',()=>{suppressedTap=null},true);
  document.addEventListener('click',e=>{if(suppressedTap&&performance.now()<suppressedTap.until&&Math.abs(e.clientX-suppressedTap.x)<8&&Math.abs(e.clientY-suppressedTap.y)<8){suppressedTap=null;e.preventDefault();e.stopImmediatePropagation()}},true);
  // Game keyboard listeners live on document; keep this mode isolated.
  document.addEventListener('keydown',e=>{if(editor.hidden)return;e.stopImmediatePropagation();let b=e.target.closest('[data-key]');if(e.key==='Escape'){e.preventDefault();close('cancel');return}if(e.key==='Tab'){const buttons=[...editor.querySelectorAll('button')];if(e.shiftKey&&e.target===buttons[0]||!e.shiftKey&&e.target===buttons.at(-1)){e.preventDefault();buttons[e.shiftKey?buttons.length-1:0].focus()}return}const delta={ArrowUp:[0,-4],ArrowDown:[0,4],ArrowLeft:[-4,0],ArrowRight:[4,0]}[e.key];if(b&&delta){e.preventDefault();const r=rectOf(model,b.dataset.key,draft);tryMove(b.dataset.key,r.x+delta[0],r.y+delta[1],b)}},true);
  document.addEventListener('keyup',e=>{if(!editor.hidden)e.stopImmediatePropagation()},true);
  function addEntry(root){if(!root||root.querySelector('.arena-layout-menu-entry'))return;const b=document.createElement('button');b.type='button';b.className='arena-layout-menu-entry '+(root.closest('#arena-career')?'ac-secondary':'secondary');b.textContent='CUSTOMIZE TOUCH CONTROLS';b.onclick=()=>open(b);root.append(b)}
  function settings(){const career=document.querySelector('#arena-career');if(career){const c=[...career.querySelectorAll('.ac-card')].find(e=>e.querySelector('h2')?.textContent==='Controls');if(c)addEntry(c)}addEntry(document.querySelector('#pauseOverlay .panel'))}
  let careerObserver;function observeCareer(){const career=document.querySelector('#arena-career');if(career&&!careerObserver){careerObserver=new MutationObserver(settings);careerObserver.observe(career,{childList:true,subtree:true});settings();return true}return false}
  settings();if(!observeCareer()){const observer=new MutationObserver(()=>{if(observeCareer())observer.disconnect()});observer.observe(document.body,{childList:true})}
  window.addEventListener('resize',()=>{clearTimeout(resizeId);resizeId=setTimeout(()=>{if(!editor.hidden){const prior=model.orientation;model=measure();draft=safeLayout(model,prior===model.orientation?draft:saved[model.orientation]);drag=null;placeEditor();intro();}else apply()},80)});
  // The game's phase-dependent serve controls keep the same footprints.
  apply();window.addEventListener('load',apply,{once:true});
  window.ArenaTouchLayout={get:()=>JSON.parse(JSON.stringify(saved)),apply};
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
