/* Public, user-provided stadium dressing. All assets use the existing
 * manifest cache; no reference game code, movement, scoring or hitboxes. */
import * as THREE from '../three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {clone as cloneSkeleton} from './vendor/SkeletonUtils.js';
import {loadCachedModel} from './model-cache.mjs';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion();
const models=new Map();
const files={
 crate:'water_crate',cooler:'camp_cooler',bag:'kit_bag',chair:'meeting_chair',
 service:'official_service',judge:'official_judge_f',hoarding:'hoarding',laptop:'laptop'
};
function template(kind){
 if(!files[kind])return Promise.resolve(null);
 if(!models.has(kind)){
  const url=new URL('./stadium-reference/'+files[kind]+'.glb',import.meta.url);
  models.set(kind,loadCachedModel(new GLTFLoader(),url).then(g=>g.scene).catch(()=>null));
 }
 return models.get(kind);
}
const bounds=o=>{o.updateMatrixWorld(true);return new THREE.Box3().setFromObject(o,true)};
function finiteBox(b){return [b.min,b.max].every(v=>v.toArray().every(Number.isFinite))&&!b.isEmpty();}
function diffuse(o){
 o.traverse(mesh=>{if(!mesh.isMesh)return;mesh.castShadow=false;mesh.receiveShadow=false;mesh.frustumCulled=!mesh.isSkinnedMesh;
  const convert=m=>new THREE.MeshStandardMaterial({name:m.name,color:m.color,vertexColors:m.vertexColors,map:m.map,normalMap:m.normalMap,
   alphaMap:m.alphaMap,alphaTest:m.alphaTest,transparent:m.transparent,opacity:m.opacity,side:m.side,roughness:.84,metalness:0});
  mesh.material=Array.isArray(mesh.material)?mesh.material.map(convert):convert(mesh.material);
 });
}
async function instance(kind){
 const source=await template(kind);if(!source)return null;
 const model=cloneSkeleton(source);model.name='ArenaReference-'+kind;diffuse(model);
 return model;
}
/* Replace decorative proxy children only after the licensed binary loads.
 * The proxy group's transform and animation continuity remain unchanged. */
export function mountStadiumProp(parent,kind,{scale=1,yaw=0,offset=[0,0,0],centerY=false,replace=false}={}){
 const old=replace?[...parent.children]:[],task=instance(kind).then(model=>{
  if(!model)return false;
  const wrapper=new THREE.Group();wrapper.name='ArenaReferenceAnchor-'+kind;wrapper.add(model);
  model.scale.setScalar(scale);model.rotation.y=yaw;
  const b=bounds(model);if(!finiteBox(b))return false;
  const centre=b.getCenter(V());model.position.add(V(-centre.x,centerY?-centre.y:-b.min.y,-centre.z));
  wrapper.position.fromArray(offset);parent.add(wrapper);wrapper.updateMatrixWorld(true);
  for(const child of old)parent.remove(child);
  parent.userData.referenceModel=kind;return true;
 }).catch(()=>false);
 return task;
}
function aimChild(root,a,b,target){
 const bone=root.getObjectByName(a),child=root.getObjectByName(b);
 if(!bone?.parent||!child)return;
 root.updateMatrixWorld(true);const p=bone.getWorldPosition(V()),dir=child.getWorldPosition(V()).sub(p).normalize(),aim=target.clone().sub(p).normalize();
 if(!dir.lengthSq()||!aim.lengthSq())return;
 const delta=Q().setFromUnitVectors(dir,aim),worldQ=bone.getWorldQuaternion(Q());
 bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(delta.multiply(worldQ)));
 root.updateMatrixWorld(true);
}
function setWorld(bone,q){if(bone?.parent){bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(q));bone.updateMatrixWorld(true);}}
/* Supplied Rocketbox officials have neutral A-pose rigs in metres; pose
 * the native joints to the chair/footrest without changing their meshes. */
