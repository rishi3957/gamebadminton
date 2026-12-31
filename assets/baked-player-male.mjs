/* Distinct owner-supplied Baked Player Male FBX. Preserve its native bind
 * geometry, 52 joints and all nine original embedded textures. Animation
 * is supplied by the shared current Arena retarget driver, not FBX poses. */
import {loadRetargetedTemplate,makeRetargetedAthlete} from './uploaded-female.mjs?v=116';
import {applyUploadedMaleAppearance} from './uploaded-male.mjs?v=116';
const asset=new URL('./baked-player-male.glb',import.meta.url);
export function loadBakedPlayerMale(){return loadRetargetedTemplate(asset,52);}
export function makeBakedPlayerMale(template,actor,driverTemplate,color,scale=.98,number='07'){
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{modelId:'baked-player-male',boneScale:1,fingerMode:'full',sourceYaw:Math.PI});
 // The uploaded FBX marks all diffuse materials alpha blended. Preserve
 // texture pixels while giving opaque cloth/body proper depth and shadows.
 viz.rig.traverse(o=>{if(!o.isSkinnedMesh)return;const fix=source=>{const m=source.clone(),cut=/eyebrow|eyelash|short02/i.test(m.name);m.transparent=false;m.alphaTest=cut?.28:0;m.depthWrite=true;m.needsUpdate=true;return m;};o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);o.castShadow=!/eyebrow|eyelash/i.test(o.name);o.receiveShadow=true;});
 return viz;
}
export const applyBakedPlayerMaleAppearance=applyUploadedMaleAppearance;
