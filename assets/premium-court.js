/* Original broadcast-grade sports surfaces. All maps are deterministic,
 * procedural and generated once; no reference-game textures, external art,
 * postprocess passes or changes to the court/physical geometry. */
import * as THREE from '../three.module.min.js';
const clamp=(n,a=0,b=255)=>Math.min(b,Math.max(a,n));
function mapCanvas(w,h,fn){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h);let s=139049;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){s=(Math.imul(s,1664525)+1013904223)>>>0;const k=(y*w+x)*4,v=fn(x,y,w,h,s/4294967296);im.data[k]=clamp(v[0]);im.data[k+1]=clamp(v[1]);im.data[k+2]=clamp(v[2]);im.data[k+3]=255;}ctx.putImageData(im,0,0);return {canvas,ctx};}
function texture(canvas,ani,color=true,repeat=null){const t=new THREE.CanvasTexture(canvas);t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=ani;t.minFilter=THREE.LinearMipmapLinearFilter;if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);}return t;}
function textureNormal(ani,repeatX,repeatY,kind='pvc'){
 const n=128,height=new Float32Array(n*n);let s=9913;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){s=(Math.imul(s,1664525)+1013904223)>>>0;const r=s/4294967296-.5;
  if(kind==='wood')height[y*n+x]=.21*r+.23*Math.sin(x*Math.PI/4+Math.sin(y*Math.PI/16)*2)+.08*Math.cos(x*Math.PI/2+y*Math.PI/32);
  else if(kind==='apron')height[y*n+x]=.29*r+.17*Math.cos(x*Math.PI/4)*Math.cos(y*Math.PI/4)+.055*Math.sin(x*Math.PI/2+y*Math.PI/4);
  else height[y*n+x]=.28*r+.23*Math.sin(x*Math.PI/2)*Math.sin(y*Math.PI/2)+.09*Math.sin(x*Math.PI/4+y*Math.PI/8)+.034*Math.cos(x*Math.PI/8-y*Math.PI/4);
 }
 const get=(x,y)=>height[((y+n)%n)*n+(x+n)%n];
 const {canvas}=mapCanvas(n,n,(x,y)=>{const dx=(get(x+1,y)-get(x-1,y))*.55,dy=(get(x,y+1)-get(x,y-1))*.55,l=Math.hypot(dx,dy,1);return [128-127*dx/l,128-127*dy/l,128+127/l]});
 return texture(canvas,ani,false,[repeatX,repeatY]);
}
const pools=(u,v)=>.045*Math.exp(-((u-.30)**2*18+(v-.18)**2*15))+.055*Math.exp(-((u-.70)**2*18+(v-.48)**2*16))+.052*Math.exp(-((u-.36)**2*14+(v-.79)**2*18));
export function createPremiumCourt(anisotropy=4){
 const ani=Math.max(1,Math.min(anisotropy,8));
 // Fine rolled PVC sport mat. Longitudinal panel joints remain faint enough
 // never to mimic a boundary; micro-surface and irregular shoe marks break
 // up specular light without making it glossy or wet.
 const {canvas:c,ctx}=mapCanvas(1024,2048,(x,y,w,h,r)=>{
  const u=(x+.5)/w,v=(y+.5)/h,fall=(Math.abs(u-.5)*2)**3*.11+(Math.abs(v-.5)*2)**3*.085;
  const broad=.064*Math.exp(-((u-.5)**2*6+(v-.5)**2*5))+pools(u,v),rolled=Math.sin(v*164+u*9)*.005+Math.cos(u*93+v*5)*.005,grain=(r-.5)*.042;
  // Broad diffuse overhead pools, and minute non-periodic mottling, baked
  // into the existing map. This is not a highlight pass or added texture.
  const mottling=.010*Math.sin(u*47+Math.cos(v*38)*1.7)+.013*Math.sin(v*65+Math.sin(u*31)*2)+.006*Math.cos(u*137-v*91);
  const join=Math.min(Math.abs(u-.333),Math.abs(u-.666)),seam=join<.0008?-.038:join<.0015?.013:0;
  const speck=(x%3===0&&y%3===0)?.018:0,gain=1+broad-fall+rolled+grain+mottling+seam+speck;return [22*gain,101*gain,77*gain];
 });
 let seed=601;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 // Faint court wear follows recovery zones, with two scales of shoe scuff.
 for(let i=0;i<2600;i++){const u=.08+.84*rand(),v=.05+.90*rand(),cx=u*1024,cy=v*2048,dx=2+rand()*17,dy=(rand()-.5)*7;if(Math.abs(u-.5)>.29&&rand()<.50)continue;
  ctx.strokeStyle=i%3?'rgba(9,28,24,0.077)':'rgba(191,215,204,0.043)';ctx.lineWidth=.40+rand()*1.1;ctx.beginPath();ctx.moveTo(cx,cy);ctx.quadraticCurveTo(cx+dx*.55,cy+dy*.20,cx+dx,cy+dy);ctx.stroke();}
 const {canvas:rough}=mapCanvas(512,1024,(x,y,w,h,r)=>{const u=x/w,v=y/h,wear=.04*Math.exp(-((u-.5)**2*10+(v-.5)**2*6));const k=195+(r-.5)*32+5*Math.sin(v*72+u*3)-wear*255;return [k,k,k];});
 const court=texture(c,ani),courtNormal=textureNormal(ani,22,46),courtRoughness=texture(rough,ani,false);
 // Deep navy shock-absorbing surround, with a subdued woven crossgrain.
 const {canvas:surround}=mapCanvas(256,256,(x,y,w,h,r)=>{const cross=.021*Math.cos(x*Math.PI/2)*Math.cos(y*Math.PI/2),g=.96+(r-.5)*.045+cross+.016*Math.sin(y*Math.PI/16);return [224*g,231*g,237*g]});
 // Engineered sports maple under the mat. Planks use staggered dark join
 // lines and individually shaded grain, with no high-contrast pattern near
 // the playable surface. World-space UVs in game.js join separate apron slabs.
 const {canvas:wood}=mapCanvas(512,512,(x,y,w,h,r)=>{
  const col=Math.floor(x/32),u=x/32-col,offset=(col*101+57)%128,row=Math.floor((y+offset)/128),v=((y+offset)%128)/128;
  const key=((col*83+row*53+17)%31)/31,grain=Math.sin(x*.42+Math.sin(y*.021)*1.8+key*7)*.023+Math.sin(x*1.61+Math.sin(y*.051)*.66)*.014+Math.sin(x*.12+y*.017)*.018;
  const edge=u<.023||u>.983?-.125:v<.009?-.09:0,bevel=u<.055&&u>.023?.045:0,g=.93+(key-.5)*.14+grain+(r-.5)*.037+edge+bevel;
  return [183*g,151*g,116*g];
 });
 const {canvas:line}=mapCanvas(64,64,(x,y,w,h,r)=>{const k=242+Math.sin(x*Math.PI/4)*1.1+(r-.5)*5;return [k+4,k+6,k];});
 return {court,courtNormal,courtRoughness,outer:texture(surround,ani,true,[1,1]),outerNormal:textureNormal(ani,9,9,'apron'),walk:texture(wood,ani,true,[1,1]),walkNormal:textureNormal(ani,6,6,'wood'),line:texture(line,ani,true)};
}
// Small procedural equirectangular light rig for physical reflections only.
// A muted room and soft overhead light strips give metal and satin PVC a
// believable stadium sheen. No scene.environment change (athletes, crowd and
// non-premium objects keep their authored illumination), no screen bloom.
export function createStadiumReflection(){
 const {canvas}=mapCanvas(256,128,(x,y,w,h)=>{
  const u=(x+.5)/w,v=(y+.5)/h,ceiling=Math.max(0,1-v*2),ambient=30+18*ceiling;
  let panel=0;for(const p of [.08,.24,.40,.58,.74,.90]){const dx=Math.min(Math.abs(u-p),1-Math.abs(u-p));panel+=Math.exp(-(dx*dx/.00085+(v-.20)**2/.0065));}
  const rails=.13*Math.exp(-((v-.43)**2)/.0009),gain=clamp(panel,0,1)*174+rails*96;return [ambient+gain*.97,ambient+gain*1.01,ambient+gain*1.05];
 });
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;t.name='ArenaProceduralStadiumReflection';return t;
}
