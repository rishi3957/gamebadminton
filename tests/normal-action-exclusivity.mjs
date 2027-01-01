import {resolveGameStaticImports} from './game-imports.mjs';
import {localMovementCost,localActionCost} from '../server/match-rules.js';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
class E {
 constructor(id=''){this.listeners={};this.tagName='DIV';this.id=id;this.style={};this.textContent='';this.value=id==='target'?'7':id==='difficulty'?'0':id==='games'?'1':id==='cameraMode'?'behind':'';const classes=new Set();this.classList={add(...x){x.forEach(v=>classes.add(v))},remove(...x){x.forEach(v=>classes.delete(v))},toggle(x,force){const on=force??!classes.has(x);on?classes.add(x):classes.delete(x);return on;},contains(x){return classes.has(x)}};this.attrs={};this.dataset={};this.clientWidth=390;this.clientHeight=450;this.width=390;this.height=450;}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)} emit(n,e){for(const fn of this.listeners[n]||[])fn(e)} setAttribute(k,v){this.attrs[k]=v} setPointerCapture(){} querySelector(){return new E()} cloneNode(){return new E(this.id)} replaceWith(){} getContext(){return {fillRect(){},fillText(){}}} getBoundingClientRect(){return {left:0,top:0,width:116,height:116}}
}
const ids={};const get=id=>ids[id]??=new E(id);
const modes=['singles','doubles','practice'].map(x=>{let b=new E();b.dataset.mode=x;return b});
const shots=['backhand','forehand','drop','smash'].map(x=>{let b=new E();b.dataset.mobileShot=x;return b});
const moveButtons=['up','down','left','right'].map(move=>{const b=new E();b.dataset.move=move;return b});
globalThis.document={...new E(),activeElement:new E(),body:new E(),getElementById:get,createElement:()=>new E(),querySelector:()=>new E(),querySelectorAll:s=>s==='[data-mode]'?modes:s==='[data-move]'?moveButtons:s.includes('mobile')?shots:[],addEventListener:E.prototype.addEventListener,emit:E.prototype.emit};
globalThis.window={addEventListener(){},devicePixelRatio:1};globalThis.location={search:'?lite=1'};globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>1;globalThis.setInterval=()=>1;
let src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(new URL('../three.module.min.js',import.meta.url).href)).replace("'./assets/athlete-head.js'",JSON.stringify(new URL('../assets/athlete-head.js',import.meta.url).href)).replace("'./assets/athlete-hand.js'",JSON.stringify(new URL('../assets/athlete-hand.js',import.meta.url).href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(new URL('../assets/athlete-limbs.js',import.meta.url).href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/action-camera.js',import.meta.url).href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/equipment-detail.js',import.meta.url).href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/court-presentation.js',import.meta.url).href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/shuttle-physics.js',import.meta.url).href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/match-rules.js',import.meta.url).href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/footwork-visual.js',import.meta.url).href));
src += '\nexport {jump,lunge,dive,splitStep,togglePause,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function state(){return {jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}


