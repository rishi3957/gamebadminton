import {DEFAULT_SWIPE_SENSITIVITY,loadSwipeSensitivity,saveSwipeSensitivity,calibrateSwipeLength,calibrateSwipePowerEffort,createSwipeSensitivityPanel,loadSwipePowerSensitivity,saveSwipePowerSensitivity,loadSwipeVelocitySensitivity,saveSwipeVelocitySensitivity,loadSwipeVelocityPowerSensitivity,saveSwipeVelocityPowerSensitivity,calibrateSwipeVelocity,calibrateVelocityPower} from './swipe-sensitivity.mjs?v=163';
import {DEFAULT_MULTIPLIERS,loadSwipeMultipliers,saveSwipeMultipliers,sanitizeMultipliers,sanitizeMultiplier,createSwipeMultiplierPanel} from './swipe-multipliers.mjs?v=162';
import {swipeVelocity,swipeTempo,swipeSpeedBand} from './swipe-intent.mjs?v=159';
import {createSwipeDistanceMeter} from './swipe-distance-meter.mjs?v=155';
import {createSwipeMotionMeters} from './swipe-motion-meters.mjs?v=159';
import {DEFAULT_TRAIL,loadTrail,saveTrail,applyTrailStyle,swipeTrailLift,smoothTrailPath,createTrailSettingsPanel} from './swipe-style.mjs?v=136';
// A new device (including sites that block storage) starts in Swipe.
// A valid explicit legacy choice is never overwritten on an upgrade.
export const DEFAULT_SHOT_INPUT='swipe';
export const SHOT_INPUT_STORE='arena.shot-input-mode.v1';
export function preferredShotInput(storage){
 try{const saved=(storage??globalThis.localStorage)?.getItem(SHOT_INPUT_STORE);if(saved==='buttons'||saved==='swipe')return saved;}catch{}
 return DEFAULT_SHOT_INPUT;
}

/* Six distinct directional selections. Coordinates are CSS pixels, independent
   of render scale and device pixel ratio. Lower diagonals choose the nearer
   side/Smash; an actual swipe must cross the dead zone. */
export const SWIPE_DIRECTIONS=Object.freeze([
 ['forehand',0,-1,'↑','CLEAR'],['drop',1,-1,'↗','DROP'],['drive',1,0,'→','DRIVE'],
 ['smash',0,1,'↓','SMASH'],['backhand',-1,0,'←','BH'],['net',-1,-1,'↖','NET']
]);
export const TRICK_DIRECTIONS=Object.freeze([['tweener',0,-1,'↑','TWEENER'],['behindBack',-1,0,'←','BEHIND THE BACK'],['reverseSlice',1,0,'→','REVERSE SLICE'],['fakeSmashDrop',0,1,'↓','FAKE SMASH DROP']]);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// Armed gestures select a separate four-cardinal action, not the ordinary
// six-sector shot family. This leaves distance, swipe aim and normal input unchanged.
export function trickDirection(dx,dy,deadZone=18,previous=null){const length=Math.hypot(dx,dy);if(!Number.isFinite(length)||length<deadZone||length===0)return null;let selected=null,best=-Infinity;for(const [type,x,y] of TRICK_DIRECTIONS){const d=dx*x+dy*y;if(d>best){best=d;selected=type;}}if(previous&&previous!==selected){const prior=TRICK_DIRECTIONS.find(d=>d[0]===previous);if(prior){const d=dx*prior[1]+dy*prior[2];if(Math.acos(clamp(d/length,-1,1))-Math.acos(clamp(best/length,-1,1))<8*Math.PI/180)return previous;}}return selected;}
const trickName=type=>{const d=TRICK_DIRECTIONS.find(x=>x[0]===type);return d?d[3]+' '+d[4]:'';};
// Native event time survives a slow render frame. Older browser events
// may use epoch time; normalize both and reject stale/future bad timestamps.
export function swipeEventTime(stamp,now,origin){
 if(Number.isFinite(stamp)&&stamp>1e12&&Number.isFinite(origin))stamp-=origin;
 return Number.isFinite(stamp)&&stamp>=0&&stamp<=now+1&&stamp>=now-10000?Math.min(stamp,now):now;
}
const gestureTime=e=>swipeEventTime(e.timeStamp,performance.now(),performance.timeOrigin);
export const TRICK_GESTURE=Object.freeze({holdMs:420,tapMs:220,tapGapMs:300,maxTapTravel:7});
export function trickTapMatches(previous,current,{width=360,height=640}={}){
 if(!previous||!current)return false;const dt=current.time-previous.time,range=clamp(Math.min(width,height)*.10,24,42);
 return dt>=0&&dt<=TRICK_GESTURE.tapGapMs&&Math.hypot(current.x-previous.x,current.y-previous.y)<=range;
}
export function trickHoldQualifies(downAt,firstMotionAt){return Number.isFinite(downAt)&&Number.isFinite(firstMotionAt)&&firstMotionAt-downAt>=TRICK_GESTURE.holdMs;}
// CSS-pixel displacement relative to the short viewport edge. Give compact
// phones enough physical travel to avoid accidental overcharge. Full power
// requires a deliberate 55% stroke (at least 160px), independent of DPR, render scale
// or where the finger starts. A tap or tiny tremor remains non-actionable.
const viewportSize=(width,height)=>{const size=Math.min(width,height);return Number.isFinite(size)&&size>0?size:360;};
export function swipeDeadZone(width,height){return clamp(viewportSize(width,height)*.028,10,18);}
// A serve begins with the shuttle held still. Recognize a deliberate compact
// flick without changing the rally/trick dead zone or allowing taps.
export function serveSwipeDeadZone(width,height){return clamp(viewportSize(width,height)*.020,8,12);}
// Normalized intentional displacement: 1 = full-length stroke, with extra
// room for overhitting. Coordinates stay independent of DPR and graphics tier.
export function swipeLength(distance,width,height,sensitivity=DEFAULT_SWIPE_SENSITIVITY,multiplier=1){
 const size=viewportSize(width,height),dead=swipeDeadZone(width,height);
 return calibrateSwipeLength(clamp(((Number.isFinite(distance)?distance:0)-dead)/(Math.max(160,size*.55)-dead),0,1.25),sensitivity,multiplier);
}
export function swipePowerBreakdown(distance,{width=360,height=640,stamina=100,serving=false,fixedServe=false,localFatigue=false,velocity=null,sensitivity=DEFAULT_SWIPE_SENSITIVITY,powerSensitivity=DEFAULT_SWIPE_SENSITIVITY,velocitySensitivity=DEFAULT_SWIPE_SENSITIVITY,velocityPowerSensitivity=DEFAULT_SWIPE_SENSITIVITY,multipliers=DEFAULT_MULTIPLIERS}={}){
 // Local serves use the same distance scale, independent of stamina.
 // Keep the legacy online referee/guest serve contract fixed.
 if(serving&&fixedServe)return {power:.58,velocityBonus:0,velocity:0,launchResponse:1};
 const m=sanitizeMultipliers(multipliers);
 const size=viewportSize(width,height),dead=serving?serveSwipeDeadZone(width,height):swipeDeadZone(width,height);
 stamina=clamp(Number.isFinite(stamina)?stamina:100,0,100);
 const ceiling=serving||localFatigue||stamina>=60?1:.56+.44*stamina/60;
 const raw=clamp(((Number.isFinite(distance)?distance:0)-dead)/(Math.max(160,size*.55)-dead),0,1),t=serving?Math.min(1,calibrateSwipeLength(raw,sensitivity,m.length)):raw;
 // Raw velocity is calibrated once; the bonus multiplier is independent
 // of technique selection and of the final total power slider. Compared
 // to V155, the velocity gain is much smaller on short/mid strokes.
 // Only the final deliberate part of a long swing unlocks full power.
 const v=Number.isFinite(velocity)?calibrateSwipeVelocity(velocity,velocitySensitivity,m.velocity):null;
 const speed=v===null?null:calibrateVelocityPower(clamp((v-.20)/2.10,0,1),velocityPowerSensitivity,m.velocityPower);
 const rallyGain=.40+.60*t;
 const forceSpeed=v===null?0:calibrateVelocityPower(clamp((v-.12)/3.0,0,1),velocityPowerSensitivity,m.velocityPower);
 // Keep the proven serve length envelope at default, but make its
 // velocity bonus configurable too. Full deliberate rally swipes still
 // reach 100%; compact flicks build power substantially more slowly.
 const effort=speed===null?clamp(t*m.lengthPower,0,1):serving?clamp(t*(.78*m.lengthPower+.22*speed)+.28*speed*(1-t)*Math.min(1,t*4),0,1):clamp((.38*t*m.lengthPower+(.24+.12*t+.26*t**4)*forceSpeed)*Math.min(1,t*9)*rallyGain,0,1);
 const baseEffort=speed===null?clamp(t*m.lengthPower,0,1):serving?clamp(t*.78*m.lengthPower,0,1):clamp(.38*t*m.lengthPower*Math.min(1,t*9)*rallyGain,0,1);
 const scale=effort=>.18+(ceiling-.18)*calibrateSwipePowerEffort(effort,powerSensitivity,m.power);
 const power=scale(effort);
 const velocityBonus=Math.max(0,power-scale(baseEffort));
 // A precise landing inverse can otherwise choose identical physical speed
 // at substantially different charge levels. Preserve the normal full-speed
 // calibration, but attenuate the solved launch when speed-derived effort is
 // below its normal maximum. This uses the actual marginal power (after
 // stamina and final power sensitivity), not raw velocity a second time.
 // With zero gain, a fast or slow swipe gets the same response for a fixed
 // length. Do not increase launch above the solved trajectory; explicit
 // Shuttle Launch remains the independent gain and serves already map
 // power directly to their physical depth/clearance.
 const normalBonus=Math.max(0,scale(clamp((.38*t*m.lengthPower+(.24+.12*t+.26*t**4))*Math.min(1,t*9)*rallyGain,0,1))-scale(baseEffort));
 const launchResponse=serving||v===null?1:.75+.25*clamp(normalBonus>1e-9?velocityBonus/normalBonus:0,0,1);
 // The meter reports the *actual* marginal percentage points from speed,
 // after the total-power setting, stamina ceiling and saturation.
 return {power,velocityBonus,velocity:v??0,launchResponse};
}
export function swipePower(distance,options){return swipePowerBreakdown(distance,options).power;}

