// Original material treatment for the supplied 1.9 m, UV-less A-pose athlete.
// Coordinates are immutable bind-mesh positions, never animated skeleton transforms.
import * as THREE from '../three.module.min.js';
import {applyAthleteDetail,addAthleteDetailRegions} from './athlete-detail.mjs?v=126';

export const MIXAMO_DEFAULT_COLORS=Object.freeze({
  shirt:0x176ac4, shorts:0x202a3c, skin:0xc58b65, hair:0x352a24,
  shoes:0xdce5ef, socks:0xf2f4f8, trim:0x89daf5, sole:0x253446
});
const smooth=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t);};
const lerp=(a,b,t)=>a+(b-a)*t;
// The front is +Z; actual garment seams curve with depth and width.
export function mixamoRegion(x,y,z,armWeight=0){
 const ax=Math.abs(x), front=smooth(-.082,-.018,z);
 const earRelief=.035*smooth(.065,.086,ax)*smooth(-.060,-.016,z)*(1-smooth(.014,.046,z));
 const hairline=earRelief+lerp(1.663,1.785,smooth(-.08,.07,z))
    - .026*smooth(.025,.088,ax) - .013*(1-smooth(-.055,.025,x))*front;
 const neckEdge=lerp(1.632,1.503+.102*smooth(0,.064,ax),front);
 if(y>1.63 || (y>1.50 && ax<.086 && y>neckEdge)){
   const blend=smooth(hairline-.006,hairline+.006,y);
   return blend>0 ? [2,3,blend] : [2,2,0];
 }
 const armEdge=1.145+.57*ax;
 if(armWeight>.22 && ax>.20 && y<1.45){
   const shirt=smooth(armEdge-.006,armEdge+.006,y);
   return [2,0,shirt];
 }
 // Socks and shoe opening follow the sculpted heel and tongue, including soles.
 if(y<.285){
   const sock=smooth(.267,.250,y); // descending range
   const shoeEdge=lerp(.127,.169,1-smooth(-.123,-.056,z))+
     .031*smooth(-.045,.025,z)*(1-smooth(.025,.095,z));
   if(y<shoeEdge+.008) {
     const sole=1-smooth(.019,.039,y);
     const shoe=smooth(shoeEdge+.006,shoeEdge-.006,y);
     if(sole>0) return [4,7,sole];
     return [5,4,shoe];
   }
   return [2,5,sock];
 }
 const shortsHem=.669+.025*smooth(.10,.236,ax)+.013*(1-front);
 const waist=.944+.020*(1-front);
 if(y<waist+.008) {
   if(y<shortsHem+.006) return [2,1,smooth(shortsHem-.008,shortsHem+.008,y)];
   return [1,0,smooth(waist-.007,waist+.007,y)];
 }
 // Narrow, subtle V-neck binding and sleeve cuffs, not an extra mesh.
 const collarDistance=neckEdge-y;
 if(ax<.079&&collarDistance>=0&&collarDistance<.012&&y>1.49){
   return [0,6,.72*(1-smooth(.006,.012,collarDistance))];
 }
 return [0,0,0];
}
const names=['shirt','shorts','skin','hair','shoes','socks','trim','sole'];
const masks=new WeakMap();
function maskFor(mesh) {
 const geo=mesh.geometry;
 if(masks.has(geo)) return masks.get(geo);
 const p=geo.getAttribute('position'),j=geo.getAttribute('skinIndex'),w=geo.getAttribute('skinWeight');
 const boneArm=mesh.skeleton.bones.map(b=>/Arm|Hand|Finger|Thumb/i.test(b.name));
 const region=new Uint8Array(p.count*2), mix=new Uint8Array(p.count);
 for(let i=0;i<p.count;i++){
   let arm=0;
   for(let k=0;k<4;k++) if(boneArm[j.array[i*4+k]]) arm+=w.array[i*4+k];
   const [a,b,t]=mixamoRegion(p.getX(i),p.getY(i),p.getZ(i),arm);
   region[i*2]=a;region[i*2+1]=b;mix[i]=Math.round(255*t);
 }
 const result={region,mix,count:p.count};masks.set(geo,result);return result;
}
export function setMixamoAppearance(viz,colors={}){
 if(!viz?.mixamoAppearance) return false;
 const state=viz.mixamoAppearance;
 const palette={...state.colors,...colors};
 if(state.initialized && names.every(name=>palette[name]===state.colors[name])) return true;
 state.colors=palette;state.initialized=true;
 const rgb=names.map(name=>new THREE.Color(palette[name]));
 for(const {mesh,mask} of state.parts){
   const attr=mesh.geometry.getAttribute('color'),a=attr.array;
   for(let i=0;i<mask.count;i++){
     const c=rgb[mask.region[i*2]], d=rgb[mask.region[i*2+1]],t=mask.mix[i]/255;
     a[i*3]=lerp(c.r,d.r,t);a[i*3+1]=lerp(c.g,d.g,t);a[i*3+2]=lerp(c.b,d.b,t);
   }
   attr.needsUpdate=true;
 }
 return true;
}
// Accept either a root Object3D or a visualization object containing model/rig/group.
export function applyMixamoAppearance(rig,colors={}){
 const root=rig?.isObject3D?rig:(rig?.model||rig?.rig||rig?.group||rig?.root);
 if(!root?.traverse) return null;
 if(rig.mixamoAppearance){setMixamoAppearance(rig,colors);return rig.mixamoAppearance;}
 const parts=[];
 root.traverse(mesh=>{
   if(!mesh.isSkinnedMesh || !mesh.geometry?.getAttribute('skinWeight'))return;
   const mask=maskFor(mesh);
   // Clone geometry to ensure per-athlete cosmetics never affect other instances.
   // All original positions, indices, normals, skin and weights stay untouched.
   const geo=mesh.geometry.clone();
   geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(mask.count*3),3));
   addAthleteDetailRegions(geo,mask.count,i=>[names[mask.region[i*2]],names[mask.region[i*2+1]],mask.mix[i]/255]);
   mesh.geometry=geo;
   mesh.material=new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.62,metalness:.04});
   applyAthleteDetail(mesh.material,{attribute:true,kit:true,skinTone:true,shoeDesign:true});
   parts.push({mesh,mask});
 });
 if(!parts.length)return null;
 rig.mixamoAppearance={parts,colors:{...MIXAMO_DEFAULT_COLORS}};
 setMixamoAppearance(rig,colors);
 return rig.mixamoAppearance;
}
