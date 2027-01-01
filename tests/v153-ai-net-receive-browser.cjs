const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=fs.readFileSync(f);if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+`
window.qaNetReceive=({mode:format,difficulty,seed,x,depth,receiverDepth,receiverX=0,far=false})=>{
 Arena.openMenu();Arena.startMatch({mode:format,target:7,difficulty,seed,footwork:'manual',broadcastIntro:'off',broadcastReplay:'off',graphics:'low'});ArenaCareer.hide();
 human.x=x;human.z=1.3;cpu.x=receiverX;cpu.z=-receiverDepth;
 if(format==='doubles'){partner.x=-2;partner.z=4.8;cpu2.x=far?-2.6:2.4;cpu2.z=-5.8;}
 shuttle.position.set(x,1.55,1.1);const b=v(x,.035,-depth),duration=tuneTouchDuration(shuttle.position,b,1.65,.4,1.65);
 launch(0,'net',false,human,1,.58,{shot:'net',x,z:-depth,duration},'net');
 const f=flight,r=f.receiver,net=netCrossing(f)?.p.y;
 const initial={duration:f.duration,depth:-f.b.z,net,legal:legalLanding(f),missed:f.missed,plan:{t:f.plan.t,slack:f.plan.slack,c:[f.plan.c.x,f.plan.c.y,f.plan.c.z],zone:f.plan.zone},receiver:players.indexOf(r)};
 let reachable=0,nearest=Infinity;
 for(let i=0;i<240&&phase==='flight'&&flight===f;i++){
  advanceSimulation(1/60);
  if(flight===f){nearest=Math.min(nearest,Math.hypot(r.x-shuttle.position.x,r.z-shuttle.position.z));if(inContactWindow(r,f,shuttle.position,f.t/f.duration))reachable++;}
 }
 const reply=phase==='flight'&&flight!==f&&flight.from===1;
 return {initial,reply,reachable,nearest,final:{x:r.x,z:r.z},shot:reply?flight.shot:null,replyNet:reply?netCrossing(flight)?.p.y:null,replyLegal:reply?legalLanding(flight):null,hits:totalHits,points:points.slice()};
};
window.qaAssistedHand=(left,format)=>{
 Arena.openMenu();Arena.startMatch({mode:format,target:7,difficulty:2,seed:1,footwork:'auto',broadcastIntro:'off',broadcastReplay:'off',graphics:'low'});ArenaCareer.hide();
 human.x=left?.8:-.8;human.z=3.5;cpu.x=left?-1:1;cpu.z=-4;if(format==='doubles'){partner.x=2.55;partner.z=1.3;cpu2.x=-2;cpu2.z=-4.5;}
 shuttle.position.set(cpu.x,1.7,-4);launch(1,'clear',false,cpu,1,.58,{shot:'clear',x:cpu.x,z:5.6,duration:2.1},'clear');
 const f=flight;let result=null;const plan={receiver:players.indexOf(f.receiver),c:[f.plan.c.x,f.plan.c.y,f.plan.c.z],zone:f.plan.zone,localX:(f.plan.c.x-f.plan.zone.x)*human.side,slack:f.plan.slack};
 for(let i=0;i<240&&phase==='flight'&&flight===f;i++){advanceSimulation(1/60);if(flight!==f)break;if(inContactWindow(human,f,shuttle.position,f.t/f.duration)&&shuttle.position.y>=1.65&&Math.abs(human.x-f.plan.zone.x)<.08){const c=contactContextFor(human,shuttle.position);let stroke=null;const off=Arena.on('shot',e=>{if(e.slot===0)stroke=e.stroke;});hit('smash',.85,null,0,{type:'smash',velocity:2.55,length:.85,downward:true,fastAttack:true,backhand:false});result={c,stroke,returned:flight!==f&&flight.from===0};if(typeof off==='function')off();break;}}
 return {plan,result};
};`;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
try{const page=await browser.newPage({viewport:{width:1100,height:720}});await page.goto('http://127.0.0.1:'+srv.address().port+'/?lite=1');await page.waitForFunction(()=>window.qaNetReceive&&window.ArenaCareer);
const results=[];
for(const mode of ['singles','doubles'])for(const difficulty of [2,3])for(const x of [0,2.1]){
 const s=await page.evaluate(p=>qaNetReceive(p),{mode,difficulty,seed:1,x,depth:.40,receiverDepth:3.55});
 assert(s.initial.legal&&!s.initial.missed&&s.initial.plan.slack>-10,JSON.stringify(s));
 assert(s.reply&&s.hits===1&&s.replyNet>1.55&&s.replyLegal,JSON.stringify(s));results.push({mode,difficulty,x,plan:s.initial.plan,shot:s.shot,net:s.replyNet,legal:s.replyLegal});
}
for(const mode of ['singles','doubles']){
 const s=await page.evaluate(p=>qaNetReceive(p),{mode,difficulty:2,seed:1,x:2.1,depth:.4,receiverDepth:6.4,receiverX:-2.6,far:true});
 assert(!s.reply&&s.initial.legal&&!s.initial.missed,JSON.stringify(s));
}
console.log('V153 actual tight net receive PASS',JSON.stringify(results));
for(const format of ['singles','doubles'])for(const left of [true,false]){const r=await page.evaluate(({left,format})=>qaAssistedHand(left,format),{left,format});assert(r.result?.returned&&r.result.c.height>=1.65,JSON.stringify(r));assert(left?r.plan.localX<-.20&&r.result.c.lateral<-.20&&r.result.stroke==='backhandSmash':r.plan.localX>=0&&r.result.c.lateral>=0&&r.result.stroke==='smash',JSON.stringify(r));console.log('HAND',format,left,JSON.stringify(r));}

}finally{await browser.close();srv.close()}})().catch(e=>{console.error(e);process.exitCode=1});
