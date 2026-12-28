/* Deterministic referee groundwork. Tick must be assigned by a trusted
 * ingestion service, never accepted from a browser for ranked use.
 * This module validates/canonicalizes inputs; it does not validate physics. */
const SHOTS=new Set(['clear','forehand','backhand','drop','net','drive','smash']);
const ACTIONS=new Set(['shot','jump','lunge','dive','sprint','split']);
const TECHNIQUES=new Set(['forehand','backhand','clear','drop','net','drive','smash','jumpSmash','backhandSmash','backhandDrop','lungeNet','diveNet']);
const MAX_TICK=60*60*20;
const MAX_EVENTS=48000;
const quant=(value,scale,min,max)=>{
 if(!Number.isFinite(value)||value<min||value>max)throw Error('Input out of bounds');
 return Math.round(value*scale);
};
export function makeReplayHeader({seed,mode,target,games,physicsVersion='arena-fixed-60-v1'}){
 if(!Number.isSafeInteger(seed)||seed<0||seed>0xffffffff)throw Error('Invalid trusted seed');
 if(!['singles','doubles'].includes(mode)||![7,15,21].includes(target)||![1,3].includes(games)||physicsVersion!=='arena-fixed-60-v1')throw Error('Unsupported rules or physics');
 return Object.freeze({physicsVersion,seed,mode,target,games,tickHz:60});
}
export function canonicalEvent(header,input,acceptedTick,authenticatedSlot){
 if(!Number.isSafeInteger(acceptedTick)||acceptedTick<0||acceptedTick>MAX_TICK)throw Error('Invalid trusted tick');
 const size=header.mode==='singles'?2:4;
 if(!Number.isInteger(authenticatedSlot)||authenticatedSlot<0||authenticatedSlot>=size)throw Error('Invalid authenticated slot');
 if(!input||typeof input!=='object'||Array.isArray(input)||!Number.isSafeInteger(input.seq)||input.seq<1)throw Error('Invalid sequence');
 // Ignore untrusted input.tick and input.slot. Only server or test harness
 // acceptedTick/authenticatedSlot are canonical.
 const e={tick:acceptedTick,slot:authenticatedSlot,seq:input.seq};
 if('moveX' in input||'moveZ' in input){e.mx=quant(input.moveX,1000,-1,1);e.mz=quant(input.moveZ,1000,-1,1);}
 if(typeof input.assist==='boolean')e.assist=input.assist;
 if(input.action!==undefined){
  if(!ACTIONS.has(input.action))throw Error('Invalid action');e.action=input.action;
  if(e.action==='shot'){
   if(!SHOTS.has(input.shot))throw Error('Invalid shot');e.shot=input.shot;e.power=quant(input.power,1000,.05,1);
   if(input.technique!==undefined){if(!TECHNIQUES.has(input.technique))throw Error('Invalid technique');e.technique=input.technique;}
  }
 }
 if(e.mx===undefined&&!e.action&&e.assist===undefined)throw Error('Empty input');
 return Object.freeze(e);
}
export class TrustedInputLedger{
 constructor(header){this.header=makeReplayHeader(header);this.events=[];this.priorEventCount=0;this.totalCount=0;this.lastSeq=new Map();this.rate=new Map();this.lastTick=0;}
 accept(input,acceptedTick,authenticatedSlot){
  if(this.totalCount>=MAX_EVENTS)throw Error('Event limit');
  const e=canonicalEvent(this.header,input,acceptedTick,authenticatedSlot);
  if(e.tick<this.lastTick)throw Error('Out-of-order server tick');
  if(e.seq<=(this.lastSeq.get(e.slot)||0))throw Error('Duplicate or stale slot sequence');
  const bucket=Math.floor(e.tick/60),key=e.slot+':'+bucket;
  const current=this.rate.get(key)||{inputs:0,actions:0};
  if(current.inputs+1>45||current.actions+(e.action?1:0)>12)throw Error('Input rate exceeded');
  current.inputs++;current.actions+=e.action?1:0;this.rate.set(key,current);this.lastSeq.set(e.slot,e.seq);this.lastTick=e.tick;this.events.push(e);this.totalCount++;return e;
 }
 checkpoint(){
  // The database stores append-only canonical events separately. Counters are
  // trusted server-side state; restoring them does not re-ingest old inputs.
  const bucket=Math.floor(this.lastTick/60);
  return {header:this.header,lastTick:this.lastTick,lastSeq:[...this.lastSeq],rate:[...this.rate].filter(([key])=>Number(key.split(':')[1])>=bucket),eventCount:this.totalCount};
 }
 static restore(record){
  const out=new TrustedInputLedger(record.header);
  if(!Number.isSafeInteger(record.eventCount)||record.eventCount<0||record.eventCount>MAX_EVENTS||!Number.isSafeInteger(record.lastTick)||record.lastTick<0||record.lastTick>MAX_TICK)throw Error('Invalid trusted ledger checkpoint');
  out.lastTick=record.lastTick;out.lastSeq=new Map(record.lastSeq);out.rate=new Map(record.rate);out.priorEventCount=record.eventCount;out.totalCount=record.eventCount;return out;
 }
 finalize(endTick,eventPrefix=[]){
  if(!Number.isSafeInteger(endTick)||endTick<this.lastTick||endTick>MAX_TICK)throw Error('Invalid end tick');
  if(!Array.isArray(eventPrefix)||eventPrefix.length!==this.priorEventCount)throw Error('Missing trusted event prefix');
  const events=[...eventPrefix,...this.events].sort((x,y)=>x.tick-y.tick||x.slot-y.slot||x.seq-y.seq);
  return Object.freeze({header:this.header,endTick,events:Object.freeze(events)});
 }
}
// PostgreSQL JSONB and other serializers can reorder object keys. Canonical
// bytes must not depend on insertion order. Arrays preserve event order.
function ordered(value){if(Array.isArray(value))return value.map(ordered);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,ordered(value[k])]));return value;}
export const canonicalReplayJSON=replay=>JSON.stringify(ordered(replay));
export async function replayDigest(replay){
 const raw=new TextEncoder().encode(canonicalReplayJSON(replay));
 return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),b=>b.toString(16).padStart(2,'0')).join('');
}
export function toEngineInput(event){
 const input={seq:event.seq};if(event.mx!==undefined){input.moveX=event.mx/1000;input.moveZ=event.mz/1000;}
 if(event.assist!==undefined)input.assist=event.assist;if(event.action){input.action=event.action;if(event.shot){input.shot=event.shot;input.power=event.power/1000;if(event.technique)input.technique=event.technique;}}
 return input;
}
