/* Renderer-independent visual gait/leg solver. No scoring or movement authority.
 * A stance foot stays in its world-space position until toe-off; the other
 * foot follows a smooth arc. Extreme displacement resets visual foot lock. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
// Direction-specific badminton stance and chasse targets are original visual
// motion only. The body remains facing the net when sidestepping/backpedalling.
export function athleticStance({x,z,yaw,side,ground=.075,serving=false,split=0,lunge=0}){
 const spread=serving?.15:.22+Math.min(.064,Math.max(0,split)*.20);
 const stagger=serving?0:side*.055,rx=Math.cos(yaw),rz=-Math.sin(yaw),fx=-Math.sin(yaw),fz=-Math.cos(yaw);
 return {x:x+rx*side*spread+fx*stagger,z:z+rz*side*spread+fz*stagger,y:ground};
}
// The shipped athlete's exact armature link lengths are supplied by the
// renderer. Keep at most 9cm visual crouch reserve to preserve planted shoes
// without changing the lead/trail schedule or root movement.
export const MAX_PLANT_COMPRESSION=.09;
// Exact visible-leg compression uses actual upper-leg joints and fixed bone
// lengths. Lowering the pelvis into knee flexion preserves both sole targets
// instead of silently accepting an IK-clamped raised/sliding planted shoe.
export function visualPlantCompression(plants,{max=MAX_PLANT_COMPRESSION,margin=.008}={}){
 let needed=0;
 for(const {hip,ankle,length} of plants){if(!hip||!ankle||!Number.isFinite(length)||length<=margin)continue;
  const horizontal=Math.hypot(ankle.x-hip.x,ankle.z-hip.z),vertical=Math.max(0,hip.y-ankle.y);
  const maxVertical=Math.sqrt(Math.max(0,(length-margin)**2-horizontal*horizontal));
  needed=Math.max(needed,vertical-maxVertical);
 }
 return clamp(needed,0,max);
}
// Athletic locomotion: a visible stance shoe is immutable in world space.
// At running speed, shorten the weight-bearing interval and begin toe-off
// before reach is exhausted. Only a lifted foot may chase a new target.
// Stopping uses a real settling step, not dragging both soles into place.
function athleticStep(previous,input){
 const {x,z,yaw,vx,vz,side,dt,phase,ground=.075,lunge=0,otherFoot=null}=input,step=clamp(dt,0,.05);
 const speed=Math.hypot(vx,vz),moving=speed>.20,lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw),along=-vx*Math.sin(yaw)-vz*Math.cos(yaw),shuffle=moving&&Math.abs(lateral)/speed>.72,lead=side*lateral>0;
 const forward=moving?{x:vx/speed,z:vz/speed}:{x:0,z:0},rest=athleticStance(input);
 // Running/court chassé has a shorter stance at higher velocity. The
 // predicted landing is ahead of the *future* pelvis, not the current one.
 // In a lateral chassé the lead shoe must re-establish support before
 // the trailing shoe closes. Limit airborne root travel to an anatomical
 // support span (lead ~.45m, trailing close ~.54m). At manual speeds that
 // means a fast lead step, not a long two-legged hop. True sprint/other
 // directions retain the original gait timing.
 const closeSupport=shuffle&&speed<6.8;
 const duration=moving?(closeSupport?clamp(Math.min(.235-speed*.017,(lead?.45:.54)/speed),.085,.215):clamp(.235-speed*.017,.105,.215)):.17;
 const ahead=moving?clamp(speed*(shuffle?(lead?.075:.039):along<-.15?.045:.063),.05,.32):0;
 const predicted=remaining=>({x:rest.x+forward.x*(ahead+speed*remaining),z:rest.z+forward.z*(ahead+speed*remaining),y:ground});
 const fresh=()=>({phase,position:{...rest},from:{...rest},target:predicted(0),lastRoot:{x,z},swing:false,plantAge:phase*.21,swingAge:0,swingDuration:duration});
 // Legitimate point reset/teleport is distinct from ordinary running.
 if(!previous||dist(previous.lastRoot,{x,z})>1.05)return fresh();
 if(step===0)return {...previous,lastRoot:{x,z}};
 const p=previous.position,age=(previous.plantAge||0)+step,offset=dist(p,rest);
 if(previous.swing){
  const d=previous.swingDuration||duration,elapsed=Math.min(d,(previous.swingAge||0)+step),q=elapsed/d;
  // Adapt the destination only during swing; on reversal the already
  // lifted foot can land at the corrected position without dragging.
  const want=predicted(Math.max(0,d-elapsed)),a=1-Math.exp(-step*28);
  const target={x:lerp(previous.target.x,want.x,a),z:lerp(previous.target.z,want.z,a),y:ground};
  if(q>=1){return {phase:0,position:target,from:target,target,lastRoot:{x,z},swing:false,plantAge:0,swingAge:0,swingDuration:duration};}
  const k=smooth(q),lift=Math.sin(Math.PI*q)*(moving?Math.min(.17,shuffle?.061+speed*.014:.080+speed*.016):.065);
  const position={x:lerp(previous.from.x,target.x,k),z:lerp(previous.from.z,target.z,k),y:ground+lift};
  return {phase:.48+.52*q,position,from:previous.from,target,lastRoot:{x,z},swing:true,plantAge:0,swingAge:elapsed,swingDuration:d};
 }
 // A locked foot never changes X/Z or drifts while planted. Trigger
 // toe-off before the visible leg reaches full extension.
 const reach=moving?clamp(.33-speed*.018,.22,.32):.115;
 const period=moving?clamp(.27-speed*.025,.105,.24):Infinity;
 const readyToStep=moving?(offset>reach||age>period):(offset>.115&&age>.09);
 // Lead/trail scheduling avoids synchronized hops: the second foot waits
 // until its partner lands, except when the moving root would otherwise
 // overextend the leg. A sprint can have a brief natural aerial interval.
 const partnerAir=otherFoot?.swing===true;
 const partnerRemaining=Math.max(0,(otherFoot?.swingDuration||duration)-(otherFoot?.swingAge||0));
 // Preserve the short stagger while the support shoe is still in mid-air.
 // The .46m extreme offset is a genuine reach escape, not regular cadence;
 // otherwise the partner should be within about two fixed ticks of landing.
 const emergency=moving&&offset>.38&&(otherFoot?.swingAge||0)>.035&&(!closeSupport||partnerRemaining<=.034||offset>.46);
 const start=readyToStep&&(!partnerAir||emergency);
 if(start){const target=predicted(duration);return {phase:.48,position:{...p},from:{...p},target,lastRoot:{x,z},swing:true,plantAge:0,swingAge:0,swingDuration:duration};}
 return {phase:moving?Math.min(.47,age/period*.48):0,position:{x:p.x,z:p.z,y:ground},from:previous.from,target:previous.target,lastRoot:{x,z},swing:false,plantAge:age,swingAge:0,swingDuration:duration};
}
export function visualFootTarget(previous,{x,z,yaw,vx,vz,side,dt,phase,ground=.075,athletic=false,serving=false,split=0,lunge=0,otherFoot=null}){
 if(athletic)return athleticStep(previous,{x,z,yaw,vx,vz,side,dt,phase,ground,athletic,serving,split,lunge,otherFoot});
 const speed=Math.hypot(vx,vz),moving=speed>.2,lateral=vx*Math.cos(yaw)-vz*Math.sin(yaw),along=-vx*Math.sin(yaw)-vz*Math.cos(yaw);
 const sideShare=speed>.001?Math.abs(lateral)/speed:0,shuffle=athletic&&sideShare>.72;
 const period=1/(athletic?(shuffle?1.85:1.60)+speed*.25:1.4+speed*.21);
 const spread=.15+(Math.abs(vx)>.65?Math.min(.07,Math.abs(vx)*.012):0);
 const forward=speed>.001?{x:vx/speed,z:vz/speed}:{x:0,z:0};
 const rest=athletic?athleticStance({x,z,yaw,side,ground,serving,split,lunge}):{x:x+Math.cos(yaw)*side*spread,z:z-Math.sin(yaw)*side*spread,y:ground};
 // The leading foot reaches outward on a chasse; the trail follows instead
 // of taking an equally large crossing stride. Backwards steps stay short.
 const lead=side*lateral>0,stepFactor=shuffle?(lead?.46:.21):athletic&&along<-.15?.29:.36;
 const ahead=moving?Math.min(lead&&lunge>0?.52:.46,speed*period*(athletic?stepFactor:.35)):0;
 const goal={x:rest.x+forward.x*ahead,z:rest.z+forward.z*ahead,y:ground};
 const reset=!previous||dist(previous.position,rest)>.66||dist(previous.lastRoot,{x,z})>1.05;
 if(reset)return {phase,position:{...rest},from:{...rest},target:{...goal},lastRoot:{x,z},swing:false};
 if(!moving){
  // Settle gently into a comfortably planted ready stance without toe skating.
  const k=1-Math.exp(-Math.min(.05,dt)*11),p=previous.position;
  const position={x:lerp(p.x,rest.x,k),z:lerp(p.z,rest.z,k),y:lerp(p.y,ground,k)};
  return {phase,position,from:{...position},target:{...rest},lastRoot:{x,z},swing:false};
 }
 const t=(previous.phase+clamp(dt,0,.05)/period)%1, swing=t>=.48;
 let from=previous.from,target=previous.target,position=previous.position;
 if(swing&&!previous.swing){from={...position};target={...goal};}
 if(swing){const q=(t-.48)/.52,k=smooth(q);position={x:lerp(from.x,target.x,k),z:lerp(from.z,target.z,k),y:ground+Math.sin(Math.PI*q)*(athletic?Math.min(.16,shuffle?.044+speed*.009:.065+speed*.016):Math.min(.19,.065+speed*.018))};}
 else if(previous.swing){position={...target,y:ground};}
 // If a turning sprint outruns the visual foot, gently catch up before the
 // leg reaches its anatomical extension instead of stretching the skeleton.
 if(dist(position,rest)>.53){const q=.53/dist(position,rest);position={x:lerp(rest.x,position.x,q),z:lerp(rest.z,position.z,q),y:position.y};}
 return {phase:t,position,from,target,lastRoot:{x,z},swing};
}
// Equal-length two-bone IK. Bend plane is determined by the player-facing
// knee hint, never a world-space fixed knee direction.
export function solveBentLeg(hip,ankle,hint,length=.42){
 const vx=ankle.x-hip.x,vy=ankle.y-hip.y,vz=ankle.z-hip.z;
 const raw=Math.max(.00001,Math.hypot(vx,vy,vz)),distance=clamp(raw,.09,length*2-.005),dx=vx/raw,dy=vy/raw,dz=vz/raw;
 if(raw<.0001)return null;
 const project=hint.x*dx+hint.y*dy+hint.z*dz;
 let px=hint.x-project*dx,py=hint.y-project*dy,pz=hint.z-project*dz;
 const n=Math.hypot(px,py,pz);if(n<.0001)return null;px/=n;py/=n;pz/=n;
 const h=Math.sqrt(Math.max(0,length*length-(distance/2)**2));
 return {knee:{x:hip.x+dx*distance/2+px*h,y:hip.y+dy*distance/2+py*h,z:hip.z+dz*distance/2+pz*h},ankle:{x:hip.x+dx*distance,y:hip.y+dy*distance,z:hip.z+dz*distance}};
}

// Grounded strokes preserve the previous stance instead of resetting both
// feet to a canned animation each time contact starts. A lifted lead foot
// settles down; a moving/overextended athlete resumes ordinary gait.
export function visualStrokeFootTarget(previous, input){
 const {x,z,yaw,vx,vz,side,dt,phase,ground=.075}=input;
 const rest=input.athletic?athleticStance(input):{x:x+Math.cos(yaw)*side*.15,z:z-Math.sin(yaw)*side*.15,y:ground};
 if(!previous||Math.hypot(vx,vz)>.65||dist(previous.position,rest)>.47||dist(previous.lastRoot,{x,z})>.55)return visualFootTarget(previous,input);
 const p=previous.position,k=1-Math.exp(-clamp(dt,0,.05)*22);
 const position={x:p.x,z:p.z,y:lerp(p.y,ground,k)};
 return {phase:previous.phase??phase,position,from:{...position},target:{...position},lastRoot:{x,z},swing:false};
}
// Relative attention target in the athlete's own body frame. Bounded head
// motion avoids 180-degree flips when the shuttle passes behind the player.
export function visualGazeAngles(target, previous={yaw:0,pitch:0},dt=1/60){
 const horizontal=Math.max(.08,Math.hypot(target.x,target.z));
 const wantedYaw=clamp(-Math.atan2(target.x,-Math.min(-.08,target.z)), -.62,.62);
 const wantedPitch=clamp(Math.atan2(target.y,horizontal),-.30,.52);
 const alpha=1-Math.exp(-clamp(dt,0,.05)*11);
 return {yaw:lerp(previous.yaw,wantedYaw,alpha),pitch:lerp(previous.pitch,wantedPitch,alpha)};
}

// Unequal-length visual arm IK for the free hand holding the shuttle before
// service. The canonical serve point and game physics do not depend on this.
export function visualServeArm(shoulder,shuttle,hint,upper=.29,lower=.26,hand=.075){
 const vx=shuttle.x-shoulder.x,vy=shuttle.y-shoulder.y,vz=shuttle.z-shoulder.z,raw=Math.hypot(vx,vy,vz);if(raw<.0001)return null;
 const dx=vx/raw,dy=vy/raw,dz=vz/raw,d=clamp(raw-hand,Math.abs(upper-lower)+.008,upper+lower-.006);
 const projected=hint.x*dx+hint.y*dy+hint.z*dz;let hx=hint.x-dx*projected,hy=hint.y-dy*projected,hz=hint.z-dz*projected;
 const n=Math.hypot(hx,hy,hz);if(n<.0001)return null;hx/=n;hy/=n;hz/=n;
 const a=(upper*upper-lower*lower+d*d)/(2*d),b=Math.sqrt(Math.max(0,upper*upper-a*a));
 return {elbow:{x:shoulder.x+dx*a+hx*b,y:shoulder.y+dy*a+hy*b,z:shoulder.z+dz*a+hz*b},wrist:{x:shoulder.x+dx*d,y:shoulder.y+dy*d,z:shoulder.z+dz*d},reachLimited:raw-hand>d+.001};
}
