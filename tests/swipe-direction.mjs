import assert from 'node:assert/strict';
import {DEFAULT_SHOT_INPUT,SHOT_INPUT_STORE,preferredShotInput,swipeDirection,SWIPE_DIRECTIONS,swipeDeadZone,swipePower,swipeEventTime,swipeLateralAim,trickDirection,TRICK_DIRECTIONS} from '../assets/swipe-shot.mjs';
for(const [type,x,y] of SWIPE_DIRECTIONS)assert.equal(swipeDirection(x*60,y*60),type);
for(const [x,y] of [[0,0],[5,4],[-12,4],[17,0]])assert.equal(swipeDirection(x,y),null);
assert.equal(swipeDirection(NaN,20),null);
assert.equal(swipeDirection(0,20),'smash');
assert.equal(swipeDirection(60,40),'drive');assert.equal(swipeDirection(-40,60),'smash');
console.log('Six swipe directions, dead zone and boundary PASS');
for(const [type,x,y] of TRICK_DIRECTIONS)assert.equal(trickDirection(x*60,y*60),type);
for(const [x,y] of [[0,0],[5,4],[-12,4],[17,0],[NaN,20]])assert.equal(trickDirection(x,y),null);
assert.equal(trickDirection(50,-48,18,'tweener'),'tweener');assert.equal(trickDirection(75,-20,18,'tweener'),'reverseSlice');console.log('Four armed trick directions and boundary hysteresis PASS');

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
 assert.equal(swipePower(size,{...c,serving:true}),1);assert.equal(swipePower(size,{...c,serving:true,fixedServe:true}),.58);
}
assert.equal(swipePower(90,{width:390,height:844}),swipePower(90,{width:844,height:390}));
console.log('Viewport-scaled dead zone, directional hysteresis, distance-only monotonic intensity, stamina cap, variable local serves and fixed online serves PASS');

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

// Explicit placement is independent of shot family. A vertical stroke
// follows the contact lane; left/right angle steers identical stroke
// and power to opposite sides without changing the physics solver.
for(const [x,y] of [[0,-70],[3,100],[-5,-100]])assert.equal(Math.abs(swipeLateralAim(x,y)),0);
assert.equal(swipeLateralAim(6,3),null);assert.equal(swipeLateralAim(60,0),1);assert.equal(swipeLateralAim(-60,0),-1);
assert.ok(swipeLateralAim(30,-90)>0&&swipeLateralAim(30,-90)<swipeLateralAim(60,-60));
for(const mode of ['singles','doubles'])for(const [shot,stroke,y,z] of [['clear','forehand',2.1,3.5],['clear','backhand',2.1,3.5],['drop','drop',2.55,3.1],['net','net',1.55,1.4],['drive','drive',1.85,2.4],['smash','smash',2.9,3.5]]){
 const p={start:{x:.45,y,z},side:1,shot,stroke,serve:false,quality:1,power:.58,aim:-1,controlled:true,jumping:false,energy:100,difficulty:1,mode,from:0,random:()=>.5};
 const r=[-1,-.5,0,.5,1].map(swipeAim=>planShot({...p,swipeAim}));
 const x=r.map(a=>a.velocity.landing.x);
 assert.ok(x.every((v,i)=>i===0||v>x[i-1]),stroke+' lateral direction monotonic');
 assert.ok(x[0]<-1.5&&x[4]>1.5&&Math.abs(x[2]-.45)<.025,stroke+' explicit sides/straight lane');
 assert.ok(r.every(q=>legalLandingPure({a:p.start,b:q.velocity.landing,...q.velocity,duration:q.duration,serve:false,serviceLegal:true},mode)),stroke+' ordinary aimed returns legal');
 const serve={...p,shot:'drop',stroke:'shortServe',serve:true};
 assert.deepEqual(planShot({...serve,swipeAim:-1}),planShot({...serve,swipeAim:1}),'serve diagonal is not overridden');
 assert.deepEqual(planShot(p),planShot({...p,swipeAim:null}),'non-swipe legacy behavior unchanged');
}
console.log('Independent left/straight/right aim with all six stroke families, both formats, legal serve and legacy controls PASS');

// Steering must not revive the V60 short-swipe OUT problem. Compare a
// representative grid of contact lanes, heights, timing and shot families.
for(const distance of [35,80,100,160]){
 let faults=0,total=0;const power=swipePower(distance,{width:844,height:356});
 for(const [shot,stroke] of [['clear','forehand'],['clear','backhand'],['drive','drive'],['smash','smash'],['drop','drop'],['net','net']])for(const y of [1.4,1.9,2.4])for(const z of [1.5,3.5,5.5])for(const x of [-2.2,0,2.2])for(const quality of [.25,.45,.65,.85,1])for(const swipeAim of [-1,0,1]){
  const a={x,y,z},p=planShot({start:a,shot,stroke,side:1,serve:false,quality,power,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:0,random:()=>.5,swipeAim});
  total++;if(!legalLandingPure({a,b:p.velocity.landing,...p.velocity,duration:p.duration,serve:false,serviceLegal:true},'singles'))faults++;
 }
 if(distance<=100)assert.equal(faults,0,'ordinary directed swipes retain V61 calibration');else assert.ok(faults>200,'overcharged aimed shots can still go OUT');
 console.log('Directed swipe fault grid',distance,power.toFixed(3),faults+'/'+total);
}

assert.equal(DEFAULT_SHOT_INPUT,"swipe");
for(const [stored,expected] of [[null,"swipe"],["swipe","swipe"],["buttons","buttons"],["invalid","swipe"]])assert.equal(preferredShotInput({getItem:key=>{assert.equal(key,SHOT_INPUT_STORE);return stored;}}),expected);
assert.equal(preferredShotInput({getItem:()=>{throw Error("Storage disabled")}}),"swipe");
console.log("SWIPE DEFAULT PASS: fresh device and blocked storage, explicit button preference preserved");
