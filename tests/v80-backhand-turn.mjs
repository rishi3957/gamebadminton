import assert from 'node:assert/strict';
import {sampleBadmintonStroke,strokeTorsoYaw,isBackhandVisualStroke} from '../assets/badminton-kinetics.js';
import {sampleBackhandPivotFoot} from '../server/footwork-visual.js';

const backhands=['backhand','backhandDrive','backhandSmash','backhandDrop','backhandLift','backhandLowDrop','rearBackhand','rearBackhandSmash','rearBackhandDrop'];
const forehands=['forehand','clear','smash','jumpSmash','drop','drive','forehandLift','forehandLowDrop'];
const total=p=>p.hip+p.spine+p.chest;
const radians=Math.PI/180;
for(const type of backhands){
 assert.ok(isBackhandVisualStroke(type));
 const load=sampleBadmintonStroke({type,phase:'prep',t:.51}),y=strokeTorsoYaw(type,load);
 assert.ok(y.hip>0&&y.spine>0&&y.chest>0,type+' each link turns positively on the non-racket side');
 if(type.startsWith('rear'))assert.ok(total(y)/radians>=110&&total(y)/radians<=130,type+' overhead coil is 110–130°');
 for(const phase of ['prep','post'])for(let i=0;i<=100;i++){
  const p=sampleBadmintonStroke({type,phase,t:i/100}),r=strokeTorsoYaw(type,p);
  assert.ok(r.hip>=-1e-10&&r.spine>=-1e-10&&r.chest>=-1e-10,type+' never opens right during the backhand stroke');
 }
 const r=strokeTorsoYaw(type,sampleBadmintonStroke({type,phase:'post',t:1}));
 assert.ok(Math.abs(total(r))<1e-10,type+' returns to neutral');
 for(const facing of [0,Math.PI]){
  // Transform the actual anatomical right-shoulder line by the chosen
  // y turn and the actor's net-facing world yaw. Its projection onto
  // actor-local forward must be positive, for either court end.
  const angle=total(y),worldRight=[Math.cos(facing+angle),-Math.sin(facing+angle)],net=[-Math.sin(facing),-Math.cos(facing)];
  assert.ok(worldRight[0]*net[0]+worldRight[1]*net[1]>0);
 }
}
for(const type of forehands){const load=sampleBadmintonStroke({type,phase:'prep',t:.51}),y=strokeTorsoYaw(type,load);assert.ok(!isBackhandVisualStroke(type));assert.ok(total(y)<0,type+' retains opposite signed forehand load');}
for(const facing of [0,Math.PI]){
 const right=[Math.cos(facing),-Math.sin(facing)],back=[Math.sin(facing),Math.cos(facing)];
 const f=(x,z)=>({x:right[0]*x+back[0]*z,y:.13,z:right[1]*x+back[1]*z});
 let targets=[{position:f(-.24,.06),swing:false,footYaw:facing+Math.PI},{position:f(.24,-.06),swing:false,footYaw:facing+Math.PI}],state=null;
 for(let i=0;i<11;i++){const r=sampleBackhandPivotFoot(targets,state,{active:true,remaining:.32-i/60,speed:0,x:0,z:0,yaw:facing});targets=r.targets;state=r.state;}
 assert.ok(!targets[1].swing);
 const toe=[Math.sin(targets[1].footYaw),Math.cos(targets[1].footYaw)];
 assert.ok(toe[0]*right[0]+toe[1]*right[1]<-.5,'dominant planted toe points non-racket side');
}
console.log('V80 SIGNED BACKHAND BODY PASS: all 9 visual backhands, opposite forehand, both net orientations, dominant pivot toe');
