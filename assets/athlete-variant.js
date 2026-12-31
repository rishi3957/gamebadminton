/* Female variants share the canonical court skeleton and support a fallback asset. */
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {loadCachedModel} from './model-cache.mjs?v=103';
function validateGrab(template){
 const bones=new Set(),meshes=new Map();
 template.scene.traverse(o=>{if(o.isBone)bones.add(o.name);if(o.isSkinnedMesh)meshes.set(o.material.name,o.geometry.attributes.position.count);});
 if(bones.size!==17||!bones.has('RightHand')||!bones.has('LeftFoot')||template.animations.length!==16||meshes.get('ArenaSkin')!==5190||!(meshes.get('ArenaGrabBody')>1000)||!meshes.has('ArenaSkinPalm')||!meshes.has('ArenaShoes'))throw Error('Grab3D canonical asset contract unavailable');
}
export async function loadFemaleAthlete(sharedMotion,{courtStyle=false}={}){
 const loader=new GLTFLoader();let template;
 const original=()=>loadCachedModel(loader,new URL('./court-athlete-female-original.glb',import.meta.url));
 const alternate=async()=>{
  const model=await loadCachedModel(loader,new URL('./court-athlete-female.glb',import.meta.url));
  validateGrab(model);
  return model;
 };
 try{template=await (courtStyle?original():alternate());}
 catch(error){
  console.warn('Preferred female athlete unavailable; loading the alternate rig.',error);
  template=await (courtStyle?alternate():original());
 }
 template.sportsMotion=sharedMotion;
 return template;
}
