/* Local-device free positioning and individual scale. Original controls keep
 * their native DOM event handlers; editor previews never send game input. */
(() => {
 const STORE='arena.touch-layout.v1', selector='#joystick,#aimStick,.mobile-controls button:not(#sprint),#assist,#energyDrinkPanel,.scoreboard,.telemetry,#powerDock';
 const hudKeys=['scoreboard','telemetry','powerDock'],isHud=k=>hudKeys.includes(k);
 // Keep the recovery button and its charge/count HUD together. The
 // original #energyDrink remains the actual native click target.
 const key=e=>e.id==='energyDrinkPanel'?'energyDrink':e.classList.contains('scoreboard')?'scoreboard':e.classList.contains('telemetry')?'telemetry':e.id||e.dataset.mobileShot;
 const orientation=()=>document.body.classList.contains('mobile-landscape')?'landscape':'portrait';
 const mode=()=>document.body.classList.contains('arena-swipe-mode')?'swipe':'buttons';
 const allControls=()=>Array.from(document.querySelectorAll(selector));
 const controls=()=>allControls().filter(e=>e.id==='aimStick'?document.body.dataset.touchAim==='true'&&mode()==='buttons':mode()==='swipe'?!e.dataset.mobileShot:(!e.dataset.mobileShot||!!e.dataset.smartButton)&&e.id!=='bhToggle');
 const rawBox=e=>{const r=e.getBoundingClientRect();return{x:r.left,y:r.top,w:r.width,h:r.height}};
 // The dock media stack ends at Replay. Default Auto is a separate control
 // attached to the same parent and follows its scale/translation.
 const box=e=>{const r=rawBox(e);if(e.id==='powerDock'){const rows=[...e.children].filter(c=>c.id!=='assist').map(rawBox).filter(b=>b.w&&b.h);if(rows.length)r.h=Math.max(...rows.map(b=>b.y+b.h))-r.y;}else if(e.classList.contains('scoreboard')){const clock=e.querySelector('#serviceClock');if(clock){const b=rawBox(clock);if(b.w&&b.h)r.h=Math.max(r.h,b.y+b.h-r.y);}}return r;};
 const finite=Number.isFinite,gap=3;
 const overlaps=(a,b,g=gap)=>a.x<b.x+b.w+g&&a.x+a.w+g>b.x&&a.y<b.y+b.h+g&&a.y+a.h+g>b.y;
 const getSaved=()=>{try{const p=JSON.parse(localStorage.getItem(STORE));if(!p||typeof p!=='object'||Array.isArray(p))return {};if(!p.swipe){const migrated={};for(const o of ['portrait','landscape']){const v=p[o];if(v&&typeof v==='object'){const keep=Object.fromEntries(Object.entries(v).filter(([k,a])=>['joystick','lunge','dive','sprint','split','bhToggle','jump','assist'].includes(k)&&Array.isArray(a)&&a.length===2));if(Object.keys(keep).length)migrated[o]=keep}}if(Object.keys(migrated).length)p.swipe=migrated}return p}catch{return {}}};
 let customEnergyDockRect=null;
 let saved=getSaved(),editor,draft,model,drag,opener,resizeId,selectedKey,drafts,draftSprint,sprintDrafts,draftAppearance,appearanceDrafts,draftMarkerVisible,markerDrafts,trailDraftPanel,sensitivityDraftPanel,powerSensitivityDraftPanel,velocitySensitivityDraftPanel,velocityPowerSensitivityDraftPanel,multiplierDraftPanel;
 const slot=m=>m.mode+':'+m.orientation,measurements=new Map(),hiddenState=new WeakMap();
 const MIN_SPRINT=24,MAX_SPRINT=240;
 const DEFAULT_SPRINT_FACTOR=1.6; // 60% beyond the unscaled MOVE edge.
 const defaultSprint=()=>({direction:'any'});
 // V89 stores physical CSS pixels, not a fraction of the MOVE element.
 // Old percentages are frozen at their previous physical radius using the
 // saved MOVE scale and current unscaled orientation measurement.
 function safeSprint(v,m,legacyScale=1){
  const base=Math.min(m?.base?.joystick?.w||116,m?.base?.joystick?.h||116)*.5;
  const px=finite(v?.radiusPx)?v.radiusPx:finite(v?.radius)?base*legacyScale*Math.max(40,Math.min(180,v.radius))/100:base*DEFAULT_SPRINT_FACTOR;
  return {radiusPx:Math.round(Math.max(MIN_SPRINT,Math.min(MAX_SPRINT,px))),direction:['any','up','down','left','right'].includes(v?.direction)?v.direction:'any'};
 }
 function storedSprint(m){
  const v=saved.sprintSettings?.[m.mode]?.[m.orientation],oldScale=m.base?.joystick?getScale(m,'joystick',stored(m)):1;
  return safeSprint(v,m,oldScale);
 }
 function sprintPreference(m){const v=saved.sprintSettings?.[m.mode]?.[m.orientation];const resolved=storedSprint(m);return finite(v?.radiusPx)||finite(v?.radius)?resolved:{direction:resolved.direction};}
 // Only a deliberately adjusted radius becomes a fixed pixel preference.
 // Older saved pixels cannot distinguish explicit customization from the old
 // automatically saved default, so retain every existing numeric value.
 function storeSprint(m,v){const value=finite(v?.radiusPx)?safeSprint(v,m):{direction:safeSprint(v,m).direction};saved={...saved,sprintSettings:{...saved.sprintSettings,[m.mode]:{...saved.sprintSettings?.[m.mode],[m.orientation]:value}}};}
 function persist(){try{localStorage.setItem(STORE,JSON.stringify(saved))}catch{}}
 function migrateSprint(m){
  const old=saved.sprintSettings?.[m.mode]?.[m.orientation];
  // Only migrate actual old sprint preferences. True defaults stay
  // responsive to the base orientation until explicitly saved.
  if(!finite(old?.radiusPx)&&finite(old?.radius)){storeSprint(m,storedSprint(m));persist();}
 }
 function paintSprint(el,config,m){
  if(!el)return;const v=safeSprint(config,m),r=box(el);
  const sx=r.w/Math.max(1,el.offsetWidth||r.w),sy=r.h/Math.max(1,el.offsetHeight||r.h);
  const rx=v.radiusPx/Math.max(.01,sx),ry=v.radiusPx/Math.max(.01,sy);
  el.dataset.sprintRadiusPx=String(v.radiusPx);el.dataset.sprintDirection=v.direction;
  // The pseudo-elements live INSIDE the scaled joystick. Divide out its
  // actual independent axes so the resulting screen-space ring is circular.
  el.style.setProperty('--joy-sprint-diameter-x',2*rx+'px');el.style.setProperty('--joy-sprint-diameter-y',2*ry+'px');
  el.style.setProperty('--joy-sprint-edge-x','calc(50% - '+rx+'px)');el.style.setProperty('--joy-sprint-edge-y','calc(50% - '+ry+'px)');
 }
 const reachKeys=['lunge','dive'],isReach=k=>reachKeys.includes(k);
 const safeLook=(v,k)=>({opacity:finite(v?.opacity)?Math.round(Math.max(25,Math.min(100,v.opacity))):100,hidden:typeof v?.hidden==='boolean'?v.hidden:k==='split'||k==='bhToggle'||isReach(k),...(k==='joystick'&&v?.showWhenAuto===true?{showWhenAuto:true}:{})});
 const autoFootworkOn=()=>document.querySelector('#assist')?.getAttribute('aria-pressed')==='true';
 const liveLook=(v,k)=>{const look=safeLook(v,k);return k==='joystick'&&editor?.hidden!==false&&autoFootworkOn()&&!look.showWhenAuto?{...look,hidden:true}:look;};
 const storedAppearance=m=>saved.controlSettings?.[m.mode]?.[m.orientation]||{};
 const reachMode=appearance=>reachKeys.every(k=>safeLook(appearance[k],k).hidden)?'auto':'manual';
 // Existing explicit reach-control visibility (or a saved moved/resized
 // control) survives the default change. Old global Manual was explicit;
 // seed it only once into slots which never had their own customization.
 function migrateReach(){
  if(saved.reachLayoutVersion===1)return;
  let legacyManual=false;try{legacyManual=JSON.parse(localStorage.getItem('onlybadminton.preferences.v1'))?.reachAssist==='manual'}catch{}
  for(const mode of ['buttons','swipe'])for(const orientation of ['portrait','landscape']){
   const m={mode,orientation},old=storedAppearance(m),positions=stored(m),next={...old};
   for(const k of reachKeys){
    const prior=old[k];
    if(typeof prior?.hidden==='boolean')next[k]=safeLook(prior,k);
    else if(legacyManual||Array.isArray(positions[k]))next[k]=safeLook({...prior,hidden:false},k);
   }
   if(reachKeys.some(k=>next[k]))storeAppearance(m,next);
  }
  saved={...saved,reachLayoutVersion:1};persist();
 }
 let trainingReach=null,publishedReach;
 const getReachAssist=()=>document.body.classList.contains('mobile-ui')?(trainingReach?'manual':reachMode(storedAppearance({mode:mode(),orientation:orientation()}))):null;
 function publishReach(){
  const value=getReachAssist(),arena=window.Arena;
  if(value&&arena?.setAutoReach&&arena.getAutoReach?.()!==(value==='auto'))arena.setAutoReach(value==='auto');
  if(publishedReach===value)return;publishedReach=value;
  window.dispatchEvent(new CustomEvent('arena-reach-layout-change',{detail:value}));
 }
 function paintReachNotice(){
  const el=editor.querySelector('[data-layout-reach-notice]'),automatic=reachMode(draftAppearance)==='auto';
  el.dataset.mode=automatic?'auto':'manual';el.textContent=automatic?'AUTO REACH ON · Lunge & Dive hidden (with Auto Footwork).':'MANUAL REACH · Showing either button disables automatic Lunge & Dive. Auto Footwork unchanged.';
 }
 // The shot/contact ring is a world-space aid, not a movable control.
 // Its local visual preference is independent of size/opacity and of
 // every other mode/orientation, with shown as the original default.
 const storedMarker=m=>saved.contactMarkerSettings?.[m.mode]?.[m.orientation]!==false;
 function storeMarker(m,shown){saved={...saved,contactMarkerSettings:{...saved.contactMarkerSettings,[m.mode]:{...saved.contactMarkerSettings?.[m.mode],[m.orientation]:shown!==false}}};}
 const contactMarkerVisible=()=>!document.body.classList.contains('mobile-ui')||storedMarker({mode:mode(),orientation:orientation()});
 let publishedMarker;
 function publishMarker(){const shown=contactMarkerVisible();if(publishedMarker===shown)return;publishedMarker=shown;window.dispatchEvent(new CustomEvent('arena-contact-marker-visibility',{detail:shown}));}
 function paintMarkerToggle(){const b=editor.querySelector('[data-layout-contact-marker]');b.textContent='Contact marker: '+(draftMarkerVisible?'ON':'OFF');b.setAttribute('aria-pressed',String(draftMarkerVisible));}

 function storeAppearance(m,value){saved={...saved,controlSettings:{...saved.controlSettings,[m.mode]:{...saved.controlSettings?.[m.mode],[m.orientation]:value}}};}
 function safeAppearance(m,raw){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return {};
  return Object.fromEntries(Object.entries(raw).filter(([k,v])=>m.base[k]&&v&&typeof v==='object'&&!Array.isArray(v)).map(([k,v])=>[k,safeLook(v,k)]));
 }
 function paintLook(el,config){
  if(!el)return;const v=config||{opacity:100,hidden:false};
  if(el.id==='powerDock'){
   // Hide/opacity applies to the power, feedback and replay stack, not
   // the independently editable Auto Footwork button inside its grid.
   el.dataset.layoutHudHidden=String(v.hidden);
   for(const child of el.children)if(child.id!=='assist')paintLook(child,v);
   return;
  }
  if(v.opacity===100)el.style.removeProperty('opacity');else el.style.opacity=String(v.opacity/100);
  if(v.hidden&&!hiddenState.has(el)){
   hiddenState.set(el,{tab:el.getAttribute('tabindex'),aria:el.getAttribute('aria-hidden'),inert:el.inert});
   if(el===document.activeElement||el.contains(document.activeElement))document.activeElement.blur();
   el.inert=true;el.setAttribute('tabindex','-1');el.setAttribute('aria-hidden','true');el.dataset.layoutHidden='true';if(el.id==='bhToggle'&&editor?.hidden!==false&&el.getAttribute('aria-pressed')==='true')document.dispatchEvent(new CustomEvent('arena:manual-backhand-hidden'));
  }else if(!v.hidden&&hiddenState.has(el)){
   const old=hiddenState.get(el);hiddenState.delete(el);el.inert=old.inert;
   if(old.tab===null)el.removeAttribute('tabindex');else el.setAttribute('tabindex',old.tab);
   if(old.aria===null)el.removeAttribute('aria-hidden');else el.setAttribute('aria-hidden',old.aria);
   delete el.dataset.layoutHidden;
  }
 }
 // V54-V58 legacy arrays [dx/width,dy/height] remain valid. V59 adds
 // scale and normalized absolute screen-center for new edits, plus a
 // distinct Swipe orientation map. Legacy offsets remain readable.
 const stored=m=>m.mode==='swipe'?(saved.swipe?.[m.orientation]||{}):(saved[m.orientation]||{});
 function storeSlot(m,layout){const prior=stored(m),merged=Array.isArray(prior.sprint)?{...layout,sprint:prior.sprint.slice()}:layout;if(m.mode==='swipe')saved={...saved,swipe:{...saved.swipe,[m.orientation]:merged}};else saved={...saved,[m.orientation]:merged}}
 // Keep the actual Auto Footwork element (and its input listener) in the
 // right dock by default. A saved position returns it to the original
 // control parent so legacy offsets and explicit absolute positions work.
 function dockAssist(custom=false){
  const el=document.querySelector('#assist'),home=document.querySelector('.control-head'),dock=document.querySelector('#powerDock');
  const target=custom?home:dock;if(!el||!target)return;
  if(el.parentElement!==target)target.append(el);
 }
 function dockLayout(){window.ArenaPowerDockLayout?.();}
 function measure(){
  const group=document.querySelector('.mobile-controls'),stage=document.querySelector('#stage');if(!group||!stage)return null;
  for(const e of allControls()){e.style.removeProperty('translate');e.style.removeProperty('scale');delete e.dataset.layoutPlaced}
  const shots=document.querySelector('.touch-shots'),serving=shots?.classList.contains('serve-state');
  // Stable rally geometry is the reference for both phases. Paint against
  // the real serve/rally rectangle below, so a saved center never jumps.
  group.classList.add('layout-measure');stage.classList.add('layout-measure-energy');if(serving)shots.classList.remove('serve-state');
  // Record both anchors: RESET uses the new dock, but pre-V95 relative
  // assist offsets still refer to the original footer position.
  const assist=document.querySelector('#assist'),customAssist=assist?.parentElement?.classList.contains('control-head');
  dockAssist(true);const legacyAssist=assist?box(assist):null;
  dockAssist(false);dockLayout();
  const base=Object.fromEntries(controls().map(e=>[key(e),box(e)]).filter(([,r])=>r.w>0&&r.h>0));
  dockAssist(!!customAssist);dockLayout();
  if(serving)shots.classList.add('serve-state');group.classList.remove('layout-measure');stage.classList.remove('layout-measure-energy');
  if(!base.joystick?.w)return null;
  const court=box(stage);
  // Navigation is outside the court (header), and the last-point replay is
  // above this overlay in its own z-layer when visible. No central/upper
  // court exclusion; only the fixed score itself remains protected.
  const obstacles=[...document.querySelectorAll('.shot-meter')].filter(e=>!e.hidden&&getComputedStyle(e).display!=='none').map(e=>({rect:box(e),name:'Timing'})).filter(o=>o.rect.w>0&&o.rect.h>0);
  const visible=document.body.classList.contains('arena-vv-mobile')?box(document.querySelector('.app')):{x:0,y:0,w:innerWidth,h:innerHeight};
  return {base,legacyAssist,court,obstacles,w:visible.w,h:visible.h,left:visible.x,top:visible.y,orientation:orientation(),mode:mode()};
 }
 function limits(m,k){
  const b=m.base[k],dimension=Math.min(b.w,b.h),minimum=isHud(k)?Math.min(38,dimension*.65):(k==='joystick'||k==='aimStick')?64:['backhand','forehand','drop','net','drive','smash'].includes(k)?42:32;
  const min=Math.min(1,Math.ceil(minimum/dimension*100)/100),max=Math.max(min,Math.floor(Math.min(2.25,(m.court.w-10)/b.w,(m.court.h-10)/b.h)*100)/100);
  return {min,max};
 }
 const getScale=(m,k,layout)=>{const v=layout[k],l=limits(m,k);return Array.isArray(v)&&finite(v[2])?Math.max(l.min,Math.min(l.max,v[2])):1};
 function rawRect(m,k,layout){const v=layout[k],absolute=Array.isArray(v)&&v[3]==='screen',b=k==='assist'&&Array.isArray(v)&&!absolute&&m.legacyAssist?.w?m.legacyAssist:m.base[k],s=getScale(m,k,layout),cx=absolute?m.left+v[0]*m.w:b.x+b.w/2+(Array.isArray(v)&&finite(v[0])?v[0]*m.w:0),cy=absolute?m.top+v[1]*m.h:b.y+b.h/2+(Array.isArray(v)&&finite(v[1])?v[1]*m.h:0);return {x:cx-b.w*s/2,y:cy-b.h*s/2,w:b.w*s,h:b.h*s}}
 function encode(m,k,r,s=getScale(m,k,draft)){return [(r.x+r.w/2-m.left)/m.w,(r.y+r.h/2-m.top)/m.h,s,'screen']}
 function fit(m,r){const c=m.court;return {...r,x:Math.max(c.x+5,Math.min(c.x+c.w-5-r.w,r.x)),y:Math.max(c.y+5,Math.min(c.y+c.h-5-r.h,r.y))}}
 // Attach the default Auto to the moved/scaled dock. A saved Auto
 // position instead uses its former independent footer anchor.
 function rectOf(m,k,layout){
  if(k==='assist'&&!layout.assist&&m.base.assist&&m.base.powerDock&&layout.powerDock){
   const d=rawRect(m,'powerDock',layout),b=m.base.powerDock,a=m.base.assist,sx=d.w/b.w,sy=d.h/b.h;return{x:d.x+(a.x-b.x)*sx,y:d.y+(a.y-b.y)*sy,w:a.w*sx,h:a.h*sy};
  }
  return rawRect(m,k,layout);
 }
 function visibleRects(m,k,layout,appearance,r=rectOf(m,k,layout)){
  const rows=safeLook(appearance[k],k).hidden?[]:[r];
  if(k==='powerDock'&&!layout.assist&&m.base.assist&&!safeLook(appearance.assist,'assist').hidden){
   const b=m.base.powerDock,a=m.base.assist,sx=r.w/b.w,sy=r.h/b.h;rows.push({x:r.x+(a.x-b.x)*sx,y:r.y+(a.y-b.y)*sy,w:a.w*sx,h:a.h*sy});
  }
  return rows;
 }
 function inside(m,r){const c=m.court;return r.x>=c.x+5-.1&&r.x+r.w<=c.x+c.w-5+.1&&r.y>=c.y+5-.1&&r.y+r.h<=c.y+c.h-5+.1;}
 function fitControl(m,k,r,layout,appearance){
  const rows=[r,...visibleRects(m,k,layout,appearance,r)],c=m.court;
  const x0=Math.min(...rows.map(q=>q.x)),x1=Math.max(...rows.map(q=>q.x+q.w)),y0=Math.min(...rows.map(q=>q.y)),y1=Math.max(...rows.map(q=>q.y+q.h));
  return {...r,x:r.x+Math.max(c.x+5-x0,Math.min(0,c.x+c.w-5-x1)),y:r.y+Math.max(c.y+5-y0,Math.min(0,c.y+c.h-5-y1))};
 }
 function valid(m,k,r,layout,appearance=storedAppearance(m),legacySafe=false,packing=false){
  if(!inside(m,r))return false;
  const rows=visibleRects(m,k,layout,appearance,r);if(!rows.every(q=>inside(m,q)))return false;
  return Object.keys(m.base).every(other=>{
   if(other===k||other==='assist'&&!layout.assist&&(k==='powerDock'||!layout.powerDock))return true;
   if(k==='assist'&&!layout.assist&&other==='powerDock')return true;
   // Explicit placements own their space. Unplaced score/stats/dock
   // are adaptive, so can move behind a newly positioned control.
   if(!packing&&isHud(other)&&!layout[other])return true;
   if(legacySafe&&(other==='energyDrink'||(other==='assist'&&!layout.assist)))return true;
   return rows.every(q=>visibleRects(m,other,layout,appearance).every(b=>!overlaps(q,b)));
  });
 }
 // Reposition only a default informational group if an explicit placement
 // takes its space. Don't write the derived location to the user's slot.
 function resolvedLayout(m,source,appearance,previewOnly=false){
  const layout={...source};
  // Optional AIM is the newcomer: leave every existing/default control
  // where it belongs and derive the nearest free slot only for this pad.
  if(m.base.aimStick&&!layout.aimStick&&!safeLook(appearance.aimStick,'aimStick').hidden){
   const k='aimStick',desired=rectOf(m,k,layout);
   if(!valid(m,k,desired,layout,appearance,false,true)){
    const c=m.court,candidates=[];
    for(let y=c.y+5;y+desired.h<=c.y+c.h-5;y+=8)for(let x=c.x+5;x+desired.w<=c.x+c.w-5;x+=8)candidates.push({...desired,x,y});
    candidates.sort((a,b)=>Math.hypot(a.x-desired.x,a.y-desired.y)-Math.hypot(b.x-desired.x,b.y-desired.y));
    const best=candidates.find(r=>valid(m,k,r,layout,appearance,false,true));
    if(best)layout[k]=encode(m,k,best,1);
   }
  }
  for(const k of previewOnly?hudKeys:['scoreboard','telemetry']){
   if(!m.base[k]||layout[k]||safeLook(appearance[k],k).hidden&&k!=='powerDock')continue;
   const desired=rawRect(m,k,layout),visible=other=>other!==k&&m.base[other]&&visibleRects(m,other,layout,appearance).length>0;
   const explicit=Object.keys(layout).filter(visible);
   if(!explicit.some(other=>visibleRects(m,other,layout,appearance).some(r=>visibleRects(m,k,layout,appearance,desired).some(q=>overlaps(q,r)))))continue;
   const blockers=Object.keys(m.base).filter(other=>visible(other)&&!(other==='powerDock'&&!layout.powerDock)&&!(other==='assist'&&!layout.assist&&!layout.powerDock)).flatMap(other=>visibleRects(m,other,layout,appearance));
   const c=m.court;let best=null,bestScale=1;
   for(const scale of [...new Set([1,.9,.8,.7,limits(m,k).min])]){
    const w=desired.w*scale,h=desired.h*scale,x0=desired.x+(desired.w-w)/2,y0=desired.y+(desired.h-h)/2;
    const xs=[x0,c.x+5,c.x+c.w-5-w,...blockers.flatMap(b=>[b.x-w-gap,b.x+b.w+gap])],ys=[y0,c.y+5,c.y+c.h-5-h,...blockers.flatMap(b=>[b.y-h-gap,b.y+b.h+gap])];
    let cost=Infinity;for(const x of xs)for(const y of ys){const r=fitControl(m,k,{x,y,w,h},layout,appearance);if(!inside(m,r)||visibleRects(m,k,layout,appearance,r).some(q=>!inside(m,q)||blockers.some(b=>overlaps(q,b))))continue;const d=Math.hypot(r.x-x0,r.y-y0);if(d<cost){cost=d;best=r;bestScale=scale;}}
    if(best)break;
   }
   if(best)layout[k]=encode(m,k,best,bestScale);
  }
  return layout;
 }
 function safeLayout(m,raw,appearance=storedAppearance(m)){
  if(!raw||typeof raw!=='object')return {};
  const result={};
  for(const [k,v] of Object.entries(raw)){if(!m.base[k]||!Array.isArray(v)||![2,3,4].includes(v.length)||!v.slice(0,2).every(x=>finite(x)&&Math.abs(x)<2)||v.length>=3&&!finite(v[2])||v.length===4&&v[3]!=='screen')continue;result[k]=v.slice();if(v.length>=3)result[k][2]=getScale(m,k,result)}
  // Revalidate transient viewport/phase geometry without erasing an
  // explicit preference. First fit all saved centers, then move only a
  // colliding explicit target to the nearest free place if necessary.
  for(const k of Object.keys(result)){const r=rectOf(m,k,result),f=fitControl(m,k,r,result,appearance);if(f.x!==r.x||f.y!==r.y)result[k]=encode(m,k,f,getScale(m,k,result))}
  for(const k of Object.keys(result)){
   if(k==='energyDrink'||safeLook(appearance[k],k).hidden||valid(m,k,rectOf(m,k,result),result,appearance,true))continue;
   const desired=rectOf(m,k,result),base=m.base[k],scale=getScale(m,k,result),blockers=Object.keys(m.base).filter(o=>o!==k&&o!=='energyDrink'&&!(isHud(o)&&!result[o])&&!(o==='assist'&&!result.assist)).flatMap(o=>visibleRects(m,o,result,appearance));
   let best=null,bestScale=scale;for(const s of [...new Set([scale,limits(m,k).min])]){
    const w=base.w*s,h=base.h*s,x0=desired.x+(desired.w-w)/2,y0=desired.y+(desired.h-h)/2,c=m.court;
    const xs=[x0,c.x+5,c.x+c.w-5-w,...blockers.flatMap(b=>[b.x-w-gap,b.x+b.w+gap])],ys=[y0,c.y+5,c.y+c.h-5-h,...blockers.flatMap(b=>[b.y-h-gap,b.y+b.h+gap])];
    let cost=Infinity;for(const x of xs)for(const y of ys){const r=fitControl(m,k,{x,y,w,h},result,appearance);if(!valid(m,k,r,result,appearance,true))continue;const d=Math.hypot(r.x-x0,r.y-y0);if(d<cost){best=r;bestScale=s;cost=d;}}
    if(best)break;
   }
   if(best)result[k]=encode(m,k,best,bestScale);
  }
  return result;
 }
 // Settings can reveal both actions in one step, even after the user
 // used their old hidden space for another control. Keep unrelated saved
 // positions intact; only reposition a newly shown reach button if needed.
 function placeReach(m,source,appearance,keys=reachKeys){
  const layout={...source},look={...appearance};
  for(const k of keys)if(m.base[k])look[k]={...safeLook(look[k],k),hidden:true};
  for(const k of keys){
   if(!m.base[k]||safeLook(appearance[k],k).hidden)continue;
   look[k]={...safeLook(appearance[k],k),hidden:false};
   const desired=rectOf(m,k,layout);if(valid(m,k,desired,layout,look))continue;
   const b=m.base[k],l=limits(m,k),scale=getScale(m,k,layout),cx=desired.x+desired.w/2,cy=desired.y+desired.h/2;
   let found=null;
   for(const s of [...new Set([scale,1,l.min])]){
    const w=b.w*s,h=b.h*s,base=fit(m,{x:b.x+b.w/2-w/2,y:b.y+b.h/2-h/2,w,h}),c=m.court;
    const candidates=[base];
    for(let y=c.y+5;y+h<=c.y+c.h-5;y+=12)for(let x=c.x+5;x+w<=c.x+c.w-5;x+=12)candidates.push({x,y,w,h});
    candidates.sort((a,b)=>(a.x+a.w/2-cx)**2+(a.y+a.h/2-cy)**2-((b.x+b.w/2-cx)**2+(b.y+b.h/2-cy)**2));
    const r=candidates.find(r=>valid(m,k,r,layout,look));if(r){found=encode(m,k,r,s);break}
   }
   if(found)layout[k]=found;
  }
  return layout;
 }
 function setReachAssist(value,{all=false}={}){
  if(!['auto','manual'].includes(value)||!document.body.classList.contains('mobile-ui'))return false;
  const current={mode:mode(),orientation:orientation()},slots=all?['buttons','swipe'].flatMap(mode=>['portrait','landscape'].map(orientation=>({mode,orientation}))):[current];
  for(const m of slots){
   const appearance={...storedAppearance(m)};for(const k of reachKeys)appearance[k]={...safeLook(appearance[k],k),hidden:value==='auto'};
   if(value==='manual'&&slot(m)===slot(current)){const measured=measure()||measurements.get(slot(m));if(measured)storeSlot(m,placeReach(measured,stored(m),appearance));}
   storeAppearance(m,appearance);
  }
  persist();apply();return true;
 }
 function setTrainingReach(k){trainingReach=isReach(k)?k:null;apply();}
 function paint(m,layout,sprint=storedSprint(m),appearance=storedAppearance(m)){
  const explicitDock=!!layout.powerDock;layout=resolvedLayout(m,layout,appearance);
  dockAssist(!!layout.assist);
  const dock=document.querySelector('#powerDock');if(dock){if(explicitDock)dock.dataset.layoutPlaced='true';else delete dock.dataset.layoutPlaced;}
  if(trainingReach){appearance={...appearance,[trainingReach]:{...safeLook(appearance[trainingReach],trainingReach),hidden:false}};layout=placeReach(m,layout,appearance,[trainingReach]);}
  for(const e of allControls()){e.style.removeProperty('translate');e.style.removeProperty('scale')}
  // Measure scaled rectangles before translating. This also handles the
  // joystick's existing translateX(-50%) and Auto's centered parent.
  const group=document.querySelector('.mobile-controls'),stage=document.querySelector('#stage');group?.classList.add('layout-measure');stage?.classList.add('layout-measure-energy');
  const targets=controls().filter(e=>layout[key(e)]&&m.base[key(e)]&&box(e).w>0).map(e=>({e,actual:box(e),target:rectOf(m,key(e),layout)}));
  // Some serve-state intrinsic dimensions differ (e.g. the pad's height).
  // Compensate those axes so the stored rectangle/hit surface is identical.
  for(const {e,actual,target} of targets)e.style.scale=(target.w/Math.max(1,actual.w))+' '+(target.h/Math.max(1,actual.h));
  const scaled=targets.map(({e,target})=>{const r=box(e);return [e,target.x-r.x,target.y-r.y]});
  for(const [e,x,y] of scaled)e.style.translate=x+'px '+y+'px';
  group?.classList.remove('layout-measure');stage?.classList.remove('layout-measure-energy');
  const active=new Set(controls());for(const e of allControls())paintLook(e,active.has(e)?liveLook(appearance[key(e)],key(e)):null);
  paintSprint(document.querySelector('#joystick'),sprint,m);
  // Explicit Energy Drink owns its screen rectangle even before game eligibility.
  const energy=m.base.energyDrink&&layout.energyDrink&&!safeLook(appearance.energyDrink,'energyDrink').hidden?rectOf(m,'energyDrink',layout):null;
  customEnergyDockRect=energy?{left:energy.x,top:energy.y,right:energy.x+energy.w,bottom:energy.y+energy.h,width:energy.w,height:energy.h}:null;
  dockLayout();
 }
 function apply(){
  publishMarker();publishReach();if(editor&&!editor.hidden)return;
  if(!document.body.classList.contains('mobile-ui')){customEnergyDockRect=null;dockAssist(false);for(const e of allControls()){paintLook(e,null);e.style.removeProperty('translate');e.style.removeProperty('scale');delete e.dataset.layoutPlaced}dockLayout();return;}
  const m=measure();if(m){measurements.set(slot(m),m);migrateSprint(m);paint(m,safeLayout(m,stored(m)))}
 }
 function labels(k){return {joystick:'MOVE',aimStick:'AIM',bhToggle:'BH',assist:'AUTO',energyDrink:'ENERGY DRINK',scoreboard:'SCORE BOX',telemetry:'STAMINA / STATS',powerDock:'POWER / REPLAY',backhand:'DEFEND',forehand:'ATTACK'}[k]||k.toUpperCase()}
 const preview=k=>editor.querySelector('[data-key="'+k+'"]');
 function draftRect(k){return model?.draftRects?.[k]||rectOf(model,k,resolvedLayout(model,draft,draftAppearance,true));}
 function refreshPreviewRects(){
  paint(model,draft,draftSprint,draftAppearance);
  const layout=resolvedLayout(model,draft,draftAppearance);model.draftRects=Object.fromEntries(Object.keys(model.base).map(k=>[k,rectOf(model,k,layout)]));
  // Actual adaptive dock may be offset from its base due to energy,
  // scoreboard, stats, or other controls. Keep the preview in sync
  // without changing original anchors or explicit Auto placement.
  for(const k of ['powerDock','assist'])if(!draft[k]){
   const el=document.getElementById(k),actual=box(el);if(actual.w&&actual.h)model.draftRects[k]=actual;
  }
  for(const k of Object.keys(model.base)){const e=preview(k);if(e)setRect(e,model.draftRects[k]);}
 }
 function setRect(e,r){Object.assign(e.style,{left:(r.x-model.left)+'px',top:(r.y-model.top)+'px',width:r.w+'px',height:r.h+'px'});if(e.dataset.key){const b=model.base[e.dataset.key],s=Math.min(r.w/b.w,r.h/b.h);e.style.fontSize=Math.max(8,10*s)+'px'}}
 function hint(s){editor.querySelector('.arena-layout-help').textContent=s}
 function intro(){hint((selectedKey==='joystick'?'Drag MOVE · sprint distance stays independent · ':'Drag anywhere • tap a control to resize • ')+(model.mode==='swipe'?'Swipe':'Buttons')+' · '+(model.orientation==='portrait'?'Portrait':'Landscape'))}
 function selectControl(k){
  if(!model.base[k])return;selectedKey=k;
  for(const e of editor.querySelectorAll('[data-key]')){const on=String(e.dataset.key===k);e.dataset.selected=on;e.setAttribute('aria-pressed',on)}
  const size=editor.querySelector('[data-layout-size]'),l=limits(model,k),s=k==='assist'&&!draft.assist?draftRect(k).w/model.base[k].w:getScale(model,k,draft);
  editor.querySelector('[data-layout-select]').value=k;size.min=String(Math.round(l.min*100));size.max=String(Math.round(l.max*100));size.value=String(Math.round(s*100));editor.querySelector('[data-layout-size-value]').textContent=Math.round(s*100)+'%';
  const panel=editor.querySelector('[data-layout-sprint-controls]');panel.hidden=k!=='joystick';if(!panel.hidden)paintSprintEditor();
  const v=safeLook(draftAppearance[k],k),opacity=editor.querySelector('[data-layout-opacity]'),visibility=editor.querySelector('[data-layout-visibility]');
  opacity.value=String(v.opacity);editor.querySelector('[data-layout-opacity-value]').textContent=v.opacity+'%';
  visibility.textContent=v.hidden?'Show control':'Hide control';visibility.setAttribute('aria-pressed',String(v.hidden));
  const autoMove=editor.querySelector('[data-layout-auto-move]');autoMove.textContent='MOVE in Auto: '+(v.showWhenAuto?'ON':'OFF');autoMove.setAttribute('aria-pressed',String(!!v.showWhenAuto));
 }
 function paintSprintEditor(){const v=safeSprint(draftSprint,model),r=editor.querySelector('[data-layout-sprint-radius]'),d=editor.querySelector('[data-layout-sprint-direction]');r.value=String(v.radiusPx);d.value=v.direction;editor.querySelector('[data-layout-sprint-value]').textContent=v.radiusPx+' px';paintSprint(preview('joystick'),v,model);}
 function paintPreviewLook(k){const e=preview(k);if(!e)return;const v=safeLook(draftAppearance[k],k);e.dataset.ghosted=String(v.hidden);e.style.opacity=String(v.hidden?Math.max(.46,v.opacity/100*.62):v.opacity/100);e.textContent=labels(k)+(v.hidden?' · HIDDEN':'');e.setAttribute('aria-label',(v.hidden?'Hidden ':'')+labels(k)+' control');const option=editor.querySelector('[data-layout-select] option[value="'+k+'"]');if(option)option.textContent=labels(k)+(v.hidden?' (hidden)':'');}
 function changeLook(patch){
  const k=selectedKey;if(!k)return;const next={...draftAppearance,[k]:safeLook({...safeLook(draftAppearance[k],k),...patch},k)};
  if(patch.hidden===false&&!valid(model,k,draftRect(k),draft,next)&&!(isHud(k)&&!draft[k])){hint('Move the hidden control to an open spot before showing.');return;}
  draftAppearance=next;refreshPreviewRects();paintPreviewLook(k);selectControl(k);paintReachNotice();
  if(k==='joystick'&&typeof patch.showWhenAuto==='boolean'){hint(patch.showWhenAuto?'MOVE stays visible during Auto Footwork unless hidden manually.':'MOVE automatically hides while Auto Footwork is ON.');return;}
  if(isReach(k)&&typeof patch.hidden==='boolean'){hint(reachMode(draftAppearance)==='auto'?'Both hidden: automatic reach with Auto Footwork.':'Manual reach: automatic Lunge & Dive disabled.');return;}
  hint(patch.hidden===true?'Hidden during play. Select its ghost or menu entry to show it again.':patch.hidden===false?'Control visible during play.':'Opacity affects visibility, not its touch response.');
 }
 function placeEditor(){
  const area=editor.querySelector('.arena-layout-items');area.replaceChildren();
  for(const o of model.obstacles){const el=document.createElement('div');el.className='arena-layout-obstacle';el.textContent=o.name;setRect(el,o.rect);area.append(el)}
  for(const k of Object.keys(model.base)){const e=document.createElement('button');e.type='button';e.className='arena-layout-control';e.dataset.key=k;e.textContent=labels(k);e.setAttribute('aria-label','Move '+labels(k)+' control');setRect(e,draftRect(k));area.append(e)}
  const select=editor.querySelector('[data-layout-select]');select.replaceChildren(...Object.keys(model.base).map(k=>{const el=document.createElement('option');el.value=k;el.textContent=labels(k);return el}));
  for(const k of Object.keys(model.base))paintPreviewLook(k);paintReachNotice();paintMarkerToggle();paintSprint(preview('joystick'),draftSprint,model);selectControl(model.base[selectedKey]?selectedKey:Object.keys(model.base)[0]);
 }
 function mountTrailEditor(){
  const container=editor.querySelector('[data-layout-trail]'),api=window.ArenaSwipeMode,sensitivity=editor.querySelector('[data-layout-sensitivity]');
  if(sensitivity){sensitivity.hidden=model.mode!=='swipe'||!api?.createSwipeSensitivityPanel;sensitivity.closest('[data-layout-sensitivity-section]').hidden=sensitivity.hidden;if(!sensitivity.hidden&&!sensitivityDraftPanel){sensitivityDraftPanel=api.createSwipeSensitivityPanel(api.getSwipeSensitivity());powerSensitivityDraftPanel=api.createSwipePowerSensitivityPanel?.(api.getSwipePowerSensitivity());velocitySensitivityDraftPanel=api.createSwipeVelocitySensitivityPanel?.(api.getSwipeVelocitySensitivity());velocityPowerSensitivityDraftPanel=api.createSwipeVelocityPowerSensitivityPanel?.(api.getSwipeVelocityPowerSensitivity());multiplierDraftPanel=api.createSwipeMultiplierPanel?.(api.getSwipeMultipliers());sensitivity.replaceChildren(sensitivityDraftPanel.root,...[velocitySensitivityDraftPanel,velocityPowerSensitivityDraftPanel,powerSensitivityDraftPanel,multiplierDraftPanel].filter(Boolean).map(p=>p.root));}}

  if(!container)return;container.hidden=model.mode!=='swipe'||!api?.createTrailSettingsPanel;
  if(!container.hidden&&!trailDraftPanel){trailDraftPanel=api.createTrailSettingsPanel(api.getTrailSettings());container.replaceChildren(trailDraftPanel.root);}
 }
 function open(e){
  if(!document.body.classList.contains('mobile-ui'))return;
  const arena=window.Arena;if(arena&&arena.getStats().phase!=='menu'&&!arena.isPaused())return;
  opener=e;model=measure();if(!model)return;measurements.set(slot(model),model);migrateSprint(model);
  drafts={};sprintDrafts={};appearanceDrafts={};markerDrafts={};draftMarkerVisible=storedMarker(model);draftAppearance=safeAppearance(model,storedAppearance(model));draft=safeLayout(model,stored(model),draftAppearance);draftSprint=sprintPreference(model);selectedKey=null;
  editor.hidden=false;trailDraftPanel=null;sensitivityDraftPanel=null;powerSensitivityDraftPanel=null;velocitySensitivityDraftPanel=null;velocityPowerSensitivityDraftPanel=null;multiplierDraftPanel=null;editor.querySelector('[data-layout-trail]').replaceChildren();editor.querySelector('[data-layout-sensitivity]').replaceChildren();editor.querySelector('[data-layout-sensitivity-section]').open=false;mountTrailEditor();refreshPreviewRects();placeEditor();intro();editor.querySelector('[data-layout-action=save]').focus({preventScroll:true});
 }
 function close(action){
  if(action==='save'&&trailDraftPanel)window.ArenaSwipeMode?.setTrailSettings(trailDraftPanel.get());
  if(action==='save'&&sensitivityDraftPanel)window.ArenaSwipeMode?.setSwipeSensitivity(sensitivityDraftPanel.get());
  if(action==='save'&&velocitySensitivityDraftPanel)window.ArenaSwipeMode?.setSwipeVelocitySensitivity(velocitySensitivityDraftPanel.get());
  if(action==='save'&&velocityPowerSensitivityDraftPanel)window.ArenaSwipeMode?.setSwipeVelocityPowerSensitivity(velocityPowerSensitivityDraftPanel.get());
  if(action==='save'&&multiplierDraftPanel)window.ArenaSwipeMode?.setSwipeMultipliers(multiplierDraftPanel.get());
  if(action==='save'&&powerSensitivityDraftPanel)window.ArenaSwipeMode?.setSwipePowerSensitivity(powerSensitivityDraftPanel.get());
  if(action==='save'&&model.mode==='swipe'&&safeLook(draftAppearance.bhToggle,'bhToggle').hidden&&document.querySelector('#bhToggle')?.getAttribute('aria-pressed')==='true')document.dispatchEvent(new CustomEvent('arena:manual-backhand-hidden'));
  if(action==='save'){drafts[slot(model)]=draft;sprintDrafts[slot(model)]={...draftSprint};appearanceDrafts[slot(model)]=draftAppearance;markerDrafts[slot(model)]=draftMarkerVisible;for(const [id,value] of Object.entries(drafts)){const [mode,orientation]=id.split(':');storeSlot({mode,orientation},value)}for(const [id,value] of Object.entries(sprintDrafts)){const [mode,orientation]=id.split(':');storeSprint({mode,orientation},value)}for(const [id,value] of Object.entries(appearanceDrafts)){const [mode,orientation]=id.split(':');storeAppearance({mode,orientation},value)}for(const [id,value] of Object.entries(markerDrafts)){const [mode,orientation]=id.split(':');storeMarker({mode,orientation},value)}persist()}
  editor.hidden=true;trailDraftPanel=null;sensitivityDraftPanel=null;powerSensitivityDraftPanel=null;velocitySensitivityDraftPanel=null;velocityPowerSensitivityDraftPanel=null;multiplierDraftPanel=null;editor.querySelector('[data-layout-trail]').replaceChildren();editor.querySelector('[data-layout-sensitivity]').replaceChildren();editor.querySelector('[data-layout-sensitivity-section]').open=false;drag=null;apply();opener?.focus({preventScroll:true});opener=null;
 }
 function tryMove(k,x,y,e){
  const old=draftRect(k),proposal={...old,x,y},next={...draft,[k]:encode(model,k,proposal,old.w/model.base[k].w)};
  if(!valid(model,k,proposal,next,draftAppearance)){e.dataset.blocked='true';hint('Keep controls inside the screen and apart.');return false}
  delete e.dataset.blocked;draft=next;refreshPreviewRects();intro();return true;
 }
 function resizeControl(value){
  const k=selectedKey;if(!k)return;const b=model.base[k],old=draftRect(k),l=limits(model,k),s=Math.max(l.min,Math.min(l.max,Number(value)/100));if(!finite(s))return;
  const proposal=fitControl(model,k,{x:old.x+old.w/2-b.w*s/2,y:old.y+old.h/2-b.h*s/2,w:b.w*s,h:b.h*s},draft,draftAppearance),next={...draft,[k]:encode(model,k,proposal,s)};
  if(!valid(model,k,proposal,next,draftAppearance)){hint('Move this control to make room before enlarging.');selectControl(k);return}
  draft=next;refreshPreviewRects();selectControl(k);intro();
 }
 // A touch browser may suppress the compatibility click after a drag or
 // slider interaction. Activate these discrete switches on the actual
 // touch release; a subsequent synthetic click must not toggle twice.
 function bindEditorToggle(el,action){
  let start=null,last=null;
  el.addEventListener('touchstart',e=>{const t=e.changedTouches?.[0];if(t)start={id:t.identifier,x:t.clientX,y:t.clientY}},{passive:true});
  el.addEventListener('touchcancel',()=>{start=null},{passive:true});
  el.addEventListener('touchend',e=>{
   const t=Array.from(e.changedTouches||[]).find(t=>t.identifier===start?.id),origin=start;start=null;
   if(!t||Math.hypot(t.clientX-origin.x,t.clientY-origin.y)>18)return;
   if(e.cancelable)e.preventDefault();last={x:t.clientX,y:t.clientY,time:performance.now()};action();
  },{passive:false});
  el.addEventListener('click',e=>{if(last&&performance.now()-last.time<850&&(e.sourceCapabilities?.firesTouchEvents||Math.hypot(e.clientX-last.x,e.clientY-last.y)<18)){e.preventDefault();return}action()});
 }
 function init(){
  if(editor)return;editor=document.createElement('div');editor.id='arena-layout-editor';editor.hidden=true;editor.setAttribute('role','dialog');editor.setAttribute('aria-modal','true');editor.setAttribute('aria-label','Customize touch controls');
  editor.innerHTML='<div class="arena-layout-court"></div><div class="arena-layout-items"></div><div class="arena-layout-tools"><div class="arena-layout-toolbar"><strong>Full screen layout</strong><button type="button" data-layout-action="flip" aria-label="Move editor toolbar">⇅</button><button type="button" data-layout-action="reset">Reset</button><button type="button" data-layout-action="cancel">Cancel</button><button type="button" data-layout-action="save">Save</button></div><div class="arena-layout-sizing"><select data-layout-select aria-label="Select touch control"></select><label>Size <output data-layout-size-value>100%</output><input type="range" data-layout-size aria-label="Selected control size" min="50" max="225" step="1" value="100"></label></div><div class="arena-layout-appearance"><label>Opacity <output data-layout-opacity-value>100%</output><input type="range" data-layout-opacity aria-label="Selected control opacity" min="25" max="100" step="1" value="100"></label><button type="button" data-layout-visibility aria-label="Hide or show selected control">Hide control</button></div><div class="arena-layout-sprint" data-layout-sprint-controls hidden><label>Sprint radius <output data-layout-sprint-value>93 px</output><input type="range" data-layout-sprint-radius aria-label="Sprint activation distance in screen pixels" min="24" max="240" step="1" value="93"></label><label>Direction<select data-layout-sprint-direction aria-label="Sprint activation direction"><option value="any">Any</option><option value="up">Up</option><option value="down">Down</option><option value="left">Left</option><option value="right">Right</option></select></label><button type="button" data-layout-auto-move aria-label="Show MOVE while Auto Footwork is on" aria-pressed="false">MOVE in Auto: OFF</button></div><details class="arena-layout-sensitivity-section" data-layout-sensitivity-section hidden><summary>Swipe sensitivity</summary><div data-layout-sensitivity hidden></div></details><div data-layout-trail hidden></div><p class="arena-layout-reach-notice" data-layout-reach-notice data-mode="auto" role="status"></p><div class="arena-layout-footer"><p class="arena-layout-help" role="status"></p><button type="button" data-layout-contact-marker aria-label="Show contact marker" aria-pressed="true">Contact marker: ON</button></div></div>';
  document.body.append(editor);
  editor.querySelector('[data-layout-select]').addEventListener('change',e=>{selectControl(e.target.value);intro()});
  editor.querySelector('[data-layout-size]').addEventListener('input',e=>resizeControl(e.target.value));
  bindEditorToggle(editor.querySelector('[data-layout-contact-marker]'),()=>{draftMarkerVisible=!draftMarkerVisible;paintMarkerToggle();hint(draftMarkerVisible?'Contact ring visible when a shot is in play.':'Contact ring hidden. Shot timing and hit rules stay the same.');});
  editor.querySelector('[data-layout-opacity]').addEventListener('input',e=>changeLook({opacity:Number(e.target.value)}));
  bindEditorToggle(editor.querySelector('[data-layout-visibility]'),()=>changeLook({hidden:!safeLook(draftAppearance[selectedKey],selectedKey).hidden}));
  bindEditorToggle(editor.querySelector('[data-layout-auto-move]'),()=>{if(selectedKey==='joystick')changeLook({showWhenAuto:!safeLook(draftAppearance.joystick,'joystick').showWhenAuto});});
  editor.querySelector('[data-layout-sprint-radius]').addEventListener('input',e=>{draftSprint=safeSprint({...draftSprint,radiusPx:Number(e.target.value)},model);paintSprintEditor();hint('Pull beyond the dashed ring to sprint. MOVE size does not change this distance.');});
  editor.querySelector('[data-layout-sprint-direction]').addEventListener('change',e=>{draftSprint={...draftSprint,direction:e.target.value};paintSprintEditor();hint('Sprint activates in the chosen direction beyond the ring.');});
  // A preview tap can expose the sprint row and move the flipped toolbar
  // underneath that same finger. Only a gesture which BEGAN on a toolbar
  // button may activate it; a compatibility click must not Reset the draft.
  let toolbarPress=null;
  // Direct touch selection must work even on mobile browsers that suppress
  // a compatibility click or omit a PointerEvent after a prior drag.
  editor.addEventListener('touchstart',e=>{const b=e.target.closest('[data-key]');toolbarPress=b?null:e.target.closest('[data-layout-action]')?.dataset.layoutAction||null;if(b)selectControl(b.dataset.key)},{passive:true});
  editor.addEventListener('pointerdown',e=>{const b=e.target.closest('[data-key]');toolbarPress=b?null:e.target.closest('[data-layout-action]')?.dataset.layoutAction||null;if(!b||drag)return;e.preventDefault();selectControl(b.dataset.key);const r=draftRect(b.dataset.key);drag={id:e.pointerId,b,k:b.dataset.key,start:r,dx:e.clientX-r.x,dy:e.clientY-r.y};b.dataset.active='true';b.setPointerCapture(e.pointerId)});
  editor.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId)tryMove(drag.k,e.clientX-drag.dx,e.clientY-drag.dy,drag.b)});
  for(const name of ['pointerup','pointercancel','lostpointercapture'])editor.addEventListener(name,e=>{if(drag?.id===e.pointerId){if(name==='pointerup'&&drag.b.dataset.blocked==='true'){
    // Swap arbitrary controls by dropping on another control; keep each
    // control's own size, and reject a swap that would overlap elsewhere.
    const k=drag.k,other=Object.keys(model.base).find(n=>{if(n===k)return false;const r=draftRect(n);return e.clientX>=r.x&&e.clientX<=r.x+r.w&&e.clientY>=r.y&&e.clientY<=r.y+r.h});
    if(other){const a=drag.start,b=draftRect(other),ra={...a,x:b.x+(b.w-a.w)/2,y:b.y+(b.h-a.h)/2},rb={...b,x:a.x+(a.w-b.w)/2,y:a.y+(a.h-b.h)/2};const next={...draft,[k]:encode(model,k,ra),[other]:encode(model,other,rb)};
      if(valid(model,k,ra,next,draftAppearance)&&valid(model,other,rb,next,draftAppearance)){draft=next;refreshPreviewRects()}}
   }delete drag.b.dataset.active;delete drag.b.dataset.blocked;drag=null;intro()}});
  let toolbarTimer=null,suppressedTap=null;
  function runToolbar(action){if(editor.hidden)return;toolbarPress=null;if(action==='reset'){draft={};draftAppearance={};draftSprint=defaultSprint(model);draftMarkerVisible=true;if(trailDraftPanel)trailDraftPanel.set(window.ArenaSwipeMode.defaultTrailSettings());if(sensitivityDraftPanel)sensitivityDraftPanel.set(window.ArenaSwipeMode.defaultSwipeSensitivity());if(powerSensitivityDraftPanel)powerSensitivityDraftPanel.set(window.ArenaSwipeMode.defaultSwipePowerSensitivity());if(velocitySensitivityDraftPanel)velocitySensitivityDraftPanel.set(window.ArenaSwipeMode.defaultSwipeVelocitySensitivity());if(velocityPowerSensitivityDraftPanel)velocityPowerSensitivityDraftPanel.set(window.ArenaSwipeMode.defaultSwipeVelocityPowerSensitivity());if(multiplierDraftPanel)multiplierDraftPanel.set(window.ArenaSwipeMode.defaultSwipeMultipliers());refreshPreviewRects();placeEditor();intro()}else if(action==='flip'){const t=editor.querySelector('.arena-layout-tools');t.dataset.bottom=String(t.dataset.bottom!=='true')}else if(action==='save'||action==='cancel')close(action)}
  // Keep the editor above the court until the completed click. Some touch
  // browsers omit click after moving; suppress late compatibility clicks.
  editor.addEventListener('pointerup',e=>{const action=e.target.dataset.layoutAction;if(!action||editor.hidden||toolbarPress!==action)return;clearTimeout(toolbarTimer);const x=e.clientX,y=e.clientY;toolbarTimer=setTimeout(()=>{if(editor.hidden)return;suppressedTap={x,y,until:performance.now()+1200};runToolbar(action)},450)});
  editor.addEventListener('click',e=>{if(editor.hidden)return;const b=e.target.closest('[data-key]');if(b){e.preventDefault();e.stopImmediatePropagation();selectControl(b.dataset.key);return}const action=e.target.dataset.layoutAction;if(!action)return;clearTimeout(toolbarTimer);e.preventDefault();e.stopImmediatePropagation();if(toolbarPress===action||e.detail===0)runToolbar(action)});
  document.addEventListener('pointerdown',()=>{suppressedTap=null},true);
  document.addEventListener('click',e=>{if(suppressedTap&&performance.now()<suppressedTap.until&&Math.abs(e.clientX-suppressedTap.x)<8&&Math.abs(e.clientY-suppressedTap.y)<8){suppressedTap=null;e.preventDefault();e.stopImmediatePropagation()}},true);
  document.addEventListener('keydown',e=>{if(editor.hidden)return;e.stopImmediatePropagation();const b=e.target.closest('[data-key]');if(e.key==='Escape'){e.preventDefault();close('cancel');return}if(e.key==='Tab'){const focusable=[...editor.querySelectorAll('button,input,select,summary')].filter(x=>!x.closest('[hidden]')&&x.getClientRects().length>0);if(e.shiftKey&&e.target===focusable[0]||!e.shiftKey&&e.target===focusable.at(-1)){e.preventDefault();focusable[e.shiftKey?focusable.length-1:0].focus()}return}const delta={ArrowUp:[0,-4],ArrowDown:[0,4],ArrowLeft:[-4,0],ArrowRight:[4,0]}[e.key];if(b&&delta){e.preventDefault();selectControl(b.dataset.key);const r=draftRect(b.dataset.key);tryMove(b.dataset.key,r.x+delta[0],r.y+delta[1],b)}},true);
  document.addEventListener('keyup',e=>{if(!editor.hidden)e.stopImmediatePropagation()},true);
  function addEntry(root){if(!root||root.querySelector('.arena-layout-menu-entry'))return;const b=document.createElement('button');b.type='button';b.className='arena-layout-menu-entry '+(root.closest('#arena-career')?'ac-secondary':'secondary');b.textContent='CUSTOMIZE TOUCH CONTROLS';b.onclick=()=>open(b);root.append(b)}
  function settings(){const career=document.querySelector('#arena-career');if(career){const c=[...career.querySelectorAll('.ac-card')].find(e=>e.querySelector('h2')?.textContent==='Controls');if(c)addEntry(c)}addEntry(document.querySelector('#pauseOverlay .panel'))}
  let careerObserver;function observeCareer(){const career=document.querySelector('#arena-career');if(career&&!careerObserver){careerObserver=new MutationObserver(settings);careerObserver.observe(career,{childList:true,subtree:true});settings();return true}return false}
  settings();if(!observeCareer()){const observer=new MutationObserver(()=>{if(observeCareer())observer.disconnect()});observer.observe(document.body,{childList:true})}
  const remeasure=()=>{clearTimeout(resizeId);resizeId=setTimeout(()=>{if(!editor.hidden){drafts[slot(model)]=draft;sprintDrafts[slot(model)]={...draftSprint};appearanceDrafts[slot(model)]=draftAppearance;markerDrafts[slot(model)]=draftMarkerVisible;model=measure();if(!model)return;measurements.set(slot(model),model);migrateSprint(model);draftAppearance=safeAppearance(model,appearanceDrafts[slot(model)]||storedAppearance(model));draft=safeLayout(model,drafts[slot(model)]||stored(model),draftAppearance);draftSprint=sprintDrafts[slot(model)]||sprintPreference(model);draftMarkerVisible=markerDrafts[slot(model)]??storedMarker(model);publishMarker();publishReach();mountTrailEditor();drag=null;refreshPreviewRects();placeEditor();intro()}else apply()},80)};
  window.addEventListener('resize',remeasure);window.addEventListener('arena-viewport-resize',remeasure);
  // Reposition only at an actual serve/rally class transition, not each
  // score/timing-frame update. The measurement's temporary class changes
  // coalesce back to the same final state and do not recurse.
  const shots=document.querySelector('.touch-shots');let lastServe=shots?.classList.contains('serve-state');if(shots)new MutationObserver(()=>{const next=shots.classList.contains('serve-state');if(next!==lastServe){lastServe=next;apply()}}).observe(shots,{attributes:true,attributeFilter:['class']});
  // Recovery visibility and the status text are owned by game.js. Repaint
  // the saved rectangle when eligibility changes or the actual HUD wraps
  // (e.g. doubles counts/cooldown) without ever changing its hidden flag.
  const assist=document.querySelector('#assist');if(assist)new MutationObserver(()=>{if(editor.hidden)apply()}).observe(assist,{attributes:true,attributeFilter:['aria-pressed']});
  const energy=document.querySelector('#energyDrinkPanel');if(energy){
   let lastSize='',pending=false,lastHidden=energy.hidden;const refresh=()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;if(editor.hidden)apply()})};
   new MutationObserver(()=>{if(energy.hidden!==lastHidden){lastHidden=energy.hidden;refresh()}}).observe(energy,{attributes:true,attributeFilter:['hidden']});
   if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(energy.hidden)return;const size=energy.offsetWidth+':'+energy.offsetHeight;if(size!==lastSize){lastSize=size;refresh()}}).observe(energy);
  }
  if(typeof ResizeObserver!=='undefined'){
   const elements=[...document.querySelectorAll('.scoreboard,.telemetry,#powerDock')],sizes=new WeakMap();let pending=false;
   const ro=new ResizeObserver(entries=>{
    const customized=Object.keys(stored({mode:mode(),orientation:orientation()})).length>0;
    let changed=false;for(const {target:e} of entries){const size=[e.offsetWidth,e.offsetHeight],old=sizes.get(e);if(!old||Math.abs(old[0]-size[0])>=2||Math.abs(old[1]-size[1])>=2){sizes.set(e,size);changed=true;}}
    // Live telemetry may change width as speed/clock digits update. Only
    // customized layouts need repainting, and coalesce such reflows.
    if(customized&&changed&&!pending&&editor.hidden){pending=true;setTimeout(()=>requestAnimationFrame(()=>{pending=false;if(editor.hidden)apply();}),100);}
   });for(const e of elements)ro.observe(e);
  }
  window.ArenaTouchLayout={get:()=>JSON.parse(JSON.stringify(saved)),getSprint:()=>{const m={mode:mode(),orientation:orientation()};return storedSprint(measurements.get(slot(m))||m)},getAppearance:()=>JSON.parse(JSON.stringify(storedAppearance({mode:mode(),orientation:orientation()}))),getContactMarkerVisible:contactMarkerVisible,getEnergyDockRect:()=>customEnergyDockRect,getReachAssist,setReachAssist,setTrainingReach,apply};
  migrateReach();apply();window.addEventListener('load',apply,{once:true});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
