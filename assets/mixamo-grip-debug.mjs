/**
 * Opt-in, development-only grip controls. Native adapter owns the calibrated
 * local transform, never the panel. Display rotations in degrees, send radians.
 * resetGrip() is optional; otherwise captured first active transform is reset.
 * Call refresh() whenever the selected athlete changes or a new model loads.
 */
const DEG=180/Math.PI,RAD=Math.PI/180,AXES=['rx','ry','rz','px','py','pz'];
const CSS=`
.mixamo-grip-debug[hidden]{display:none!important}
.mixamo-grip-debug{position:fixed;z-index:10000;right:max(12px,env(safe-area-inset-right));top:max(12px,env(safe-area-inset-top));width:min(310px,calc(100vw - 24px));max-height:calc(100dvh - 24px);overflow:auto;box-sizing:border-box;padding:12px;border:1px solid #6e9eac;border-radius:12px;background:#0d1c28f5;color:#ecf5f6;font:13px/1.35 system-ui,sans-serif;box-shadow:0 8px 28px #0009;touch-action:manipulation;user-select:none}
.mixamo-grip-debug *{box-sizing:border-box}
.mixamo-grip-debug header,.mixamo-grip-debug .mgd-bottom,.mixamo-grip-debug .mgd-toggle{display:flex;align-items:center;justify-content:space-between;gap:10px}
.mixamo-grip-debug h2{font-size:14px;margin:0;color:#c5ef8a}
.mixamo-grip-debug p{font-size:11px;margin:5px 0 10px;color:#bad2dc}
.mixamo-grip-debug fieldset{padding:6px 0 9px;margin:0;border:0;min-width:0}
.mixamo-grip-debug legend{padding:0;font-size:11px;color:#a7cad2;text-transform:uppercase;letter-spacing:.10em}
.mixamo-grip-debug .mgd-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.mixamo-grip-debug label{font-size:11px;color:#d2e4e8;display:block}
.mixamo-grip-debug input[type=number]{font:600 14px/1.4 system-ui,sans-serif;display:block;width:100%;min-height:37px;border:1px solid #547684;border-radius:6px;color:white;background:#172c3c;padding:5px 4px;margin-top:4px}
.mixamo-grip-debug button{font:600 12px/1.2 system-ui,sans-serif;min-height:36px;cursor:pointer;color:#ebf7f6;background:#244354;border:1px solid #678a95;border-radius:7px;padding:6px 11px}
.mixamo-grip-debug button:hover{background:#315768}
.mixamo-grip-debug :focus-visible{outline:2px solid #d9fa94;outline-offset:2px}
.mixamo-grip-debug button[disabled],.mixamo-grip-debug input[disabled]{opacity:.5;cursor:default}
.mixamo-grip-debug .mgd-toggle{justify-content:flex-start;min-height:40px;font-size:13px;margin-bottom:6px}
.mixamo-grip-debug input[type=checkbox]{width:21px;height:21px;accent-color:#b8e583;margin:0}
.mixamo-grip-debug .mgd-status{min-height:1em;text-align:right;font-size:11px;color:#b5c9cf}
@media(max-height:400px) and (orientation:landscape){.mixamo-grip-debug{top:max(6px,env(safe-area-inset-top));right:max(6px,env(safe-area-inset-right));padding:9px;max-height:calc(100dvh - 12px)}.mixamo-grip-debug p{margin-bottom:5px}.mixamo-grip-debug fieldset{padding-bottom:4px}.mixamo-grip-debug .mgd-toggle{min-height:32px;margin-bottom:3px}.mixamo-grip-debug input[type=number]{min-height:32px}}
`;
export function installMixamoGripDebug({getState,applyGrip,setSkeleton,onChange,resetGrip,defaults}={}){
 if(typeof getState!=='function'||typeof applyGrip!=='function'||typeof setSkeleton!=='function')throw new TypeError('Grip debug requires adapter state and setters');
 const style=document.createElement('style');style.textContent=CSS;document.head.append(style);
 const panel=document.createElement('section');panel.className='mixamo-grip-debug';panel.hidden=true;panel.setAttribute('aria-label','Mixamo grip debugging');
 panel.innerHTML=`<header><h2>Mixamo • Racket calibration</h2><button type="button" data-mgd-close aria-label="Close grip debug panel">Close</button></header>
 <p>Local hand transform. Alt+G toggles this developer panel.</p>
 <label class="mgd-toggle"><input type="checkbox" data-mgd-skeleton> Show skeleton</label>
 <fieldset><legend>Rotation (degrees)</legend><div class="mgd-grid">${['X','Y','Z'].map(a=>`<label>${a} axis<input aria-label="Grip rotation ${a}, degrees" data-mgd-axis="r${a.toLowerCase()}" type="number" inputmode="decimal" step="1"></label>`).join('')}</div></fieldset>
 <fieldset><legend>Offset (metres)</legend><div class="mgd-grid">${['X','Y','Z'].map(a=>`<label>${a} axis<input aria-label="Grip offset ${a}, metres" data-mgd-axis="p${a.toLowerCase()}" type="number" inputmode="decimal" step="0.005"></label>`).join('')}</div></fieldset>
 <div class="mgd-bottom"><button type="button" data-mgd-reset>Reset calibration</button><span class="mgd-status" role="status" aria-live="polite"></span></div>`;
 document.body.append(panel);
 const fields=new Map([...panel.querySelectorAll('[data-mgd-axis]')].map(e=>[e.dataset.mgdAxis,e]));
 const checkbox=panel.querySelector('[data-mgd-skeleton]'),status=panel.querySelector('.mgd-status');
 let enabled=new URLSearchParams(location.search).get('rigdebug')==='1',active=false,baseline=null,disposed=false;
 const normalize=s=>Object.fromEntries(AXES.filter(k=>Number.isFinite(s?.[k])).map(k=>[k,s[k]]));
 const announce=t=>{if(status.textContent!==t)status.textContent=t;};
 const state=()=>getState()||{};
 function refresh({force=false}={}){
  if(disposed)return false;
  const s=state();active=!!s.active;
  if(active&&!baseline)baseline={...normalize(s),...normalize(defaults)};
  panel.hidden=!(enabled&&active);if(panel.hidden)return false;
  for(const [axis,input] of fields){if(!force&&document.activeElement===input)continue;const n=s[axis];input.disabled=!Number.isFinite(n);input.value=Number.isFinite(n)?String(+(axis[0]==='r'?(n*DEG).toFixed(2):n.toFixed(4))):'';}
  checkbox.checked=!!s.skeleton;
  return true;
 }
 function toggle(show=!enabled){enabled=!!show;refresh({force:true});if(!panel.hidden){announce('Grip ready');}return !panel.hidden;}
 function edit(e){
  const input=e.currentTarget,axis=input.dataset.mgdAxis,n=input.valueAsNumber;
  if(!active||!enabled||!Number.isFinite(n)){refresh({force:true});return;}
  const ok=applyGrip({[axis]:axis[0]==='r'?n*RAD:n});
  announce(ok===false?'Grip change unavailable':'Grip updated');refresh({force:true});
 }
 for(const input of fields.values()){
  input.addEventListener('change',edit);
  input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();input.blur();}});
 }
 checkbox.addEventListener('change',()=>{const ok=active&&enabled&&setSkeleton(checkbox.checked);announce(ok===false?'Skeleton unavailable':checkbox.checked?'Skeleton visible':'Skeleton hidden');refresh({force:true});});
 panel.querySelector('[data-mgd-reset]').addEventListener('click',()=>{if(!active||!enabled)return;
  const changed=typeof resetGrip==='function'?resetGrip():baseline&&applyGrip({...baseline});
  announce(changed===false?'Reset unavailable':'Calibration reset');refresh({force:true});
 });
 panel.querySelector('[data-mgd-close]').addEventListener('click',()=>toggle(false));
 // Do not let touch, pointer, mouse, wheel or typing inside the debug overlay
 // propagate to game swipe/joystick/keyboard handlers.
 for(const type of ['pointerdown','pointermove','pointerup','pointercancel','touchstart','touchmove','touchend','touchcancel','mousedown','mousemove','mouseup','click','dblclick','contextmenu','wheel','keyup','keydown','keypress'])panel.addEventListener(type,e=>e.stopPropagation());
 function shortcut(e){
  if(!e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.repeat||e.key.toLowerCase()!=='g')return;
  if(!state().active||e.target?.matches?.('input,textarea,select,[contenteditable="true"]'))return;
  e.preventDefault();e.stopImmediatePropagation();toggle();
 }
 window.addEventListener('keydown',shortcut,{capture:true});
 const unsubscribe=typeof onChange==='function'?onChange(()=>refresh()):null;
 refresh({force:true});
 return {element:panel,refresh,toggle,isOpen:()=>!panel.hidden,dispose(){if(disposed)return;disposed=true;window.removeEventListener('keydown',shortcut,{capture:true});if(typeof unsubscribe==='function')unsubscribe();panel.remove();style.remove();}};
}
