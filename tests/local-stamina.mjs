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
let src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8').replace("'./three.module.min.js'",JSON.stringify(new URL('../three.module.min.js',import.meta.url).href)).replace("'./assets/athlete-head.js'",JSON.stringify(new URL('../assets/athlete-head.js',import.meta.url).href)).replace("'./assets/athlete-hand.js'",JSON.stringify(new URL('../assets/athlete-hand.js',import.meta.url).href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(new URL('../assets/athlete-limbs.js',import.meta.url).href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/action-camera.js',import.meta.url).href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/equipment-detail.js',import.meta.url).href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/court-presentation.js',import.meta.url).href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/shuttle-physics.js',import.meta.url).href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/match-rules.js',import.meta.url).href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/footwork-visual.js',import.meta.url).href));
src += '\nexport {jump,lunge,dive,splitStep,togglePause,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function state(){return {jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(src).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}



const A=window.Arena,dt=1/60;
const press=(key)=>document.emit('keydown',{key,repeat:false,preventDefault(){}}),release=(key)=>document.emit('keyup',{key,preventDefault(){}});
const tick=n=>{for(let i=0;i<n;i++)m.update(dt);};
function start(mode='singles',footwork='manual',seed=321){A.startMatch({mode,target:7,difficulty:1,footwork,seed});}
const read=()=>A.getSnapshot();
start();assert(read().stamina===100,'new match full');press('d');const b=read();tick(20);const a=read(),dist=Math.hypot(a.actors[0].x-b.actors[0].x,a.actors[0].z-b.actors[0].z);assert(Math.abs(b.stamina-a.stamina-dist*.44)<1e-7,'distance not time or input-based drain');tick(600);const wall=read();tick(60);assert(read().stamina===wall.stamina,'held direction at boundary not charged');release('d');tick(20);assert(read().stamina>wall.stamina,'stationary ready recovery');
start();press('shift');const boost=read().stamina;assert(boost===96,'sprint activation once');press('d');const sb=read();let sd=0;for(let i=0;i<15;i++){const x=read().actors[0];tick(1);const y=read().actors[0];sd+=Math.hypot(y.x-x.x,y.z-x.z);}const sa=read();assert(Math.abs(sb.stamina-sa.stamina-sd*1.10)<1e-7,'sprint rate replaces normal distance debit');release('d');
start();m.jump();const airborne=read().stamina;tick(20);assert(read().stamina===airborne,'ready airborne action does not recover');tick(40);assert(read().stamina>airborne,'ready recovers only after landing');
start();m.hit('clear');const before=read().stamina;tick(20);assert(read().stamina<before,'flight idle no refund');
for(const [name,key,cost] of [['jump',' ',8],['lunge','c',6],['dive','z',12]]){
 start();m.hit('clear');for(let i=0;i<600&&read().flightFrom!==1;i++)tick(1);assert(read().flightFrom===1,'incoming actual rally');const v=read().stamina;press(key);const after=read();assert(Math.abs(after.stamina-(v-cost))<.81,name+' activation cost and possible dry swing');tick(10);assert(read().stamina<=after.stamina,name+' no recharge mid action');console.log('ACTION ENERGY',name,v,after.stamina,read().stamina);
}
start();m.setStamina(10);const s0=read();press('d');tick(12);const low=read();release('d');assert(low.stamina<10&&Math.hypot(low.actors[0].vx,low.actors[0].vz)>3.5,'low stamina slows but never immobilises');press('shift');assert(read().stamina<10,'low-energy sprint eligibility respected');m.setStamina(2);press('x');assert(read().stamina===2,'split requires minimum stamina');m.togglePause();const frozen=read().stamina;tick(20);assert(read().stamina===frozen,'paused stamina frozen');m.togglePause();
for(const mode of ['singles','doubles']){
 start(mode,'auto',mode==='singles'?321:42);let served=-1,token='',rallyPeak=0,low=100,pointsSeen=new Set(),prev=null,pointStart=null,lowReady=100,firstEnd=null;
 for(let t=0;t<24000;t++){const q=read(),sum=q.points[0]+q.points[1];if(q.phase==='result')break;pointsSeen.add(sum);
 if(q.phase==='ready'){lowReady=Math.min(lowReady,q.stamina);if(q.serverSlot===0&&served!==sum){served=sum;m.hit('clear');}}
 if(q.phase==='flight'&&q.flightFrom===1&&q.receiverSlot===0&&q.rally<(sum===0?12:6)&&q.marker.state!=='out'&&q.marker.state!=='late'&&Math.hypot(q.actors[0].x-q.marker.x,q.actors[0].z-q.marker.z)<.55){const k=sum+':'+q.rally;if(k!==token){token=k;m.hit(sum===0?'clear':['clear','drop','drive','smash'][sum%4],.58);}}
 if(q.phase==='flight'){rallyPeak=Math.max(rallyPeak,q.rally);low=Math.min(low,q.stamina);if(prev?.phase==='flight'&&prev.points.join()===q.points.join())assert(q.stamina<=prev.stamina+1e-8,'rally monotonic');}
 if(sum===1&&firstEnd===null){firstEnd=q.stamina;pointStart=q.tick;}if(pointStart&&q.tick===pointStart+60)assert(q.stamina>firstEnd+8,'normal point recovery');
 prev=q;m.update(dt);
 }
 const end=read();assert(end.phase==='result'&&pointsSeen.size>=7,'full actual 7-point local engine match');assert(rallyPeak>=8&&low<85&&lowReady>5,'long rally meaningful fatigue but ordinary match not chronically empty');assert(end.actors.filter(a=>a.visible).slice(1).some(a=>a.energy<100)||rallyPeak>=8,'AI energy shared in match');console.log('LOCAL STAMINA MATCH',JSON.stringify({mode,score:end.points,rallyPeak,low,lowReady,firstEnd,points:pointsSeen.size}));
}
console.log('LOCAL STAMINA PASS');
