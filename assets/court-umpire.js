/* Original seated pose of the MIT-licensed Rocketbox Business_Male_02.
 * Static textured body and head pivot; no extra live skin, skeleton or IK.
 * Visual-only gaze and small acknowledgement nod, never reads/changes scores. */
import * as THREE from '../three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {loadCachedModel,compactAthleteAssets} from './model-cache.mjs?v=167';
import {styleOfficialBody,decorateOfficial} from './official-attire.mjs?v=166';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
// The exact checked-in, MIT-licensed seated mesh is shared by the high
// umpire and the ground officials. Decode textures/geometry once, clone
// only the transforms and inexpensive diffuse material tints per person.
let templatePromise;
export function loadSeatedOfficialTemplate(){
 return templatePromise??=(async()=>{const loader=new GLTFLoader(),original=new URL('./court-umpire.glb',import.meta.url);
 let model;
 if(compactAthleteAssets)try{model=await loadCachedModel(loader,new URL('./mobile-models/court-umpire.glb',import.meta.url));}catch{}
 const {scene:asset}=model??await loadCachedModel(loader,original);
 const pivot=asset.getObjectByName('OfficialHeadPivot');if(!pivot)throw Error('Official head pivot missing');
 let meshes=0,triangles=0;
 asset.traverse(o=>{if(!o.isMesh)return;meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
  const m=o.material;
  // Diffuse, low-cost static textured spectator/official. Alpha cutoff
  // preserves the source hair silhouette without a translucent sorting pass.
  o.material=new THREE.MeshLambertMaterial({name:m.name,color:m.color.clone(),map:m.map,alphaTest:m.alphaTest,side:m.side,transparent:false,fog:true});
  o.castShadow=o.receiveShadow=false;
 });
 if(meshes!==3||!(triangles===7448||compactAthleteAssets&&triangles===2745))throw Error('Unexpected official geometry');
 return {asset,meshes,triangles};
 })().catch(error=>{templatePromise=null;throw error;});
}
export function cloneSeatedOfficial(template,{role='umpire',skin=0xffffff,hair=0xffffff}={}){
 const asset=template.asset.clone(true),head=asset.getObjectByName('OfficialHeadPivot'),body=asset.getObjectByName('OfficialBody');
 asset.traverse(o=>{if(!o.isMesh)return;const m=o.material.clone();if(o===body)styleOfficialBody(m,role,skin);else m.color.multiply(new THREE.Color(o.name==='OfficialHairCards'?hair:skin));o.material=m;});
 const attireParts=decorateOfficial(asset,head,body,role);
 return {asset,head,meshes:template.meshes,triangles:template.triangles,attireParts,attire:asset.userData.attire};
}
export async function loadCourtOfficial(official,{scene,camera,getState,version='54'}){
 const {asset,head:pivot,meshes,triangles,attire}=cloneSeatedOfficial(await loadSeatedOfficialTemplate(),{role:'umpire'});
 // Calibrate actual baked butt/sole support to chair seat. Root remains
 // fixed and courtward; the head pivot is the only animated object.
 asset.position.y=-.046;
 // Reuse the original fallback until the full asset has loaded and validated.
 for(const child of [...official.children]){official.remove(child);child.traverse(o=>{if(o.isMesh)o.geometry.dispose();});}
 official.add(asset);
 official.userData.official='native';
 official.userData.officialRender={meshes,triangles,seatY:2.095,soleY:1.690205,headPivot:pivot,attire};
 // Pose updates are deliberately throttled to 8 Hz. The camera's original
 // render hook remains intact; preview/replay cameras do not change the gaze.
 let last=-Infinity,oldPhase='',nodAt=-Infinity;
 const prior=scene.onBeforeRender;
 scene.onBeforeRender=function(renderer,s,c,...args){
  prior?.call(this,renderer,s,c,...args);
  if(c!==camera)return;
  const now=performance.now();
  if(now-last<125)return;
  last=now;
  const state=getState();if(!state||state.paused)return;
  if(state.phase!==oldPhase&&['point','ending','nextgame','interval'].includes(state.phase))nodAt=state.clock;
  oldPhase=state.phase;
  const active=state.phase==='flight'||state.phase==='ready';
  const yaw=active?clamp(state.z*.037*Math.sign(official.position.x),-.20,.20):0;
  const age=state.clock-nodAt,nod=age>=0&&age<.45?-.10*Math.sin(Math.PI*age/.45):0;
  const pitch=(active?clamp((state.y-2.5)*.037,-.085,.085):0)+nod;
  pivot.rotation.y+=(yaw-pivot.rotation.y)*.48;
  pivot.rotation.x+=(pitch-pivot.rotation.x)*.48;
  pivot.rotation.z+=(.009*Math.sin(state.clock*.76)-pivot.rotation.z)*.35;
  pivot.updateMatrixWorld(true);
 };
 return {meshes,triangles};
}
