import assert from 'node:assert/strict';
import {badmintonStrokeNames,strokeBasePose,strokePreparationWindow,blendStrokePose,sampleBadmintonStroke} from '../assets/badminton-kinetics.js';
const neutral=strokeBasePose(),dist=(a,b)=>Math.hypot(...a.map((x,i)=>x-b[i]));
const fields=['hand','tip','off','hip','elbow'];const scalars=['twist','lean','roll','hipLead','tilt'];
const sample=(type,phase,t,other={})=>sampleBadmintonStroke({type,phase,t,...other});
const dir=p=>{const x=p.tip.map((x,i)=>x-p.hand[i]),l=Math.hypot(...x);return x.map(v=>v/l);};
const angle=(a,b)=>Math.acos(Math.max(-1,Math.min(1,a.reduce((n,x,i)=>n+x*b[i],0))));
let samples=0,maxFrameAngle=0,minRacket=Infinity,maxRacket=0,maxFrameHand=0;
for(const type of badmintonStrokeNames){
 assert.deepEqual(sample(type,'prep',0),neutral,type+' prep starts at ready');
 assert.deepEqual(sample(type,'post',1),neutral,type+' recovery finishes ready');
 const impact=sample(type,'prep',1);
 assert.deepEqual(sample(type,'post',0),impact,type+' prep/post share impact');
 assert.deepEqual(sample(type,'dry',0),neutral,type+' dry start');assert.deepEqual(sample(type,'dry',1),neutral,type+' dry end');
 // Captured contact endpoint must be held exactly at post start, and the
 // module may not mutate the physical/specific contact pose supplied by IK.
 const captured={...impact,hand:[.13,1.61,-.44],tip:[.64,1.76,-.65],off:[-.34,1.09,.01]};const pre=structuredClone(captured);
 assert.deepEqual(sample(type,'post',0,{impact:captured}),captured,type+' contact override');
 let prev=null;
 for(const phase of ['prep','post','dry']){
  prev=null;
  for(let i=0;i<=240;i++){
   const p=sample(type,phase,i/240,phase==='post'?{impact:captured}:{});samples++;
   assert.ok([...scalars.map(k=>p[k]),...fields.flatMap(k=>p[k])].every(Number.isFinite),`${type} ${phase} finite`);
   assert.ok(p.hand[1]>.6&&p.hand[1]<2&&Math.abs(p.hand[0])<.65&&Math.abs(p.hand[2])<.7,`${type} wrist bounded`);
   assert.ok(Math.abs(p.hip[0])<=.07&&Math.abs(p.hip[1])<=.06&&Math.abs(p.hip[2])<=.081,`${type} bounded centre shift`);
   assert.ok(Math.abs(p.roll)<=1.5&&Math.abs(p.tilt)<=.23&&Math.abs(p.hipLead)<=.23,`${type} bounded joint offsets`);
   const l=dist(p.hand,p.tip);minRacket=Math.min(minRacket,l);maxRacket=Math.max(maxRacket,l);
   assert.ok(l>.49&&l<.68,`${type} racket guide non-collapsing ${l}`);
   if(prev){const del=angle(dir(prev),dir(p)),dh=dist(prev.hand,p.hand);maxFrameAngle=Math.max(maxFrameAngle,del);maxFrameHand=Math.max(maxFrameHand,dh);assert.ok(del<.20&&dh<.08,`${type} ${phase} continuous ${i} angle ${del} hand ${dh}`);}
   prev=p;
  }
 }
 assert.deepEqual(captured,pre,type+' caller contact immutable');
 assert.deepEqual(sample(type,'post',1,{impact:captured}),neutral,type+' custom impact recovers');
}
assert.equal(badmintonStrokeNames.length,19);
// Clear and drop share a late-reading overhead load; drop finishes checked
// rather than sweeping through the torso like a power stroke.
for(let i=0;i<=50;i++)assert.ok(dist(sample('clear','prep',i/100).hand,sample('drop','prep',i/100).hand)<.001);
const clearFinish=sample('clear','post',.41),smashFinish=sample('smash','post',.41),dropFinish=sample('drop','post',.41),flickFinish=sample('flickServe','post',.33),shortFinish=sample('shortServe','post',.33);
assert.ok(smashFinish.tip[1]+.7<dropFinish.tip[1]);assert.ok(clearFinish.hand[0]<0&&dropFinish.hand[0]>0,'checked drop does not cross chest');
assert.ok(flickFinish.tip[1]>shortFinish.tip[1]+.5,'flick serve has distinct upward finish');
assert.ok(strokePreparationWindow('net')<strokePreparationWindow('clear')&&strokePreparationWindow('drive')<strokePreparationWindow('smash')&&strokePreparationWindow('smash')<=.35);
const wind=sample('clear','prep',.51),lag=sample('clear','prep',.79),released=sample('clear','prep',1);
assert.ok(wind.twist>.65&&lag.twist<wind.twist&&lag.hipLead<-.2&&released.twist<0,'hip lead and torso uncoil precede contact');
assert.ok(lag.tip[2]>lag.hand[2]+.5&&released.tip[2]<released.hand[2]-.2&&released.roll-lag.roll>1.2,'racket lags then pronates through release');
const bh=sample('backhand','prep',1),fh=sample('forehand','prep',1);assert.ok(bh.hand[0]<-.3&&fh.hand[0]>.3&&bh.roll<0&&fh.roll>0,'independent fore/backhand contact');
const middle=blendStrokePose(wind,released,.5);assert.ok(dist(middle.hand,middle.tip)>.5,'blend preserves racket guide length');
console.log('BADMINTON STROKE KINETICS PASS',JSON.stringify({strokes:badmintonStrokeNames.length,samples,minRacket,maxRacket,maxFrameAngle,maxFrameHand}));

