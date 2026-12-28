/* Shared original quadratic-drag solver and landing/net rules. Numeric only: no DOM, renderer, Three.js or browser state. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const GRAVITY=9.81, DRAG=.225, PATH_RATE=120;
function integrate2D(u,w,y0,T,steps,save=false){
 let x=0,y=y0;const dt=T/steps,path=save?new Float32Array((steps+1)*2):null;
 if(path){path[0]=0;path[1]=y;}
 for(let i=1;i<=steps;i++){
   let speed=Math.hypot(u,w),au=-DRAG*speed*u,aw=-GRAVITY-DRAG*speed*w;
   let um=u+au*dt*.5,wm=w+aw*dt*.5,sm=Math.hypot(um,wm);
   x+=um*dt;y+=wm*dt;u-=DRAG*sm*um*dt;w+=(-GRAVITY-DRAG*sm*wm)*dt;
   if(path){path[i*2]=x;path[i*2+1]=y;}
 }
 return {x,y,path,u,w};
}
export function solveTrajectory(a,b,duration){
 const dx=b.x-a.x,dz=b.z-a.z,D=Math.max(.002,Math.hypot(dx,dz)),ux=dx/D,uz=dz/D,T=Math.max(.28,duration),steps=Math.max(32,Math.ceil(T*PATH_RATE));
 let u=Math.min(120,Math.expm1(DRAG*D)/(DRAG*T)),w=(b.y-a.y)/T+GRAVITY*T*.5;
 for(let i=0;i<8;i++){
  const r=integrate2D(u,w,a.y,T,steps),ex=r.x-D,ey=r.y-b.y;
  if(Math.hypot(ex,ey)<.009)break;
  const du=Math.max(.07,u*.006),dw=Math.max(.06,Math.abs(w)*.008),rx=integrate2D(u+du,w,a.y,T,steps),ry=integrate2D(u,w+dw,a.y,T,steps);
  const j00=(rx.x-r.x)/du,j01=(ry.x-r.x)/dw,j10=(rx.y-r.y)/du,j11=(ry.y-r.y)/dw,det=j00*j11-j01*j10;
  if(!Number.isFinite(det)||Math.abs(det)<1e-5)break;
  const dU=(ex*j11-ey*j01)/det,dW=(j00*ey-j10*ex)/det;
  u=clamp(u-clamp(dU,-u*.55,Math.max(2,u*.55)),.1,180);w=clamp(w-clamp(dW,-25,25),-75,100);
 }
 const result=integrate2D(u,w,a.y,T,steps,true);
 return {vx:u*ux,vz:u*uz,vy:w,path:result.path,steps,ux,uz,landing:{x:a.x+ux*result.x,y:result.y,z:a.z+uz*result.x}};
}
export function samplePosition(f,t){
 const q=clamp(t,0,1)*f.steps,i=Math.min(f.steps-1,Math.floor(q)),r=q-i;
 const d=f.path[i*2]+(f.path[(i+1)*2]-f.path[i*2])*r,y=f.path[i*2+1]+(f.path[(i+1)*2+1]-f.path[i*2+1])*r;
 return {x:f.a.x+f.ux*d,y,z:f.a.z+f.uz*d};
}
export function netCrossingPosition(f){
 if(f.a.z*f.b.z>=0)return null;let lo=0,hi=1;
 for(let i=0;i<18;i++){const mid=(lo+hi)*.5;if(samplePosition(f,mid).z*f.a.z>0)lo=mid;else hi=mid;}
 const t=(lo+hi)*.5;return {t,p:samplePosition(f,t)};
}
export function tuneTouchDurationPure(a,b,wanted,min=.52,max=1.50){
 let lo=min,hi=max;
 for(let i=0;i<6;i++){let mid=(lo+hi)*.5,vel=solveTrajectory(a,b,mid),cross=netCrossingPosition({a,b:vel.landing,...vel,duration:mid});if(!cross||cross.p.y<wanted)lo=mid;else hi=mid;}
 return (lo+hi)*.5;
}
// A playable shot must cross into the opposite half, not merely finish
// inside the absolute court dimensions. The drag path is straight in X/Z.
const failedToCrossNet=f=>f.a.z*f.b.z>=0;
export function landingFaultReason(f){return failedToCrossNet(f)?'NET FAULT':f.serve?'SERVICE FAULT':'OUT';}
export function legalLandingPure(f,mode){const x=Math.abs(f.b.x),z=Math.abs(f.b.z),width=mode==='doubles'?3.05:2.59;if(failedToCrossNet(f)||x>width+.022||z>6.70+.022)return false;
 if(f.serve){if(f.serviceLegal===false)return false;const serverX=f.a.x,opposite=(serverX>=0&&f.b.x<0)||(serverX<0&&f.b.x>=0);return opposite&&z>=1.98-.022&&z<=(mode==='doubles'?5.94:6.70)+.022;}
 return true;
}
