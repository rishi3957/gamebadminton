import assert from 'node:assert/strict';
import {highBackhandContact,emergencyTrick,deceptiveTrickEligible} from '../server/match-rules.js';
import {resolveSwipeStroke,swipeSoftTouch} from '../assets/swipe-intent.mjs';
import {swipeDirection,swipeDownward} from '../assets/swipe-shot.mjs';
for(const side of [-1,1]){
 for(const x of [-.201,-.20,-.199,.5])for(const height of [1.649,1.65,2.3]){
  assert.equal(highBackhandContact((side*x)*side,height),x<-.2&&height>=1.65);
 }
}
for(const [dx,dy] of [[0,60],[80,60],[-80,60],[60,60],[-60,60]]){
 const type=swipeDirection(dx,dy),downward=swipeDownward(dx,dy);
 assert.ok(downward);
 const out=resolveSwipeStroke(type,{height:1.65,depth:4,lateral:-.201,downward});
 assert.deepEqual(out,{shot:'smash',technique:'backhandSmash',label:'BH SMASH'});
 assert.notEqual(resolveSwipeStroke(type,{height:1.649,depth:4,lateral:-.201,downward}).technique,'backhandSmash');
 assert.notEqual(resolveSwipeStroke(type,{height:1.65,depth:4,lateral:-.20,downward}).technique,'backhandSmash');
 assert.notEqual(resolveSwipeStroke(type,{height:2.3,depth:4,lateral:-.201,downward,soft:true}).technique,'backhandSmash');
 assert.deepEqual(resolveSwipeStroke(type,{height:2.3,depth:4,lateral:-.201,downward,trickRequested:true}),{shot:'smash',technique:'backhandSmash',label:'BH SMASH',backhandPriority:true});
}
for(const [dx,dy] of [[60,0],[-60,0],[60,-60],[0,-60],[60,10]])assert.ok(!swipeDownward(dx,dy));
const trick={localX:-.6,localZ:.2,height:1.349,energy:100,remaining:0,manual:true};
assert.equal(emergencyTrick(trick),'behindBack');
assert.equal(emergencyTrick({...trick,height:1.35}),null);
assert.equal(emergencyTrick({...trick,height:1.65}),null);
assert.equal(deceptiveTrickEligible({...trick,height:2.3}),false);
console.log('V78 TRIGGER PASS: exact height and lateral boundaries, mirrored local coordinates, diagonal attack, soft and armed distinction, no high tricks');
