/* Original grounded panting pose. Visual only: no energy, clock, score,
 * movement, limb lengths or physical contact eligibility are changed. */
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),smooth=x=>x*x*(3-2*x),TAU=2*Math.PI;
const zero=()=>({hipHeight:0,hipPitch:0,spinePitch:0,chestPitch:0,neckPitch:0,headPitch:0,offDrop:0,offBack:0,offKneeBlend:0,racketDrop:0,racketBack:0,racketTipDrop:0,breath:0,gain:0});
export function sampleFatiguePosture(previous,{fatigue=0,exhausted=false,breathPhase=0,dt=1/60,active=true,speed=0,preparing=0}={}){
 const time=clamp(Number.isFinite(dt)?dt:0,0,.08),f=clamp(Number.isFinite(fatigue)?fatigue:0,0,1);
 // Engine's unchanged fatigue severity is (30-energy)/30. Visible labored
 // breathing begins below 20%, without changing cadence/energy authority.
 const effort=clamp((f-1/3)/(2/3),0,1),tired=exhausted?1:effort>0?.24+.76*effort:0;
 // Fast, unequal inhalation/exhalation is a chest-pitch/shoulder pulse,
 // not arbitrary whole-player bobbing. Phase stays continuous as energy
 // changes; actor clock seconds seed local phase but never dictate speed.
 const phase=((previous?.phase??((Number.isFinite(breathPhase)?breathPhase:0)*1.28%1+1)%1)+time*(1.18+.58*tired))%1;
 if(!active||preparing>=.45)return {...zero(),state:{phase,gain:0,slump:0}};
 const strokeFade=1-smooth(clamp(preparing/.45,0,1)),pace=1-(exhausted?.12:.22)*smooth(clamp(speed/2.5,0,1)),wanted=tired*pace*strokeFade,prior=previous?.gain??0;
 const gain=prior+(wanted-prior)*(1-Math.exp(-time*(wanted>prior?10:7)));
 if(gain<1e-5)return {...zero(),state:{phase,gain:0,slump:0}};
 const inhale=phase<.34?smooth(phase/.34):1-smooth((phase-.34)/.66),breath=(inhale-.5)*2*gain;
 // Strong exhausted hip hinge uses a combined nominal ~34° additive tilt (base stance adds the rest); low
 // pelvis lowers the knee chain while the existing foot locks remain fixed.
 // Subtle chest/head breathing is independent of root locomotion.
 const priorSlump=previous?.slump??0,slump=priorSlump+((exhausted?1:0)-priorSlump)*(1-Math.exp(-time*(exhausted?9:6)));
 const hipBase=.105+.110*slump,spineBase=.145+.095*slump,chestBase=.075+.063*slump;
 return {hipHeight:(-.038-.062*slump)*gain+.007*breath,
  hipPitch:hipBase*gain,spinePitch:spineBase*gain+.023*breath,chestPitch:chestBase*gain-.031*breath,
  neckPitch:(.032+.025*slump)*gain-.025*breath,headPitch:(.020+.025*slump)*gain-.036*breath,
  offDrop:(-.055-.090*slump)*gain+.010*breath,offBack:(.026+.014*slump)*gain,offKneeBlend:.95*slump*gain,
  racketDrop:(-.065-.095*slump)*gain+.009*breath,racketBack:(.036+.014*slump)*gain,
  racketTipDrop:(-.080-.620*slump)*gain+.012*breath,breath,gain,state:{phase,gain,slump}};
}
