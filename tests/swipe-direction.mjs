import assert from 'node:assert/strict';
import {swipeDirection,SWIPE_DIRECTIONS,swipeDeadZone,swipePower,swipeEventTime} from '../assets/swipe-shot.mjs';
for(const [type,x,y] of SWIPE_DIRECTIONS)assert.equal(swipeDirection(x*60,y*60),type);
for(const [x,y] of [[0,0],[5,4],[-12,4],[17,0]])assert.equal(swipeDirection(x,y),null);
assert.equal(swipeDirection(NaN,20),null);
assert.equal(swipeDirection(0,20),'smash');
assert.equal(swipeDirection(60,40),'drive');assert.equal(swipeDirection(-40,60),'smash');
console.log('Six swipe directions, dead zone and boundary PASS');

assert.equal(swipeDeadZone(100,80),12);assert.equal(swipeDeadZone(200,200),19);assert.equal(swipeDeadZone(800,500),24);
assert.equal(swipeDirection(13,0,swipeDeadZone(100,80)),'drive');assert.equal(swipeDirection(13,0,swipeDeadZone(250,250)),null);
const v=(deg,r=80)=>[r*Math.sin(deg*Math.PI/180),-r*Math.cos(deg*Math.PI/180)];
assert.equal(swipeDirection(...v(24),18,'forehand'),'forehand','small boundary tremor preserves selection');
assert.equal(swipeDirection(...v(36),18,'forehand'),'drop','intentional turn changes selection');
for(const stamina of [0,15,30,59,60,100])for(const [type] of SWIPE_DIRECTIONS)for(const backhand of [false,true]){
 const c={type,stamina,backhand},p=swipePower(0,c),cap=stamina>=60?1:.56+.44*stamina/60;
 let prior=p;for(let ms=1;ms<=1300;ms++){const n=swipePower(ms,c);assert.ok(n>=prior-1e-12&&n<=cap+1e-12);prior=n;}
 assert.equal(swipePower(81,c),swipePower(82,c));assert.equal(swipePower(1300,c),cap);
 assert.equal(p,Math.min(type==='forehand'&&!backhand?.32:.58,cap));
 assert.equal(swipePower(1200,{...c,serving:true}),.58);
}
console.log('Scaled dead zones, direction hysteresis, monotonic swipe-only power, stamina cap and fixed serves PASS');

assert.equal(swipeEventTime(470,500,1700000000000),470);
assert.equal(swipeEventTime(1700000000470,500,1700000000000),470);
for(const bad of [NaN,-5,600,1700000000600])assert.equal(swipeEventTime(bad,500,1700000000000),500);
assert.equal(swipeEventTime(0,20000,1700000000000),20000);
console.log('Monotonic and epoch event timestamps with bounded fallback PASS');
