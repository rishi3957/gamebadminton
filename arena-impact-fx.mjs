/* Original procedural court sound effects: no samples, outside services, or
 * simulation randomness. Render-only transients and a quiet non-musical room bed. */
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const strokeHeavy=/smash/i,strokeSoft=/net|drop|serve/i;
export function impactSpec(kind,payload={},volume=50){
 if(!payload||typeof payload!=='object'||!Number.isFinite(volume)||volume<=0)return null;
 const vol=clamp(volume,0,100)/100,far=payload.side===1?.72:1;
 if(kind==='shot'){
  if(typeof payload.stroke!=='string'||!payload.stroke.trim()||!Number.isFinite(payload.speed)||payload.speed<0)return null;
  const speed=clamp(payload.speed,0,450)/450;
  const soft=payload.serve===true||strokeSoft.test(payload.stroke),heavy=!soft&&strokeHeavy.test(payload.stroke);
  return {duration:heavy?.060:soft?.032:.044,attack:.0008,decay:heavy?.014:soft?.007:.010,
   filter:'bandpass',frequency:soft?1700+speed*600:2200+speed*1500,q:heavy?.85:1.0,
   gain:vol*far*(soft?.115+speed*.04:.155+speed*.095),resonance:heavy?1620+speed*200:1230+speed*300,ring:heavy?.58:.36};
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
  if(!['step','lunge','landing','split'].includes(payload.kind)||!Number.isFinite(payload.speed)||payload.speed<0)return null;
  const s=clamp(payload.speed/7,0,1),hard=payload.kind!=='step';
  // Single sole thump with a short rubber-floor chirp at faster plants;
  // damped, broadband, never a musical phrase.
  return {duration:hard?.095:.065,attack:.0018,decay:hard?.024:.016,filter:'bandpass',frequency:380+s*470,q:.5,
   gain:vol*far*(hard?.095+s*.055:.046+s*.047),resonance:hard?115:136,ring:.45,squeak:s*(hard?.55:.3)};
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
export function renderImpactNoise(spec,sampleRate,seed=1){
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
  const squeak=spec.squeak?spec.squeak*(Math.sin(2*Math.PI*(1400*t-2400*t*t))*.55+slow*.8)*Math.exp(-t/.025):0;
  out[i]=clamp(((1-ring)*previous+ring*resonant+squeak)*attack*Math.exp(-t/spec.decay)*tail,-.9,.9);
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
 return !!played;
}
export function makeCourtAudioBus(context){
 if(!context||context.state==='closed')return null;
 const output=context.createGain();output.gain.value=1;output.connect(context.destination);
 const voices=new Set();let air=null,airBuffer=null;
 return {output,
  track(voice){for(const v of voices)if(v.ended)voices.delete(v);if(voices.size>=18){const old=voices.values().next().value;old.stop();voices.delete(old);}voices.add(voice);},
  stop(){if(air){air.stop();air=null;}for(const v of voices)v.stop();voices.clear();},
  ambience(on,volume){
   if(!on||volume<=0||context.state!=='running'){if(air){air.stop();air=null;}return false;}
   const gain=clamp(volume,0,100)/100*.031;
   if(air&&!air.ended){air.gain.gain.setValueAtTime(gain,context.currentTime);return true;}
   airBuffer??=renderArenaAir(context.sampleRate);
   air=playBuffer(context,airBuffer,{filter:'bandpass',frequency:310,q:.48,gain},output,true);return !!air;
  }
 };
}
