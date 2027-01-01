import {resolveGameStaticImports} from './game-imports.mjs';
// Deterministic tactical-selection diagnostic. Copy this file to a checkout of the
// V41 baseline (a1d1204) and run with --observe-baseline to compare. The grid
// is a synthetic coverage matrix, not a sample of observed match frequencies.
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
src += '\nexport {begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing};export const liveFlight=()=>flight;export function state(){return {moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}


const API=window.Arena;
const legacy=process.argv.includes('--observe-baseline');
function inspect({mode,difficulty,x,y,z,seed}){
 API.startMatch({mode,target:21,difficulty,seed});
 const [human,cpu,partner]=m.players;human.x=1.9;human.z=1.5;partner.x=-1.9;partner.z=1.5;cpu.x=x;cpu.z=z;
 const a=m.shuttle.position.set(x,y,z).clone(),choice=m.tacticalShot(cpu,1,a);
 const target=a.clone().set(choice.x,.035,choice.z),vel=m.trajectory(a,target,choice.duration),f={a,b:vel.landing,...vel,duration:choice.duration};
 const cross=m.netCrossing(f),landingLegal=m.legalLanding(f);
 return {mode,difficulty,x,y,z,seed,shot:choice.shot,intended:{x:choice.x,z:choice.z,duration:choice.duration},vY:f.vy,netY:cross?.p.y??null,landing:f.b.toArray(),landingLegal};
}
let count=0,upward=0,invalidSmash=0,smashes=0,legitimateFaults=0,highControl=null;
const shotCounts={};
for(const mode of ['singles','doubles'])for(const difficulty of [0,1,2,3])for(const z of [-1,-2,-3.5,-5.5,-6.2])for(const y of [.6,1.1,1.6,2.15,2.35])for(const x of [-2.4,0,2.4])for(const seed of [1,321,442]){
 const row=inspect({mode,difficulty,x,y,z,seed});count++;shotCounts[row.shot]=(shotCounts[row.shot]||0)+1;
 if(row.shot==='smash'){
  smashes++;
  if(row.vY>.10||row.netY>y+.05)upward++;
  if(row.vY>=0||row.netY==null||row.netY<=1.55)invalidSmash++;
  if(!highControl&&difficulty>=2&&y===2.35&&z===-3.5&&row.vY<0&&row.netY>1.55&&row.landingLegal)highControl=row;
 }
 if(!row.landingLegal||row.netY==null||row.netY<=1.55)legitimateFaults++;
}
assert(count===1800,'matrix has 1,800 independent seeded scenarios');
assert(highControl,'high contact can still select a lawful downward smash');
// Explicit high-contact positive control in the real launch path, not
// just the candidate's independent trajectory calculation.
const positive=inspect({mode:'singles',difficulty:2,x:-2.4,y:2.35,z:-3.5,seed:1});
assert(positive.shot==='smash'&&positive.vY<0&&positive.netY>1.55&&positive.landingLegal,'hard CPU high-contact smash stays available');
m.launch(1,positive.shot,false,m.players[1],1,.58,positive.intended);
const actual=m.liveFlight(),actualCross=m.netCrossing(actual);
assert(actual.from===1&&actual.shot==='smash'&&actual.vy<0&&actualCross?.p.y>1.55&&m.legalLanding(actual),'actual CPU smash launch descends, clears net and lands in');
assert(Math.hypot(...actual.b.toArray().map((value,i)=>value-positive.landing[i]))<.012,'actual landing matches selected tactical trajectory');
assert(legitimateFaults>0,'ordinary aiming errors remain possible');
if(!legacy)assert(upward===0&&invalidSmash===0,'all selected CPU smashes descend and clear the net');
console.log(JSON.stringify({count,upward,invalidSmash,smashes,legitimateFaults,shots:shotCounts,highControl,positiveActual:{vY:actual.vy,netY:actualCross.p.y,landing:actual.b.toArray(),landingLegal:m.legalLanding(actual)}},null,2));
