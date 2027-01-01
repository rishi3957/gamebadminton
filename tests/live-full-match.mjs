import {resolveGameStaticImports} from './game-imports.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createClient}=require('@supabase/supabase-js');
const {ArenaNetwork}=require('../multiplayer.js');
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


// One bounded full casual game against the dedicated test project. Creates
// anonymous QA identities and closes the room. Do not loop or load-test.
const mode=process.argv[2]==='doubles'?'doubles':'singles',receipts=process.env.ARENA_RECEIPT==='1';
const cfg=fs.readFileSync(base+'/arena-network-config.js','utf8');
const url=process.env.ARENA_SUPABASE_URL||cfg.match(/url:"([^"]+)"/)[1],key=process.env.ARENA_SUPABASE_PUBLISHABLE_KEY||cfg.match(/anonKey:"([^"]+)"/)[1];
let seed=20261228;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const peers=[];
try{
 const count=mode==='doubles'?4:2;
 for(let i=0;i<count;i++){
   const engine=await core(i),client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:20}}});
   const net=new ArenaNetwork({client,arena:engine.api,resultReceipts:receipts,heartbeatMs:10000,onError:e=>{console.log('transport error',i,e.message);}});
   peers.push({engine,client,net,results:0});
   engine.api.on('matchEnd',()=>peers[i].results++);
 }
 const h=peers[0];await h.net.enter('create',{name:'Full QA host',mode,options:{target:7,difficulty:0}});
 for(let i=1;i<count;i++)await peers[i].net.enter('join',{name:'Full QA '+i,code:h.net.room.code});
 for(const p of peers)await p.net.ready();
 await h.net.start();
 for(let i=0;i<60&&!peers.every(p=>p.net.active);i++)await sleep(150);
 assert.ok(peers.every(p=>p.net.active),'all clients started');
 const start=Date.now(),lastShot=Array(count).fill(''),lastService=Array(count).fill(-1),seen=new Set();
 let ticks=0,prev='';
 while(Date.now()-start<180000){
   const s=h.engine.api.getSnapshot(),sum=s.points[0]+s.points[1];
   if(s.phase==='result'){await h.net.send(h.net.stateChannel,'snapshot',s);break;}
   if(s.points.join(':')!==prev){prev=s.points.join(':');seen.add(prev);console.log(mode,'score',prev);}
   if(ticks%2===0)h.net.snapshotQueue.enqueue(s);
   for(let i=0;i<count;i++){
     const p=peers[i], own=p.engine.api.getStats();
     // Guest state came only from Supabase; decisions use host marker for
     // deterministic QA input timing, no host actor teleportation or scores.
     if(i>0&&ticks%3===0)p.net.inputQueue.enqueue({moveX:0,moveZ:0,assist:true});
     if(s.phase==='ready'&&s.serverSlot===i&&own.phase==='ready'&&lastService[i]!==sum){
       lastService[i]=sum;p.engine.hit(sum%2?'drop':'clear');
     }
     if(s.phase==='flight'&&s.receiverSlot===i&&s.marker.visible&&s.rally<3+sum%3&&own.phase==='flight'){
       const token=sum+':'+s.rally;
       if(lastShot[i]!==token){lastShot[i]=token;p.engine.hit('clear',.63);}
     }
   }
   h.engine.update(.05);
   ticks++;await sleep(50);
 }
 const end=h.engine.api.getSnapshot();assert.equal(end.phase,'result','host finished full match');
 for(let retry=0;retry<10&&!peers.slice(1).every(p=>p.engine.api.getStats().phase==='result');retry++){await h.net.send(h.net.stateChannel,'snapshot',h.engine.api.getSnapshot());await sleep(350);}
 for(let i=0;i<count;i++){
   const a=peers[i].engine.api.getStats(),points=i%2===0?end.points:[...end.points].reverse();
   assert.deepEqual(a.points,points);assert.equal(a.phase,'result');assert.equal(peers[i].results,1);assert.equal(a.totalHits,end.actors[i].hits);
 }
 assert.ok(seen.size>=7);
 if(receipts){
   for(let i=0;i<30&&!peers.every(p=>p.net.resultState?.status==='agreed');i++)await sleep(300);
   for(const p of peers){const rec=await p.net.rpc('arena_match_receipt',{p_code:h.net.room.code});assert.equal(rec.status,'agreed');assert.equal(rec.count,count);assert.equal(rec.ranked,false);assert.deepEqual(rec.gameScores,end.gameScores);}
   console.log('LIVE CASUAL RECEIPT AGREED',JSON.stringify({count,gameScores:end.gameScores,ranked:false}));
 }
 console.log('LIVE COMPLETE',JSON.stringify({mode,score:end.points,hits:end.actors.slice(0,count).map(a=>a.hits),longest:end.longest,ticks,results:peers.map(p=>p.results),durationMs:Date.now()-start}));
}finally{for(const p of peers.reverse()){await p.net.leave().catch(()=>{});p.client.realtime.disconnect();}}
