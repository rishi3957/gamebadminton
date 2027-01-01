// Local-device distance calibration, separate from raw swipe velocity,
// power, control geometry, and network rules. The calibrated length is
// already part of every measured rally/serve packet.
import {rallyTargetDepth} from '../server/rally-context.mjs?v=145';
export const SWIPE_SENSITIVITY_STORE='arena.swipe-sensitivity.v2';
export const DEFAULT_SWIPE_SENSITIVITY=100,MIN_SWIPE_SENSITIVITY=0,MAX_SWIPE_SENSITIVITY=1000;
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
// At 100% the V145 court-depth mapping is byte-for-byte unchanged. For a
// fixed incomplete gesture raising the sensitivity increases its length.
// Above 100%, apply a real gain (1000% = 10x raw displacement) rather
// than extrapolating the cubic, which would reverse direction. Preserve
// the existing calibrated-length/network/physical overhit ceiling.
export function calibrateSwipeLength(raw,sensitivity=DEFAULT_SWIPE_SENSITIVITY){
 const l=Math.max(0,Math.min(1.25,Number.isFinite(raw)?raw:0)),s=sanitizeSwipeSensitivity(sensitivity)/100;
 return s>1?Math.min(1.25,l*s):l<=1?s*l+(1-s)*l**3:l;
}
export function createSwipeSensitivityPanel(doc,initial,onChange){
 const root=doc.createElement('div');root.className='arena-swipe-sensitivity';
 root.innerHTML='<label>Swipe sensitivity <span class="arena-sensitivity-value"><output data-swipe-sensitivity-output class="arena-sensitivity-announcement"></output><input type="number" min="0" max="1000" step="1" inputmode="numeric" data-swipe-sensitivity-exact aria-label="Exact swipe sensitivity percent">%</span><input type="range" data-swipe-sensitivity min="0" max="1000" step="1" aria-label="Swipe sensitivity"></label><small data-swipe-sensitivity-preview></small><button type="button" data-swipe-sensitivity-reset aria-label="Reset swipe sensitivity">Reset 100%</button>';
 const input=root.querySelector('[data-swipe-sensitivity]'),exact=root.querySelector('[data-swipe-sensitivity-exact]'),output=root.querySelector('[data-swipe-sensitivity-output]'),preview=root.querySelector('[data-swipe-sensitivity-preview]');
 let value=DEFAULT_SWIPE_SENSITIVITY;
 function set(next){
  value=sanitizeSwipeSensitivity(next);input.value=String(value);if(exact.value!==String(value))exact.value=String(value);output.textContent=value+'%';
  input.setAttribute('aria-valuetext',value+'% sensitivity');
  preview.textContent=value>100?'10% swipe: '+rallyTargetDepth(calibrateSwipeLength(.1,value)).toFixed(2)+' m':'50% swipe: '+rallyTargetDepth(calibrateSwipeLength(.5,value)).toFixed(2)+' m';
 }
 function change(next){set(next);onChange?.(value);}
 input.addEventListener('input',()=>change(Number(input.value)));
 // Exact entry preserves fine control at the bottom of the much wider
 // slider range. Zero is the gentlest cubic curve, not disabled input.
 // Don't clamp incomplete typed digits until commit.
 exact.addEventListener('input',()=>{const n=exact.valueAsNumber;if(Number.isInteger(n)&&n>=MIN_SWIPE_SENSITIVITY&&n<=MAX_SWIPE_SENSITIVITY)change(n);});
 exact.addEventListener('change',()=>change(Number.isFinite(exact.valueAsNumber)?exact.valueAsNumber:value));
 exact.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();exact.blur();}});
 root.querySelector('[data-swipe-sensitivity-reset]').addEventListener('click',()=>change(DEFAULT_SWIPE_SENSITIVITY));
 set(initial);
 return {root,get:()=>value,set};
}