// NTHU adapter accepts only optional 15-field clip curvature. The same
// tests exercise an actual data file when supplied, or a synthetic fallback.
import fs from 'node:fs';
import {blendRecordedOverhead,isForehandOverhead,recordedOverheadNames} from '../assets/badminton-kinetics.js';
const synthetic={phaseLabels:{ready:{clipFrame:0},backswing:{clipFrame:2},hit:{clipFrame:3}},frames:Array.from({length:6},(_,i)=>Array.from({length:15},(_,j)=>j===6?Math.sin(i*Math.PI/3)*.15:j===10?.3*Math.sin(i):0))};
const file=process.env.ARENA_OVERHEAD_DATA||new URL('../assets/motion/nthu-badminton-motion.json',import.meta.url);
const real=fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')).clips:null;
if(real)assert.deepEqual(Object.keys(real),recordedOverheadNames);
let nCurves=0,maxDelta=0,maxSourceVariation=0;
for(const c of Object.values(real||{synthetic})){
 for(const type of ['clear','drop','smash','jumpSmash'])for(const phase of ['prep','post'])for(let i=0;i<=60;i++){
  const t=i/60,p=sample(type,phase,t),q=blendRecordedOverhead(p,c,phase,t);nCurves++;
  assert.equal(isForehandOverhead(type),true);assert.ok([...fields.flatMap(k=>q[k]),...scalars.map(k=>q[k])].every(Number.isFinite));
  if(i===0||i===60)assert.deepEqual(q,p,'source blend cannot move exact endpoint');
  assert.ok(Math.abs(dist(p.hand,p.tip)-dist(q.hand,q.tip))<1e-8,'source blend cannot bend racket');
  const d=dist(q.hand,p.hand);maxDelta=Math.max(maxDelta,d);assert.ok(d<.16,'bounded recorded wrist curvature');
 }
}
assert.equal(isForehandOverhead('backhandSmash'),false);assert.equal(isForehandOverhead('net'),false);
assert.ok(maxDelta>.015,'recorded motion actually affects pose');
if(real){const p=sample('clear','post',.23),a=blendRecordedOverhead(p,real.overheadFast,'post',.23),b=blendRecordedOverhead(p,real.overheadControl,'post',.23);maxSourceVariation=dist(a.hand,b.hand);assert.ok(maxSourceVariation>.01,'recorded variants produce distinct arcs');}
console.log('OVERHEAD CURVATURE PASS',JSON.stringify({real:!!real,nCurves,maxDelta,maxSourceVariation}));

