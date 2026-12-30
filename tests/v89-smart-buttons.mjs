import assert from 'node:assert/strict';
import {chooseSmartButton,isSmartButton} from '../server/match-rules.js';
import {sanitizeArenaInput} from '../multiplayer.js';
const choose=(action,height,depth,lateral=0,jump=false)=>chooseSmartButton(action,{height,depth,lateral,jump});
assert.equal(choose('smash',2.4,4,.3).technique,'smash');
assert.equal(choose('smash',2.4,4,.3,true).technique,'jumpSmash');
assert.equal(choose('smash',1.65,4,-.201).technique,'backhandSmash');
assert.equal(choose('smash',1.649,4,-.201).shot,'drive');
assert.equal(choose('smash',.75,4,-.5).technique,'backhand');
assert.equal(choose('smash',1.2,1.7).shot,'net');
assert.equal(choose('attack',2.3,5,-.55).technique,'backhandDrop');
assert.equal(choose('attack',2.1,3,.4).shot,'drive');
assert.equal(choose('attack',1.5,4,-.5).technique,'backhandDrive');
assert.equal(choose('attack',1.2,1.7).shot,'net');
assert.equal(choose('defend',.9,1.4).shot,'clear');
assert.equal(choose('auto',1.2,1.4,-.42).technique,'backhand');
assert.equal(choose('defend',2.4,5,-.5).technique,'backhand');
assert.equal(chooseSmartButton('defend',{serving:true}).shot,'drop');
assert.equal(chooseSmartButton('attack',{serving:true}).shot,'clear');
assert.equal(isSmartButton('drop'),false);assert.equal(choose('drop',2.4,5),null);
// All concrete shot/technique pairs remain valid in the existing network
// sanitizer; there is no auto-hit packet or new authoritative input shape.
let count=0;
for(const action of ['attack','defend','smash','auto'])for(const h of [.45,.9,1.2,1.65,1.84,2.1,3])for(const z of [1,3,6])for(const x of [-.6,-.21,.3]){
 const p=choose(action,h,z,x);assert.ok(['clear','drop','net','drive','smash'].includes(p.shot));assert.ok(sanitizeArenaInput({action:'shot',shot:p.shot,technique:p.technique,power:.58}));count++;
}
console.log('V89 SMART BUTTONS PURE PASS',count,'physical contact contexts');
