import {resolveGameStaticImports} from './game-imports.mjs';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {createClient}=require('@supabase/supabase-js');
import {fileURLToPath} from 'node:url';
const base=fileURLToPath(new URL('..',import.meta.url)).replace(/\/$/,'');
const {ArenaNetwork}=require(base+'/multiplayer.js');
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
globalThis.__arenaTestEnv=[env(),env()];
const source=fs.readFileSync(base+'/game.js','utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(pathToFileURL(base+'/three.module.min.js').href)).replace("'./assets/athlete-head.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-head.js').href)).replace("'./assets/athlete-hand.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-hand.js').href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(pathToFileURL(base+'/assets/athlete-limbs.js').href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/action-camera.js').href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/equipment-detail.js').href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/assets/court-presentation.js').href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/shuttle-physics.js').href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/match-rules.js').href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(pathToFileURL(base+'/server/footwork-visual.js').href));
async function core(i){const s='const {document,window,location,ResizeObserver,requestAnimationFrame,setInterval}=globalThis.__arenaTestEnv['+i+'];\n'+source+'\nexport {update,hit,finishPoint,players};export const api=window.Arena;';return import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(s)).toString('base64'));}
const envConfig=fs.readFileSync(base+'/arena-network-config.js','utf8');
const u=process.env.ARENA_SUPABASE_URL||envConfig.match(/url:"([^"]+)"/)[1],k=process.env.ARENA_SUPABASE_PUBLISHABLE_KEY||envConfig.match(/anonKey:"([^"]+)"/)[1];
function make(name,engine){
 const client=createClient(u,k,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:20}}});
 let errorCount=0;
 const net=new ArenaNetwork({client,arena:engine.api,onStatus:(s,m)=>{if(s==='error'){errorCount++;if(errorCount<3)console.log(name,s,m)}},onError:()=>{},pollMs:1200});
 return {client,net,engine,get errors(){return errorCount}};
}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const h=make('host',await core(0)),g=make('guest',await core(1));
try{
 await h.net.enter('create',{name:'Engine QA host',mode:'singles',options:{target:7,difficulty:1}});
 await g.net.enter('join',{name:'Engine QA guest',code:h.net.room.code});
 await h.net.ready();await g.net.ready();await h.net.start();
 for(let i=0;i<50&&!g.net.active;i++)await sleep(200);
 if(!g.net.active)throw Error('Guest did not start');
 h.engine.hit('clear');
 let synced=0,guestAction=false,guestSent=false;
 for(let i=0;i<180;i++){
   h.engine.update(.033);
   if(i%3===0)await h.net.send(h.net.stateChannel,'snapshot',h.engine.api.getSnapshot());
   let host=h.engine.api.getSnapshot(), guest=g.engine.api.getSnapshot();
   if(guest.seq>0&&guest.phase==='flight')synced++;
   if(host.phase==='flight'&&host.marker.visible){
     const a=host.actors[1];let dx=host.marker.x-a.x,dz=host.marker.z-a.z,d=Math.hypot(dx,dz);
     if(i%3===0){await g.net.send(g.net.inputChannel,'input',{moveX:-dx/Math.max(d,.01),moveZ:-dz/Math.max(d,.01),seq:++g.net.inputSeq});guestSent=true;}
     if(d<1.3&&!guestAction){g.engine.hit('clear');guestAction=true;}
   }
   if(host.points[0]+host.points[1]>0){await h.net.send(h.net.stateChannel,'snapshot',host);await sleep(350);break;}
   await sleep(33);
 }
 const hs=h.engine.api.getStats(),gs=g.engine.api.getStats();
 console.log('LIVE ENGINE',JSON.stringify({hostPoints:hs.points,guestPoints:gs.points,syncedFrames:synced,guestSent,guestAction,hostErrors:h.errors,guestErrors:g.errors,hostPhase:hs.phase,guestPhase:gs.phase}));
 if(!synced||!guestSent||hs.points[0]!==gs.points[1]||hs.points[1]!==gs.points[0])throw Error('live engine state mismatch');
}finally{await g.net.leave().catch(()=>{});await h.net.leave().catch(()=>{});h.client.realtime.disconnect();g.client.realtime.disconnect();}
