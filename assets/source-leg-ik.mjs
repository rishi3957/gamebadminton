/* Rotation-only source rig leg alignment. The shared pose driver supplies
 * desired ankle paths, but source bone axes and sole geometry determine the
 * actual hinged anatomical fit. No actor root/physics state is modified. */
import * as THREE from '../three.module.min.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),W=o=>o.getWorldPosition(V()),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
// Zero-GC scratch math objects reused across every per-frame IK solve.
const _qParent=new THREE.Quaternion(),_qOut=new THREE.Quaternion(),_mBasis=new THREE.Matrix4();
const _vHip=new THREE.Vector3(),_vDir=new THREE.Vector3(),_vPole=new THREE.Vector3(),_vKnee=new THREE.Vector3(),_vAnkle=new THREE.Vector3();
const _vLat=new THREE.Vector3(),_vSeg=new THREE.Vector3(),_vY=new THREE.Vector3(),_vX=new THREE.Vector3(),_vZ=new THREE.Vector3(),_vProbe=new THREE.Vector3(),_vRetAnkle=new THREE.Vector3();
const frames=new WeakMap(),probes=new WeakMap();
function worldQ(o,q){o.parent.getWorldQuaternion(_qParent);o.quaternion.copy(_qParent.invert().multiply(q));}
function bindFrame(pro,side){
 let cache=frames.get(pro);if(!cache)frames.set(pro,cache={});if(cache[side])return cache[side];
 const names=new Map(Object.entries(pro.bones).map(([k,b])=>[b,k])),rel=o=>{
  const path=[];for(let p=o;p&&p!==pro.group;p=p.parent)path.push(pro.rest[names.get(p)]?.rotation??p.quaternion);
  const q=Q();for(let j=path.length-1;j>=0;j--)q.multiply(path[j]);return q;
 };
 const data={};for(const [part,child] of [['UpperLeg','LowerLeg'],['LowerLeg','Foot']]){
  const b=pro.bones[side+part],y=pro.bones[side+child].position.clone().normalize(),x=V(-1,0,0).applyQuaternion(rel(b).invert());
  x.addScaledVector(y,-x.dot(y)).normalize();const z=x.clone().cross(y).normalize();data[part]=Q().setFromRotationMatrix(_mBasis.makeBasis(x,y,z)).invert();
 }
 return cache[side]=data;
}
function hinge(inv,segment,lateral,out=_qOut){
 _vY.copy(segment).normalize();
 _vX.copy(lateral).addScaledVector(_vY,-lateral.dot(_vY)).normalize();
 _vZ.crossVectors(_vX,_vY).normalize();
 return out.setFromRotationMatrix(_mBasis.makeBasis(_vX,_vY,_vZ)).multiply(inv);
}
export function fitSourceLeg(pro,side,target,pole,right,shoeQ){
 const b=pro.bones,h=b[side+'UpperLeg'],k=b[side+'LowerLeg'],f=b[side+'Foot'];
 h.getWorldPosition(_vHip);
 const a=pro.lengths[side+'LowerLeg'],c=pro.lengths[side+'Foot'];
 _vDir.subVectors(target,_vHip);
 const raw=_vDir.length();
 if(raw<1e-7)_vDir.set(0,-1,0);else _vDir.multiplyScalar(1/raw);
 const d=clamp(raw,Math.abs(a-c)+.002,a+c-.002);
 _vPole.copy(pole).addScaledVector(_vDir,-pole.dot(_vDir));
 if(_vPole.lengthSq()<1e-9)_vPole.crossVectors(right,_vDir);
 if(_vPole.lengthSq()<1e-9)_vPole.set(0,0,1).addScaledVector(_vDir,-_vDir.z);
 if(_vPole.lengthSq()<1e-9)_vPole.set(1,0,0).addScaledVector(_vDir,-_vDir.x);
 _vPole.normalize();
 const along=(a*a-c*c+d*d)/(2*d);
 _vKnee.copy(_vHip).addScaledVector(_vDir,along).addScaledVector(_vPole,Math.sqrt(Math.max(0,a*a-along*along)));
 _vAnkle.copy(_vHip).addScaledVector(_vDir,d);
 _vLat.crossVectors(_vDir,_vPole).normalize();
 if(_vLat.dot(right)<0)_vLat.negate();
 const bind=bindFrame(pro,side);
 _vSeg.subVectors(_vKnee,_vHip);worldQ(h,hinge(bind.UpperLeg,_vSeg,_vLat,_qOut));
 _vSeg.subVectors(_vAnkle,_vKnee);worldQ(k,hinge(bind.LowerLeg,_vSeg,_vLat,_qOut));
 worldQ(f,shoeQ);
 // Parent getters refreshed the hip and knee during the chain solve.
 // Publish the whole leg once, including toes/outsole weights, after all rotations.
 h.updateMatrixWorld(true);
 return f.getWorldPosition(_vRetAnkle);
}
// Cache finite samples around the actual source outsole, including extrema
// in each heel/toe grid cell. Broad body/kit vertices cannot contaminate it.
// Full mesh tests remain QA-only; runtime samples a small bounded set.
function soleSamples(pro){
 if(probes.has(pro))return probes.get(pro);
 const meshes=[];let floor=Infinity;
 pro.rig?.traverse(o=>{if(!o.isSkinnedMesh)return;const g=o.geometry;g.computeBoundingBox();if(g.boundingBox){floor=Math.min(floor,g.boundingBox.min.y);meshes.push(o);}});
 const sides={Left:[],Right:[]};
 for(const mesh of meshes){const g=mesh.geometry,pos=g.attributes.position;if(g.boundingBox.min.y>floor+.055)continue;
  for(const side of ['Left','Right']){const list=[];let lx=Infinity,hx=-Infinity,lz=Infinity,hz=-Infinity;for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);if(y>floor+.045||(x>0)!==(side==='Left'))continue;list.push(i);lx=Math.min(lx,x);hx=Math.max(hx,x);lz=Math.min(lz,z);hz=Math.max(hz,z);}
   if(!list.length)continue;const cells=new Map(),pick=(a,b)=>pos.getY(a)<pos.getY(b)?a:b;
   for(const i of list){const x=clamp(Math.floor((pos.getX(i)-lx)/Math.max(.0001,hx-lx)*3),0,2),z=clamp(Math.floor((pos.getZ(i)-lz)/Math.max(.0001,hz-lz)*4),0,3),key=x+3*z;cells.set(key,cells.has(key)?pick(cells.get(key),i):i);}
   const indices=[...cells.values()];for(const compare of [(a,b)=>pos.getY(a)-pos.getY(b),(a,b)=>pos.getX(a)-pos.getX(b),(a,b)=>pos.getX(b)-pos.getX(a),(a,b)=>pos.getZ(a)-pos.getZ(b),(a,b)=>pos.getZ(b)-pos.getZ(a)])indices.push(list.reduce((a,b)=>compare(a,b)<0?a:b));
   sides[side].push({mesh,indices:[...new Set(indices)]});
  }
 }
 probes.set(pro,sides);return sides;
}
export function sourceSoleHeight(pro,side){let y=Infinity;
 if(pro.soleProbe?.rigid){for(const o of pro.soleProbe.rigid[side]){o.updateWorldMatrix(true,false);const a=o.geometry.attributes.position,e=o.matrixWorld.elements;for(let i=0;i<a.count;i++)y=Math.min(y,e[1]*a.getX(i)+e[5]*a.getY(i)+e[9]*a.getZ(i)+e[13]);}return y;}
 const samples=soleSamples(pro)[side];
 let lastSkel=null;
 for(const {mesh,indices} of samples){
  mesh.updateWorldMatrix(true,false);
  if(mesh.skeleton!==lastSkel){mesh.skeleton.update();lastSkel=mesh.skeleton;}
  for(const i of indices){mesh.getVertexPosition(i,_vProbe);_vProbe.applyMatrix4(mesh.matrixWorld);if(_vProbe.y<y)y=_vProbe.y;}
 }
 return y;
}
export function alignSourceSole(pro,side,target,pole,right,shoeQ,floor,fastDatum=null){
 const ankle=fitSourceLeg(pro,side,target,pole,right,shoeQ);
 if(!Number.isFinite(floor))return;
 // Fast damped O(1) bone-datum path — prevents per-frame ankle pops & vibration.
 if(Number.isFinite(fastDatum)){
  const rawDy=clamp(floor-(ankle.y-fastDatum),-.022,.022);
  if(!pro._soleCorr)pro._soleCorr={Left:0,Right:0};
  const smoothDy=pro._soleCorr[side]+(rawDy-pro._soleCorr[side])*.22;
  pro._soleCorr[side]=smoothDy;
  if(Math.abs(smoothDy)>=.0015){target.y+=smoothDy;fitSourceLeg(pro,side,target,pole,right,shoeQ);}
  return;
 }
 // Correct shoe height, not actor root or foot X/Z. With actual pitched
 // shoe assets the ankle datum alone can float or clip through the court.
 // Single linear vertical correction pass aligns the sole within ~1mm
 // while cutting per-frame CPU vertex skinning passes in half.
 const actual=sourceSoleHeight(pro,side),dy=floor-actual;if(Number.isFinite(dy)&&Math.abs(dy)>=.0015){target.y+=clamp(dy,-.045,.045);fitSourceLeg(pro,side,target,pole,right,shoeQ);}
}
// QA only: compare the same source outsole vertex across consecutive poses.
export function sourceSoleTrack(pro,side,previous){
 let y=Infinity,lowest=null,prior=null;const p=V();for(const {mesh,indices} of soleSamples(pro)[side]){mesh.updateWorldMatrix(true,false);mesh.skeleton.update();for(const i of indices){mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);if(p.y<y){y=p.y;lowest={mesh,i,point:p.clone()};}}}
 if(previous){previous.mesh.getVertexPosition(previous.i,p).applyMatrix4(previous.mesh.matrixWorld);prior=p.clone();}return {lowest,prior};
}
