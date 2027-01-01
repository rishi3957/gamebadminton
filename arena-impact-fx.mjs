/* Original procedural court sound effects: no samples, outside services, or
 * simulation randomness. Render-only transients and a quiet non-musical room bed. */
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const strokeHeavy=/smash/i,strokeSoft=/net|drop|serve|reverseSlice/i;
export function impactSpec(kind,payload={},volume=50){
 if(!payload||typeof payload!=='object'||!Number.isFinite(volume)||volume<=0)return null;
 const vol=clamp(volume,0,100)/100,far=payload.side===1?.72:1;
 if(kind==='shot'){
  if(typeof payload.stroke!=='string'||!payload.stroke.trim()||!Number.isFinite(payload.speed)||payload.speed<0)return null;
  const speed=clamp(payload.speed,0,450)/450,soft=payload.serve===true||strokeSoft.test(payload.stroke),heavy=!soft&&strokeHeavy.test(payload.stroke);
  // Velocity scales the transient, body, and amplitude rather than just gain.
  if(heavy&&payload.stroke==='backhandSmash')return {duration:.074,attack:.0004,decay:.016+speed*.010,filter:'highpass',frequency:145,q:.72,gain:vol*far*(.163+speed*.095),resonance:2100+speed*980,ring:.40,boom:.31+speed*.38};
  if(heavy)return {duration:.086,attack:.00055,decay:.020+speed*.012,filter:'highpass',frequency:85,q:.65,gain:vol*far*(.165+speed*.095),resonance:1750+speed*850,ring:.36,boom:.42+speed*.45};
  if(soft)return {duration:.028+speed*.008,attack:.0011,decay:.006+speed*.003,filter:'bandpass',frequency:1750+speed*650,q:.84,gain:vol*far*(.100+speed*.045),resonance:1120+speed*200,ring:.22};
  return {duration:.042+speed*.014,attack:.0008,decay:.010+speed*.005,filter:'bandpass',frequency:2100+speed*1350,q:.85,gain:vol*far*(.136+speed*.090),resonance:1250+speed*390,ring:.46};
 }
 if(kind==='land'){
  if(typeof payload.reason!=='string'||!payload.reason.trim())return null;
  return {duration:.055,attack:.0015,decay:.013,filter:'lowpass',frequency:1250,q:.65,gain:vol*far*.072,resonance:260,ring:.22};
 }
 if(kind==='booster'){
  if(!Number.isInteger(payload.slot)||payload.slot<0||payload.slot>3||![0,1].includes(payload.side)||typeof payload.matchId!=='string'||!payload.matchId)return null;
  // Short liquid glug + refreshing unvoiced exhale. Entirely procedural.
  return {booster:true,duration:.64,filter:'lowpass',frequency:2400,q:.58,gain:vol*far*.21};
 }
 if(kind==='breath'){
  if(!Number.isInteger(payload.slot)||payload.slot<0||payload.slot>3||![0,1].includes(payload.side)||typeof payload.exhausted!=='boolean'||!Number.isFinite(payload.intensity)||payload.intensity<0||payload.intensity>1)return null;
  const power=payload.intensity;
  // Unvoiced breath, two organic air pulses; no pitched oscillator or recording.
  return {breath:true,duration:payload.exhausted?.92:.78,filter:'bandpass',frequency:800+power*350,q:.58,gain:vol*far*(.135+power*.075+(payload.exhausted?.035:0)),intensity:power,exhausted:payload.exhausted};
 }
 if(kind==='step'){
  if(!['step','lunge','landing','split','brake'].includes(payload.kind)||!Number.isFinite(payload.speed)||payload.speed<0)return null;
  const s=clamp(payload.speed/7,0,1),hard=payload.kind!=='step';
  // Single sole thump with a short rubber-floor chirp at faster plants;
  // damped, broadband, never a musical phrase.
  const scuff=payload.kind==='brake'||payload.kind==='lunge';
  return {duration:scuff?.12:hard?.095:.065,attack:.0018,decay:scuff?.034:hard?.024:.016,filter:'bandpass',frequency:scuff?1270+s*700:380+s*470,q:.54,
   gain:vol*far*(hard?.095+s*.055:.046+s*.047),resonance:hard?115:136,ring:scuff?.27:.45,squeak:scuff?.43+s*.50:s*(hard?.55:.3)};
 }
 return null;
}
export function renderBreathNoise(spec,sampleRate,seed=1){
 if(!spec?.breath||!Number.isFinite(spec.duration)||spec.duration<.5||spec.duration>1||!Number.isFinite(spec.intensity)||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
 const n=Math.ceil(spec.duration*sampleRate),out=new Float32Array(n);let x=(seed>>>0)||1,low=0,mid=0,flutter=0;
 const pulse=(t,start,end)=>{const u=(t-start)/(end-start);return u<=0||u>=1?0:Math.sin(Math.PI*u)**1.65;};
 for(let i=0;i<n;i++){
  x^=x<<13;x^=x>>>17;x^=x<<5;const w=(x>>>0)/2147483648-1,t=i/(n-1);
  low=.975*low+.025*w;mid=.72*mid+.28*w;flutter=.998*flutter+.002*w;
  const inhale=pulse(t,0,.39),exhale=pulse(t,.42,1),air=(mid-low)*1.45+low*.62+flutter*.3;
  const envelope=(inhale*.76+exhale)*(.84+spec.intensity*.16);
  out[i]=clamp(air*envelope,-.9,.9);
 }
 return out;
}
export function renderBoosterNoise(spec,sampleRate,seed=1){
 if(!spec?.booster||spec.duration!==.64||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
 const n=Math.ceil(spec.duration*sampleRate),out=new Float32Array(n);let rng=(seed>>>0)||1,slow=0,mid=0,liquid=0;
 const pulse=(t,a,b)=>{const u=(t-a)/(b-a);return u<=0||u>=1?0:Math.sin(Math.PI*u)**1.8;};
 for(let i=0;i<n;i++){
  rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;const w=(rng>>>0)/2147483648-1,t=i/(n-1);
  slow=.985*slow+.015*w;mid=.78*mid+.22*w;liquid=.93*liquid+.07*w;
  const glug=(pulse(t,.01,.16)+.82*pulse(t,.14,.29)+.45*pulse(t,.27,.39));
  const bubbles=(liquid*2.2+slow*3.0)*glug;
  const air=(mid-slow)*1.4*pulse(t,.32,1);
  out[i]=clamp(bubbles+air,-.9,.9);
 }
 return out;
}
export function heartbeatSpec(payload,volume=50){
 const base=impactSpec('breath',payload,volume);
 if(!base||payload.slot!==0||payload.side!==0)return null;
 return {heartbeat:true,duration:.43,filter:'lowpass',frequency:235,q:.62,gain:clamp(volume,0,100)/100*(.060+payload.intensity*.043+(payload.exhausted?.012:0))};
}
export function smashHapticDuration(payload){
 return payload?.slot===0&&payload.side===0&&typeof payload.matchId==='string'&&!!payload.matchId&&!payload.serve&&typeof payload.stroke==='string'&&strokeHeavy.test(payload.stroke)&&!strokeSoft.test(payload.stroke)&&Number.isFinite(payload.speed)&&payload.speed>0?40:0;
}
export function renderHeartbeatNoise(spec,sampleRate,seed=1){
 if(!spec?.heartbeat||spec.duration!==.43||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
 const n=Math.ceil(spec.duration*sampleRate),out=new Float32Array(n);let x=(seed>>>0)||1,low=0;
 const thump=(t,f)=>t<0||t>.13?0:Math.min(1,t/.009)*Math.exp(-t/.031)*Math.sin(Math.PI*2*(f*t-100*t*t));
 for(let i=0;i<n;i++){x^=x<<13;x^=x>>>17;x^=x<<5;low=.986*low+.014*((x>>>0)/2147483648-1);const t=i/sampleRate;
  out[i]=clamp(thump(t-.015,81)*.85+thump(t-.183,67)*.61+low*1.2*Math.max(0,1-t/.34)*Math.min(1,t/.03),-.9,.9)*(1-Math.max(0,(t-.39)/.04));
 }
 return out;
}
// Actual accepted trick-shot reaction only. No crowd on ordinary hits or
// serves, and never infer a trick merely from a named animation.
export function crowdReactionSpec(payload,volume=50){
 if(!payload||payload.trick!==true||payload.serve||!['cheer','gasp'].includes(payload.reaction)||!Number.isInteger(payload.slot)||payload.slot<0||payload.slot>3||![0,1].includes(payload.side)||typeof payload.matchId!=='string'||!payload.matchId||!impactSpec('shot',payload,volume))return null;
 const gasp=payload.reaction==='gasp';
 return {crowd:true,gasp,duration:gasp?.36:.58,filter:'bandpass',frequency:gasp?1500:1130,q:.52,gain:clamp(volume,0,100)/100*(gasp?.12:.15)};
}
// Short original ensemble of independent, nonverbal vowel-like formants
// and breath. Staggered envelopes give the impression of a real audience
// reacting, rather than a musical note, chant, recording, or loop.
export function renderCrowdNoise(spec,sampleRate,seed=1){
 if(!spec?.crowd||typeof spec.gasp!=='boolean'||spec.duration!==(spec.gasp?.36:.58)||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
 const n=Math.ceil(spec.duration*sampleRate),out=new Float32Array(n);let rng=(seed>>>0)||1;
 const random=()=>{rng^=rng<<13;rng^=rng>>>17;rng^=rng<<5;return (rng>>>0)/4294967296;};
 const voices=Array.from({length:9},()=>({start:.015+random()*.095,pitch:110+random()*210,phase:random(),gain:.55+random()*.45,f1:470+random()*300,f2:940+random()*650,low:0,mid:0}));
 for(let i=0;i<n;i++){
  const t=i/sampleRate;let sum=0;
  for(const v of voices){
   const u=(t-v.start)/(spec.duration-v.start);if(u<=0||u>=1)continue;
   const env=Math.min(1,u/(spec.gasp?.18:.29))*Math.pow(1-u,spec.gasp?1.75:1.20),noise=random()*2-1;
   v.low=.955*v.low+.045*noise;v.mid=.68*v.mid+.32*noise;
   v.phase=(v.phase+v.pitch*(1+(spec.gasp?.15:-.09)*u+noise*.035)/sampleRate)%1;
   // Shout-like irregular harmonic pulse filtered into broad vowel bands.
   const syllable=(Math.sin(2*Math.PI*v.phase)+.47*Math.sin(4*Math.PI*v.phase)+.28*Math.sin(6*Math.PI*v.phase))*.12;
   const formant=Math.sin(2*Math.PI*v.f1*t+v.phase*3)*v.low*.65+Math.sin(2*Math.PI*v.f2*t+v.phase*5)*v.mid*.30;
   sum+=(spec.gasp?(v.mid-v.low)*.9+formant*.65:syllable+formant+(v.mid-v.low)*.58)*v.gain*env;
  }
  const tail=Math.min(1,(n-1-i)/(sampleRate*.024));out[i]=clamp(sum*.72*tail,-.9,.9);
 }
 return out;
}
export function renderImpactNoise(spec,sampleRate,seed=1){
 if(spec?.crowd)return renderCrowdNoise(spec,sampleRate,seed);
 if(spec?.heartbeat)return renderHeartbeatNoise(spec,sampleRate,seed);
 if(spec?.booster)return renderBoosterNoise(spec,sampleRate,seed);
 if(spec?.breath)return renderBreathNoise(spec,sampleRate,seed);
 if(!spec||!Number.isFinite(spec.duration)||spec.duration<=0||spec.duration>.15||!Number.isFinite(spec.attack)||spec.attack<=0||!Number.isFinite(spec.decay)||spec.decay<=0||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
 const n=Math.max(2,Math.ceil(spec.duration*sampleRate)),out=new Float32Array(n);
 let x=(seed>>>0)||1,previous=0,slow=0;
 for(let i=0;i<n;i++){
  x^=x<<13;x^=x>>>17;x^=x<<5;
  const noise=(x>>>0)/2147483648-1,t=i/sampleRate;
  previous=.22*previous+.78*noise;slow=.93*slow+.07*noise;
  const attack=Math.min(1,t/spec.attack),tail=Math.max(0,Math.min(1,(n-1-i)/(sampleRate*.004)));
  const ring=spec.ring||0,mode=spec.resonance||0;
  const resonant=mode?Math.sin(Math.PI*2*mode*t)*Math.exp(-t/(spec.decay*.8)):0;
  const squeak=spec.squeak?spec.squeak*(Math.sin(2*Math.PI*(1750*t-3600*t*t)+slow*.8)*.55+slow*.8)*Math.exp(-t/.036):0;
  const boom=spec.boom?spec.boom*(Math.sin(2*Math.PI*(116*t-230*t*t))*.60+slow*1.9)*Math.exp(-t/.034):0;
  out[i]=clamp(((1-ring)*previous+ring*resonant+squeak+boom)*attack*Math.exp(-t/spec.decay)*tail,-.9,.9);
 }
 return out;
}
// A brief, seamless, softly modulated room-tone buffer. No voices, chants,
// melody or sampled recording; intentionally much quieter than court events.
export function renderArenaAir(sampleRate,seed=3521){
 if(!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
 const n=Math.ceil(sampleRate*2.4),out=new Float32Array(n);let x=(seed>>>0)||1,low=0,mid=0;
 for(let i=0;i<n;i++){
  x^=x<<13;x^=x>>>17;x^=x<<5;const white=(x>>>0)/2147483648-1;
  low=.992*low+.008*white;mid=.91*mid+.09*white;
  const edge=Math.min(1,i/(sampleRate*.035),(n-1-i)/(sampleRate*.035));
  out[i]=clamp((low*3+mid*.8)*edge,-.65,.65);
 }
 return out;
}
let serial=1;
function sampleSeed(payload,kind){
 let h=(serial++*2654435761)>>>0;
 for(const ch of String(payload.stroke||payload.reason||payload.kind||kind))h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;
 return h||1;
}
function playBuffer(context,samples,spec,output,loop=false){
 let source,filter,gain,done=false;
 const cleanup=()=>{if(done)return;done=true;for(const n of [source,filter,gain])try{n?.disconnect();}catch{}};
 try{
  if(!samples.length)return null;
  const buffer=context.createBuffer(1,samples.length,context.sampleRate);buffer.copyToChannel(samples,0);
  source=context.createBufferSource();source.buffer=buffer;source.loop=loop;
  filter=context.createBiquadFilter();filter.type=spec.filter;const now=context.currentTime;
  filter.frequency.setValueAtTime(Math.min(spec.frequency,context.sampleRate*.44),now);filter.Q.setValueAtTime(spec.q,now);
  gain=context.createGain();gain.gain.setValueAtTime(spec.gain,now);
  source.connect(filter);filter.connect(gain);gain.connect(output||context.destination);
  source.onended=cleanup;source.start(now);if(!loop)source.stop(now+buffer.duration+.004);
  return {source,gain,stop(){try{source.stop(context.currentTime);}catch{}cleanup();},get ended(){return done;}};
 }catch{cleanup();return null;}
}
// The context must already be unlocked by a user gesture. The optional bus
// gives the caller immediate, bounded cancellation on mute/pause/visibility.
export function scheduleImpact(context,kind,payload,volume,bus){
 const spec=impactSpec(kind,payload,volume);
 if(!spec||!context||context.state!=='running')return false;
 const played=playBuffer(context,renderImpactNoise(spec,context.sampleRate,sampleSeed(payload,kind)),spec,bus?.output);
 if(played&&bus)bus.track(played);
 if(played&&kind==='shot'){
  const crowd=crowdReactionSpec(payload,volume);
  if(crowd&&(!bus?.allowCrowd||bus.allowCrowd())){const reaction=playBuffer(context,renderCrowdNoise(crowd,context.sampleRate,sampleSeed(payload,'crowd')),crowd,bus?.output);if(reaction&&bus)bus.track(reaction);}
 }
 if(played&&kind==='breath'){
  const heart=heartbeatSpec(payload,volume);
  if(heart){const beat=playBuffer(context,renderHeartbeatNoise(heart,context.sampleRate,sampleSeed(payload,'heart')),heart,bus?.output);if(beat&&bus)bus.track(beat);}
 }
 return !!played;
}
export function makeCourtAudioBus(context){
 if(!context||context.state==='closed')return null;
 const output=context.createGain();output.gain.value=1;output.connect(context.destination);
 const voices=new Set();let air=null,airBuffer=null,lastCrowd=-Infinity,airVenue='centre';
 return {output,
  track(voice){for(const v of voices)if(v.ended)voices.delete(v);if(voices.size>=18){const old=voices.values().next().value;old.stop();voices.delete(old);}voices.add(voice);},
  allowCrowd(){if(context.currentTime-lastCrowd<.65)return false;lastCrowd=context.currentTime;return true;},
  stop(){lastCrowd=-Infinity;if(air){air.stop();air=null;}for(const v of voices)v.stop();voices.clear();},
  ambience(on,volume,venue='centre'){
   if(!on||volume<=0||context.state!=='running'){if(air){air.stop();air=null;}return false;}
   const [level,frequency]=({delhi:[.026,380],jakarta:[.048,270],seoul:[.037,300],tokyo:[.023,440],alpine:[.017,610],coast:[.024,190]})[venue]||[.031,310];
   const gain=clamp(volume,0,100)/100*level;if(airVenue!==venue){air?.stop();air=null;airVenue=venue;}
   if(air&&!air.ended){air.gain.gain.setValueAtTime(gain,context.currentTime);return true;}
   airBuffer??=renderArenaAir(context.sampleRate);
   air=playBuffer(context,airBuffer,{filter:'bandpass',frequency,q:.48,gain},output,true);return !!air;
  }
 };
}
