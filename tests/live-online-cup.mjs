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
globalThis.__arenaTestEnv=Array.from({length:8},env);
const source=fs.readFileSync(base+'/game.js','utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(pathToFileURL(base+'/three.module.min.js').href)).replace("'./assets/athlete-head.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-head.js').href)).replace("'./assets/athlete-hand.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-hand.js').href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-limbs.js').href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/action-camera.js').href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/equipment-detail.js').href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/court-presentation.js').href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/shuttle-physics.js').href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/match-rules.js').href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/footwork-visual.js').href));
async function core(i){const s='const {document,window,location,ResizeObserver,requestAnimationFrame,setInterval}=globalThis.__arenaTestEnv['+i+'];\n'+source+'\nexport {update,hit,finishPoint,players,guestTick,launch};export const qaAssist=()=>setAssist(true);export const api=window.Arena;';return import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(s)).toString('base64'));}



// One real private eight-client cup, sequential rooms, no load testing.
// Game controls are driven by automated independent engines, simulation time
// advances more quickly than wall clock; no scores or positions are injected.
const cfg=fs.readFileSync(base+'/arena-network-config.js','utf8');
const url=process.env.ARENA_SUPABASE_URL||cfg.match(/url:"([^"]+)"/)[1],key=process.env.ARENA_SUPABASE_PUBLISHABLE_KEY||cfg.match(/anonKey:"([^"]+)"/)[1];
const peers=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
let seed=20261228;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
let cupCode=null,done=0,finished=false;
const action=(peer,p_action,p_code=cupCode)=>peer.net.rpc('arena_cup_action',{p_action,p_code,p_name:'Cup QA '+peer.index,p_target:7});
try{
 for(let i=0;i<8;i++){
   const engine=await core(i),client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:20}}});
   const net=new ArenaNetwork({client,arena:engine.api,resultReceipts:true,heartbeatMs:10000,onError:e=>console.log('transport',i,e.message)});
   const peer={index:i,engine,client,net,ends:0};peers.push(peer);engine.api.on('matchEnd',()=>peer.ends++);await net.auth();peer.id=net.user.id;
 }
 const owner=peers[0];let cup=await action(owner,'create',null);cupCode=cup.code;
 for(let i=1;i<8;i++)cup=await action(peers[i],'join');
 assert.equal(cup.entries.length,8);cup=await action(owner,'start');assert.equal(cup.matches.length,7);
 console.log('LIVE CUP seeded 8',cup.matches.filter(m=>m.a&&m.b).length,'quarterfinals');
 for(let round=1;round<=3;round++){
   cup=await action(owner,'get');
   for(const fixture of cup.matches.filter(m=>m.round===round)){
     const host=peers.find(p=>p.id===fixture.a),guest=peers.find(p=>p.id===fixture.b);assert.ok(host&&guest);
     const hv=await action(host,'open'),match=hv.matches.find(m=>m.round===round&&m.slot===fixture.slot),code=match.room;
     assert.ok(code);const gv=await action(guest,'open');assert.equal(gv.matches.find(m=>m.round===round&&m.slot===fixture.slot).room,code);
     await host.net.enter('join',{code,name:'Cup QA '+host.index});await guest.net.enter('join',{code,name:'Cup QA '+guest.index});
     await host.net.ready();await guest.net.ready();await host.net.start();
     for(let i=0;i<60&&!guest.net.active;i++)await sleep(120);assert.ok(guest.net.active);
     host.engine.qaAssist();guest.engine.qaAssist();
     const hEnd=host.ends,gEnd=guest.ends,start=Date.now(),lastService=[-1,-1],lastShot=['',''];
     for(let tick=0;Date.now()-start<90000;tick++){
       const s=host.engine.api.getSnapshot(),sum=s.points[0]+s.points[1];
       if(s.phase==='result'){await host.net.send(host.net.stateChannel,'snapshot',s);break;}
       if(tick%3===0){host.net.snapshotQueue.enqueue(s);guest.net.inputQueue.enqueue({moveX:0,moveZ:0,assist:true});}
       for(const [i,p] of [host,guest].entries()){
         const own=p.engine.api.getStats();
         if(s.phase==='ready'&&s.serverSlot===i&&own.phase==='ready'&&lastService[i]!==sum){lastService[i]=sum;p.engine.hit(sum%2?'drop':'clear');}
         if(s.phase==='flight'&&s.receiverSlot===i&&s.marker.visible&&s.rally<2+sum%2&&own.phase==='flight'){
           const token=sum+':'+s.rally;if(lastShot[i]!==token){lastShot[i]=token;p.engine.hit('clear',.63);}
         }
       }
       // Fixed small substeps. Accelerated wall time for bounded QA only.
       for(let n=0;n<4;n++)host.engine.update(.02);
       await sleep(35);
     }
     const end=host.engine.api.getSnapshot();assert.equal(end.phase,'result','complete engine match');
     for(let i=0;i<12&&guest.engine.api.getStats().phase!=='result';i++){await host.net.send(host.net.stateChannel,'snapshot',host.engine.api.getSnapshot());await sleep(250);}
     assert.equal(host.ends,hEnd+1);assert.equal(guest.ends,gEnd+1);
     assert.deepEqual(guest.engine.api.getStats().points,[...end.points].reverse());
     for(let i=0;i<35;i++){const status=await host.net.rpc('arena_match_receipt',{p_code:code});if(status?.status==='agreed')break;await sleep(250);}
     const receipt=await guest.net.rpc('arena_match_receipt',{p_code:code});assert.equal(receipt.status,'agreed');assert.deepEqual(receipt.gameScores,end.gameScores);
     const advanced=await action(owner,'get'),result=advanced.matches.find(m=>m.round===round&&m.slot===fixture.slot);
     assert.equal(result.winner,receipt.winningSide===0?host.id:guest.id);
     console.log('LIVE CUP MATCH',round,fixture.slot,'score',end.points.join('–'),'receipt',receipt.status,'returns',end.actors.slice(0,2).map(a=>a.hits).join('/'),'ms',Date.now()-start);
     done++;
     for(const p of [guest,host])if(p.net.room)await p.net.leave(false);
   }
 }
 cup=await action(owner,'get');assert.equal(cup.status,'finished');assert.ok(cup.winner);assert.equal(done,7);finished=true;
 console.log('LIVE CUP COMPLETE',JSON.stringify({players:cup.entries.length,matches:done,champion:cup.entries.find(e=>e.id===cup.winner)?.name,ranked:cup.ranked}));
}finally{
 if(cupCode&&!finished&&peers[0])await action(peers[0],'cancel').catch(()=>{});
 for(const p of peers.reverse()){if(p.net.room)await p.net.leave().catch(()=>{});p.client.realtime.disconnect();}
}
