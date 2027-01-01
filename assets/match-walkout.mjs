/* Original pre-match walk-out choreography. This module operates on visual
 * transforms only; it never reads or writes the authoritative match clock. */
import * as THREE from '../three.module.min.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
export const WALKOUT_SECONDS=10.05;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),Y=V(0,1,0);
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const ramp=(t,a,b)=>smooth((t-a)/(b-a));
const lerp=(a,b,t)=>a+(b-a)*t;
const yawBetween=(a,b,u)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*u;
const toward=(a,b)=>Math.atan2(-(b[0]-a[0]),-(b[1]-a[1]));
// Faster in the middle, a gentle start/stop so strides do not slip into
// a hard position cut. Integrate a linearly ramped velocity profile.
function travel(u,edge=.12){u=clamp(u);if(u<edge)return .5*u*u/edge/(1-edge);if(u>1-edge)return 1-.5*(1-u)**2/edge/(1-edge);return (u-.5*edge)/(1-edge);}
export const WALKOUT_BEATS=Object.freeze({bench:1.55,departBench:2.65,net:5.40,departNet:6.25,service:8.65,end:WALKOUT_SECONDS});
export function sampleWalkout(seconds,slot,service,doubles=false,predict=true){
 const t=clamp(seconds,0,WALKOUT_SECONDS),side=slot%2===0?1:-1,mate=slot>=2,serviceYaw=Number.isFinite(service.yaw)?service.yaw:side===1?0:Math.PI;
 const entry=[-side*(mate?3.81:3.95),side*(mate?1.82:2.90)],bench=[-side*(mate?2.94:3.24),side*(mate?3.70:4.36)],pairX=doubles?(mate?1.0:-.80):0,net=[pairX,side*.76],end=[service.x,service.z];
 const wait=mate?.08:0,arrival=WALKOUT_BEATS.bench,depart=WALKOUT_BEATS.departBench,netAt=WALKOUT_BEATS.net,jogAt=WALKOUT_BEATS.departNet,jogEnd=WALKOUT_BEATS.service;
 let path,walk=0,jog=0,yaw,legYaw,stage;
 const entryYaw=toward(entry,bench),benchYaw=mate?-side*Math.PI/2:side*Math.PI/2,approachYaw=toward(bench,net),netYaw=side===1?0:Math.PI,jogYaw=toward(net,end);
 if(t<arrival){path=[entry,bench,travel(clamp((t-wait)/(arrival-wait)),.16)];walk=ramp(t,wait,wait+.18)*(1-ramp(t,1.31,arrival));legYaw=entryYaw;yaw=entryYaw;stage='entry';}
 else if(t<depart){path=[bench,bench,0];legYaw=benchYaw;yaw=t<1.98?yawBetween(entryYaw,benchYaw,ramp(t,arrival,1.98)):yawBetween(benchYaw,approachYaw,ramp(t,2.22,depart));stage='bench';}
 else if(t<netAt){path=[bench,net,travel((t-depart)/(netAt-depart),.12)];walk=ramp(t,depart,depart+.18)*(1-ramp(t,5.08,netAt));legYaw=approachYaw;yaw=approachYaw;stage='approach';}
 else if(t<jogAt){path=[net,net,0];legYaw=netYaw;yaw=t<5.60?yawBetween(approachYaw,netYaw,ramp(t,netAt,5.60)):yawBetween(netYaw,jogYaw,ramp(t,5.86,jogAt));stage='salute';}
 else if(t<jogEnd){path=[net,end,travel((t-jogAt)/(jogEnd-jogAt),.15)];jog=ramp(t,jogAt,jogAt+.18)*(1-ramp(t,8.32,jogEnd));legYaw=jogYaw;yaw=jogYaw;stage='service';}
 else{path=[end,end,0];yaw=yawBetween(jogYaw,serviceYaw,ramp(t,jogEnd,9.02));legYaw=yaw;stage='warmup';}

 const position=t>=jogEnd?end.slice():[lerp(path[0][0],path[1][0],path[2]),lerp(path[0][1],path[1][1],path[2])];
 const wave=ramp(t,.30+wait,.53+wait)*(1-ramp(t,.81+wait,1.08+wait)),fist=mate?0:ramp(t,1.91,2.08)*(1-ramp(t,2.20,2.39));
 const adjust=ramp(t,3.22,3.38)*(1-ramp(t,3.48,3.67)),shirt=ramp(t,4.28,4.43)*(1-ramp(t,4.49,4.67));
 const nod=ramp(t,5.39,5.60)*(1-ramp(t,5.78,5.99)),tap=ramp(t,5.37,5.66)*(1-ramp(t,5.83,6.05)),official=ramp(t,5.91,6.03)*(1-ramp(t,6.08,6.23));
 const warmT=clamp((t-8.65)/1.13),warmGain=ramp(t,8.65,8.76)*(1-ramp(t,9.64,9.78)),warmSwing=Math.sin(warmT*4*Math.PI)*warmGain,warmBounce=Math.sin(warmT*4*Math.PI)**2*warmGain;
 const settle=ramp(t,9.75,WALKOUT_SECONDS),lead=delta=>Math.atan2(Math.sin(delta-yaw),Math.cos(delta-yaw));
 const anticipation=stage==='entry'?lead(benchYaw)*ramp(t,1.08,arrival):stage==='approach'?lead(netYaw)*ramp(t,4.70,netAt):0,shoulderLead=predict?clamp(lead(sampleWalkout(t+.08,slot,service,doubles,false).yaw)+anticipation*.18,-.24,.24):0,headLead=predict?clamp(lead(sampleWalkout(t+.16,slot,service,doubles,false).yaw)+anticipation*.38,-.46,.46):0;
 return {t,position,yaw,shoulderLead,headLead,side,pairX,walk,jog,move:walk+jog,wave,nod,tap,fist,adjust,shirt,official,warmSwing,warmBounce,settle,stage,path:{from:path[0],to:path[1],fraction:path[2]},gaitDistance:Math.hypot(path[1][0]-path[0][0],path[1][1]-path[0][1])*path[2],gaitYaw:legYaw,walkPlan:stage==='entry'?{from:entry,to:bench,startYaw:entryYaw,endYaw:entryYaw}:stage==='approach'?{from:bench,to:net,startYaw:approachYaw,endYaw:approachYaw}:stage==='service'?{from:net,to:end,startYaw:jogYaw,endYaw:jogYaw,running:true}:null,pivot:stage==='bench'?(t<1.98?{from:entryYaw,to:benchYaw,progress:clamp((t-arrival)/(1.98-arrival))}:{from:benchYaw,to:approachYaw,progress:clamp((t-2.22)/(depart-2.22))}):stage==='salute'?(t<5.60?{from:approachYaw,to:netYaw,progress:clamp((t-netAt)/(.20))}:{from:netYaw,to:jogYaw,progress:clamp((t-5.86)/(jogAt-5.86))}):stage==='warmup'&&t<9.02?{from:jogYaw,to:serviceYaw,progress:clamp((t-jogEnd)/(.37))}:null};
}
export function sampleCoach(seconds,side,predict=true){
 const t=clamp(seconds,0,WALKOUT_SECONDS),entry=[-side*4.58,side*2.05],bench=[-side*3.87,side*4.36],seat=[-side*3.91,side*4.57],arrival=1.55;
 const wait=.20,u=travel(clamp((t-wait)/(arrival-wait)),.14),walk=ramp(t,wait,wait+.18)*(1-ramp(t,1.30,arrival));
 const seatProgress=ramp(t,2.23,2.63),position=t<arrival?[lerp(entry[0],bench[0],u),lerp(entry[1],bench[1],u)]:[lerp(bench[0],seat[0],seatProgress),lerp(bench[1],seat[1],seatProgress)];
 const facing=-side*Math.PI/2,entryYaw=toward(entry,bench),yaw=yawBetween(entryYaw,facing,ramp(t,1.14,arrival));
 const drop=ramp(t,1.56,1.93),crouch=ramp(t,1.50,1.80)*(1-ramp(t,1.95,2.08)),fist=ramp(t,1.91,2.08)*(1-ramp(t,2.20,2.39)),sit=ramp(t,2.38,2.75);
 const future=dt=>{const a=sampleCoach(t+dt,side,false).yaw;return Math.atan2(Math.sin(a-yaw),Math.cos(a-yaw));};
 return {t,side,position,yaw,shoulderLead:predict?clamp(future(.08),-.22,.22):0,headLead:predict?clamp(future(.16),-.42,.42):0,walk,move:walk,jog:0,drop,fist,sit,gaitDistance:Math.hypot(bench[0]-entry[0],bench[1]-entry[1])*u,gaitYaw:entryYaw,crouch,bagPosition:[-side*3.89,.20,side*5.25]};
}
export function walkoutCamera(seconds,gamePosition,gameLook,gameFov,aspect=2.13){
 const t=clamp(seconds,0,WALKOUT_SECONDS);
 if(t>=WALKOUT_SECONDS)return {position:gamePosition.slice(),look:gameLook.slice(),fov:gameFov};

 // Original three-beat broadcast: home athlete, away athlete, shared court.
 // Phase 1 is a full-body hero tracking shot, not a cut-off waist crop.
 if(t<2.8){
  const p=sampleWalkout(t,0,{x:0,z:4,yaw:0});
  const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
  // Subtle right-hand broadcast offset so player fills center-left with arena depth behind
  const rx=Math.cos(p.yaw),rz=-Math.sin(p.yaw);
  const dist=lerp(3.10,3.40,ramp(t,0,2.8));
  const position=[p.position[0]+fx*dist+rx*.35,lerp(1.48,1.58,ramp(t,0,2.8)),p.position[1]+fz*dist+rz*.35];
  const look=[p.position[0],.99,p.position[1]];
  return {position,look,fov:aspect<1.4?49:44};
 }

 // Phase 2: spotlight the opponent from their own half; arc laterally as
 // they approach the net so the camera never collapses into their chest.
 if(t<5.6){
  const p=sampleWalkout(t,1,{x:0,z:-4,yaw:Math.PI});
  const fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
  const rx=Math.cos(p.yaw),rz=-Math.sin(p.yaw);
  const dist=lerp(3.15,3.40,ramp(t,2.8,5.6)),wantedZ=fz*dist+rz*.32;
  const dz=Math.min(-.62-p.position[1],wantedZ),wantedX=fx*dist-rx*.48;
  const dx=(wantedX<0?-1:1)*Math.sqrt(Math.max(.16,dist*dist-dz*dz));
  const position=[p.position[0]+dx,lerp(1.42,1.56,ramp(t,2.8,5.6)),p.position[1]+dz];
  const look=[p.position[0],.99,p.position[1]];
  return {position,look,fov:aspect<1.4?49:44};
 }

 // Phase 3 (5.6 – 10.05s): Dramatic wide stadium crane sweep -> seamless swoop into live game camera
 const u=ramp(t,5.6,8.0),last=ramp(t,7.6,WALKOUT_SECONDS);
 const startPos=[-5.2,3.4,4.8],midPos=[0.0,5.2,8.6];
 const pos=startPos.map((v,i)=>lerp(lerp(v,midPos[i],u),gamePosition[i],last));
 const look=[lerp(0,gameLook[0],last),lerp(1.15,gameLook[1],last),lerp(0,gameLook[2],last)];
 const fov=lerp(aspect<1.4?62:52,gameFov,last);
 return {position:pos,look,fov};
}
const world=o=>o.getWorldPosition(V());
function aim(bone,child,end){const a=world(bone),old=world(child).sub(a).normalize(),d=end.clone().sub(a).normalize();if(old.lengthSq()<.5||d.lengthSq()<.5)return;const w=Q().setFromUnitVectors(old,d).multiply(bone.getWorldQuaternion(Q()));bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(w));bone.updateMatrixWorld(true);}
function solve(a,b,len1,len2,hint){const axis=b.clone().sub(a),raw=axis.length();if(raw<1e-5)axis.set(0,-1,0);else axis.divideScalar(raw);const d=clamp(raw,Math.abs(len1-len2)+.006,len1+len2-.005);let normal=hint.clone().addScaledVector(axis,-hint.dot(axis));if(normal.lengthSq()<1e-5){normal=V(0,0,1).addScaledVector(axis,-axis.z);if(normal.lengthSq()<1e-5)normal=V(1,0,0).addScaledVector(axis,-axis.x);}normal.normalize();const p=(d*d+len1*len1-len2*len2)/(2*d),h=Math.sqrt(Math.max(0,len1*len1-p*p));return [a.clone().addScaledVector(axis,p).addScaledVector(normal,h),a.clone().addScaledVector(axis,d)];}
function limb(pro,upper,lower,last,target,hint){const a=pro.bones[upper],b=pro.bones[lower],c=pro.bones[last];const [joint,end]=solve(world(a),target,pro.rest[lower].position.length()*pro.scale,pro.rest[last].position.length()*pro.scale,hint);aim(a,b,joint);aim(b,c,end);return c;}
// The visible head leads the upcoming turn, followed by upper torso. Hips
// remain at the current heading and feet continue to obey planted targets.
function turnLead(b,s){const chest=s.shoulderLead||0,head=(s.headLead||0)-chest;if(Math.abs(chest)>.0001){b.Spine.quaternion.multiply(Q().setFromEuler(new THREE.Euler(0,chest*.38,0)));b.Chest.quaternion.multiply(Q().setFromEuler(new THREE.Euler(0,chest*.62,0)));}if(Math.abs(head)>.0001){b.Neck.quaternion.multiply(Q().setFromEuler(new THREE.Euler(0,head*.42,0)));b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(0,head*.58,0)));}}
function setWorldQ(o,q){o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q));o.updateMatrixWorld(true);}
export const isUprightEntrance=s=>['entry','bench','approach','salute','service','warmup'].includes(s.stage);
const WALK_CYCLE=1.06;
const stepPlans=new WeakMap();
function planSteps(plan){
 if(stepPlans.has(plan))return stepPlans.get(plan);
 const distance=Math.hypot(plan.to[0]-plan.from[0],plan.to[1]-plan.from[1]),count=Math.max(2,Math.round(distance/(plan.running?.70:.64))),step=distance/count;
 const contacts=[[],[]],last=[{d:0,yaw:plan.startYaw},{d:0,yaw:plan.startYaw}];
 let priorLand=0;
 for(let j=0;j<=count+1;j++){
  const i=j%2,final=j>=count,land=j===count+1?distance:j===count?distance-.13*step:(j+.40)*step,lift=j===0?0:Math.min(land,priorLand+(plan.running?.025:.045)*step);
  const next={d:final?distance:(j+.90)*step,yaw:final?plan.endYaw:j===count-1?yawBetween(plan.startYaw,plan.endYaw,.45):plan.startYaw};
  contacts[i].push({from:last[i],to:next,lift,land});last[i]=next;priorLand=land;
 }
 const result={distance,count,step,contacts};stepPlans.set(plan,result);return result;
}
export function walkoutCycle(s){return s.walkPlan?planSteps(s.walkPlan).step*2:WALK_CYCLE;}
export function walkoutBodyMotion(s){
 if(!s.walkPlan||s.move<=.001)return {sway:0,yaw:0,roll:0};
 const phase=s.gaitDistance/walkoutCycle(s)*Math.PI*2,move=s.move;
 return {sway:-.014*Math.sin(phase)*move,yaw:.033*Math.cos(phase)*move,roll:.018*Math.sin(phase)*move};
}
const footPoint=(center,yaw,left,ankle)=>V(center[0],ankle,center[1]).addScaledVector(V(Math.cos(yaw),0,-Math.sin(yaw)),left?-.135:.135);
function plannedFoot(s,left,ankle){
 const p=s.walkPlan,{distance,step,contacts}=planSteps(p),d=clamp(s.gaitDistance,0,distance),list=contacts[left?0:1],dir=V((p.to[0]-p.from[0])/distance,0,(p.to[1]-p.from[1])/distance);
 const point=c=>footPoint([p.from[0]+dir.x*c.d,p.from[1]+dir.z*c.d],c.yaw,left,ankle);
 let current=list[0].from,previousLand=0;
 for(const e of list){
  if(d<e.lift){const t=clamp((d-previousLand)/Math.max(.001,e.lift-previousLand)),pitch=.12*ramp(t,.72,1)-.10*(1-ramp(t,0,.28));
   return {target:point(current),yaw:current.yaw,support:true,flex:17+5*ramp(t,.72,1)-3*Math.sin(Math.PI*t),pitch:pitch*s.move,load:.3+.7*Math.sin(Math.PI*t),floorY:0,swing:0,datum:ankle};}
  if(d<e.land){const u=clamp((d-e.lift)/Math.max(.001,e.land-e.lift)),v=smooth(u),target=point(e.from).lerp(point(e.to),v);
   const lift=(p.running?.048:.028)*Math.sin(Math.PI*u)**2;
   target.y+=lift;
   return {target,yaw:yawBetween(e.from.yaw,e.to.yaw,v),support:false,flex:22+17*Math.sin(Math.PI*u)**1.2,pitch:(.12*(1-ramp(u,0,.35))-(e.to.d>=distance?0:.10)*ramp(u,.55,1))*s.move,load:0,floorY:lift,swing:u,datum:ankle};}
  current=e.to;previousLand=e.land;
 }
 return {target:point(current),yaw:current.yaw,support:true,flex:14,pitch:0,load:1,floorY:0,swing:0,datum:ankle};
}
function pivotFoot(s,left,ankle){
 const p=s.pivot;if(!p){const bounce=(s.warmBounce||0)*.032*ramp(s.t,9.02,9.15),target=footPoint(s.position,s.yaw,left,ankle);target.y+=bounce;return {target,yaw:s.yaw,support:bounce<.002,flex:14,pitch:.10*(s.warmBounce||0)*ramp(s.t,9.02,9.15),load:bounce<.002?1:0,floorY:bounce,swing:bounce>.002?.5:0,datum:ankle};}
 const angle=Math.atan2(Math.sin(p.to-p.from),Math.cos(p.to-p.from)),firstLeft=angle>=0,first=left===firstLeft,large=Math.abs(angle)>Math.PI*.46;
 const pose=(yaw,r=.135)=>footPoint(s.position,yaw,left,ankle).addScaledVector(V(Math.cos(yaw),0,-Math.sin(yaw)),(left?-1:1)*(r-.135));
 let from=p.from,to=p.to,u,fromR=.135,toR=.135;
 if(large){
  // A 180° two-foot pivot puts one shoe directly through the other.
  // Use a genuine three-step turn: step out to a temporary wide contact,
  // rotate the other foot, then bring the first foot home.
  const mid=yawBetween(p.from,p.to,.5),phase=p.progress*3;
  if(first&&phase<2){from=p.from;to=mid;u=clamp(phase);toR=.21;}
  else if(first){from=mid;to=p.to;u=clamp(phase-2);fromR=.21;}
  else{u=clamp(phase-1);}
 }else u=clamp(p.progress*2-(first?0:1));
 const v=smooth(u),yaw=yawBetween(from,to,v),target=pose(yaw,lerp(fromR,toR,v)+.018*Math.sin(Math.PI*u)),lift=.028*Math.sin(Math.PI*u)**2;
 target.y+=lift;return {target,yaw,support:u===0||u===1,flex:14+14*Math.sin(Math.PI*u),pitch:0,load:u===0||u===1?1:0,floorY:lift,swing:u,datum:ankle};
}
export function footGuide(s,left,ankle=.13){
 if(isUprightEntrance(s))return s.walkPlan?plannedFoot(s,left,ankle):pivotFoot(s,left,ankle);
 const dir=V(-Math.sin(s.gaitYaw),0,-Math.cos(s.gaitYaw)),right=V(Math.cos(s.yaw),0,-Math.sin(s.yaw)),root=V(s.position[0],0,s.position[1]),forward=V(-Math.sin(s.yaw),0,-Math.cos(s.yaw));
 const base=root.clone().addScaledVector(right,left?-.15:.15).addScaledVector(forward,left?.035:-.035);base.y=ankle;
 if(s.move<=.001){base.y+=.045*(s.warmBounce||0);return {target:base,pitch:.23*(s.warmBounce||0),support:true,flex:14,load:1,swing:0,yaw:s.yaw};}
 const running=s.jog>s.walk,cycle=running?1.62:1.22,support=running?.47:.59,lift=running?.15:.09,offset=left?0:.5,phase=s.gaitDistance/cycle+offset,k=Math.floor(phase),f=phase-k,contact=(k-offset+.5*support)*cycle;
 const u=clamp((f-support)/(1-support)),d=contact+cycle*smooth(u)-s.gaitDistance,step=base.clone().addScaledVector(dir,d);step.y+=lift*Math.sin(Math.PI*u);
 return {target:base.lerp(step,s.move),pitch:-.18*Math.sin(Math.PI*u)*s.move,support:f<=support||s.move<.05};
}
// The pelvis follows a varying extension target on the loaded leg, not a
// constant geometric reach limit. Smoothly admit the arriving support foot
// (double-support transfer), then shape swing ankle height from its own
// flexion profile. Supporting shoes stay anchored, native lengths never stretch.
export function uprightWalkoutHeight(pro,guides,s){
 const plan=s?.walkPlan?planSteps(s.walkPlan):null,phase=plan?s.gaitDistance/plan.step-.40:0,moving=plan?clamp(s.move):0,bob=.010+.010*(1+Math.cos(phase*Math.PI*2));
 const rows=['Left','Right'].map((side,i)=>{
  const b=pro.bones,h=world(b[side+'UpperLeg']),k=world(b[side+'LowerLeg']),a=world(b[side+'Foot']),f=guides[i],l1=h.distanceTo(k),l2=k.distanceTo(a),xz=Math.hypot(f.target.x-h.x,f.target.z-h.z);
  const length=flex=>Math.sqrt(l1*l1+l2*l2+2*l1*l2*Math.cos(flex*Math.PI/180)),drop=d=>Math.sqrt(Math.max(0,d*d-xz*xz));
  const flat=(f.datum??.13)+length(14)+(s?.stage==='warmup'?(s.warmBounce||0)*.015*ramp(s.t,9.02,9.15):0),stepBase=flat-bob;
  return {f,h,length,drop,nominal:lerp(flat,stepBase,moving)-h.y,limit:f.target.y+drop(length(10))-h.y};
 });
 const softMin=(x,y,k)=>Math.min(x,y)-.25*k*Math.max(0,1-Math.abs(x-y)/k)**2;
 let delta=(rows[0].nominal+rows[1].nominal)/2;
 for(const r of rows){
  const w=r.f.support?1:1-ramp(r.f.swing,0,.14)*(1-ramp(r.f.swing,.86,1));
  delta=softMin(delta,lerp(delta+.03,r.limit,w),.018);
 }
 if(plan){
  // Anticipate the lowest reachable contact over the neighbouring steps.
  // A Lipschitz envelope (rather than switching the currently loaded leg)
  // spreads a necessary hip drop across several frames before touchdown.
  const d=s.gaitDistance,p=s.walkPlan,dx=(p.to[0]-p.from[0])/Math.max(.001,plan.distance),dz=(p.to[1]-p.from[1])/Math.max(.001,plan.distance),center=V(s.position[0],0,s.position[1]);
  for(let j=-8;j<=8;j++){
   if(!j)continue;const q=clamp(d+j*.04,0,plan.distance),dist=Math.abs(q-d);if(dist<.001)continue;
   const pos=[p.from[0]+dx*q,p.from[1]+dz*q],yaw=yawBetween(p.startYaw,p.endYaw,ramp(q/plan.distance,.66,1)),relAngle=yaw-s.yaw;
   for(const [i,row] of rows.entries()){
    const g=plannedFoot({...s,gaitDistance:q,position:pos,yaw},i===0,row.f.datum??.13);
    if(!g.support)continue;
    const h=row.h.clone().sub(center).applyAxisAngle(Y,relAngle).add(V(pos[0],0,pos[1])),xz=Math.hypot(g.target.x-h.x,g.target.z-h.z),cap=g.target.y+Math.sqrt(Math.max(.001,row.length(10)**2-xz*xz))-h.y;
    delta=Math.min(delta,lerp(delta,cap+dist*.14,moving));
   }
  }
 }
 for(const r of rows)if(!r.f.support){
  const required=r.h.y+delta-r.drop(r.length(11)),lift=Math.max(0,required-r.f.target.y);
  r.f.target.y+=lift;r.f.floorY=(r.f.floorY||0)+lift;
 }
 return delta;
}
// Calibrate the source joint axes once from its own bind rotations. A
// shortest-vector aim alone leaves an uncontrolled twist from the clip:
// thigh and shin can look dislocated even when their endpoints are right.
const legBindFrames=new WeakMap();
function legBindFrame(pro,side){
 let map=legBindFrames.get(pro);if(!map)legBindFrames.set(pro,map={});
 if(map[side])return map[side];
 const b=pro.bones,names=new Map(Object.entries(b).map(([k,v])=>[v,k])),relative=o=>{
  const list=[];for(let p=o;p&&p!==pro.group;p=p.parent)list.push(pro.rest[names.get(p)]?.rotation||p.quaternion);
  const q=Q();for(let i=list.length-1;i>=0;i--)q.multiply(list[i]);return q;
 };
 const data={};for(const [part,child] of [['UpperLeg','LowerLeg'],['LowerLeg','Foot']]){
  const bone=b[side+part],localY=b[side+child].position.clone().normalize(),localX=V(-1,0,0).applyQuaternion(relative(bone).invert());
  localX.addScaledVector(localY,-localX.dot(localY)).normalize();
  const localZ=localX.clone().cross(localY).normalize();
  data[part]={localX,inv:Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(localX,localY,localZ)).invert()};
 }
 data.foot=relative(b[side+'Foot']);return map[side]=data;
}
function hingeQuaternion(frame,segment,lateral){
 const y=segment.clone().normalize(),x=lateral.clone().addScaledVector(y,-lateral.dot(y)).normalize(),z=x.clone().cross(y).normalize();
 return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)).multiply(frame.inv);
}
const sourceSoleProbes=new WeakMap();
function sourceSoleProbe(pro){
 if(sourceSoleProbes.has(pro))return sourceSoleProbes.get(pro);
 const meshes=[];let floor=Infinity;
 pro.rig?.traverse(o=>{if(o.isSkinnedMesh){const g=o.geometry;g.computeBoundingBox();if(g.boundingBox){floor=Math.min(floor,g.boundingBox.min.y);meshes.push(o);}}});
 const result={Left:[],Right:[]};
 for(const mesh of meshes){
  const g=mesh.geometry;if(g.boundingBox.min.y>floor+.055)continue;
  const pos=g.attributes.position,candidates={Left:[],Right:[]};
  for(let i=0;i<pos.count;i++){const y=pos.getY(i);if(y<=floor+.042)candidates[pos.getX(i)>0?'Left':'Right'].push(i);}
  for(const side of ['Left','Right']){const list=candidates[side];if(!list.length)continue;
   const step=Math.max(1,Math.floor(list.length/180)),indices=list.filter((_,i)=>i%step===0);
   for(const cmp of [(a,b)=>pos.getY(a)-pos.getY(b),(a,b)=>pos.getZ(a)-pos.getZ(b),(a,b)=>pos.getZ(b)-pos.getZ(a)])indices.push(list.reduce((a,b)=>cmp(a,b)<0?a:b));
   result[side].push({mesh,indices:[...new Set(indices)]});
  }
 }
 sourceSoleProbes.set(pro,result);return result;
}
function soleHeight(pro,side){
 const q=pro.soleProbe,p=V();let y=Infinity;
 if(q?.rigid){for(const o of q.rigid[side]){o.updateWorldMatrix(true,false);const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++)y=Math.min(y,p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).y);}return y;}
 const probes=q?.indices?.[side]?.length?[{mesh:q.mesh,indices:q.indices[side]}]:sourceSoleProbe(pro)[side];
 for(const {mesh:o,indices} of probes){o.updateWorldMatrix(true,false);o.skeleton.update();for(const i of indices){o.getVertexPosition(i,p);p.applyMatrix4(o.matrixWorld);y=Math.min(y,p.y);}}
 return y;
}
export function fitWalkoutLeg(pro,side,guide,s){
 const b=pro.bones,a=b[side+'UpperLeg'],k=b[side+'LowerLeg'],f=b[side+'Foot'],frame=legBindFrame(pro,side),
 yaw=Number.isFinite(guide.yaw)?guide.yaw:s.yaw,forward=V(-Math.sin(yaw),0,-Math.cos(yaw)),right=V(Math.cos(yaw),0,-Math.sin(yaw));
 const upper=world(a).distanceTo(world(k)),lower=world(k).distanceTo(world(f)),target=guide.target.clone();
 const fit=()=>{
  const hip=world(a),pole=forward.clone().addScaledVector(right,side==='Left'?-.045:.045),[knee,ankle]=solve(hip,target,upper,lower,pole);
  const along=knee.clone().sub(hip),shin=ankle.clone().sub(knee);
  let lateral=ankle.clone().sub(hip).cross(along).normalize();if(lateral.dot(right)<0)lateral.negate();if(lateral.lengthSq()<.5)lateral=right;
  setWorldQ(a,hingeQuaternion(frame.UpperLeg,along,lateral));setWorldQ(k,hingeQuaternion(frame.LowerLeg,shin,lateral));
  const heelPitch=Q().setFromAxisAngle(right,-guide.pitch),shoeYaw=Q().setFromAxisAngle(Y,yaw+Math.PI+(side==='Left'?.045:-.045));
  setWorldQ(f,heelPitch.multiply(shoeYaw).multiply(frame.foot));
 };
 fit();
 // The real canonical sole (not its ankle joint) rests on the court.
 // Vertical-only correction leaves the contact's world X/Z unchanged.
 const floor=soleHeight(pro,side),datum=pro.mixamo?.feet?.[side]?.ankle??pro.playerNewState?.datum?.[side]??.13;
 if(Number.isFinite(floor)){const want=.006+(guide.floorY??(guide.support?0:Math.max(0,guide.target.y-datum))),dy=want-floor;const adjustment=clamp(dy,-.07,.07);target.y+=adjustment;guide.soleShift=adjustment;guide.target.y=target.y;fit();}
 return f;
}
export function walkoutSolePelvisAdjustment(pro,guides,s){
 return clamp(uprightWalkoutHeight(pro,guides,s),-.035,.035);
}
export function walkoutLegMetrics(pro,s){
 return ['Left','Right'].map((side,i)=>{
  const b=pro.bones,h=world(b[side+'UpperLeg']),k=world(b[side+'LowerLeg']),a=world(b[side+'Foot']);
  const guide=footGuide(s,i===0),sole=soleHeight(pro,side),bind=legBindFrame(pro,side),lateral=V(Math.cos(guide.yaw??s.yaw),0,-Math.sin(guide.yaw??s.yaw)),axis=bind.UpperLeg.localX.clone().applyQuaternion(b[side+'UpperLeg'].getWorldQuaternion(Q())),shinAxis=bind.LowerLeg.localX.clone().applyQuaternion(b[side+'LowerLeg'].getWorldQuaternion(Q()));return {side,support:guide.support,pitch:guide.pitch,load:guide.load,heading:guide.yaw??s.yaw,hip:h.toArray(),joint:k.toArray(),foot:a.toArray(),upper:h.distanceTo(k),lower:k.distanceTo(a),hinge:axis.dot(shinAxis),facing:axis.dot(lateral),sole:Number.isFinite(sole)?sole:null,knee:180-k.clone().sub(h).angleTo(k.clone().sub(a))*180/Math.PI,ankle:a.y};
 });
}
// Entrance-only gait guide. Both wrists hang from their own shoulder rather
// than from a fixed waist coordinate. Swing opposite the advancing leg,
// with the elbow behind the wrist, and shorten the arm naturally for a jog.
// Scaling by the actual arm length keeps all six Locker rigs proportionate.
export function walkoutArmGuide(s,shoulder,length,side,forward,right,phase){
 const move=clamp(s.move||0),jog=clamp(s.jog||0),sign=side==='Right'?1:-1;
 const swing=clamp(phase,-1,1)*sign*move;
 const angle=swing*(.48+.16*jog)+.035+.21*jog;
 const reach=length*(.965-.18*jog),target=shoulder.clone()
  .addScaledVector(right,sign*length*(.09+.025*jog))
  .add(V(0,-reach*Math.cos(angle),0)).addScaledVector(forward,reach*Math.sin(angle));
 const pole=forward.clone().negate().addScaledVector(right,sign*.12);
 // Carry the racket low and ahead/outside the thigh, not up against the
 // hip. It follows the wrist's pendulum, with a small delayed tip motion.
 const tipAxis=forward.clone().multiplyScalar(.70+.16*swing)
  .addScaledVector(right,.40).add(V(0,-.47+.79*jog+.08*swing,0)).normalize();
 return {target,pole,tipAxis};
}
function orientRacket(pro,target){const hand=pro.bones.RightHand,r=pro.racket,start=world(hand),tip=r.localToWorld(V(0,.81,0));const old=tip.sub(start).normalize(),d=target.clone().sub(start).normalize();if(old.lengthSq()<.5||d.lengthSq()<.5)return;setWorldQ(hand,Q().setFromUnitVectors(old,d).multiply(hand.getWorldQuaternion(Q())));}
// Store exact runtime visual rotations before taking over; no updateProAthlete,
// gameplay IK counters, locomotion state, RNG, or foot locks are touched.
export function rememberWalkout(actor){const pro=actor.pro;return {
 transforms:[actor.root,actor.shadow,pro.group,pro.racket,...Object.values(pro.bones)].map(o=>({o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone(),e:o===actor.root||o===pro.group?o.rotation.clone():null})),
 ready:Object.fromEntries(Object.entries(pro.bones).map(([n,o])=>[n,{p:o.position.clone(),q:o.quaternion.clone()}])),
 handShape:pro.handMorph?.morphTargetInfluences?.slice()??null
};}
export function restoreWalkout(actor,saved){for(const {o,p,q,s,e} of saved.transforms){const rigid=(actor.pro.mixamo||actor.pro.uploadedFemale||actor.pro.retargetedModel)&&o.isBone;if(!rigid)o.position.copy(p);if(e)o.rotation.copy(e);else o.quaternion.copy(q);if(!rigid)o.scale.copy(s);}if(saved.handShape&&actor.pro.handMorph?.morphTargetInfluences)for(let i=0;i<saved.handShape.length;i++)actor.pro.handMorph.morphTargetInfluences[i]=saved.handShape[i];actor.root.updateMatrixWorld(true);}
export function poseWalkout(actor,s,saved){
 const pro=actor.pro,b=pro.bones,root=actor.root,ready=saved.ready;
 root.position.set(s.position[0],0,s.position[1]);root.rotation.set(0,s.yaw,0);actor.shadow.position.x=s.position[0];actor.shadow.position.z=s.position[1];
 pro.group.rotation.set(0,Math.PI,0);
 const walk=pro.motions.walk??pro.motions['idle-subtle'],jog=pro.motions.jog??walk,clip=s.jog>s.walk?jog:walk;
 const cycle=s.jog>s.walk?1.62:walkoutCycle(s),clipTime=clip?.duration?((s.gaitDistance/cycle)%1)*clip.duration:0;
 // Actual locomotion clip supplies counter-rotation of torso and shoulders.
 // The world-space foot guides below keep the stance foot planted.
 for(const [name,rest] of Object.entries(pro.rest)){const joint=b[name],track=clip?.tracks?.[name];joint.position.copy(rest.position);const q=track?Q().fromArray(track.evaluate(clipTime)):rest.rotation;joint.quaternion.copy(rest.rotation).slerp(q,s.move);}
 const bob=.018*Math.cos(s.gaitDistance/cycle*4*Math.PI)*s.move+.025*s.jog;
 b.Hips.position.y=(.89-.035*s.move+bob+.025*s.warmBounce)/pro.scale;turnLead(b,s);
 const forward=V(-Math.sin(s.yaw),0,-Math.cos(s.yaw)),right=V(Math.cos(s.yaw),0,-Math.sin(s.yaw));
 root.updateMatrixWorld(true);
 const guides=[footGuide(s,true),footGuide(s,false)];
 if(isUprightEntrance(s)){
  const body=walkoutBodyMotion(s),hip=world(b.Hips),shift=right.clone().multiplyScalar(body.sway);
  b.Hips.position.copy(b.Hips.parent.worldToLocal(hip.add(shift)));
  setWorldQ(b.Hips,Q().setFromAxisAngle(Y,body.yaw).multiply(b.Hips.getWorldQuaternion(Q())));
  const chestQ=b.Chest.getWorldQuaternion(Q());setWorldQ(b.Chest,Q().setFromAxisAngle(Y,-body.yaw*.70).multiply(chestQ));
  root.updateMatrixWorld(true);b.Hips.position.y+=uprightWalkoutHeight(pro,guides,s)/pro.scale;root.updateMatrixWorld(true);
 }
 // The stationary salute uses both flat shoes; approach and departure use
 // the same deterministic walking/jogging stance steps, even after seek.
 for(const left of [true,false]){const side=left?'Left':'Right',f=guides[left?0:1];if(isUprightEntrance(s)){fitWalkoutLeg(pro,side,f,s);}else{const foot=limb(pro,side+'UpperLeg',side+'LowerLeg',side+'Foot',f.target,forward.clone().addScaledVector(right,left?-.12:.12));setWorldQ(foot,Q().setFromAxisAngle(Y,s.yaw+Math.PI).multiply(Q().setFromEuler(new THREE.Euler(f.pitch,0,left?.035:-.035))));}}
 if(isUprightEntrance(s)){const adjustment=walkoutSolePelvisAdjustment(pro,guides,s);if(Math.abs(adjustment)>.0001){b.Hips.position.y+=adjustment/pro.scale;root.updateMatrixWorld(true);for(const [i,side] of ['Left','Right'].entries())fitWalkoutLeg(pro,side,guides[i],s);}}
 const origin=root.position,at=(x,y,z)=>origin.clone().addScaledVector(right,x).add(V(0,y,0)).addScaledVector(forward,z);
 // The planted foot guide starts with the left foot forward; the right
 // arm advances in opposition. The gestures temporarily layer over the
 // pendulum, then release back into it without a waist-holding pose.
 const phase=Math.cos(s.gaitDistance/cycle*2*Math.PI),arm=side=>walkoutArmGuide(s,world(b[side+'UpperArm']),pro.scale*(pro.rest[side+'LowerArm'].position.length()+pro.rest[side+'Hand'].position.length()),side,forward,right,phase),left=arm('Left'),rightArm=arm('Right');
 const waveOsc=Math.sin(s.t*Math.PI*7)*s.wave;
 const leftTarget=left.target.lerp(at(-.52-s.wave*.04,1.68+.064*waveOsc,.12),s.wave);
 leftTarget.lerp(at(.18,1.12,.23),s.adjust).lerp(at(-.10,1.29,.13),s.shirt);
 if(s.fist>0)leftTarget.lerp(V(-s.side*3.54,1.23,s.side*4.36),s.fist);
 const leftGesture=Math.max(s.wave,s.adjust,s.shirt,s.fist),leftPole=left.pole.lerp(right.clone().negate().addScaledVector(forward,.35),leftGesture);
 const leftHand=limb(pro,'LeftUpperArm','LeftLowerArm','LeftHand',leftTarget,leftPole);
 if(s.wave>.001){leftHand.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.12*s.wave,.10*waveOsc,.26*waveOsc)));leftHand.updateMatrixWorld(true);}
 const warm=Math.abs(s.warmSwing),carryWrist=rightArm.target.lerp(at(.26+.15*s.warmSwing,.93+.19*warm,.08+.18*warm),warm),shaftLength=world(b.RightHand).distanceTo(pro.racket.localToWorld(V(0,.81,0))),carryTip=carryWrist.clone().addScaledVector(rightArm.tipAxis,shaftLength).lerp(at(.44+.55*s.warmSwing,1.52+.22*warm,.17+.27*warm),warm),contact=V(s.pairX,1.70,0);
 const guide=at(.20,1.19,.34),axis=contact.clone().sub(guide).normalize();
 const tapWrist=contact.clone().addScaledVector(axis,-shaftLength),wristTarget=carryWrist.lerp(tapWrist,s.tap),tipTarget=carryTip.lerp(contact,s.tap);
 const rightPole=rightArm.pole.lerp(right.clone().addScaledVector(forward,-.16),Math.max(s.tap,warm));
 limb(pro,'RightUpperArm','RightLowerArm','RightHand',wristTarget,rightPole);orientRacket(pro,tipTarget);
 // Brief polite glance / nod towards opponent; head returns gently when
 // changing directions. No fabricated collision with the umpire or net.
 if(s.nod>.001)b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.25*s.nod,.08*s.nod*s.side,0)));
 if(s.official>.001)b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.10*s.official,s.side*.46*s.official,0)));
 if(s.wave>.001)b.Head.quaternion.multiply(Q().setFromEuler(new THREE.Euler(-.035*s.wave,-.22*s.wave,0)));
 if(s.settle>0){for(const [name,pose] of Object.entries(ready)){b[name].position.lerp(pose.p,s.settle);b[name].quaternion.slerp(pose.q,s.settle);}}
 if(pro.handMorph?.morphTargetInfluences){pro.handMorph.morphTargetInfluences[0]=lerp(.70,saved.handShape?.[0]??.70,s.settle);pro.handMorph.morphTargetInfluences[1]=lerp(1-.9*s.wave,saved.handShape?.[1]??1,s.settle);}
 root.updateMatrixWorld(true);
 return {legs:walkoutLegMetrics(pro,s),root:root.position.toArray(),yaw:s.yaw,head:world(b.Head).toArray(),facing:V(0,0,1).applyQuaternion(pro.group.getWorldQuaternion(Q())).toArray(),leftHand:world(b.LeftHand).toArray(),rightHand:world(b.RightHand).toArray(),feet:[world(b.LeftFoot).toArray(),world(b.RightFoot).toArray()],racketTip:pro.racket.localToWorld(V(0,.81,0)).toArray()};
}

