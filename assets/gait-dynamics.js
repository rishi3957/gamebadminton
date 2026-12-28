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
