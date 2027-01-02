/* Official Mixamo 52-bone segmented 4K female (/Users/rishi/Downloads/segmentfemlaeriggedmixamo.fbx)
 * 12 customizable parts + shared 3x 4096x4096 PBR maps from whitefemale32kfacepbron4k.glb. */
import {loadRetargetedTemplate,makeRetargetedAthlete,updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA} from './uploaded-female.mjs?v=261';

const asset=new URL('./female-seg-mixamo-4k.glb?v=1',import.meta.url);
export function loadFemaleSegMixamo4K(){return loadRetargetedTemplate(asset,52);}
export function makeFemaleSegMixamo4K(template,actor,driverTemplate,color,scale=.98,number='07'){
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{
  modelId:'female-seg-mixamo-4k',
  boneScale:1,
  fingerMode:'full',
  sourceYaw:Math.PI
 });
 const parts={jersey:[],skirt:[],shoes:[],socks:[],hair:[],skin:[]};
 viz.rig.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const fix=source=>{
   const m=source.clone();
   m.transparent=false;m.opacity=1;m.depthWrite=true;
   if(m.isMeshStandardMaterial){m.metalness=0;m.roughness=Math.min(.78,Math.max(.46,m.roughness||.62));m.needsUpdate=true;}
   const n=(m.name||'').toLowerCase();
   if(n.includes('jersey'))parts.jersey.push(m);
   else if(n.includes('skirt'))parts.skirt.push(m);
   else if(n.includes('shoe'))parts.shoes.push(m);
   else if(n.includes('sock'))parts.socks.push(m);
   else if(n.includes('hair'))parts.hair.push(m);
   else parts.skin.push(m);
   return m;
  };
  o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);
  o.castShadow=true;o.receiveShadow=true;
 });
 viz.segParts=parts;
 return viz;
}
export function applyFemaleSegMixamo4KAppearance(viz,choices={}){
 const p=viz?.segParts;
 if(p){
  const tint=(mats,hex)=>{const col=hex||'#ffffff';for(const m of mats)if(m?.color){m.color.set(col);m.needsUpdate=true;}};
  tint(p.jersey,choices.jersey||choices.shirt);
  tint(p.skirt,choices.skirt||choices.shorts);
  tint(p.shoes,choices.shoes);
  tint(p.socks,choices.socks);
  tint(p.hair,choices.hair);
 }
 const frame=viz?.racket?.userData?.frameMaterial;
 if(frame?.color&&choices?.racket)frame.color.set(choices.racket);
 return true;
}
export {updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA};
