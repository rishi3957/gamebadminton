import assert from 'node:assert/strict';
import {impactSpec,renderImpactNoise,scheduleImpact,renderArenaAir,heartbeatSpec,smashHapticDuration} from '../arena-impact-fx.mjs';
const drop={stroke:'net',speed:55,side:0,serve:false},smash={stroke:'smash',speed:340,side:1,serve:false},floor={reason:'IN',side:1};
const d=impactSpec('shot',drop,50),s=impactSpec('shot',smash,50),f=impactSpec('land',floor,50);
assert.ok(s.gain>d.gain&&d.gain>f.gain);
assert.ok(s.duration>d.duration&&s.resonance>d.resonance);
assert.equal(f.filter,'lowpass');assert.equal(s.filter,'highpass');
for(const p of [d,s,f]){
 const a=renderImpactNoise(p,48000,9),b=renderImpactNoise(p,48000,9),c=renderImpactNoise(p,48000,10);
 assert.deepEqual(a,b);assert.notDeepEqual(a,c);
 assert.equal(a.length,Math.ceil(p.duration*48000));assert.equal(Math.abs(a[0]),0);assert.equal(Math.abs(a.at(-1)),0);
 assert.ok(a.some(x=>Math.abs(x)>.1));assert.ok(a.every(x=>Math.abs(x)<=.9&&Number.isFinite(x)));
}
const softStep=impactSpec('step',{kind:'step',speed:1,side:0},50),hardStep=impactSpec('step',{kind:'lunge',speed:6,side:0},50);
assert.ok(hardStep.gain>softStep.gain&&hardStep.duration>softStep.duration&&hardStep.squeak>softStep.squeak);
assert.equal(impactSpec('step',{kind:'fake',speed:2},50),null);
assert.ok(impactSpec('shot',{...smash,side:0},50).gain>s.gain);
const air=renderArenaAir(48000,9);assert.equal(air.length,115200);assert.equal(Math.abs(air[0]),0);assert.ok(Math.abs(air.at(-1))===0&&air.some(x=>Math.abs(x)>.1)&&air.every(x=>Math.abs(x)<=.65));
assert.deepEqual(air,renderArenaAir(48000,9));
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
const tired={slot:0,side:0,exhausted:false,intensity:.6,matchId:'test'},exhausted={...tired,exhausted:true,intensity:1};
const t=impactSpec('breath',tired,100),e=impactSpec('breath',exhausted,100),b=renderImpactNoise(e,48000,37);
assert.ok(e.gain>t.gain&&e.duration>t.duration&&e.duration<1);
assert.equal(impactSpec('breath',{...tired,side:1},100).gain,t.gain*.72);
assert.equal(impactSpec('breath',tired,25).gain,t.gain*.25);
for(const invalid of [{...tired,slot:-1},{...tired,side:2},{...tired,intensity:NaN},{...tired,intensity:1.1},{...tired,exhausted:'true'}])assert.equal(impactSpec('breath',invalid,100),null);
assert.equal(b.length,44160);assert.ok(b.every(x=>Number.isFinite(x)&&Math.abs(x)<=.9));assert.equal(Math.abs(b[0]),0);assert.equal(Math.abs(b.at(-1)),0);assert.ok(b.some(x=>Math.abs(x)>.1));assert.deepEqual(b,renderImpactNoise(e,48000,37));assert.notDeepEqual(b,renderImpactNoise(e,48000,38));assert.equal(scheduleImpact(ctx,'breath',tired,0),false);assert.equal(created,0);
console.log('BREATH FX PASS: original broadband inhale/exhale, bounded PCM and volume guards');
const boost={slot:0,side:0,matchId:'test'},bs=impactSpec('booster',boost,100),wave=renderImpactNoise(bs,48000,41);
assert.equal(bs.duration,.64);assert.equal(bs.gain,.21);assert.equal(impactSpec('booster',{...boost,side:1},100).gain,.21*.72);assert.equal(impactSpec('booster',boost,25).gain,.21*.25);
assert.equal(wave.length,30720);assert.ok(wave.every(x=>Number.isFinite(x)&&Math.abs(x)<=.9));assert.equal(Math.abs(wave[0]),0);assert.equal(Math.abs(wave.at(-1)),0);assert.ok(wave.some(x=>Math.abs(x)>.1));assert.deepEqual(wave,renderImpactNoise(bs,48000,41));assert.notDeepEqual(wave,renderImpactNoise(bs,48000,42));
for(const invalid of [{...boost,slot:-1},{...boost,side:2},{...boost,matchId:''}])assert.equal(impactSpec('booster',invalid,100),null);assert.equal(scheduleImpact(ctx,'booster',boost,0),false);assert.equal(created,0);
console.log('BOOSTER FX PASS: deterministic bounded original liquid + air cue');
const heavySlow=impactSpec('shot',{stroke:'smash',speed:100,side:0},100),heavyFast=impactSpec('shot',{stroke:'smash',speed:450,side:0},100),clear=impactSpec('shot',{stroke:'clear',speed:240,side:0},100),tap=impactSpec('shot',{stroke:'drop',speed:80,side:0},100),brake=impactSpec('step',{kind:'brake',speed:5,side:0},100);
assert.ok(heavyFast.gain>heavySlow.gain&&heavyFast.boom>heavySlow.boom&&heavyFast.decay>heavySlow.decay&&heavyFast.gain>clear.gain&&clear.gain>tap.gain);
assert.ok(brake.squeak>softStep.squeak&&brake.duration>softStep.duration);assert.equal(heartbeatSpec({...tired,slot:1,side:1},100),null);const heart=heartbeatSpec(tired,100),hb=renderImpactNoise(heart,48000,9);assert.equal(hb.length,20640);assert.ok(hb.every(x=>Number.isFinite(x)&&Math.abs(x)<=.9)&&hb.some(x=>Math.abs(x)>.2));assert.equal(heartbeatSpec(tired,25).gain,heart.gain*.25);
const smashEvent={slot:0,side:0,stroke:'jumpSmash',speed:350,matchId:'m',serve:false};assert.equal(smashHapticDuration(smashEvent),40);for(const e of [{...smashEvent,slot:2},{...smashEvent,side:1},{...smashEvent,stroke:'drop'},{...smashEvent,serve:true},{...smashEvent,matchId:''}])assert.equal(smashHapticDuration(e),0);
console.log('V68 differentiated shot, brake, heartbeat and local haptic spec PASS');
console.log('IMPACT FX SPEC PASS: bounded original filtered percussive noise, mute/suspended-context guard');
const {crowdReactionSpec,renderCrowdNoise}=await import('../arena-impact-fx.mjs');
const trickEvent={stroke:'behindBack',speed:120,side:0,slot:0,matchId:'trick-test',serve:false,trick:true,reaction:'cheer'};
const cheer=crowdReactionSpec(trickEvent,100),gasp=crowdReactionSpec({...trickEvent,stroke:'tweener',reaction:'gasp'},100);
assert.equal(cheer.duration,.58);assert.equal(gasp.duration,.36);assert.equal(crowdReactionSpec(trickEvent,25).gain,cheer.gain*.25);
for(const cue of [cheer,gasp]){const a=renderCrowdNoise(cue,48000,13);assert.equal(a.length,Math.ceil(cue.duration*48000));assert.ok(a.some(x=>Math.abs(x)>.1));assert.ok(a.every(x=>Number.isFinite(x)&&Math.abs(x)<=.9));assert.deepEqual(a,renderCrowdNoise(cue,48000,13));assert.notDeepEqual(a,renderCrowdNoise(cue,48000,14));}
for(const invalid of [{trick:false},{serve:true},{side:2},{slot:4},{reaction:'none'},{matchId:''},{speed:NaN}])assert.equal(crowdReactionSpec({...trickEvent,...invalid},100),null);assert.equal(crowdReactionSpec(trickEvent,0),null);
console.log('TRICK CROWD FX PASS');

for(const stroke of ['reverseSlice','fakeSmashDrop']){const e={...smashEvent,stroke,speed:55,trick:true};assert.equal(smashHapticDuration(e),0);assert.deepEqual(impactSpec('shot',e,50),impactSpec('shot',{...e,stroke:'drop'},50));}
