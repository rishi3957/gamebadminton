/* Renderer-independent visual gait/leg solver. No scoring or movement authority.
 * A stance foot stays in its world-space position until toe-off; the other
 * foot follows a smooth arc. Extreme displacement resets visual foot lock. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
export function visualFootTarget(previous,{x,z,yaw,vx,vz,side,dt,phase,ground=.075}){
 const speed=Math.hypot(vx,vz),moving=speed>.2,period=1/(1.4+speed*.21);
 const spread=.15+(Math.abs(vx)>.65?Math.min(.07,Math.abs(vx)*.012):0);
 const ahead=moving?Math.min(.46,speed*period*.35):0;
 const forward=speed>.001?{x:vx/speed,z:vz/speed}:{x:0,z:0};
 const rest={x:x+Math.cos(yaw)*side*spread,z:z-Math.sin(yaw)*side*spread,y:ground};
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
 if(swing){const q=(t-.48)/.52,k=smooth(q);position={x:lerp(from.x,target.x,k),z:lerp(from.z,target.z,k),y:ground+Math.sin(Math.PI*q)*Math.min(.19,.065+speed*.018)};}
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
 const rest={x:x+Math.cos(yaw)*side*.15,z:z-Math.sin(yaw)*side*.15,y:ground};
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
