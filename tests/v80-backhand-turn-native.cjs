/* Real player drill inputs for both forehand and other backhand families.
 * Fixed-step test scheduling only; feeds, touch intent, contact, renderer
 * and scoring are stock production logic. No bone or contact injection. */
const {chromium}=require('playwright'),fs=require('node:fs'),http=require('node:http'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),out=process.env.ARENA_ARTIFACTS||'/tmp/v80-native-turns';
const mime={'.html':'text/html','.js':'application/javascript','.mjs':'application/javascript','.css':'text/css','.json':'application/json','.glb':'model/gltf-binary'};
const shoulderAngle=r=>{const dx=r.bones.RightUpperArm[0]-r.bones.LeftUpperArm[0],dz=r.bones.RightUpperArm[2]-r.bones.LeftUpperArm[2];return Math.atan2(-dx*Math.sin(r.yaw)-dz*Math.cos(r.yaw),dx*Math.cos(r.yaw)-dz*Math.sin(r.yaw))*180/Math.PI;};
const localX=(j,r)=>(j[0]-r.root[0])*Math.cos(r.yaw)-(j[2]-r.root[1])*Math.sin(r.yaw);
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const srv=http.createServer((req,res)=>{
  const route=new URL(req.url,'http://localhost').pathname,f=path.resolve(root,'.'+(route==='/'?'/index.html':route));if(!f.startsWith(root+path.sep))return res.writeHead(403).end();
  try{res.setHeader('content-type',mime[path.extname(f)]||'application/octet-stream');let body=fs.readFileSync(f);
   if(route==='/game.js'){const js=body.toString();assert.equal(js.split('requestAnimationFrame(tick)').length,3);body=js.replaceAll('requestAnimationFrame(tick)','void 0')+'\nwindow.v80Step=()=>advanceSimulation(1/60);';}res.end(body);
  }catch(e){res.writeHead(404).end();}
 });await new Promise(r=>srv.listen(0,'127.0.0.1',r));
 const b=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});
 try{
  const ctx=await b.newContext({viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true}),p=await ctx.newPage(),errors=[];
  p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+srv.address().port+'/?timingqa=1&contactqa=1&shotqa=1');
  await p.waitForFunction(()=>window.v80Step&&window.ArenaSwipeMode&&Arena.getGraphics().modelStatus==='ready',null,{timeout:90000});assert.equal(await p.evaluate(()=>Arena.getGraphics().webgl),true);
  await p.evaluate(()=>{ArenaSwipeMode.set('swipe');window.events=[];Arena.on('shot',e=>{if(e.side===0&&!e.serve)events.push(e)});});
  const cdp=await ctx.newCDPSession(p),send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
  const runUntil=async(test,max=600)=>p.evaluate(({test,max})=>{const check=new Function('return '+test);for(let i=0;i<max;i++){if(check())return i;v80Step();}return -1;},{test,max});
  const cases=[['clear','forehand',0,-62,'clear'],['clear','smash',0,62,'smash'],['drop','drop',46,-46,'drop'],['backhand','backhand',-62,0,'rearBackhand'],['backhandDrop','backhandDrop',46,-46,'rearBackhandDrop'],['backhandDrive','backhandDrive',62,0,'backhandDrive'],['backhandLift','backhand',-62,0,'backhandLift'],['backhandLift','backhandDrop',46,-46,'backhandLowDrop']];
  if(process.env.ARENA_ALL_SWINGS)cases.push(['lift','forehand',0,-62,'forehandLift'],['lowDrop','drop',46,-46,'forehandLowDrop'],['net','net',-46,-46,'net'],['drive','drive',62,0,'drive'],['forehand','forehand',0,-62,'forehand']);
  const results=[];
  for(const [drill,expected,dx,dy,visual] of cases){
   await p.evaluate(drill=>{Arena.openMenu();Arena.startMatch({mode:'practice',drill,footwork:'auto',difficulty:0,seed:42,target:7,graphics:'low',shotTraining:drill==='net'});Arena.resetShotQA();events.length=0;},drill);
   assert.ok(await runUntil('Arena.getTimingQA().current?.delta >= -.35 && Arena.getTimingQA().current?.delta < -.30')>=0,drill+' incoming');
   const start=await p.evaluate(()=>{const s=document.querySelector('#stage').getBoundingClientRect(),court=document.querySelector('#court');for(const fy of [.38,.44,.50,.56])for(const fx of [.50,.42,.58,.32,.68]){const x=s.left+s.width*fx,y=s.top+s.height*fy;if(document.elementFromPoint(x,y)===court)return {x,y,id:3};}return null;});
   assert.ok(start,drill+' court free');await send('touchStart',[start]);await send('touchMove',[{...start,x:start.x+dx,y:start.y+dy}]);
   assert.ok(await runUntil('Arena.getTimingQA().current?.delta >= -.045 && Arena.getTimingQA().current?.delta < .025')>=0,drill+' actual contact near');
   await send('touchEnd',[]);
   assert.ok(await runUntil('events.length>0',60)>=0,drill+' actual return');
   const data=await p.evaluate(()=>({shot:events[0],timing:Arena.getTimingQA().last,impact:Arena.getContactQA()[0].impacts.at(-1),rows:Arena.getShotQA().filter(r=>r.slot===0)}));
   assert.equal(data.shot.stroke,expected,drill+' correct physical stroke');assert.equal(data.impact.visualStroke,visual,drill+' correct native variant');
   const rows=data.rows.filter(r=>r.swingAge===0&&r.visualStroke===visual);
   assert.ok(rows.length>=4,drill+' actual preparation samples');
   const turns=rows.map(shoulderAngle),forehand=['forehand','smash','drop'].includes(expected),peak=forehand?Math.min(...turns):Math.max(...turns),loaded=rows[turns.indexOf(peak)];
   if(forehand){if(['clear','smash','drop'].includes(visual))assert.ok(peak<-15,'forehand uses negative loading yaw');}
   else if(/^backhand|^rearBackhand/.test(visual)){assert.ok(peak>5&&Math.min(...turns)>-5,drill+' positive backhand yaw without rightward load');assert.ok(localX(loaded.bones.RightLowerArm,loaded)<.16,drill+' elbow leads across stance');}
   assert.ok(data.impact.error<.018,drill+' native racket reaches physical target');
   const ribbon=data.rows.filter(r=>r.ribbon?.visible);
   assert.ok(ribbon.length>=2&&ribbon.every(r=>r.whip.progress>=.35&&r.whip.progress<=.60&&r.whip.peaks.hips!=null),drill+' every stroke has actual five-link ribbon only on acceleration');
   const face=data.impact.diagnostics?.face;assert.ok(face?.aim&&face.impulseProjection>.45,drill+' outgoing face alignment');
   if(['forehandLift','backhandLift','backhandLowDrop','net'].includes(visual)){const hit=rows.find(r=>r.swingMode==='contact'&&r.swingAge===0);assert.ok(hit?.reach?.name==='lunge'&&hit.reach.leadAnchor&&hit.bones.Hips[1]<.71,drill+' planted deep front-court support');assert.ok(Math.hypot(...hit.bones.RightFoot.map((v,i)=>v-hit.bones.LeftFoot[i]))>.4,drill+' distinct lead and trailing shoes');}
   const report={drill,stroke:data.shot.stroke,visual:data.impact.visualStroke,peak,ribbonSamples:ribbon.length,impactError:data.impact.error,localElbow:localX(loaded.bones.RightLowerArm,loaded),localHand:localX(loaded.bones.RightHand,loaded),samples:rows.length};
   results.push(report);console.log('V80 NATIVE TURN',JSON.stringify(report));
   fs.writeFileSync(path.join(out,drill+'-'+expected+'.json'),JSON.stringify(data.rows));
  }
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(results,null,2));assert.deepEqual(errors,[]);console.log('V80 ALL INPUT-DRIVEN NATIVE TURNS PASS',JSON.stringify(results));await ctx.close();
 }finally{await b.close();srv.close();}
})().catch(e=>{console.error(e);process.exitCode=1});
