/* Optional CC0 Grab3D female visual variant, with original canonical fallback. Same skeleton, clips, hand
 * datums, shoe sole and common runtime pose solver as the default athlete. */
import {GLTFLoader} from './vendor/GLTFLoader.js';
function validateGrab(template){
 const bones=new Set(),meshes=new Map();
 template.scene.traverse(o=>{if(o.isBone)bones.add(o.name);if(o.isSkinnedMesh)meshes.set(o.material.name,o.geometry.attributes.position.count);});
 if(bones.size!==17||!bones.has('RightHand')||!bones.has('LeftFoot')||template.animations.length!==16||meshes.get('ArenaSkin')!==5190||!(meshes.get('ArenaGrabBody')>1000)||!meshes.has('ArenaSkinPalm')||!meshes.has('ArenaShoes'))throw Error('Grab3D canonical asset contract unavailable');
}
export async function loadFemaleAthlete(sharedMotion){
 const loader=new GLTFLoader();let template;
 try{template=await loader.loadAsync(new URL('./court-athlete-female.glb?v=68',import.meta.url).href);validateGrab(template);}
 catch(error){console.warn('Grab3D female asset unavailable; retaining original athlete fallback.',error);template=await loader.loadAsync(new URL('./court-athlete-female-original.glb?v=68',import.meta.url).href);}
 template.sportsMotion=sharedMotion;
 return template;
}
