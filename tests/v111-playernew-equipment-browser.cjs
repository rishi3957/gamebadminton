const {chromium}=require('playwright'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const repo=path.resolve(__dirname,'..'),source=process.env.PLAYERNEW_GLB||'/tmp/v111-playernew-source.glb',out=process.env.ARENA_ARTIFACTS||'/tmp/v111-equipment-native';
fs.mkdirSync(out,{recursive:true});
const html='<!doctype html><html><body style="margin:0"><script type="module" src="/test.mjs"></script></body></html>';
const mod=`
import * as T from '/three.module.min.js';
import {GLTFLoader} from '/assets/vendor/GLTFLoader.js';
import {applyPlayerNewAppearance,createPlayerNewRacket} from '/assets/playernew-equipment.mjs';
const gltf=await new GLTFLoader().loadAsync('/source.glb'),model=gltf.scene;
const scene=new T.Scene();scene.background=new T.Color(0x283e4b);
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});r.setSize(980,920);r.toneMapping=T.ACESFilmicToneMapping;r.outputColorSpace=T.SRGBColorSpace;document.body.appendChild(r.domElement);
scene.add(new T.HemisphereLight(0xfff5eb,0x52687c,2.5));
const key=new T.DirectionalLight(0xffffff,2.6);key.position.set(-3,4,6);scene.add(key);
const fill=new T.DirectionalLight(0xb0f0fc,1.7);fill.position.set(3,3,-5);scene.add(fill);
// The exporter has a scaled armature node; GLTFLoader skin transform yields its
// actual shape in world coordinates. Fit an orthographic camera to actual bounds.
scene.add(model);
const racket=createPlayerNewRacket();scene.add(racket);const viz={model,racket};applyPlayerNewAppearance(viz);
const mesh=viz.playerNewAppearance.meshes[0].mesh;
const box=new T.Box3().setFromObject(model,true),size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3());
// Use separate racket view alongside athlete. Normalize visual layout to source
// body size rather than changing skeleton or mesh positions.
racket.position.set(center.x+size.y*.43,center.y-size.y*.29,center.z+.1);racket.scale.setScalar(size.y/1.8995*.83);
const maxY=Math.max(box.max.y,racket.position.y+.79*racket.scale.y),minY=Math.min(box.min.y,racket.position.y-.05*racket.scale.y);
const cy=(maxY+minY)/2,extent=(maxY-minY)*.60;
const cam=new T.OrthographicCamera(-extent*980/920,extent*980/920,extent,-extent,.001,200);
cam.position.set(center.x+size.y*.19,cy,center.z+Math.max(5,size.y*3));
cam.lookAt(center.x+size.y*.19,cy,center.z);r.render(scene,cam);
window.qa={vertexCount:viz.playerNewAppearance.vertexCount,meshCount:viz.playerNewAppearance.meshCount,size:size.toArray(),color:mesh.geometry.attributes.color.count,png:r.domElement.toDataURL(),capture(palette){applyPlayerNewAppearance(viz,palette);r.render(scene,cam);return r.domElement.toDataURL()}};
`;
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost'),p=url.pathname;if(p==='/')return res.writeHead(200,{'Content-Type':'text/html'}).end(html);if(p==='/test.mjs')return res.writeHead(200,{'Content-Type':'application/javascript'}).end(mod);const f=p==='/source.glb'?source:path.resolve(repo,'.'+p);try{const d=fs.readFileSync(f);res.writeHead(200,{'Content-Type':f.endsWith('.glb')?'model/gltf-binary':'application/javascript'}).end(d)}catch{res.writeHead(404).end()}});
const shot=(name,png)=>fs.writeFileSync(path.join(out,name),Buffer.from(png.split(',')[1],'base64'));
(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));const b=await chromium.launch({headless:true,executablePath:process.env.ARENA_CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=swiftshader','--in-process-gpu']});try{
const p=await b.newPage({viewport:{width:980,height:920}}),errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto('http://127.0.0.1:'+server.address().port);await p.waitForFunction(()=>window.qa,null,{timeout:60000});
const info=await p.evaluate(()=>({vertexCount:qa.vertexCount,meshCount:qa.meshCount,size:qa.size,color:qa.color}));assert.equal(info.color,141597);assert.equal(info.vertexCount,141597);assert.equal(info.meshCount,1);shot('default.png',await p.evaluate(()=>qa.png));shot('alternate.png',await p.evaluate(()=>qa.capture({shirt:'#a4415b',shorts:'#32313c',racket:'#be4260'})));assert.deepEqual(errors,[]);console.log('PLAYERNEW native equipment/appearance PASS',info);
}finally{await b.close();server.close();}})().catch(e=>{console.error(e);server.close();process.exitCode=1});