// Native courtside entourage, original kit props, entry portals and subtle
// stadium beams. The group is never part of the players/authority array.
const standard=(color,roughness=.75,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const luminous=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
const mesh=(parent,geometry,material,x=0,y=0,z=0)=>{const o=new THREE.Mesh(geometry,material);o.position.set(x,y,z);parent.add(o);return o;};
const box=(p,m,x,y,z,w,h,d)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
function line(p,material,a,b,r=.018){const from=V(...a),to=V(...b),d=to.clone().sub(from),o=mesh(p,new THREE.CylinderGeometry(r,r,d.length(),8),material,...from.add(to).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(Y,d.normalize());return o;}
function label(parent,text,color,x,y,z,w,h,rotation=0){if(typeof document==='undefined')return;const c=document.createElement('canvas');c.width=768;c.height=112;const ctx=c.getContext('2d');ctx.fillStyle='#071b27';ctx.fillRect(0,0,768,112);ctx.fillStyle=color;ctx.fillRect(0,0,768,5);ctx.fillStyle='#e6f5ed';ctx.font='800 46px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,384,58,728);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const o=mesh(parent,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide,toneMapped:false}),x,y,z);o.rotation.y=rotation;return o;}
// Coach keeps the native skeleton, face, hair and hands but wears a
// contrasting track jacket and full-length trousers instead of match shorts.
// The textile sleeves / trouser legs are attached to the same moving bones.
// Coach uses the complete native human silhouette, sports polo and
// shorts with the actual skinned knees, elbows and hands. Distinguish
// technical staff by darker footwear, collared shirt and accreditation,
// not bulky primitive sleeves covering an existing athlete.
export function dressNativeCoach(coach,side){if(!coach?.pro)return;
 const pro=coach.pro,jacket=standard(side===1?0x17636a:0xa36b28,.88),stripe=standard(side===1?0x88c9c4:0xe6c58f,.85),cuff=standard(side===1?0x223d4d:0x604323,.89);
 pro.rig?.traverse(o=>{if(o.isSkinnedMesh&&/shoe|lace/i.test(o.material?.name||''))o.material.color.set(side===1?0x253849:0x303641);});
 const chest=pro.bones.Chest;if(chest){
  const z=.116,lanyard=standard(side===1?0x8bbcc1:0xbfa39c,.88),card=standard(0xcfddd9,.73);
  // A narrow, flat accreditation lanyard follows the chest instead of
  // covering or replacing the native jersey silhouette.
  line(chest,lanyard,[-.045,.058,z+.01],[0,-.055,z+.025],.0055);
  line(chest,lanyard,[.045,.058,z+.01],[0,-.055,z+.025],.0055);
  const badge=box(chest,card,0,-.090,z+.041,.061,.075,.009);badge.rotation.z=.045;
  box(chest,cuff,0,-.067,z+.049,.044,.019,.004);
  box(chest,stripe,0,-.104,z+.049,.040,.010,.004);
  const patch=box(chest,jacket,-.083,-.009,z+.008,.046,.032,.004);patch.rotation.z=-.08;
  label(chest,'COACH',side===1?'#88c9c4':'#e6c58f',-.083,-.009,z+.014,.068,.022);
  label(chest,'COACH',side===1?'#88c9c4':'#e6c58f',0,-.087,z+.051,.055,.018);
  label(chest,'COACH',side===1?'#88c9c4':'#e6c58f',0,.012,-.14,.155,.032,Math.PI);
  coach.root.userData.attire={role:'coach',color:side===1?'#17636a':'#a36b28',label:'COACH'};
 }
}
// The gate, chair and carried kit each move as a group. Merge static
// local meshes that share a material so their silhouettes, UVs and colors
// are unchanged but each material submits only one draw call.
function batchWalkoutProp(group){
 const groups=new Map();for(const o of [...group.children])if(o.isMesh&&!o.material.transparent&&!Array.isArray(o.material)){const list=groups.get(o.material)||[];list.push(o);groups.set(o.material,list);}
 for(const [material,list] of groups){if(list.length<2)continue;const geometries=list.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);}),merged=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());if(!merged)continue;
  for(const o of list){group.remove(o);o.geometry.dispose();}merged.computeBoundingSphere();group.add(new THREE.Mesh(merged,material));
 }
}
function buildGate(parent,side,color){const gate=new THREE.Group(),wall=standard(0x071522),frame=standard(0x26394a,.42,.18),led=luminous(color);gate.position.set(-side*5.70,0,side*1.55);gate.rotation.y=side*Math.PI/2;parent.add(gate);
 // At local z=-.10 the dark tunnel recess covers the existing court apron
 // fascia. The open front is toward the playing area: no collision geometry.
 const back=box(gate,wall,0,1.05,-.08,1.83,2.15,.11);for(const x of [-.98,.98]){box(gate,frame,x,1.10,.04,.13,2.20,.22);box(gate,led,x,1.11,.16,.045,2.04,.025);}box(gate,frame,0,2.16,.04,2.09,.22,.27);box(gate,led,0,2.06,.18,1.80,.035,.025);box(gate,frame,0,2.34,.02,2.09,.18,.27);label(gate,side===1?'HOME  /  PLAYER ENTRY':'RIVAL  /  PLAYER ENTRY',side===1?'#c5f576':'#f49c77',0,2.33,.17,1.92,.16);
 // Directional LED strips along the first step, visually anchored to floor.
 for(const x of [-.87,.87])box(gate,led,x,.037,.33,.035,.02,.55);
 batchWalkoutProp(gate);return {gate,led,frame,back};}
