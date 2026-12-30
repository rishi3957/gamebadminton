/* Original award presentation. No game/score/network state is owned here.
 * Native actors are borrowed for one render transaction, then restored. */
import * as THREE from '../three.module.min.js';
import {rememberWalkout,restoreWalkout,poseWalkout,sampleWalkout} from './match-walkout.mjs?v=101';
export const CEREMONY_SECONDS=6;
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),Y=V(0,1,0);
const clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n)),smooth=n=>{n=clamp(n);return n*n*(3-2*n);},ramp=(t,a,b)=>smooth((t-a)/(b-a)),lerp=(a,b,t)=>a+(b-a)*t;
const mat=(color,roughness=.6,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const light=color=>new THREE.MeshBasicMaterial({color,toneMapped:false});
const mesh=(parent,g,m,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;};
const box=(p,m,x,y,z,w,h,d)=>mesh(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
const world=o=>o.getWorldPosition(V());
function textPlane(parent,text,sub,w,h,x,y,z,accent){
 const c=document.createElement('canvas');c.width=1024;c.height=256;const ctx=c.getContext('2d');
 ctx.fillStyle='#0a1b29';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle=accent;ctx.fillRect(28,14,968,5);ctx.fillRect(28,237,968,5);
 ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#edf4f8';ctx.font='800 68px system-ui';ctx.fillText(text,512,95,950);
 ctx.font='650 31px system-ui';ctx.fillStyle=accent;ctx.fillText(sub,512,176,950);
 const texture=new THREE.CanvasTexture(c);texture.colorSpace=THREE.SRGBColorSpace;return mesh(parent,new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:texture,toneMapped:false}),x,y,z);
}
function makeTrophy(scene){
 const trophy=new THREE.Group(),gold=mat(0xf1b84a,.24,.78),edge=mat(0xffdd8b,.18,.72),base=mat(0x273743,.38,.26);
 trophy.name='ArenaOriginalAwardTrophy';scene.add(trophy);
 const cylinder=(r1,r2,h,y,m=gold)=>mesh(trophy,new THREE.CylinderGeometry(r1,r2,h,24),m,0,y,0);
 cylinder(.115,.125,.042,-.105,base);cylinder(.092,.104,.024,-.073,edge);cylinder(.032,.049,.10,-.008);cylinder(.058,.035,.025,.052,edge);
 const contour=[[.04,.060],[.082,.083],[.115,.137],[.144,.225],[.144,.260],[.131,.260],[.129,.227],[.098,.155],[.048,.095],[.03,.071]].map(([x,y])=>new THREE.Vector2(x,y));
 mesh(trophy,new THREE.LatheGeometry(contour,32),gold);
 const rim=mesh(trophy,new THREE.TorusGeometry(.139,.009,8,36),edge,0,.26,0);rim.rotation.x=Math.PI/2;
 for(const s of [-1,1]){
  const curve=new THREE.CatmullRomCurve3([V(s*.115,.205,0),V(s*.199,.224,0),V(s*.204,.165,0),V(s*.160,.113,0),V(s*.091,.105,0)]);
  mesh(trophy,new THREE.TubeGeometry(curve,18,.017,8,false),gold);
 }
 return trophy;
}
function makePodium(stage,x,height,color,caption){
 const group=new THREE.Group();group.position.x=x;stage.add(group);
 const body=mat(0x203948,.38,.35),trim=mat(color,.45,.42),top=mat(0x334d5c,.76,.06);
 box(group,body,0,height*.5,0,1.28,height,1.28);box(group,top,0,height+.012,0,1.31,.035,1.31);
 box(group,trim,0,.035,.652,1.19,.035,.016);box(group,trim,0,height-.045,.652,1.19,.018,.018);
 textPlane(group,caption,caption==='1'?'CHAMPIONS':'FINALISTS',1.06,height*.76,0,height*.51,.657,caption==='1'?'#ffe2a0':'#b5d9eb');
 return group;
}
function makeStage(){
 const scene=new THREE.Scene();scene.background=new THREE.Color(0x091824);scene.fog=new THREE.Fog(0x0b1c2a,9,22);
 scene.add(new THREE.HemisphereLight(0xe9f4ff,0x293f51,1.42));
 const key=new THREE.DirectionalLight(0xfff3df,3.05);key.position.set(-3,5,5);scene.add(key);
 const fill=new THREE.DirectionalLight(0xb7e2fb,1.22);fill.position.set(4,2.8,4);scene.add(fill);
 const rim=new THREE.DirectionalLight(0xffd17a,1.4);rim.position.set(-2,4,-4);scene.add(rim);
 const floor=mat(0x1b3445,.67,.18),wall=mat(0x122b3a,.86),accent=light(0x4aa1b0),gold=light(0xe8b763),dark=mat(0x203a4c);
 box(scene,floor,0,-.045,0,11,.09,10);box(scene,wall,0,2.17,-2.02,10,4.4,.12);
 for(const s of [-1,1]){
  for(let i=0;i<4;i++){const x=s*(2.8+i*.52);box(scene,dark,x,2,-1.92,.25,4,.12);box(scene,i%2?accent:gold,x+s*.16,2,-1.84,.022,2.85,.025);}
 }
 box(scene,accent,0,.14,-1.90,9.5,.028,.04);box(scene,gold,0,3.95,-1.90,9.5,.032,.04);
 textPlane(scene,'ONLYBADMINTON ARENA','MATCH AWARD CEREMONY',4.8,1.2,0,3.26,-1.84,'#eac47d');
 const champion=makePodium(scene,-.75,.42,0xe5b35a,'1'),runner=makePodium(scene,.75,.23,0x8eb3cd,'2');
 const trophy=makeTrophy(scene);
 // Soft contact shadows stay attached to the podium rather than requiring
 // another real shadow-map pass on weak mobile GPUs.
 const c=document.createElement('canvas');c.width=c.height=64;const ctx=c.getContext('2d'),g=ctx.createRadialGradient(32,32,2,32,32,30);g.addColorStop(0,'#07111c99');g.addColorStop(1,'#07111c00');ctx.fillStyle=g;ctx.fillRect(0,0,64,64);
 const shadowTex=new THREE.CanvasTexture(c),shadows=[];for(let i=0;i<4;i++){const o=mesh(scene,new THREE.PlaneGeometry(.65,.42),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false}));o.rotation.x=-Math.PI/2;shadows.push(o);}
 const confetti=new THREE.InstancedMesh(new THREE.PlaneGeometry(.055,.03),new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:true,opacity:.85,depthWrite:false}),42);
 for(let i=0;i<42;i++)confetti.setColorAt(i,new THREE.Color(i%3===0?0xf9d17d:i%3===1?0x8bd9ee:0xeaf4ed));confetti.frustumCulled=false;scene.add(confetti);
 return {scene,champion,runner,trophy,shadows,confetti,camera:new THREE.PerspectiveCamera(43,16/9,.1,40),dummy:new THREE.Object3D()};
}
let stage=null;
export function ceremonyLayout(teamSize){
 const doubles=teamSize===2,center=doubles?1.13:.75;
 return {champion:{x:-center,height:.42,width:doubles?2.10:1.28,slots:doubles?[-1.58,-.68]:[-.75]},runner:{x:center,height:.23,width:doubles?2.10:1.28,slots:doubles?[.68,1.58]:[.75]}};
}
function aim(bone,child,target){
 const from=world(bone),old=world(child).sub(from).normalize(),dir=target.clone().sub(from).normalize();if(old.lengthSq()<.5||dir.lengthSq()<.5)return;
 const rotation=Q().setFromUnitVectors(old,dir).multiply(bone.getWorldQuaternion(Q()));bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(rotation));bone.updateMatrixWorld(true);
}
function reachRight(pro,target,hint){
 const {RightUpperArm:a,RightLowerArm:b,RightHand:c}=pro.bones,from=world(a),axis=target.clone().sub(from),raw=axis.length();
 if(raw<.0001)axis.set(0,1,0);else axis.divideScalar(raw);
 const l1=world(a).distanceTo(world(b)),l2=world(b).distanceTo(world(c)),d=clamp(raw,Math.abs(l1-l2)+.005,l1+l2-.005);
 let normal=hint.clone().addScaledVector(axis,-hint.dot(axis));if(normal.lengthSq()<.0001)normal=V(0,0,1).addScaledVector(axis,-axis.z);normal.normalize();
 const base=(d*d+l1*l1-l2*l2)/(2*d),rise=Math.sqrt(Math.max(0,l1*l1-base*base));
 aim(a,b,from.clone().addScaledVector(axis,base).addScaledVector(normal,rise));aim(b,c,from.clone().addScaledVector(axis,d));
 // Neutral award grip; the rigid cup is positioned from this actual
 // solved hand, never from an invented screen coordinate.
 const palm=Q().setFromEuler(new THREE.Euler(0,0,-.16));c.quaternion.copy(c.parent.getWorldQuaternion(Q()).invert().multiply(palm));c.updateMatrixWorld(true);
 return world(c);
}
function pose(actor,saved,t,x,height,champion,lifter,index){
 const yaw=Math.PI+(x<0?.07:-.08),raise=ramp(t,.7,2.9),wave=champion&&!lifter?ramp(t,1.25,2.65)*(.72+.19*Math.sin(t*4)):champion?0:.28*ramp(t,1.8,2.6)*(1-ramp(t,4.1,5.1));
 const s={...sampleWalkout(5.4,0,{x,z:0,yaw}),t,position:[x,0],yaw,gaitYaw:yaw,gaitDistance:0,walk:0,jog:0,move:0,wave,nod:champion?.04*Math.sin(t*1.5):ramp(t,.65,1.2)*(1-ramp(t,1.4,2.1)),tap:0,fist:0,adjust:0,shirt:0,official:0,warmSwing:0,warmBounce:0,settle:0,shoulderLead:0,headLead:0};
 poseWalkout(actor,s,saved);actor.root.position.y=height+.035;actor.root.updateMatrixWorld(true);
 actor.pro.racket.visible=false;
 const right=V(Math.cos(yaw),0,-Math.sin(yaw)),forward=V(-Math.sin(yaw),0,-Math.cos(yaw)),root=actor.root.position;
 const destination=root.clone().addScaledVector(right,lifter?.29:.23).add(V(0,lifter?lerp(1.06,1.75,raise):.95+.025*Math.sin(t*2+index),0)).addScaledVector(forward,lifter?lerp(.25,.18,raise):.09);
 const hand=lifter?reachRight(actor.pro,destination,right.clone().addScaledVector(forward,-.14)):world(actor.pro.bones.RightHand);
 return {hand,raise};
}
export function renderVictoryFrame(renderer,canvas,target,champions,finalists,seconds,still=false){
 if(!renderer||!target||!champions.length||!finalists.length||champions.some(p=>!p.pro)||finalists.some(p=>!p.pro))return false;
 const ctx=target.getContext('2d');if(!ctx)return false;
 if(!stage)stage=makeStage();
 const actors=[...champions,...finalists],saved=actors.map(actor=>({actor,parent:actor.root.parent,pose:rememberWalkout(actor),racket:actor.pro.racket.visible,tag:actor.nameTag?.visible}));
 const t=still?CEREMONY_SECONDS:clamp(seconds,0,CEREMONY_SECONDS),layout=ceremonyLayout(champions.length),oldViewport=renderer.getViewport(new THREE.Vector4()),oldExposure=renderer.toneMappingExposure;
 const desired=target.width/target.height,sz=renderer.getSize(new THREE.Vector2()),vw=Math.min(sz.x,sz.y*desired),vh=vw/desired,vx=(sz.x-vw)/2,vy=(sz.y-vh)/2,ratio=renderer.getPixelRatio();
 try{
  for(const [key,l] of [['champion',layout.champion],['runner',layout.runner]]){stage[key].position.x=l.x;stage[key].scale.x=l.width/1.28;}
  const states=[];for(let i=0;i<actors.length;i++){
   const p=actors[i],winner=i<champions.length,n=winner?i:i-champions.length,l=winner?layout.champion:layout.runner,x=l.slots[n];
   stage.scene.add(p.root);if(p.nameTag)p.nameTag.visible=false;
   const state=pose(p,saved[i].pose,t,x,l.height,winner,i===0,i);
   const sh=stage.shadows[i];sh.visible=true;sh.position.set(x,l.height+.036,.01);
   states.push({winner,root:p.root.position.toArray(),hand:state.hand.toArray(),feet:['LeftFoot','RightFoot'].map(n=>world(p.pro.bones[n]).toArray())});
   if(i===0)stage.trophy.position.copy(state.hand);
  }
  for(let i=actors.length;i<stage.shadows.length;i++)stage.shadows[i].visible=false;
  // Deterministic lightweight confetti; no per-frame allocations/particles
  // or user-controlled random state. Reduced motion is a still tableau.
  stage.confetti.visible=!still&&t>1.55&&t<CEREMONY_SECONDS-.12;
  if(stage.confetti.visible){for(let i=0;i<42;i++){const u=(i*19%41)/41,v=(i*31%43)/43,f=(t-1.55+i*.043)%3.3;stage.dummy.position.set((u-.5)*5.1+.16*Math.sin(f*2+i),3.5+v*.75-f*.95,-.8+(v-.5)*2.8);stage.dummy.rotation.set(f*2.6+i,f*1.4+i*.2,f*1.9);stage.dummy.updateMatrix();stage.confetti.setMatrixAt(i,stage.dummy.matrix);}stage.confetti.instanceMatrix.needsUpdate=true;}
  const middle=ramp(t,.8,2.8)*(1-ramp(t,4.2,6)),wide=champions.length===2;
  const cam=stage.camera;cam.aspect=desired;cam.fov=wide?44:40;
  cam.position.set(lerp(.55,-.24,middle),lerp(1.95,1.72,middle),lerp(wide?6.8:5.8,wide?6.25:5.35,middle));cam.lookAt(lerp(0,-.12,middle),1.36+.07*middle,0);cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
  // Fit the actual native silhouette and cup on narrow displays.
  let fit=1;
  for(const p of actors){for(const n of ['Head','LeftFoot','RightFoot','RightHand','LeftHand']){const q=world(p.pro.bones[n]).add(V(0,n==='Head'?.17:0,0)).project(cam);fit=Math.max(fit,Math.abs(q.x)/.87,Math.abs(q.y)/.86);}}
  const top=stage.trophy.position.clone().add(V(0,.28,0)).project(cam);fit=Math.max(fit,Math.abs(top.x)/.87,Math.abs(top.y)/.86);
  if(fit>1){cam.fov=Math.min(78,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(cam.fov)/2)*fit)));cam.updateProjectionMatrix();}
  renderer.toneMappingExposure=1.085;renderer.setViewport(vx,vy,vw,vh);renderer.render(stage.scene,cam);
  ctx.fillStyle='#091824';ctx.fillRect(0,0,target.width,target.height);ctx.drawImage(canvas,vx*ratio,(sz.y-vy-vh)*ratio,vw*ratio,vh*ratio,0,0,target.width,target.height);
  return {time:t,actors:states,trophy:stage.trophy.position.toArray(),camera:{position:cam.position.toArray(),fov:cam.fov}};
 }finally{
  renderer.toneMappingExposure=oldExposure;renderer.setViewport(oldViewport);
  for(const s of saved){s.parent?.add(s.actor.root);restoreWalkout(s.actor,s.pose);s.actor.pro.racket.visible=s.racket;if(s.actor.nameTag)s.actor.nameTag.visible=s.tag;}
  if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
 }
}
