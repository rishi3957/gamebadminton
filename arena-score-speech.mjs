/* Original offline-generated umpire score calls, played solely through the
 * already gesture-unlocked WebAudio context. No browser voice list required. */
const side=n=>n===0||n===1;
const validPoint=n=>Number.isInteger(n)&&n>=0&&n<=30;
export function scoreCallTokens(point){
 if(!point||point.mode==='practice'||!Array.isArray(point.points)||point.points.length!==2||!point.points.every(validPoint)||!side(point.winner)||!side(point.previousServer)||point.servingSide!==point.winner||point.points[point.winner]<1)return [];
 const first=point.points[point.servingSide],second=point.points[1-point.servingSide],score=first===second?[`tie${first}`]:[`n${first}`,`n${second}`];
 // Badminton umpire convention: service over on change, serving side's
 // score first, "all" for equal scores, then interval/game-point call.
 if(point.matchComplete)return [point.winner===0?'yourMatch':'rivalMatch',...score];
 if(point.gameComplete)return [point.winner===0?'yourGame':'rivalGame',...score];
 const tokens=point.previousServer!==point.servingSide?['service',...score]:score;
 if(point.interval)tokens.push(point.changeEnds?'changeEnds':'interval');
 else if(point.matchPoint)tokens.push('matchPoint');else if(point.gamePoint)tokens.push('gamePoint');
 return tokens;
}
export function acceptScorePoint(state,point){
 // Match-scoped, monotonic scoreboard, even during mute. Stale replayed
 // or duplicate point callbacks are never announced on the next resume.
 if(!state||!point||typeof point.matchId!=='string'||point.matchId!==state.matchId||!Number.isInteger(point.gameNumber)||point.gameNumber<1||point.gameNumber>3)return false;
 if(!Array.isArray(point.points)||point.points.length!==2||!point.points.every(validPoint))return false;
 const total=point.points[0]+point.points[1];if(!total||point.gameNumber<state.gameNumber||point.gameNumber===state.gameNumber&&total<=state.total)return false;
 if(!scoreCallTokens(point).length)return false;
 state.gameNumber=point.gameNumber;state.total=total;return true;
}
const clamp=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
let bankRequest=null;
export function loadScoreBank(version=''){
 if(!bankRequest){const manifest=new URL('./assets/umpire-score-bank.json',import.meta.url),wav=new URL('./assets/umpire-score-bank.wav',import.meta.url);if(version){manifest.searchParams.set('v',version);wav.searchParams.set('v',version);}
  bankRequest=Promise.all([fetch(manifest).then(r=>{if(!r.ok)throw Error('Score manifest unavailable');return r.json();}),fetch(wav).then(r=>{if(!r.ok)throw Error('Score WAV unavailable');return r.arrayBuffer();})]).then(([metadata,raw])=>({metadata,raw})).catch(()=>null);
 }
 return bankRequest;
}
export async function createScoreSpeaker(context,bank){
 if(!context||context.state!=='running'||!bank?.metadata||!bank.raw)return null;
 const {metadata,raw}=bank,rate=metadata.sampleRate;if(metadata.version!==1||rate!==16000||!Number.isInteger(metadata.frames)||!metadata.clips)return null;
 let buffer;try{buffer=await new Promise((resolve,reject)=>{const q=context.decodeAudioData(raw.slice(0),resolve,reject);if(q?.then)q.then(resolve,reject);});}catch{return null;}
 if(!buffer||Math.abs(buffer.duration-metadata.frames/rate)>.08||buffer.numberOfChannels!==1)return null;
 const clips=metadata.clips;for(const c of Object.values(clips))if(!Number.isInteger(c.start)||!Number.isInteger(c.frames)||c.start<0||c.frames<=0||c.start+c.frames>metadata.frames)return null;
 const output=context.createGain();output.connect(context.destination);let voices=new Set(),lastText='';
 function cancel(){for(const source of voices){try{source.stop(context.currentTime);}catch{}try{source.disconnect();}catch{}}voices.clear();}
 return {
  cancel,active:()=>voices.size>0,
  speak(tokens,volume,delay=.13){
   cancel();if(context.state!=='running'||!Number.isFinite(volume)||volume<=0||!Array.isArray(tokens)||!tokens.length||tokens.some(t=>!clips[t]))return false;
   output.gain.setValueAtTime(clamp(volume,0,100)*.0072,context.currentTime);let t=context.currentTime+clamp(delay,0,.3);
   try{for(let i=0;i<tokens.length;i++){
    const c=clips[tokens[i]],source=context.createBufferSource(),length=c.frames/rate;source.buffer=buffer;source.connect(output);voices.add(source);
    source.onended=()=>{voices.delete(source);try{source.disconnect();}catch{}};source.start(t,c.start/rate,length);t+=length+(tokens[i]==='service'||tokens[i].endsWith('Game')||tokens[i].endsWith('Match') ? .07 : .025);
   }lastText=tokens.map(k=>clips[k].text).join(' ');return true;}catch{cancel();return false;}
  },
  get lastText(){return lastText;}
 };
}
