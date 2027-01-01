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
src += '\nexport {isSprinting,changeLocalEnergy,moveManual,updateJoystick,clearJoystick,sprint,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function state(){return {moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}


const API=window.Arena;
API.startMatch({mode:'singles',target:21,games:1,difficulty:0});
const joy=get('joystick');joy.dataset.sprintRadius='140';joy.dataset.sprintDirection='up';
const move=(x,y)=>m.updateJoystick({clientX:x,clientY:y});
const initial=m.state().stamina;
move(58,150);assert(!m.isSprinting(),'opposite direction rejected');
move(58,-10);assert(!m.isSprinting(),'under-radius drag rejected');
move(58,-28);assert(m.isSprinting(),'above-radius intended direction activates');
const after=m.state().stamina;assert(Math.abs(initial-after-.756)<.001,'normal one activation cost');
for(let i=0;i<12;i++)move(58,-28);
assert(m.state().stamina===after,'touch repeat does not debit');
for(let i=0;i<28;i++)m.update(.03);
assert(m.isSprinting(),'held longer than original 0.78s timer');
assert(m.state().stamina<after,'real movement consumes stamina');
move(58,-22);assert(m.isSprinting(),'hysteresis retained');
move(58,-9);assert(!m.isSprinting(),'inward release');
move(58,-28);assert(!m.isSprinting(),'cooldown crossing blocked');
m.clearJoystick();assert(!m.isSprinting()&&m.state().joyZ===0,'cancel reset');
for(let i=0;i<30;i++)m.update(.03);
move(58,-28);assert(m.isSprinting(),'fresh gesture after cooldown activates');
m.changeLocalEnergy(m.players[0],-100);
assert(!m.isSprinting(),'exhaustion stops held sprint');
m.clearJoystick();console.log('V77 RECOVERED SPRINT PASS',{activationCost:initial-after,stamina:m.state().stamina});
// V89 physical radius is identical after changing MOVE size and aspect.
// The old percent fallback above remains valid for pre-V89 clients.
joy.dataset.sprintRadiusPx='90';joy.dataset.sprintDirection='up';
for(const [w,h] of [[100,100],[160,132]]){
 API.startMatch({mode:'singles',target:21,games:1,difficulty:0});
 joy.getBoundingClientRect=()=>({left:0,top:0,width:w,height:h});
 const cx=w/2,cy=h/2,initial=m.state().stamina;
 m.updateJoystick({clientX:cx,clientY:cy-89});assert(!m.isSprinting(),'89px below independent radius at '+w);
 m.updateJoystick({clientX:cx,clientY:cy-91});assert(m.isSprinting(),'91px crosses same radius at '+w);
 const after=m.state().stamina;assert(Math.abs(initial-after-.756)<.001,'one activation debit at '+w);
 m.updateJoystick({clientX:cx,clientY:cy-82});assert(m.isSprinting(),'screen-space hysteresis retained at '+w);
 m.updateJoystick({clientX:cx,clientY:cy-75});assert(!m.isSprinting(),'inward hysteresis exit at '+w);
 m.clearJoystick();
}
console.log('V89 physical sprint radius PASS at 100×100 and 160×132 Move sizes');
// V97 fresh fallback without the layout module: radial distance is 160%
// of base radius, i.e. 60% beyond MOVE's outer edge.
delete joy.dataset.sprintRadiusPx;delete joy.dataset.sprintRadius;delete joy.dataset.sprintDirection;
API.startMatch({mode:'singles',target:21,games:1,difficulty:0});
joy.getBoundingClientRect=()=>({left:0,top:100,width:100,height:100});
m.updateJoystick({clientX:50,clientY:71});assert(!m.isSprinting(),'79px remains below V97 default');
m.updateJoystick({clientX:50,clientY:69});assert(m.isSprinting(),'81px crosses V97 default');
m.clearJoystick();console.log('V97 160% radius fallback PASS');
