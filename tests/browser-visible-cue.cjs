/* Screen-guided WebGL UI regression: keyboard input uses screenshot pixels
 * and visible HUD text only, never Arena snapshot/position/timing telemetry.
 * Requires locally installed playwright and sharp; optional ARENA_CHROMIUM
 * and ARENA_ARTIFACTS. This is not human reaction-time or device QA. */
const {chromium}=require('playwright');
const fs=require('fs'),http=require('http'),path=require('path');
const assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),output=process.env.ARENA_ARTIFACTS||null;
if(output)fs.mkdirSync(output,{recursive:true});
async function capture(page,name){return page.screenshot(output?{path:path.join(output,name+'.png')}:{});}
(async()=>{const server=http.createServer((req,res)=>{const f=path.resolve(root,'.'+(new URL(req.url,'http://localhost').pathname==='/'?'/index.html':new URL(req.url,'http://localhost').pathname));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type',({'.js':'application/javascript','.css':'text/css','.html':'text/html','.glb':'model/gltf-binary'})[path.extname(f)]||'application/octet-stream');res.end(fs.readFileSync(f));}catch{res.writeHead(404).end();}});await new Promise(r=>server.listen(0,'127.0.0.1',r));
const launch={headless:true,args:['--enable-unsafe-swiftshader','--ignore-gpu-blocklist']};if(process.env.ARENA_CHROMIUM){launch.executablePath=process.env.ARENA_CHROMIUM;launch.args.push('--use-gl=angle','--use-angle=swiftshader','--no-sandbox','--in-process-gpu');}const browser=await chromium.launch(launch);
try{const page=await browser.newPage({viewport:{width:960,height:640},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')console.log('ERR',m.text())});await page.goto('http://127.0.0.1:'+server.address().port);
await page.locator('.ac-primary[data-action="start"]').waitFor({state:'visible',timeout:60000});await page.waitForFunction(()=>!document.querySelector('.ac-primary[data-action="start"]').disabled,null,{timeout:60000});await page.locator('[data-pref="camera"]').selectOption('high');await page.locator('[data-pref="graphics"]').selectOption('low');await page.locator('[data-drill="tutorial"]').click();
await page.waitForTimeout(200);await capture(page,'ready');assert.match(await page.locator('#assist').innerText(),/OFF/);
for(let i=0;i<8&&(await page.locator('#lessonTitle').innerText())==='Move on court';i++){const k=i%2?'a':'d';await page.keyboard.down(k);await page.waitForTimeout(240);await page.keyboard.up(k);}assert.notEqual(await page.locator('#lessonTitle').innerText(),'Move on court','manual movement completes first visible lesson step');
const sharp=require('sharp');
const state=()=>page.evaluate(()=>({text:document.querySelector('#timing').innerText,help:document.querySelector('#help').innerText,callout:document.querySelector('#callout').innerText,meter:document.querySelector('#shotGrade').innerText,returns:document.querySelector('#you').innerText,feeds:document.querySelector('#rival').innerText}));
async function visiblePositions(buf){const {data,info}=await sharp(buf).removeAlpha().raw().toBuffer({resolveWithObject:true}),skin=[],ring=[];for(let y=355;y<565;y++)for(let x=327;x<635;x++){const i=(y*info.width+x)*3,r=data[i],g=data[i+1],b=data[i+2];if(r>110&&r-g>15&&g-b>8)skin.push([x,y]);if(r>115&&g>120&&b<100&&Math.abs(r-g)<55)ring.push([x,y]);}if(skin.length<15||ring.length<10)return null;let px=skin.reduce((n,p)=>n+p[0],0)/skin.length,py=Math.max(...skin.map(p=>p[1]))+4;const clean=ring.filter(p=>Math.abs(p[0]-px)>18||p[1]>py-8);if(clean.length<9)return null;let mx=(Math.max(...clean.map(p=>p[0]))+Math.min(...clean.map(p=>p[0])))/2,my=(Math.max(...clean.map(p=>p[1]))+Math.min(...clean.map(p=>p[1])))/2;return {px,py,mx,my};}
let last='',turn=-1,departureFeed=-1,seenWait=false,hitTurns=new Set(),latePressed=false,success=false,moveCount=0,latest,waitCaptured=false;let transitions=[];const start=Date.now();

while(Date.now()-start<100000){let q=await state();if(q.text!==last){last=q.text;transitions.push(q.text);console.log(Date.now()-start,JSON.stringify(q));}
if(q.feeds!==String(turn)){turn=Number(q.feeds);seenWait=false;}
if(q.text==='RECEIVE'&&departureFeed!==turn&&moveCount===0){departureFeed=turn;await page.keyboard.down('d');await page.waitForTimeout(450);await page.keyboard.up('d');}
if(q.text==='IN POSITION'){seenWait=true;if(!waitCaptured){waitCaptured=true;await capture(page,'wait');}}
if(q.text==='MOVE TO RING'){
 const buf=await page.screenshot();latest=await visiblePositions(buf);
 if(latest){let keys=[];const dx=latest.mx-latest.px,dz=latest.my-latest.py;if(Math.abs(dx)>12)keys.push(dx>0?'d':'a');if(Math.abs(dz)>14)keys.push(dz>0?'s':'w');if(keys.length){moveCount++;console.log('VISIBLE PIXELS',latest,keys);for(const k of keys)await page.keyboard.down(k);await page.waitForTimeout(Math.min(350,Math.max(90,Math.max(Math.abs(dx),Math.abs(dz))*3)));for(const k of keys)await page.keyboard.up(k);}}
}
if(q.text==='HIT NOW!'&&!hitTurns.has(turn)&&!success){hitTurns.add(turn);await page.keyboard.press('k');console.log('PRESS K FROM VISIBLE HIT NOW',turn,seenWait);await capture(page,'strike-'+turn);}
if(Number(q.returns)>0)success=true;
if(q.text==='TOO LATE'&&success&&!latePressed){if(q.meter!=='TOO LATE')throw new Error('Conflicting visible timing meter: '+JSON.stringify(q));latePressed=true;await page.keyboard.press('k');await capture(page,'late');console.log('LATE PRESS FROM VISIBLE TEXT',q);}
if(success&&latePressed&&moveCount>0&&transitions.includes('IN POSITION')&&q.text==='PRACTICE')break;
await page.waitForTimeout(25);}
const final=await state();console.log('CUE ONLY RESULT',JSON.stringify({transitions:[...new Set(transitions)],hitTurns:[...hitTurns],success,latePressed,moveCount,final}));assert.ok(transitions.includes('IN POSITION'),'blue wait was observed');assert.ok(success&&latePressed&&moveCount>0,'visually steered hit and deliberate late press');assert.equal(final.returns,'1','late press must not award return');assert.deepEqual(errors,[]);
}finally{await browser.close();server.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
