// Verify both new navigation surfaces use the same persisted preferences and
// keep the actual editor closed unless the player explicitly expands it.
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
(async()=>{
 const srv=http.createServer((req,res)=>{
  const f=path.resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));
  if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{let data=fs.readFileSync(f);if(f===path.join(root,'game.js'))data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0');res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json'})[path.extname(f)]||'application/octet-stream');res.end(data)}catch{res.writeHead(404).end()}
 });
 await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
 try{
  for(const [width,height,touch] of [[1200,800,false],[390,844,true],[844,390,true]]){
   const ctx=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch}),p=await ctx.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message));
   const url='http://127.0.0.1:'+srv.address().port+'/?lite=1',career=p.locator('#arena-career');
   await p.goto(url);await p.waitForFunction(()=>window.Arena&&window.ArenaCareer&&window.ArenaSwipeMode);
   await career.locator('[data-view=settings]').click();
   const general=career.locator('[data-settings-tab=general]'),sens=career.locator('[data-settings-tab=sensitivity]');
   assert.equal(await general.getAttribute('aria-pressed'),'true');assert.equal(await career.locator('[data-sensitivity-kind]').count(),0);
   await sens.click();assert.equal(await sens.getAttribute('aria-pressed'),'true');
   assert.equal(await career.locator('[data-pref=graphics]').count(),0);assert.equal(await career.locator('[data-sensitivity-kind]').count(),4);
   await career.locator('[data-swipe-velocity-power-sensitivity-exact]').fill('0');
   await career.locator('[data-swipe-multipliers] summary').click();await career.locator('[data-swipe-multiplier-exact=length]').fill('.82');
   assert.equal(await p.evaluate(()=>ArenaSwipeMode.getSwipeVelocityPowerSensitivity()),0);assert.equal(await p.evaluate(()=>ArenaSwipeMode.getSwipeMultipliers().length),.82);
   await general.click();assert.equal(await career.locator('[data-sensitivity-kind]').count(),0);assert.equal(await career.locator('[data-arena-shot-input]').count(),1);
   if(touch){
    const editor=p.locator('#arena-layout-editor'),section=editor.locator('[data-layout-sensitivity-section]'),summary=section.locator(':scope > summary');
    const open=async()=>{await career.locator('.arena-layout-menu-entry').tap();await editor.waitFor({state:'visible'});};
    await open();assert.equal(await section.getAttribute('open'),null);assert.ok(await summary.isVisible());assert.equal(await section.locator('[data-swipe-sensitivity]').isVisible(),false);
    await summary.tap();assert.equal(await section.locator('[data-swipe-velocity-power-sensitivity]').inputValue(),'0');await section.locator('[data-swipe-velocity-power-sensitivity-exact]').fill('37');await summary.tap();assert.equal(await section.getAttribute('open'),null);
    await editor.locator('[data-layout-action=save]').tap();await editor.waitFor({state:'hidden'});assert.equal(await p.evaluate(()=>ArenaSwipeMode.getSwipeVelocityPowerSensitivity()),37);
    await open();assert.equal(await section.getAttribute('open'),null);await editor.locator('[data-layout-action=cancel]').tap();await editor.waitFor({state:'hidden'});
    await career.locator('[data-arena-shot-input]').selectOption('buttons');await open();assert.equal(await section.isVisible(),false);await editor.locator('[data-layout-action=cancel]').tap();await editor.waitFor({state:'hidden'});await career.locator('[data-arena-shot-input]').selectOption('swipe');
   }
   await p.reload();await p.waitForFunction(()=>window.ArenaSwipeMode&&window.ArenaCareer);await career.locator('[data-view=settings]').click();await sens.click();
   assert.equal(await career.locator('[data-swipe-velocity-power-sensitivity]').inputValue(),touch?'37':'0');
   await career.locator('[data-swipe-multipliers] summary').click();assert.equal(await career.locator('[data-swipe-multiplier=length]').inputValue(),'0.82');
   assert.deepEqual(errors,[]);console.log('V164 Sensitivity tab and persistence PASS',width,height);await ctx.close();
  }
 }finally{await browser.close();srv.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
