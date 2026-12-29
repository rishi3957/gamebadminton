// Pure, original render-camera and decisive-point envelope helpers.
// Camera-space z is negative in front of a Three.js perspective camera.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function cameraRetreat(points,{fov,aspect,safeX=.78,safeY=.78,near=.25}={}){
 if(!Number.isFinite(fov)||fov<=0||fov>=179||!Number.isFinite(aspect)||aspect<=0||safeX<=0||safeY<=0)return 0;
 const t=Math.tan(fov*Math.PI/360);let d=0;
 for(const p of points||[]){if(!p||![p.x,p.y,p.z].every(Number.isFinite))continue;
  const r=Number.isFinite(p.radius)?Math.max(0,p.radius):0;
  d=Math.max(d,p.z+(Math.abs(p.x)+r)/(t*aspect*safeX)+r,p.z+(Math.abs(p.y)+r)/(t*safeY)+r,p.z+near+r);
 }
 return d;
}
export function easeRetreat(old,required,dt,snap=false){
 const goal=Math.max(0,Number.isFinite(required)?required:0),before=Math.max(0,Number.isFinite(old)?old:0);
 return snap?goal:Math.max(goal,before*Math.exp(-4.5*clamp(dt||0,0,.2)));
}
export function highClearFov({height=0,lookAheadHeight=0,enabled=true}={}){
 if(!enabled)return 0;
 const h=clamp((Math.max(height,lookAheadHeight)-2.8)/2.6,0,1);
 return 3.8*h*h*(3-2*h);
}
export function heavySmashCue({shot,serve=false,side,speed=0,power=0,elapsed,enabled=true,reduced=false}={}){
 if(!enabled||reduced||serve||side!==0||shot!=='smash'||speed<220||power<.68||!Number.isFinite(elapsed)||elapsed<0||elapsed>=.16)return {zoom:1,pitch:0};
 const e=elapsed/.16,amp=clamp((speed-200)/100,0,.9),envelope=Math.sin(Math.PI*e);
 return {zoom:1+.025*amp*envelope,pitch:.0044*amp*envelope*Math.sin(2*Math.PI*e)};
}
export function winningOpportunity({points,side,target,isGameWon}={}){
 if(!Array.isArray(points)||points.length!==2||![0,1].includes(side)||typeof isGameWon!=='function')return false;
 const next=points.slice();next[side]++;
 return !isGameWon(points,side,target)&&isGameWon(next,side,target);
}
// Contact requires center within marker radius. Prove unreachable for every
// possible receiving actor even allowing their fastest legal motion and a
// safety margin. Never infer direct victory from an AI miss flag alone.
export function provablyUnreachable({receivers,marker,remaining,markerRadius=.60,margin=.12}={}){
 if(!Array.isArray(receivers)||!receivers.length||!marker||![marker.x,marker.z,remaining,markerRadius,margin].every(Number.isFinite)||remaining<0||markerRadius<0||margin<0)return false;
 return receivers.every(a=>a&&[a.x,a.z,a.maxSpeed].every(Number.isFinite)&&a.maxSpeed>=0&&Math.hypot(a.x-marker.x,a.z-marker.z)>a.maxSpeed*remaining+markerRadius+margin);
}
export function eligibleImpactSlowMotion({enabled=true,reduced=false,network=false,mode,side,serve=false,legal=false,netClear=false,opportunity=false,unreachable=false}={}){
 return !!(enabled&&!reduced&&!network&&mode==='singles'&&side===0&&!serve&&legal&&netClear&&opportunity&&unreachable);
}
// A 0.6s wall-clock envelope: split an RAF interval at exact boundary so
// slow rate does not leak into following gameplay. Only advance while active.
export function slowClockStep(remaining,dt,{active=true}={}){
 const left=clamp(Number.isFinite(remaining)?remaining:0,0,.60),wall=Math.max(0,Number.isFinite(dt)?dt:0);
 if(!active)return {remaining:0,simulation:wall,slowWall:0};
 const slowWall=Math.min(wall,left);
 return {remaining:Math.max(0,left-slowWall),simulation:wall-.75*slowWall,slowWall};
}
