import {resolveGameStaticImports} from './game-imports.mjs';
import fs from 'node:fs';
import assertStrict from 'node:assert/strict';
import {AuthoritativeMatch} from '../server/authoritative-match.mjs';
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
src += '\nexport {begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function serveFixture(from,score){server=from;points=[0,0];points[from]=score;ready();}export function state(){return {moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}


const A=window.Arena,observe=process.argv.includes('--observe-baseline'),dt=1/60;
const serviceReceiver=(from,score)=>score%2===0?1-from:3-from;
const otherSlot=i=>i<2?i+2:i-2;
function fixtureBrowser(from,score){
 A.connectNetwork({role:'host',localSlot:0,remoteSlots:[1,2,3]});
 A.startMatch({mode:'doubles',target:21,difficulty:1,footwork:'manual',seed:442});
 m.serveFixture(from,score);
 const server=m.serverActor(),designated=serviceReceiver(from,score),wrong=otherSlot(designated),correct=m.players[designated],other=m.players[wrong];
 // Wrong partner is in the receiving lane, designated player deliberately far.
 // This is a synthetic position fixture, not a real match/setup.
 const receiveX=-Math.sign(server.x)*1.05;
 correct.x=-receiveX*2.6;correct.z=correct.side*6.35;
 other.x=receiveX;other.z=other.side*2.65;
 m.launch(from,'drop',true,server,1,.58);
 const f=m.liveFlight();
 assert(m.legalLanding(f),'fixture service landing legal');
 return {designated,wrong,assigned:m.players.indexOf(f.receiver),f};
}
function browserContact(fixture,slot){
 // Keep intended player at the actual planned contact zone; other player
 // far away. Submit real host/local shot action only inside physical window.
 const {f,designated,wrong}=fixture,p=m.players[slot],far=m.players[slot===designated?wrong:designated];
 p.x=f.plan.zone.x;p.z=f.plan.zone.z;far.x=-p.x;far.z=far.side*6.35;
 let actual=false,ticks=0;
 while(m.liveFlight()===f&&ticks++<180){m.update(dt);if(m.liveFlight()!==f)break;
  if(m.inContactWindow(p,f,m.shuttle.position,f.t/f.duration)){actual=true;if(slot===0)m.hit('clear',.58);else{A.receiveInput(slot,{seq:1,action:'shot',shot:'clear',power:.58});m.update(dt);}break;}
 }
 assert(actual,'fixture actor reached actual contact window');
 return {phase:m.state().phase,points:m.state().points,flightFrom:m.state().flightFrom,contact:actual,message:get('callout').textContent};
}
for(const from of [0,1])for(const score of [0,1]){
 const bad=fixtureBrowser(from,score),result=browserContact(bad,bad.wrong);
 console.log('BROWSER WRONG SERVICE RECEIVER',JSON.stringify({from,score,designated:bad.designated,assigned:bad.assigned,wrong:bad.wrong,...result}));
 if(!observe){assert(bad.assigned===bad.designated,'designated receiver locked despite closer partner');assert(result.phase==='point'&&result.points[from]===score+1&&result.points[1-from]===0&&result.message.includes('WRONG SERVICE RECEIVER'),'wrong actual contact awards serving side');}
 A.disconnectNetwork();
}

// Designated players still return the first shot on either parity and side;
// first-return identity disappears as soon as a true return is launched.
for(const from of [0,1])for(const score of [0,1]){
 const good=fixtureBrowser(from,score),result=browserContact(good,good.designated);
 console.log('BROWSER DESIGNATED SERVICE RETURN',JSON.stringify({from,score,designated:good.designated,...result}));
 if(!observe){assert(result.phase==='flight'&&result.flightFrom===1-from&&result.points[from]===score&&result.points[1-from]===0,'correct first receiver returns without fault');assert(m.liveFlight().serviceReceiverSlot===null&&A.getSnapshot().serviceReceiverSlot===null,'normal rally releases first receiver lock');}
 A.disconnectNetwork();
}
// Wrong first recipient dry swing must NOT award a point, including if actor
// is far away or before timing. The service's original designated slot stays.
{
 const bad=fixtureBrowser(1,1),before=m.state().points;
 const wrong=m.players[bad.wrong];wrong.x=-2.7;wrong.z=6.4;
 m.hit('clear',.58);
 if(!observe){assert(m.state().phase==='flight'&&JSON.stringify(m.state().points)===JSON.stringify(before),'wrong dry swing not a fault');assert(m.liveFlight().serviceReceiverSlot===bad.designated&&A.getSnapshot().receiverSlot===bad.designated,'wrong dry swing cannot reassign receiver');}
 A.disconnectNetwork();
}
// On a normal rally flight either partner can take the shot irrespective of
// the initial diagonal service court.
for(const from of [0,1])for(const slot of [1-from,3-from]){
 A.connectNetwork({role:'host',localSlot:0,remoteSlots:[1,2,3]});
 A.startMatch({mode:'doubles',target:21,difficulty:1,footwork:'manual',seed:442});
 const p=m.players[slot],other=m.players[otherSlot(slot)],sender=m.players[from],sign=sender.side;
 p.x=.4;p.z=p.side*3.3;other.x=-2.7;other.z=other.side*6.4;
 m.shuttle.position.set(0,2.6,sign*3.8);
 m.launch(from,'clear',false,sender,1,.58,{x:.35,z:-sign*3.9,duration:1.84});
 const f=m.liveFlight(),result=browserContact({f,designated:slot,wrong:otherSlot(slot)},slot);
 assert(result.phase==='flight'&&result.flightFrom===1-from&&result.points.every(n=>n===0),'either partner returns ordinary rally '+slot);
 A.disconnectNetwork();
}

