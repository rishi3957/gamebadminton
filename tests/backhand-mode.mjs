import {resolveGameStaticImports} from './game-imports.mjs';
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
src += '\nexport {setBackhandMode,backhandPreference,mobileShot,autoShot,strokePreview,chargePower,jump,lunge,dive,splitStep,togglePause,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function state(){return {bhMode,jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}



const A=window.Arena,dt=1/60;
const key=(k,type='keydown')=>document.emit(type,{key:k,repeat:false,preventDefault(){}});
function incoming(seed=42,difficulty=0,on=false,mode='practice'){
 A.startMatch({mode,drill:'smash',target:21,difficulty,footwork:'auto',seed});
 if(on)key('b');assert(m.state().bhMode===on,'real desktop B key changes BH preference');
 assert(get('desktopBhToggle').attrs['aria-pressed']===String(on)||!on,'desktop mode state');
 if(mode==='singles')m.hit('clear');let f;
 for(let i=0;i<400;i++){m.update(dt);f=m.liveFlight();if(f?.from===1&&m.legalLanding(f))return f;}
 throw Error('sourced incoming unavailable');
}
function run(button,on,seed=42,difficulty=0,nearOnly=false,mode='practice'){
 const f=incoming(seed,difficulty,on,mode);let issued=false,preview=null,positions=null,contactBefore=null;for(let i=0;i<300;i++){
 const s=A.getSnapshot(),p=m.players[0],delta=f.t-f.plan.t*f.duration;
 if(f!==m.liveFlight())break;
 if(!issued&&delta>=-.12&&(!nearOnly||m.inContactWindow(p,f,m.shuttle.position,f.t/f.duration))){
  const before={point:s.points,root:[p.x,p.z],ball:m.shuttle.position.toArray(),delta};contactBefore=before;
  // Same public keyboard input on both mode states. The keyboard charge
  // captures and releases through the real game event listeners.
  key(button);preview=m.strokePreview(p);key(button,'keyup');issued=true;
  if(!on)assert(!m.state().bhMode,'OFF never toggles as side effect');
 }
 m.update(dt);
 }
 const out=m.liveFlight(),p=m.players[0];assert(issued&&out&&out!==f&&out.from===0&&m.legalLanding(out),'genuine legal outgoing return '+button+' '+on);
 const r={button,on,stroke:p.stroke,preview,contact:p.contactPos.toArray(),root:[p.x,p.z],duration:out.duration,landing:out.b.toArray(),energy:A.getSnapshot().stamina,persist:m.state().bhMode,release:contactBefore};
 assert(r.persist===on,'preference persists after shot');console.log('BH MODE ACTUAL',JSON.stringify(r));return r;
}
for(const [button,off,on] of [['4','forehand','backhand'],['1','drop','backhandDrop'],['5','smash','backhandSmash'],['6','backhand','backhand'],['2','net','net'],['3','drive','drive']]){
 const a=run(button,false),b=run(button,true);assert(a.stroke===off&&b.stroke===on,'same actual input uses intended technique: '+JSON.stringify({button,a:a.stroke,b:b.stroke}));
 assert(a.preview===off&&b.preview===on,'preview agrees with release technique');
 assert(Math.hypot(...a.contact.map((x,i)=>x-b.contact[i]))<1e-9,'toggle does not move physical contact');
}
for(const seed of [3,4]){const a=run('4',false,seed,3,false,'singles'),b=run('4',true,seed,3,false,'singles');assert(a.stroke===(a.contact[0]-a.root[0]<-.45?'backhand':'forehand')&&b.stroke==='backhand'&&Math.hypot(...a.contact.map((x,i)=>x-b.contact[i]))<1e-9,'Natural side selects actual backhand without moving physical contact; explicit BH remains');}
let natural=null;
// Legal starting courts alter the AI's first return. Use a small actual
// sidestep to deliberately expose the backhand while staying in reach.
for(const seed of [3,1,5,7,9,12,14,19,21,42,321]){
 const f=incoming(seed,3,false,'singles');
 let nudged=false;
 for(let i=0;i<300&&m.liveFlight()===f;i++){
  const p=m.players[0],ball=m.shuttle.position,t=f.t/f.duration,delta=f.t-f.plan.t*f.duration;
  if(!nudged&&delta>-.22&&delta<-.12&&f.plan.zone.x<-.3){key('d');for(let k=0;k<5;k++)m.update(dt);key('d','keyup');nudged=true;}
  if(m.inContactWindow(p,f,ball,t)&&(ball.x-p.x)*p.side<-.30){key('j');key('j','keyup');natural=p.stroke;break;}
  m.update(dt);
 }if(natural)break;
}
assert(natural&&natural.startsWith('backhand'),'OFF auto J uses genuine natural backhand on far left');
const point=incoming(4,0,true,'singles');for(let i=0;i<500&&A.getSnapshot().phase!=='point';i++)m.update(dt);
for(let i=0;i<100;i++)m.update(dt);assert(m.state().bhMode,'mode persists through natural point break');key('b');assert(!m.state().bhMode,'explicit OFF after point');
A.startMatch({mode:'singles',target:21,difficulty:0,footwork:'auto',seed:4});key('b');assert(m.state().bhMode);m.hit('clear');assert(m.players[0].stroke==='flickServe','ON never changes serve');A.startMatch({mode:'singles',target:21,difficulty:0,footwork:'auto',seed:4});assert(!m.state().bhMode,'new match reset');
// Existing online input protocol supports these same technique names.
incoming(4,0,true,'singles');const sent=[];A.connectNetwork({role:'guest',localSlot:1,sendInput:x=>sent.push(x)});m.mobileShot('forehand',.58);m.mobileShot('drop',.58);m.mobileShot('drive',.58);assert(sent.length===3&&sent[0].shot==='clear'&&sent[0].technique==='backhand'&&sent[1].technique==='backhandDrop'&&sent[2].shot==='drive'&&!sent[2].technique,'same explicit guest protocol mapping');assert(m.state().bhMode,'guest selection persists');A.disconnectNetwork();
console.log('BACKHAND MODE PASS');
