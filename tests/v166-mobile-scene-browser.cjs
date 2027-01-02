const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path');const assert=require('node:assert/strict'),root=path.resolve(__dirname,'..');
const fixture=`
window.qaPerf=()=>{
 Arena.openMenu();Arena.startMatch({mode:'singles',target:7,difficulty:1,graphics:'auto',footwork:'assist',broadcastIntro:'off'});ArenaCareer.hide();
 const rows={};const old=[];const categorise=o=>{let x=o;while(x){if(x===walkoutDressing?.root)return 'walkout';if(players.some(p=>p.root===x))return 'athletes';if(x===originalCourtside?.root||x===courtOfficial)return 'officials';if([endShell,roofShell,...sideShells].includes(x))return 'stadium';x=x.parent;}return 'court+props'};
 scene.traverse(o=>{if(!o.isMesh&&!o.isSprite)return;let prior=o.onBeforeRender;old.push([o,prior]);o.onBeforeRender=function(...a){let k=categorise(o);const r=rows[k]??={calls:0,triangles:0,skinned:0};r.calls++;r.triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1);r.skinned+=Number(!!o.isSkinnedMesh);prior?.apply(this,a)}});
 renderFrame(performance.now(),1/60);old.forEach(([o,f])=>o.onBeforeRender=f);
 const result={rows,info:{...renderer.info.render},lights:scene.children.filter(x=>x.isLight).map(l=>[l.type,l.intensity,l.visible]),model:humanVariant,actors:players.map(p=>[p.pro?.group.name,p.root.visible])};
 for(let i=0;i<5;i++)advanceSimulation(1/60);
 let start=performance.now();for(let i=0;i<60;i++)advanceSimulation(1/60);result.simMs=performance.now()-start;
 result.cache=players.filter(p=>p.root.visible).map(p=>({hits:p.pro.playerNewState?.fingerCacheHits??0,misses:p.pro.playerNewState?.fingerCacheMisses??0,bind:Object.entries(p.pro.rest).every(([k,r])=>p.pro.bones[k].position.equals(r.position)&&p.pro.bones[k].scale.equals(r.scale))}));
 result.coaches=walkoutDressing.teams.map(t=>({compact:t.compactActive,visible:t.compactCoach?.asset.visible,detached:t.coach.root.parent===null,role:t.compactCoach?.asset.userData.attire.role}));
 result.g=Arena.getGraphics();result.officials=originalCourtside.officialQA();result.staticBatches=originalCourtside.root.children.filter(o=>o.name==='ArenaOriginalCourtsideStaticBatch').length;result.shadows=players.filter(p=>p.root.visible).map(p=>p.groundShadow.canvas.width);
 // Exercise the original full walkout rig even on Android, then verify
 // compact seated presentation is restored after the skippable intro.
 const shot=document.createElement('canvas');shot.width=420;shot.height=220;
 const accepted=Arena.setBroadcastLock('intro',true,matchId),intro=accepted&&Arena.renderMatchIntro(shot,2.5);
 result.intro={accepted,coaches:intro?.coaches?.length,actors:intro?.actors?.length};if(accepted)Arena.setBroadcastLock('intro',false,matchId);
 result.afterIntro=walkoutDressing.teams.every(t=>t.compactActive&&t.compactCoach.asset.visible&&t.coach.root.parent===null);
 const before=Arena.getGraphics();Arena.setGraphicsQuality('high');result.lock=Arena.getGraphics();result.lockStable=result.lock.mode===before.mode&&result.lock.scale===before.scale&&result.lock.nextMode==='high';
 return result;
};
`;
(async()=>{let srv=http.createServer((req,res)=>{let r=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(r==='/'?'/index.html':r));try{let d=fs.readFileSync(f);if(r==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.glb':'model/gltf-binary','.json':'application/json','.png':'image/png','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(d)}catch(e){res.writeHead(404).end()}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));let b=await chromium.launch({executablePath:'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});try{let p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,deviceScaleFactor:3,userAgent:'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'});const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?quality=auto&profile=1');await p.waitForFunction(()=>window.qaPerf&&window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});await p.waitForTimeout(1000);const r=await p.evaluate(()=>qaPerf());console.log(JSON.stringify(r));
 assert.ok(r.rows.athletes.skinned>=18,'full player rigs remain rendered');assert.ok(r.rows.walkout.calls<=45&&r.rows.walkout.skinned===0&&r.info.calls<230&&r.info.triangles<230000,'mobile courtside budget');
 assert.ok(r.officials.every(j=>j.native&&j.triangles===2745&&Math.abs(j.soleY-.015)<.003),'compact official mesh + calibrated seat');assert.ok(r.staticBatches<=2&&r.info.calls<=190&&r.info.triangles<110000,'Android static batching and triangle budget');
 assert.ok(r.cache.every(x=>x.hits>45&&x.misses<=9&&x.bind),'cached local grip and bind invariance');
 assert.ok(r.coaches.every(x=>x.compact&&x.visible&&x.detached&&x.role.startsWith('coach')));assert.equal(r.g.presentationHz,60);assert.ok(r.shadows.every(n=>n===64));assert.ok(r.intro.accepted&&r.intro.coaches===2&&r.intro.actors===2&&r.afterIntro);assert.ok(r.lockStable);assert.deepEqual(errors,[]);console.log('V166 Android scene and grip-cache regression PASS');}finally{await b.close();srv.close()}})().catch(e=>{console.error(e);process.exitCode=1})
