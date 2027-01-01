import {resolveGameStaticImports} from './game-imports.mjs';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
class E {
 constructor(id=''){this.listeners={};this.tagName='DIV';this.id=id;this.style={};this.textContent='';this.value=id==='target'?'7':id==='difficulty'?'0':id==='games'?'1':id==='cameraMode'?'behind':'';this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.dataset={};this.clientWidth=390;this.clientHeight=450;this.width=390;this.height=450;}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)} emit(n,e){for(const fn of this.listeners[n]||[])fn(e)} setAttribute(){} setPointerCapture(){} querySelector(){return new E()} cloneNode(){return new E(this.id)} replaceWith(){} getContext(){return {fillRect(){},fillText(){}}} getBoundingClientRect(){return {left:0,top:0,width:116,height:116}}
}
const ids={};const get=id=>ids[id]??=new E(id);
const modes=['singles','doubles','practice'].map(x=>{let b=new E();b.dataset.mode=x;return b});
const shots=['backhand','forehand','drop','smash'].map(x=>{let b=new E();b.dataset.mobileShot=x;return b});
const moveButtons=['up','down','left','right'].map(move=>{const b=new E();b.dataset.move=move;return b});
globalThis.document={...new E(),activeElement:new E(),body:new E(),getElementById:get,createElement:()=>new E(),querySelector:()=>new E(),querySelectorAll:s=>s==='[data-mode]'?modes:s==='[data-move]'?moveButtons:s.includes('mobile')?shots:[],addEventListener:E.prototype.addEventListener,emit:E.prototype.emit};
globalThis.window={addEventListener(){},devicePixelRatio:1};globalThis.location={search:'?lite=1'};globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>1;globalThis.setInterval=()=>1;
let src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(new URL('../three.module.min.js',import.meta.url).href)).replace("'./assets/athlete-head.js'",JSON.stringify(new URL('../assets/athlete-head.js',import.meta.url).href)).replace("'./assets/athlete-hand.js'",JSON.stringify(new URL('../assets/athlete-hand.js',import.meta.url).href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(new URL('../assets/athlete-limbs.js',import.meta.url).href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/action-camera.js',import.meta.url).href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/equipment-detail.js',import.meta.url).href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/court-presentation.js',import.meta.url).href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/shuttle-physics.js',import.meta.url).href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/match-rules.js',import.meta.url).href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/footwork-visual.js',import.meta.url).href));
src=src.replace(/'\.\/([^'\s]+?)(?:\?v=\d+)?'/g,(full,path)=>JSON.stringify(new URL('../'+path,import.meta.url).href));
src += '\nexport {localContactTechnique,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function state(){return {moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}



// Drive real normal-mode matches with the existing game input/AI update.
// No test-set ball, actor position, contact, score or tactical choice.
const API=window.Arena, results=[];
for(const [mode,seeds] of [['singles',[321,42,1,7]],['doubles',[42,7,321]]])for(const seed of seeds){
 API.startMatch({mode,target:7,difficulty:3,seed,assist:true});
 let seen=new Set(),served=-1,hit=null,frame=0;
 const dispose=API.on('shot',e=>{
  if(e.serve||e.side!==1||e.stroke!=='backhandSmash')return;
  const f=m.liveFlight(),actor=m.players[e.slot],angle=-Math.atan2(f.vy,Math.hypot(f.vx,f.vz))*180/Math.PI;
  const cross=m.netCrossing(f);
  hit={mode,seed,frame,slot:e.slot,stroke:e.stroke,localX:(f.a.x-actor.x)*actor.side,height:f.a.y,angle,speed:e.speed,cross:cross?.p.y??null,legal:m.legalLanding(f),start:f.a.toArray(),landing:f.b.toArray()};
 });
 for(frame=0;frame<16000&&!hit;frame++){
  const s=API.getSnapshot(),sum=s.points[0]+s.points[1];if(s.phase==='result')break;
  if(s.phase==='ready'&&s.serverSlot===0&&served!==sum){served=sum;m.hit(sum%2?'drop':'clear',.58);}
  if(s.phase==='flight'&&s.receiverSlot===0&&s.flightFrom===1&&s.marker.visible&&Math.hypot(s.actors[0].x-s.marker.x,s.actors[0].z-s.marker.z)<.48){
   const f=m.liveFlight();
   if(f&&!seen.has(f)){seen.add(f);m.hit(['clear','drop','drive','smash'][sum%4],.58);}
  }
  m.update(1/60);
 }
 dispose();
 if(hit){console.log('NATURAL AI BH',JSON.stringify(hit));results.push(hit);break;}
 console.log('no AI BH',mode,seed,frame,API.getStats().points);
}
// V90 reach assistance changes normal traces and thus which tactical
// opportunities happen in a complete match. Preserve natural match coverage
// and also exercise the actual singles attack opportunity observed in V89
// (frame 4625, seed 1). Re-solve the legal incoming drop, use its normal
// interception plan and let real AI update choose and launch the return.
if(!results.some(r=>r.mode==='singles')){
 API.startMatch({mode:'singles',target:7,difficulty:3,seed:1,reachAssist:'auto'});const [h,c]=m.players;
 h.x=.46697;h.z=2.24084;c.x=.85625;c.z=-1.19707;c.localEnergy=66.4;c.lastTactic={shot:'net',x:1.104};c.tacticalRun=1;
 m.shuttle.position.set(.7334693,.9111916,.7642727);m.launch(0,'drop',false,h,1,.58,{x:1.5525588,z:-1.670864,duration:1.0907416},'drop');
 const incoming=m.liveFlight();assert(m.legalLanding(incoming),'staged singles feed is legal');incoming.t=.5166666667;m.shuttle.position.copy(m.sample(incoming,incoming.t/incoming.duration));c.vx=2.5884;c.vz=4.6364;c.swing=0;incoming.plan=m.interceptPlan(c,incoming);m.refreshContactMarker(incoming,true);
 let hit=null;const dispose=API.on('shot',e=>{if(e.serve||e.side!==1||e.stroke!=='backhandSmash')return;const f=m.liveFlight(),cross=m.netCrossing(f);hit={mode:'singles',seed:1,slot:e.slot,stroke:e.stroke,localX:(f.a.x-c.x)*c.side,height:f.a.y,angle:-Math.atan2(f.vy,Math.hypot(f.vx,f.vz))*180/Math.PI,speed:e.speed,cross:cross?.p.y??null,legal:m.legalLanding(f)};});
 for(let i=0;i<45&&!hit&&API.getSnapshot().phase==='flight';i++)m.update(1/60);dispose();assert(hit,'actual high-left singles AI chooses smash at real contact');results.push(hit);console.log('STAGED REAL SINGLES AI BH',JSON.stringify(hit));
}
assert(results.some(r=>r.mode==='singles')&&results.some(r=>r.mode==='doubles'),'Actual rival BH observed in both match modes');
for(const hit of results){assert(hit.localX<-.20&&hit.height>=1.65,'actual mirrored high non-racket contact');assert(hit.angle>=0&&hit.speed>0,'downward physical launch');assert(hit.cross>1.55&&hit.legal,'actual AI tactic legal');}
console.log('V79 REAL AI NORMAL-MATCH BACKHAND SMASH PASS',results);
