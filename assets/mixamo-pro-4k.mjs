/* Official Mixamo 52-bone rigged 4K athlete converted from /Users/rishi/Downloads/asdfasdf.fbx
 * (4.08 MB, 29,317 verts, 47,944 untouched faces, 100% original Mixamo weights, 4096x4096 PBR). */
import {loadRetargetedTemplate,makeRetargetedAthlete,updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA} from './uploaded-female.mjs?v=261';

const asset=new URL('./mixamo-pro-4k.glb?v=2',import.meta.url);
export function loadMixamoPro4K(){return loadRetargetedTemplate(asset,52);}
export function makeMixamoPro4K(template,actor,driverTemplate,color,scale=.98,number='07'){
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{
  modelId:'mixamo-pro-4k',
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
export function applyMixamoPro4KAppearance(viz,choices={}){
 const frame=viz?.racket?.userData?.frameMaterial;
 if(frame?.color&&choices?.racket)frame.color.set(choices.racket);
 return true;
}
export {updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA};
