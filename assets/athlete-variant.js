/* Female variants share the canonical court skeleton and support a fallback asset. */
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {loadCachedModel} from './model-cache.mjs';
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

/** User-supplied PlayerNew visual reposed to the existing complete court rig. */
export async function loadPlayerNew(sharedMotion,racketAsset){
 const template=await loadCachedModel(new GLTFLoader(),new URL('./playernew.glb',import.meta.url));
 const bones=new Set();let mesh=null;
 template.scene.traverse(o=>{if(o.isBone)bones.add(o.name);if(o.isSkinnedMesh&&o.material?.name==='PlayerNewOriginal')mesh=o;});
 if(bones.size!==17||!bones.has('RightHand')||!bones.has('LeftFoot')||template.animations.length!==16||mesh?.geometry.attributes.position.count!==47310)throw Error('PlayerNew canonical rig unavailable');
 template.sportsMotion=sharedMotion;template.racketAsset=racketAsset??null;return template;
}

// Original static scan, fitted and skinned locally at load; no animation
// clips are imported for this independent Locker variant.
let proTemplate;
export async function loadPlayerNewPro(racketAsset){
 if(!proTemplate)proTemplate=(async()=>{
  const source=await loadCachedModel(new GLTFLoader(),new URL('./playernew-source.glb',import.meta.url));
  const {buildPlayerNewPro}=await import('./playernew-pro-rig.js?v=100');
  const template=buildPlayerNewPro(source.scene);template.racketAsset=racketAsset??null;return template;
 })().catch(e=>{proTemplate=null;throw e;});
 return proTemplate;
}

// Optional original motion variant: load the exact vendor controller only
// when this Locker model is selected. Reuse the local static source scan.
let exactTemplate;
export async function loadPlayerNewExact(racketAsset){
 if(!exactTemplate)exactTemplate=(async()=>{
  const source=await loadCachedModel(new GLTFLoader(),new URL('./playernew-source.glb',import.meta.url));
  const {buildPlayerNewExact}=await import('./playernew-exact-rig.js?v=102');
  const template=buildPlayerNewExact(source.scene);template.racketAsset=racketAsset??null;return template;
 })().catch(e=>{exactTemplate=null;throw e;});
 return exactTemplate;
}
