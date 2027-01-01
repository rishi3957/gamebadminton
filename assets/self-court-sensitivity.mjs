// Calibrate the distance on the hitter's own side separately. Once the
// virtual stroke reaches the net, every remaining metre is 1:1 again.
// A tiny swipe can still land before the net; no free teleport or fault bypass.
export const DEFAULT_SELF_COURT_SENSITIVITY=200,MIN_SELF_COURT_SENSITIVITY=20,MAX_SELF_COURT_SENSITIVITY=1000;
export const SELF_COURT_STORE='arena.self-court-sensitivity.v1';
export function sanitizeSelfCourtSensitivity(n,fallback=DEFAULT_SELF_COURT_SENSITIVITY){
 return Number.isFinite(n)?Math.round(Math.max(MIN_SELF_COURT_SENSITIVITY,Math.min(MAX_SELF_COURT_SENSITIVITY,n))):fallback;
}
export function loadSelfCourtSensitivity(storage){try{return sanitizeSelfCourtSensitivity(JSON.parse((storage??globalThis.localStorage)?.getItem(SELF_COURT_STORE)??'null'));}catch{return DEFAULT_SELF_COURT_SENSITIVITY;}}
export function saveSelfCourtSensitivity(n,storage){n=sanitizeSelfCourtSensitivity(n);try{(storage??globalThis.localStorage)?.setItem(SELF_COURT_STORE,JSON.stringify(n));}catch{}return n;}
export function selfCourtLength(length,originDepth,sensitivity=100){
 if(!Number.isFinite(length))return length;
 const own=Math.max(0,Number.isFinite(originDepth)?originDepth:0),gain=sanitizeSelfCourtSensitivity(sensitivity,100)/100;
 const normalized=Math.max(0,Math.min(1.25,length));if(gain===1||own===0)return normalized;
 const travel=13.4*normalized,cost=own/gain;
 return Math.max(0,Math.min(1.25,(travel<=cost?travel*gain:own+travel-cost)/13.4));
}
