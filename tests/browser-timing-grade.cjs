/* Real local browser keyboard release at different planned interception windows.
 * Read-only timingqa diagnostics, never inject/alter physics or call hit directly. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{let server,browser;try{
 server=http.createServer((req,res)=>{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':u.pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.css':'text/css','.glb':'model/gltf-binary'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});await new Promise((ok,bad)=>{server.once('error',bad);server.listen(0,'127.0.0.1',ok);});
 const launch={headless:true,args:['--disable-webgl']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--no-sandbox');}browser=await chromium.launch(launch);
 const page=await browser.newPage({viewport:{width:960,height:640}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+server.address().port+'/?lite=1&timingqa=1');await page.waitForFunction(()=>!!window.ArenaCareer);
 const gradeRows=[];
 for(const test of [{name:'EARLY',min:-.39,max:-.31,eligible:false},{name:'GOOD',min:-.103,max:-.075,eligible:false},{name:'PERFECT',min:-.035,max:.025,eligible:true},{name:'LATE',min:.122,max:.175,eligible:true}]){
  let passed=false;
  for(let attempt=0;attempt<4&&!passed;attempt++){
   await page.goto('http://127.0.0.1:'+server.address().port+'/?lite=1&timingqa=1');await page.waitForFunction(()=>!!window.ArenaCareer);
   await page.evaluate(({seed,drill})=>Arena.startMatch({mode:'practice',drill,target:21,footwork:'assist',seed,graphics:'low'}),{seed:44+attempt,drill:attempt<2?'tutorial':'defense'});
   try{
    await page.waitForFunction(()=>Arena.getTimingQA().current&&Arena.getTimingQA().current.delta<-.5,null,{timeout:10000});await page.keyboard.down('k');
    await page.waitForFunction(({min,max,eligible,name})=>{const c=Arena.getTimingQA().current;if(!c||c.delta<min||c.delta>max||(eligible&&!c.eligible))return false;return name!=='PERFECT'||c.markerDistance<=.25;},test,{timeout:12000,polling:'raf'});
    const pre=await page.evaluate(()=>Arena.getTimingQA().current);await page.keyboard.up('k');
    await page.waitForFunction(()=>!!Arena.getTimingQA().last,null,{timeout:4000});
    const r=await page.evaluate(()=>({row:Arena.getTimingQA().last,display:document.querySelector('#shotGrade').textContent,power:document.querySelector('#powerValue').textContent}));
    console.log('REAL GRADE',test.name,JSON.stringify({pre,...r}));assert.equal(r.display,r.row.grade);assert.doesNotMatch(r.power,/PERFECT POWER/);
    if(r.row.grade===test.name){gradeRows.push(r);passed=true;}
   }catch(e){console.log('INPUT RETRY',test.name,attempt,String(e),await page.evaluate(()=>({s:Arena.getSnapshot().phase,message:Arena.getSnapshot().message,current:Arena.getTimingQA().current,last:Arena.getTimingQA().last})));await page.keyboard.up('k');}
  }
  assert.ok(passed,'Actual input did not yield '+test.name);
 }
 assert.equal(gradeRows.length,4);assert.deepEqual(errors,[]);console.log('ACTUAL TIMING GRADE PASS: four distinct legal returns and visible grades');
 }finally{await browser?.close();server?.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
