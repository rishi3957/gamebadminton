// Gesture-length HUD only: no shot power, contact eligibility or physics changes.
export const SWIPE_LENGTH_MAX=1.25;

export function swipeDistanceReadout(length,targetDepth){
 const value=Number.isFinite(length)?Math.max(0,Math.min(SWIPE_LENGTH_MAX,length)):0;
 const exact=Number.isFinite(targetDepth);
 const depth=exact?Math.abs(targetDepth):null;
 const band=exact?(depth<2.15?'front':depth<4.45?'mid':depth<=6.70?'rear':'over'):
  value<.30?'front':value<.70?'mid':value<=1?'rear':'over';
 return {value,percent:Math.round(value*100),fill:100*value/SWIPE_LENGTH_MAX,band,depth};
}

/** Call once after mounting the existing power meter. The independent,
 * noninteractive left rail inherits the shared dock's position and scale.
 * paint() and clear() use the existing power-meter lifecycle. */
export function createSwipeDistanceMeter(doc,powerMeter){
 const parent=powerMeter?.parentElement;
 if(!doc||!parent||parent.id!=='powerDock')return {paint(){},clear(){},element:null};
 const element=doc.createElement('div');
 element.id='arena-swipe-distance-meter';
 element.hidden=true;
 element.setAttribute('role','meter');
 element.setAttribute('aria-label','Swipe length and intended court depth');
 element.setAttribute('aria-valuemin','0');
 element.setAttribute('aria-valuemax','125');
 element.innerHTML='<span class="swipe-length-caption">LENGTH</span><strong class="swipe-length-value">0%</strong><span class="swipe-length-track"><i></i></span><small class="swipe-length-zone">FRONT</small>';
 const number=element.querySelector('.swipe-length-value'),track=element.querySelector('.swipe-length-track i'),zone=element.querySelector('.swipe-length-zone');
 parent.append(element);
 return {element,
  paint(length,{targetDepth}={}){
   const state=swipeDistanceReadout(length,targetDepth);
   number.textContent=state.percent+'%';
   zone.textContent=state.band.toUpperCase();
   element.dataset.band=state.band;
   element.dataset.length=String(state.percent);
   if(state.depth!==null)element.dataset.targetDepth=String(Math.round(state.depth*100)/100);else delete element.dataset.targetDepth;
   element.setAttribute('aria-valuenow',String(state.percent));
   element.setAttribute('aria-valuetext',state.percent+'% swipe length, '+state.band+' target');
   element.title=state.depth!==null?'Intended landing depth: '+state.depth.toFixed(2)+' m':'Intended target band: '+state.band;
   track.style.height=state.fill+'%';
   element.hidden=false;
   return state;
  },
  clear(){element.hidden=true;delete element.dataset.length;}
 };
}
