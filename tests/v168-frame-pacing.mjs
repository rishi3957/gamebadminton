import assert from 'node:assert/strict';
import {createFramePacer,frameTarget} from '../assets/frame-pacing.mjs';
for(const display of [60,90,120,144])for(const rate of [30,60]){
 const p=createFramePacer(),times=[];
 for(let i=0;i<display*10;i++){const t=i*1000/display+(i%3-1)*.6;if(p.due(t,rate))times.push(t);}
 assert.ok(Math.abs(times.length-rate*10)<=2,`${display}Hz -> ${rate}Hz actual ${times.length}`);
 assert.ok(times.every((t,i)=>!i||t-times[i-1]>=1000/rate*.55-.001),'no catch-up bursts');
}
const p=createFramePacer();assert.ok(p.due(0,60));assert.ok(p.due(16.6667,60));assert.ok(p.due(143,60));assert.equal(p.due(144,60),false);assert.equal(p.due(150,60),false);assert.ok(p.due(160,60));p.reset();assert.ok(p.due(160.1,60));
assert.equal(frameTarget({android:true,constrained:false}),60);assert.equal(frameTarget({android:true,constrained:true}),30);assert.equal(frameTarget({android:true,constrained:false,requested:30}),30);
// Native 60-Hz jitter used to skip frames when a callback arrived
// 1–2 ms before the deadline, even though no extra rendering was needed.
const native=createFramePacer();let nativeFrames=0;
for(let i=0;i<600;i++){const t=i*1000/60+[0,1.8,-1.8,1.4,-1.3][i%5];if(native.due(t,60))nativeFrames++;}
assert.ok(nativeFrames>=598,'native 60Hz callbacks must not be regularly dropped: '+nativeFrames);
console.log('V170 refresh-rate pacing PASS: 60/90/120/144 Hz, no late-frame bursts');
