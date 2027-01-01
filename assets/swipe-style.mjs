// Presentation only. The actual input path, velocity and physics never
// depend on this preference or on whether a trail is visible.
export const TRAIL_STORE='arena.swipe-trail.v1';
export const DEFAULT_TRAIL=Object.freeze({visible:true,color:'#a6eaff',opacity:42,width:2.3});
export function sanitizeTrail(v){
 const clamp=(n,min,max,fallback)=>Number.isFinite(n)?Math.max(min,Math.min(max,n)):fallback;
 return {visible:typeof v?.visible==='boolean'?v.visible:DEFAULT_TRAIL.visible,
  color:typeof v?.color==='string'&&/^#[0-9a-f]{6}$/i.test(v.color)?v.color.toLowerCase():DEFAULT_TRAIL.color,
  opacity:Math.round(clamp(v?.opacity,0,100,DEFAULT_TRAIL.opacity)),
  width:Math.round(clamp(v?.width,1,6,DEFAULT_TRAIL.width)*10)/10};
}
export function loadTrail(storage){try{return sanitizeTrail(JSON.parse((storage??globalThis.localStorage)?.getItem(TRAIL_STORE)||'null'));}catch{return {...DEFAULT_TRAIL};}}
export function saveTrail(value,storage){const clean=sanitizeTrail(value);try{(storage??globalThis.localStorage)?.setItem(TRAIL_STORE,JSON.stringify(clean));}catch{}return clean;}
export function applyTrailStyle(el,value){const v=sanitizeTrail(value);el.style.setProperty('--swipe-trail-color',v.color);el.style.setProperty('--swipe-trail-opacity',String(v.opacity/100));el.style.setProperty('--swipe-trail-width',String(v.width));el.dataset.trailEnabled=String(v.visible);return v;}
// Raise the entire trace, not individual samples, so its curve/direction
// remains faithful while the finger no longer covers it. Near the top edge,
// reduce only the display offset to keep the complete visible stroke intact.
export function swipeTrailLift(points,width,height){
 if(!points.length)return 0;
 const edge=Math.min(width,height),desired=Math.max(96,Math.min(148,Number.isFinite(edge)?edge*.35:136));
 const top=Math.min(...points.map(p=>p[1]));
 return Math.max(0,Math.min(desired,top-6));
}
// Interpolating cubic spline: every sampled position is on the curve, with
// bounded control points so a tight turn does not overshoot the finger.
export function smoothTrailPath(points){
 if(!points.length)return '';
 const fmt=n=>Number(n.toFixed(2)),pair=(x,y)=>fmt(x)+','+fmt(y);
 let d='M'+pair(...points[0]);
 for(let i=0;i<points.length-1;i++){
  const a=points[i],b=points[i+1],p=points[i-1]||a,q=points[i+2]||b;
  const bound=(v,x,y)=>Math.max(Math.min(x,y),Math.min(Math.max(x,y),v));
  const c1=[bound(a[0]+(b[0]-p[0])/6,a[0],b[0]),bound(a[1]+(b[1]-p[1])/6,a[1],b[1])];
  const c2=[bound(b[0]-(q[0]-a[0])/6,a[0],b[0]),bound(b[1]-(q[1]-a[1])/6,a[1],b[1])];
  d+=' C'+pair(...c1)+' '+pair(...c2)+' '+pair(...b);
 }
 return d;
}
// Reusable controls panel for both desktop Settings and the mobile editor.
export function createTrailSettingsPanel(doc,initial,onChange){
 const root=doc.createElement('details');root.className='arena-trail-settings';root.innerHTML='<summary>Swipe trail appearance</summary><div class="arena-trail-preview" aria-hidden="true"><svg viewBox="0 0 240 42" preserveAspectRatio="xMidYMid meet"><path class="swipe-trail-glow" d="M18 32 Q66 38 110 20 T222 9"/><path class="swipe-trail-core" d="M18 32 Q66 38 110 20 T222 9"/><path class="swipe-trail-head" d="M138 13 Q174 4 222 9"/><circle class="swipe-trail-tip" cx="222" cy="9" r="2.3"/></svg></div><div class="arena-trail-options"><label><input type="checkbox" data-trail-visible> Show trail</label><label>Color <input type="color" data-trail-color aria-label="Swipe trail color"></label><label>Opacity <output data-trail-opacity-output></output><input type="range" data-trail-opacity min="0" max="100" step="1" aria-label="Swipe trail opacity"></label><label>Width <output data-trail-width-output></output><input type="range" data-trail-width min="1" max="6" step="0.1" aria-label="Swipe trail thickness"></label><button type="button" data-trail-reset>Reset trail</button></div>';
 let value=sanitizeTrail(initial);
 const $=s=>root.querySelector(s),preview=$('.arena-trail-preview'),visibility=$('[data-trail-visible]'),color=$('[data-trail-color]'),opacity=$('[data-trail-opacity]'),width=$('[data-trail-width]');
 function set(next){value=sanitizeTrail(next);visibility.checked=value.visible;color.value=value.color;opacity.value=String(value.opacity);width.value=String(value.width);$('[data-trail-opacity-output]').textContent=value.opacity+'%';$('[data-trail-width-output]').textContent=value.width+' px';applyTrailStyle(preview,value);}
 function change(patch){set({...value,...patch});onChange?.({...value});}
 visibility.addEventListener('change',()=>change({visible:visibility.checked}));color.addEventListener('input',()=>change({color:color.value}));opacity.addEventListener('input',()=>change({opacity:Number(opacity.value)}));width.addEventListener('input',()=>change({width:Number(width.value)}));$('[data-trail-reset]').addEventListener('click',()=>change(DEFAULT_TRAIL));
 set(value);return {root,get:()=>({...value}),set};
}
