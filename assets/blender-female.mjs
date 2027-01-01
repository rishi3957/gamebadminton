/* Baked 52-bone MPFB/MakeHuman female exported from /Users/rishi/female.blend
 * with Mask modifiers applied (zero ghost/helpers), original smooth suit &
 * ponytail weights (zero crossed legs), and 1024px web-ready PBR maps. */
import * as THREE from '../three.module.min.js';
import {loadRetargetedTemplate,makeRetargetedAthlete,updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA} from './uploaded-female.mjs?v=194';
import {applyAthleteDetail} from './athlete-detail.mjs?v=126';

const asset=new URL('./blender-female.glb?v=1',import.meta.url);
export function loadBlenderFemale(){return loadRetargetedTemplate(asset,52);}
export function makeBlenderFemale(template,actor,driverTemplate,color,scale=.98,number='07'){
 const modelId='blender-female';
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{
  modelId,
  boneScale:1,
  fingerMode:'full',
  sourceYaw:Math.PI
 });
 const body=[],suits=[];
 viz.rig.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const fix=source=>{
   const m=source.clone(),cut=/eyebrow|eyelash|ponytail/i.test(m.name);
   m.transparent=false;m.opacity=1;m.alphaTest=cut?.42:0;m.depthWrite=true;
   m.side=cut?THREE.DoubleSide:THREE.FrontSide;
   if(/Human\.body/i.test(m.name)){m.roughness=.46;body.push(m);applyAthleteDetail(m,{kind:'skin',skinTone:true});}
   if(/ponytail/i.test(m.name)){m.roughness=.38;applyAthleteDetail(m,{kind:'hair'});}
   if(/female_casualsuit/i.test(m.name)){m.roughness=.60;m.metalness=.04;suits.push(m);applyAthleteDetail(m,{kind:'cloth',kit:true});}
   if(/Human\.high-poly/i.test(m.name)){m.roughness=.14;}
   m.needsUpdate=true;
   return m;
  };
  o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);
  o.castShadow=!/eyebrow|eyelash/i.test(o.name);o.receiveShadow=true;
 });
 viz.blenderFemaleAppearance={body,suits};
 return viz;
}
export function applyBlenderFemaleAppearance(viz,choices={}){
 const a=viz?.blenderFemaleAppearance;if(!a)return false;
 if(choices.skin)for(const m of a.body)m.color.set(choices.skin);
 if(choices.shirt)for(const m of a.suits)m.color.set(choices.shirt);
 const frame=viz.racket?.userData?.frameMaterial;if(frame?.color&&choices.racket)frame.color.set(choices.racket);
 return true;
}
export {updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA};
