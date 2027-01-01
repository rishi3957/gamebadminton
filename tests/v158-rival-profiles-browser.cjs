// Actual Quick Play selector and full game tactical chooser. Identical
// seeded physical contact opportunities isolate style effects from luck.
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const fixture=`
window.qaRivalChoices=(id)=>{
 const counts={clear:0,drop:0,net:0,drive:0,smash:0};let n=0,smashTime=0;
 for(const seed of [1,2,3,4,5,6])for(const [x,y,z] of [[0,2.42,-3.5],[1.35,2.32,-4.4],[-.6,1.8,-3],[0,1.15,-1.3],[.8,1.6,-2.0],[1.2,1.95,-3.2]]){
  Arena.openMenu();Arena.startMatch({source:'quick',mode:'singles',target:7,difficulty:2,seed,rivalProfile:id,broadcastIntro:'off',broadcastReplay:'off',graphics:'low'});ArenaCareer.hide();
  cpu.x=x;cpu.z=z+.15;human.x=-.6;human.z=3.5;const ball=v(x,y,z);
  const c=tacticalShot(cpu,1,ball);counts[c.shot]++;if(c.shot==='smash')smashTime+=c.duration;n++;
 }
 return {counts,n,smashTime:counts.smash?smashTime/counts.smash:null};
};
window.qaRivalMatch=(id,mode)=>{
 Arena.openMenu();Arena.startMatch({mode,source:'quick',rivalProfile:id,target:7,difficulty:2,seed:42,footwork:'auto',broadcastIntro:'off',broadcastReplay:'off',graphics:'low'});ArenaCareer.hide();
 let hits=0,serve=-1,last=null;const shots={};const off=Arena.on('shot',e=>{if(e.side===1&&!e.serve){hits++;shots[e.stroke]=(shots[e.stroke]||0)+1;}});
 for(let i=0;i<16000&&phase!=='result'&&hits<18;i++){
  if(phase==='ready'&&humanServing()&&completedPoints!==serve){serve=completedPoints;hit('clear',.58);}
  if(phase==='flight'&&flight.from===1&&flight.receiver===human&&last!==flight&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration)&&strokeReady(human)){last=flight;hit(['clear','drop','drive','smash'][completedPoints%4],.58);}
  advanceSimulation(1/60);
 }
 off();return {id:Arena.getRivalProfile(),hits,shots,longest:longest,points:points.slice()};
};`;
(async()=>{const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let d=fs.readFileSync(f);if(route==='/game.js')d=d.toString().replaceAll('requestAnimationFrame(tick)','void 0')+fixture;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.json':'application/json','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(d);}catch{res.writeHead(404).end()}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
try{const page=await browser.newPage({viewport:{width:1100,height:720}});const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+srv.address().port+'/?lite=1');await page.waitForFunction(()=>window.qaRivalChoices&&window.ArenaCareer&&document.querySelector('[data-rival-profile=arjun]'));
assert.equal(await page.locator('[data-rival-profile]').count(),6);await page.locator('[data-rival-profile=arjun]').click();
assert.equal(await page.locator('[data-rival-profile=arjun]').getAttribute('aria-pressed'),'true');await page.locator('.ac-primary[data-action=start]').click();await page.waitForFunction(()=>Arena.getRivalProfile()==='arjun');
assert.equal(await page.evaluate(()=>Arena.getBroadcastOptions().opponent),'Arjun Rao');await page.evaluate(()=>Arena.openMenu());
const rows={};for(const id of ['balanced','arjun','ren','dimas','minjun','mira'])rows[id]=await page.evaluate(id=>qaRivalChoices(id),id);
console.log('V158 actual tactic distribution',JSON.stringify(rows));
assert(rows.arjun.counts.smash+rows.arjun.counts.drive>rows.balanced.counts.smash+rows.balanced.counts.drive&&rows.arjun.smashTime<rows.balanced.smashTime);
assert(rows.ren.counts.clear+rows.ren.counts.drop>rows.balanced.counts.clear+rows.balanced.counts.drop);
assert(rows.dimas.counts.net>rows.balanced.counts.net);
assert(rows.minjun.counts.drive>rows.balanced.counts.drive);
assert(rows.mira.counts.clear>rows.balanced.counts.clear);
for(const [mode,source] of [['singles','cup'],['practice','training']]){await page.evaluate(({mode,source})=>Arena.startMatch({mode,source,rivalProfile:'arjun',target:7,difficulty:2,broadcastIntro:'off',graphics:'low'}),{mode,source});assert.equal(await page.evaluate(()=>Arena.getRivalProfile()),'balanced');}
for(const [id,mode] of [['arjun','singles'],['ren','doubles']]){const r=await page.evaluate(({id,mode})=>qaRivalMatch(id,mode),{id,mode});assert.equal(r.id,id);assert(r.hits>3&&Object.keys(r.shots).length>1,JSON.stringify(r));console.log('V158 actual match profile',JSON.stringify(r));}
assert.deepEqual(errors,[]);console.log('V158 opponent selector and tactical profiles PASS');
}finally{await browser.close();srv.close()}})().catch(e=>{console.error(e);process.exitCode=1});
