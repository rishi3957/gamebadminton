import assert from 'node:assert/strict';
import {swipeDirection,SWIPE_DIRECTIONS,swipeDeadZone,swipePower,swipeEventTime} from '../assets/swipe-shot.mjs';
for(const [type,x,y] of SWIPE_DIRECTIONS)assert.equal(swipeDirection(x*60,y*60),type);
for(const [x,y] of [[0,0],[5,4],[-12,4],[17,0]])assert.equal(swipeDirection(x,y),null);
assert.equal(swipeDirection(NaN,20),null);
assert.equal(swipeDirection(0,20),'smash');
assert.equal(swipeDirection(60,40),'drive');assert.equal(swipeDirection(-40,60),'smash');
console.log('Six swipe directions, dead zone and boundary PASS');

assert.equal(swipeDeadZone(100,80),10);assert.equal(swipeDeadZone(844,390),10.92);assert.equal(swipeDeadZone(800,700),18);
assert.equal(swipeDirection(11,0,swipeDeadZone(100,80)),'drive');assert.equal(swipeDirection(13,0,swipeDeadZone(800,700)),null);
const v=(deg,r=80)=>[r*Math.sin(deg*Math.PI/180),-r*Math.cos(deg*Math.PI/180)];
assert.equal(swipeDirection(...v(24),18,'forehand'),'forehand','small boundary tremor preserves selection');
assert.equal(swipeDirection(...v(36),18,'forehand'),'drop','intentional turn changes selection');
for(const [width,height] of [[320,568],[844,390],[390,844],[960,640],[360,360]])for(const stamina of [0,15,30,59,60,100])for(const [type] of SWIPE_DIRECTIONS)for(const backhand of [false,true]){
 const c={width,height,type,stamina,backhand},dead=swipeDeadZone(width,height),cap=stamina>=60?1:.56+.44*stamina/60,size=Math.min(width,height);
 let prior=swipePower(dead,c);assert.equal(prior,.18);
 for(let px=dead;px<=size;px+=1){const n=swipePower(px,c);assert.ok(n>=prior-1e-12&&n<=cap+1e-12);prior=n;}
 assert.ok(Math.abs(swipePower(Math.max(160,size*.55),c)-cap)<1e-12);
 assert.ok(swipePower(size*.10,c)<swipePower(size*.30,c));
 assert.equal(swipePower(size,{...c,serving:true}),.58);
}
assert.equal(swipePower(90,{width:390,height:844}),swipePower(90,{width:844,height:390}));
console.log('Viewport-scaled dead zone, directional hysteresis, distance-only monotonic intensity, stamina cap and fixed serves PASS');

assert.equal(swipeEventTime(470,500,1700000000000),470);
assert.equal(swipeEventTime(1700000000470,500,1700000000000),470);
for(const bad of [NaN,-5,600,1700000000600])assert.equal(swipeEventTime(bad,500,1700000000000),500);
assert.equal(swipeEventTime(0,20000,1700000000000),20000);
console.log('Monotonic and epoch event timestamps with bounded fallback PASS');

// Same physical contact, aim and seed: changing only gesture length really
// changes shuttle landing depth through the authoritative match-rule path.
const {planShot}=await import('../server/match-rules.js');
const {legalLandingPure}=await import('../server/shuttle-physics.js');
for(const [stroke,shot,y,z] of [['forehand','clear',2.1,3.5],['backhand','clear',2.1,3.5],['drop','drop',2.55,3.1],['net','net',1.55,1.4],['drive','drive',1.85,2.4],['smash','smash',2.9,3.5]]){
 const depths=[];for(const distance of [35,90]){
  const power=swipePower(distance,{width:320,height:568}),a={x:.8,y,z},p=planShot({start:a,side:1,shot,stroke,serve:false,quality:1,power,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:0,random:()=>.5});
  const f={a,b:p.velocity.landing,...p.velocity,duration:p.duration,serve:false,serviceLegal:true};assert.ok(legalLandingPure(f,'singles'),stroke+' legal representative return');depths.push(-f.b.z);
 }
 assert.ok(depths[1]>depths[0]+.4,stroke+' longer swipe lands farther');console.log(stroke,depths.map(d=>d.toFixed(3)).join('m → ')+'m');
}

// Compact-window regression: a modest 80–100px swipe should not enter the
// old overcharge zone. Deliberate long swipes retain genuine fault risk.
for(const [size,distance] of [[240,80],[320,100],[356,100]]){
 const opts={width:844,height:size};const p=swipePower(distance,opts);assert.ok(p>.54&&p<.68);
 let ordinaryFaults=0,longFaults=0;
 for(const [stroke,shot] of [['forehand','clear'],['backhand','clear'],['drive','drive'],['smash','smash'],['drop','drop'],['net','net']])for(const quality of [.05,.25,.45,.65,.85,1])for(const y of [1.4,1.9,2.4])for(const z of [1.5,3.5,5.5])for(const randomValue of [.1,.5,.9]){
  const a={x:.8,y,z};for(const [power,full] of [[p,false],[swipePower(Math.max(160,size*.55),opts),true]]){
   const r=planShot({start:a,side:1,shot,stroke,quality,power,serve:false,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:0,random:()=>randomValue});
   const f={a,b:r.velocity.landing,...r.velocity,duration:r.duration,serve:false,serviceLegal:true};if(!legalLandingPure(f,'singles')){if(full)longFaults++;else ordinaryFaults++;}
  }
 }
 assert.ok(ordinaryFaults<=9,'modest gesture must avoid accidental overcharge');assert.ok(longFaults>400,'deliberate overcharge remains risky');console.log('Compact swipe calibration',size,distance,p.toFixed(3),ordinaryFaults,longFaults);
}