import {visualStrokeType,visualStrokeVariants} from '../assets/badminton-kinetics.js';
assert.equal(visualStrokeType('backhand',1.81,5.8),'rearBackhand');
assert.equal(visualStrokeType('backhandSmash',2.16,-4.9),'rearBackhandSmash');
assert.equal(visualStrokeType('backhandDrop',1.82,4.1),'rearBackhandDrop');
assert.equal(visualStrokeType('backhand',1.576,5.2),'backhand');
assert.equal(visualStrokeType('backhand',2.1,2.1),'backhand');
assert.equal(visualStrokeType('clear',1.25,1.7),'forehandLift');
assert.equal(visualStrokeType('forehand',.9,-1.3),'forehandLift');
assert.equal(visualStrokeType('backhand',1.2,2.2),'backhandLift');
assert.equal(visualStrokeType('drop',1.3,1.5),'forehandLowDrop');
for(const type of visualStrokeVariants){
 assert.deepEqual(sample(type,'prep',0),neutral);assert.deepEqual(sample(type,'post',1),neutral);
 assert.deepEqual(sample(type,'prep',1),sample(type,'post',0));
 let last=null;
 for(let i=0;i<=240;i++){const p=sample(type,'dry',i/240);assert.ok(dist(p.hand,p.tip)>.49&&dist(p.hand,p.tip)<.68);if(last){assert.ok(dist(p.hand,last.hand)<.08);assert.ok(angle(dir(p),dir(last))<.2);}last=p;}
}
for(const type of ['rearBackhand','rearBackhandSmash','rearBackhandDrop']){
 assert.ok(sample(type,'prep',.51).twist>=1.6,'rear court body turns before elbow release');
 assert.ok(sample(type,'prep',1).hand[1]>1.65,'high backhand seed');
 assert.ok(sample(type,'post',.8).twist<.2,'body uncurls to ready');
}
for(const type of ['forehandLift','backhandLift']){
 assert.ok(sample(type,'prep',.39).hand[1]<1.0,'underhand load below waist');
 assert.ok(sample(type,'post',.33).tip[1]>sample(type,'prep',1).tip[1]+.45,'upward lift followthrough');
}
console.log('VISUAL TECHNIQUE VARIANTS PASS',visualStrokeVariants);

