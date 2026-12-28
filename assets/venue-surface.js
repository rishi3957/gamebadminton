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
  const seam=Math.min(Math.abs(u-.334),Math.abs(u-.666))<.0018?-10:0;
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
 const [surround]=field(256,512,937,(u,v,n,x,y)=>192+n*7+4*Math.sin(v*37)+4*Math.cos(u*11)-10*Math.pow(Math.abs(u-.50)*2,5)+(x%4===0&&y%4===0?3:0));
 const [rubber]=field(128,128,52,(u,v,n,x,y)=>178+n*10+8*Math.sin(x*1.53)*Math.sin(y*1.4));
 // Stippled wall and felt acoustic panel textures. Fine seams and matte
 // variation react to the existing venue diffuse pass rather than glowing.
 const [concrete]=field(256,256,19,(u,v,n)=>205+n*9+4*Math.sin(u*31+v*23)+6*Math.cos(v*53)-19*Math.pow(Math.abs(v-.5)*2,5));
 const [plaster]=field(256,256,291,(u,v,n)=>222+n*4+3*Math.sin(u*61+v*51)-14*Math.pow(Math.abs(v-.5)*2,4));
 const [acoustic]=field(128,128,333,(u,v,n,x,y)=>{
   const hole=(x%8-4)**2+(y%8-4)**2<3.4?-29:0;return 203+n*6+hole-13*Math.pow(Math.abs(v-.5)*2,4);
 });
 return {court:texture(court),surround:texture(surround),rubber:texture(rubber),concrete:texture(concrete),plaster:texture(plaster),acoustic:texture(acoustic)};
}
// Far audience silhouettes use closed, shaped geometry instead of a perfect
// sphere. These are designed from simple anonymous proportions, not scans.
// Radius profile is in metres and matches the previous bounding envelope.
export function spectatorHeadGeometry(segments=8){
 const profile=segments<=5?[[0,-.106],[.076,-.073],[.102,.014],[.088,.071],[0,.107]]:[
  [0,-.106],[.047,-.10],[.077,-.074],[.097,-.032],[.102,.015],
  [.094,.064],[.065,.095],[0,.107]
 ];return new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments);
}
export function spectatorBodyGeometry(segments=9){
 const profile=segments<=6?[[0,-.168],[.127,-.105],[.157,.047],[.167,.093],[0,.168]]:[
  [0,-.168],[.104,-.163],[.129,-.11],[.127,-.040],
  [.158,.048],[.167,.093],[.115,.136],[.052,.168],[0,.168]
 ];return new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments);
}
