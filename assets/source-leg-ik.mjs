/* Rotation-only source rig leg alignment. The shared pose driver supplies
 * desired ankle paths, but source bone axes and sole geometry determine the
 * actual hinged anatomical fit. No actor root/physics state is modified. */
import * as THREE from '../three.module.min.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),W=o=>o.getWorldPosition(V()),clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const frames=new WeakMap(),probes=new WeakMap();
function worldQ(o,q){o.quaternion.copy(o.parent.getWorldQuaternion(Q()).invert().multiply(q));}
function bindFrame(pro,side){
 let cache=frames.get(pro);if(!cache)frames.set(pro,cache={});if(cache[side])return cache[side];
 const names=new Map(Object.entries(pro.bones).map(([k,b])=>[b,k])),rel=o=>{
  const path=[];for(let p=o;p&&p!==pro.group;p=p.parent)path.push(pro.rest[names.get(p)]?.rotation??p.quaternion);
  const q=Q();for(let j=path.length-1;j>=0;j--)q.multiply(path[j]);return q;
 };
 const data={};for(const [part,child] of [['UpperLeg','LowerLeg'],['LowerLeg','Foot']]){
  const b=pro.bones[side+part],y=pro.bones[side+child].position.clone().normalize(),x=V(-1,0,0).applyQuaternion(rel(b).invert());
  x.addScaledVector(y,-x.dot(y)).normalize();const z=x.clone().cross(y).normalize();data[part]=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)).invert();
 }
 return cache[side]=data;
}
function hinge(inv,segment,lateral){const y=segment.clone().normalize(),x=lateral.clone().addScaledVector(y,-lateral.dot(y)).normalize(),z=x.clone().cross(y).normalize();return Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,z)).multiply(inv);}
export function fitSourceLeg(pro,side,target,pole,right,shoeQ){
 const b=pro.bones,h=b[side+'UpperLeg'],k=b[side+'LowerLeg'],f=b[side+'Foot'],hip=W(h),a=pro.lengths[side+'LowerLeg'],c=pro.lengths[side+'Foot'],dir=target.clone().sub(hip),raw=dir.length();
 if(raw<1e-7)dir.set(0,-1,0);else dir.multiplyScalar(1/raw);
 const d=clamp(raw,Math.abs(a-c)+.002,a+c-.002),p=pole.clone().addScaledVector(dir,-pole.dot(dir));
 if(p.lengthSq()<1e-9)p.copy(right).cross(dir);if(p.lengthSq()<1e-9)p.set(0,0,1).addScaledVector(dir,-dir.z);if(p.lengthSq()<1e-9)p.set(1,0,0).addScaledVector(dir,-dir.x);p.normalize();
 const along=(a*a-c*c+d*d)/(2*d),knee=hip.clone().addScaledVector(dir,along).addScaledVector(p,Math.sqrt(Math.max(0,a*a-along*along))),ankle=hip.clone().addScaledVector(dir,d);
 const lateral=dir.clone().cross(p).normalize();if(lateral.dot(right)<0)lateral.negate();
 const bind=bindFrame(pro,side);worldQ(h,hinge(bind.UpperLeg,knee.clone().sub(hip),lateral));worldQ(k,hinge(bind.LowerLeg,ankle.clone().sub(knee),lateral));worldQ(f,shoeQ);
 // Parent getters refreshed the hip and knee during the chain solve.
 // Publish the whole leg once, including toes/outsole weights, after all rotations.
 h.updateMatrixWorld(true);
 return W(f);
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
   for(const i of list){const x=clamp(Math.floor((pos.getX(i)-lx)/Math.max(.0001,hx-lx)*5),0,4),z=clamp(Math.floor((pos.getZ(i)-lz)/Math.max(.0001,hz-lz)*9),0,8),key=x+5*z;cells.set(key,cells.has(key)?pick(cells.get(key),i):i);}
   const indices=[...cells.values()];for(const compare of [(a,b)=>pos.getY(a)-pos.getY(b),(a,b)=>pos.getX(a)-pos.getX(b),(a,b)=>pos.getX(b)-pos.getX(a),(a,b)=>pos.getZ(a)-pos.getZ(b),(a,b)=>pos.getZ(b)-pos.getZ(a)])indices.push(list.reduce((a,b)=>compare(a,b)<0?a:b));
   sides[side].push({mesh,indices:[...new Set(indices)]});
  }
 }
 probes.set(pro,sides);return sides;
}
export function sourceSoleHeight(pro,side){let y=Infinity;const p=V();
 if(pro.soleProbe?.rigid){for(const o of pro.soleProbe.rigid[side]){o.updateWorldMatrix(true,false);const a=o.geometry.attributes.position,e=o.matrixWorld.elements;for(let i=0;i<a.count;i++)y=Math.min(y,e[1]*a.getX(i)+e[5]*a.getY(i)+e[9]*a.getZ(i)+e[13]);}return y;}
 for(const {mesh,indices} of soleSamples(pro)[side]){mesh.updateWorldMatrix(true,false);mesh.skeleton.update();for(const i of indices){mesh.getVertexPosition(i,p);p.applyMatrix4(mesh.matrixWorld);y=Math.min(y,p.y);}}
 return y;
}
export function alignSourceSole(pro,side,target,pole,right,shoeQ,floor){
 fitSourceLeg(pro,side,target,pole,right,shoeQ);
 if(!Number.isFinite(floor))return;
 // Correct shoe height, not actor root or foot X/Z. With actual pitched
 // shoe assets the ankle datum alone can float or clip through the court.
 for(let i=0;i<2;i++){const actual=sourceSoleHeight(pro,side),dy=floor-actual;if(!Number.isFinite(dy)||Math.abs(dy)<.0015)break;target.y+=clamp(dy,-.045,.045);fitSourceLeg(pro,side,target,pole,right,shoeQ);}
}
// QA only: compare the same source outsole vertex across consecutive poses.
export function sourceSoleTrack(pro,side,previous){
 let y=Infinity,lowest=null,prior=null;const p=V();for(const {mesh,indices} of soleSamples(pro)[side]){mesh.updateWorldMatrix(true,false);mesh.skeleton.update();for(const i of indices){mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld);if(p.y<y){y=p.y;lowest={mesh,i,point:p.clone()};}}}
 if(previous){previous.mesh.getVertexPosition(previous.i,p).applyMatrix4(previous.mesh.matrixWorld);prior=p.clone();}return {lowest,prior};
}
