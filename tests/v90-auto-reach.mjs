import {resolveGameStaticImports} from './game-imports.mjs';
import {localMovementCost,localActionCost,chooseAutomaticReach,incomingFlightRate} from '../server/match-rules.js';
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

import assert from 'node:assert/strict';

const A=window.Arena,dt=1/60,actor={x:0,z:3,side:1};
const plan=(x,y=.95,z=3)=>({zone:{x,z},c:{x,y,z:z-.13}});
const cfg={normalSpeed:5.6,acceleration:58,currentVX:5};
const choose=(x,t,settings={},y=.95,z=3)=>chooseAutomaticReach(actor,plan(x,y,z),{...cfg,remaining:t,...settings});
assert.equal(choose(.8,.20),null,'normal running wins');
assert.equal(choose(1.8,.15),'lunge');
assert.equal(choose(2.4,.20),'dive');
assert.equal(choose(2.4,.20,{diveAvailable:false}),null);
assert.equal(choose(1.8,.15,{lungeAvailable:false,diveAvailable:false}),null);
assert.equal(choose(2.4,.20,{},1.35),null,'no high dive');
assert.equal(choose(4.8,.12),null,'impossible reach cannot trigger');
assert.equal(choose(2.4,.5),null,'no premature dive');
assert.equal(choose(2.4,.025),null,'no last-frame desperation');
assert.equal(choose(2.4,.20,{},.95,4),null,'no backward dive');
for(const d of [0,1,2,3]){assert.equal(incomingFlightRate({difficulty:d,from:1}),[.87,.89,1,1][d]);assert.equal(incomingFlightRate({difficulty:d,from:0}),1);assert.equal(incomingFlightRate({difficulty:d,from:1,online:true}),1);assert.equal(incomingFlightRate({difficulty:d,from:1,mode:'practice'}),1);}
let reaches=[],shotEvents=[];A.on('automaticReach',e=>reaches.push(e));A.on('shot',e=>shotEvents.push(e));
function incoming({kind='lunge',pref='auto',footwork='assist',difficulty=2,network=false}={}){
 if(network)A.connectNetwork({role:'host',localSlot:0,remoteSlots:[1]});else A.disconnectNetwork();
 A.startMatch({mode:'singles',target:7,difficulty,footwork,reachAssist:pref,seed:42});
 A.setAutoReach(pref==='auto');let p=m.players[0];p.x=-2.7;p.z=5.9;m.players[1].x=-1.2;m.players[1].z=-1.3;m.shuttle.position.set(-1.2,1.7,-1.3);
 m.launch(1,'drop',false,m.players[1],1,.58,{x:2.2,z:1.7,duration:1.3});
 const f=m.liveFlight();assert.ok(m.legalLanding(f));if(difficulty>=2)assert.ok(f.plan.c.y<1.48);
 // Fixture: stage a late, legal incoming contact from the actual solver.
 // No simulated input is queued, and the real update must select the action.
 const remaining=kind==='dive'?.20:.15,d=kind==='dive'?2.4:1.8;
 f.t=f.plan.t*f.duration-(remaining+dt)*(f.rate||1);
 p.x=f.plan.zone.x-d;p.z=f.plan.zone.z;p.vx=5;p.vz=0;p.previousVX=5;p.previousVZ=0;p.swing=p.swingAge=0;p.autoSplitUntil=0;
 m.shuttle.position.copy(m.sample(f,f.t/f.duration));m.refreshContactMarker(f,true);
 reaches=[];shotEvents=[];
 return {f,p};
}
for(const kind of ['lunge','dive']){
 incoming({kind});const before=A.getSnapshot();m.update(dt);const s=A.getSnapshot();assert.equal(reaches.length,1,JSON.stringify({kind,reach:reaches,s,plan:m.liveFlight()?.plan}));assert.equal(reaches[0].kind,kind);assert.equal(s.actors[0].motion.autoReach,kind);assert.ok(s.stamina<before.stamina);
 assert.equal(m.state().queued,null);assert.equal(s.actors[0].hits,0);assert.equal(shotEvents.length,0,'no automatic hit');
 for(let i=0;i<15&&A.getSnapshot().phase==='flight';i++)m.update(dt);assert.equal(reaches.length,1,'at most one action per flight');assert.equal(shotEvents.length,0,'unplayed shuttle never auto-returned');
}
for(const kind of ['lunge','dive'])for(const config of [{pref:'manual'},{footwork:'manual'}]){
 incoming({kind,...config});m.update(dt);assert.equal(reaches.length,0);assert.equal(A.getSnapshot().actors[0].motion.autoReach,null);assert.equal(m.state().queued,null);
}
incoming({kind:'lunge',pref:'manual'});m.lunge();assert.equal(m.state().lungeLeft,.52);assert.equal(reaches.length,0,'manual button preserved, not autonomous');
for(const d of [0,1,2,3]){const {f}=incoming({difficulty:d});const t=f.t;m.update(dt);assert.ok(Math.abs(f.t-t-dt*[.87,.89,1,1][d])<1e-9,'exact AI flight rate');}
// Host authoritative remote target: mirror a legal drop, then stage a late
// receiver fixture. The guest's heartbeat intentionally elects its preference.
for(const autoReach of [true,false]){
 A.disconnectNetwork();A.connectNetwork({role:'host',localSlot:0,remoteSlots:[1],members:[{slot:0,name:'Host Adult'},{slot:1,name:'Guest Player'}]});A.startMatch({mode:'singles',difficulty:2,target:7,seed:42,multiplayer:true});
 const [h,r]=m.players;r.x=2.7;r.z=-5.9;h.x=1.2;h.z=1.3;m.shuttle.position.set(1.2,1.7,1.3);
 m.launch(0,'drop',false,h,1,.58,{x:-2.2,z:-1.7,duration:1.3});
 const f=m.liveFlight();assert.ok(m.legalLanding(f));assert.ok(f.plan.c.y<1.48,JSON.stringify(f.plan));assert.equal(f.receiver,r);
 f.t=f.plan.t*f.duration-(.15+dt);r.x=f.plan.zone.x+1.8;r.z=f.plan.zone.z;r.vx=-5;r.vz=0;r.swing=r.swingAge=0;m.shuttle.position.copy(m.sample(f,f.t/f.duration));
 reaches=[];shotEvents=[];A.receiveInput(1,{seq:1,moveX:0,moveZ:0,assist:true,autoReach});m.update(dt);const snap=A.getSnapshot();
 assert.equal(reaches.length,autoReach?1:0,JSON.stringify({autoReach,reaches,plan:f.plan,p:r.x}));if(autoReach)assert.equal(reaches[0].slot,1);
 assert.equal(snap.actors[0].displayName,'YOU');assert.equal(snap.actors[1].displayName,'Guest');assert.equal(snap.actors[1].hits,0);assert.equal(shotEvents.length,0,'remote auto reach does not queue a shot');
 if(autoReach){A.receiveInput(1,{seq:2,moveX:0,moveZ:0,assist:true,autoReach:false});m.update(dt);assert.equal(A.getSnapshot().actors[1].motion.autoReach,null);}
}
A.disconnectNetwork();
A.connectNetwork({role:'guest',localSlot:1,members:[{slot:0,name:'Host Smith'},{slot:1,name:'Guest Player'}]});A.startMatch({mode:'singles',target:7,multiplayer:true});assert.equal(A.getSnapshot().actors[0].displayName,'YOU');assert.equal(A.getSnapshot().actors[1].displayName,'Host');A.disconnectNetwork();
console.log('V90 AUTO REACH PASS: ordinary/lunge/dive, manual preference, no auto hit, pacing');
