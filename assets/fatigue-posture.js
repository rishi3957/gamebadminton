/* Original grounded panting pose. Visual only: no energy, clock, score,
 * movement, limb lengths or physical contact eligibility are changed. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x),TAU=2*Math.PI;
const zero=()=>({hipHeight:0,hipPitch:0,spinePitch:0,chestPitch:0,neckPitch:0,headPitch:0,offDrop:0,offBack:0,racketDrop:0,racketBack:0,breath:0,gain:0});
export function sampleFatiguePosture(previous,{fatigue=0,exhausted=false,breathPhase=0,dt=1/60,active=true,speed=0,preparing=0}={}){
 const time=clamp(Number.isFinite(dt)?dt:0,0,.08),f=clamp(Number.isFinite(fatigue)?fatigue:0,0,1),tired=exhausted?1:f>0?.30+.70*f:0;
 // Fast, unequal inhalation/exhalation is a chest-pitch/shoulder pulse,
 // not arbitrary whole-player bobbing. Phase stays continuous as energy
 // changes; actor clock seconds seed local phase but never dictate speed.
 const phase=((previous?.phase??((Number.isFinite(breathPhase)?breathPhase:0)*1.28%1+1)%1)+time*(1.15+.55*tired))%1;
 if(!active||preparing>=.45)return {...zero(),state:{phase,gain:0}};
 const strokeFade=1-smooth(clamp(preparing/.45,0,1)),pace=1-.25*smooth(clamp(speed/2.5,0,1)),wanted=tired*pace*strokeFade,prior=previous?.gain??0;
 const gain=prior+(wanted-prior)*(1-Math.exp(-time*(wanted>prior?10:7)));
 if(gain<1e-5)return {...zero(),state:{phase,gain:0}};
 const inhale=phase<.34?smooth(phase/.34):1-smooth((phase-.34)/.66),breath=(inhale-.5)*2*gain;
 // Deep pelvis/upper spine hinge conveys exhaustion, with the head able
 // to continue watching the shuttle. The chest expands/relaxes visibly
 // and wrists settle lower while their existing full IK remains intact.
 const slump=exhausted?1:.60;
 return {hipHeight:(-.026-.012*slump)*gain+.006*breath,hipPitch:(.075+.050*slump)*gain,spinePitch:(.105+.075*slump)*gain+.022*breath,chestPitch:(.045+.035*slump)*gain-.044*breath,
  neckPitch:.032*gain-.012*breath,headPitch:.018*gain-.008*breath,offDrop:(-.035-.045*slump)*gain+.009*breath,offBack:.025*gain,racketDrop:(-.040-.035*slump)*gain+.007*breath,racketBack:.030*gain,breath,gain,state:{phase,gain}};
}