function seatOfficial(model){
 const hips=model.getObjectByName('Bip01_Pelvis');if(!hips)return false;
 model.updateMatrixWorld(true);model.position.y+=.535-hips.getWorldPosition(V()).y;model.updateMatrixWorld(true);
 for(const [side,sign]of [['L',1],['R',-1]]){
  const n=b=>'Bip01_'+side+'_'+b,foot=model.getObjectByName(n('Foot')),q=foot?.getWorldQuaternion(Q());
  aimChild(model,n('Thigh'),n('Calf'),V(sign*.115,.525,.42));
  aimChild(model,n('Calf'),n('Foot'),V(sign*.12,.10,.43));
  if(q)setWorld(foot,q);
  aimChild(model,n('UpperArm'),n('Forearm'),V(sign*.205,.73,.045));
  aimChild(model,n('Forearm'),n('Hand'),V(sign*.125,.64,.26));
 }
 const b=bounds(model);if(!finiteBox(b))return false;
 // Existing chair seat is .454m and the original foot rest lands near
 // court level. Minor adjustment places the actual skinned sole on floor.
 model.position.y-=b.min.y;
 return true;
}
function simpleBox(parent,material,x,y,z,w,h,d){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);o.position.set(x,y,z);parent.add(o);return o;}
function chairFallback(anchor){const frame=new THREE.MeshStandardMaterial({color:0x3c4a55,roughness:.8}),pad=new THREE.MeshStandardMaterial({color:0x243a44,roughness:.9});
 simpleBox(anchor,pad,0,.427,0,.40,.055,.40);simpleBox(anchor,pad,0,.65,-.21,.40,.34,.055);
 for(const x of [-.17,.17])for(const z of [-.16,.16])simpleBox(anchor,frame,x,.21,z,.032,.42,.032);
}
function neutralDesk(parent){
 const top=new THREE.MeshStandardMaterial({color:0x253541,roughness:.86}),frame=new THREE.MeshStandardMaterial({color:0x4c6069,roughness:.7});
 simpleBox(parent,top,0,.69,0,.44,.045,.45);
 for(const x of [-.18,.18])for(const z of [-.18,.18])simpleBox(parent,frame,x,.33,z,.027,.66,.027);
}
/* Off-court officials (separate from the existing high-chair umpire) and
 * physical backing frames for the original OnlyBadminton end fascia.
 * None of these objects are authority actors or collision surfaces. */
export async function addReferenceStadium(scene){
 const root=new THREE.Group();root.name='ArenaReferenceStadium';scene.add(root);
 const seats=[{kind:'service',x:-3.78,z:0,yaw:Math.PI/2},{kind:'judge',x:-3.82,z:7.15,yaw:Math.atan2(3.82,-7.15)},{kind:'judge',x:3.82,z:-7.15,yaw:Math.atan2(-3.82,7.15)}];
 const work=seats.map(async ({kind,x,z,yaw})=>{
  const person=await instance(kind);if(!person||!seatOfficial(person))return false;
  const anchor=new THREE.Group();anchor.name='ArenaReferenceOfficial-'+kind;anchor.position.set(x,0,z);anchor.rotation.y=yaw;root.add(anchor);
  const chair=new THREE.Group();chairFallback(chair);anchor.add(chair);
  anchor.add(person);
  const chairTask=mountStadiumProp(chair,'chair',{replace:true});
  if(kind==='service'){
   const desk=new THREE.Group();desk.name='ArenaReferenceServiceDesk';desk.position.set(.55,0,.21);anchor.add(desk);neutralDesk(desk);
   await mountStadiumProp(desk,'laptop',{offset:[0,.715,0]});
  }
  await chairTask;return true;
 });
 // The actual board face is the game's existing branded banner at z=-8.77.
 // A neutral structural row behind it is visible at the top and feet.
 const backing=new THREE.Group();backing.name='ArenaReferenceEndHoarding';root.add(backing);
 for(let i=0;i<8;i++){const anchor=new THREE.Group();anchor.position.set((i-3.5)*1.05,0,-9.02);backing.add(anchor);work.push(mountStadiumProp(anchor,'hoarding',{scale:1.05}));}
 await Promise.all(work);root.userData.ready=true;return root;
}
export function preloadStadiumProps(){for(const kind of ['chair','bag','crate','cooler'])void template(kind);}
