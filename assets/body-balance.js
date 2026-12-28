/* Original render-only grounded body balance. The source athlete's local
 * forward is +Z; its visual group is rotated PI into the court actor's -Z.
 * Positive X pitch bends the upright rig toward its physical forward.
 * This does not move the authoritative actor, change reach, or set feet. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=x=>Number.isFinite(x)?x:0;
const approach=(a,b,dt,rate)=>a+(b-a)*(1-Math.exp(-Math.max(0,dt)*rate));
export function sampleBodyBalance(previous,{dt=0,vx=0,vz=0,yaw=0,lean=.23,tilt=0,serving=false,preparing=0,swinging=false,impact=false,supportForward=0,supportSide=0,ankleLift=0}={}){
 dt=clamp(finite(dt),0,.10);vx=finite(vx);vz=finite(vz);yaw=finite(yaw);lean=clamp(finite(lean),-.14,.48);tilt=clamp(finite(tilt),-.24,.24);
 const speed=Math.hypot(vx,vz),right=[Math.cos(yaw),-Math.sin(yaw)],forward=[-Math.sin(yaw),-Math.cos(yaw)],project=(x,z,dir)=>x*dir[0]+z*dir[1];
 let ax=previous?.ax??0,az=previous?.az??0;
 if(dt>.001&&previous){let x=(vx-previous.vx)/dt,z=(vz-previous.vz)/dt,n=Math.hypot(x,z);if(n>24){x*=24/n;z*=24/n;}ax=approach(ax,x,dt,15);az=approach(az,z,dt,15);}
 const vf=project(vx,vz,forward),vs=project(vx,vz,right),af=project(ax,az,forward),as=project(ax,az,right);
 // Hip hinge leads the posture. Smaller distributed trunk offsets keep
 // the chest open rather than bending it into an exaggerated hunch.
 const velocityPitch=clamp(vf*.012,-.045,.080),accelPitch=clamp(af*.0045,-.055,.065);
 const hipPitch=clamp(lean*.55+velocityPitch+accelPitch,-.14,.32),spinePitch=lean*.24,chestPitch=lean*.12;
 const sideTilt=clamp(vs*.016+as*.004,-.14,.14);
 const stationary=1-clamp(speed/1.4,0,1),pelvisForward=clamp(.022+vf*.0055+af*.0016+clamp(supportForward,-.18,.18)*.16*stationary,-.027,.068),pelvisSide=clamp(vs*.0075+as*.0014+clamp(supportSide,-.18,.18)*.17*stationary,-.05,.05);
 // A ready athlete is flexed at the knees, not seated. Reserve extra
 // standing height only for slow uncommitted movement and taper into the
 // stroke window; existing anatomical planted-shoe solver remains final.
 // A calibrated raised ankle must not consume the intended neutral
 // stance height. Keep this small reserve only during uncommitted
 // receive/movement and taper it with the same real stroke preparation.
 const heightTarget=serving||swinging?0:(.014+.043*(1-clamp(speed/4.0,0,1))+clamp(finite(ankleLift),0,.053))*(1-clamp(preparing,0,1));
 const height=impact?0:previous?approach(previous.height??0,heightTarget,dt,14):heightTarget;
 return {state:{vx,vz,ax,az,height},hipPitch,spinePitch,chestPitch,hipRoll:sideTilt+tilt*.22,spineRoll:tilt*.28,chestRoll:tilt*.50,pelvisForward,pelvisSide,heightLift:height,localForward:vf,localSide:vs,accelForward:af,accelSide:as};
}
// Angles in the corrected athlete's +Z forward chest frame. A bounded neck
// and head share the gaze, without aiming the spine or altering contact.
export function chestGazeAngles(x,y,z,previous=null,dt=1/60){
 if(![x,y,z].every(Number.isFinite)||Math.hypot(x,y,z)<.02)return previous??{yaw:0,pitch:0};
 const horizontal=Math.hypot(x,z);
 // A nearly vertical shuttle has little meaningful horizontal direction;
 // avoid an arbitrary full side twist while bringing the eyes up. Allow
 // the neck/head to share a larger but bounded overhead extension.
 const yaw=clamp(Math.atan2(x,z),-.90,.90)*(y>0?clamp(horizontal/(y*.45),.35,1):1),pitch=clamp(-Math.atan2(y,Math.max(.04,horizontal)),-.88,.29),alpha=1-Math.exp(-clamp(finite(dt),.003,.1)*15);
 return previous?{yaw:previous.yaw+(yaw-previous.yaw)*alpha,pitch:previous.pitch+(pitch-previous.pitch)*alpha}:{yaw,pitch};
}
