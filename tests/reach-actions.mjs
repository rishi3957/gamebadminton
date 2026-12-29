import assert from 'node:assert/strict';
import {sampleReachAction,reachActionDirection,shortestActionYaw,lungeLeadReserve} from '../assets/reach-actions.js';
assert.equal(sampleReachAction(),null);
let checked=0;for(const [name,duration] of [['lunge',.52],['dive',.72]]){
 let prev=null;for(let n=0;n<360;n++){
 const p=sampleReachAction({[name]:duration*(1-n/360)});checked++;
 assert.equal(p.name,name);assert.ok(p.w>=0&&p.w<=1&&p.hipY>=.29&&p.hipY<=.73&&p.pitch<=1.4);
 assert.ok(p.feet.flat().every(Number.isFinite)&&p.feet.every(f=>f[1]>=.077));assert.ok(p.hand[1]>.2&&p.tip[1]>=.2);
 if(prev){assert.ok(Math.abs(prev.hipY-p.hipY)<.02);assert.ok(Math.abs(prev.pitch-p.pitch)<.03);assert.ok(Math.hypot(...p.feet[0].map((x,i)=>x-prev.feet[0][i]))<.04);}
 prev=p;
 }
}
const l=sampleReachAction({lunge:.52*.51}),d=sampleReachAction({lunge:.3,dive:.72*.51});
assert.equal(d.name,'dive','simultaneous lunge timer does not mask dive');assert.ok(l.plantLead&&Math.abs(l.feet[1][1]-.077)<1e-6&&l.hipY<=.52&&l.feet[0][2]<-.56&&l.feet[1][2]-l.feet[0][2]>1);
assert.ok(d.pitch>1.30&&d.hipY<=.31&&d.tip[2]>1.4&&d.tip[1]<.25&&d.feet.every(p=>p[1]>.1&&p[2]<-.4));
assert.deepEqual(reachActionDirection({x:1,z:2,yaw:0,target:{x:2,z:2}}),{x:1,z:0});assert.equal(shortestActionYaw(0,{x:1,z:0}),-Math.PI/2);
assert.deepEqual(reachActionDirection({x:1,z:2,yaw:0,vx:-2,vz:0,target:{x:1,z:2}}),{x:-1,z:0});assert.deepEqual(reachActionDirection({x:1,z:2,yaw:0}),{x:-0,z:-1});
const knee=(distance,a,b)=>Math.acos(Math.max(-1,Math.min(1,(a*a+b*b-distance*distance)/(2*a*b))))*180/Math.PI;
const a=.3908,b=.3907,hip={x:.18,y:.477,z:0},ankle={x:0,y:.13,z:0},lift=lungeLeadReserve(hip,ankle,a,b);assert.ok(lift>0&&lift<=.075);assert.ok(knee(Math.hypot(hip.x-ankle.x,hip.y+lift-ankle.y,hip.z-ankle.z),a,b)>70,'actual link geometry prevents overcompressed lead lunge');
assert.equal(lungeLeadReserve({x:.55,y:.45,z:0},ankle,a,b),0,'ordinary extended lead plant is unchanged');
console.log('REACH ACTION CURVES PASS',{checked,lunge:l,dive:d});

assert.ok(l.feet[0][1]<.105&&l.feet[0][2]<-.58&&l.footPitch[0]>.27&&l.footPitch[1]===0&&l.feet[1][2]===.49,'rear shoe lowers and extends with toe pitch, front shoe remains flat');
const realisticHip={x:0,y:.53,z:0},leadAnkle={x:0,y:.13,z:.27},r=lungeLeadReserve(realisticHip,leadAnkle,a,b);assert.ok(r>0&&r<=.075&&knee(Math.hypot(.27,.40+r),a,b)>81,'planted support reserve targets 83deg without moving foot');
