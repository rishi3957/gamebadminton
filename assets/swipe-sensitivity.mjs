import {DEFAULT_SELF_COURT_SENSITIVITY,sanitizeSelfCourtSensitivity} from './self-court-sensitivity.mjs?v=144';
// Local-device distance calibration, separate from raw swipe velocity,
// power, control geometry, and network rules. The calibrated length is
// already part of every measured rally/serve packet.
import {rallyTravelDistance} from '../server/rally-context.mjs?v=139';
export const SWIPE_SENSITIVITY_STORE='arena.swipe-sensitivity.v1';
export const DEFAULT_SWIPE_SENSITIVITY=60,MIN_SWIPE_SENSITIVITY=20,MAX_SWIPE_SENSITIVITY=1000;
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
// fixed incomplete gesture raising the sensitivity increases its length.
// Above 100%, apply a real gain (1000% = 10x raw displacement) rather
// than extrapolating the cubic, which would reverse direction. Preserve
// the existing calibrated-length/network/physical overhit ceiling.
export function calibrateSwipeLength(raw,sensitivity=DEFAULT_SWIPE_SENSITIVITY){
 const l=Math.max(0,Math.min(1.25,Number.isFinite(raw)?raw:0)),s=sanitizeSwipeSensitivity(sensitivity)/100;
 return s>1?Math.min(1.25,l*s):l<=1?s*l+(1-s)*l**3:l;
}
export function createSwipeSensitivityPanel(doc,initial,onChange,selfInitial=DEFAULT_SELF_COURT_SENSITIVITY,onSelfChange){
 const root=doc.createElement('div');root.className='arena-swipe-sensitivity';
 root.innerHTML='<label>Swipe sensitivity <span class="arena-sensitivity-value"><output data-swipe-sensitivity-output class="arena-sensitivity-announcement"></output><input type="number" min="20" max="1000" step="1" inputmode="numeric" data-swipe-sensitivity-exact aria-label="Exact swipe sensitivity percent">%</span><input type="range" data-swipe-sensitivity min="20" max="1000" step="1" aria-label="Swipe travel sensitivity"></label><small data-swipe-sensitivity-preview></small><button type="button" data-swipe-sensitivity-reset aria-label="Reset swipe sensitivity">Reset 60%</button>';
 const input=root.querySelector('[data-swipe-sensitivity]'),exact=root.querySelector('[data-swipe-sensitivity-exact]'),output=root.querySelector('[data-swipe-sensitivity-output]'),preview=root.querySelector('[data-swipe-sensitivity-preview]');
 const own=doc.createElement('div');own.className='arena-self-court-sensitivity';
 own.innerHTML='<label>Self Court Sensitivity <span class="arena-sensitivity-value"><output data-self-court-output></output></span><input type="range" min="20" max="1000" step="10" data-self-court-sensitivity aria-label="Self court sensitivity"></label><small data-self-court-preview></small><button type="button" data-self-court-reset>Reset 200%</button>';
 root.append(own);
 const ownInput=own.querySelector('input'),ownOutput=own.querySelector('output'),ownPreview=own.querySelector('small');
 let self=DEFAULT_SELF_COURT_SENSITIVITY;
 function setSelf(n){self=sanitizeSelfCourtSensitivity(n);ownInput.value=String(self);ownOutput.textContent=self+'%';ownInput.setAttribute('aria-valuetext',self+'%');ownPreview.textContent='Rear court to net: '+(6/(self/100)).toFixed(2)+' m swipe travel';}
 function changeSelf(n){setSelf(n);onSelfChange?.(self);}
 ownInput.addEventListener('input',()=>changeSelf(Number(ownInput.value)));
 own.querySelector('button').addEventListener('click',()=>changeSelf(DEFAULT_SELF_COURT_SENSITIVITY));
 setSelf(selfInitial);
 let value=DEFAULT_SWIPE_SENSITIVITY;
 function set(next){
  value=sanitizeSwipeSensitivity(next);input.value=String(value);if(exact.value!==String(value))exact.value=String(value);output.textContent=value+'%';
  input.setAttribute('aria-valuetext',value+'% sensitivity');
  preview.textContent=value>100?'10% swipe: '+rallyTravelDistance(calibrateSwipeLength(.1,value)).toFixed(2)+' m · max travel: 16.75 m':'Half swipe: '+rallyTravelDistance(calibrateSwipeLength(.5,value)).toFixed(2)+' m travel · full swipe: 13.4 m';
 }
 function change(next){set(next);onChange?.(value);}
 input.addEventListener('input',()=>change(Number(input.value)));
 // Exact entry preserves fine control at the bottom of the much wider
 // slider range. Don't clamp incomplete typed digits until commit.
 exact.addEventListener('input',()=>{const n=exact.valueAsNumber;if(Number.isInteger(n)&&n>=MIN_SWIPE_SENSITIVITY&&n<=MAX_SWIPE_SENSITIVITY)change(n);});
 exact.addEventListener('change',()=>change(Number.isFinite(exact.valueAsNumber)?exact.valueAsNumber:value));
 exact.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();exact.blur();}});
 root.querySelector('[data-swipe-sensitivity-reset]').addEventListener('click',()=>change(DEFAULT_SWIPE_SENSITIVITY));
 set(initial);
 return {root,get:()=>value,set,getSelf:()=>self,setSelf};
}
