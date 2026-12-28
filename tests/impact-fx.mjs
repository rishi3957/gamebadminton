import assert from 'node:assert/strict';
import {impactSpec,renderImpactNoise,scheduleImpact} from '../arena-impact-fx.mjs';
const drop={stroke:'net',speed:55,side:0,serve:false},smash={stroke:'smash',speed:340,side:1,serve:false},floor={reason:'IN',side:1};
const d=impactSpec('shot',drop,50),s=impactSpec('shot',smash,50),f=impactSpec('land',floor,50);
assert.ok(s.gain>d.gain&&d.gain>f.gain);
assert.ok(s.duration>d.duration&&s.frequency>d.frequency);
assert.equal(f.filter,'lowpass');assert.equal(s.filter,'bandpass');
for(const p of [d,s,f]){
 const a=renderImpactNoise(p,48000,9),b=renderImpactNoise(p,48000,9),c=renderImpactNoise(p,48000,10);
 assert.deepEqual(a,b);assert.notDeepEqual(a,c);
 assert.equal(a.length,Math.ceil(p.duration*48000));assert.equal(Math.abs(a[0]),0);assert.equal(Math.abs(a.at(-1)),0);
 assert.ok(a.some(x=>Math.abs(x)>.1));assert.ok(a.every(x=>Math.abs(x)<=.9&&Number.isFinite(x)));
}
assert.equal(impactSpec('shot',drop,0),null);
assert.equal(impactSpec('shot',{stroke:'smash',speed:NaN},100),null);
assert.equal(impactSpec('land',{},100),null);
assert.equal(impactSpec('music',{},100),null);
assert.equal(impactSpec('shot',{...smash,speed:999},100).gain,impactSpec('shot',{...smash,speed:450},100).gain);
assert.equal(impactSpec('shot',smash,1000).gain,impactSpec('shot',smash,100).gain);
let created=0;const ctx={state:'suspended',createBuffer(){created++;throw Error('must not create');}};
assert.equal(scheduleImpact(ctx,'shot',smash,50),false);assert.equal(created,0);
ctx.state='running';assert.equal(scheduleImpact(ctx,'shot',smash,0),false);assert.equal(created,0);
assert.equal(scheduleImpact(null,'land',floor,50),false);
console.log('IMPACT FX SPEC PASS: bounded original filtered percussive noise, mute/suspended-context guard');
