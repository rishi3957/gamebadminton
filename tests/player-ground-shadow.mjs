import assert from 'node:assert/strict';
import {projectGround,paintGroundShadow,shadowRefreshDue,SHADOW_SPAN,SHADOW_RESOLUTION} from '../assets/player-ground-shadow.js';
assert.deepEqual(projectGround({x:2,y:0,z:3}),{x:2,z:3});
assert.deepEqual(projectGround({x:2,y:-.2,z:3}),{x:2,z:3});
const ground=projectGround({x:2,y:1.8,z:3});assert.ok(Math.abs(ground.x-1.82)<1e-9);assert.ok(Math.abs(ground.z-2.316)<1e-9);
assert.ok(SHADOW_SPAN>=3&&SHADOW_RESOLUTION<=256);console.log('GROUND SHADOW PROJECTION PASS');

// Invalid visual rig coordinates must never reach a CanvasGradient or 2D
// ellipse call (these can throw on browser implementations).
const badShadow={plane:{visible:true},positions:{},c:null,m:null,canvas:null,mask:null};
assert.equal(paintGroundShadow(badShadow,{root:{visible:true,position:{x:NaN,z:1}},pro:{bones:{}}},0,true),false);
assert.equal(badShadow.plane.visible,false);
console.log('INVALID SHADOW COORDINATE GUARD PASS');

// 4 players on a 60 Hz Android presentation. Apart from initialization,
// at most one texture gets uploaded per frame; all retain ~8 Hz cadence.
const last=[0,0,0,0],counts=[0,0,0,0];for(let f=1;f<=240;f++){
 const now=f*1000/60;let uploads=0;
 for(let i=0;i<4;i++)if(shadowRefreshDue(now,last[i],125,125*i/4)){last[i]=now;counts[i]++;uploads++;}
 assert.ok(uploads<=1);
}
assert.ok(counts.every(n=>n>=31&&n<=33));console.log('Staggered mobile shadow uploads PASS',counts);
