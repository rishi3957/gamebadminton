/* Independently authored support-synchronised game locomotion. No clip
 * samples, poses, joint tracks, or converted mocap are embedded. Feet and
 * gameplay remain authoritative; these small upper-body offsets read the
 * actual visual scheduler's swing phase and relax during stroke prep. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=t=>t*t*(3-2*t);
const ZERO=()=>({height:0,side:0,hipYaw:0,chestYaw:0,hipRoll:0,chestRoll:0});
export function sampleGaitDynamics(feet,{speed=0,localForward=0,localSide=0,preparing=0,active=true}={}){
 if(!active||speed<.25||!feet?.length||preparing>=1)return ZERO();
 // Do not pretend a two-foot running aerial is a grounded support phase.
 const lifted=feet.map((f,i)=>f?.swing&&f.swingDuration>0?i:-1).filter(i=>i>=0);
 if(lifted.length!==1)return ZERO();
 const i=lifted[0],f=feet[i],q=clamp((f.swingAge||0)/f.swingDuration,0,1),s=i===1?1:-1;
 const gaitGain=smooth(clamp((speed-.25)/2.3,0,1))*(1-smooth(clamp(preparing,0,1)));
 // Smooth ball-of-foot load early, then a modest support-driven recovery.
 // Both lobes end with zero velocity so a toe-off handover never snaps.
 const pulse=(x)=>Math.sin(Math.PI*clamp(x,0,1))**2;
 const rear=smooth(clamp((-localForward-.2)/2.0,0,1)),lateral=smooth(clamp(Math.abs(localSide)/Math.max(.25,speed),0,1));
 const dip=(.019+.009*rear)*pulse(q/.52)*(q<.52?1:0);
 const rise=(.008+.007*rear)*pulse((q-.27)/.73)*(q>.27?1:0);
 // At 5.6m/s the game's support runways can be substantially shorter
 // than an ordinary jog cycle. Reduce pulse at very short steps instead
 // of forcing large vertical oscillations through a compressed stride.
 const runway=smooth(clamp((f.swingDuration-.075)/.065,0,1)),heightGain=.32+.68*runway,sideGain=.60+.40*runway;
 const support=pulse(q),transfer=-s*(.012+.010*lateral)*support*gaitGain*sideGain;
 // Counter-rotation is deliberately much smaller than unencumbered jogging:
 // racket arm stays ready, the free side balances. Existing shot pose/IK wins.
 const turn=s*(.019+.028*rear)*support*gaitGain,roll=-s*.023*support*gaitGain;
 return {height:(rise-dip)*gaitGain*heightGain,side:transfer,hipYaw:turn*.52,chestYaw:-turn,hipRoll:roll,chestRoll:-roll*.72};
}

// Original badminton travel silhouette: pelvis/torso turn toward a rear
// corner, while chest and eyes stay available to the incoming shuttle.
// Directional offsets are independent of the root and never shift a lock.
export function sampleCourtTravel(previous,{dt=1/60,speed=0,localForward=0,localSide=0,preparing=0,active=true,split=0,feet=null,accelForward=0,accelSide=0}={}){
 const zero={hipYaw:0,chestYaw:0,hipPitch:0,chestPitch:0,hipRoll:0,chestRoll:0,height:0,side:0,kneeGain:0,airHeight:0,forward:0,load:0,lastSpeed:0};
 if(!active||preparing>=1)return zero;
 if(split>0&&speed<.20){
  const t=clamp(1-split/.36,0,1),load=t<.18?Math.sin(Math.PI*t/.18):t>.70?Math.sin(Math.PI*(t-.70)/.30):0;
  return {...zero,hipPitch:.052*load,chestPitch:.016*load,height:-.012*load};
 }
 const gain=smooth(clamp((speed-.30)/2.15,0,1))*(1-smooth(clamp(preparing,0,1))),lateral=clamp(localSide/Math.max(.35,speed),-1,1),rear=smooth(clamp((-localForward-.25)/2.0,0,1)),forward=smooth(clamp((localForward-.20)/2.8,0,1));
 // Fully net-facing chassé, but pronounced side-on rear-corner crossover.
 // A pure backpedal retains a centered torso; no alternating 180° snaps.
 const yaw=-lateral*(.09+.28*rear)*gain;
 // Deceleration and redirection load the knee/hip before the next
 // support transfer. Unlike a speed-proportional bob this persists even
 // when the root has just stopped, and fades through its actual settling step.
 const previousSpeed=previous?.lastSpeed??speed,instantBrake=(previousSpeed-speed)/Math.max(.001,Math.min(.08,dt))/16;
 const braking=clamp(Math.max(instantBrake,-(localForward*accelForward+localSide*accelSide)/Math.max(.55,speed)/16),0,1);
 const redirect=clamp(Math.abs(localForward*accelSide-localSide*accelForward)/Math.max(.55,speed)/18,0,1);
 const settling=feet?.some(f=>f?.swing)?1:0,stopReserve=speed<.8?settling*.35:0;
 const loadTarget=Math.max(braking,redirect*.65,stopReserve)*(1-smooth(clamp(preparing,0,1)));
 const load=(previous?.load??0)+(loadTarget-(previous?.load??0))*(1-Math.exp(-Math.max(.001,Math.min(.08,dt))*(loadTarget>(previous?.load??0)?18:9)));
 const pushForward=clamp(accelForward/18,-1,1),pushSide=clamp(accelSide/18,-1,1);
 const target={hipYaw:yaw,chestYaw:-yaw*.67,hipPitch:(.036+.061*forward-.013*rear)*gain+.044*load+.028*pushForward*gain,chestPitch:(.014+.019*forward)*gain+.018*load+.013*pushForward*gain,hipRoll:lateral*.045*gain+.035*pushSide*gain,chestRoll:-lateral*.023*gain-.022*pushSide*gain,height:-(.013+.013*rear)*gain-.040*load,side:lateral*.015*gain+.012*pushSide*gain,forward:.024*pushForward*gain,kneeGain:gain*(.35+.45*rear)+.15*load};
 const a=1-Math.exp(-Math.max(.001,Math.min(.08,dt))*14);
 const state=Object.fromEntries(Object.entries(target).map(([k,v])=>{const old=(previous?.[k]??0)-(k==='height'?(previous?.airHeight??0):0);return [k,old+(v-old)*a];}));state.airHeight=0;state.load=load;state.lastSpeed=speed;
 // Real airborne handover only when both visual targets have actually
 // lifted during a fast chase. The rise vanishes at either takeoff or
 // landing; neither the root nor locked foot is translated.
 if(feet?.every(f=>f?.swing&&f.swingStyle?.fastChase)){const air=clamp(Math.min(...feet.map(f=>f.position.y-.130)),0,.09),remaining=Math.min(...feet.map(f=>Math.max(0,(f.swingDuration??.05)-(f.swingAge??0))));state.airHeight=air*.40*smooth(clamp(remaining/.050,0,1));state.height+=state.airHeight;}
 return state;
}


// Smooth dynamic support terms across an airborne-to-planted handover.
// The raw pure phase guide remains unchanged; contact/serve/reach reset
// this small render-only state completely.
export function easeSupportDynamics(previous,target,dt,active=true){
 if(!active)return target;
 const a=1-Math.exp(-Math.max(.001,Math.min(.05,dt))*24);
 return Object.fromEntries(Object.entries(target).map(([k,v])=>[k,(previous?.[k]??v)+(v-(previous?.[k]??v))*a]));
}
