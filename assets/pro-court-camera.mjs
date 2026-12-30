/* Optional athlete-follow presentation. It follows court-space player
 * position, never controls movement, contact, scoring or replay clocks. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function proCourtCameraTarget({x=0,z=3.5,aspect=1.4,doubles=false,yaw=0,tilt=0,marker=null,shuttleY=0}={}){
 const narrow=aspect<.95,wide=aspect>1.55;
 const distance=(narrow?6.9:wide?6.25:6.55)+(doubles?.70:0)+Math.max(0,Math.abs(z)-4.0)*.14;
 const azimuth=clamp(yaw,-1.12,1.12),bias=marker?clamp((marker.x-x)*.28,-.72,.72):0,raised=marker?clamp((shuttleY-2.2)*.085,0,.25):0;
 const camX=x+Math.sin(azimuth)*distance,camZ=z+Math.cos(azimuth)*distance;
 const lookDistance=narrow?5.6:6.5;
 return {
  position:[camX,Math.max(.65,(narrow?3.55:3.35)+(doubles?.30:0)+tilt),camZ],
  target:[x-Math.sin(azimuth)*lookDistance+bias,clamp(.65+raised-tilt*.36,.12,2.9),z-Math.cos(azimuth)*lookDistance],
  fov:narrow?54:doubles?51:48
 };
}