import {sampleJumpSmashFeet,jumpSmashCounterbalance} from '../assets/badminton-kinetics.js';
// Distinct functional counterbalance: overhead free hand points above the
// shoulders before contact, then drops as the striking arm extends; compact
// front-court returns use the opposite arm as a lateral/back support.
for(const type of ['clear','drop','smash','jumpSmash']){const load=sample(type,'prep',.51),lag=sample(type,'prep',.79),impact=sample(type,'prep',1);assert.ok(load.off[1]>1.78&&lag.off[1]>1.73,'overhead pointing arm genuinely high');assert.ok(load.off[1]-impact.off[1]>.60,'non-racket arm rapidly counterbalances release');}
for(const type of ['rearBackhand','rearBackhandSmash','rearBackhandDrop']){const load=sample(type,'prep',.51);assert.ok(load.off[2]>.28&&load.twist>1.6,'rear backhand turns trunk and counterbalances behind');}
for(const type of ['forehandLift','backhandLift','net']){const impact=sample(type,'prep',1);assert.ok(impact.off[0]<-.49&&impact.off[2]>.20,'forecourt action opposite arm visibly extended');}
const airborne=t=>sampleJumpSmashFeet(.62*(1-t)),load=airborne(.39),strike=airborne(.62);assert.ok(load.feet[1][2]-load.feet[0][2]>.65,'racket-side heel kicked behind on load');assert.ok(strike.feet[0][2]-strike.feet[1][2]>.55,'scissor reverses stance through strike');assert.ok(load.feet[1][1]>.30&&load.feet[0][1]>.20,'both feet visibly flex airborne');assert.ok(load.pitch[1]>.35&&strike.pitch[0]>.25,'airborne ankles extend with heel kick and scissor');assert.equal(airborne(0).weight,0);assert.equal(airborne(1),null);let prevJump=null,maxStep=0;
for(let i=0;i<500;i++){const q=airborne(i/500);assert.ok(q.weight>=0&&q.weight<=1&&q.pitch.every(p=>p>=0&&p<=.58));for(let j=0;j<2;j++){assert.ok(q.feet[j][1]>=.077&&Math.abs(q.feet[j][2])<=.44);const hip=[j===0?-.10:.10,.78,0],ankle=[q.feet[j][0],q.feet[j][1]+.053,q.feet[j][2]];assert.ok(dist(hip,ankle)<.78,'airborne guide reachable by fixed visible leg lengths');if(prevJump)maxStep=Math.max(maxStep,dist(q.feet[j],prevJump.feet[j]));}prevJump=q;}
assert.ok(maxStep<.02,'scissor ankle guide continuous');console.log('FULL BODY STROKE ACCENTS PASS',{load:load.feet,strike:strike.feet,maxStep});

assert.equal(jumpSmashCounterbalance(.62).weight,1);assert.ok(jumpSmashCounterbalance(.62*.70).off[1]>1.8);assert.equal(jumpSmashCounterbalance(.62*.20).weight,0);assert.equal(jumpSmashCounterbalance(0),null);

assert.equal(visualStrokeType('forehand',2.22,5.73),'clear');assert.equal(visualStrokeType('forehand',2.22,-5.73),'clear');assert.equal(visualStrokeType('forehand',1.7,5.73),'forehand');assert.equal(visualStrokeType('forehand',2.0,2.1),'forehand');

const tuck=airborne(.19);assert.ok(tuck.feet.every(f=>f[2]>.25&&f[1]>.29),'both heels flex behind at early takeoff');assert.ok(tuck.pitch.every(p=>p>.50),'both airborne soles articulate during heel tuck');for(const type of ['net','forehandLift','backhandLift']){const finish=sample(type,'post',.33);assert.ok(finish.off[2]>.14&&finish.off[0]<-.44,'forecourt recovery retains lateral rear counterbalance');}

import {sampleJumpLandingBlend,sampleServiceLoad} from '../assets/badminton-kinetics.js';
import {athleticStance} from '../server/footwork-visual.js';
const touchdown=airborne(.999999);assert.ok(touchdown.weight>.999999,'final airborne shoe guide remains controlled');for(let i=0;i<2;i++){const stance=athleticStance({x:0,z:0,yaw:0,side:i===0?-1:1,ground:.130});assert.ok(dist([touchdown.feet[i][0],touchdown.feet[i][1]+.053,touchdown.feet[i][2]],[stance.x,stance.y,stance.z])<1e-5,'airborne final shoe matches actual grounded lock');assert.ok(touchdown.pitch[i]<1e-5,'flat touchdown');}
let prevLanding=0,maxLandingStep=0;for(let i=0;i<=60;i++){const q=sampleJumpLandingBlend(.62*(1-i/60),true,true);assert.ok(q>=prevLanding);maxLandingStep=Math.max(maxLandingStep,q-prevLanding);prevLanding=q;}assert.equal(prevLanding,1);assert.ok(maxLandingStep<.12);assert.equal(sampleJumpLandingBlend(0,true,true),1);assert.equal(sampleJumpLandingBlend(0,true,false),0);
let state=0;for(let i=0;i<60;i++)state=sampleServiceLoad(state,{serving:true}).load;assert.ok(state>.99);const serveL=athleticStance({x:0,z:0,yaw:0,side:-1,ground:.130,serving:true}),serveR=athleticStance({x:0,z:0,yaw:0,side:1,ground:.130,serving:true});assert.ok(serveL.z-serveR.z>.22&&serveL.y===serveR.y&&serveL.x<serveR.x,'actual service stagger without foot lift');for(let i=0;i<60;i++)state=sampleServiceLoad(state,{serving:false}).load;assert.ok(state<.001);console.log('SHOT LANDING/SERVICE LOAD PASS',{maxLandingStep,serveL,serveR});

