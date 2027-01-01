// One court-distance map shared with the actual flight planner.
import {rallyTargetDepth,rallyTargetZone,rallyTravelDistance,SWIPE_COURT_DEPTH,SWIPE_LENGTH_LIMIT} from '../server/rally-context.mjs?v=139';
export const SWIPE_LENGTH_MAX=SWIPE_LENGTH_LIMIT;
const maxTravel=rallyTravelDistance(SWIPE_LENGTH_MAX),clamp=n=>Math.max(0,Math.min(100,n));
export function swipeDistanceReadout(length,targetDepth,originDepth=0,serviceBack=null){
 const value=Number.isFinite(length)?Math.max(0,Math.min(SWIPE_LENGTH_MAX,length)):0;
 const origin=Number.isFinite(originDepth)?Math.max(0,originDepth):0;
 const depth=Number.isFinite(targetDepth)?targetDepth:rallyTargetDepth(value,origin);
 const travel=Math.max(0,depth+origin),serving=Number.isFinite(serviceBack);
 const band=serving&&depth>0&&depth<1.98-.022?'short':serving&&depth>serviceBack+.022?'over':rallyTargetZone(depth);
 return {value,percent:Math.round(value*100),fill:clamp(100*travel/maxTravel),band,depth,travel,origin,
  shortMark:serving?clamp(100*(origin+1.98)/maxTravel):null,marks:[origin,origin+2.15,origin+4.45,origin+(serving?serviceBack:SWIPE_COURT_DEPTH)].map(d=>clamp(100*d/maxTravel))};
}

/** Always-visible left rail in Swipe mode. Retain the last completed
 * gesture; a cancelled gesture restores that value. */
export function createSwipeDistanceMeter(doc,powerMeter){
 const parent=powerMeter?.parentElement;
 if(!doc||!parent||parent.id!=='powerDock')return {paint(){},commit(){},clear(){},reset(){},element:null};
 const element=doc.createElement('div');
 element.id='arena-swipe-distance-meter';
 element.hidden=false;
 element.setAttribute('role','meter');
 element.setAttribute('aria-label','Swipe travel distance and intended court depth');
 element.setAttribute('aria-valuemin','0');
 element.setAttribute('aria-valuemax','125');
 element.innerHTML='<span class="swipe-length-caption">SWIPE</span><strong class="swipe-length-value">0.0m</strong><span class="swipe-length-track"><i></i></span><small class="swipe-length-percent">0%</small><small class="swipe-length-zone">NET</small>';
 const number=element.querySelector('.swipe-length-value'),track=element.querySelector('.swipe-length-track i'),percent=element.querySelector('.swipe-length-percent'),zone=element.querySelector('.swipe-length-zone'),rail=element.querySelector('.swipe-length-track');
 parent.append(element);
 let current=swipeDistanceReadout(0,0),last=current;
 function draw(state){
  number.textContent=state.travel.toFixed(1)+'m';
  percent.textContent=state.percent+'%';
  zone.textContent=state.band==='over'?'OUT':state.band.toUpperCase();
  element.dataset.band=state.band;
  element.dataset.length=String(state.percent);
  element.dataset.targetDepth=String(Math.round(state.depth*100)/100);
  element.dataset.travel=String(Math.round(state.travel*100)/100);
  element.setAttribute('aria-valuenow',String(state.percent));
  element.setAttribute('aria-valuetext',state.percent+'% swipe length, '+state.travel.toFixed(2)+' meters travel, '+state.band+' target');
  element.title=state.travel.toFixed(2)+' m travel; '+(state.depth<=0?'net fault risk':state.band==='short'?'short-service fault risk':state.depth.toFixed(2)+' m into opposite court');
  track.style.height=state.fill+'%';
  const [net,front,mid,baseline]=state.marks;
  const short=state.shortMark;
  const near=short===null?`#2f6266 ${net}% ${front}%`:`#9a693b ${net}% ${short}%,#2f6266 ${short}% ${front}%`;
  rail.style.background=`linear-gradient(to top,#7b463c 0 ${net}%,${near},#1f4f64 ${front}% ${mid}%,#21405d ${mid}% ${baseline}%,#763e3e ${baseline}% 100%)`;
  rail.style.setProperty?.('--net-mark',net+'%');
  rail.style.setProperty?.('--front-mark',front+'%');
  rail.style.setProperty?.('--mid-mark',mid+'%');
  rail.style.setProperty?.('--back-mark',baseline+'%');
  element.hidden=false;
  return state;
 }
 draw(current);
 return {element,
  paint(length,{targetDepth,originDepth,serviceBack}={}){current=swipeDistanceReadout(length,targetDepth,originDepth,serviceBack);return draw(current);},
  commit(){last=current;},
  clear(){current=last;draw(last);},
  reset(){last=current=swipeDistanceReadout(0,0);draw(last);}
 };
}
