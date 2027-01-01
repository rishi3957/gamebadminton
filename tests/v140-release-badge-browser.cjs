// Verify the version readout is tied to the loaded entry module, not an
// arbitrary URL query or the multiplayer API protocol version.
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),expected='V'+require('../package.json').version.split('.')[1];
(async()=>{
 const server=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary','.webp':'image/webp'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end()}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
 try{
  for(const viewport of [{width:1067,height:720},{width:390,height:844},{width:320,height:640},{width:844,height:390}]){
   const p=await browser.newPage({viewport,hasTouch:viewport.width<900}),errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.goto('http://127.0.0.1:'+server.address().port+'/?lite=1&v=9999');
   await p.waitForFunction(()=>window.ArenaCareer&&window.Arena);
   const badge=p.locator('[data-game-version]');await badge.waitFor({state:'visible'});
   assert.equal(await badge.textContent(),expected);
   assert.equal(await p.evaluate(()=>Arena.version),1);
   assert.equal(await p.evaluate(()=>Arena.releaseVersion),expected.slice(1));
   const box=await badge.boundingBox(),header=await p.locator('.ac-header').boundingBox(),wallet=await p.locator('.ac-header-actions').boundingBox();
   assert.ok(box.x>=header.x-1&&box.x+box.width<=wallet.x+1&&box.y>=header.y-1&&box.y+box.height<=header.y+header.height+1,JSON.stringify({box,header,wallet,viewport}));
   await p.evaluate(()=>{Arena.startMatch({mode:'singles',target:7,difficulty:0,seed:41,graphics:'low',broadcastIntro:'off'});ArenaCareer.hide()});
   await p.waitForFunction(()=>Arena.getSnapshot().phase==='ready');
   assert.equal(await badge.isVisible(),false);
   await p.evaluate(()=>Arena.openMenu());await badge.waitFor({state:'visible'});assert.equal(await badge.textContent(),expected);
   assert.deepEqual(errors,[]);console.log('RELEASE BADGE PASS',expected,JSON.stringify(viewport));await p.close();
  }
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
