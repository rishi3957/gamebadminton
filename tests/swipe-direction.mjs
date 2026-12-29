import assert from 'node:assert/strict';
import {swipeDirection,SWIPE_DIRECTIONS} from '../assets/swipe-shot.mjs';
for(const [type,x,y] of SWIPE_DIRECTIONS)assert.equal(swipeDirection(x*60,y*60),type);
for(const [x,y] of [[0,0],[5,4],[-12,4],[17,0]])assert.equal(swipeDirection(x,y),null);
assert.equal(swipeDirection(NaN,20),null);
assert.equal(swipeDirection(0,20),'smash');
assert.equal(swipeDirection(60,40),'drive');assert.equal(swipeDirection(-40,60),'smash');
console.log('Six swipe directions, dead zone and boundary PASS');
