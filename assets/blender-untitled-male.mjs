/* Baked 52-bone MPFB/MakeHuman male exported from /Users/rishi/Untitled.blend
 * with 1024px web-optimized PBR maps + full Locker color customization. */
import * as THREE from '../three.module.min.js';
import {loadRetargetedTemplate,makeRetargetedAthlete,updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA} from './uploaded-female.mjs?v=261';
import {applyMaleAppearance} from './uploaded-male-appearance.mjs?v=152';

const asset=new URL('./blender-untitled-male.glb?v=5',import.meta.url);
export function loadBlenderMale(){return loadRetargetedTemplate(asset,52);}
export function makeBlenderMale(template,actor,driverTemplate,color,scale=.98,number='07'){
 const modelId='blender-male';
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{
  modelId,
  boneScale:1,
  fingerMode:'full',
  sourceYaw:Math.PI
 });
 viz.rig.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const fix=source=>{
   const m=source.clone(),cut=/eyebrow|eyelash|short02/i.test(m.name),lash=/eyebrow|eyelash/i.test(m.name);
   m.transparent=false;m.opacity=1;m.alphaTest=lash?.22:cut?.45:0;m.depthWrite=true;
   m.side=cut?THREE.DoubleSide:THREE.FrontSide;
   if(/Human\.high-poly/i.test(m.name)){m.transparent=false;m.alphaTest=.5;m.opacity=1;m.depthWrite=true;m.roughness=.18;m.metalness=0;m.envMapIntensity=.40;m.color.set('#ebe5df');}
   m.needsUpdate=true;
   return m;
  };
  o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);
  o.castShadow=!/eyebrow|eyelash|high-poly/i.test(o.name);o.receiveShadow=true;
 });
 return viz;
}
export function applyBlenderMaleAppearance(viz,choices={}){
 // Temporarily satisfy applyMaleAppearance model guard cleanly
 const prev=viz.retargetedModel;viz.retargetedModel='uploaded-male';
 try{return applyMaleAppearance(viz,choices);}finally{viz.retargetedModel=prev;}
}
export {updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA};
