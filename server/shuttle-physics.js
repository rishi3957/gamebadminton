/* Shared original quadratic-drag solver and landing/net rules. Numeric only: no DOM, renderer, Three.js or browser state. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const GRAVITY=9.81, DRAG=.225, PATH_RATE=120;
// Components are physically bounded (m/s) by the inverse solve and shot caps.
// Direct squared magnitudes are equivalent to hypot at this scale without
// the latter's expensive arbitrary-magnitude normalization in hot loops.
function integrate2D(u,w,y0,T,steps,save=false){
 let x=0,y=y0;const dt=T/steps,path=save?new Float32Array((steps+1)*2):null;
 if(path){path[0]=0;path[1]=y;}
 for(let i=1;i<=steps;i++){
   let speed=Math.sqrt(u*u+w*w),au=-DRAG*speed*u,aw=-GRAVITY-DRAG*speed*w;
   let um=u+au*dt*.5,wm=w+aw*dt*.5,sm=Math.sqrt(um*um+wm*wm);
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
// Integrate an actual forward-directed initial velocity through the same
// midpoint gravity + quadratic air drag, until the cork meets the floor.
// A uniform resample matches the ordinary flight sampler; ground time is
// interpolated from the physical final segment, not an invented target.
export function launchTrajectory(a,ux,uz,speed,downDegrees){
 const angle=downDegrees*Math.PI/180,initialU=speed*Math.cos(angle),initialW=-speed*Math.sin(angle),dt=1/PATH_RATE;
 let x=0,y=a.y,u=initialU,w=initialW;const raw=[0,y];let duration=0;
 for(let i=1;i<=PATH_RATE*5;i++){
  const mag=Math.sqrt(u*u+w*w),um=u-DRAG*mag*u*dt*.5,wm=w+(-GRAVITY-DRAG*mag*w)*dt*.5,sm=Math.sqrt(um*um+wm*wm),nx=x+um*dt,ny=y+wm*dt;
  if(ny<=.035){const ratio=clamp((y-.035)/Math.max(1e-9,y-ny),0,1);duration=(i-1+ratio)*dt;x+=ratio*(nx-x);y=.035;raw.push(x,y);break;}
  x=nx;y=ny;raw.push(x,y);u-=DRAG*sm*um*dt;w+=(-GRAVITY-DRAG*sm*wm)*dt;
 }
 if(!duration)return null;
 const steps=Math.max(32,Math.ceil(duration*PATH_RATE)),path=new Float32Array((steps+1)*2),last=raw.length/2-1;
 for(let i=0;i<=steps;i++){
  const time=duration*i/steps,q=time/dt,j=Math.min(last-1,Math.floor(q)),end=j+1===last?duration:(j+1)*dt,r=clamp((time-j*dt)/Math.max(1e-9,end-j*dt),0,1);
  path[i*2]=raw[j*2]+(raw[(j+1)*2]-raw[j*2])*r;path[i*2+1]=raw[j*2+1]+(raw[(j+1)*2+1]-raw[j*2+1])*r;
 }
 return {vx:initialU*ux,vy:initialW,vz:initialU*uz,path,steps,ux,uz,landing:{x:a.x+ux*x,y,z:a.z+uz*x},duration};
}
export const BACKHAND_SMASH_SPEED_RATIO=.875;
// Same intended forehand shot supplies the power/stamina/timing baseline.
// Clean steep alternatives are accepted only by the real net and court
// geometry. Weak, mistimed, or out-target shots never get that correction.
export function solveBackhandSmash(a,intended,duration,{mode='singles',clean=false,reference=null}={}){
 const fore=reference||solveTrajectory(a,intended,duration),speed=Math.hypot(fore.vx,fore.vy,fore.vz)*BACKHAND_SMASH_SPEED_RATIO,refAngle=-Math.atan2(fore.vy,Math.hypot(fore.vx,fore.vz))*180/Math.PI;
 const make=angle=>launchTrajectory(a,fore.ux,fore.uz,speed,angle),span=Math.hypot(intended.x-a.x,intended.z-a.z);
 const refFlight={a,b:fore.landing,...fore,duration},cross=netCrossingPosition(refFlight),refFault=!cross||cross.p.y<=1.55&&Math.abs(cross.p.x)<=3.19,refLegal=legalLandingPure(refFlight,mode)&&!refFault;
 // If the forehand baseline hits net, the slower backhand cannot be
 // magically lifted. Same downward launch angle (or steeper) is honest.
 if(refFault)return make(Math.max(refAngle,0))||{...fore,duration};
 if(clean&&refLegal){
  let best=null;
  for(let angle=25;angle>=15;angle-=1){const v=make(angle);if(!v)continue;const f={a,b:v.landing,...v},c=netCrossingPosition(f);if(!c||c.p.y<=1.57||!legalLandingPure(f,mode))continue;const err=Math.abs(Math.hypot(v.landing.x-a.x,v.landing.z-a.z)-span);if(!best||err<best.err)best={v,err};}
  if(best)return best.v;
  // A deep contact cannot always clear a 1.55 m net at 15 degrees.
  // Prefer the steepest *real legal* shallow attack to flattening the
  // hit merely to reproduce the original forehand's landing depth.
  // Keep the identical 87.5% impulse and intended lateral direction;
  // weak, overcharged and already-out shots never enter this branch.
  let shallow=null;
  for(let step=0;step<=30;step++){
   const angle=Math.max(0,14.75-step*.5),v=make(angle);if(!v)continue;
   const f={a,b:v.landing,...v},c=netCrossingPosition(f);
   if(c&&c.p.y>1.57&&legalLandingPure(f,mode)){shallow={v,angle};break;}
  }
  if(shallow){
   // Refine the safe boundary without tuning to a fabricated landing.
   let lo=shallow.angle,hi=Math.min(15,lo+.5),v=shallow.v;
   for(let i=0;i<5;i++){const angle=(lo+hi)/2,trial=make(angle);if(!trial)break;
    const f={a,b:trial.landing,...trial},c=netCrossingPosition(f);
    if(c&&c.p.y>1.57&&legalLandingPure(f,mode)){lo=angle;v=trial;}else hi=angle;
   }
   return v;
  }
 }
 // Retain intended depth (including overshoot) when the requested steep
 // path cannot clear the net. Find the real angle at the reduced impulse.
 let lo=0,hi=40,best=null;
 for(let i=0;i<13;i++){const angle=(lo+hi)/2,v=make(angle);if(!v)break;const dist=Math.hypot(v.landing.x-a.x,v.landing.z-a.z),error=Math.abs(dist-span);if(!best||error<best.error)best={v,error};if(dist>span)lo=angle;else hi=angle;}
 return best?.v||make(Math.max(0,refAngle))||{...fore,duration};
}
function sampleOriginalPosition(f,t){
 const q=clamp(t,0,1)*f.steps,i=Math.min(f.steps-1,Math.floor(q)),r=q-i;
 const d=f.path[i*2]+(f.path[(i+1)*2]-f.path[i*2])*r,y=f.path[i*2+1]+(f.path[(i+1)*2+1]-f.path[i*2+1])*r;
 return {x:f.a.x+f.ux*d,y,z:f.a.z+f.uz*d};
}
// A selected tape impact preserves the entire original launch-to-net path.
// Only the velocity impulse and the subsequent drag path differ. The
// normalized playback time follows the new actual ground-contact duration.
export const TAPE_GRAZE_CHANCE=.06,TAPE_GRAZE_HEIGHT=1.55,TAPE_GRAZE_MARGIN=.05;
const TAPE_POST_X=3.19,GROUND_Y=.035;
export function samplePosition(f,t){
 const g=f.tapeGraze;if(!g)return sampleOriginalPosition(f,t);
 const seconds=clamp(t,0,1)*f.duration;
 if(seconds<g.contactTime)return sampleOriginalPosition(f,seconds/g.originalDuration);
 const time=seconds-g.contactTime,path=g.postPath,last=path.length/4-1;
 if(time<=0)return {...g.contact};
 if(time>=path[last*4])return {x:path[last*4+1],y:path[last*4+2],z:path[last*4+3]};
 let lo=0,hi=last;while(hi-lo>1){const m=(lo+hi)>>1;if(path[m*4]<=time)lo=m;else hi=m;}
 const a=lo*4,b=hi*4,r=clamp((time-path[a])/Math.max(1e-9,path[b]-path[a]),0,1);
 return {x:path[a+1]+(path[b+1]-path[a+1])*r,y:path[a+2]+(path[b+2]-path[a+2])*r,z:path[a+3]+(path[b+3]-path[a+3])*r};
}
// Physical path tangent in m/s, including the one-sided impulse on the
// far side of the tape. The visual cork can align with this without any
// artificial tumble or reversing on a zero displacement.
export function velocityAtPosition(f,t,halfSpan=.012){
 const end=f.duration,now=clamp(t,0,1)*end,contact=f.tapeGraze?.contactTime;
 let a=Math.max(0,now-halfSpan),b=Math.min(end,now+halfSpan);
 if(Number.isFinite(contact)){if(now>=contact)a=Math.max(a,contact);else b=Math.min(b,contact);}
 if(b-a<1e-8)return {x:0,y:0,z:0};
 const p=samplePosition(f,a/end),q=samplePosition(f,b/end),d=b-a;
 return {x:(q.x-p.x)/d,y:(q.y-p.y)/d,z:(q.z-p.z)/d};
}
function integrateAfterTape(contact,velocity){
 // Same midpoint quadratic drag as solveTrajectory, in actual 3D rather
 // than the original straight horizontal plane. Interpolate exact landing.
 const dt=1/PATH_RATE,path=[0,contact.x,contact.y,contact.z];let t=0,x=contact.x,y=contact.y,z=contact.z,u=velocity.x,w=velocity.y,v=velocity.z;
 for(let i=0;i<PATH_RATE*4;i++){
  const speed=Math.sqrt(u*u+w*w+v*v),um=u-DRAG*speed*u*dt*.5,wm=w+(-GRAVITY-DRAG*speed*w)*dt*.5,vm=v-DRAG*speed*v*dt*.5,sm=Math.sqrt(um*um+wm*wm+vm*vm);
  const nx=x+um*dt,ny=y+wm*dt,nz=z+vm*dt;
  if(ny<=GROUND_Y){const fraction=clamp((y-GROUND_Y)/Math.max(1e-9,y-ny),0,1),landing={x:x+(nx-x)*fraction,y:GROUND_Y,z:z+(nz-z)*fraction},duration=t+dt*fraction;path.push(duration,landing.x,landing.y,landing.z);return {path:new Float64Array(path),duration,landing};}
  x=nx;y=ny;z=nz;t+=dt;path.push(t,x,y,z);
  u-=DRAG*sm*um*dt;w+=(-GRAVITY-DRAG*sm*wm)*dt;v-=DRAG*sm*vm*dt;
 }
 return null;
}
// Call exactly once as the real crossing is reached, before sampling the
// current browser/server flight tick. A null result is the original
// collision (or legal clear) and must continue through the normal rule.
// No RNG is consumed by serves, non-drop/drive shots or non-tape heights.
export function tryTapeGraze(f,random,cross=null){
 if(!f||f.serve||f.crossedNet||f.tapeGraze||!['drop','drive'].includes(f.shot)||typeof random!=='function'||!Number.isFinite(f.duration)||f.duration<=0)return null;
 cross=cross||netCrossingPosition(f);if(!cross)return null;
 const contactTime=cross.t*f.duration,c=cross.p;
 if(Number.isFinite(f.t)&&f.t+1e-7<contactTime||Math.abs(c.y-TAPE_GRAZE_HEIGHT)>TAPE_GRAZE_MARGIN+1e-7||Math.abs(c.x)>TAPE_POST_X)return null;
 const roll=random();if(!Number.isFinite(roll)||roll<0||roll>=TAPE_GRAZE_CHANCE)return null;
 const incoming=velocityAtPosition(f,cross.t),speed=Math.hypot(incoming.x,incoming.y,incoming.z);
 if(!Number.isFinite(speed)||Math.abs(incoming.z)<.05)return null;
 const rand=()=>{const n=random();return Number.isFinite(n)?clamp(n,0,1):.5;};
 // Lose most of the normal momentum; the tape can catch the feather skirt
 // and rebound, or deflect the cork/skirts laterally. Do not aim the new
 // velocity at a target: normal gravity/drag and court lines decide.
 const rebound=rand()<.18,zFactor=rebound?-(.08+.12*rand()):.10+.20*rand(),lateral=(rand()-.5)*Math.min(1.4,speed*.18);
 let outgoing={x:incoming.x*(.20+.18*rand())+lateral,y:clamp(incoming.y*.23-.10+(rand()-.5)*.48,-2.3,.38),z:clamp(incoming.z*zFactor,-4.5,4.5)};
 const afterSpeed=Math.hypot(outgoing.x,outgoing.y,outgoing.z),cap=speed*.55;if(afterSpeed>cap){const scale=cap/afterSpeed;outgoing={x:outgoing.x*scale,y:outgoing.y*scale,z:outgoing.z*scale};}
 const contact={x:c.x,y:c.y,z:0},post=integrateAfterTape(contact,outgoing);if(!post)return null;
 const duration=contactTime+post.duration;
 return {duration,b:post.landing,tapeGraze:{originalDuration:f.duration,contactTime,contact,incoming,outgoing,rebound,postPath:post.path,postDuration:post.duration}};
}
export function netCrossingPosition(f){
 if(f.tapeGraze)return {t:f.tapeGraze.contactTime/f.duration,p:{...f.tapeGraze.contact}};
 if(f.a.z*f.b.z>=0)return null;
 // The uncaught shuttle travels monotonically along a single horizontal
 // direction. Locate the adjacent drag samples straddling the net once.
 // Keep the existing 18-bit normalized-time precision for deterministic
 // replay/AI compatibility, without repeatedly constructing samples.
 const target=-f.a.z/f.uz,path=f.path,steps=f.steps;
 if(Number.isFinite(target)&&target>=0&&steps>=1&&path?.length>=(steps+1)*2&&target<=path[steps*2]+1e-5){
  let lo=0,hi=steps;
  while(hi-lo>1){const mid=(lo+hi)>>1;if(path[mid*2]<target)lo=mid;else hi=mid;}
  const a=lo*2,b=hi*2,r=clamp((target-path[a])/Math.max(1e-12,path[b]-path[a]),0,1);
  const exact=(lo+r)/steps,precision=1<<18,t=(Math.min(precision-1,Math.floor(exact*precision))+.5)/precision;
  return {t,p:sampleOriginalPosition(f,t)};
 }
 // Defensive compatibility for externally supplied/interpolated paths.
 let lo=0,hi=1;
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