const A=window.Arena,dt=1/60;
const keyMap={jump:' ',lunge:'c',dive:'z'};
function action(name,input='keyboard',repeat=false){
 if(input==='keyboard')document.emit('keydown',{key:keyMap[name],repeat,preventDefault(){}});
 else get(name).emit('touchstart',{changedTouches:[{identifier:7}],cancelable:true,preventDefault(){}});
}
function incoming(mode='singles') {
 A.startMatch({mode,target:21,difficulty:1,footwork:'manual',seed:5});m.hit('clear');
 for(let i=0;i<600;i++){m.update(dt);const s=A.getSnapshot();if(s.phase==='flight'&&s.flightFrom===1)return s;}
 throw Error('normal incoming shuttle unavailable');
}
const actionState=()=>{const {jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,queued,stamina}=m.state();const p=m.players[0];return {jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,queued,stamina,stroke:p.stroke,swing:p.swing,swingAge:p.swingAge,swingMode:p.swingMode};};
for(const mode of ['singles','doubles'])for(const input of ['keyboard','touch'])for(const [first,second] of [['jump','dive'],['dive','jump'],['jump','lunge'],['lunge','jump'],['lunge','dive'],['dive','lunge']]){
 incoming(mode);const before=actionState();action(first,input);const one=actionState();assert(one[first+'Left']==={jump:.62,lunge:.52,dive:.72}[first]&&one.stamina<before.stamina,'first standalone action duration preserved');
 action(second,input);assert(JSON.stringify(actionState())===JSON.stringify(one),mode+' '+input+' '+first+'→'+second+' must leave first timer, stamina, queued shot and pose intact');
 if(input==='keyboard'){action(first,input,true);assert(JSON.stringify(actionState())===JSON.stringify(one),'key repeat cannot debit/retrigger');}
 m.update(dt);const sample=A.getSnapshot().actors[0].motion;
 assert(!(sample.jump>0&&(sample.dive>0||sample.lunge>0)),'no airborne ground reach flags simultaneously');
 m.togglePause();const paused=actionState();action(second,input);assert(JSON.stringify(actionState())===JSON.stringify(paused),'pause blocks action');
 m.togglePause();m.finishPoint(1,'Shuttle lands in');const point=actionState();action(second,input);assert(JSON.stringify(actionState())===JSON.stringify(point),'point blocks action');
 for(let i=0;i<80;i++)m.update(dt);assert(m.state().jumpLeft===0&&m.state().lungeLeft===0&&m.state().diveLeft===0,'point/ready does not retain actions');
}
incoming();action('jump');const energyBeforeSplit=actionState().stamina;m.splitStep();assert(Math.abs(actionState().stamina-(energyBeforeSplit-localActionCost('split')*1.8))<1e-8,'split remains independent while jumping');for(let i=0;i<38;i++)m.update(dt);assert(m.state().jumpLeft===0,'normal jump .62s expires');assert(m.state().phase==='flight'&&m.state().flightFrom===1,'incoming remains for post-landing positive control');const b=actionState();action('lunge');assert(actionState().lungeLeft>.50&&actionState().stamina<b.stamina,'lunge permitted after jump lands');
// A real incoming shuttle, actual assist approach, and contact gate—not a
// synthetic hit or actor/flight teleport. Fixed seeds exercise each technique.
for(const [name,seed,stroke] of [['jump',321,'jumpSmash'],['lunge',5,'lungeNet'],['dive',5,'diveNet']]){
 A.startMatch({mode:'singles',target:21,difficulty:1,footwork:'assist',seed});m.hit('clear');let acted=false,returned=false,beforeHits=0;
 for(let i=0;i<900;i++){
  m.update(dt);const snap=A.getSnapshot();
  if(snap.phase==='point'||snap.phase==='result')break;
  if(acted&&snap.actors[0].hits>beforeHits){assert(snap.actors[0].stroke===stroke,'standalone technique preserved');returned=true;break;}
  if(snap.phase!=='flight'||snap.flightFrom!==1||acted)continue;
  const f=m.liveFlight(),remaining=f.plan.t*f.duration-f.t,d=Math.hypot(snap.actors[0].x-snap.marker.x,snap.actors[0].z-snap.marker.z);
  if(name==='jump'?remaining<.27&&d<.5:snap.marker.state==='hit'){acted=true;beforeHits=snap.actors[0].hits;action(name);if(name==='jump')m.hit('smash',.58);}
 }
 assert(returned,'legal '+stroke+' actual return must remain available');
}
console.log('OFFLINE NORMAL ACTION EXCLUSIVITY PASS, 24 ordered input/mode combinations plus repeat/pause/point cleanup');

// Natural local doubles service after losing the opening point. A grounded
// reach must not drag the non-receiving player into their partner's court.
function partnerServe(seed){
 A.startMatch({mode:'doubles',target:21,difficulty:2,footwork:'manual',seed});
 for(let i=0;i<1800;i++){
  const s=A.getSnapshot();
  if(s.phase==='flight'&&s.flightFrom===1&&s.serviceReceiverSlot===2&&s.marker.state!=='out'){assert(s.marker.state==='other','partner marker');return s;}
  if(s.phase==='ready'&&s.serverSlot===0)m.hit('clear');
  m.update(dt);
 }
 throw Error('natural partner serve unavailable');
}
const actor=s=>s.actors[0];
for(const seed of [1,5,12,42])for(const name of ['lunge','dive']){
 const before=partnerServe(seed);action(name);
 const started=A.getSnapshot();
 let path=0,prev=actor(started);
 for(let i=0;i<24;i++){m.update(dt);const next=actor(A.getSnapshot());path+=Math.hypot(next.x-prev.x,next.z-prev.z);prev=next;}
 const after=A.getSnapshot();
 console.log('PARTNER RECEIVE REACH',JSON.stringify({seed,name,path,stamina:after.stamina}));
 assert(path<1e-8,'nonreceiver must not auto-chase partner service');
 assert(actor(after).hits===actor(before).hits&&JSON.stringify(after.points)===JSON.stringify(before.points),'no phantom contact or fault');
}
for(const keys of [['d','w'],['a','s']]){
 const before=partnerServe(1);action('lunge');
 for(const key of keys)document.emit('keydown',{key,repeat:false,preventDefault(){}});
 m.update(dt);const after=A.getSnapshot();
 for(const key of keys)document.emit('keyup',{key,preventDefault(){}});
 const moved=Math.hypot(actor(after).x-actor(before).x,actor(after).z-actor(before).z);
 assert(moved>.07&&moved<=.15,'manual diagonal starts with a loaded accelerating step within reach speed');
}
console.log('LOCAL PARTNER SERVICE REACH PASS, 8 natural cases + 2 manual diagonal controls');
// Actual doubles rally after the automatic partner return. When the human
// has a legal contact window, the same reach still returns the shuttle.
for(const [name,stroke] of [['lunge','lungeNet'],['dive','diveNet']]){
 let returned=false;
 for(const seed of [5,1,12,42,321]){
  A.startMatch({mode:'doubles',target:21,difficulty:1,footwork:'assist',seed});
  let acted=false,beforeHits=0;
  for(let i=0;i<1800;i++){
   m.update(dt);const s=A.getSnapshot();
   if(s.phase==='ready'&&s.serverSlot===0)m.hit('clear');
   if(acted&&actor(s).hits>beforeHits){assert(actor(s).stroke===stroke,'doubles legal reach stroke');returned=true;break;}
   if(!acted&&s.phase==='flight'&&s.flightFrom===1&&s.marker.state==='hit'&&(s.serviceReceiverSlot===null||s.serviceReceiverSlot===0)){acted=true;beforeHits=actor(s).hits;action(name);}
   if(acted&&(s.phase==='point'||s.phase==='result'))break;
  }
  if(returned)break;
 }
 assert(returned,'legal doubles '+stroke+' actual return');
}
console.log('LOCAL DOUBLES LEGAL REACH PASS');

