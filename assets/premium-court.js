/* Original tournament PVC and walk-zone surfaces. No external photos or
 * reusable third-party art. All maps are generated once, with mip filtering
 * and a small tiled micro-normal rather than a heavy per-pixel effect. */
import * as THREE from '../three.module.min.js';
const clamp=(n,a=0,b=255)=>Math.min(b,Math.max(a,n));
function mapCanvas(w,h,fn){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;const ctx=canvas.getContext('2d'),im=ctx.createImageData(w,h);let s=139049;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){s=(Math.imul(s,1664525)+1013904223)>>>0;const k=(y*w+x)*4,v=fn(x,y,w,h,s/4294967296);im.data[k]=clamp(v[0]);im.data[k+1]=clamp(v[1]);im.data[k+2]=clamp(v[2]);im.data[k+3]=255;}ctx.putImageData(im,0,0);return {canvas,ctx};}
function colorTexture(canvas,ani){const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=ani;t.minFilter=THREE.LinearMipmapLinearFilter;return t;}
function textureNormal(ani,repeatX,repeatY){
 const n=128,height=new Float32Array(n*n);let s=9913;
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){s=(Math.imul(s,1664525)+1013904223)>>>0;const r=s/4294967296-.5;height[y*n+x]=.36*r+.18*Math.sin(x*Math.PI/2)*Math.sin(y*Math.PI/2)+.065*Math.sin(x*Math.PI/4+y*Math.PI/8);}
 const get=(x,y)=>height[((y+n)%n)*n+(x+n)%n];
 const {canvas}=mapCanvas(n,n,(x,y)=>{const dx=(get(x+1,y)-get(x-1,y))*.42,dy=(get(x,y+1)-get(x,y-1))*.42,l=Math.hypot(dx,dy,1);return [128-127*dx/l,128-127*dy/l,128+127/l]});
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(repeatX,repeatY);t.anisotropy=ani;t.minFilter=THREE.LinearMipmapLinearFilter;return t;
}
export function createPremiumCourt(anisotropy=4){
 const ani=Math.max(1,Math.min(anisotropy,8));
 // Quiet, fine, rolled-map substrate. Broad original diffuse light pools
 // remain visible even on devices without the live shadow pass.
 const {canvas:c,ctx}=mapCanvas(1024,2048,(x,y,w,h,r)=>{
  const u=(x+.5)/w,v=(y+.5)/h,fall=(Math.abs(u-.5)*2)**3*.13+(Math.abs(v-.5)*2)**3*.10;
  const broad=.105*Math.exp(-((u-.5)**2*5+(v-.40)**2*6))+.045*Math.exp(-((u-.4)**2*20+(v-.82)**2*22));
  const rolled=Math.sin(v*150+u*8)*.006+Math.cos(u*102+v*6)*.004,grain=(r-.5)*.065;
  const seam=Math.min(Math.abs(u-.3333),Math.abs(u-.6667))<.00065?-.025:0;
  const gain=1+broad-fall+rolled+grain+seam;return [29*gain,105*gain,78*gain];
 });
 // Deliberately faint wear in the service and recovery zones, not painted
 // court lines. Layered shallow streaks read like sports-mat rubber marks.
 let seed=601;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 for(let i=0;i<1900;i++){const u=.10+.80*rand(),v=.05+.90*rand(),cx=u*1024,cy=v*2048,dx=2+rand()*12,dy=(rand()-.5)*6;if(Math.abs(u-.5)>.28&&rand()<.48)continue;
  ctx.strokeStyle=i%3?'rgba(11,37,29,0.078)':'rgba(177,203,184,0.042)';ctx.lineWidth=.5+rand()*.8;ctx.beginPath();ctx.moveTo(cx,cy);ctx.quadraticCurveTo(cx+dx*.55,cy+dy*.18,cx+dx,cy+dy);ctx.stroke();}
 const court=colorTexture(c,ani),courtNormal=textureNormal(ani,18,36);
 const {canvas:surround}=mapCanvas(256,256,(x,y,w,h,r)=>{const g=.965+(r-.5)*.038+.015*Math.cos(y*.28)+.006*Math.sin(x*.71+y*.16);return [222*g,225*g,227*g]});
 const {canvas:floor}=mapCanvas(512,512,(x,y,w,h,r)=>{const seam=(y%64===0?-.11:0)+(x%128===0?-.03:0),g=.98+(r-.5)*.055+seam+Math.sin(y*.11+Math.sin(x*.018)*4)*.018;return [219*g,219*g,219*g]});
 const outer=colorTexture(surround,ani),walk=colorTexture(floor,ani);outer.wrapS=outer.wrapT=THREE.RepeatWrapping;outer.repeat.set(2,2);walk.wrapS=walk.wrapT=THREE.RepeatWrapping;walk.repeat.set(5,5);
 return {court,courtNormal,outer,walk};
}
