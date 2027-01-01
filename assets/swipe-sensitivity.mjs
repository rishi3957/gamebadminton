// Local-device distance calibration, separate from raw swipe velocity,
// power, control geometry, and network rules. The calibrated length is
// already part of every measured rally/serve packet.
import {rallyTargetDepth} from '../server/rally-context.mjs?v=145';
import {sanitizeMultiplier,MAX_LENGTH_MULTIPLIER} from './swipe-multipliers.mjs?v=162';
export const SWIPE_SENSITIVITY_STORE='arena.swipe-sensitivity.v2';
export const SWIPE_POWER_SENSITIVITY_STORE='arena.swipe-power-sensitivity.v1';
export const SWIPE_VELOCITY_SENSITIVITY_STORE='arena.swipe-velocity-sensitivity.v1';
export const SWIPE_VELOCITY_POWER_SENSITIVITY_STORE='arena.swipe-velocity-power-sensitivity.v1';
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
export function loadSwipePowerSensitivity(storage){
 try{return sanitizeSwipeSensitivity(JSON.parse((storage??globalThis.localStorage)?.getItem(SWIPE_POWER_SENSITIVITY_STORE)??'null'));}catch{return DEFAULT_SWIPE_SENSITIVITY;}
}
export function saveSwipePowerSensitivity(value,storage){
 const n=sanitizeSwipeSensitivity(value);try{(storage??globalThis.localStorage)?.setItem(SWIPE_POWER_SENSITIVITY_STORE,JSON.stringify(n));}catch{}return n;
}
function loadFactor(key,storage){
 try{return sanitizeSwipeSensitivity(JSON.parse((storage??globalThis.localStorage)?.getItem(key)??'null'));}catch{return DEFAULT_SWIPE_SENSITIVITY;}
}
function saveFactor(key,value,storage){
 const n=sanitizeSwipeSensitivity(value);
 try{(storage??globalThis.localStorage)?.setItem(key,JSON.stringify(n));}catch{}return n;
}
export const loadSwipeVelocitySensitivity=storage=>loadFactor(SWIPE_VELOCITY_SENSITIVITY_STORE,storage);
export const saveSwipeVelocitySensitivity=(value,storage)=>saveFactor(SWIPE_VELOCITY_SENSITIVITY_STORE,value,storage);
export const loadSwipeVelocityPowerSensitivity=storage=>loadFactor(SWIPE_VELOCITY_POWER_SENSITIVITY_STORE,storage);
export const saveSwipeVelocityPowerSensitivity=(value,storage)=>saveFactor(SWIPE_VELOCITY_POWER_SENSITIVITY_STORE,value,storage);
// Velocity classification and velocity-to-power gain are separate. Only
// the former affects technique selection; neither edits the aiming length.
export function calibrateSwipeVelocity(raw,sensitivity=DEFAULT_SWIPE_SENSITIVITY,multiplier=1){
 return Math.min(8,Math.max(0,Number.isFinite(raw)?raw:0)*sanitizeSwipeSensitivity(sensitivity)/100*sanitizeMultiplier(multiplier));
}
export function calibrateVelocityPower(speed,sensitivity=DEFAULT_SWIPE_SENSITIVITY,multiplier=1){
 return Math.max(0,Math.min(1,Number.isFinite(speed)?speed:0))*sanitizeSwipeSensitivity(sensitivity)/100*sanitizeMultiplier(multiplier);
}
// At 100% the V145 court-depth mapping is byte-for-byte unchanged. For a
// fixed incomplete gesture raising the sensitivity increases its length.
// Above 100%, apply a real gain (1000% = 10x raw displacement) rather
// than extrapolating the cubic, which would reverse direction. Preserve
// the existing calibrated-length/network/physical overhit ceiling.
export function calibrateSwipeLength(raw,sensitivity=DEFAULT_SWIPE_SENSITIVITY,multiplier=1){
 const l=Math.max(0,Math.min(1.25,Number.isFinite(raw)?raw:0)),s=sanitizeSwipeSensitivity(sensitivity)/100;
 return Math.min(1.25,(s>1?l*s:l<=1?s*l+(1-s)*l**3:l)*sanitizeMultiplier(multiplier,MAX_LENGTH_MULTIPLIER));
}
// Power is independently calibrated on the normalized effort before its
// stamina ceiling is applied; no power setting changes the rally length.
export function calibrateSwipePowerEffort(effort,sensitivity=DEFAULT_SWIPE_SENSITIVITY,multiplier=1){
 // Unlike distance, power must remain adjustable even on a full-speed
 // full-length flick. A linear gain reaches minimum charge at 0%.
 return Math.min(1,Math.max(0,Math.min(1,Number.isFinite(effort)?effort:0))*sanitizeSwipeSensitivity(sensitivity)/100*sanitizeMultiplier(multiplier));
}
export function createSwipeSensitivityPanel(doc,initial,onChange,kind='length'){
 const root=doc.createElement('div');root.className='arena-swipe-sensitivity';
 const power=kind==='power',velocity=kind==='velocity',boost=kind==='velocity-power';
 const attribute=power?'data-swipe-power-sensitivity':velocity?'data-swipe-velocity-sensitivity':boost?'data-swipe-velocity-power-sensitivity':'data-swipe-sensitivity';
 const label=power?'Power sensitivity':velocity?'Velocity sensitivity':boost?'Velocity → power gain':'Length sensitivity';
 root.dataset.sensitivityKind=kind;
 root.innerHTML='<label>'+label+' <span class="arena-sensitivity-value"><output '+attribute+'-output class="arena-sensitivity-announcement"></output><input type="number" min="0" max="1000" step="1" inputmode="numeric" '+attribute+'-exact aria-label="Exact '+label.toLowerCase()+' percent">%</span><input type="range" '+attribute+' min="0" max="1000" step="1" aria-label="Swipe '+label.toLowerCase()+'"></label><small '+attribute+'-preview></small><button type="button" '+attribute+'-reset aria-label="Reset '+label.toLowerCase()+'">Reset 100%</button>';
 const find=suffix=>root.querySelector('['+attribute+suffix+']');
 const input=find(''),exact=find('-exact'),output=find('-output'),preview=find('-preview');
 let value=DEFAULT_SWIPE_SENSITIVITY;
 function set(next){
  value=sanitizeSwipeSensitivity(next);input.value=String(value);if(exact.value!==String(value))exact.value=String(value);output.textContent=value+'%';
  input.setAttribute('aria-valuetext',value+'% sensitivity');
  preview.textContent=velocity?'1.0 screen/s → '+calibrateSwipeVelocity(1,value).toFixed(2)+' screen/s':boost?'Speed bonus × '+(value/100).toFixed(2)+' (actual rally speed responds; shot type unchanged)':power?'50% base power → '+Math.round(100*(.18+.82*calibrateSwipePowerEffort((.50-.18)/.82,value)))+'%':value>100?'10% swipe target: '+rallyTargetDepth(calibrateSwipeLength(.1,value)).toFixed(2)+' m':'50% swipe target: '+rallyTargetDepth(calibrateSwipeLength(.5,value)).toFixed(2)+' m';
 }
 function change(next){set(next);onChange?.(value);}
 input.addEventListener('input',()=>change(Number(input.value)));
 // Exact entry preserves fine control at the bottom of the much wider
 // slider range. Zero length is the gentlest curve; zero power is minimum charge.
 // Don't clamp incomplete typed digits until commit.
 exact.addEventListener('input',()=>{const n=exact.valueAsNumber;if(Number.isInteger(n)&&n>=MIN_SWIPE_SENSITIVITY&&n<=MAX_SWIPE_SENSITIVITY)change(n);});
 exact.addEventListener('change',()=>change(Number.isFinite(exact.valueAsNumber)?exact.valueAsNumber:value));
 exact.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();exact.blur();}});
 find('-reset').addEventListener('click',()=>change(DEFAULT_SWIPE_SENSITIVITY));
 set(initial);
 return {root,get:()=>value,set};
}
