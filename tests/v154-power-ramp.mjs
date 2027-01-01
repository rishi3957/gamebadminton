import assert from 'node:assert/strict';
import {swipePower,swipeLength,swipeDeadZone,serveSwipeDeadZone} from '../assets/swipe-shot.mjs';
const results=[];
for(const [width,height] of [[390,844],[844,390],[320,640],[1100,720]]){
 const edge=Math.min(width,height),dead=swipeDeadZone(width,height),full=Math.max(160,edge*.55);
 const d=t=>dead+t*(full-dead);
 const options={width,height,velocity:8};
 const power=t=>swipePower(d(t),options);
 // Reproduce the prior V153 default (before the reduced gain).
 const old=t=>.18+.82*(.38*t+.47+.15*t)*Math.min(1,t*9);
 for(const l of [.12,.25,.50,.75,.9]){assert.ok(power(l)<old(l));assert.ok(Math.abs(swipeLength(d(l),width,height)-l)<1e-9);}
 assert.ok(power(.13)<.42&&power(.50)<.63&&power(.80)<.86);
 assert.equal(power(1),1);assert.ok(power(.5)>power(.13)+.15);
 for(const raw of [.13,.5,.8,1])for(const sensitivity of [0,50,100,200,1000]){
  const p=swipePower(d(raw),{...options,powerSensitivity:sensitivity});
  assert.ok(p>=.18&&p<=1);
 }
 // Same direction/length, speed still matters, and the user can override
 // the natural ramp with an independent saved power sensitivity setting.
 assert.ok(swipePower(d(.5),options)>swipePower(d(.5),{...options,velocity:.35})+.12);
 assert.ok(swipePower(d(.5),{...options,powerSensitivity:50})<power(.5));
 assert.ok(swipePower(d(.5),{...options,powerSensitivity:200})>power(.5));
 // Service uses existing calibration, including fixed legacy serve.
 const sd=serveSwipeDeadZone(width,height)+.6*(full-serveSwipeDeadZone(width,height)),v=.8,t=.6,ss=(v-.2)/2.1,expected=.18+.82*(t*(.78+.22*ss)+.28*ss*(1-t)*Math.min(1,t*4));
 assert.ok(Math.abs(swipePower(sd,{width,height,velocity:v,serving:true})-expected)<1e-9);
 assert.equal(swipePower(sd,{...options,serving:true,fixedServe:true}),.58);
 results.push({viewport:[width,height],short:[Math.round(old(.13)*100),Math.round(power(.13)*100)],half:[Math.round(old(.5)*100),Math.round(power(.5)*100)],full:Math.round(power(1)*100)});
}
console.log('V154 slower power buildup, unchanged swipe depth and service PASS',results);