// Local normal movement must not lose a fixed tick when the rival or AI
// partner launches a real return. The new flight still begins at t=0.
// This uses the actual seeded match, keyboard handlers and engine update.
for(const mode of ['singles','doubles'])for(const seed of [5,42,321]){
 A.startMatch({mode,target:21,difficulty:1,footwork:'manual',seed});m.hit('clear');
 let tested=false;
 for(let tick=0;tick<240;tick++){
  if(tick===70)document.emit('keydown',{key:'a',repeat:false,preventDefault(){}});
  const before=A.getSnapshot(),old=m.liveFlight();
  m.update(dt);
  const after=A.getSnapshot(),next=m.liveFlight();
  if(old&&next&&old!==next&&old.from===0&&next.from===1&&!next.serve){
   assert(m.state().moveKeys.includes('left'),'direction held on actual AI return tick');
   const a=actor(before),b=actor(after),dist=Math.hypot(b.x-a.x,b.z-a.z);
   assert(Math.abs(a.x)<2.5&&Math.hypot(a.vx,a.vz)>1,'moving in court interior before return');
   assert(dist>.085&&dist<=5.6*dt+1e-9,'held direction not discarded or double-counted at AI contact');
   assert(b.x<a.x&&Math.abs(Math.hypot(b.vx,b.vz)-dist/dt)<1e-8,'velocity matches one physical step');
   assert(next.t===0&&after.phase==='flight'&&JSON.stringify(after.points)===JSON.stringify(before.points),'new flight remains at launch timestamp without phantom point');
   assert(Math.abs(after.stamina-(before.stamina-localMovementCost(dist)*1.8))<1e-8,'one normal movement stamina debit');
   if(next.receiver===m.players[0]&&m.legalLanding(next))assert(after.marker.state!=='other'&&after.marker.state!=='hidden','new incoming cue refreshed');
   console.log('LOCAL AI RETURN MOVEMENT',JSON.stringify({mode,seed,tick:after.tick,dist,speed:Math.hypot(b.vx,b.vz),marker:after.marker.state}));tested=true;break;
  }
 }
 document.emit('keyup',{key:'a',preventDefault(){}});
 assert(tested,'real AI return reached with held movement');
}
// Without a held direction, the existing transition remains unchanged.
for(const mode of ['singles','doubles'])for(const footwork of ['manual','assist']){
 A.startMatch({mode,target:21,difficulty:1,footwork,seed:5});m.hit('clear');
 let tested=false;
 for(let tick=0;tick<240;tick++){
  const before=A.getSnapshot(),old=m.liveFlight();m.update(dt);
  const after=A.getSnapshot(),next=m.liveFlight();
  if(old&&next&&old!==next&&old.from===0&&next.from===1&&!next.serve){
   assert(m.state().moveKeys.length===0,'no held direction');
   assert(Math.hypot(actor(after).x-actor(before).x,actor(after).z-actor(before).z)<1e-9,'idle/assist transition not given extra movement');
   assert(next.t===0,'new flight not advanced early');tested=true;break;
  }
 }
 assert(tested,'idle/assist AI return reached');
}
console.log('LOCAL AI RETURN MOVEMENT CONTINUITY PASS');
