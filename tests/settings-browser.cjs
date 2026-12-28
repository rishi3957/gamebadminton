/* Actual local browser: no accounts, production requests, or fake FPS.
 * A synthetic four-session local fixture tests history filters only. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'..'),out=process.env.SETTINGS_SCREENSHOTS||'/tmp/arena-settings-browser';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));
});
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  // Observe actual native oscillator starts; no mocked audio engine.
  await page.addInitScript(()=>{window.cueStarts=[];const C=window.AudioContext||window.webkitAudioContext;if(C){const original=C.prototype.createOscillator;C.prototype.createOscillator=function(){const o=original.call(this),start=o.start.bind(o),ctx=this,set=o.frequency.setValueAtTime.bind(o.frequency);let scheduled=null;o.frequency.setValueAtTime=(v,t)=>{scheduled=v;return set(v,t);};o.start=function(...args){window.cueStarts.push({state:ctx.state,time:ctx.currentTime,frequency:scheduled});return start(...args);};return o;};}});
  await page.goto('http://127.0.0.1:'+server.address().port);
  const ready=()=>page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().modelStatus==='ready',{},{timeout:45000});
  const settings=()=>page.getByRole('button',{name:'Settings',exact:true}).tap();
  const pref=(k,v)=>page.locator('[data-pref="'+k+'"]').selectOption(String(v));
  const action=k=>page.locator('#arena-career [data-action="'+k+'"]').tap();
  const nav=k=>page.locator('.ac-nav [data-view="'+k+'"]').tap();
  const state=()=>page.evaluate(()=>ArenaCareer.getState());
  await ready();assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),true);
  await settings();await page.waitForFunction(()=>/\d+ FPS/.test(document.querySelector('[data-performance]').textContent));
  assert.match(await page.locator('[data-performance]').textContent(),/FPS.*WebGL/);
  await pref('graphics','low');assert.equal(await page.evaluate(()=>Arena.getGraphics().mode),'low');
  assert.ok(await page.evaluate(()=>Arena.getGraphics().scale)<=.7);
  await pref('camera','tv');await pref('footwork','assist');await pref('trainingFootwork','manual');
  await page.screenshot({path:out+'/01-settings-webgl.png'});
  await page.getByText('Touch controls',{exact:true}).tap();
  assert.equal(await page.getByText('Hold the left joystick; release to stop. Use the other thumb for shots.').isVisible(),true);
  await pref('cueSound','on');await pref('cueVolume',75);await action('preview-cue');
  await page.waitForFunction(()=>cueStarts.length>=1&&cueStarts[0].state==='running');
  await page.getByText('English is currently supported. Other languages are not available yet.').scrollIntoViewIfNeeded();
  assert.equal(await page.getByText('English is currently supported. Other languages are not available yet.').isVisible(),true);
  await page.screenshot({path:out+'/02-sound-language.png'});
  await action('use-lite');await page.waitForFunction(()=>window.ArenaCareer&&Arena.getGraphics().webgl===false);
  await page.waitForSelector('[data-performance]');assert.match(await page.locator('[data-performance]').textContent(),/Compatibility graphics/);
  assert.equal(await page.locator('[data-pref="camera"]').inputValue(),'tv');assert.equal(await page.locator('[data-pref="footwork"]').inputValue(),'assist');
  assert.equal(await page.locator('[data-pref="cueVolume"]').inputValue(),'75');
  // Synthetic, isolated fixture for all history categories, not match results.
  await page.evaluate(()=>{const e=ArenaCareerEngine,d=e.fresh();e.reward(d,{won:true,points:[21,13],matchId:'fixture-s'},{mode:'singles',source:'quick'});e.reward(d,{won:false,points:[12,21],matchId:'fixture-d'},{mode:'doubles',source:'quick'});e.reward(d,{won:true,points:[21,11],matchId:'fixture-c'},{mode:'singles',source:'cup'});e.reward(d,{practiceReturns:3,drillBest:2,matchId:'fixture-t'},{mode:'practice',source:'training',drill:'net'});e.save(d);});
  await page.reload();await page.waitForSelector('.ac-nav');await nav('profile');
  const rows=page.locator('.ac-history-row');
  assert.equal(await rows.count(),4);
  for(const [k,label] of [['singles','Quick · singles'],['doubles','Quick · doubles'],['cup','Cup · singles'],['practice','Net Craft']]){
   await pref('historyFilter',k);assert.equal(await rows.count(),1);assert.match(await rows.first().innerText(),new RegExp(label));
   assert.ok(await rows.locator('.ac-history-date').innerText());
  }
  await page.reload();await page.waitForSelector('.ac-nav');await nav('profile');assert.equal(await page.locator('[data-pref="historyFilter"]').inputValue(),'practice');
  await page.locator('.ac-history-row').scrollIntoViewIfNeeded();await page.screenshot({path:out+'/03-filtered-profile.png'});
  const prior=await state();
  await settings();await pref('cueSound','off');assert.equal(await page.locator('[data-action="preview-cue"]').isDisabled(),true);
  await nav('home');await pref('mode','singles');await pref('target',7);await action('start');
  await page.waitForFunction(()=>Arena.getStats().phase==='ready');assert.equal(await page.evaluate(()=>cueStarts.length),0);
  await page.locator('#pause').tap();await page.locator('#quit').tap();
  assert.deepEqual(await state(),prior);
  await settings();await pref('cueSound','on');await pref('cueVolume',50);
  await nav('home');await action('start');await page.waitForFunction(()=>cueStarts.length>=1);
  await page.locator('[data-mobile-shot=forehand]').tap();await page.waitForFunction(()=>Arena.getStats().points.some(x=>x>0),{},{timeout:45000});
  await page.waitForFunction(()=>cueStarts.length>=2);
  const actual=await page.evaluate(()=>({points:Arena.getStats().points,cues:cueStarts}));assert.equal(actual.cues[0].frequency,420);assert.equal(actual.cues[1].frequency,actual.points[1]>0?220:640);console.log('Actual local match audio API scheduling:',JSON.stringify(actual));
  await page.locator('#pause').tap();await page.locator('#quit').tap();
  await settings();await action('reset-prefs');assert.deepEqual(await state(),prior);
  assert.equal(await page.locator('[data-pref="cueSound"]').inputValue(),'off');
  assert.equal(await page.locator('[data-pref="graphics"]').inputValue(),'auto');
  await nav('profile');assert.equal(await page.locator('[data-pref="historyFilter"]').inputValue(),'all');assert.equal(await rows.count(),4);
  assert.deepEqual(errors,[]);
  console.log('REAL SETTINGS BROWSER PASS: actual WebGL FPS/scale, Lite switch, native cue scheduling/mute, history filters and progress-preserving reset.');
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);server.close();process.exitCode=1});