function buildChair(parent,side){const chair=new THREE.Group(),pad=standard(0x20394a,.67),steel=standard(0x637384,.35,.6),edge=standard(0x152936);chair.position.set(-side*3.91,0,side*4.57);chair.rotation.y=-side*Math.PI/2;parent.add(chair);
 box(chair,pad,0,.45,0,.46,.10,.43);box(chair,pad,0,.69,.20,.46,.39,.085);for(const x of [-.19,.19]){line(chair,steel,[x,.08,.17],[x,.43,.17]);line(chair,steel,[x,.08,-.17],[x,.43,-.17]);line(chair,steel,[x,.46,.18],[x,.88,.21]);line(chair,steel,[x,.43,-.17],[x,.43,.17]);}box(chair,edge,0,.11,0,.39,.035,.36);batchWalkoutProp(chair);return chair;}
function buildBag(parent,side){const bag=new THREE.Group(),fabric=standard(side===1?0x1f3b45:0x43313b,.90),trim=standard(0x0b1720,.80),accent=standard(side===1?0xaecd63:0xd88b69,.65),zip=standard(0x99a8b1,.42,.44);bag.name='ArenaTeamKitBag';parent.add(bag);
 const shell=mesh(bag,new THREE.CapsuleGeometry(.17,.66,5,16),fabric);shell.rotation.x=Math.PI/2;shell.scale.set(1.09,1,.95);const front=mesh(bag,new THREE.CapsuleGeometry(.105,.56,4,12),accent,.115,.035,-.02);front.rotation.x=Math.PI/2;front.scale.set(.65,1,.70);
 for(const z of [-.28,.27])box(bag,trim,0,.13,z,.32,.036,.055);for(const x of [-.105,.105])line(bag,trim,[x,.14,-.23],[x,.20,.02],.023);line(bag,trim,[-.105,.20,.02],[.105,.20,.02],.025);line(bag,zip,[.02,.169,-.39],[.02,.169,.38],.008);
 // Two unmistakable textured racket grips peek out of the zippered end.
 for(const [i,x] of [-.062,.065].entries()){line(bag,trim,[x,.05,.38],[x,.075,.71-i*.048],.021);for(let j=0;j<6;j++)line(bag,zip,[x-.01,.08,.52+j*.023-i*.04],[x+.01,.08,.53+j*.023-i*.04],.007);}
 label(bag,'ARENA  /  PRO KIT',side===1?'#c5f576':'#f49c77',.179,.015,-.03,.38,.075,Math.PI/2);batchWalkoutProp(bag);return bag;}
