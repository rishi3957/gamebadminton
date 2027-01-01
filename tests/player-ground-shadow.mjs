import assert from 'node:assert/strict';
import {projectGround,paintGroundShadow,SHADOW_SPAN,SHADOW_RESOLUTION} from '../assets/player-ground-shadow.js';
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
