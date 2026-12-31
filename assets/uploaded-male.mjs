/* Both owner-supplied male names are byte-identical FBX assets. Share one
 * immutable cached GLB template, but clone each visible rig and material
 * instance separately. Keep their supplied diffuse artwork unchanged. */
import {loadRetargetedTemplate,makeRetargetedAthlete,updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA} from './uploaded-female.mjs?v=116';
const asset=new URL('./uploaded-male.glb',import.meta.url);
export function loadUploadedMale(){return loadRetargetedTemplate(asset,52);}
export function makeUploadedMale(template,actor,driverTemplate,color,scale=.98,number='07',modelId='uploaded-male'){
 if(!['uploaded-male','unbaked'].includes(modelId))throw Error('Unknown male source option');
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{modelId,boneScale:1,fingerMode:'full',sourceYaw:Math.PI});
 // FBX imports mark every embedded diffuse image as BLEND, including solid
 // shoes and suit. This causes internal faces to show through other meshes.
 // Keep original pixels/materials but correct render alpha modes per part.
 viz.rig.traverse(o=>{if(!o.isSkinnedMesh)return;const fix=source=>{const m=source.clone(),cut=/eyebrow|eyelash|short02/i.test(m.name);m.transparent=false;m.alphaTest=cut?.28:0;m.depthWrite=true;m.needsUpdate=true;return m;};o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);o.castShadow=!/eyebrow|eyelash/i.test(o.name);o.receiveShadow=true;});
 return viz;
}
export function applyUploadedMaleAppearance(viz,palette={}){const frame=viz?.racket?.userData?.frameMaterial;if(palette.racket!=null&&frame?.color)frame.color.set(palette.racket);return !!viz?.retargetedModel;}
export {updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA};