// Same captured impact geometry is deliberately used for every family:
// visual shot identity must survive the true contact IK endpoint.
const sharedContact={...strokeBasePose(),hand:[.27,1.56,-.30],tip:[.34,2.10,-.52]};
const release=(type,t)=>sample(type,'post',t,{impact:sharedContact});
for(const type of [...badmintonStrokeNames,...visualStrokeVariants])assert.deepEqual(release(type,0),sharedContact);
const sm=release('smash',.2),cl=release('clear',.2),dr=release('drop',.2),dv=release('drive',.2),ne=release('net',.2),li=release('forehandLift',.33),bhLift=release('backhandLift',.2),bhRel=release('rearBackhand',.33),ss=release('shortServe',.2),fl=release('flickServe',.2);
assert.ok(cl.tip[1]-sm.tip[1]>.9&&dr.tip[1]-sm.tip[1]>.70,'clear/drop visibly above downward smash within early release');
assert.ok(dr.hand[0]-sm.hand[0]>.30&&dr.hand[0]-cl.hand[0]>.05,'drop stays checked racket-side rather than full cross-body sweep');
assert.ok(ne.hand[0]-dv.hand[0]>.15&&ne.tip[0]-dv.tip[0]>.40,'compact net vs transverse drive');
assert.ok(li.tip[1]-ne.tip[1]>.30&&release('forehandLift',.2).hand[0]-bhLift.hand[0]>.18,'upward lift and opposite-side backhand');
assert.ok(bhRel.tip[0]-sm.tip[0]>.60&&fl.tip[1]-ss.tip[1]>.30,'backhand opposite release and flick vs short serve');
console.log('DISTINCT ACTUAL-CONTACT-ANCHORED RELEASE PASS');

// No dead stop at an ordinary load key. Both angular speeds agree across
// the advancing knot (a true racket direction reversal may still brake).
for(const [type,k] of [['clear',.51],['smash',.51],['drop',.51],['forehand',.51],['backhand',.51],['drive',.39]]){
 const a=dir(sample(type,'prep',k-.002)),b=dir(sample(type,'prep',k)),c=dir(sample(type,'prep',k+.002)),v1=angle(a,b)/.002,v2=angle(b,c)/.002;
 assert.ok(v1>.5&&v2>.5&&Math.abs(v1-v2)<.12,type+' no artificial orientation stop');
}
for(const type of ['clear','smash','jumpSmash','drop','forehand','backhand','drive','backhandDrive','net','forehandLift','backhandLift'])assert.ok(strokePreparationWindow(type)>=.25&&strokePreparationWindow(type)<=.35,type+' compact real-time preparation');
const tipSpeed=(type,t)=>dist(sample(type,'post',t-.003).tip,sample(type,'post',t+.003).tip)/.006;
assert.ok(tipSpeed('drop',.08)<tipSpeed('smash',.08)*.25,'deceptive overhead drop checks rather than sweeping');
assert.ok(tipSpeed('backhandDrop',.08)<tipSpeed('backhandSmash',.08)*.40,'checked backhand drop');
const punch=sample('backhandDrive','prep',1),flat=sample('backhandDrive','post',.29);
assert.ok(punch.hand[0]<-.3&&punch.roll<0&&Math.abs(punch.tip[1]-punch.hand[1])<.10,'backhand drive is left-side flat punch');
assert.ok(Math.abs(flat.tip[1]-punch.tip[1])<.15&&Math.abs(flat.hand[0])<.15,'checked flat return, not a high clear');
console.log('CONTINUOUS ANGULAR LOAD, DECEPTIVE DROP AND COMPACT BACKHAND DRIVE PASS');

