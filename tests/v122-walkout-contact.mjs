import assert from 'node:assert/strict';
import {sampleWalkout,footGuide,isUprightEntrance,WALKOUT_BEATS} from '../assets/match-walkout.mjs';
const services=[{x:.85,z:3.5,yaw:0},{x:.4,z:-3.85,yaw:Math.PI},{x:-1.35,z:4.55,yaw:0},{x:1.35,z:-4.45,yaw:Math.PI}];
let maxDrift=0,maxYaw=0,minWidth=Infinity;
for(const doubles of [false,true])for(let slot=0;slot<(doubles?4:2);slot++){
 let previous=null;
 for(let i=0;i<=Math.floor(10.05*120);i++){
  const s=sampleWalkout(i/120,slot,services[slot],doubles),g=[footGuide(s,true),footGuide(s,false)];
  if(previous&&isUprightEntrance(previous.s)&&isUprightEntrance(s)){
   for(let j=0;j<2;j++)if(g[j].support&&previous.g[j].support){
    const a=g[j],b=previous.g[j],drift=Math.hypot(a.target.x-b.target.x,a.target.z-b.target.z),yaw=Math.abs(Math.atan2(Math.sin(a.yaw-b.yaw),Math.cos(a.yaw-b.yaw)));
    maxDrift=Math.max(maxDrift,drift);maxYaw=Math.max(maxYaw,yaw);
    assert(drift<.002,'planted foot must retain its world position across start, stop and turn');
    assert(yaw<.02,'planted foot retains its heading');
   }
  }
  if(isUprightEntrance(s)){const w=Math.hypot(g[0].target.x-g[1].target.x,g[0].target.z-g[1].target.z);minWidth=Math.min(minWidth,w);assert(w>.18,'feet never cross during a travelling or turning step');}
  assert(g.every(f=>f.target.toArray().every(Number.isFinite)&&Number.isFinite(f.pitch)));
  previous={s,g};
 }
}
console.log('V122 contact-planned walkout PASS',{maxDrift,maxYaw,minWidth,beats:WALKOUT_BEATS});
