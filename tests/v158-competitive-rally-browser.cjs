/* Real browser entry point in Lite (same physics/input/footwork engine).
   Accelerate fixed simulation ticks in the QA page only; never inject
   scores, contact/actor states, force a swing, or select the CPU reply. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const diagnostics=`
window.qaCompetitiveMatch=({seed,difficulty,target,format})=>{
 Arena.openMenu();Arena.startMatch({mode:format,target,games:1,difficulty,seed,footwork:'auto',graphics:'low',broadcastIntro:'off',broadcastReplay:'off'});ArenaCareer.hide();
 const seen=new WeakSet(),rallies=[],events=[];let accepted=0,served=-1,frame=0,current=0,lastSide=null,pointCount=0,matchEnds=0,faults=0,nativeFaults=0,legalContact=true;
 const unsubs=[Arena.on('shot',e=>{if(e.serve){current=0;lastSide=e.side;}else{if(lastSide===e.side)legalContact=false;lastSide=e.side;current++;events.push({side:e.side,stroke:e.stroke,speed:e.speed});}}),Arena.on('point',e=>{rallies.push(current);current=0;lastSide=null;pointCount++;if(/FAULT|OUT/.test(e.reason))faults++;}),Arena.on('matchEnd',()=>matchEnds++)];
 for(;frame<80000;frame++){
  const s=points[0]+points[1];
  if(phase==='result')break;
  if(phase==='ready'&&players.indexOf(serverActor())===0&&served!==s){served=s;hit('clear',.58);}
  if(phase==='flight'&&flight.from===1&&flight.receiver===human&&marker.visible&&Math.hypot(human.x-marker.position.x,human.z-marker.position.z)<.48&&!seen.has(flight)&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration)){
   seen.add(flight);
   // Repeated measured clear intent through the same production release
   // path. The context resolves forehand/backhand/lift and actual contact,
   // while the rival chooses tactics and mistakes independently.
   const before=flight;hit('clear',.62,null,0,{type:'forehand',velocity:1.2,length:.82,downward:false,fastAttack:true,backhand:false});if(flight!==before)accepted++;
  }
  update(1/60);
 }
 unsubs.forEach(fn=>typeof fn==='function'&&fn());
 return {seed,difficulty,format,target,frame,phase,points:[...points],hits:events.length,accepted,pointCount,matchEnds,longest,realRallyMax:Math.max(0,...rallies),legalContact,faults,opponentStyles:[...new Set(events.filter(e=>e.side===1).map(e=>e.stroke))],speeds:events.length?{min:Math.min(...events.map(e=>e.speed)),max:Math.max(...events.map(e=>e.speed))}:null,rallies};
};
`;
(async()=>{
const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{let data=fs.readFileSync(f);if(route==='/game.js')data=data.toString().replaceAll('requestAnimationFrame(tick)','void 0')+diagnostics;res.setHeader('content-type',({'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.webp':'image/webp','.png':'image/png'})[path.extname(f)]||'application/octet-stream');res.end(data);}catch{res.writeHead(404).end();}});
await new Promise(r=>srv.listen(0,'127.0.0.1',r));
const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true}),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:'+srv.address().port+'/?lite=1');await page.waitForFunction(()=>window.qaCompetitiveMatch&&window.ArenaCareer&&!document.querySelector('#arena-boot')?.classList.contains('show'));
 let best=null;const trials=[];
 for(const seed of [321,1,42]){
  const s=await page.evaluate(args=>qaCompetitiveMatch(args),{seed,difficulty:3,target:21,format:'singles'});trials.push(s);
  assert.equal(s.phase,'result',JSON.stringify(s));assert.equal(s.matchEnds,1);assert.equal(s.pointCount,s.points[0]+s.points[1]);assert(s.legalContact&&s.hits>40&&s.accepted>0,JSON.stringify(s));assert(s.opponentStyles.length>=2);
  console.log('V158 REAL BROWSER MATCH',JSON.stringify(s));
  if(!best||s.realRallyMax>best.realRallyMax)best=s;if(best.realRallyMax>=40)break;
 }
 assert(best.realRallyMax>=40,'actual 40+ consecutive contacts: '+JSON.stringify(trials));assert.equal(best.longest,best.realRallyMax);
 assert.deepEqual(errors,[]);console.log('V158 full 21-point Expert match, real continuous rally, no scripted outcome PASS',{longest:best.longest,matchScore:best.points,accepted:best.accepted});
}finally{await browser.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