// Full-body strokes stagger advancing channel phases while preserving every
// authored waypoint/contact endpoint and C1 orientation continuity. The
// compact shots keep their original direct timing rather than a power whip.
import {strokeKineticTimes} from '../assets/badminton-kinetics.js';
const ck=[0,.40,.57,.79,1],kt=strokeKineticTimes(ck,.49,'prep',true);
assert.ok(kt.hip>kt.trunk&&kt.trunk>kt.elbow&&kt.elbow>kt.hand&&kt.hand>kt.shaft,'proximal to distal sequence');
for(const t of ck)assert.ok(Object.values(strokeKineticTimes(ck,t,'prep',true)).every(v=>Math.abs(v-t)<1e-12),'all original key endpoints exact');
assert.ok(Object.values(strokeKineticTimes(ck,.60,'prep',false)).every(v=>Math.abs(v-.60)<1e-12),'compact timing protected');
for(const type of ['clear','smash','jumpSmash','drop']){
 const loaded=sample(type,'prep',.40),scratch=sample(type,'prep',.57),hit=sample(type,'prep',1);
 assert.ok(loaded.tip[2]-loaded.hand[2]>.50,'racket loaded behind shoulder');
 assert.ok(scratch.hand[1]-scratch.tip[1]>.50&&scratch.tip[2]-scratch.hand[2]>.25,'real downward backscratch behind elevated hand');
 assert.ok(scratch.lean<-.10&&scratch.elbow[1]>.65&&scratch.hipLead<-.14,'arched load, high elbow and hip lead');
 assert.ok(hit.tip[1]>hit.hand[1]+.40&&hit.tip[2]<hit.hand[2],'full overhead release');
}
assert.ok(sample('forehand','post',.38).hand[0]<-.20&&sample('forehand','post',.38).tip[0]<-.58,'forehand fully crosses the body');
assert.ok(sample('rearBackhand','prep',.79).elbow[1]>.65,'rear high elbow load');
console.log('PROXIMAL-DISTAL CHAIN / BACKSCRATCH PASS',JSON.stringify({times:kt,scratch:sample('smash','prep',.57)}));

const slice=sample('reverseSlice','post',.18),fake=sample('fakeSmashDrop','post',.29),full=sample('smash','post',.29);
assert.ok(slice.tip[0]>.85&&slice.hand[0]>.45,'reverse slice has genuine outward cutting finish');
assert.ok(fake.hand[1]-full.hand[1]>.28&&fake.tip[1]-full.tip[1]>.55,'fake smash checks the overhead whip');
for(const t of [0,.4,.57,.79,1])assert.deepEqual(sample('fakeSmashDrop','prep',t),sample('smash','prep',t),'fake smash genuinely disguises full preparation');
console.log('V74 DECEPTION KINETICS PASS', {slice:slice.tip,fake:fake.tip,smash:full.tip});

// Rear overhead is distinct from an ordinary mid-court backhand punch:
// cocked high near the opposite shoulder, trunk turned beyond side-on,
// lifted release for clear versus downward smash, and neutral recovery.
for(const type of ['rearBackhand','rearBackhandSmash','rearBackhandDrop']){
 const load=sample(type,'prep',.51),lag=sample(type,'prep',.79),hit=sample(type,'prep',1);
 assert.ok(load.twist>2.1&&lag.twist>1.8&&hit.twist>1.25,'rear backhand sustains real shoulder turn through strike');
 assert.ok(load.hand[0]<-.20&&lag.elbow[1]>.75&&lag.tip[1]<lag.hand[1]-.20,'across-body elbow-led rear racket cock');
 assert.ok(sample(type,'post',.8).twist<.2,'recovers toward net');
}
assert.ok(sample('rearBackhand','post',.20).tip[1]-sample('rearBackhandSmash','post',.20).tip[1]>.65,'clear lifted exit distinct from smash cut');
assert.ok(Math.abs(sample('backhandDrive','prep',.51).twist)<.5,'mid-court punch is compact, no rear body turn');
console.log('V75 BACKHAND PREPARATION/RELEASE/RECOVERY PASS');

