/* Natural browser rally using normal UI button handlers. No gameplay state
 * injection: play clear returns until ten actual shots, then let point end. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('fs'),http=require('http'),path=require('path');
const root=path.resolve(__dirname,'..'),base=process.env.ARENA_BASELINE?path.resolve(process.env.ARENA_BASELINE):null,out=process.env.ARENA_ARTIFACTS||'/tmp/arena-local-stamina';
const roots={candidate:root,...(base?{baseline:base}:{})};
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png'};
(async()=>{fs.mkdirSync(out,{recursive:true});const server=http.createServer((req,res)=>{const parts=new URL(req.url,'http://localhost').pathname.split('/').filter(Boolean),k=parts.shift(),r=roots[k],f=r&&path.resolve(r,parts.join('/')||'index.html');if(!r||!f.startsWith(r+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const launch={headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']};if(process.env.ARENA_CHROMIUM)launch.executablePath=process.env.ARENA_CHROMIUM;const browser=await chromium.launch(launch);
try{for(const [name] of Object.entries(roots)){const p=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port+'/'+name+'/?profile=1');await p.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',null,{timeout:60000});
for(const [mode,seed] of [['singles',321],['doubles',42]]){
await p.evaluate(({mode,seed})=>Arena.startMatch({mode,target:7,difficulty:1,footwork:'auto',camera:'action',graphics:'low',seed}),{mode,seed});
await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');await p.screenshot({path:path.join(out,name+'-'+mode+'-ready.png')});
const r=await p.evaluate(async()=>{let prev=null,token='',served=false,rows=[],firstPoint=null,begin=performance.now(),lastTick=-1;const read=()=>{const q=Arena.getSnapshot();return {tick:q.tick,phase:q.phase,points:q.points,rally:q.rally,energy:q.stamina,actors:q.actors.filter(a=>a.visible).map(a=>({energy:a.energy,x:a.x,z:a.z,hits:a.hits})),hud:document.querySelector('#stamina').textContent,fill:document.querySelector('#energyFill').style.width,marker:q.marker.state};};
while(performance.now()-begin<140000){const q=Arena.getSnapshot(),sum=q.points[0]+q.points[1];if(q.tick!==lastTick){const x=read();rows.push(x);lastTick=q.tick;}if(!served&&q.phase==='ready'&&q.serverSlot===0){served=true;document.querySelector('#serve').click();}
if(q.phase==='flight'&&q.flightFrom===1&&q.receiverSlot===0&&q.rally<10&&q.marker.state!=='out'&&q.marker.state!=='late'&&Math.hypot(q.actors[0].x-q.marker.x,q.actors[0].z-q.marker.z)<.55){const k=sum+':'+q.rally;if(k!==token){token=k;document.querySelector('[data-shot="clear"]').click();}}
if(sum>0&&firstPoint===null)firstPoint=q.tick;if(firstPoint!==null&&q.tick>=firstPoint+60)break;
await new Promise(requestAnimationFrame);}
return rows;});
await p.screenshot({path:path.join(out,name+'-'+mode+'-recovery.png')});fs.writeFileSync(path.join(out,name+'-'+mode+'.json'),JSON.stringify(r));const flight=r.filter(x=>x.phase==='flight'&&x.points[0]+x.points[1]===0),pt=r.find(x=>x.points[0]+x.points[1]>0),last=r.at(-1),min=Math.min(...flight.map(x=>x.energy)),peak=Math.max(...flight.map(x=>x.rally));assert.ok(flight.length>10&&pt&&last.tick>=pt.tick+60,'natural rally and point recovery');assert.ok(peak>=4,'actual rally ≥4 contacts');assert.ok(r.every(x=>x.hud===Math.round(x.energy)+'%'&&x.fill===x.hud),'HUD tracks actual simulation');const increases=flight.filter((x,i)=>i>0&&x.energy>flight[i-1].energy+1e-7).length;
if(name==='candidate'){assert.ok(min<91,'actual rally expenditure');assert.equal(increases,0,'no mid-rally recharge');assert.ok(last.energy>pt.energy+5,'natural break recovers stamina');assert.ok(flight.some(x=>x.actors.slice(1).some(a=>a.energy<98)),'AI spends stamina too');}
console.log('NATURAL RALLY',JSON.stringify({name,mode,peak,min,start:flight[0],point:pt,end:last,increases,frames:flight.length}));
}
assert.deepEqual(errors,[]);await p.close();}
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
