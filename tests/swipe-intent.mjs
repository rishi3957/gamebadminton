import assert from 'node:assert/strict';
import {resolveSwipeStroke,swipeSoftTouch} from '../assets/swipe-intent.mjs';
import {visualStrokeType,sampleBadmintonStroke} from '../assets/badminton-kinetics.js';
import {planShot} from '../server/match-rules.js';
import {legalLandingPure} from '../server/shuttle-physics.js';
import {swipePower} from '../assets/swipe-shot.mjs';
const motion={distance:55,width:844,height:356,moves:5};
assert.equal(swipeSoftTouch({...motion,travelMs:250}),true);
assert.equal(swipeSoftTouch({...motion,travelMs:40}),false);
assert.equal(swipeSoftTouch({...motion,travelMs:1500,moves:1}),false,'stationary hold is not soft');
assert.equal(swipeSoftTouch({...motion,distance:170,travelMs:800}),false,'long powerful swipe not touch');
assert.equal(swipeSoftTouch({...motion,width:356,height:844,travelMs:250}),true);
let count=0;
for(const [height,depth] of [[.95,1.6],[1.6,3.2],[2.2,5.2]])for(const backhand of [false,true])for(const lateral of [-.7,0,.7]){
 const c={height,depth,backhand,lateral},bh=backhand||lateral<-.45;
 const gentle=resolveSwipeStroke('smash',{...c,soft:true}),explicit=resolveSwipeStroke('drop',c),hard=resolveSwipeStroke('smash',{...c,soft:false});
 assert.deepEqual(gentle,explicit);
 assert.equal(gentle.shot,'drop');assert.equal(gentle.technique,bh?'backhandDrop':'drop');
 assert.equal(gentle.label,(bh?'BH ':'')+(height<1.75?'LOW ARM DROP':'OVERHEAD DROP'));
 assert.equal(visualStrokeType(gentle.technique,height,depth),height<1.75?(bh?'backhandLowDrop':'forehandLowDrop'):(bh?'rearBackhandDrop':'drop'));
 assert.equal(hard.shot,height>=1.85?'smash':height<1.52?'clear':'drive');
 for(const mode of ['singles','doubles'])for(const swipeAim of [-1,0,1]){
  const start={x:0,y:height,z:depth},p=planShot({start,shot:gentle.shot,stroke:gentle.technique,side:1,serve:false,quality:1,power:swipePower(55,motion),aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode,from:0,random:()=>.5,swipeAim});
  assert.ok(legalLandingPure({a:start,b:p.velocity.landing,...p.velocity,duration:p.duration,serve:false,serviceLegal:true},mode),JSON.stringify({height,depth,backhand,lateral,swipeAim,mode,p}));
  assert.ok(swipeAim===0?Math.abs(p.velocity.landing.x)<.03:Math.sign(p.velocity.landing.x)===swipeAim);count++;
 }
}
assert.equal(resolveSwipeStroke('net',{height:2.2,depth:4}).shot,'drop');
assert.equal(resolveSwipeStroke('net',{height:1.2,depth:1.3}).shot,'net');
assert.equal(resolveSwipeStroke('forehand',{height:1.2,depth:4}).label,'FOREHAND LIFT');
assert.equal(resolveSwipeStroke('smash',{height:2.5,depth:4,jump:true}).technique,'jumpSmash');
assert.equal(resolveSwipeStroke('smash',{height:2.5,depth:4,jump:true,backhand:true}).technique,'backhandSmash');
for(const [low,high] of [['forehandLowDrop','drop'],['backhandLowDrop','backhandDrop']]){
 const prep=sampleBadmintonStroke({type:low,phase:'prep',t:.7}),above=sampleBadmintonStroke({type:high,phase:'prep',t:.7});
 assert.ok(prep.hand[1]<1.2&&above.hand[1]>1.4,'distinct arm load');
 const carry=sampleBadmintonStroke({type:low,phase:'post',t:.33}),lift=sampleBadmintonStroke({type:low==='forehandLowDrop'?'forehandLift':'backhandLift',phase:'post',t:.33});
 assert.ok(carry.tip[1]<lift.tip[1]-.25,'low drop checks followthrough vs lift');
}
console.log('SWIPE INTENT PASS: '+count+' low/mid/overhead aimed touch trajectories; distance, active speed, reach-safe selection and distinct checked releases');
