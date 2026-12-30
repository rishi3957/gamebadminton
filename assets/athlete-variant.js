/* Female variants share the canonical court skeleton and support a fallback asset. */
import {GLTFLoader} from './vendor/GLTFLoader.js';
function validateGrab(template){
 const bones=new Set(),meshes=new Map();
 template.scene.traverse(o=>{if(o.isBone)bones.add(o.name);if(o.isSkinnedMesh)meshes.set(o.material.name,o.geometry.attributes.position.count);});
 if(bones.size!==17||!bones.has('RightHand')||!bones.has('LeftFoot')||template.animations.length!==16||meshes.get('ArenaSkin')!==5190||!(meshes.get('ArenaGrabBody')>1000)||!meshes.has('ArenaSkinPalm')||!meshes.has('ArenaShoes'))throw Error('Grab3D canonical asset contract unavailable');
}
export async function loadFemaleAthlete(sharedMotion,{courtStyle=false}={}){
 const loader=new GLTFLoader();let template;
 const original=()=>loader.loadAsync(new URL('./court-athlete-female-original.glb?v=84',import.meta.url).href);
 const alternate=async()=>{
  const model=await loader.loadAsync(new URL('./court-athlete-female.glb?v=84',import.meta.url).href);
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

const uploadedModels={
 'import-boxer':'imported-boxer.glb',
 'import-female':'imported-female.glb',
 'import-man-base':'imported-man-base.glb',
 'import-teen':'imported-teen.glb',
 'import-woman-base':'imported-woman-base.glb',
 'import-man':'imported-man.glb',
 'import-woman':'imported-woman.glb',
};
export async function loadImportedAthlete(model,shared){
 const filename=uploadedModels[model];
 if(!filename)throw Error('Unknown imported athlete');
 const template=await new GLTFLoader().loadAsync(new URL('./'+filename+'?v=4',import.meta.url).href);
 const meshes=[];
 template.scene.traverse(o=>{
  if(o.isSkinnedMesh)meshes.push(o);
  const {x,y,z}=o.scale;
  if(![x,y,z].every(Number.isFinite)||!(x>0)||Math.abs(x-y)>1e-5||Math.abs(x-z)>1e-5)throw Error('Imported athlete has non-uniform bind scale');
 });
 if(!meshes.length||meshes.some(mesh=>mesh.skeleton.bones.length!==17||mesh.skeleton.boneInverses.length!==17)){
  throw Error('Imported athlete requires the 17-joint court skeleton and its inverse binds');
 }
 template.animations=shared.animations;
 template.nativeHands=shared.scene;
 template.sportsMotion=shared.sportsMotion;
 template.racketAsset=shared.racketAsset;
 return template;
}