// Lateral aim is independent of stroke family and distance-based power.
// A near-vertical stroke remains straight down the current court lane.
export function swipeLateralAim(dx,dy,deadZone=18,multiplier=1){
 const length=Math.hypot(dx,dy);
 if(!Number.isFinite(length)||length<deadZone||length===0)return null;
 const lateral=dx/length, dead=.10, full=.50; // 30° already reaches the opposite lane.
 return Math.sign(lateral)*clamp(clamp((Math.abs(lateral)-dead)/(full-dead),0,1)*sanitizeMultiplier(multiplier),0,1);
}
export function swipeDownward(dx,dy){return Number.isFinite(dx)&&Number.isFinite(dy)&&dy>0&&dy/Math.hypot(dx,dy)>=.5;}
export function swipeDirection(dx,dy,deadZone=18,previous=null){
 if(!Number.isFinite(dx)||!Number.isFinite(dy)||Math.hypot(dx,dy)<deadZone)return null;
 let selected=null,best=-Infinity;
 for(const [type,x,y] of SWIPE_DIRECTIONS){const dot=(dx*x+dy*y)/Math.hypot(x,y);if(dot>best){best=dot;selected=type}}
 // A deliberate turn still selects immediately, but small angular tremor
 // around a sector edge does not change the selected shot.
 if(previous&&previous!==selected){
  const spec=SWIPE_DIRECTIONS.find(d=>d[0]===previous),len=Math.hypot(dx,dy);
  if(spec){const [,x,y]=spec,prior=(dx*x+dy*y)/Math.hypot(x,y),a=Math.acos(clamp(best/len,-1,1)),b=Math.acos(clamp(prior/len,-1,1));if(b-a<8*Math.PI/180)return previous;}
 }
 return selected;
}
export function installSwipeShotMode(actions){
 const STORE=SHOT_INPUT_STORE,doc=document,body=doc.body,shots=doc.querySelector('.touch-shots'),stage=doc.querySelector('#stage'),surface=doc.querySelector('#court');
 if(!shots||!stage||!surface||typeof stage.append!=='function')return null;
 // No shot pad. The existing court canvas is the gesture surface; live
 // buttons, relocated controls and HUD remain separate, untouched targets.
 const feedback=doc.createElement('div');feedback.id='arena-swipe-feedback';feedback.hidden=true;feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');
 feedback.innerHTML='<span class="swipe-name"></span><small class="swipe-aim"></small>';stage.append(feedback);
 const meter=doc.createElement('div');meter.id='arena-swipe-power-meter';meter.hidden=true;meter.setAttribute('role','meter');meter.setAttribute('aria-label','Swipe power');meter.setAttribute('aria-valuemin','0');meter.setAttribute('aria-valuemax','100');meter.innerHTML='<span class="swipe-meter-label"><span class="swipe-power-caption">POWER</span> <strong>0%</strong></span><span class="swipe-meter-track"><i></i></span>';const powerDock=doc.querySelector('#powerDock');(powerDock||stage).append(meter);const distanceMeter=createSwipeDistanceMeter(doc,meter),motionMeters=createSwipeMotionMeters(doc,powerDock);
 let meterTimer=null;
 // Screen-space gesture path, never part of the 3D shuttle or pointer hit area.
 const trail=doc.createElement('div');trail.id='arena-swipe-trail';trail.setAttribute('aria-hidden','true');
 trail.innerHTML='<svg width="100%" height="100%"><path class="swipe-trail-glow"/><path class="swipe-trail-core"/><path class="swipe-trail-head"/><circle class="swipe-trail-tip" r="2.3"/></svg>';stage.append(trail);
 let trailTimer=null,trailRect=null,trailPoints=[],trailSettings=loadTrail(),desktopBh=false;
 const trailPanels=new Map(),BH_STORE='arena.desktop-backhand-visible.v1';
 try{desktopBh=localStorage.getItem(BH_STORE)==='true';}catch{}
 function paintDesktopBH(){body.dataset.desktopBhVisible=String(desktopBh);const el=doc.querySelector('#desktopBhToggle');if(el){el.inert=!desktopBh;el.tabIndex=desktopBh?0:-1;el.setAttribute('aria-hidden',String(!desktopBh));}}
 paintDesktopBH();applyTrailStyle(trail,trailSettings);
 function setDesktopBH(value){desktopBh=value===true;try{localStorage.setItem(BH_STORE,String(desktopBh));}catch{}paintDesktopBH();for(const e of doc.querySelectorAll('[data-desktop-bh-visible]'))if(e.tagName==='INPUT')e.checked=desktopBh;if(!desktopBh)doc.dispatchEvent(new CustomEvent('arena:manual-backhand-hidden'));}
 function setTrailSettings(value){trailSettings=saveTrail(value);applyTrailStyle(trail,trailSettings);for(const [root,panel] of trailPanels){if(!root.isConnected){trailPanels.delete(root);continue;}panel.set(trailSettings);}return {...trailSettings};}
 let swipeSensitivity=loadSwipeSensitivity(),swipePowerSensitivity=loadSwipePowerSensitivity(),swipeVelocitySensitivity=loadSwipeVelocitySensitivity(),swipeVelocityPowerSensitivity=loadSwipeVelocityPowerSensitivity();
 let swipeMultipliers=loadSwipeMultipliers();const multiplierPanels=new Map();
 function setSwipeMultipliers(value){swipeMultipliers=saveSwipeMultipliers(value);motionMeters.setting(swipeVelocityPowerSensitivity*swipeMultipliers.velocityPower);for(const [root,panel] of multiplierPanels){if(!root.isConnected){multiplierPanels.delete(root);continue;}panel.set(swipeMultipliers);}return {...swipeMultipliers};}
 const sensitivityPanels=new Map(),powerSensitivityPanels=new Map(),velocitySensitivityPanels=new Map(),velocityPowerSensitivityPanels=new Map();
 const summaryText=()=> 'Swipe sensitivity · L '+swipeSensitivity+'% / V '+swipeVelocitySensitivity+'% / G '+swipeVelocityPowerSensitivity+'% / P '+swipePowerSensitivity+'%';
 function syncSensitivityPanels(panels,value){for(const [root,panel] of panels){if(!root.isConnected){panels.delete(root);continue;}panel.set(value);}for(const el of doc.querySelectorAll('[data-pause-swipe-sensitivity]'))el.textContent=summaryText();}
 function setSwipeSensitivity(value){swipeSensitivity=saveSwipeSensitivity(value);syncSensitivityPanels(sensitivityPanels,swipeSensitivity);return swipeSensitivity;}
 function setSwipeVelocitySensitivity(value){swipeVelocitySensitivity=saveSwipeVelocitySensitivity(value);syncSensitivityPanels(velocitySensitivityPanels,swipeVelocitySensitivity);return swipeVelocitySensitivity;}
 function setSwipeVelocityPowerSensitivity(value){swipeVelocityPowerSensitivity=saveSwipeVelocityPowerSensitivity(value);syncSensitivityPanels(velocityPowerSensitivityPanels,swipeVelocityPowerSensitivity);motionMeters.setting(swipeVelocityPowerSensitivity*swipeMultipliers.velocityPower);return swipeVelocityPowerSensitivity;}
 function setSwipePowerSensitivity(value){swipePowerSensitivity=saveSwipePowerSensitivity(value);syncSensitivityPanels(powerSensitivityPanels,swipePowerSensitivity);return swipePowerSensitivity;}
 const trailCore=trail.querySelector('.swipe-trail-core'),trailGlow=trail.querySelector('.swipe-trail-glow'),trailHead=trail.querySelector('.swipe-trail-head'),trailTip=trail.querySelector('.swipe-trail-tip');
 function clearTrail(){clearTimeout(trailTimer);trailTimer=null;trail.dataset.visible='false';trail.dataset.fade='false';trail.dataset.points='';trailPoints=[];trailRect=null;for(const el of [trailCore,trailGlow,trailHead])el.setAttribute('d','');}
 function startTrail(x,y){clearTrail();trailRect=stage.getBoundingClientRect();trailPoints=[[x-trailRect.left,y-trailRect.top]];}
 function paintTrail(x,y,power,active){if(!trailRect)return;const point=[x-trailRect.left,y-trailRect.top],last=trailPoints.at(-1);if(!last||Math.hypot(point[0]-last[0],point[1]-last[1])>=1.5){trailPoints.push(point);if(trailPoints.length>72)trailPoints.splice(1,1);}
  if(!active||!trailSettings.visible)return;
  const lift=swipeTrailLift([...trailPoints,point],trailRect.width,trailRect.height),raised=trailPoints.map(([px,py])=>[px,py-lift]);
  const points=raised.map(q=>q.map(v=>v.toFixed(1)).join(',')).join(' '),d=smoothTrailPath(raised);trail.dataset.points=points;trailGlow.setAttribute('d',d);trailCore.setAttribute('d',d);trailHead.setAttribute('d',smoothTrailPath(raised.slice(-Math.max(2,Math.ceil(raised.length*.38)))));trail.style.setProperty('--swipe-trail-power',String(.85+power*.3));trailTip.setAttribute('r',String(Math.min(3,trailSettings.width*.85)));trailTip.setAttribute('cx',String(point[0]));trailTip.setAttribute('cy',String(point[1]-lift));trail.dataset.visible='true';
 }
 function finishTrail(){trail.dataset.fade='true';clearTimeout(trailTimer);trailTimer=setTimeout(clearTrail,215);}
 function clearMeter(){clearTimeout(meterTimer);meterTimer=null;meter.hidden=true;meter.dataset.power='';distanceMeter.clear();motionMeters.clear()}
 function paintMeter(power){const serving=gesture?.state?.serving??actions.isServing();meter.querySelector('.swipe-power-caption').textContent='POWER';meter.setAttribute('aria-label',serving?'Serve power':'Swipe power');const n=String(Math.round(power*100));const grade=serving?actions.servePowerGrade?.(power,gesture?.elevation??0):null;meter.dataset.zone=serving?(grade?.key==='low'?'net-risk':grade?.key==='over'?'out-risk':'serve'):power<.27?'net-risk':'normal';meter.title=grade?.label||(power>.86?'MAX POWER · aim with length':'');meter.hidden=false;if(gesture){const length=gesture.length;distanceMeter.paint(length,{targetDepth:actions.targetDepth?.(gesture,power)});motionMeters.paint({velocity:gesture.velocity,velocityBonus:gesture.breakdown?.velocityBonus??0,gainSetting:gesture.velocityPowerSensitivity*gesture.multipliers.velocityPower});}if(meter.dataset.power===n)return;meter.dataset.power=n;meter.setAttribute('aria-valuenow',n);meter.querySelector('strong').textContent=n+'%';const fill=meter.querySelector('i');fill.style.width=n+'%';fill.style.height=n+'%'}
 function finishMeter(){clearTimeout(meterTimer);meterTimer=setTimeout(clearMeter,550)}
 const guide=doc.createElement('div');guide.id='arena-swipe-guide';guide.hidden=true;const tricksAvailable=()=>actions.tricksAvailable?.()!==false,guideDefault=()=>('SWIPE · LENGTH + SPEED + DIRECTION'+(tricksAvailable()?' · HOLD OR DOUBLE-TAP FOR TRICKS':'')),guideArmed='TRICK READY · ↑ TWEENER · ← BEHIND BACK · → REVERSE SLICE · ↓ FAKE SMASH DROP';guide.textContent=guideDefault();stage.append(guide);
 let mode=preferredShotInput();
 let preferredMode=mode;
 let gesture=null,menuObserver=null,lastTap=null,holdTimer=null,tapTimer=null,retained=null,pendingCommit=false,releasing=false;const courtTouches=new Set(),nativeCourtTouches=new Map(),touchPointerStarts=new Map();
 function refreshCapabilities(){
  const available=tricksAvailable();
  for(const el of doc.querySelectorAll('[data-arena-trick-help]'))el.hidden=!available;
  if(!gesture&&!lastTap)guide.textContent=guideDefault();
 }
 function clearTap(){clearTimeout(tapTimer);tapTimer=null;lastTap=null;guide.textContent=guideDefault()}
 function clearHold(){clearTimeout(holdTimer);holdTimer=null}
 function rememberTap(g,now){clearTap();lastTap={x:g.x,y:g.y,time:now,state:g.state};guide.textContent='TAP AGAIN + SWIPE FOR TRICK';tapTimer=setTimeout(()=>{tapTimer=null;lastTap=null;guide.textContent=guideDefault()},TRICK_GESTURE.tapGapMs)}
 function hudRects(serving=false){
  return [...doc.querySelectorAll('.scoreboard,#serviceClock,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,#trainingCoach,.court-chip,#powerDock>*:not(#assist),[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.left-thumb>.touch-label')].flatMap(el=>{
   if(el.hidden)return [];const css=getComputedStyle(el);if(css.display==='none'||css.visibility==='hidden')return [];
   // The power readout is transparent to input, but its large reserved
   // rectangle previously rejected valid serving swipes on the right.
   // The actual Assist/action buttons remain outside the canvas path.
   if(serving&&css.pointerEvents==='none')return [];const r=el.getBoundingClientRect();return r.width>0&&r.height>0?[r]:[];
  });
 }
 function blockedStart(e){
  if(e.target!==surface)return true;
  // An actual pointerdown on the canvas is an actionable service start.
  // Transparent HUD boxes (and empty gaps between children) cannot own
  // that pointer; real buttons and the header still receive their own events.
  if(actions.isServing())return false;
  // Some informational HUD uses pointer-events:none. Do not turn a drag
  // starting on a visible HUD into a shot simply because the canvas got it.
  return hudRects(actions.isServing()).some(r=>e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom);
 }
 // Keep the only visible power indicator in the right-hand dock. Choose
 // a vertical slot that doesn't overlap current HUD or thumb controls;
 // the dock never follows the player or the gesture's x coordinate.
 const dockObstacles='.scoreboard,#serviceClock,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,#trainingCoach,.court-chip,#energyDrinkPanel,[data-last-point-replay],.control-head .statusline,.shot-heading .touch-label,.mobile-controls button,#joystick,#assist,#arena-swipe-guide';
 let dockFrame=null,dockSignature='',dockTop='',dockInset='';
 const changedAttributes=records=>records.some(r=>r.oldValue!==r.target.getAttribute(r.attributeName));
 function placeDock(){
  dockFrame=null;if(!powerDock||powerDock.dataset.layoutPlaced==='true'){dockSignature='';return;}const r=stage.getBoundingClientRect(),d=powerDock.getBoundingClientRect();
  if(!r.width||!r.height||!d.width||!d.height){dockSignature='';return;}
  const preferred=(r.height-d.height)*.28,minY=5,maxY=Math.max(minY,r.height-d.height-5);
  const oldInset=Number.parseFloat(powerDock.style.getPropertyValue('--power-dock-inset'))||0;
  const maxX=d.left-r.left+oldInset,minX=Math.min(maxX,r.width*.5+2);
  const blocked=[...doc.querySelectorAll(dockObstacles)].flatMap(el=>{
   if(powerDock.contains(el))return [];
   // An explicit Energy Drink layout owns its rectangle even while
   // game eligibility hides the element; default dock reflows around it.
   if(el.id==='energyDrinkPanel'){
    const reserved=window.ArenaTouchLayout?.getEnergyDockRect?.();
    if(reserved)return reserved.right>r.left+minX?[reserved]:[];
   }
   if(el.hidden)return [];const css=getComputedStyle(el);if(css.display==='none'||css.visibility==='hidden')return [];
   const b=el.getBoundingClientRect();return b.width>0&&b.height>0&&b.right>r.left+minX?[b]:[];
  });
  // A slim meter above wider rows does not occupy the empty left
  // corners of its bounding grid. Include reserved replay/feedback rows
  // in the collision footprint, even while their visibility is hidden.
  const shapes=[...powerDock.children].filter(el=>!el.matches('#chargeGauge,#arena-swipe-power-meter')&&!(powerDock.dataset.layoutHudHidden==='true'&&el.id!=='assist')).map(el=>el.getBoundingClientRect()).filter(b=>b.width>0&&b.height>0).map(b=>({left:b.left-d.left,right:b.right-d.left,top:b.top-d.top,bottom:b.bottom-d.top}));
  // Skip the collision search when only text/attributes changed but the
  // actual layout is identical. Coordinates are relative to the moving dock.
  const signature=[r.left,r.top,r.width,r.height,d.width,d.height,maxX,minX,...blocked.flatMap(b=>[b.left,b.right,b.top,b.bottom]),...shapes.flatMap(q=>[q.left,q.right,q.top,q.bottom])].map(n=>Math.round(n*64)).join(':');
  if(signature===dockSignature&&powerDock.style.top===dockTop&&powerDock.style.getPropertyValue('--power-dock-inset')===dockInset)return;dockSignature=signature;
  const ys=[preferred,minY,maxY,...blocked.flatMap(b=>shapes.flatMap(q=>[b.top-r.top-q.bottom-3,b.bottom-r.top-q.top+3]))];
  const xs=[maxX,minX,...blocked.flatMap(b=>shapes.flatMap(q=>[b.left-r.left-q.right-3,b.right-r.left-q.left+3]))];
  let best={top:clamp(preferred,minY,maxY),left:maxX,score:Infinity};
  // Most candidate coordinates clamp to the same screen edge; score each
  // distinct location only once, preserving the original tie order.
  const tops=[...new Set(ys.map(y=>clamp(y,minY,maxY)))],lefts=[...new Set(xs.map(x=>clamp(x,minX,maxX)))];
  for(const top of tops)for(const left of lefts){
    const overlap=blocked.reduce((sum,b)=>sum+shapes.reduce((n,q)=>n+Math.max(0,Math.min(r.top+top+q.bottom+2,b.bottom)-Math.max(r.top+top+q.top-2,b.top))*Math.max(0,Math.min(r.left+left+q.right+2,b.right)-Math.max(r.left+left+q.left-2,b.left)),0),0);
   const score=overlap*1000+Math.abs(top-preferred)+1.6*Math.abs(left-maxX);
   if(score<best.score)best={top,left,score};
  }
  const next=Math.round(best.top)+'px',inset=Math.max(0,Math.round(maxX-best.left))+'px';
  dockTop=next;dockInset=inset;if(powerDock.style.top!==next)powerDock.style.top=next;
  if(powerDock.style.getPropertyValue('--power-dock-inset')!==inset)powerDock.style.setProperty('--power-dock-inset',inset);
 }
 function queueDock(){if(dockFrame===null)dockFrame=requestAnimationFrame(placeDock);}
 if(powerDock){
  window.ArenaPowerDockLayout=placeDock;
  if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(queueDock);ro.observe(stage);ro.observe(powerDock);for(const el of doc.querySelectorAll(dockObstacles))ro.observe(el);}
  if(typeof MutationObserver==='function'){const mo=new MutationObserver(records=>{if(changedAttributes(records))queueDock()});for(const el of doc.querySelectorAll(dockObstacles))mo.observe(el,{attributes:true,attributeOldValue:true,attributeFilter:el.matches('.mobile-controls button,#joystick,#assist,#energyDrinkPanel,.scoreboard,.telemetry')?['hidden','style','data-layout-hidden']:['hidden']});}
  window.addEventListener('resize',queueDock);window.addEventListener('arena-viewport-resize',queueDock);doc.addEventListener('arena:shot-input',queueDock);queueDock();
 }
 // Stable top-left title. A relocated or hidden HUD does not drag it
 // down the screen. Find an actual unobstructed, bounded slot nearest
 // the upper-left, preferring the left edge before horizontal fallback.
 const titleObstacles='.scoreboard,#serviceClock,.guided-lesson,#trainingCoach,.telemetry,.formation-hud,.court-chip,.callout,#powerDock>*:not(#assist),#assist,.mobile-controls button,#joystick,#energyDrinkPanel';
 let titleSignature='',titleFrame=null,titleTimer=null,lastTitleAt=-Infinity;
 function positionFeedback(){
  if(feedback.hidden){titleSignature='';return;}lastTitleAt=performance.now();const court=stage.getBoundingClientRect(),card=feedback.getBoundingClientRect(),w=card.width,h=card.height;
  const blockers=[...doc.querySelectorAll(titleObstacles)].flatMap(el=>{if(el.hidden)return[];const css=getComputedStyle(el),b=el.getBoundingClientRect();return css.display!=='none'&&css.visibility!=='hidden'&&b.width&&b.height?[b]:[]});
  const score=doc.querySelector('.scoreboard'),defaultScore=score&&!score.hidden&&getComputedStyle(score).visibility!=='hidden'&&!score.style.translate&&!score.style.scale;
  const maxX=Math.max(8,court.width-w-6),maxY=Math.max(8,court.height-h-6),minY=defaultScore?clamp(score.getBoundingClientRect().bottom-court.top+6,8,maxY):8,ys=[minY,maxY,...blockers.flatMap(b=>[b.bottom-court.top+6,b.top-court.top-h-6])],xs=[8,maxX,...blockers.flatMap(b=>[b.right-court.left+6,b.left-court.left-w-6])];
  const signature=[court.left,court.top,court.width,court.height,w,h,minY,...blockers.flatMap(b=>[b.left,b.top,b.width,b.height])].map(n=>Math.round(n*2)).join(':');
  if(signature===titleSignature)return;titleSignature=signature;
  let best={left:8,top:minY,cost:Infinity};
  for(const x of xs)for(const y of ys){const left=clamp(x,8,maxX),top=clamp(y,minY,maxY),r={left:court.left+left,top:court.top+top,right:court.left+left+w,bottom:court.top+top+h};const overlap=blockers.reduce((n,b)=>n+Math.max(0,Math.min(r.right+3,b.right)-Math.max(r.left-3,b.left))*Math.max(0,Math.min(r.bottom+3,b.bottom)-Math.max(r.top-3,b.top)),0);const cost=overlap*10000+(left>8.1?1000:0)+top+left*2.5;if(cost<best.cost)best={left,top,cost};}
  if(feedback.style.left!==best.left+'px')feedback.style.left=best.left+'px';if(feedback.style.top!==best.top+'px')feedback.style.top=best.top+'px';
 }
 function queueTitle(){
  if(feedback.hidden||titleFrame!==null||titleTimer!==null)return;
  const wait=Math.max(0,80-(performance.now()-lastTitleAt));
  if(wait>0){titleTimer=setTimeout(()=>{titleTimer=null;queueTitle()},wait);return;}
  titleFrame=requestAnimationFrame(()=>{titleFrame=null;positionFeedback()});
 }
 if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(queueTitle);for(const el of [stage,feedback,...doc.querySelectorAll(titleObstacles)])ro.observe(el);}
 if(typeof MutationObserver==='function'){const mo=new MutationObserver(records=>{if(changedAttributes(records))queueTitle()});for(const el of doc.querySelectorAll(titleObstacles))mo.observe(el,{attributes:true,attributeOldValue:true,attributeFilter:['hidden','class','style','data-layout-hidden']});}
 function resetSelection(){retained=null;pendingCommit=false;distanceMeter.reset();motionMeters.reset(swipeVelocityPowerSensitivity*swipeMultipliers.velocityPower);display(null);}
 function commitStroke(label){if(mode!=='swipe'||!pendingCommit||!retained||!label)return;retained.label=label;pendingCommit=false;if(!gesture)display(null);}
 function display(type){
  const label=feedback.querySelector('.swipe-name'),aimLabel=feedback.querySelector('.swipe-aim'),serving=actions.isServing(),oldLabel=label.textContent,wasHidden=feedback.hidden;
  feedback.dataset.selected=type||'';feedback.dataset.serving=String(serving);feedback.dataset.trickRequested=String(!!type&&!!gesture?.requestedTrickType);feedback.dataset.requestedTrickType=type?gesture?.requestedTrickType||'':'';const hideFeedback=!!(mode!=='swipe'||!type&&!retained),hideGuide=mode!=='swipe'||!!type;if(feedback.hidden!==hideFeedback)feedback.hidden=hideFeedback;if(guide.hidden!==hideGuide)guide.hidden=hideGuide;feedback.dataset.retained=String(!type&&!!retained);
  const normal=type?(serving?'SERVE':actions.label(type,gesture)):'';
  label.textContent=type&&gesture?.requestedTrickType?trickName(gesture.requestedTrickType):type?normal:retained?.label||'';
  if(!type){refreshCapabilities();feedback.dataset.power='';feedback.dataset.aim='';aimLabel.textContent='';}
  if(wasHidden!==feedback.hidden||oldLabel!==label.textContent)positionFeedback();
 }
 function cancel(resetTouches=true,preserveTap=false){
  clearHold();if(!preserveTap)clearTap();clearMeter();clearTrail();if(resetTouches){courtTouches.clear();touchPointerStarts.clear();}
  if(gesture){const old=gesture;gesture=null;actions.armTrick?.(false,old.state);actions.cancel(old);try{if(surface.hasPointerCapture(old.id))surface.releasePointerCapture(old.id)}catch{}}
  display(null);
 }
 function select(type,now=performance.now()){
  if(!gesture||!type)return;
  const g=gesture,changed=g.type!==type;g.type=type;if(!g.started)g.started=now;
  if(changed){
   g.powerAt=()=>{g.breakdown=swipePowerBreakdown(g.distance,{width:g.width,height:g.height,type:g.type,stamina:actions.stamina(),backhand:actions.backhand(),serving:g.state.serving,fixedServe:g.state.fixedServe,localFatigue:g.state.localFatigue,velocity:g.rawVelocity,velocitySensitivity:g.velocitySensitivity,velocityPowerSensitivity:g.velocityPowerSensitivity,sensitivity:g.sensitivity,powerSensitivity:g.powerSensitivity,multipliers:g.multipliers});return g.breakdown.power;};
   g.paintPower=power=>{feedback.dataset.power=String(Math.round(power*100));paintMeter(power)};
   display(type);actions.select(type,g.started,g);
  }
  // Refresh predicted technique as the shuttle descends or slow motion becomes evident.
  if(!changed)display(type);
  g.paintPower(g.powerAt(now));feedback.dataset.velocity=g.velocity.toFixed(3);feedback.dataset.length=g.length.toFixed(3);feedback.dataset.tempo=swipeTempo(g.velocity);feedback.dataset.speedBand=swipeSpeedBand(g.velocity);
  const aim=g.aim,trick=g.requestedTrickType;feedback.dataset.aim=aim===null?'':String(aim);feedback.querySelector('.swipe-aim').textContent=trick==='reverseSlice'?'CROSS-COURT DROP':trick==='fakeSmashDrop'?'SOFT DROP':trick?'TRICK INTENT':aim===null?'':aim<-.01?'← LEFT':aim>.01?'RIGHT →':'↑ STRAIGHT';
 }
 function begin(e){
  if(mode!=='swipe'||e.button!==0&&e.pointerType!=='touch')return;
  // A fresh primary pointerdown proves the previous serving pointer ended.
  // If both release notifications were lost, let the user serve again rather
  // than keeping the stale active charge forever. A real second finger still
  // cancels as a pinch, never becomes a new service gesture.
  if(gesture?.state.serving&&(gesture.id===e.pointerId||gesture.pointerType==='touch'&&e.pointerType==='touch'&&e.isPrimary)){for(const [identifier,t] of nativeCourtTouches)if(t.pointerId===gesture.id)nativeCourtTouches.delete(identifier);cancel();}
  // Two fingers on the court are a pinch, not a shot. A joystick/action
  // finger never reaches this surface, so ordinary two-thumb play remains.
  if(e.pointerType==='touch'){courtTouches.add(e.pointerId);touchPointerStarts.set(e.pointerId,{x:e.clientX,y:e.clientY});for(const t of nativeCourtTouches.values())bindNativePointer(t);if(courtTouches.size>1){cancel(false);if(e.cancelable)e.preventDefault();return}}
  if(gesture||blockedStart(e))return;
  const state=actions.begin();if(!state)return;
  // Preserve native mouseup for a serve: preventing mouse pointerdown also
  // suppresses compatibility mouse events, removing our release fallback.
  // The canvas is not draggable/selectable and its camera is locked in Swipe.
  if(e.cancelable&&!(state.serving&&e.pointerType==='mouse'))e.preventDefault();
  const width=stage.clientWidth||window.innerWidth,height=stage.clientHeight||window.innerHeight;
  const downAt=gestureTime(e),eligible=tricksAvailable()&&(state.trickEligible??state.localFatigue)&&!state.serving&&['touch','mouse'].includes(e.pointerType),tapArmed=!!(eligible&&lastTap&&actions.valid(lastTap.state)&&trickTapMatches(lastTap,{time:downAt,x:e.clientX,y:e.clientY},{width,height}));
  clearTap();clearMeter();gesture={id:e.pointerId,pointerType:e.pointerType,touchIdentifier:null,x:e.clientX,y:e.clientY,type:null,started:0,state,width,height,sensitivity:swipeSensitivity,powerSensitivity:swipePowerSensitivity,velocitySensitivity:swipeVelocitySensitivity,velocityPowerSensitivity:swipeVelocityPowerSensitivity,multipliers:{...swipeMultipliers},rawVelocity:0,distance:0,aim:null,firstMove:null,lastMove:null,travelMs:0,moves:0,velocity:0,lastX:e.clientX,lastY:e.clientY,soft:false,deadZone:state.serving?serveSwipeDeadZone(width,height):swipeDeadZone(width,height),downAt,eligible,tapArmed,trickRequested:tapArmed,requestedTrickType:null,trickMotionAt:null,peakDistance:0,servePeak:null,vectorX:0,vectorY:0};if(e.pointerType==='touch')matchNativeTouch(gesture);feedback.dataset.deadZone=String(gesture.deadZone);startTrail(e.clientX,e.clientY);display(null);
  if(tapArmed){guide.textContent=guideArmed;actions.armTrick?.(true,state,null);}
  else if(eligible){const g=gesture;holdTimer=setTimeout(()=>{if(gesture===g&&g.trickMotionAt===null&&actions.valid(g.state)){guide.textContent=guideArmed;actions.armTrick?.(true,g.state,null);}},TRICK_GESTURE.holdMs)}
  try{surface.setPointerCapture(e.pointerId)}catch{}
 }
 function updateMotion(g,e,now){
  const dx=e.clientX-g.x,dy=e.clientY-g.y;
  g.distance=Math.hypot(dx,dy);g.elevation=g.distance?clamp(-dy/g.distance,-1,1):0;g.downward=swipeDownward(dx,dy);g.peakDistance=Math.max(g.peakDistance,g.distance);g.aim=swipeLateralAim(dx,dy,g.deadZone,g.multipliers.aim);
  if(g.trickMotionAt===null&&g.peakDistance>=Math.min(TRICK_GESTURE.maxTapTravel,g.deadZone*.65)){g.trickMotionAt=now;clearHold();g.trickRequested=!!(g.eligible&&(g.tapArmed||trickHoldQualifies(g.downAt,now)));if(!g.trickRequested){actions.armTrick?.(false,g.state,null);guide.textContent=guideDefault()}}
  const requested=g.trickRequested?trickDirection(dx,dy,g.deadZone,g.requestedTrickType):null;if(g.requestedTrickType!==requested){g.requestedTrickType=requested;actions.armTrick?.(!!requested,g.state,requested);}
  if(Math.hypot(e.clientX-g.lastX,e.clientY-g.lastY)>=2){
   // Measure actual movement intervals only. Exclude a held finger or
   // release dwell, but include the first moving segment. Native event
   // timestamps avoid tying velocity to the WebGL frame rate.
   const prior=g.lastMove??g.downAt,elapsed=now-prior;
   g.travelMs+=g.moves===0?clamp(elapsed,16,85):clamp(elapsed,8,140);
   g.firstMove??=now;g.lastMove=now;g.moves++;g.lastX=e.clientX;g.lastY=e.clientY;
  }
  g.rawVelocity=swipeVelocity(g.distance,g.travelMs,g.width,g.height);g.velocity=calibrateSwipeVelocity(g.rawVelocity,g.velocitySensitivity,g.multipliers.velocity);g.length=swipeLength(g.distance,g.width,g.height,g.sensitivity,g.multipliers.length);
  g.vectorX=dx;g.vectorY=dy;
  if(g.state.serving){
   // A genuine service stroke can curl or recoil before the finger lifts.
   // Remember its furthest deliberate excursion instead of treating the
   // small return-to-origin segment as a cancelled serve or a tiny net tap.
   if(g.distance>=g.deadZone&&(!g.servePeak||g.distance>g.servePeak.distance)){
    g.servePeak={distance:g.distance,aim:g.aim,elevation:g.elevation,downward:g.downward,velocity:g.velocity,rawVelocity:g.rawVelocity,vectorX:dx,vectorY:dy};
   }
   if(g.servePeak&&g.distance<Math.max(g.deadZone,g.servePeak.distance*.50)){Object.assign(g,g.servePeak);g.length=swipeLength(g.distance,g.width,g.height,g.sensitivity,g.multipliers.length);}
  }
  const tempo=swipeTempo(g.velocity);g.soft=tempo==='soft';g.fastAttack=tempo==='fast';
 }
 function move(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  if(gesture.state.serving&&e.pointerType==='mouse'&&e.buttons===0){const g=gesture;if(e.isTrusted&&g.servePeak)release(nativeEndEvent(e,g,g.lastX,g.lastY));else cancel();return;}
  if(e.cancelable)e.preventDefault();
  if(!actions.valid(gesture.state)){cancel();return}
  const g=gesture;updateMotion(g,e,gestureTime(e));
  const type=swipeDirection(g.vectorX,g.vectorY,g.deadZone,g.type);
  if(type){select(type,gestureTime(e));paintTrail(e.clientX,e.clientY,g.powerAt(),true);}else if(g.type){actions.cancel(g);g.type=null;g.started=0;clearMeter();trail.dataset.visible='false';display(null)}else paintTrail(e.clientX,e.clientY,0,false);
 }
 function release(e){
  if(!gesture||gesture.id!==e.pointerId)return;
  courtTouches.delete(e.pointerId);touchPointerStarts.delete(e.pointerId);
  if(e.cancelable)e.preventDefault();
  // Final displacement and active movement velocity determine intensity.
  // Rally returns still use the final vector; serving keeps an intentional
  // excursion if the finger recoils. Explicit cancellations never strike.
  const current=gesture,now=gestureTime(e);updateMotion(current,e,now);
  const type=swipeDirection(current.vectorX,current.vectorY,current.deadZone,current.type);
  if(type&&actions.valid(current.state)){clearTap();clearHold();select(type,now);current.releasedAt=now;const power=current.powerAt(now);current.paintPower(power);distanceMeter.commit();motionMeters.commit();paintTrail(e.clientX,e.clientY,power,true);finishTrail();retained={label:feedback.querySelector('.swipe-name').textContent};pendingCommit=true;gesture=null;releasing=true;try{actions.release(type,current.started,current,power)}finally{releasing=false}actions.armTrick?.(false,current.state);display(null);finishMeter()}
  else if(current.eligible&&actions.valid(current.state)&&current.peakDistance<TRICK_GESTURE.maxTapTravel&&current.trickMotionAt===null&&now-current.downAt<=TRICK_GESTURE.tapMs){rememberTap(current,now);cancel(true,true)}
  else cancel();
 }
 // Pointer events normally own the gesture. Some mobile WebKit and
 // desktop drag paths deliver a native touchend/mouseup even when the
 // corresponding pointerup is swallowed by capture changes or an overlay.
 // Reuse the same release path exactly once, only for the matched serving
 // finger/button and never after pointercancel/touchcancel.
 function bindNativePointer(t){
  if(t.pointerId!==undefined)return;
  const matches=[...touchPointerStarts].filter(([,p])=>Math.hypot(p.x-t.x,p.y-t.y)<=6);
  if(matches.length===1)t.pointerId=matches[0][0];
 }
 function matchNativeTouch(g){
  if(!g||g.pointerType!=='touch'||g.touchIdentifier!==null)return;
  const candidates=[...nativeCourtTouches].filter(([,t])=>t.pointerId===g.id||t.pointerId===undefined&&Math.hypot(t.x-g.x,t.y-g.y)<=6);
  if(candidates.length===1){g.touchIdentifier=candidates[0][0];candidates[0][1].pointerId=g.id;}
 }
 function forgetNativeTouch(identifier){
  const t=nativeCourtTouches.get(identifier);if(t?.pointerId!==undefined){courtTouches.delete(t.pointerId);touchPointerStarts.delete(t.pointerId);}nativeCourtTouches.delete(identifier);
 }
 function nativeEndEvent(e,g,x,y){return {pointerId:g.id,clientX:x,clientY:y,timeStamp:e.timeStamp,cancelable:e.cancelable,preventDefault:()=>e.preventDefault()};}
 doc.addEventListener('touchstart',e=>{
  for(const t of Array.from(e.changedTouches||[]))if(t.target===surface){const entry={x:t.clientX,y:t.clientY};bindNativePointer(entry);nativeCourtTouches.set(t.identifier,entry);}
  matchNativeTouch(gesture);
 },{capture:true,passive:true});
 doc.addEventListener('touchend',e=>{
  const g=gesture;if(g?.state.serving&&g.pointerType==='touch'){
   matchNativeTouch(g);
   const ended=Array.from(e.changedTouches||[]).find(t=>t.identifier===g.touchIdentifier);
   if(ended)release(nativeEndEvent(e,g,ended.clientX,ended.clientY));
  }
  for(const t of Array.from(e.changedTouches||[]))forgetNativeTouch(t.identifier);
 },{capture:true,passive:false});
 doc.addEventListener('touchcancel',e=>{
  const g=gesture;if(g?.state.serving&&g.pointerType==='touch'){
   matchNativeTouch(g);if(Array.from(e.changedTouches||[]).some(t=>t.identifier===g.touchIdentifier))cancel();
  }
  for(const t of Array.from(e.changedTouches||[]))forgetNativeTouch(t.identifier);
 },{capture:true,passive:true});
 doc.addEventListener('mouseup',e=>{
  const g=gesture;if(g?.state.serving&&g.pointerType==='mouse'&&e.button===0&&e.buttons===0)release(nativeEndEvent(e,g,e.clientX,e.clientY));
 },{capture:true,passive:false});
 surface.addEventListener('pointerdown',begin);surface.addEventListener('pointermove',move);surface.addEventListener('pointerup',release);
 // Some touch/browser combinations lose explicit capture near UI or when
 // browser chrome resizes. The pointer must have STARTED on the free court;
 // only the matching active serving pointer may finish elsewhere.
 doc.addEventListener('pointermove',e=>{if(gesture?.state.serving&&e.target!==surface)move(e)},{capture:true,passive:false});
 doc.addEventListener('pointerup',e=>{if(gesture?.state.serving&&e.target!==surface)release(e)},{capture:true,passive:false});
 doc.addEventListener('pointercancel',e=>{if(gesture?.id===e.pointerId)cancel()},{capture:true});
 // A different UI action breaks the pending tap sequence, but simultaneous
 // joystick/action pointers never interrupt a gesture already in progress.
 doc.addEventListener('pointerdown',e=>{if(e.target!==surface&&!gesture&&lastTap)clearTap()},true);
 for(const name of ['pointerup','pointercancel'])doc.addEventListener(name,e=>{courtTouches.delete(e.pointerId);touchPointerStarts.delete(e.pointerId)},true);
 surface.addEventListener('lostpointercapture',e=>{const g=gesture;if(g?.id!==e.pointerId)return;if(!g.state.serving){cancel();return;}if(g.pointerType==='mouse'&&e.isTrusted&&e.buttons===0&&g.servePeak&&Math.hypot(e.clientX-g.lastX,e.clientY-g.lastY)<32)release(e);});
 surface.addEventListener('contextmenu',e=>{if(mode==='swipe')e.preventDefault()});
 function viewportChanged(){
  if(!gesture){cancel();return;}
  const w=stage.clientWidth||window.innerWidth,h=stage.clientHeight||window.innerHeight;
  // A repeated resize notification is not a user cancellation. Keep the
  // original CSS-pixel scale for a serving gesture through browser toolbar
  // shifts; cancel genuine orientation/large desktop geometry changes.
  if(w===gesture.width&&h===gesture.height)return;
  const sameOrientation=(w>=h)===(gesture.width>=gesture.height);
  if(gesture.state.serving&&sameOrientation&&Math.abs(w-gesture.width)<=Math.max(4,gesture.width*.05)&&Math.abs(h-gesture.height)<=Math.max(90,gesture.height*.25))return;
  cancel();
 }
 window.addEventListener('resize',viewportChanged);window.addEventListener('arena-viewport-resize',viewportChanged);window.addEventListener('orientationchange',()=>{nativeCourtTouches.clear();cancel()});window.addEventListener('blur',()=>{nativeCourtTouches.clear();cancel()});
 function sync(){
  body.classList.toggle('arena-swipe-mode',mode==='swipe');display(null);
  for(const input of doc.querySelectorAll('[data-arena-shot-input]'))input.value=mode;
  window.ArenaTouchLayout?.apply();
  doc.dispatchEvent(new CustomEvent('arena:shot-input',{detail:{mode}}));
 }
 function set(next,{persist=true}={}){
  if(!['buttons','swipe'].includes(next)||!actions.canSwitch())return false;
  cancel();if(mode!==next)resetSelection();mode=next;if(persist){preferredMode=next;try{localStorage.setItem(STORE,preferredMode)}catch{}}sync();return true;
 }
 // A drill may temporarily require Swipe without changing the user's saved
 // control preference, even if the tab closes/reloads without a menu event.
 function setTemporary(next){return set(next,{persist:false})}
 function restorePreferred(){return setTemporary(preferredMode)}
 function mountSensitivity(root,{compact=false}={}){
  if(!root||root.querySelector('[data-sensitivity-kind]'))return;
  const sensitivityPanel=createSwipeSensitivityPanel(doc,swipeSensitivity,setSwipeSensitivity);sensitivityPanels.set(sensitivityPanel.root,sensitivityPanel);
  const velocityPanel=createSwipeSensitivityPanel(doc,swipeVelocitySensitivity,setSwipeVelocitySensitivity,'velocity');velocitySensitivityPanels.set(velocityPanel.root,velocityPanel);
  const velocityPowerPanel=createSwipeSensitivityPanel(doc,swipeVelocityPowerSensitivity,setSwipeVelocityPowerSensitivity,'velocity-power');velocityPowerSensitivityPanels.set(velocityPowerPanel.root,velocityPowerPanel);
  const powerPanel=createSwipeSensitivityPanel(doc,swipePowerSensitivity,setSwipePowerSensitivity,'power');powerSensitivityPanels.set(powerPanel.root,powerPanel);
  const multiplierPanel=createSwipeMultiplierPanel(doc,swipeMultipliers,setSwipeMultipliers);multiplierPanels.set(multiplierPanel.root,multiplierPanel);
  if(compact){
   const details=doc.createElement('details');details.className='arena-pause-sensitivity';const summary=doc.createElement('summary');summary.dataset.pauseSwipeSensitivity='';summary.textContent=summaryText();details.append(summary,sensitivityPanel.root,velocityPanel.root,velocityPowerPanel.root,powerPanel.root,multiplierPanel.root);root.append(details);return;
  }
  root.append(sensitivityPanel.root,velocityPanel.root,velocityPowerPanel.root,powerPanel.root,multiplierPanel.root);
 }
 function addEntry(root,{compact=false}={}){
  if(!root||root.querySelector('[data-arena-shot-input]'))return;
  const wrap=doc.createElement('label');wrap.className='arena-shot-input-pref arena-shot-input-compact';
  wrap.innerHTML='<span>Shot input</span><select data-arena-shot-input aria-label="Shot input mode"><option value="swipe">Swipe</option><option value="buttons">Buttons</option></select>';
  const input=wrap.querySelector('select');input.value=mode;input.addEventListener('change',()=>{if(!set(input.value))input.value=mode});root.append(wrap);
  if(compact){mountSensitivity(root,{compact:true});return;}
  const panel=createTrailSettingsPanel(doc,trailSettings,setTrailSettings);trailPanels.set(panel.root,panel);root.append(panel.root);
  const desktop=doc.createElement('label');desktop.className='arena-desktop-bh-pref';desktop.innerHTML='<input type="checkbox" data-desktop-bh-visible> Show manual BH button';desktop.querySelector('input').checked=desktopBh;desktop.querySelector('input').addEventListener('change',e=>setDesktopBH(e.target.checked));root.append(desktop);
 }
 function menus(){
  for(const root of trailPanels.keys())if(!root.isConnected)trailPanels.delete(root);
  for(const root of sensitivityPanels.keys())if(!root.isConnected)sensitivityPanels.delete(root);
  for(const root of velocitySensitivityPanels.keys())if(!root.isConnected)velocitySensitivityPanels.delete(root);
  for(const root of velocityPowerSensitivityPanels.keys())if(!root.isConnected)velocityPowerSensitivityPanels.delete(root);
  for(const root of multiplierPanels.keys())if(!root.isConnected)multiplierPanels.delete(root);
  for(const root of powerSensitivityPanels.keys())if(!root.isConnected)powerSensitivityPanels.delete(root);
  const career=doc.querySelector('#arena-career');if(career){const card=[...career.querySelectorAll('.ac-card')].find(e=>e.querySelector('h2')?.textContent==='Controls');if(card)addEntry(card);mountSensitivity(career.querySelector('[data-arena-sensitivity-settings]'));}
  addEntry(doc.querySelector('#pauseOverlay .panel'),{compact:true});
 }
 function observeCareer(){const career=doc.querySelector('#arena-career');if(!career||menuObserver)return false;menuObserver=new MutationObserver(menus);menuObserver.observe(career,{childList:true,subtree:true});menus();return true}
 menus();if(!observeCareer()){const observer=new MutationObserver(()=>{if(observeCareer())observer.disconnect()});observer.observe(body,{childList:true})}
 const obs=new MutationObserver(records=>{if(!changedAttributes(records))return;if(!gesture)display(null);else display(gesture.type)});
 obs.observe(shots,{attributes:true,attributeOldValue:true,attributeFilter:['class']});
 const bh=doc.querySelector('#bhToggle');if(bh)obs.observe(bh,{attributes:true,attributeOldValue:true,attributeFilter:['aria-pressed']});
 motionMeters.setting(swipeVelocityPowerSensitivity*swipeMultipliers.velocityPower);const api={confirmDistance:(length,targetDepth)=>{distanceMeter.paint(length,{targetDepth});distanceMeter.commit();},getSwipeMultipliers:()=>({...swipeMultipliers}),setSwipeMultipliers,defaultSwipeMultipliers:()=>({...DEFAULT_MULTIPLIERS}),createSwipeMultiplierPanel:(initial,onChange)=>createSwipeMultiplierPanel(doc,initial,onChange),getSwipeSensitivity:()=>swipeSensitivity,setSwipeSensitivity,defaultSwipeSensitivity:()=>DEFAULT_SWIPE_SENSITIVITY,createSwipeSensitivityPanel:(initial,onChange)=>createSwipeSensitivityPanel(doc,initial,onChange),getSwipeVelocitySensitivity:()=>swipeVelocitySensitivity,setSwipeVelocitySensitivity,defaultSwipeVelocitySensitivity:()=>DEFAULT_SWIPE_SENSITIVITY,createSwipeVelocitySensitivityPanel:(initial,onChange)=>createSwipeSensitivityPanel(doc,initial,onChange,'velocity'),getSwipeVelocityPowerSensitivity:()=>swipeVelocityPowerSensitivity,setSwipeVelocityPowerSensitivity,defaultSwipeVelocityPowerSensitivity:()=>DEFAULT_SWIPE_SENSITIVITY,createSwipeVelocityPowerSensitivityPanel:(initial,onChange)=>createSwipeSensitivityPanel(doc,initial,onChange,'velocity-power'),getSwipePowerSensitivity:()=>swipePowerSensitivity,setSwipePowerSensitivity,defaultSwipePowerSensitivity:()=>DEFAULT_SWIPE_SENSITIVITY,createSwipePowerSensitivityPanel:(initial,onChange)=>createSwipeSensitivityPanel(doc,initial,onChange,'power'),getTrailSettings:()=>({...trailSettings}),setTrailSettings,defaultTrailSettings:()=>({...DEFAULT_TRAIL}),createTrailSettingsPanel:(initial,onChange)=>createTrailSettingsPanel(doc,initial,onChange),get:()=>mode,set,setTemporary,restorePreferred,refreshCapabilities,cancel,resetSelection,commitStroke,isReleasing:()=>releasing,isTrickArmed:()=>!!(gesture?.eligible&&actions.valid(gesture.state)&&(gesture.trickRequested||gesture.trickMotionAt===null&&performance.now()-gesture.downAt>=TRICK_GESTURE.holdMs))};window.ArenaSwipeMode=api;sync();return api;
}
