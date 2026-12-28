/* Original synthesized, non-musical racket/cork transients.
 * No samples, external services or simulation randomness. */
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const strokeHeavy=/smash/i,strokeSoft=/net|drop|serve/i;
export function impactSpec(kind,payload={},volume=50){
 if(!payload||typeof payload!=='object'||!Number.isFinite(volume)||volume<=0)return null;
 const vol=clamp(volume,0,100)/100;
 if(kind==='shot'){
  if(typeof payload.stroke!=='string'||!payload.stroke.trim()||!Number.isFinite(payload.speed)||payload.speed<0)return null;
  const speed=clamp(payload.speed,0,450)/450;
  const soft=payload.serve===true||strokeSoft.test(payload.stroke),heavy=!soft&&strokeHeavy.test(payload.stroke);
  return {duration:heavy?.045:soft?.027:.036,attack:.0015,decay:heavy?.010:soft?.006:.008,
   filter:'bandpass',frequency:soft?1900+speed*500:2300+speed*1700,q:heavy?.85:1.1,
   gain:vol*(soft?.065+speed*.025:.085+speed*.075)};
 }
 if(kind==='land'){
  if(typeof payload.reason!=='string'||!payload.reason.trim())return null;
  return {duration:.046,attack:.002,decay:.011,filter:'lowpass',frequency:1100,q:.65,gain:vol*.045};
 }
 return null;
}
export function renderImpactNoise(spec,sampleRate,seed=1){
 if(!spec||!Number.isFinite(spec.duration)||spec.duration<=0||spec.duration>.1||!Number.isFinite(spec.attack)||spec.attack<=0||!Number.isFinite(spec.decay)||spec.decay<=0||!Number.isFinite(sampleRate)||sampleRate<8000||sampleRate>192000)return new Float32Array(0);
 const n=Math.max(2,Math.ceil(spec.duration*sampleRate)),out=new Float32Array(n);
 let x=(seed>>>0)||1,previous=0;
 for(let i=0;i<n;i++){
  x^=x<<13;x^=x>>>17;x^=x<<5;
  const noise=(x>>>0)/2147483648-1,t=i/sampleRate;
  // Blend a tiny correlated component to soften the digital edge.
  previous=.22*previous+.78*noise;
  const attack=Math.min(1,t/spec.attack),tail=Math.max(0,Math.min(1,(n-1-i)/(sampleRate*.004)));
  out[i]=Math.max(-.9,Math.min(.9,previous*attack*Math.exp(-t/spec.decay)*tail));
 }
 return out;
}
let serial=1;
function sampleSeed(payload,kind){
 let h=(serial++*2654435761)>>>0;
 for(const ch of String(payload.stroke||payload.reason||kind))h=(Math.imul(h,31)+ch.charCodeAt(0))>>>0;
 return h||1;
}
// Must be passed the already unlocked running context. Never creates or resumes
// an AudioContext, never modifies gameplay, and never schedules if muted.
export function scheduleImpact(context,kind,payload,volume){
 const spec=impactSpec(kind,payload,volume);
 if(!spec||!context||context.state!=='running')return false;
 let source,filter,gain;
 try{
  const samples=renderImpactNoise(spec,context.sampleRate,sampleSeed(payload,kind));
  if(!samples.length)return false;
  const buffer=context.createBuffer(1,samples.length,context.sampleRate);
  buffer.copyToChannel(samples,0);
  source=context.createBufferSource();source.buffer=buffer;
  filter=context.createBiquadFilter();filter.type=spec.filter;
  const now=context.currentTime;
  filter.frequency.setValueAtTime(Math.min(spec.frequency,context.sampleRate*.44),now);
  filter.Q.setValueAtTime(spec.q,now);
  gain=context.createGain();gain.gain.setValueAtTime(spec.gain,now);
  source.connect(filter);filter.connect(gain);gain.connect(context.destination);
  source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();};
  source.start(now);source.stop(now+buffer.duration+.004);return true;
 }catch{
  for(const node of [source,filter,gain])try{node?.disconnect();}catch{}
  return false;
 }
}
