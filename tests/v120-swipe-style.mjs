import assert from 'node:assert/strict';
import {DEFAULT_TRAIL,TRAIL_STORE,sanitizeTrail,loadTrail,saveTrail,swipeTrailLift,smoothTrailPath} from '../assets/swipe-style.mjs';
assert.deepEqual(sanitizeTrail(null),DEFAULT_TRAIL);
assert.deepEqual(sanitizeTrail({visible:false,color:'#FF00AA',opacity:254,width:-3}),{visible:false,color:'#ff00aa',opacity:100,width:1});
assert.deepEqual(sanitizeTrail({visible:1,color:'url(https://bad.test)',opacity:NaN,width:Infinity}),DEFAULT_TRAIL);
const memory=new Map,storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
const pref={visible:true,color:'#ef99ff',opacity:28,width:4.2};assert.deepEqual(saveTrail(pref,storage),pref);assert.deepEqual(loadTrail(storage),pref);assert.ok(memory.has(TRAIL_STORE));
assert.deepEqual(loadTrail({getItem(){throw Error('storage blocked')}}),DEFAULT_TRAIL);
assert.deepEqual(loadTrail({getItem(){return 'broken JSON'}}),DEFAULT_TRAIL);
assert.equal(smoothTrailPath([]),'');assert.equal(smoothTrailPath([[1,2]]),'M1,2');
const points=[[0,0],[4,10],[16,7],[18,-2]],path=smoothTrailPath(points);assert.ok(path.startsWith('M0,0')&&path.endsWith('18,-2'));assert.equal((path.match(/ C/g)||[]).length,3);for(const p of points)assert.ok(path.includes(p.join(',')));
console.log('V120 customizable swipe visuals defaults, persistence, validation and curved path PASS');

// V125: lift is visual only and uniform across all samples.
const gesture=[[50,180],[62,160],[78,128],[64,100]];
const original=JSON.stringify(gesture);
for(const [w,h] of [[390,844],[844,390],[1100,700]]){
 const lift=swipeTrailLift(gesture,w,h);
 assert.equal(lift,94);
 const raised=gesture.map(([x,y])=>[x,y-lift]);
 assert.deepEqual(raised.map(([x,y])=>[x,y+lift]),gesture);
 assert.ok(raised.every(p=>p[1]>=6));
}
assert.equal(swipeTrailLift([[50,300],[62,280]],390,844),105.30000000000001);
assert.equal(swipeTrailLift([[50,300],[62,280]],844,390),105.30000000000001);
assert.equal(swipeTrailLift([[50,30],[62,12]],390,844),6);
assert.equal(swipeTrailLift([[50,4]],390,844),0);
assert.equal(swipeTrailLift([],390,844),0);
assert.equal(JSON.stringify(gesture),original);
console.log('V129 raised uniform visible offset preserves geometry and bounds near the top edge PASS');
