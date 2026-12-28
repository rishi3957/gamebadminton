// Independently drawn stadium materials. No photography, external textures,
// or reference-game content. All patterns are deterministic and baked once.
// The court's actual dimensions/markings, shader, lighting and play are untouched.
import * as THREE from '../three.module.min.js';
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function texture(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t;}
function random(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function field(w,h,seed,shade){
 const c=canvas(w,h),x=c.getContext('2d'),im=x.createImageData(w,h),r=random(seed),p=im.data;
 for(let y=0;y<h;y++)for(let a=0;a<w;a++){
  const k=(y*w+a)*4,noise=(r()-.5)*2,s=shade((a+.5)/w,(y+.5)/h,noise,a,y);
  p[k]=clamp(s,0,255);p[k+1]=clamp(s,0,255);p[k+2]=clamp(s,0,255);p[k+3]=255;
 }x.putImageData(im,0,0);return [c,x];
}
export function stadiumSurfaces(){
 // Matte rolled PVC: strongly lit centre, darkened outer edges, very subtle
 // grain, longitudinal join lines and irregular shoe wear, all monochrome
 // modulation so the real court colour remains a single material.
 const [court,ctx]=field(512,1024,721,(u,v,n,x,y)=>{
  const edge=Math.pow(Math.abs(u-.5)*2,3)*18+Math.pow(Math.abs(v-.5)*2,3)*16;
  const light=15*Math.exp(-((u-.5)**2*9+(v-.5)**2*7));
  const rolling=2.9*Math.sin(v*81+u*1.7)+1.2*Math.cos(u*147+v*8);
  const seam=Math.min(Math.abs(u-.334),Math.abs(u-.666))<.0018?-5:0;
  return 202+light-edge+rolling+n*4.1+(x%3===0&&y%3===0?2.5:0)+seam;
 });
 const r=random(318);
 for(let i=0;i<1700;i++){
  const u=.13+r()*.74,v=.05+r()*.90;
  // Most faint scuffs lie within the played surface; no painted extra lines.
  if(Math.abs(u-.5)>.34&&r()<.5)continue;
  const x=u*512,y=v*1024,dx=2+r()*7,dy=(r()-.5)*3.8;
  ctx.strokeStyle=i%3?'rgba(30,30,30,0.023)':'rgba(255,255,255,0.026)';
  ctx.lineWidth=.5+r()*.8;ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+dx*.5,y+dy*.8,x+dx,y+dy);ctx.stroke();
 }
 return {court:texture(court)};
}
