/* Native Canvas material-map QA. Tests procedural determinism, existing
   upload budgets, color-space assignments, normal vectors and correlated wear. */
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http'),path=require('node:path');
const root=path.resolve(process.env.ARENA_ROOT||path.join(__dirname,'..'));
(async()=>{const srv=http.createServer((req,res)=>{const route=new URL(req.url,'http://localhost').pathname;if(route==='/'){return res.end('<!doctype html><html><body>Material map QA</body></html>');}const f=path.resolve(root,'.'+route);if(!f.startsWith(root+path.sep))return res.writeHead(403).end();try{res.setHeader('content-type','application/javascript');res.end(fs.readFileSync(f));}catch{return res.writeHead(404).end();}});await new Promise(r=>srv.listen(0,'127.0.0.1',r));const browser=await chromium.launch({executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--disable-webgl']});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto('http://127.0.0.1:'+srv.address().port+'/');
 const stats=await page.evaluate(async()=>{
  const [{createPremiumCourt,createStadiumReflection},THREE]=await Promise.all([import('/assets/premium-court.js'),import('/three.module.min.js')]);
  const start=performance.now(),maps=createPremiumCourt(20),reflection=createStadiumReflection(),elapsed=performance.now()-start;
  const summary={};
  for(const [k,t] of Object.entries({...maps,reflection})){
   const canvas=t.image,{width,height}=canvas,ctx=canvas.getContext('2d'),data=ctx.getImageData(0,0,width,height).data;
   let sums=[0,0,0],sumSq=[0,0,0],min=[255,255,255],max=[0,0,0],hash=2166136261,normalError=0;
   for(let i=0;i<data.length;i+=4){for(let c=0;c<3;c++){const n=data[i+c];sums[c]+=n;sumSq[c]+=n*n;min[c]=Math.min(min[c],n);max[c]=Math.max(max[c],n);hash=Math.imul(hash^n,16777619)>>>0;}if(k.endsWith('Normal')){normalError=Math.max(normalError,Math.abs(Math.hypot((data[i]-128)/127,(data[i+1]-128)/127,(data[i+2]-128)/127)-1));}}
   const n=data.length/4,mean=sums.map(v=>v/n),sd=sumSq.map((v,c)=>Math.sqrt(v/n-mean[c]*mean[c]));
   const at=(u,v)=>data[(Math.floor(v*height)*width+Math.floor(u*width))*4];
   summary[k]={width,height,mean,sd,min,max,hash,normalError,color:t.colorSpace,repeat:t.repeat.toArray(),anisotropy:t.anisotropy,mipmap:t.minFilter===THREE.LinearMipmapLinearFilter,sampled:[at(.38,.22),at(.05,.49),at(.62,.78),at(.95,.51)]};
  }
  const second=createPremiumCourt(20);
  const deterministic=Object.keys(maps).every(k=>{const t=second[k],d=t.image.getContext('2d').getImageData(0,0,t.image.width,t.image.height).data;let hash=2166136261;for(let i=0;i<d.length;i+=4)for(let c=0;c<3;c++)hash=Math.imul(hash^d[i+c],16777619)>>>0;return hash===summary[k].hash;});
  for(const t of [...Object.values(maps),...Object.values(second),reflection])t.dispose();return {elapsed,summary,deterministic};
 });
 const expected={court:[1024,2048],courtNormal:[128,128],courtRoughness:[512,1024],outer:[256,256],outerNormal:[128,128],walk:[512,512],walkNormal:[128,128],line:[64,64],reflection:[256,128]};
 for(const [key,[w,h]] of Object.entries(expected)){const a=stats.summary[key];assert.equal(a.width,w);assert.equal(a.height,h);assert.equal(a.color,key.endsWith('Normal')||key==='courtRoughness'?'':'srgb');if(key.endsWith('Normal')){assert.ok(a.normalError<.016);assert.ok(a.sd[0]>2&&a.sd[1]>2);assert.ok(a.min[2]>215);}if(key!=='reflection'){assert.equal(a.anisotropy,8);assert.ok(a.mipmap);}}
 assert.deepEqual(stats.summary.courtNormal.repeat,[22,46]);assert.deepEqual(stats.summary.outerNormal.repeat,[9,9]);assert.deepEqual(stats.summary.walkNormal.repeat,[6,6]);assert.ok(stats.deterministic);assert.deepEqual(errors,[]);
 if(!process.env.ARENA_BASELINE){
  const c=stats.summary.court;assert.ok(c.mean[1]>95&&c.mean[1]<115&&c.sd[1]>.7&&c.sd[1]<4,'subtle green without fake light pools');
  assert.ok(c.min[1]>80&&c.max[1]<130,'no false boundary marks');
  const r=stats.summary.courtRoughness;assert.ok(r.mean[0]>200&&r.sd[0]>2&&r.sd[0]<14,'satin-matte micro-roughness');
  assert.ok((r.sampled[0]+r.sampled[2])/2<(r.sampled[1]+r.sampled[3])/2,'used recovery areas more polished');
  assert.ok(stats.summary.line.min[0]>236&&stats.summary.line.sd[0]<3,'thin bright line');
 }
 console.log('V126 MATERIAL MAP QA PASS',JSON.stringify(stats));
 } finally{await browser.close();srv.close();}})().catch(e=>{console.error(e);process.exitCode=1;});
