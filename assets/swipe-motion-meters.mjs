import {swipeSpeedBand} from '../server/rally-context.mjs?v=145';
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export function swipeMotionReadout({velocity=0,velocityBonus=0,gainSetting=100}={}){
 const speed=clamp(Number.isFinite(velocity)?velocity:0,0,8);
 const bonus=clamp(Number.isFinite(velocityBonus)?velocityBonus:0,0,1);
 // Give the four actual technique bands visual space. The number itself
 // is the calibrated velocity in short viewport lengths per second.
 const fill=speed<=.65?speed/.65*25:speed<=1.05?25+(speed-.65)/.40*25:speed<=2.20?50+(speed-1.05)/1.15*30:80+(speed-2.20)/5.80*20;
 return {velocity:speed,velocityFill:fill,band:swipeSpeedBand(speed),bonus,bonusFill:100*bonus,gainSetting:clamp(Math.round(Number.isFinite(gainSetting)?gainSetting:100),0,10000)};
}
export function createSwipeMotionMeters(doc,parent){
 if(!doc||parent?.id!=='powerDock')return {paint(){},commit(){},clear(){},reset(){},setting(){}};
 const make=(id,label,aria,max)=>{
  const el=doc.createElement('div');el.id=id;el.className='arena-swipe-motion-meter';
  el.setAttribute('role','meter');el.setAttribute('aria-label',aria);el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax',String(max));
  el.innerHTML='<span class="swipe-motion-caption">'+label+'</span><strong>0</strong><span class="swipe-motion-track"><i></i></span><small></small>';
  parent.append(el);return {el,value:el.querySelector('strong'),fill:el.querySelector('i'),detail:el.querySelector('small')};
 };
 const speed=make('arena-swipe-velocity-meter','VELOCITY','Calibrated swipe velocity in screen lengths per second',8);
 const gain=make('arena-swipe-gain-meter','BOOST','Extra shot power from swipe velocity, percentage points',100);
 const textBand={slow:'SLOW',controlled:'MED',fast:'FAST','very-fast':'V.FAST'};
 let current=swipeMotionReadout(),last=current,hasCommit=false,drawn=null;
 function draw(state){
  const v=state.velocity.toFixed(2),bonus=Math.round(state.bonus*100),setting=state.gainSetting;
  const key=[v,state.band,bonus,setting].join(':');if(key===drawn)return;drawn=key;
  speed.value.textContent=v;speed.detail.textContent=textBand[state.band];speed.fill.style.height=state.velocityFill+'%';
  speed.el.dataset.velocity=v;speed.el.dataset.band=state.band;speed.el.setAttribute('aria-valuenow',v);speed.el.setAttribute('aria-valuetext',v+' screen lengths per second, '+state.band);
  speed.el.title='Measured velocity: '+v+' screen lengths/s · '+state.band;
  gain.value.textContent='+'+bonus+'%';gain.detail.textContent=setting>=1000?'G '+(setting/100).toFixed(1)+'×':'G '+setting+'%';gain.fill.style.height=state.bonusFill+'%';
  gain.el.dataset.bonus=String(bonus);gain.el.dataset.gainSetting=String(setting);
  gain.el.setAttribute('aria-valuenow',String(bonus));gain.el.setAttribute('aria-valuetext',bonus+' percentage points from velocity, gain setting '+setting+'%');
  gain.el.title='Speed contributes '+bonus+' percentage points · gain sensitivity '+setting+'%';
 }
 draw(current);
 return {paint(opts){current=swipeMotionReadout(opts);draw(current);},commit(){last=current;hasCommit=true;},clear(){current=last;draw(last);},reset(setting=100){hasCommit=false;last=current=swipeMotionReadout({gainSetting:setting});draw(current);},setting(setting){if(!hasCommit){last=current=swipeMotionReadout({gainSetting:setting});draw(current);}}};
}
