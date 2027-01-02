/* Baked 52-bone MPFB/MakeHuman female exported from /Users/rishi/female.blend
 * with Mask modifiers applied (zero ghost/helpers), original smooth suit &
 * ponytail weights (zero crossed legs), real sculpted shoes06 sneakers fitted
 * from PlayerMale in Blender 5.3.1, and 1024px web-ready PBR maps. */
import * as THREE from '../three.module.min.js';
import {loadRetargetedTemplate,makeRetargetedAthlete,updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA} from './uploaded-female.mjs?v=260';
import {classifyMaleGarments} from './uploaded-male-appearance.mjs?v=152';
import {applyAthleteDetail} from './athlete-detail.mjs?v=126';

const asset=new URL('./blender-female.glb?v=4',import.meta.url);
export function loadBlenderFemale(){return loadRetargetedTemplate(asset,52);}
export function makeBlenderFemale(template,actor,driverTemplate,color,scale=.98,number='07'){
 const modelId='blender-female';
 const viz=makeRetargetedAthlete(template,actor,driverTemplate,color,scale,number,{
  modelId,
  boneScale:1,
  fingerMode:'full',
  sourceYaw:Math.PI
 });
 const body=[],suits=[],shoes=[],hair=[];
 viz.rig.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  const fix=source=>{
   const m=source.clone(),cut=/eyebrow|eyelash|ponytail/i.test(m.name),lash=/eyebrow|eyelash/i.test(m.name);
   m.transparent=false;m.opacity=1;m.alphaTest=lash?.22:cut?.40:0;m.depthWrite=true;
   m.side=cut?THREE.DoubleSide:THREE.FrontSide;
   if(/Human\.body/i.test(m.name)){m.roughness=.46;if(!m.map)m.color.set('#dfad8b');body.push({m,original:m.color.clone()});applyAthleteDetail(m,{kind:'skin',skinTone:true});}
   if(/ponytail/i.test(m.name)){hair.push({m,original:m.color.clone()});m.roughness=.38;applyAthleteDetail(m,{kind:'hair'});}
   if(/female_casualsuit/i.test(m.name)){m.roughness=.60;m.metalness=.04;
    const g=o.geometry.clone(),mask=classifyMaleGarments(g);
    const original=m.color.clone();g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(mask.length*3),3));
    o.geometry=g;m.vertexColors=true;m.color.set(0xffffff);suits.push({g,mask,original});
    applyAthleteDetail(m,{kind:'cloth',kit:true});}
   if(/shoes06/i.test(m.name)){m.roughness=.48;m.metalness=.08;shoes.push({m,original:m.color.clone()});}
   if(/Human\.high-poly/i.test(m.name)){m.transparent=false;m.alphaTest=.5;m.opacity=1;m.depthWrite=true;m.roughness=.18;m.metalness=0;m.envMapIntensity=.40;m.color.set('#ebe5df');}
   m.needsUpdate=true;
   return m;
  };
  o.material=Array.isArray(o.material)?o.material.map(fix):fix(o.material);
  o.castShadow=!/eyebrow|eyelash|high-poly/i.test(o.name);o.receiveShadow=true;
 });
 viz.blenderFemaleAppearance={body,suits,shoes,hair,frameDefault:viz.racket?.userData?.frameMaterial?.color?.clone()};
 applyBlenderFemaleAppearance(viz);
 return viz;
}
export function applyBlenderFemaleAppearance(viz,choices={}){
 const a=viz?.blenderFemaleAppearance;if(!a)return false;
 for(const [part,key] of [['body','skin'],['hair','hair'],['shoes','shoes']])for(const {m,original} of a[part]){if(choices[key])m.color.set(choices[key]);else m.color.copy(original);}
 for(const {g,mask,original} of a.suits){const colors=g.getAttribute('color'),shirt=choices.shirt?new THREE.Color(choices.shirt):original,pants=choices.shorts?new THREE.Color(choices.shorts):original;for(let i=0;i<mask.length;i++){const c=mask[i]?shirt:pants;colors.setXYZ(i,c.r,c.g,c.b);}colors.needsUpdate=true;}
 const frame=viz.racket?.userData?.frameMaterial;if(frame?.color){if(choices.racket)frame.color.set(choices.racket);else if(a.frameDefault)frame.color.copy(a.frameDefault);}
 return true;
}
export {updateRetargetedAthlete,poseRetargetedWalkout,canAnimateRetargetedTrick,getRetargetedQA};