function buildBagStrap(parent){const group=new THREE.Group(),material=standard(0x0e1c25,.92),pieces=[];group.name='ArenaCoachShoulderStrap';parent.add(group);for(let i=0;i<4;i++)pieces.push(mesh(group,new THREE.BoxGeometry(.068,1,.024),material));return {group,pieces};}
function poseBagStrap(strap,points,active){strap.group.visible=active;if(!active)return;for(let i=0;i<strap.pieces.length;i++){const o=strap.pieces[i],a=points[i],b=points[i+1],d=b.clone().sub(a);o.position.copy(a).lerp(b,.5);o.scale.set(1,d.length(),1);o.quaternion.setFromUnitVectors(Y,d.normalize());}}
function buildBeam(parent,side,color){const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity:.048,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false}),beam=mesh(parent,new THREE.ConeGeometry(1,1,28,1,true),mat);beam.renderOrder=8;
 const light=new THREE.SpotLight(color,0,12,.29,.7,1);light.visible=false;light.position.set(-side*3.9,7.15,side*3);light.target.position.set(-side*3,0,side*2.7);parent.add(light,light.target);return {beam,light};}
export function createWalkoutDressing(scene,makeCoach){const root=new THREE.Group();root.name='ArenaWalkoutEntourage';scene.add(root);const teams=[];
 for(const side of [1,-1]){const gate=buildGate(root,side,side===1?0xc1ff78:0x77dfff),chair=buildChair(root,side),bag=buildBag(root,side),strap=buildBagStrap(root),beam=buildBeam(root,side,side===1?0xe9ffca:0xcef0ff);let coach=null;try{coach=makeCoach?.(side)??null;}catch(e){console.warn('Native technical coach unavailable',e);}if(coach?.root){dressNativeCoach(coach,side);root.add(coach.root);}if(coach?.shadow)root.add(coach.shadow);teams.push({side,gate,chair,bag,strap,beam,coach});}
 const dressing={root,teams};setWalkoutDressingSeated(dressing,false);return dressing;}