for(const type of ['rearBackhand','rearBackhandSmash','rearBackhandDrop'])assert.equal(strokePreparationWindow(type),.42,'longer visual rear load only');

// The smash must visibly whip down about the wrist without dragging the
// whole arm from the backhand side straight into the forehand follow-through.
const bhSmashLag=sample('rearBackhandSmash','prep',.79),bhSmashHit=sample('rearBackhandSmash','prep',1),bhSmashCut=sample('rearBackhandSmash','post',.18),bhClearCut=sample('rearBackhand','post',.18);
assert.ok(bhSmashLag.hand[1]-bhSmashLag.tip[1]>.40&&bhSmashLag.elbow[1]>.80,'backhand smash specific cock and high leading elbow');
assert.ok(bhSmashCut.hand[1]-bhSmashCut.tip[1]>.40&&Math.abs(bhSmashCut.hand[0]-bhSmashHit.hand[0])<.20,'compact downward wrist release');
assert.ok(bhClearCut.tip[1]-bhSmashCut.tip[1]>.65,'rear power cut distinct from lifted clear');
console.log('V76 REAR BACKHAND SMASH WRIST WHIP PASS');

const bhSmashLoad=sample('rearBackhandSmash','prep',.51);
assert.ok(bhSmashLoad.hip[0]<-.06&&bhSmashLoad.hip[2]>.04&&bhSmashLoad.hipLead-bhSmashLag.hipLead>.18,'rear power stroke preloads on rear support and starts hip rotation before elbow');
assert.ok(bhSmashCut.hip[0]-bhSmashLoad.hip[0]>.09&&bhSmashLoad.hip[2]-bhSmashCut.hip[2]>.10&&bhSmashCut.lean>.23,'power stroke transfers torso and support through the racket release');

import {sampleJumpSmashBody} from '../assets/badminton-kinetics.js';
const jb=t=>sampleJumpSmashBody(.62*(1-t));
assert.ok(jb(.10).height<-.045&&jb(.10).hipPitch>.13,'takeoff crouch and push');
assert.ok(jb(.38).chestPitch<-.17&&jb(.38).twist>.18,'airborne torso arch and coil');
assert.ok(sampleJumpSmashBody(.62*.62,{armed:true,remainingToContact:0}).chestPitch===0,'exact impact authority');
assert.ok(sampleJumpSmashBody(0,{landingAge:.12}).height<-.08,'landing knee shock absorption');
assert.equal(sampleJumpSmashBody(0,{landingAge:.24}).height,0,'landing recovers smoothly');
for(let i=0;i<240;i++){const a=jb(i/240),b=jb((i+1)/240);assert.ok(Math.abs(a.height-b.height)<.007&&Math.abs(a.chestPitch-b.chestPitch)<.02);}
console.log('V77 FULL BODY JUMP AND LANDING KINETICS PASS');

// High left-side BH is an overhead power stroke at either court depth.
assert.equal(visualStrokeType('backhandSmash',1.65,2.4,-.201),'rearBackhandSmash');
assert.equal(visualStrokeType('backhandSmash',2.2,-2.5,-.50),'rearBackhandSmash');
assert.equal(visualStrokeType('backhandSmash',1.64,5.5,-.50),'backhandSmash');
assert.equal(visualStrokeType('backhandSmash',2.2,2.5,-.20),'backhandSmash');
assert.ok(sample('rearBackhandSmash','prep',1).twist>1.70,'still side-on at true overhead release');
assert.ok(sample('rearBackhandSmash','post',.38).hand[0]>.28,'wide outward recovery after compact snap');
