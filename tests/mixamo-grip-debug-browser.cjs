const assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),{chromium}=require('playwright');
const modulePath=path.resolve(__dirname,'../assets/mixamo-grip-debug.mjs');fs.mkdirSync('/tmp/v106-mixamo-debug',{recursive:true});
const html=`<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><body style="background:#294457;color:white">Locker preview<script type=module>
import {installMixamoGripDebug} from '/debug.mjs';
window.model={active:false,rx:.2,ry:-.75,rz:0,px:.01,py:.025,pz:-.07,skeleton:false};
window.gameEvents=0;document.addEventListener('keydown',()=>gameEvents++);document.addEventListener('pointerdown',()=>gameEvents++);
window.debug=installMixamoGripDebug({getState:()=>model,applyGrip:p=>{Object.assign(model,p);return true;},setSkeleton:s=>{model.skeleton=s;return true;},defaults:{rx:.2,ry:-.75,rz:0,px:.01,py:.025,pz:-.07}});
</script>`;
(async()=>{const server=http.createServer((req,res)=>{if(req.url==='/debug.mjs'){res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(modulePath));}else{res.setHeader('Content-Type','text/html');res.end(html);}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const browser=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox']});
 const errors=[];try{
 for(const query of ['','?rigdebug=1']){const ctx=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true}),p=await ctx.newPage();p.on('pageerror',e=>errors.push(e.message));
 await p.goto('http://127.0.0.1:'+server.address().port+'/'+query);await p.waitForFunction(()=>window.debug);
 const panel=p.locator('.mixamo-grip-debug');assert(!await panel.isVisible(),'inactive always hidden');
 await p.evaluate(()=>{model.active=true;debug.refresh();});
 if(!query){assert(!await panel.isVisible(),'active default hidden');await p.keyboard.press('Alt+g');}
 assert(await panel.isVisible(),'explicit opt-in visible');
 assert.equal(await panel.locator('[data-mgd-axis=rx]').inputValue(),'11.46');
 let n=await p.evaluate(()=>gameEvents);await panel.locator('[data-mgd-axis=rx]').fill('90');await panel.locator('[data-mgd-axis=rx]').press('Enter');assert(Math.abs(await p.evaluate(()=>model.rx)-Math.PI/2)<1e-10);
 await panel.locator('[data-mgd-axis=py]').fill('0.04');await panel.locator('[data-mgd-axis=py]').press('Enter');assert.equal(await p.evaluate(()=>model.py),.04);
 await panel.getByLabel('Show skeleton').check();assert(await p.evaluate(()=>model.skeleton));
 await panel.getByRole('button',{name:'Reset calibration'}).click();assert.equal(await p.evaluate(()=>model.rx),.2);assert.equal(await p.evaluate(()=>model.py),.025);assert(await p.evaluate(()=>model.skeleton),'reset preserves skeleton switch');
 assert.equal(await p.evaluate(()=>gameEvents),n,'panel controls do not bubble to game');
 const box=await panel.boundingBox();assert(box.x>=0&&box.x+box.width<=390&&box.y+box.height<=844);
 await p.screenshot({path:'/tmp/v106-mixamo-debug/panel'+(query?'query':'shortcut')+'.png'});
 await panel.getByRole('button',{name:'Close grip debug panel'}).click();assert(!await panel.isVisible());await p.evaluate(()=>document.body.focus());await p.keyboard.press('Alt+g');assert(await panel.isVisible());
 await p.evaluate(()=>{model.active=false;debug.refresh();});assert(!await panel.isVisible(),'switch away hides panel');
 await p.evaluate(()=>{model.active=true;debug.refresh();});assert(await panel.isVisible(),'switch back remains opt-in');
 await p.evaluate(()=>debug.dispose());assert.equal(await panel.count(),0);
 await ctx.close();console.log('Mixamo grip debug PASS',query||'shortcut');}
 assert.deepEqual(errors,[]);
 }finally{await browser.close();server.close();}
})().catch(e=>{console.error(e);process.exit(1)});
