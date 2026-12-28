/* Actual WebGL compact Action camera test. Run same fixture against baseline
 * via ARENA_ROOT + ARENA_BASELINE=1; no game state or marker is mocked. */
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {chromium}=require('playwright');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..')),baseline=process.env.ARENA_BASELINE==='1';
const out=process.env.MARKER_ARTIFACTS||'/tmp/arena-marker-camera';
fs.mkdirSync(out,{recursive:true});
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const server=http.createServer((req,res)=>{
 const f=path.resolve(root,'.'+new URL(req.url,'http://localhost').pathname.replace(/\/$/,'/index.html'));
 if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
 fs.readFile(f,(e,d)=>e?res.writeHead(404).end():res.writeHead(200,{'Content-Type':mime[path.extname(f)]||'application/octet-stream'}).end(d));
});
const scenarios=[[320,568,'defense',5],[320,568,'smash',5],[390,844,'defense',3],[844,390,'smash',3]];
(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const pkg=process.env.CHROMIUM_PACKAGE&&require(process.env.CHROMIUM_PACKAGE);
 const results=[];
 for(const [width,height,drill,feedCount] of scenarios){
  if(process.env.MARKER_SCENARIO&&process.env.MARKER_SCENARIO!==width+'-'+drill)continue;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(pkg?await pkg.executablePath():undefined),args:pkg?pkg.args:['--no-sandbox']});
  try{
   const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:1});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.goto('http://127.0.0.1:'+server.address().port+'/?profile=1');
   await page.waitForFunction(()=>Arena?.getGraphics().modelStatus==='ready',{},{timeout:45000});
   assert.equal(await page.evaluate(()=>Arena.getGraphics().webgl),true);
   await page.evaluate(drill=>{Arena.setGraphicsQuality('low');Arena.startMatch({mode:'practice',drill,footwork:'manual',camera:'action',difficulty:1,seed:5});},drill);
   await page.waitForFunction(()=>{const s=Arena.getSnapshot();return s.phase==='flight'&&s.flightFrom===1&&s.marker.visible;});
   await page.screenshot({path:path.join(out,width+'-'+drill+'.png')});
   const rows=await page.evaluate(async feedCount=>{
    const rows=[],start=performance.now();let last=-1;
    while(performance.now()-start<60000){
     const s=Arena.getSnapshot(),c=Arena.getCameraProfile(),f=Arena.getStats().practiceFeeds;
     if(s.tick!==last&&s.phase==='flight'&&s.flightFrom===1&&s.marker.visible&&c.marker){
      last=s.tick;const x=c.marker[0]*innerWidth,y=c.marker[1]*innerHeight,heading=document.querySelector('.shot-heading').getBoundingClientRect(),safe=heading.top-12;
      const controls=['#bhToggle','#jump','#touchLabel','#joystick','[data-mobile-shot="backhand"]','[data-mobile-shot="forehand"]','[data-mobile-shot="drop"]','[data-mobile-shot="net"]','[data-mobile-shot="drive"]','[data-mobile-shot="smash"]'].filter(sel=>{const e=document.querySelector(sel),r=e.getBoundingClientRect();return r.width&&r.height&&x>=r.left&&x<=r.right&&y>=r.top&&y<=r.bottom;});
      rows.push({feed:f,tick:s.tick,x,y,safe,controls,world:[s.marker.x,s.marker.z],pitch:c.compactMarkerPitch??null,fov:c.fov,head:c.head,feet:c.feet});
     }
     if(f>=feedCount&&s.phase!=='flight')break;
     await new Promise(requestAnimationFrame);
    }return rows;
   },feedCount);
   assert.ok(rows.length>15,'actual incoming sampled');
   const feeds=[...new Set(rows.map(r=>r.feed))],world=Object.fromEntries(feeds.map(f=>[f,rows.find(r=>r.feed===f).world]));
   const report={width,height,drill,rows:rows.length,feeds,world,belowSafe:rows.filter(r=>r.y>r.safe+1).length,overlap:rows.filter(r=>r.controls.length).length,minClearance:Math.min(...rows.map(r=>r.safe-r.y)),maxPitchDeg:Math.max(...rows.map(r=>(r.pitch||0)*180/Math.PI)),rangeY:[Math.min(...rows.map(r=>r.y)),Math.max(...rows.map(r=>r.y))],fov:[Math.min(...rows.map(r=>r.fov)),Math.max(...rows.map(r=>r.fov))]};
   console.log('COMPACT MARKER',JSON.stringify(report));results.push(report);fs.writeFileSync(path.join(out,width+'-'+drill+'-rows.json'),JSON.stringify(rows));
   assert.ok(feeds.length>=feedCount-1,'multiple real feeds sampled');
   if(!baseline&&width<=360){
    assert.equal(report.belowSafe,0,'marker center should remain above heading safety border');
    assert.equal(report.overlap,0,'marker center should not overlap shot controls');
    assert.ok(report.maxPitchDeg>0,'correction exercised');
    // Explicit zoom must bypass auto safe-zone pitch. Use the actual camera wheel
    // gesture; our correction must not modify user zoom.
    await page.waitForFunction(()=>{
     if(Arena.getGraphics().cameraZoom>1.02)return true;
     if(['flight','ready'].includes(Arena.getStats().phase))document.querySelector('#court').dispatchEvent(new WheelEvent('wheel',{deltaY:-180,bubbles:true,cancelable:true}));
     return Arena.getGraphics().cameraZoom>1.02;
    },{},{timeout:15000});
    assert.equal(await page.evaluate(()=>Arena.getCameraProfile().compactMarkerPitch),0);
    await page.locator('#centerCam').tap();assert.equal(await page.evaluate(()=>Arena.getGraphics().cameraZoom),1);
   }else if(!baseline){assert.ok(rows.every(r=>r.pitch===0),'noncompact negative control unchanged');}
   assert.deepEqual(errors,[]);
  }finally{await browser.close();}
 }
 fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(results,null,2));
 console.log(baseline?'BASELINE RESULTS':'COMPACT MARKER CAMERA PASS');
})().catch(e=>{console.error(e);process.exitCode=1;}).finally(()=>server.close());