function poseCoach(coach,s,bag,strap){if(!coach?.pro)return null;const pro=coach.pro,b=pro.bones,root=coach.root;
 root.position.set(s.position[0],0,s.position[1]);root.rotation.set(0,s.yaw,0);pro.group.rotation.set(0,Math.PI,0);coach.shadow.position.set(root.position.x,.05,root.position.z);
 const clip=pro.motions.walk??pro.motions['idle-subtle'],cycle=1.22,clipTime=clip?.duration?((s.gaitDistance/cycle)%1)*clip.duration:0;
 for(const [name,rest] of Object.entries(pro.rest)){const joint=b[name],track=clip?.tracks?.[name];joint.position.copy(rest.position);joint.quaternion.copy(rest.rotation).slerp(track?Q().fromArray(track.evaluate(clipTime)):rest.rotation,s.move);}
 turnLead(b,s);const bob=.015*Math.cos(s.gaitDistance/cycle*4*Math.PI)*s.move;b.Hips.position.y=(.885-.36*s.sit+.025*s.move+bob-.275*s.crouch)/pro.scale;
 const fwd=V(-Math.sin(s.yaw),0,-Math.cos(s.yaw)),right=V(Math.cos(s.yaw),0,-Math.sin(s.yaw)),at=(x,y,z)=>root.position.clone().addScaledVector(right,x).add(V(0,y,0)).addScaledVector(fwd,z);
 if(s.crouch>0)b.Hips.quaternion.multiply(Q().setFromEuler(new THREE.Euler(.34*s.crouch,0,0)));root.updateMatrixWorld(true);
 for(const left of [true,false]){const side=left?'Left':'Right',guide=footGuide(s,left),seated=at(left?-.13:.13,.13,.37),target=guide.target.lerp(seated,s.sit),foot=limb(pro,side+'UpperLeg',side+'LowerLeg',side+'Foot',target,fwd.clone().addScaledVector(right,left?-.08:.08));setWorldQ(foot,Q().setFromAxisAngle(Y,s.yaw+Math.PI));}
 const oscillation=Math.sin(s.gaitDistance/cycle*2*Math.PI)*s.move,finalBag=V(...s.bagPosition),handleAt=finalBag.clone().add(V(0,.22,-s.side*.30));
 const carrying=at(.17,1.24,.17+oscillation*.035),rightTarget=carrying.lerp(handleAt,s.drop*(1-s.sit)).lerp(at(.12,.62,.23),s.sit);
 const r=limb(pro,'RightUpperArm','RightLowerArm','RightHand',rightTarget,right.clone().addScaledVector(fwd,.10));const fistTarget=V(-s.side*3.54,1.23,s.side*4.36),leftTarget=at(-.27,.94,.07-oscillation*.16).lerp(fistTarget,s.fist).lerp(at(-.14,.62,.22),s.sit);limb(pro,'LeftUpperArm','LeftLowerArm','LeftHand',leftTarget,right.clone().negate().addScaledVector(fwd,.14));
 // Bag handle follows native wrist during carried approach, then is set
 // down beside the chair. The object stays there through the entire match.
 const grip=world(r),shoulderCenter=at(.16,1.12,-.30),axis=V(0,.89,0).addScaledVector(right,-.50).addScaledVector(fwd,.035).normalize();
 const carriedQ=Q().setFromUnitVectors(V(0,0,1),axis),handBag=grip.clone().add(V(0,-.22,0)),release=ramp(s.t,1.57,1.76),place=ramp(s.t,1.78,1.93);
 bag.position.copy(shoulderCenter).lerp(handBag,release).lerp(finalBag,place);bag.quaternion.copy(carriedQ).slerp(Q(),s.drop);
 if(s.drop>=.999){bag.position.copy(finalBag);bag.rotation.set(0,0,0);}
 poseBagStrap(strap,[at(-.13,1.48,-.29),at(-.13,1.44,-.035),at(.03,1.31,.15),at(.27,.95,.11),at(.33,.88,-.30)],s.drop<.56);
 if(pro.handMorph?.morphTargetInfluences){pro.handMorph.morphTargetInfluences[0]=.9*(1-s.sit);pro.handMorph.morphTargetInfluences[1]=s.fist>.5?.75:1;}
 root.updateMatrixWorld(true);return {root:root.position.toArray(),head:world(b.Head).toArray(),hips:world(b.Hips).toArray(),hands:[world(b.LeftHand).toArray(),world(b.RightHand).toArray()],feet:[world(b.LeftFoot).toArray(),world(b.RightFoot).toArray()],bag:bag.position.toArray(),shoulderSling:strap.group.visible,seated:s.sit>=.999,dropped:s.drop>=.999};}
