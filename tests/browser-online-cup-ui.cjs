/* Browser cup UI fixture; real backend verified separately. Install playwright locally; an optional existing
 * Chromium executable may be supplied in ARENA_CHROMIUM. No external traffic
 * or real account actions are required. */
const {chromium}=require('playwright');
const fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 let server, browser;
 try {
  server=http.createServer((req,res)=>{
   const route=new URL(req.url,'http://localhost').pathname;const name=path.resolve(root,'.'+(route==='/'?'/index.html':route));
   if(!name.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
   try{const body=fs.readFileSync(name);res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html'})[path.extname(name)]||'application/octet-stream');res.end(body);}catch{res.writeHead(404);res.end();}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};
  if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox');}
  browser=await chromium.launch(launch);
  const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:1});
  const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:'+server.address().port);
  await page.waitForFunction(()=>!!window.ArenaCup&&!!window.ArenaCareer);
  await page.evaluate(()=>{
   const entries=Array.from({length:8},(_,i)=>({id:'fixture-'+i,name:'QA '+(i+1),seed:i+1}));
   const matches=[{round:1,slot:1,a:'fixture-0',b:'fixture-7'},{round:1,slot:2,a:'fixture-3',b:'fixture-4'},{round:1,slot:3,a:'fixture-1',b:'fixture-6'},{round:1,slot:4,a:'fixture-2',b:'fixture-5'},{round:2,slot:1},{round:2,slot:2},{round:3,slot:1}];
   const state={code:'111111',owner:'fixture-0',you:'fixture-0',target:7,status:'lobby',entries,matches:[],ranked:false};
   ArenaMultiplayer.getNetwork=async()=>({auth:async()=>{},rpc:async(_name,p)=>{
    if(p.p_action==='start'){state.status='playing';state.matches=matches;}
    if(p.p_action==='open'){state.matches[0].room='222222';state.matches[0].roomActive=true;}
    return JSON.parse(JSON.stringify(state));
   }});
   ArenaMultiplayer.joinAssignedRoom=async(code,name)=>{window.qaAssignment={code,name};};
  });
  await page.locator('.ac-nav [data-view="cup"]').tap();await page.locator('[data-action="online-cup"]').tap();
  await page.locator('[data-cup-action="create"]').tap();await page.waitForFunction(()=>ArenaCup.getState()?.entries.length===8);
  assert.ok(await page.locator('.cup-start').isEnabled());
  await page.locator('[data-cup-action="start"]').tap();await page.waitForFunction(()=>ArenaCup.getState()?.matches.length===7);
  assert.equal(await page.locator('.cup-match').count(),7);
  const overflow=await page.locator('#arena-cup-dialog').evaluate(e=>e.scrollWidth>e.clientWidth+2);
  assert.equal(overflow,false,'mobile bracket fits dialog width');
  await page.locator('[data-cup-action="play"]').tap();await page.waitForFunction(()=>window.qaAssignment?.code==='222222');
  assert.equal(await page.evaluate(()=>window.qaAssignment.name),'QA 1');
  assert.deepEqual(errors,[]);console.log('MOBILE CUP UI FIXTURE PASS: eight entries, seven bracket slots, reserved-room handoff');
  await ctx.close();
 }finally{await browser?.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
