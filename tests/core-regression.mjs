import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
class E {
 constructor(id=''){this.listeners={};this.id=id;this.style={};this.textContent='';this.value=id==='target'?'7':id==='difficulty'?'0':id==='games'?'1':id==='cameraMode'?'behind':'';this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.dataset={};this.clientWidth=390;this.clientHeight=450;this.width=390;this.height=450;}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)} emit(n,e){for(const fn of this.listeners[n]||[])fn(e)} setAttribute(){} querySelector(){return new E()} cloneNode(){return new E(this.id)} replaceWith(){} getContext(){return {fillRect(){},fillText(){}}} getBoundingClientRect(){return {left:0,top:0,width:116,height:116}}
}
const ids={};const get=id=>ids[id]??=new E(id);
const modes=['singles','doubles','practice'].map(x=>{let b=new E();b.dataset.mode=x;return b});
const shots=['backhand','forehand','drop','smash'].map(x=>{let b=new E();b.dataset.mobileShot=x;return b});
globalThis.document={...new E(),body:new E(),getElementById:get,createElement:()=>new E(),querySelector:()=>new E(),querySelectorAll:s=>s==='[data-mode]'?modes:s.includes('mobile')?shots:[],addEventListener:E.prototype.addEventListener,emit:E.prototype.emit};
globalThis.window={addEventListener(){},devicePixelRatio:1};globalThis.location={search:'?lite=1'};globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>1;globalThis.setInterval=()=>1;
let src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8').replace("'./three.module.min.js'",JSON.stringify(new URL('../three.module.min.js',import.meta.url).href));
src += '\nexport {begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke};export function state(){return {joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}

modes[0].onclick();m.begin();
const touch=(identifier,clientX,clientY)=>({identifier,clientX,clientY});
const ev=(changed,touches)=>({changedTouches:changed,touches,cancelable:true,preventDefault(){}});
const joy=get('joystick'),shot=shots.find(x=>x.dataset.mobileShot==='forehand');
let a=touch(11,100,58);joy.emit('touchstart',ev([a],[a]));assert(m.state().joyX>.5,'joystick touch moves');
let b=touch(12,300,600);shot.emit('touchstart',ev([b],[a,b]));document.emit('touchend',ev([b],[a]));assert(m.state().phase==='flight','second thumb serves immediately while joystick held');assert(m.state().joyX>.5,'shot release does not reset held joystick');
document.emit('touchend',ev([a],[]));assert(m.state().joyX===0&&m.state().joystickTouch===null,'release anywhere resets joystick');
joy.emit('touchstart',ev([a],[a]));document.emit('touchcancel',ev([a],[]));assert(m.state().joyX===0,'cancel resets joystick');
m.begin();m.shuttle.position.set(0,2.1,-3.8);m.launch(1,'clear',false,m.players[1],1,.58);let f=m.state().flight;
shot.emit('touchstart',ev([b],[b]));document.emit('touchend',ev([b],[]));assert(m.state().queued==='clear','early touch queues valid shot');
let n=0;for(;n<150&&m.state().flightFrom===1;n++)m.update(.02);
assert(m.state().flightFrom===0,'queued return executes after reaching ring');console.log('TOUCH REGRESSION PASS', {joystick:m.state().joyX,queued:m.state().queued,returnFrames:n,totalHits:m.state().totalHits});

const API=window.Arena;
assert(API&&API.version===1,'public integration API');
let updates=0;
const unsubscribe=API.on('drillUpdate',()=>updates++);
for(const kind of ['smash','net','defense','tutorial']){
 API.startMatch({mode:'practice',drill:kind,difficulty:0});
 m.launchDrillFeed();
 const f=m.state().flight;
 assert(f&&f.from===1,'drill feed starts');
 assert(API.getStats().drill===kind,'drill settings preserved');
 console.log('DRILL',kind,f.shot,f.duration.toFixed(2),API.getStats().practiceFeeds);
}
assert(updates>=4,'drill update from each feed');unsubscribe();

API.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});
API.startMatch({mode:'singles',target:7,difficulty:0});
m.hit('clear');m.finishPoint(1,'test point');
for(let i=0;i<100;i++)m.update(.03);
assert(m.state().phase==='ready'&&m.state().server===1,'remote opponent is not AI auto-served');
assert(API.receiveInput(1,{seq:1,action:'shot',shot:'clear',power:.58}),'remote serving input accepted');m.update(.03);
assert(m.state().flightFrom===1,'remote serve is authoritative');
const snap=API.getSnapshot();assert(snap.actors.length===4&&snap.shuttle.position.length===3,'serializable host snapshot');
assert(API.receiveInput(3,{action:'shot',shot:'smash'})===false,'unassigned slot cannot act');
API.connectNetwork({role:'guest',localSlot:1,sendInput:()=>{}});
API.startMatch({mode:'singles',target:7});
assert(API.applySnapshot(snap),'guest receives host snapshot');
assert(m.players[0].x===-snap.actors[1].x&&m.players[0].z===-snap.actors[1].z,'guest viewpoint mirrors correct local player');
assert(API.applySnapshot(snap)===false,'stale snapshots ignored');
API.disconnectNetwork();
console.log('NETWORK CORE PASS: remote serve, slot restriction, snapshot, guest mapping');

// Regression for user-reported doubles issue: the AI partner must not steal a
// reachable incoming shot, and the human must be able to return at the ring.
API.startMatch({mode:'doubles',target:7,difficulty:0});
m.players[0].x=.30;m.players[0].z=3.3;m.players[2].x=-2.3;m.players[2].z=4.8;
m.shuttle.position.set(0,2.6,-3.8);
m.launch(1,'clear',false,m.players[1],1,.58,{x:.35,z:3.9,duration:1.84});
assert(m.state().receiver==='YOU','reachable doubles shuttle belongs to human');
m.hit('clear',.58);
let frame=0;for(;frame<150&&m.state().flightFrom===1;frame++)m.update(.02);
assert(m.state().flightFrom===0&&m.state().totalHits===1&&m.state().partnerHits===0,'human returns reachable doubles shuttle without partner stealing it');
console.log('DOUBLES REACH PASS',{frame,human:m.state().totalHits,partner:m.state().partnerHits});

// Sprint consumes stamina; split-step is a short bounded movement action.
API.startMatch({mode:'singles',target:7,difficulty:0});
const beforeSprint=m.state().stamina;
get('sprint').emit('pointerdown',{pointerType:'mouse',cancelable:true,preventDefault(){}});
assert(m.state().stamina<beforeSprint,'sprint has stamina cost');
const afterSprint=m.state().stamina;
get('sprint').emit('pointerdown',{pointerType:'mouse',cancelable:true,preventDefault(){}});
assert(m.state().stamina===afterSprint,'sprint cooldown prevents repeated drain');
get('split').emit('pointerdown',{pointerType:'mouse',cancelable:true,preventDefault(){}});
assert(m.state().stamina<afterSprint,'split-step uses stamina');
API.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});
API.startMatch({mode:'singles',target:7,difficulty:0});
m.hit('clear');API.setNetworkConnected(false);
let stopped=API.getSnapshot();m.update(.10);let still=API.getSnapshot();
assert(JSON.stringify(stopped.shuttle.position)===JSON.stringify(still.shuttle.position),'local transport failure pauses host flight');
API.setNetworkConnected(true);m.update(.10);let continued=API.getSnapshot();
assert(JSON.stringify(still.shuttle.position)!==JSON.stringify(continued.shuttle.position),'reconnection resumes host flight');
API.disconnectNetwork();
console.log('FOOTWORK AND NETWORK PAUSE PASS');
