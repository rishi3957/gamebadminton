/* Original indoor-tournament surface library. Deterministic material maps;
 * never bake stadium lights or player shadows into surface albedo. The arena
 * builds these only once, shares the generated textures and keeps the same
 * draw calls, geometry, UV layout and texture budgets across quality modes. */
import * as THREE from '../three.module.min.js';
const clamp=(n,a=0,b=255)=>Math.min(b,Math.max(a,n));
const mix=(a,b,t)=>a+(b-a)*t;
function generator(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function mapCanvas(w,h,fn,seed=139049){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h),random=generator(seed);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=(y*w+x)*4,v=fn(x,y,w,h,random());im.data[k]=clamp(v[0]);im.data[k+1]=clamp(v[1]);im.data[k+2]=clamp(v[2]);im.data[k+3]=255;}
 ctx.putImageData(im,0,0);return {canvas,ctx};
}
function texture(canvas,ani,color=true,repeat=null,name=''){
 const t=new THREE.CanvasTexture(canvas);t.name=name;t.colorSpace=color?THREE.SRGBColorSpace:THREE.NoColorSpace;t.anisotropy=ani;t.minFilter=THREE.LinearMipmapLinearFilter;
 if(repeat){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(...repeat);}return t;
}
// Smooth repeatable material fields. Interpolating a seeded random lattice
// removes visible trigonometric repetition and does not introduce new court
// markings. Repeated normal / apron motifs blend seamlessly at tile edges.
function field(nx,ny,seed){
 const random=generator(seed),values=Float32Array.from({length:nx*ny},()=>random()*2-1);
 return (u,v)=>{
  const px=u*nx,py=v*ny,ix=Math.floor(px),iy=Math.floor(py),wx=px-ix,wy=py-iy;
  const i=((ix%nx)+nx)%nx,j=((iy%ny)+ny)%ny,k=(i+1)%nx,l=(j+1)%ny;
  const tx=wx*wx*(3-2*wx),ty=wy*wy*(3-2*wy);
  return mix(mix(values[j*nx+i],values[j*nx+k],tx),mix(values[l*nx+i],values[l*nx+k],tx),ty);
 };
}
function textureNormal(ani,repeatX,repeatY,kind='pvc'){
 const n=128,height=new Float32Array(n*n),random=generator(9913);
 const broad=field(9,9,701),pebble=field(39,39,67),grain=field(62,7,991);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=x/n,v=y/n,r=random()-.5;
  if(kind==='wood'){
   const fine=Math.sin(2*Math.PI*(26*u+.16*Math.sin(2*Math.PI*v*3)+.08*Math.sin(2*Math.PI*v*7)));
   height[y*n+x]=.14*grain(u,v)+.065*fine+.04*r;
  }else if(kind==='apron'){
   const warp=Math.cos(2*Math.PI*27*u),weft=Math.cos(2*Math.PI*27*v);
   height[y*n+x]=.20*warp*weft+.075*broad(u,v)+.055*pebble(u,v)+.045*r;
  }else{
   // Dense embossed rounded PVC pebbles, irregular spacing and crest size.
   // Smooth correlation in the height field is more material-like than
   // injecting independent RGB normal noise.
   const p=pebble(u,v);
   height[y*n+x]=.22*p+.10*(p*p-.33)+.13*broad(u,v)+.055*grain(u,v)+.038*r;
  }
 }
 const get=(x,y)=>height[((y+n)%n)*n+(x+n)%n];
 const {canvas}=mapCanvas(n,n,(x,y)=>{
  const strength=kind==='pvc'?.93:.72;
  const dx=(get(x+1,y)-get(x-1,y))*strength,dy=(get(x,y+1)-get(x,y-1))*strength,l=Math.hypot(dx,dy,1);
  // Canvas Y increases downward; the tangent V axis increases upward.
  return [128-127*dx/l,128+127*dy/l,128+127/l];
 });
 return texture(canvas,ani,false,[repeatX,repeatY],kind+' material normal');
}
const hill=(u,v,x,y,sx,sy)=>Math.exp(-(((u-x)/sx)**2+((v-y)/sy)**2));
function wearField(u,v){
 // High-footfall recovery stances and landing zones on both halves. It is
 // gentle material wear, not a painted illumination or gameplay guide.
 return clamp(.58*hill(u,v,.38,.22,.20,.14)+.64*hill(u,v,.62,.78,.20,.14)+
  .30*hill(u,v,.65,.35,.24,.09)+.30*hill(u,v,.35,.65,.24,.09)+
  .19*hill(u,v,.5,.08,.30,.09)+.19*hill(u,v,.5,.92,.30,.09),0,1);
}
// Wear is continuous and changes over metres, not pixels. A small sampled
// field prevents twelve million repeated exp() calls at startup while
// preserving the correlation between colour and microsurface maps.
function sampledWear(){
 const n=64,m=128,data=new Float32Array((n+1)*(m+1));
 for(let y=0;y<=m;y++)for(let x=0;x<=n;x++)data[y*(n+1)+x]=wearField(x/n,y/m);
 return (u,v)=>{
  const x=u*n,y=v*m,i=Math.min(n-1,Math.floor(x)),j=Math.min(m-1,Math.floor(y)),a=x-i,b=y-j,k=j*(n+1)+i;
  return mix(mix(data[k],data[k+1],a),mix(data[k+n+1],data[k+n+2],a),b);
 };
}
export function createPremiumCourt(anisotropy=4){
 const ani=Math.max(1,Math.min(anisotropy,8)),wearAt=sampledWear();
 const seams=Float32Array.from({length:1024},(_,x)=>{const u=(x+.5)/1024,d=Math.min(Math.abs(u-1/3),Math.abs(u-2/3));return -.018*Math.exp(-((d/.00071)**2))+.006*Math.exp(-(((d-.0012)/.00065)**2));});
 const soft=field(7,13,23891),medium=field(127,257,533),fine=field(193,419,1637),roll=field(82,23,239);
 // Competition-grade green PVC mat: visible material detail from the
 // broadcast camera, fine fibres and slight rolled-panel variation close up.
 // Keep colour predominantly uniform and do not tint the real boundary lines.
 const {canvas:c,ctx}=mapCanvas(1024,2048,(x,y,w,h,r)=>{
  const u=(x+.5)/w,v=(y+.5)/h,a=soft(u,v),b=medium(u,v),f=fine(u,v),roller=roll(u,v),wear=wearAt(u,v),seam=seams[x];
  const panel=u<1/3?-.006:u>2/3?.003:0;
  const gain=1+.014*a+.019*b+.016*f+.007*roller+.016*(r-.5)+.028*wear+seam+panel;
  // Worn material is fractionally warmer and more desaturated, not white.
  return [24*gain+1.8*wear,106*gain+.35*a,81*gain-.7*wear];
 });
 // Dispersed, hair-thin curved shoe marks and light drag abrasions. Their
 // opacity remains minute: no visible training marks, false court lines or
 // theatrical scratches. Use the same spatial wear field as roughness.
 const rand=generator(601);
 for(let i=0;i<1850;i++){
  const u=.035+.93*rand(),v=.025+.95*rand(),wear=wearAt(u,v);if(rand()>.25+.67*wear)continue;
  const cx=u*1024,cy=v*2048,len=1.7+rand()*11.3,angle=rand()*Math.PI*2,dx=Math.cos(angle)*len,dy=Math.sin(angle)*len*.88,bend=(rand()-.5)*3;
  const dark=rand()>.30;
  ctx.strokeStyle=dark?'rgba(9,35,26,0.046)':'rgba(184,209,196,0.032)';ctx.lineWidth=.38+rand()*.65;ctx.lineCap='round';
  ctx.beginPath();ctx.moveTo(cx,cy);ctx.quadraticCurveTo(cx+dx*.52-dy*.16*bend,cy+dy*.52+dx*.16*bend,cx+dx,cy+dy);ctx.stroke();
 }
 // The same seeded material fields and wear envelope control microsurface
 // response. New PVC is satin-matte; repeatedly polished areas are a little
 // smoother. No metallic response, no painted reflection spots.
 const {canvas:rough}=mapCanvas(512,1024,(x,y,w,h,r)=>{
  const u=(x+.5)/w,v=(y+.5)/h,wear=wearAt(u,v);
  const value=218+4*soft(u,v)+6*medium(u,v)+6*fine(u,v)+(r-.5)*8-18*wear;return [value,value,value];
 });
 const court=texture(c,ani,true,null,'Tournament PVC albedo'),courtNormal=textureNormal(ani,22,46),courtRoughness=texture(rough,ani,false,null,'Tournament PVC microsurface');
 // Shock-absorbing synthetic track surround. Neutral albedo is multiplied
 // by the arena's navy palette; little yarn overlaps catch light naturally.
 const apronNoise=field(24,24,31),apronFiber=field(63,13,47);
 const {canvas:surround}=mapCanvas(256,256,(x,y,w,h,r)=>{
  const u=x/w,v=y/h,warp=Math.cos(2*Math.PI*31*u),weft=Math.cos(2*Math.PI*31*v);
  const g=.96+(r-.5)*.024+.014*warp*weft+.022*apronNoise(u,v)+.012*apronFiber(u,v);
  return [224*g,231*g,237*g];
 });
 // Engineered maple beneath the mat. Properly staggered board ends and
 // individually shaded planks, with fine irregular longitudinal grain plus
 // rounded join shoulders. Keep the same tile size/world-space UVs so
 // separately batched apron slabs meet without jumps.
 const timberCloud=field(41,8,929),timberFine=field(127,13,451);
 const {canvas:wood}=mapCanvas(512,512,(x,y,w,h,r)=>{
  const col=Math.floor(x/32),u=x/32-col,offset=(col*101+57)%128,row=((Math.floor((y+offset)/128)%4)+4)%4,v=((y+offset)%128)/128;
  const key=((col*83+row*53+17)%31)/31,xx=x/w,yy=y/h;
  const grain=Math.sin(x*.57+2.1*Math.sin(y*.019+key*6))* .012+Math.sin(x*1.61+.9*Math.sin(y*.038+key*3))*.009;
  const seam=Math.min(u,1-u),end=Math.min(v,1-v);
  const join=-.105*Math.exp(-((seam/.029)**2))-.065*Math.exp(-((end/.014)**2));
  const bevel=.027*Math.exp(-(((seam-.045)/.020)**2)),g=.96+(key-.5)*.13+grain+.034*timberCloud(xx,yy)+.014*timberFine(xx,yy)+(r-.5)*.017+join+bevel;
  return [195*g,167*g,133*g];
 });
 // Thin painted line speckling only at a close-up. The albedo stays
 // bright, even and legible under dark/bright lighting profiles.
 const paint=field(18,18,71);
 const {canvas:line}=mapCanvas(64,64,(x,y,w,h,r)=>{
  const k=242+paint(x/w,y/h)*1.5+(r-.5)*2.2;return [k+4,k+6,k];
 });
 return {court,courtNormal,courtRoughness,outer:texture(surround,ani,true,[1,1],'Synthetic apron albedo'),outerNormal:textureNormal(ani,9,9,'apron'),walk:texture(wood,ani,true,[1,1],'Maple plank albedo'),walkNormal:textureNormal(ani,6,6,'wood'),line:texture(line,ani,true,null,'Court line paint')};
}
// Original stadium reflection rig for the selected court and metal
// materials only. Soft rectangular ceiling luminaires, dark roof, subtle
// cool/neutral walls. No global environment, scene meshes or postprocess.
export function createStadiumReflection(){
 const {canvas}=mapCanvas(256,128,(x,y,w,h)=>{
  const u=(x+.5)/w,v=(y+.5)/h,ceiling=Math.max(0,1-v*2);
  const ambient=25+12*ceiling+8*Math.exp(-(((v-.53)/.15)**2));
  let panel=0;
  for(const p of [.08,.24,.40,.58,.74,.90]){
   const dx=Math.min(Math.abs(u-p),1-Math.abs(u-p));
   // Squared soft rectangle approximates a long panel with diffused edges.
   panel+=Math.exp(-((dx/.028)**4+((v-.20)/.047)**4));
   panel+=.27*Math.exp(-((dx/.051)**2+((v-.20)/.079)**2));
  }
  const rail=.14*Math.exp(-(((v-.43)/.022)**2)),gain=Math.min(1,panel)*178+rail*59;
  return [ambient+gain*.98,ambient+gain*1.01,ambient+gain*1.04];
 });
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;t.name='ArenaProceduralStadiumReflection';return t;
}
