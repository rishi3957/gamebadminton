import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {serveRacketGuide,servePinchDirection} from '../assets/serve-stance.mjs';
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
for(const side of [-1,1])for(const height of [1.34,1.40,1.47]){
 const right=V(side,0,0),forward=V(0,0,-side),ball=V(.12*side,1.15,-.37*side),before=ball.clone(),shoulder=V(.215*side,height,-.02*side),shaftLength=.58,arm=.62;
 const neutral=serveRacketGuide(ball,shoulder,right,forward,shaftLength,arm);
 const short=serveRacketGuide(ball,shoulder,right,forward,shaftLength,arm,.44,false),flick=serveRacketGuide(ball,shoulder,right,forward,shaftLength,arm,.44,true);
 for(const g of [neutral,short,flick]){assert.ok(Math.abs(g.hand.distanceTo(g.tip)-shaftLength)<1e-8);assert.ok(g.hand.distanceTo(shoulder)<=arm+1e-8);assert.ok(g.tip.y<ball.y);assert.ok(Math.abs(g.pole.length()-1)<1e-8);assert.ok(g.hand.toArray().every(Number.isFinite));}
 assert.ok(short.tip.distanceTo(neutral.tip)>.05&&flick.tip.y<short.tip.y);assert.ok(ball.equals(before),'render pose does not move simulation shuttle');
 const pinch=servePinchDirection(right,forward);assert.ok(Math.abs(pinch.length()-1)<1e-8&&pinch.y>.7);
}
console.log('V123 compact short/flick serve guide: fixed shaft, feasible arm reach, mirrored poses and untouched shuttle PASS');
