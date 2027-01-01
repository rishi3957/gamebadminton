// Local-device distance calibration, separate from raw swipe velocity,
// power, control geometry, and network rules. The calibrated length is
// already part of every measured rally/serve packet.
import {rallyTravelDistance} from '../server/rally-context.mjs?v=139';
export const SWIPE_SENSITIVITY_STORE='arena.swipe-sensitivity.v1';
export const DEFAULT_SWIPE_SENSITIVITY=60,MIN_SWIPE_SENSITIVITY=20,MAX_SWIPE_SENSITIVITY=100;
export function sanitizeSwipeSensitivity(value){
 return Number.isFinite(value)?Math.round(Math.min(MAX_SWIPE_SENSITIVITY,Math.max(MIN_SWIPE_SENSITIVITY,value))):DEFAULT_SWIPE_SENSITIVITY;
}
export function loadSwipeSensitivity(storage){
 try{return sanitizeSwipeSensitivity(JSON.parse((storage??globalThis.localStorage)?.getItem(SWIPE_SENSITIVITY_STORE)??'null'));}catch{return DEFAULT_SWIPE_SENSITIVITY;}
}
export function saveSwipeSensitivity(value,storage){
 const n=sanitizeSwipeSensitivity(value);
 try{(storage??globalThis.localStorage)?.setItem(SWIPE_SENSITIVITY_STORE,JSON.stringify(n));}catch{}
 return n;
}
// At 60% the V139 fine-control curve is byte-for-byte unchanged. For a
// fixed incomplete gesture raising the sensitivity increases its length;
// every setting still reaches 100% at a full swipe and supports overhits.
export function calibrateSwipeLength(raw,sensitivity=DEFAULT_SWIPE_SENSITIVITY){
 const l=Math.max(0,Math.min(1.25,Number.isFinite(raw)?raw:0)),s=sanitizeSwipeSensitivity(sensitivity)/100;
 return l<=1?s*l+(1-s)*l**3:l;
}
export function createSwipeSensitivityPanel(doc,initial,onChange){
 const root=doc.createElement('div');root.className='arena-swipe-sensitivity';
 root.innerHTML='<label>Swipe sensitivity <output data-swipe-sensitivity-output></output><input type="range" data-swipe-sensitivity min="20" max="100" step="1" aria-label="Swipe travel sensitivity"></label><small data-swipe-sensitivity-preview></small><button type="button" data-swipe-sensitivity-reset aria-label="Reset swipe sensitivity">Reset 60%</button>';
 const input=root.querySelector('[data-swipe-sensitivity]'),output=root.querySelector('[data-swipe-sensitivity-output]'),preview=root.querySelector('[data-swipe-sensitivity-preview]');
 let value=DEFAULT_SWIPE_SENSITIVITY;
 function set(next){
  value=sanitizeSwipeSensitivity(next);input.value=String(value);output.textContent=value+'%';
  input.setAttribute('aria-valuetext',value+'% sensitivity');
  preview.textContent='Half swipe: '+rallyTravelDistance(calibrateSwipeLength(.5,value)).toFixed(2)+' m travel · full swipe: 13.4 m';
 }
 function change(next){set(next);onChange?.(value);}
 input.addEventListener('input',()=>change(Number(input.value)));
 root.querySelector('[data-swipe-sensitivity-reset]').addEventListener('click',()=>change(DEFAULT_SWIPE_SENSITIVITY));
 set(initial);
 return {root,get:()=>value,set};
}
