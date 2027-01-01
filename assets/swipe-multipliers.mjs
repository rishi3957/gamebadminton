// Direct gain stages, independent of persisted swipe sensitivity values.
// 1× preserves the original calibration, including the minimum hit power.
export const MULTIPLIER_STORE='arena.swipe-multipliers.v1';
export const MAX_LENGTH_MULTIPLIER=1;
export const MULTIPLIER_FIELDS=Object.freeze([
 ['length','Length target','Target distance after length sensitivity',MAX_LENGTH_MULTIPLIER],
 ['velocity','Swipe velocity','Calibrated speed and shot selection',10],
 ['lengthPower','Length → power','Power contributed by stroke length',10],
 ['velocityPower','Velocity → power','Power contributed by swipe speed',10],
 ['power','Total power','Final input effort above minimum charge',10],
 ['aim','Lateral aim','Cross-court steering strength',10],
 ['launch','Shuttle launch','Actual launch velocity; online rooms max 1×',1.5]
]);
const USER_MULTIPLIER_FIELDS=MULTIPLIER_FIELDS.filter(([key])=>key==='length'||key==='launch');
export const DEFAULT_MULTIPLIERS=Object.freeze(Object.fromEntries(MULTIPLIER_FIELDS.map(([key])=>[key,1])));
export function sanitizeMultiplier(value,max=10){
 return Number.isFinite(value)?Math.round(Math.max(0,Math.min(max,value))*100)/100:1;
}
export function sanitizeMultipliers(value){
 return Object.fromEntries(MULTIPLIER_FIELDS.map(([key,,,max])=>[key,sanitizeMultiplier(value?.[key],max)]));
}
// Hidden legacy factors must not keep affecting live shots without a UI
// to reset them. Preserve the two visible choices from older saved settings.
export function sanitizeUserMultipliers(value){
 const result={...DEFAULT_MULTIPLIERS};
 for(const [key,,,max] of USER_MULTIPLIER_FIELDS)result[key]=sanitizeMultiplier(value?.[key],max);
 return result;
}
export function loadSwipeMultipliers(storage){
 try{return sanitizeUserMultipliers(JSON.parse((storage??globalThis.localStorage)?.getItem(MULTIPLIER_STORE)??'null'));}
 catch{return {...DEFAULT_MULTIPLIERS};}
}
export function saveSwipeMultipliers(value,storage){
 const m=sanitizeUserMultipliers(value);
 try{(storage??globalThis.localStorage)?.setItem(MULTIPLIER_STORE,JSON.stringify(m));}catch{}
 return m;
}
export function createSwipeMultiplierPanel(doc,initial,onChange){
 const root=doc.createElement('details');root.className='arena-swipe-multipliers';root.dataset.swipeMultipliers='';
 root.innerHTML='<summary>Advanced swipe multipliers</summary><p>1× = original. Combine with sensitivity for finer calibration.</p><div class="arena-multiplier-grid"></div><button type="button" data-swipe-multiplier-reset-all>Reset all to 1×</button>';
 const grid=root.querySelector('.arena-multiplier-grid'),controls={};
 let value=sanitizeUserMultipliers(initial);
 for(const [key,label,hint,max] of USER_MULTIPLIER_FIELDS){
  const card=doc.createElement('div');card.className='arena-swipe-sensitivity arena-multiplier-card';
  card.innerHTML='<label>'+label+' <span class="arena-sensitivity-value"><output class="arena-sensitivity-announcement" data-multiplier-output="'+key+'"></output><input type="number" min="0" max="'+max+'" step=".01" inputmode="decimal" data-swipe-multiplier-exact="'+key+'" aria-label="'+label+' multiplier exact">×</span><input type="range" min="0" max="'+max+'" step=".01" data-swipe-multiplier="'+key+'" aria-label="'+label+' multiplier"></label><small>'+hint+'</small><button type="button" data-swipe-multiplier-reset="'+key+'">1×</button>';
  grid.append(card);const slider=card.querySelector('input[type=range]'),exact=card.querySelector('input[type=number]'),output=card.querySelector('output');
  controls[key]={slider,exact,output};
  const change=n=>{value={...value,[key]:sanitizeMultiplier(n,max)};paint(key);onChange?.({...value});};
  slider.addEventListener('input',()=>change(Number(slider.value)));
  exact.addEventListener('input',()=>{const n=exact.valueAsNumber;if(Number.isFinite(n)&&n>=0&&n<=max)change(n)});
  exact.addEventListener('change',()=>change(Number.isFinite(exact.valueAsNumber)?exact.valueAsNumber:value[key]));
  exact.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();exact.blur();}});
  card.querySelector('button').addEventListener('click',()=>change(1));
 }
 function paint(key){const {slider,exact,output}=controls[key],n=value[key];slider.value=String(n);if(Number(exact.value)!==n||exact.value==='')exact.value=String(n);output.textContent=n+'×';slider.setAttribute('aria-valuetext',n+' times');}
 function set(next){value=sanitizeUserMultipliers(next);for(const [key] of USER_MULTIPLIER_FIELDS)paint(key);}
 root.querySelector('[data-swipe-multiplier-reset-all]').addEventListener('click',()=>{set(DEFAULT_MULTIPLIERS);onChange?.({...value});});
 set(initial);return {root,get:()=>({...value}),set};
}
