/* Original non-musical stadium entrance ambience. All applause is locally
 * synthesized from irregular claps, air and short reflections. Announcer
 * is a checked-in synthetic speech clip, not a recording or imitation. */
export const INTRO_AUDIO_SECONDS=10.35;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const pulse=(t,a,b,c,d)=>smooth((t-a)/(b-a))*(1-smooth((t-c)/(d-c)));
const stadiumSound={delhi:{clappers:30,echo:.66},jakarta:{clappers:68,echo:1.34},seoul:{clappers:51,echo:1.13},tokyo:{clappers:27,echo:.81},alpine:{clappers:16,echo:.18},coast:{clappers:13,echo:.10}};
export function renderStadiumApplause(rate=16000,duration=INTRO_AUDIO_SECONDS,seed=48084,venue='centre'){
 const profile=stadiumSound[venue]||{clappers:42,echo:1};
 if(!Number.isFinite(rate)||rate<8000||rate>48000||!Number.isFinite(duration)||duration<2||duration>15)return [new Float32Array(0),new Float32Array(0)];
 const n=Math.ceil(rate*duration),left=new Float32Array(n),right=new Float32Array(n),random=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return (seed>>>0)/4294967296;};
 const envelope=t=>(.36+.64*Math.max(pulse(t,0,.85,1.8,4.25),pulse(t,4.3,5.5,7.3,9.7)))*smooth(t/.22)*(1-smooth((t-duration+.72)/.72));
 // Small, separate, colored noise beds; no periodic pitch or tune.
 let lowL=0,lowR=0,midL=0,midR=0;
 for(let i=0;i<n;i++){
  const wL=random()*2-1,wR=random()*2-1;
  lowL=.988*lowL+.012*wL;lowR=.988*lowR+.012*wR;midL=.90*midL+.10*wL;midR=.90*midR+.10*wR;
  const gain=envelope(i/rate);
  left[i]=(lowL*1.3+midL*.25+lowR*.28)*gain*.31;right[i]=(lowR*1.3+midR*.25+lowL*.28)*gain*.31;
 }
 // Original hand-clap transients: air slap and a lower palm impact.
 // Individual people clap at different phases/speeds, with missed claps.
 const bank=Array.from({length:12},(_,k)=>{
  const len=Math.ceil(rate*(.065+.035*random())),a=new Float32Array(len);let slow=0,mid=0;const ring=190+random()*220;
  for(let i=0;i<len;i++){
   const t=i/rate,w=random()*2-1;slow=.88*slow+.12*w;mid=.45*mid+.55*w;
   const hit=Math.min(1,t/.0014)*Math.exp(-t/(.012+.004*(k%3))),body=Math.exp(-t/.020)*Math.sin(Math.PI*2*(ring*t-180*t*t))*.21;
   a[i]=(mid*.60+(w-slow)*.28+body+slow*.40)*hit;
  }return a;
 });
 for(let person=0;person<profile.clappers;person++){
  const pan=random(),distance=.34+random()*.66,pace=.25+random()*.28,amplitude=.075*distance;
  for(let t=.04+random()*.82;t<duration-.08;t+=pace*(.70+random()*.65)){
   if(random()>.48+.48*envelope(t))continue;
   const clap=bank[Math.floor(random()*bank.length)],start=Math.floor(t*rate),g=envelope(t)*amplitude*(.55+random()*.65),l=g*Math.sqrt(1-pan),r=g*Math.sqrt(pan);
   for(let j=0;j<clap.length&&start+j<n;j++){left[start+j]+=clap[j]*l;right[start+j]+=clap[j]*r;}
  }
 }
 // Off-axis arena reflections add depth, with a long but subtle tail.
 const d1=Math.floor(rate*.061),d2=Math.floor(rate*.143),d3=Math.floor(rate*.233);
 for(let i=n-1;i>=0;i--){
  const l=left[i],r=right[i],fade=1-smooth((i/rate-duration+.28)/.28);
  left[i]=clamp((l+(i>=d1?right[i-d1]*.18*profile.echo:0)+(i>=d2?left[i-d2]*.12*profile.echo:0)+(i>=d3?right[i-d3]*.06*profile.echo:0))*fade*2.7,-.78,.78);
  right[i]=clamp((r+(i>=d1?left[i-d1]*.18*profile.echo:0)+(i>=d2?right[i-d2]*.12*profile.echo:0)+(i>=d3?left[i-d3]*.06*profile.echo:0))*fade*2.7,-.78,.78);
 }
 return [left,right];
}
let announcerPromise=null;
export function loadIntroAnnouncer(version=''){
 if(!announcerPromise){
  const url=new URL('./assets/arena-intro-announcer.wav',import.meta.url);if(version)url.searchParams.set('v',version);
  announcerPromise=fetch(url).then(r=>{if(!r.ok)throw Error('Intro voice unavailable');return r.arrayBuffer();}).catch(()=>null);
 }return announcerPromise;
}
/** Start on the existing gesture-unlocked AudioContext only. Returned
 * handle owns every source and gain, including a pending speech decode. */
export function startStadiumIntro(context,volume,{output,announcer=null,venue='centre'}={}){
 if(!context||context.state!=='running'||!Number.isFinite(volume)||volume<=0)return null;
 const gain=clamp(volume,0,100)/100,rate=16000,startedAt=context.currentTime,voices=new Set();let stopped=false;
 const bus=context.createGain();bus.gain.value=1;bus.connect(output||context.destination);
 const launch=(buffer,level,delay=0)=>{
  if(stopped||context.state!=='running')return false;
  const source=context.createBufferSource(),levelNode=context.createGain(),now=context.currentTime;
  source.buffer=buffer;levelNode.gain.setValueAtTime(level,now);source.connect(levelNode);levelNode.connect(bus);
  const row={source,levelNode};voices.add(row);
  source.onended=()=>{voices.delete(row);try{source.disconnect();levelNode.disconnect();}catch{}};
  source.start(now+Math.max(0,delay));return true;
 };
 const stop=()=>{
  if(stopped)return;stopped=true;
  try{bus.gain.setValueAtTime(0,context.currentTime);}catch{}
  for(const {source,levelNode} of voices){try{source.stop(context.currentTime);source.disconnect();levelNode.disconnect();}catch{}}voices.clear();try{bus.disconnect();}catch{}
 };
 try{
  const [l,r]=renderStadiumApplause(rate,INTRO_AUDIO_SECONDS,48084,venue),buffer=context.createBuffer(2,l.length,rate);buffer.copyToChannel(l,0);buffer.copyToChannel(r,1);launch(buffer,gain*.95);
  Promise.resolve(announcer).then(raw=>{
   if(stopped||!raw||context.state!=='running')return null;
   return new Promise((resolve,reject)=>{const ret=context.decodeAudioData(raw.slice(0),resolve,reject);if(ret?.then)ret.then(resolve,reject);});
  }).then(buffer=>{if(!buffer||stopped)return;const elapsed=context.currentTime-startedAt;
   // Do not start a belated announcement just as players resume gameplay.
   if(elapsed<3.6)launch(buffer,gain*.72,Math.max(0,.47-elapsed));
  }).catch(()=>{});
  return {stop,get active(){return !stopped&&voices.size>0;}};
 }catch{stop();return null;}
}
