import assert from 'node:assert/strict';
import {contactTimingGrade,timingQuality} from '../server/match-rules.js';
const g=(releaseDelta,contactDelta,markerDistance)=>contactTimingGrade({releaseDelta,contactDelta,markerDistance});
assert.equal(g(0,0,.10),'PERFECT');
assert.equal(g(.052,.052,.25),'PERFECT');
assert.equal(g(-.05,-.05,.30),'GOOD');
assert.equal(g(.09,.09,.20),'GOOD');
assert.equal(g(-.20,-.05,.10),'EARLY'); // buffered valid return is not perfect
assert.equal(g(.15,.15,.10),'LATE');
assert.equal(g(.015,.015,.48),'STRETCH');
assert.equal(g(-.03,-.03,.44),'GOOD');
assert.equal(g(0,.17,.15),'STRETCH');
assert.equal(timingQuality(.68,.3),1,'authoritative trajectory quality remains unchanged');
// Same release fraction on different plans must produce different judgement.
assert.equal(g((.68-.82)*1.5,0,.17),'EARLY');
assert.equal(g((.68-.68)*1.5,0,.17),'PERFECT');
assert.equal(g((.68-.58)*1.5,.15,.17),'LATE');
console.log('CONTACT TIMING GRADE PASS: narrow true window, buffered early, late, stretch, planned-time relative, trajectory unchanged');
