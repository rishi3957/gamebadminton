import {rallyTargetDepth,rallyTargetZone,SWIPE_COURT_DEPTH,SWIPE_LENGTH_LIMIT} from '../server/rally-context.mjs?v=145';
export const SWIPE_LENGTH_MAX=SWIPE_LENGTH_LIMIT;
export function swipeDistanceReadout(length,targetDepth){
 const value=Number.isFinite(length)?Math.max(0,Math.min(SWIPE_LENGTH_MAX,length)):0;
 const depth=Number.isFinite(targetDepth)?targetDepth:rallyTargetDepth(value);
 return {value,percent:value>1&&Math.round(value*100)===100?Math.ceil(value*1000)/10:Math.round(value*100),fill:100*Math.max(0,Math.min(SWIPE_LENGTH_MAX,depth/SWIPE_COURT_DEPTH))/SWIPE_LENGTH_MAX,band:rallyTargetZone(depth),depth};
}
export function createSwipeDistanceMeter(doc,powerMeter){
 const parent=powerMeter?.parentElement;
 if(!doc||!parent||parent.id!=='powerDock')return {paint(){},commit(){},clear(){},reset(){},element:null};
 const element=doc.createElement('div');element.id='arena-swipe-distance-meter';
 element.setAttribute('role','meter');element.setAttribute('aria-label','Swipe length and opponent court target depth');element.setAttribute('aria-valuemin','0');element.setAttribute('aria-valuemax','125');
 element.innerHTML='<span class="swipe-length-caption">SWIPE</span><strong class="swipe-length-value">0.0m</strong><span class="swipe-length-track"><i></i></span><small class="swipe-length-percent">0%</small><small class="swipe-length-zone">NET</small>';
 const number=element.querySelector('.swipe-length-value'),track=element.querySelector('.swipe-length-track i'),percent=element.querySelector('.swipe-length-percent'),zone=element.querySelector('.swipe-length-zone');parent.append(element);
 let current=swipeDistanceReadout(0),last=current;
 function draw(state){number.textContent=state.depth.toFixed(1)+'m';percent.textContent=state.percent+'%';zone.textContent=state.band==='over'?'OUT':state.band.toUpperCase();
  element.dataset.band=state.band;element.dataset.length=String(state.percent);element.dataset.targetDepth=String(Math.round(state.depth*100)/100);element.setAttribute('aria-valuenow',String(state.percent));element.setAttribute('aria-valuetext',state.percent+'% swipe, '+state.depth.toFixed(2)+' metres from net, '+state.band);element.title='Target: '+state.depth.toFixed(2)+' m beyond net';track.style.height=state.fill+'%';element.hidden=false;return state;}
 draw(current);
 return {element,paint(length,{targetDepth}={}){current=swipeDistanceReadout(length,targetDepth);return draw(current);},commit(){last=current;},clear(){current=last;draw(last);},reset(){last=current=swipeDistanceReadout(0);draw(current);}};
}
