// Browser fixture: stage a valid frontcourt feed with real launch and solver,
// then use actual game updates/receiver selection/contact/tactical decision.
// Nothing here replaces the game's scoring, trajectory, or contact window.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const srv=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{
   let d=fs.readFileSync(f);
   if(route==='/game.js'){
    d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')
      .replace('let choice=tacticalShot(receiver,receiving,pos);','const qaCtx=netExchangeContext({actor:receiver,ball:pos,foes:mode===\'doubles\'?team(1-receiving):[receiving===0?cpu:human],flight:f,mode});let choice=tacticalShot(receiver,receiving,pos);window.qaNetDecision={choice:{...choice},contact:pos.toArray(),actor:[receiver.x,receiver.z],foes:[human.x,human.z,partner.x,partner.z],incoming:[f.shot,f.serve,mode],ctx:qaCtx,hits:totalHits};')
      +`\nwindow.qaStageNet=(doubles,repeat)=>{human.x=0;human.z=repeat?1.4:2.72;cpu.x=0;cpu.z=-1.6;if(doubles){partner.x=1.6;partner.z=5.5;team(1).find(p=>p!==cpu).x=2;team(1).find(p=>p!==cpu).z=-5.5;}
       shuttle.position.set(0,1.55,1.15);const dst=v(0,.035,-1.5),duration=tuneTouchDuration(shuttle.position,dst,1.83,.65,1.55);
       launch(0,'net',false,human,1,.58,{shot:'net',x:0,z:-1.5,duration},'net');
       for(const p of team(1))p.lastTactic=repeat?{shot:'net',x:0,netRun:1}:null;
       window.qaNetDecision=null;
       const crossed=netCrossing(flight);return {legal:legalLanding(flight),net:crossed?.p.y,receiver:players.indexOf(flight.receiver),hits:totalHits};
      };
      window.qaRunNet=()=>{for(let i=0;i<240&&phase==='flight'&&flight.from===0;i++)advanceSimulation(1/60);const cross=flight&&netCrossing(flight);return {phase,hits:totalHits,from:flight?.from,shot:flight?.shot,landing:flight?.b.toArray(),net:cross?.p.y,legal:flight&&legalLanding(flight),decision:window.qaNetDecision?{choice:qaNetDecision.choice,contact:qaNetDecision.contact,actor:qaNetDecision.actor,foes:qaNetDecision.foes,incoming:qaNetDecision.incoming,openRear:qaNetDecision.ctx?.openRear,run:qaNetDecision.ctx?.run,hits:qaNetDecision.hits}:null};};
      window.qaNoHumanHit=()=>{const before=totalHits;for(let i=0;i<180&&phase==='flight'&&flight.from===1;i++)advanceSimulation(1/60);return {before,after:totalHits};};`;
   }
   res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);
  }catch(e){res.writeHead(404).end();}
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--disable-webgl']});
 try{
  const page=await browser.newPage({viewport:{width:1100,height:720}}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+srv.address().port+'/?lite=1');
  await page.waitForFunction(()=>window.Arena&&window.ArenaCareer&&window.qaStageNet);
  const scenario=async(doubles,seed,repeat=true)=>{
   await page.evaluate(({doubles,seed,repeat})=>{Arena.openMenu();Arena.startMatch({mode:doubles?'doubles':'singles',target:7,difficulty:2,seed,footwork:repeat?'auto':'manual',broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();},{doubles,seed,repeat});
   const feed=await page.evaluate(({doubles,repeat})=>qaStageNet(doubles,repeat),{doubles,repeat});
   assert(feed.legal&&feed.net>1.55,JSON.stringify(feed));
   return {feed,reply:await page.evaluate(()=>qaRunNet())};
  };
  let singles;
  for(let seed=1;seed<=8;seed++){
   const s=await scenario(false,seed);
   if(s.reply.decision?.openRear&&s.reply.from===1){singles=s;break;}
  }
  assert(singles,'actual AI receiver never returned a staged repeated front exchange');
  const {feed,reply}=singles;
  assert(reply.decision.run>=1,JSON.stringify(reply));
  assert(Math.abs(reply.landing[2])>4.35&&reply.legal&&reply.net>1.55,JSON.stringify(reply));
  assert.equal(reply.hits,feed.hits,'AI return must not count as human shot');
  const noAuto=await page.evaluate(()=>qaNoHumanHit());
  assert.equal(noAuto.before,noAuto.after,'human must not auto-hit clear/lift without input');
  let first;
  for(let seed=1;seed<=24;seed++){
   const s=await scenario(false,seed,false);
   if(s.reply.decision?.run===0&&['net','drop'].includes(s.reply.shot)&&s.reply.from===1){first=s;break;}
  }
  assert(first,'first real net exchange may still return a net or drop');
  let doubles;
  for(let seed=1;seed<=8;seed++){
   const d=await scenario(true,seed);
   if(d.reply.decision?.openRear===false&&d.reply.from===1){doubles=d;break;}
  }
  assert(doubles,'rear doubles coverage must disable forced net escape');
  assert.equal(doubles.reply.hits,doubles.feed.hits);
  assert.deepEqual(errors,[]);
  console.log('V136 actual browser net exchange PASS',JSON.stringify({singles,doubles,first,noAuto}));
 }finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
