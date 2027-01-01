import {resolveGameStaticImports} from './game-imports.mjs';
// Seeded actual local-normal engine regression, with read-only instrumentation of each drive call.
// On b05ed1a use --observe-baseline to print the pre-fix evidence.
import fs from 'node:fs';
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
const driveAnchor='moveActor(p,x,z,dt,speed,mode);';
if(!src.includes('function drive(p,x,z,dt,speed,')||!src.includes(driveAnchor))throw Error('drive instrumentation anchor missing');
src=src.replace(driveAnchor,driveAnchor+'globalThis.__drivePath[players.indexOf(p)]+=Math.hypot(p.x-beforeX,p.z-beforeZ);');
globalThis.__drivePath=[0,0,0,0];
src += '\nexport {update,hit,players,legalLanding,skillFor};export const liveFlight=()=>flight;';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}



const API=window.Arena,observe=process.argv.includes('--observe-baseline'),rows=[],dt=Number(process.env.ARENA_AI_DT||.025);
assert(Number.isFinite(dt)&&dt>0&&dt<=.04,'valid test step');
for(const mode of ['singles','doubles'])for(const difficulty of [0,1,2])for(const seed of [1,321,442]){
 API.startMatch({mode,target:7,difficulty,seed,assist:true});let max=[0,0,0,0],over=0,pathOver=0,velMismatch=0,overlap=0,overlapDeep=0,overlapTicks=0,eligibleFlights=0,eligibleReturns=0,freshFlights=0,freshReturns=0,rested=new WeakSet(),example=null,contacts=0,shots={},min=Infinity,lastHit={},repeated=0,lastShot={},run={},frame=0,served=-1,seenFlights=new Set();
 // Improved Auto sustains longer rallies; allow longer simulated full matches,
 // without changing any movement, overlap, or legal-return assertion.
 for(;frame<Math.ceil(900/dt);frame++){
 const snap=API.getSnapshot(),sum=snap.points[0]+snap.points[1];
 if(snap.phase==='result')break;
 if(snap.phase==='ready'&&snap.serverSlot===0&&served!==sum){served=sum;m.hit('clear')}
 if(snap.phase==='flight'&&snap.receiverSlot===0&&snap.flightFrom===1&&snap.marker.visible&&Math.hypot(snap.actors[0].x-snap.marker.x,snap.actors[0].z-snap.marker.z)<.5){m.hit(['clear','drop','drive','smash'][sum%4],.58);}
 const before=API.getSnapshot();const old=m.liveFlight();
 const eligible=old&&old.receiver!==m.players[0]&&!old.missed&&m.legalLanding(old);
 if(eligible&&!seenFlights.has(old)){seenFlights.add(old);eligibleFlights++;const i=m.players.indexOf(old.receiver);if(before.actors[i].energy>=85){freshFlights++;rested.add(old);}}
 const speedBefore=m.players.map(p=>m.skillFor(p).speed);globalThis.__drivePath.fill(0);m.update(dt);const after=API.getSnapshot(),nf=m.liveFlight();
 if(before.phase==='flight'&&after.phase==='flight'&&sum===after.points[0]+after.points[1]){
 if(mode==='doubles'){for(const [i,j] of [[0,2],[1,3]]){const a=after.actors[i],b=after.actors[j],d=Math.hypot(a.x-b.x,a.z-b.z);overlapTicks++;if(d<.78)overlap++;if(d<.4)overlapDeep++;}}
 for(let i of mode==='doubles'?[1,2,3]:[1]){
 const a=before.actors[i],b=after.actors[i],speed=Math.hypot(a.x-b.x,a.z-b.z)/dt;max[i]=Math.max(max[i],speed);
 // Movement already spent this tick precedes a stroke/distance debit.
 const limit=Math.max(speedBefore[i],m.skillFor(m.players[i]).speed);
 if(globalThis.__drivePath[i]/dt>limit+.01)pathOver++;
 if(Math.hypot((b.x-a.x)/dt-b.vx,(b.z-a.z)/dt-b.vz)>.01)velMismatch++;
 if(speed>limit+.01){over++;if(!example)example={i,frame,speed,limit,from:before.flightFrom,receiver:before.receiverSlot,a:{x:a.x,z:a.z},b:{x:b.x,z:b.z},other:before.actors[i===1?3:1]};}
 }
 }
 if(eligible&&nf&&nf!==old&&!nf.serve&&nf.sender===old.receiver){eligibleReturns++;if(rested.has(old))freshReturns++;}
 if(nf&&nf!==old&&!nf.serve&&nf.sender!==m.players[0]){const i=m.players.indexOf(nf.sender);contacts++;shots[nf.shot]=(shots[nf.shot]||0)+1;if(lastHit[i]&&sum===lastHit[i].sum)min=Math.min(min,(frame-lastHit[i].frame)*dt);lastHit[i]={frame,sum};run[i]=lastShot[i]===nf.shot?(run[i]||1)+1:1;lastShot[i]=nf.shot;repeated=Math.max(repeated,run[i]);}
 }
 assert(API.getStats().phase==='result','full seeded match must complete');
 const row={mode,difficulty,seed,score:API.getStats().points,frame,max,over,pathOver,velMismatch,overlap,overlapDeep,overlapTicks,eligibleFlights,eligibleReturns,freshFlights,freshReturns,example,contacts,shots,min,repeated};rows.push(row);console.log(JSON.stringify(row));
}

const doubles=rows.filter(r=>r.mode==='doubles'),sum=(rs,k)=>rs.reduce((n,r)=>n+r[k],0);
const summary={dt,games:rows.length,over:sum(rows,'over'),pathOver:sum(rows,'pathOver'),velocityMismatch:sum(rows,'velMismatch'),overlap:sum(doubles,'overlap'),deepOverlap:sum(doubles,'overlapDeep'),pairFlightTicks:sum(doubles,'overlapTicks'),eligibleFlights:sum(doubles,'eligibleFlights'),eligibleReturns:sum(doubles,'eligibleReturns'),freshFlights:sum(doubles,'freshFlights'),freshReturns:sum(doubles,'freshReturns')};
if(!observe){
 assert(summary.games===18,'all predefined combinations exercised');
 assert(summary.over===0&&summary.pathOver===0&&summary.velocityMismatch===0,'AI path budget and aggregate velocity must hold');
 assert(summary.deepOverlap/summary.pairFlightTicks<.001,'deep teammate overlap remains bounded');
 assert(summary.freshReturns/summary.freshFlights>.93&&summary.eligibleReturns/summary.eligibleFlights>.88,'fresh AI return availability preserved; tired AI can miss genuinely unreachable balls');
}
console.log('AI MOVEMENT CONTINUITY',JSON.stringify(summary));
