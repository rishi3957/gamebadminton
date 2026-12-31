// Independent numerical choreography regression. No legacy motion imports.
import assert from 'node:assert/strict';
import {PLAYERNEW_STROKES,samplePlayerNewStroke,playerNewPrepDuration} from '../assets/playernew-strokes.mjs';
const required=['clear','forehand','backhand','backhandDrive','drive','drop','net','smash','jumpSmash','backhandSmash','backhandDrop','shortServe','flickServe','lungeNet','diveNet','behindBack','tweener','reverseSlice','fakeSmashDrop','forehandLift','backhandLift','lowDrop','backhandLowDrop'];
assert.deepEqual(new Set(PLAYERNEW_STROKES),new Set(required));
const dist=(a,b)=>Math.hypot(...a.map((v,i)=>v-b[i]));
const close=(a,b,e=1e-7)=>{assert(dist(a,b)<e,JSON.stringify({a,b,e}));};
const fields=['hand','tip','off','elbow','hip'],values=p=>Object.values(p).flat();
const ready=samplePlayerNewStroke('ready'),rows=[];
for(const type of required){
 assert(playerNewPrepDuration(type)>=.2&&playerNewPrepDuration(type)<=.45);
 const start=samplePlayerNewStroke(type,'swing',0),end=samplePlayerNewStroke(type,'swing',1),contact=samplePlayerNewStroke(type,'contact',0);
 const prep=samplePlayerNewStroke(type,'prep',1),follow=samplePlayerNewStroke(type,'post',0),dry=samplePlayerNewStroke(type,'dry',.52);
 for(const k of fields){close(start[k],ready[k]);close(end[k],ready[k]);close(prep[k],samplePlayerNewStroke(type,'swing',.35)[k]);close(contact[k],follow[k]);close(contact[k],dry[k]);}
 assert.deepEqual(samplePlayerNewStroke(type,'post',1),end);
 const impact=[contact.tip[0]+.10,contact.tip[1]+.04,contact.tip[2]-.07];
 const real=samplePlayerNewStroke(type,'contact',0,{impact:{point:impact,outgoing:[.2,.1,1]}}),post=samplePlayerNewStroke(type,'post',0,{impact:{point:impact,outgoing:[.2,.1,1]}});
 close(real.tip,impact);close(real.tip,post.tip);close(real.hand,post.hand);
 for(const k of fields)close(samplePlayerNewStroke(type,'post',1,{impact})[k],ready[k]);
 let previous=start,peakHand=0,peakTip=0,peakTwist=0;
 for(let i=1;i<=960;i++){
  const t=i/960,p=samplePlayerNewStroke(type,'swing',t);
  assert(values(p).every(Number.isFinite),type+' non-finite');
  assert(Math.abs(dist(p.tip,p.hand)-.62)<1e-7,type+' racket length drift');
  assert(Math.abs(Math.hypot(...p.elbow)-1)<1e-7,type+' elbow pole');
  assert(p.hand[1]>=.40&&p.hand[1]<=2.05,type+' hand height invalid');
  assert(Math.abs(p.twist)<=Math.PI*.8&&Math.abs(p.lean)<Math.PI*.49,type+' torso yaw/lean bound');
  assert(p.hip[1]>=-.6&&p.hip[1]<=.25&&p.kneeBend>=0&&p.kneeBend<Math.PI/2,type+' hip/knee range');
  peakHand=Math.max(peakHand,dist(p.hand,previous.hand)*960);peakTip=Math.max(peakTip,dist(p.tip,previous.tip)*960);peakTwist=Math.max(peakTwist,Math.abs(p.twist-previous.twist)*960);
  assert(dist(p.tip,previous.tip)<.10,type+' discontinuous racket guide');
  previous=p;
 }
 // Continuous first derivative around phase boundaries and each track's
 // internal knots, including actual anchored racket path.
 for(const t of [.23,.25,.26,.27,.28,.29,.30,.34,.35,.36,.38,.40,.42,.425,.43,.46,.466,.468,.47,.49,.52,.61,.64,.645,.65,.66,.68,.69,.81,.82,.83,.84]){
  const h=1e-5,opts={impact:{point:impact}},a=samplePlayerNewStroke(type,'swing',t-h,opts),b=samplePlayerNewStroke(type,'swing',t,opts),c=samplePlayerNewStroke(type,'swing',t+h,opts);
  for(const k of fields){const d1=b[k].map((v,i)=>(v-a[k][i])/h),d2=c[k].map((v,i)=>(v-b[k][i])/h);assert(dist(d1,d2)<.35,JSON.stringify({type,t,k,d1,d2}));}
 }
 rows.push({type,contact:contact.tip.map(x=>+x.toFixed(3)),hand:contact.hand.map(x=>+x.toFixed(3)),peakHand:+peakHand.toFixed(2),peakTip:+peakTip.toFixed(2),peakTwist:+peakTwist.toFixed(2)});
}
// Deceptive drop/slice shares the same load and tempo until late whip,
// then deliberately diverges. No interpolation from the other action
// can alter the player's exact selected stroke at contact.
for(const [check,throwType] of [['drop','smash'],['backhandDrop','backhandSmash'],['reverseSlice','smash'],['fakeSmashDrop','smash']]){
 for(const t of [0,.10,.24,.35,.40,.42])assert.deepEqual(samplePlayerNewStroke(check,'swing',t),samplePlayerNewStroke(throwType,'swing',t),check+' must conceal intention');
 assert(dist(samplePlayerNewStroke(check,'swing',.65).tip,samplePlayerNewStroke(throwType,'swing',.65).tip)>.12,check+' must finish differently');
}
assert(samplePlayerNewStroke('backhandSmash','swing',.30).twist>1.5);
assert(samplePlayerNewStroke('smash','swing',.30).twist<-1);
assert(samplePlayerNewStroke('jumpSmash','contact',0).hip[1]>.15);
assert(samplePlayerNewStroke('lungeNet','contact',0).hip[1]<-.20);
assert(samplePlayerNewStroke('diveNet','contact',0).lean>1);
assert(samplePlayerNewStroke('tweener','contact',0).hand[1]<.70);
assert(samplePlayerNewStroke('behindBack','contact',0).hand[2]<-.20);
assert(samplePlayerNewStroke('forehandLift','contact',0).tip[1]<1.15);
assert(samplePlayerNewStroke('backhandLift','contact',0).tip[1]<1.15);
assert(samplePlayerNewStroke('backhandLift','contact',0).hand[0]<-.30);
assert(samplePlayerNewStroke('backhandLift','swing',.30).twist>.8);
assert(samplePlayerNewStroke('forehandLift','swing',.65).tip[1]>1.9);
assert(samplePlayerNewStroke('backhandLift','swing',.65).tip[1]>1.9);
assert(samplePlayerNewStroke('lowDrop','swing',.65).tip[1]<1.4);
assert(samplePlayerNewStroke('lowDrop','contact',0).hip[1]<-.10);
assert(samplePlayerNewStroke('backhandLowDrop','contact',0).tip[0]<-.5);
assert(samplePlayerNewStroke('backhandLowDrop','swing',.65).tip[1]<1.4);
assert(samplePlayerNewStroke('backhandLowDrop','contact',0).hip[1]<-.10);
const signatures=required.map(type=>JSON.stringify([.35,.52,.65].map(t=>values(samplePlayerNewStroke(type,'swing',t)).map(x=>+x.toFixed(4)))));
assert.equal(new Set(signatures).size,required.length,'every actual shot has distinct motion');
console.log('PLAYERNEW ORIGINAL STROKES PASS',JSON.stringify(rows));