export function poseWalkoutDressing(dressing,t){if(!dressing)return [];dressing.root.visible=true;const states=[];
 for(const team of dressing.teams){if(team.compactCoach)team.compactCoach.asset.visible=false;if(team.coach?.root&&team.coach.root.parent!==dressing.root){dressing.root.add(team.coach.root);team.coach.root.visible=true;}const s=sampleCoach(t,team.side),{beam,light}=team.beam;team.gate.led.color.set(team.side===1?0xc1ff78:0x77dfff).multiplyScalar(.84+.16*Math.sin(t*13)**2);const progress=clamp(t/3.3),goal=V(-team.side*lerp(3.75,2.0,progress),.06,team.side*lerp(2.48,4.10,progress)),origin=light.position;goal.x+=.26*Math.sin(t*3.1);light.target.position.copy(goal);light.intensity=24*(1-ramp(t,5.1,6.3));beam.visible=light.intensity>.01;light.visible=beam.visible;beam.material.opacity=.070*(1-ramp(t,5.1,6.3));beam.position.copy(goal).lerp(origin,.5);const d=origin.clone().sub(goal);beam.quaternion.setFromUnitVectors(Y,d.clone().normalize());beam.scale.set(1.25,d.length(),1.25);
 const state=poseCoach(team.coach,s,team.bag,team.strap);if(state)states.push({...state,side:team.side});else{team.strap.group.visible=false;team.bag.position.fromArray(s.bagPosition);states.push({side:team.side,bag:s.bagPosition,seated:s.sit>=.999,dropped:s.drop>=.999});}}
 return states;
}
export function setWalkoutDressingSeated(dressing,visible=true){if(!dressing)return [];if(!visible){dressing.root.visible=false;for(const t of dressing.teams){t.beam.beam.visible=false;t.beam.light.intensity=0;t.beam.light.visible=false;}return [];}
 const seats=poseWalkoutDressing(dressing,WALKOUT_SECONDS);for(const t of dressing.teams){t.beam.beam.visible=false;t.beam.light.intensity=0;t.beam.light.visible=false;if(t.coach?.pro){const {Spine,Chest,Head}=t.coach.pro.bones;t.seatedRest=[Spine.quaternion.clone(),Chest.quaternion.clone(),Head.quaternion.clone()];}}return seats;}
