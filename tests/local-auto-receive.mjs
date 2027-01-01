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
src += '\nexport {jump,lunge,dive,splitStep,togglePause,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina};export const liveFlight=()=>flight;export function state(){return {jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}



// V89 legal diagonal starts alter first-return geometry: test real wide
// smashes later in natural rallies, not hard-code the old first-shot tactic.
// Actual local normal Auto movement, not mocked coordinates or injected
// trajectories. Fixed seeded opponents produce genuine wide smashes.
const A=window.Arena,dt=1/60;
const cases=[{difficulty:2,seed:4,target:5,side:'left'},{difficulty:2,seed:10,target:5,side:'right'},{difficulty:3,seed:3,target:5,side:'left'},{difficulty:3,seed:9,target:5,side:'right'}];
function scenario({difficulty,seed,target,side,mode='singles',low=false,button='clear'}){
 A.startMatch({mode,target:21,difficulty,footwork:'auto',seed});if(low)m.setStamina(25);m.hit('clear');
 let active=null,queued=false,record=null,previous=null,maxMove=0,shotCount=0;
 for(let t=0;t<1300;t++){
  const q=A.getSnapshot(),f=m.liveFlight(),p=m.players[0];
  if(record&&active!==f){const hit=!!f&&f.from===0&&f.sender===p;const result={...record,hit,legal:hit&&m.legalLanding(f),maxMove,energy:q.stamina,phase:q.phase};console.log('AUTO RECEIVE',JSON.stringify(result));return result;}
  if(f&&f!==active&&f.from===1&&f.receiver===p&&m.legalLanding(f)){
   queued=false;active=f;shotCount++;
   if(q.rally===target)record={mode,difficulty,seed,target,side,low,button,zone:[f.plan.zone.x,f.plan.zone.z],slack:f.plan.slack,shot:f.shot,minDist:Infinity,eligible:0,atPlan:null};
  }
  if(f&&f===active&&f.from===1){const d=Math.hypot(p.x-f.plan.zone.x,p.z-f.plan.zone.z),delta=f.t-f.plan.t*f.duration,eligible=m.inContactWindow(p,f,m.shuttle.position,f.t/f.duration);
   if(record){record.minDist=Math.min(record.minDist,d);if(eligible)record.eligible++;if(!record.atPlan||Math.abs(delta)<Math.abs(record.atPlan.delta))record.atPlan={d,delta,eligible};}
   if(!queued&&delta>=-.12){queued=true;if(button==='lunge')m.lunge();else m.hit(button,.58);}
  }
  const before=A.getSnapshot();m.update(dt);const after=A.getSnapshot();if(before.phase==='flight'&&after.phase==='flight'&&before.points.join()==after.points.join()){
   const dx=after.actors[0].x-before.actors[0].x,dz=after.actors[0].z-before.actors[0].z,dist=Math.hypot(dx,dz),speed=dist/dt;
   assert(speed<=(button==='lunge'?10:5.6)+1e-8,'single real physical step at launch/receive, no teleport or double movement');maxMove=Math.max(maxMove,speed);
   if(low)assert(speed<=5.6*(1-.45*Math.max(0,(30-before.stamina)/30))+1e-8,'low stamina still reduces assisted movement');
  }
  if(after.phase==='point'&&!record&&after.points[0]+after.points[1]>0)break;
 }
 throw Error('seeded requested wide receive unavailable '+JSON.stringify({difficulty,seed,target,side}));
}
for(const c of cases){const r=scenario(c);assert(r.hit&&r.legal&&r.shot==='smash'&&Math.sign(r.zone[0])===(c.side==='left'?-1:1),'both sides actual legal Auto return: '+JSON.stringify(r));}
for(const button of ['backhand','drop','net','drive']){const r=scenario({difficulty:3,seed:3,target:1,side:'left',button});assert(r.hit&&r.legal,'genuine left-side return using '+button);}
const lunged=scenario({difficulty:3,seed:3,target:1,side:'left',button:'lunge'});assert(lunged.hit&&lunged.legal&&lunged.energy<97,'legitimate paid lunge return');
const tired=scenario({difficulty:2,seed:5,target:1,side:'left',low:true});assert(tired.maxMove<5.4&&tired.energy<25,'low stamina actual speed bound and expenditure retained');
// Opponent serves after actual lost points, alternating legal service
// courts. No manual move or direct server/score mutation.
for(const wanted of [1,2]){
 A.startMatch({mode:'singles',target:21,difficulty:3,footwork:'auto',seed:5});m.hit('clear');let incoming=null,queued=false,returned=false;
 for(let t=0;t<1600;t++){const q=A.getSnapshot(),f=m.liveFlight();if(incoming&&f!==incoming){returned=!!f&&f.from===0&&m.legalLanding(f);break;}
 if(q.points[1]===wanted&&f?.from===1&&f.serve&&f.receiver===m.players[0]&&m.legalLanding(f)){incoming=f;const delta=f.t-f.plan.t*f.duration;if(!queued&&delta>=-.12){queued=true;m.hit('clear',.58);}}
 m.update(dt);
 }
 assert(returned&&Math.sign(incoming.plan.zone.x)===(wanted%2?-1:1),'genuine opponent service receive both sides');console.log('AUTO SERVICE RECEIVE',JSON.stringify({score:wanted,zone:incoming.plan.zone,returned}));
}
console.log('LOCAL AUTO RECEIVE PASS');
