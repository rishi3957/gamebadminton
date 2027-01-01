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
globalThis.__arenaTestEnv=Array.from({length:3},env);
const source=fs.readFileSync(base+'/game.js','utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(pathToFileURL(base+'/three.module.min.js').href)).replace("'./assets/athlete-head.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-head.js').href)).replace("'./assets/athlete-hand.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-hand.js').href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-limbs.js').href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/action-camera.js').href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/equipment-detail.js').href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/court-presentation.js').href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/shuttle-physics.js').href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/match-rules.js').href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/footwork-visual.js').href));
async function core(i){const s='const {document,window,location,ResizeObserver,requestAnimationFrame,setInterval}=globalThis.__arenaTestEnv['+i+'];\n'+source+'\nexport {update,hit,finishPoint,players,guestTick,launch,advanceSimulation};export const api=window.Arena;';return import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(s)).toString('base64'));}


// Seeded referee replay foundation: identical inputs and fixed tick index must
// yield identical world state. This is not yet an independent server referee.
const a=await core(0),b=await core(1),c=await core(2);
const canonical=s=>JSON.stringify({
 tick:s.tick,phase:s.phase,points:s.points,gamesWon:s.gamesWon,serverSlot:s.serverSlot,
 rally:s.rally,flightFrom:s.flightFrom,receiverSlot:s.receiverSlot,
 shuttle:s.shuttle.position.map(x=>Number(x.toFixed(6))),
 actors:s.actors.map(x=>[x.x,x.z,x.energy,x.hits].map(n=>Number(n.toFixed(6))))
});
for(const e of [a,b])e.api.startMatch({mode:'singles',target:7,difficulty:1,seed:321,assist:true});
c.api.startMatch({mode:'singles',target:7,difficulty:1,seed:322,assist:true});
a.hit('clear');b.hit('clear');c.hit('clear');
for(const e of [a,b,c])e.update(1/60);
assert.notEqual(canonical(a.api.getSnapshot()),canonical(c.api.getSnapshot()),'different seed changes trajectory');
let served=-1,lastShot='',frames=0,comparisons=0;
for(;frames<25000;frames++){
 const s=a.api.getSnapshot(),sum=s.points[0]+s.points[1];
 assert.equal(canonical(s),canonical(b.api.getSnapshot()),'seeded engines diverged at tick '+frames);comparisons++;
 if(s.phase==='result')break;
 if(s.phase==='ready'&&s.serverSlot===0&&served!==sum){served=sum;a.hit('clear');b.hit('clear');}
 if(s.phase==='flight'&&s.receiverSlot===0&&s.marker.visible&&s.rally<3+sum%2){
  const token=sum+':'+s.rally;if(lastShot!==token){lastShot=token;a.hit('clear',.62);b.hit('clear',.62);}
 }
 a.update(1/60);b.update(1/60);
}
assert.ok(frames<25000,'full replay finishes');
assert.equal(a.api.getStats().phase,'result');
console.log('SEEDED FIXED-TICK REPLAY PASS',{comparisons,score:a.api.getStats().points,hits:a.api.getStats().totalHits});

// Renderer cadence does not affect the fixed-step flight state.
for(const e of [a,b]){e.api.startMatch({mode:'singles',target:7,difficulty:1,seed:919,assist:true});e.hit('clear');}
for(let i=0;i<30;i++)a.advanceSimulation(1/30);
for(let i=0;i<120;i++)b.advanceSimulation(1/120);
assert.equal(canonical(a.api.getSnapshot()),canonical(b.api.getSnapshot()));
console.log('RENDER CADENCE INDEPENDENCE PASS: 30 Hz vs 120 Hz, 60 simulation ticks');
