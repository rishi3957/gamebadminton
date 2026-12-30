/* A real Quick Play gesture unlocks the single existing WebAudio context.
 * Both original entrance sources must start and be canceled at Skip.
 * Lite is the quick compatibility check; optionally run native WebGL. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),native=process.env.ARENA_V84_NATIVE==='1';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.png':'image/png','.webp':'image/webp','.wav':'audio/wav'};
(async()=>{
 const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const b=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const p=await b.newPage({viewport:{width:844,height:390},deviceScaleFactor:1}),errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>{
   window.v84Audio={contexts:[],starts:[],stops:[],skip:null};let seq=0;
   const Native=window.AudioContext||window.webkitAudioContext,create=Native.prototype.createBufferSource;
   Native.prototype.createBufferSource=function(){const node=create.call(this),ctx=this,id=++seq,start=node.start.bind(node),stop=node.stop.bind(node);node.start=function(...args){
    const buf=node.buffer,duration=buf?.duration||0,channels=buf?.numberOfChannels||0,kind=channels===2&&duration>9&&duration<12?'applause':channels===1&&duration>4&&duration<8?'announcer':'other';
    v84Audio.starts.push({id,kind,duration,channels,state:ctx.state,lock:window.Arena?.getBroadcastLock()?.kind});
    const ret=start(...args);
    if(kind!=='other'&&v84Audio.starts.some(x=>x.kind==='applause')&&v84Audio.starts.some(x=>x.kind==='announcer')&&!v84Audio.skip){v84Audio.skip={scheduled:true};
      setTimeout(()=>{const dialog=document.querySelector('.arena-broadcast');if(dialog?.open){dialog.querySelector('[data-bc-skip]').click();v84Audio.skip.clicked=true;}},150);
    }return ret;
   };node.stop=function(...args){v84Audio.stops.push(id);return stop(...args);};return node;};
   const Wrapped=function(...args){v84Audio.contexts.push(navigator.userActivation.isActive);return new Native(...args);};Wrapped.prototype=Native.prototype;window.AudioContext=Wrapped;
  });
  await p.goto('http://127.0.0.1:'+srv.address().port+'/?'+(native?'quality=low':'lite=1'));
  await p.waitForFunction(()=>window.ArenaCareer&&window.ArenaIntro&&(!Arena.getGraphics().webgl||Arena.getGraphics().modelStatus==='ready'),null,{timeout:90000});
  await p.waitForTimeout(350);assert.deepEqual(await p.evaluate(()=>v84Audio.contexts),[],'never create from page load');
  await p.locator('#arena-career [data-action=start]').click();
  await p.waitForFunction(()=>v84Audio.skip?.clicked&&Arena.getBroadcastLock()===null,null,{timeout:30000});
  const proof=await p.evaluate(()=>({audio:v84Audio,stats:Arena.getStats()}));
  const intro=proof.audio.starts.filter(x=>x.kind!=='other');
  assert.equal(intro.length,2,'applause and actual PA clip start');assert.deepEqual(proof.audio.contexts,[true],'one trusted gesture AudioContext');
  assert.ok(intro.every(x=>x.state==='running'&&x.lock==='intro'&&proof.audio.stops.includes(x.id)),'all intro sources canceled on skip');
  assert.equal(proof.stats.phase,'ready');
  await p.waitForTimeout(300);assert.equal(await p.evaluate(()=>v84Audio.starts.filter(x=>x.kind!=='other').length),2,'no late announcement after skip');
  await p.evaluate(()=>Arena.openMenu());await p.getByRole('button',{name:'Settings',exact:true}).click();await p.locator('[data-pref=cueSound]').selectOption('off');await p.locator('.ac-nav [data-view=home]').click();
  await p.evaluate(()=>{const d=document.querySelector('.arena-broadcast');new MutationObserver((_,o)=>{if(d.open){o.disconnect();d.querySelector('[data-bc-skip]').click();}}).observe(d,{attributes:true,attributeFilter:['open']});});
  await p.locator('#arena-career [data-action=start]').click();await p.waitForFunction(()=>Arena.getStats().phase==='ready'&&!Arena.getBroadcastLock(),null,{timeout:30000});
  await p.waitForTimeout(400);assert.equal(await p.evaluate(()=>v84Audio.starts.filter(x=>x.kind!=='other').length),2,'muted intro stays silent');assert.deepEqual(errors,[]);
  console.log('V84 REAL INTRO AUDIO PASS',JSON.stringify({native,contexts:proof.audio.contexts,intro,skip:proof.audio.skip,errors}));
 }finally{await b.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