for(const from of [0,1])for(const slot of [from,from+2]){
 const first=fixtureBrowser(from,0),firstResult=browserContact(first,first.designated);
 assert(firstResult.phase==='flight'&&firstResult.flightFrom===1-from,'legal first return prepares ordinary rally');
 const f=m.liveFlight();assert(m.legalLanding(f),'legal first return lands on receiving side');
 const second=browserContact({f,designated:slot,wrong:otherSlot(slot)},slot);
 assert(second.phase==='flight'&&second.flightFrom===from&&second.points.every(n=>n===0),'either original serving partner may take next rally contact');
 A.disconnectNetwork();
}
console.log('BROWSER DOUBLES FIRST-RETURN ONLY GATE PASS');

function refereeFixture(from,score){
 const match=new AuthoritativeMatch({seed:442,mode:'doubles',target:21,games:1});
 match.server=from;match.points=[0,0];match.points[from]=score;match.ready();
 const server=match.actors[match.serverSlot()],designated=serviceReceiver(from,score),wrong=otherSlot(designated),correct=match.actors[designated],other=match.actors[wrong],receiveX=-Math.sign(server.x)*1.05;
 correct.x=-receiveX*2.6;correct.z=correct.side*6.35;other.x=receiveX;other.z=other.side*2.65;
 match.launch(server,'drop',true,1,.58);
 return {match,designated,wrong,assigned:match.flight.receiver};
}
function refereeContact(fixture,slot){
 const {match,designated,wrong}=fixture,f=match.flight,p=match.actors[slot],other=match.actors[slot===designated?wrong:designated];
 p.x=f.plan.zone.x;p.z=f.plan.zone.z;other.x=-p.x;other.z=other.side*6.35;
 // Canonical input queued while still in flight; actual contact eligibility
 // and score are handled by the independent referee step, not by fixture.
 match.accept(slot,{seq:1,action:'shot',shot:'clear',power:.58});
 let ticks=0;while(match.flight===f&&ticks++<180)match.step();
 const result={phase:match.phase,points:[...match.points],flightFrom:match.flight?.from??null,message:match.message,hits:p.hits,ticks};
 return result;
}
for(const from of [0,1])for(const score of [0,1]){
 const bad=refereeFixture(from,score),result=refereeContact(bad,bad.wrong);
 console.log('REFEREE WRONG SERVICE RECEIVER',JSON.stringify({from,score,assigned:bad.assigned,designated:bad.designated,wrong:bad.wrong,...result}));
 if(!observe){assert(bad.assigned===bad.designated,'referee designated receiver locked');assert(result.phase==='point'&&result.points[from]===score+1&&result.points[1-from]===0&&result.message.includes('WRONG SERVICE RECEIVER'),'referee wrong contact faults serving side');}
 const good=refereeFixture(from,score),valid=refereeContact(good,good.designated);
 console.log('REFEREE DESIGNATED SERVICE RETURN',JSON.stringify({from,score,designated:good.designated,...valid}));
 if(!observe){assert(valid.phase==='flight'&&valid.flightFrom===1-from&&valid.hits===1,'referee correct return');assert(good.match.flight.serviceReceiverSlot===null,'referee unlock after legal first return');}
}
// No contact from an attempted wrong partner, and checkpoint keeps designation.
{
 const fixture=refereeFixture(1,1),{match,wrong,designated}=fixture;const p=match.actors[wrong];p.x=-2.7;p.z=p.side*6.4;
 match.accept(wrong,{seq:1,action:'shot',shot:'clear',power:.58});match.step();
 if(!observe){assert(match.phase==='flight'&&match.points[0]===0&&match.points[1]===1,'wrong non-contact input not a point');assert(match.snapshot().serviceReceiverSlot===designated&&AuthoritativeMatch.restore(match.checkpoint()).flight.serviceReceiverSlot===designated,'designation persists in snapshot and checkpoint');}
}

for(const from of [0,1])for(const slot of [from,from+2]){
 const first=refereeFixture(from,0),firstResult=refereeContact(first,first.designated);
 assert(firstResult.phase==='flight'&&firstResult.flightFrom===1-from,'referee legal first return prepares normal rally');
 const second=refereeContact({match:first.match,designated:slot,wrong:otherSlot(slot)},slot);
 assert(second.phase==='flight'&&second.flightFrom===from&&second.points.every(n=>n===0),'referee either partner after first return');
}
console.log('REFEREE DOUBLES FIRST-RETURN GATE PASS');