const idleEuler=new THREE.Euler(),idleDelta=Q();
export function animateSeatedCoaches(dressing,time,shuttle){if(!dressing?.root.visible)return;for(const team of dressing.teams){if(!team.coach?.root.visible||!team.seatedRest)continue;const {Spine,Chest,Head}=team.coach.pro.bones,phase=time*1.8+team.side*.8,twist=Math.sin(time*.74+team.side)*.055;let look=0,pitch=0;
 if(shuttle&&Number.isFinite(shuttle.x)&&Number.isFinite(shuttle.z)){const root=team.coach.root,d=shuttle.clone().sub(root.position),forward=V(-Math.sin(root.rotation.y),0,-Math.cos(root.rotation.y)),right=V(Math.cos(root.rotation.y),0,-Math.sin(root.rotation.y));look=clamp(-Math.atan2(d.dot(right),Math.max(.5,d.dot(forward))),-.44,.44);pitch=clamp(-Math.atan2((shuttle.y||1)-1.15,Math.max(2,Math.hypot(d.x,d.z))),-.16,.13);}
 team.gaze??={yaw:0,pitch:0};team.gaze.yaw+=(look-team.gaze.yaw)*.12;team.gaze.pitch+=(pitch-team.gaze.pitch)*.12;
 Spine.quaternion.copy(team.seatedRest[0]).multiply(idleDelta.setFromEuler(idleEuler.set(.008*Math.sin(phase),0,0)));Chest.quaternion.copy(team.seatedRest[1]).multiply(idleDelta.setFromEuler(idleEuler.set(.016*Math.cos(phase),twist*.25+team.gaze.yaw*.16,0)));Head.quaternion.copy(team.seatedRest[2]).multiply(idleDelta.setFromEuler(idleEuler.set(.020*Math.sin(phase*.8)+team.gaze.pitch,twist+team.gaze.yaw*.74,0)));}}
