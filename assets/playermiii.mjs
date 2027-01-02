/* User Miora 3D athlete (playermiii.glb: 1 mesh, 1 material, ~95 KB WebP PBR, 54,684 tris)
 * auto-rigged in Blender to the T-pose-aligned 52-bone Mixamo skeleton. */
import {loadRetargetedTemplate,makeRetargetedAthlete,updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA} from './uploaded-female.mjs?v=272';

const asset=new URL('./playermiii.glb?v=3',import.meta.url);
export function loadPlayerMiii(){return loadRetargetedTemplate(asset,52);}
export function makePlayerMiii(template,actor,driverTemplate,color,scale=.98,number='07'){
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{
  modelId:'playermiii',
  boneScale:1,
  fingerMode:'full',
  sourceYaw:Math.PI
 });
 viz.rig.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const fix=source=>{
   const m=source.clone();
   m.transparent=false;m.opacity=1;m.depthWrite=true;
   if(m.isMeshStandardMaterial){m.metalness=0;m.roughness=Math.min(.78,Math.max(.46,m.roughness||.62));m.needsUpdate=true;}
   return m;
  };
  o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);
  o.castShadow=true;o.receiveShadow=true;
 });
 return viz;
}
export function applyPlayerMiiiAppearance(viz,choices={}){
 const frame=viz?.racket?.userData?.frameMaterial;
 if(frame?.color&&choices?.racket)frame.color.set(choices.racket);
 return true;
}
export {updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA};
