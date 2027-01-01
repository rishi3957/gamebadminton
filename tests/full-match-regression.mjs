import {resolveGameStaticImports} from './game-imports.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {pathToFileURL,fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
class E{
 constructor(id=''){this.listeners={};this.id=id;this.style={};this.textContent='';this.value=id==='target'?'7':id==='difficulty'?'0':id==='games'?'1':id==='cameraMode'?'behind':'';this.classList={add(){},remove(){},toggle(){},contains(){return false}};this.dataset={};this.clientWidth=390;this.clientHeight=450;this.width=390;this.height=450;}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)} setAttribute(){} querySelector(){return new E()} cloneNode(){return new E(this.id)} replaceWith(){} getContext(){return {fillRect(){},fillText(){}}} getBoundingClientRect(){return {left:0,top:0,width:116,height:116}}
}
function env(){
 const ids={},get=id=>ids[id]??=new E(id);
 const modes=['singles','doubles','practice'].map(x=>{let b=new E();b.dataset.mode=x;return b});
 const shots=['backhand','forehand','drop','smash'].map(x=>{let b=new E();b.dataset.mobileShot=x;return b});
 return {document:{...new E(),body:new E(),getElementById:get,createElement:()=>new E(),querySelector:()=>new E(),querySelectorAll:s=>s==='[data-mode]'?modes:s.includes('mobile')?shots:[],addEventListener:E.prototype.addEventListener},
 window:{addEventListener(){},devicePixelRatio:1}, location:{search:'?lite=1'},ResizeObserver:class{observe(){}},requestAnimationFrame:()=>1,setInterval:()=>1};
}
globalThis.__arenaTestEnv=Array.from({length:4},env);
const source=fs.readFileSync(base+'/game.js','utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(pathToFileURL(base+'/three.module.min.js').href)).replace("'./assets/athlete-head.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-head.js').href)).replace("'./assets/athlete-hand.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-hand.js').href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-limbs.js').href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/action-camera.js').href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/equipment-detail.js').href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/court-presentation.js').href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/shuttle-physics.js').href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/match-rules.js').href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/footwork-visual.js').href));
async function core(i){const s='const {document,window,location,ResizeObserver,requestAnimationFrame,setInterval}=globalThis.__arenaTestEnv['+i+'];\n'+source+'\nexport {update,hit,finishPoint,players,guestTick,launch};export const api=window.Arena;';return import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(s)).toString('base64'));}

// Exercise actual game engines + host snapshot and input APIs; no remote infra.
// Deterministic shots and service placement for reproducible regressions.
let seed=20261228;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const target=process.env.ARENA_TARGET==='21'?21:7;
for(const mode of ['singles','doubles']){
 const count=mode==='singles'?2:4;
 // Import with distinct module identities (each mode creates fresh core).
 const engines=await Promise.all(Array.from({length:count},(_,i)=>core(i)));
 const [h,...guests]=engines,seq=Array(count).fill(0);
 h.api.connectNetwork({role:'host',localSlot:0,remoteSlots:guests.map((_,i)=>i+1)});
 for(let i=1;i<count;i++)engines[i].api.connectNetwork({role:'guest',localSlot:i,sendInput:input=>h.api.receiveInput(i,{...input,seq:++seq[i]})});
 for(const e of engines)e.api.startMatch({mode,target,difficulty:0,games:1});
 let results=Array(count).fill(0),served=new Set(),seenScores=new Set(),lastPoint=-1,frames=0;
 const disposers=engines.map((e,i)=>e.api.on('matchEnd',()=>results[i]++));
 for(;frames<40000;frames++){
   const before=h.api.getSnapshot();
   if(before.phase==='result')break;
   const snap=before;
   for(let i=1;i<count;i++)engines[i].api.applySnapshot(snap);
   const sum=snap.points[0]+snap.points[1];seenScores.add(snap.points.join(':'));
   if(snap.phase==='ready'&&lastPoint!==sum){
     lastPoint=sum;served.add(snap.serverSlot);engines[snap.serverSlot].hit(sum%2?'drop':'clear');
   }
   if(snap.phase==='flight'&&snap.receiverSlot!==null){
     const slot=snap.receiverSlot,actor=snap.actors[slot],d=Math.hypot(actor.x-snap.marker.x,actor.z-snap.marker.z);
     if(slot>0)h.api.receiveInput(slot,{seq:++seq[slot],moveX:0,moveZ:0,assist:true});
     if(snap.marker.visible&&d<.58&&snap.rally<3+(sum%3)){engines[slot].hit('clear',.63);}
   }
   h.update(.025);
 }
 const end=h.api.getSnapshot();for(const e of guests)e.api.applySnapshot(end);
 for(let i=0;i<count;i++){
   const own=engines[i].api.getStats(),turn=i%2===0;
   assert.deepEqual(own.points,turn?end.points:[...end.points].reverse());
   assert.deepEqual(own.gamesWon,turn?end.gamesWon:[...end.gamesWon].reverse());
   assert.equal(own.phase,'result');
   assert.equal(results[i],1,'one match end per player');
   assert.equal(own.totalHits,end.actors[i].hits,'own hits, not host stats');
   assert.equal(own.topSmash,end.actors[i].topSmash);
 }
 assert.ok(frames<40000,'match completed');assert.ok(seenScores.size>=target+1);assert.ok(Math.max(...end.points)>=target);assert.equal(served.size,count,'all player slots served');assert.ok(end.actors.slice(0,count).every(a=>a.hits>0),'all player slots returned shots');
 console.log(mode,'FULL ENGINE MATCH PASS',{score:end.points,frames,served:[...served],hits:end.actors.slice(0,count).map(a=>a.hits),longest:end.longest,results});
 disposers.forEach(f=>f());for(const e of engines)e.api.disconnectNetwork();
}
