/* Original rigid, articulated hands for the canonical built-in athlete
 * family only. Each digit has three independently rotating nested joints;
 * the wrist, racket socket, forearm and physical shuttle contact are not
 * changed. Geometry is in the same calibrated canonical grasp frame. */
import * as THREE from '../three.module.min.js';
import {applyAthleteDetail} from './athlete-detail.mjs?v=126';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),Y=V(0,1,0);
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const HAND_GRIP_REST=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-.004664,-.941518,.33693),V(.356337,.313252,.880283),V(-.934346,.124166,.334036))).normalize();
const LEFT_AXIS=V(-.010780,-.919853,.392115).normalize();
const RIGHT_AXIS=V(.328765,.922665,.201501).normalize().applyQuaternion(HAND_GRIP_REST);
const leftFrame=Q().setFromUnitVectors(Y,LEFT_AXIS);
// Exact existing left index/thumb service-pinch datum, in the free-palm
// frame. It transforms to the same canonical wrist-local point as before.
export const LEFT_PINCH_TARGET=V(-.08161722545,.09347693327,-.01464589293);
const digits=['Index','Middle','Ring','Pinky','Thumb'];
function group(parent,name,position=V(),q=Q()){const g=new THREE.Group();g.name=name;g.position.copy(position);g.quaternion.copy(q);parent.add(g);return g;}
function mesh(parent,name,geo,material,position=V(),q=Q()){const o=new THREE.Mesh(geo,material);o.name=name;o.position.copy(position);o.quaternion.copy(q);o.castShadow=true;parent.add(o);return o;}
const geometries=new Map();
function oval(parent,name,dimensions,material,position,q=Q()){
 const key='oval:'+dimensions.join(',');let geo=geometries.get(key);if(!geo){geo=new THREE.SphereGeometry(1,16,10).scale(...dimensions);geometries.set(key,geo);}
 return mesh(parent,name,geo.clone(),material,V(...position),q);
}
// One smooth oval-cross-section surface joins wrist, thenar region and
// knuckle base. No floating sphere or intersecting palm/wrist seam.
function palmSurface(parent,name,rings,material){
 const n=24,positions=[],indices=[];
 for(const [y,x,z,rx,rz] of rings)for(let j=0;j<n;j++){const t=j*2*Math.PI/n;positions.push(x+rx*Math.cos(t),y,z+rz*Math.sin(t));}
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const a=i*n+j,b=i*n+(j+1)%n,c=(i+1)*n+j,d=(i+1)*n+(j+1)%n;indices.push(a,c,b,b,c,d);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return mesh(parent,name,g,material);
}
function segment(parent,name,length,radius,material){
 const key='digit:'+length.toFixed(5)+':'+radius.toFixed(5);let geo=geometries.get(key);
 if(!geo){geo=new THREE.CapsuleGeometry(radius,Math.max(.001,length-2*radius+.009),5,14);geo.translate(0,length*.5,0);geometries.set(key,geo);}
 return mesh(parent,name,geo.clone(),material);
}
// Convert three whole-frame directions into parent-relative rotations.
function rotations(points){let parent=Q();return points.slice(0,3).map((p,i)=>{const d=points[i+1].clone().sub(p).normalize(),world=Q().setFromUnitVectors(Y,d),local=parent.clone().invert().multiply(world);parent=world;return local;});}
function fixedPath(points,lengths,target){
 const a=points.map(p=>p.clone()),base=a[0].clone(),reach=lengths.reduce((s,l)=>s+l,0);
 const goal=target.clone();if(base.distanceTo(goal)>reach-.00005){const direction=goal.clone().sub(base).normalize();goal.copy(base).addScaledVector(direction,reach-.00005);}
 // Short 3-link FABRIK solve only once at construction for the service
 // pinch, not in the simulation. Both digit chains meet the actual datum.
 for(let k=0;k<40;k++){a[3].copy(goal);for(let i=2;i>=0;i--)a[i].copy(a[i+1].clone().addScaledVector(a[i].clone().sub(a[i+1]).normalize(),lengths[i]));a[0].copy(base);for(let i=0;i<3;i++)a[i+1].copy(a[i].clone().addScaledVector(a[i+1].clone().sub(a[i]).normalize(),lengths[i]));if(a[3].distanceTo(goal)<1e-5)break;}
 return a;
}
function shiftedCurl(points,lengths,sign,amount){
 const a=[points[0].clone()];for(let i=0;i<3;i++){const d=points[i+1].clone().sub(points[i]).normalize().applyAxisAngle(Y,sign*amount*(i+1));a.push(a[i].clone().addScaledVector(d,lengths[i]));}return a;
}
function chain(parent,side,index,points,radii,material,{right,pinchTarget}={}){
 const name=side+digits[index],lengths=points.slice(0,3).map((p,i)=>p.distanceTo(points[i+1])),bones=[];
 let b=parent;for(let i=0;i<3;i++){const joint=new THREE.Bone();joint.name=name+(i===0?'MCP':i===1?'PIP':'DIP');joint.userData.articulatedDigit=digits[index];joint.position.copy(i===0?points[0]:V(0,lengths[i-1],0));b.add(joint);segment(joint,name+' phalanx '+(i+1),lengths[i],radii[i],material);bones.push(joint);b=joint;}
 const tip=group(b,name+' fingertip',V(0,lengths[2],0));
 const rest=rotations(points),tight=right?rotations(shiftedCurl(points,lengths,index===4?1:-1,.035)):pinchTarget?rotations(fixedPath(points,lengths,pinchTarget)):rotations(shiftedCurl(points,lengths,index===4?1:-1,.075));
 return {name,digit:digits[index],bones,tip,lengths,rest,tight};
}
// One draw per hand, including palm and all 15 distinct movable bones.
// Each source vertex is bound with weight 1 to its own phalanx (palm to
// wrist anchor), so link lengths remain rigid: no cross-joint stretching.
// Bind in frame-local coordinates, retaining actual nested Bone objects.
function batchHand(frame,chains,material,side){
 const anchor=new THREE.Bone();anchor.name=side+'PalmAnchor';frame.add(anchor);
 frame.updateWorldMatrix(true,true);const bind=frame.matrixWorld.clone(),inverse=bind.clone().invert(),bones=[anchor,...chains.flatMap(d=>d.bones)],parts=[];
 frame.traverse(o=>{if(o.isMesh)parts.push(o);});
 const geometries=parts.map(o=>{
  const g=o.geometry.clone().applyMatrix4(inverse.clone().multiply(o.matrixWorld)),n=g.attributes.position.count;
  for(const name of Object.keys(g.attributes))if(name!=='position'&&name!=='normal')g.deleteAttribute(name);
  const id=Math.max(0,bones.indexOf(o.parent)),joints=new Uint16Array(n*4),weights=new Float32Array(n*4);
  for(let i=0;i<n;i++){joints[i*4]=id;weights[i*4]=1;}
  g.setAttribute('skinIndex',new THREE.BufferAttribute(joints,4));g.setAttribute('skinWeight',new THREE.BufferAttribute(weights,4));return g;
 });
 const merged=mergeGeometries(geometries,false);geometries.forEach(g=>g.dispose());if(!merged)return null;
 const skin=new THREE.SkinnedMesh(merged,material);skin.name=side+' Articulated hand batch';skin.userData.articulatedHandMesh=true;skin.userData.articulatedParts=parts.map(o=>o.name);skin.frustumCulled=false;skin.castShadow=true;frame.add(skin);
 frame.updateWorldMatrix(true,true);const skeleton=new THREE.Skeleton(bones);skin.bind(skeleton,bind);skeleton.update();
 for(const o of parts){o.removeFromParent();o.geometry.dispose();}
 return skin;
}
export function createArticulatedHand(hand,materials,right,{socket=true}={}){
 const skin=materials.skin,side=right?'Right':'Left',frame=group(hand,right?'Articulated right grasp frame':'Articulated left free palm',V(),right?HAND_GRIP_REST:leftFrame),chains=[];
 frame.userData.articulatedHand=true;
 if(right){
  // Palm fits the existing +Y shaft datum and overlaps the native wrist
  // seam. The four stacked fingers pass over the front of the handle,
  // curl around its far side, then finish on the opposed-thumb side.
  palmSurface(frame,'Right continuous wrist and palm',[
   [-.023,.002,0,.002,.002],[-.015,.005,.003,.020,.021],[.001,.009,.004,.024,.024],
   [.018,.021,.003,.022,.021],[.033,.031,.002,.017,.019],[.043,.036,.002,.014,.018],
   [.061,.037,.002,.014,.018],[.083,.037,.001,.014,.018],[.101,.033,.001,.012,.015],[.111,.031,.001,.010,.011],[.117,.031,.001,.001,.001]
  ],skin);oval(frame,'Right thenar pad',[.014,.023,.015],skin,[.037,.089,-.007]);
  for(let i=0;i<4;i++){
   const y=.101-i*.018,r=.0090-i*.00050,span=1-i*.035;
   const points=[V(.036,y,.012),V(.010,y+.001,.035),V(-.024*span,y+.001,.027),V(-.034*span,y-.001,-.003)];
   chains.push(chain(frame,side,i,points,[r,r*.92,r*.80],skin,{right:true}));
  }
  chains.push(chain(frame,side,4,[V(.037,.082,-.014),V(.025,.099,-.029),V(.002,.107,-.034),V(-.021,.101,-.028)],[.0104,.0095,.0082],skin,{right:true}));
 }else{
  palmSurface(frame,'Left continuous wrist and palm',[
   [-.027,0,0,.002,.002],[-.018,0,0,.023,.021],[-.005,-.001,0,.030,.025],
   [.009,-.002,0,.031,.024],[.023,-.001,0,.031,.021],[.040,0,0,.035,.019],
   [.056,0,0,.035,.018],[.072,0,0,.029,.015],[.080,0,0,.027,.012],[.088,0,0,.001,.001]
  ],skin);
  for(let i=0;i<4;i++){const x=-.024+i*.016,y=.074,length=[.066,.069,.061,.048][i],r=[.0078,.0082,.0077,.0068][i];
   const points=[V(x,y,0),V(x,y+length*.47,.002),V(x,y+length*.79,.008),V(x,y+length,.014)];
   chains.push(chain(frame,side,i,points,[r,r*.9,r*.78],skin,{right:false,pinchTarget:i===0?LEFT_PINCH_TARGET:null}));
  }
  chains.push(chain(frame,side,4,[V(-.027,.035,0),V(-.050,.061,-.009),V(-.063,.084,-.013),V(-.073,.103,-.017)],[.0101,.0090,.0078],skin,{right:false,pinchTarget:LEFT_PINCH_TARGET}));
 }
 const rig={frame,chains,right,flex:chains.slice(0,4).map(d=>d.bones[0]),thumb:chains[4].bones[0],pinchIndex:chains[0].tight[0].clone(),pinchThumb:chains[4].tight[0].clone(),socket:right&&socket?group(hand,'racketSocket'):null};
 setArticulatedHandPose(rig,right?.5:1);rig.mesh=batchHand(frame,chains,skin,side);return rig;
}
export function setArticulatedHandPose(rig,amount){
 const t=clamp(Number.isFinite(amount)?amount:0);
 for(const d of rig.chains)for(let i=0;i<3;i++){
  // Right pressure increases opposition; left relax moves out of pinch.
  d.bones[i].quaternion.copy(rig.right?d.rest[i]:d.tight[i]).slerp(rig.right?d.tight[i]:d.rest[i],t);
 }
}
// Keep canonical replay/walk-out/recovery's exact two scalar channels.
export function articulatedHandChannels(right,left){
 const channel=[.865,1],influences=channel.slice(),paint=()=>{setArticulatedHandPose(right,clamp((channel[0]-.74)/.26));setArticulatedHandPose(left,clamp(channel[1]));};
 for(let i=0;i<2;i++)Object.defineProperty(influences,i,{enumerable:true,configurable:true,get(){return channel[i];},set(v){channel[i]=Number.isFinite(v)?v:0;paint();}});paint();return {morphTargetInfluences:influences};
}
// Color comes from the original licensed wrist skin atlas, not guessed
// race/pigment or the default male for every model. The original independent
// skin-color override is applied through the same ratio as ArenaSkin.
const skinBaseCache=new WeakMap();
function originalSkinTone(mesh,side){
 const mat=mesh.material,pos=mesh.geometry.attributes.position,uv=mesh.geometry.attributes.uv,joints=mesh.geometry.attributes.skinIndex,weights=mesh.geometry.attributes.skinWeight,idx=mesh.skeleton.bones.findIndex(b=>b.name===side+'Hand');
 const fallback=new THREE.Color('#d69b79').multiply(mat.color||new THREE.Color(0xffffff)),image=mat.map?.image;
 if(!image||!uv||idx<0||typeof document==='undefined')return fallback;
 let cache=skinBaseCache.get(mat);if(!cache){cache={};skinBaseCache.set(mat,cache);}if(cache[side])return cache[side].clone();
 try{
  const c=document.createElement('canvas');c.width=image.width;c.height=image.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(image,0,0);const rgba=ctx.getImageData(0,0,c.width,c.height).data,samples=[];
  const wrist=mesh.worldToLocal(mesh.skeleton.bones[idx].getWorldPosition(V())),axis=side==='Right'?RIGHT_AXIS:LEFT_AXIS;
  for(let i=0;i<pos.count;i++){let weight=0;for(let k=0;k<4;k++)if(joints.getComponent(i,k)===idx)weight+=weights.getComponent(i,k);if(weight<.80)continue;const p=V().fromBufferAttribute(pos,i).sub(wrist),along=p.dot(axis);
   if(along<.014||along>.067)continue;const tx=clamp(Math.round(uv.getX(i)*(c.width-1)),0,c.width-1),ty=clamp(Math.round((mat.map.flipY?1-uv.getY(i):uv.getY(i))*(c.height-1)),0,c.height-1),j=(ty*c.width+tx)*4;
   if(rgba[j]>35&&rgba[j]>rgba[j+2]*1.06)samples.push([rgba[j],rgba[j+1],rgba[j+2]]);
  }
  if(samples.length<4)return fallback;
  const median=axis=>samples.map(s=>s[axis]).sort((a,b)=>a-b)[Math.floor(samples.length/2)],base=new THREE.Color().setRGB(median(0)/255,median(1)/255,median(2)/255,THREE.SRGBColorSpace).multiply(mat.color||new THREE.Color(0xffffff));
  const lum=.2126*base.r+.7152*base.g+.0722*base.b;base.lerp(new THREE.Color().setRGB(lum,lum,lum),.085);base.r*=1.035;base.g*=1.085;base.b*=1.12;cache[side]=base.clone();return base;
 }catch{return fallback;}
}
function skinMaterial(color,appearance){
 const m=new THREE.MeshStandardMaterial({name:'ArenaArticulatedSkin',color,roughness:.64,metalness:0});
 m.onBeforeCompile=shader=>{shader.uniforms.arenaHandAppearance={value:appearance.skinColor};shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 arenaHandAppearance;').replace('#include <color_fragment>','#include <color_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,clamp(diffuseColor.rgb*arenaHandAppearance.rgb/vec3(.59,.36,.27),0.,1.),arenaHandAppearance.a);');};m.customProgramCacheKey=()=> 'arena-articulated-skin-v1';return applyAthleteDetail(m,{kind:'skin'});
}
// Clip only distal hand-weighted faces from a private cloned geometry.
// Keep the blended forearm/wrist boundary; the replacement wrist bridge
// intersects this seam. Completely suppress the separate legacy palm
// overlay. No vertex positions, bone weights, other meshes or source GLB
// are modified; existing canonical solver and sole probes stay identical.
export function installBuiltInArticulatedHands(rig,bones){
 rig.updateMatrixWorld(true);const skinMeshes=[];rig.traverse(o=>{if(o.isSkinnedMesh&&o.material?.name==='ArenaSkin')skinMeshes.push(o);});
 if(!skinMeshes.length||!bones.RightHand||!bones.LeftHand)return null;
 const source=skinMeshes[0],appearance=Object.fromEntries(['skinColor','hairColor','shoeColor','shortsColor'].map(k=>[k,new THREE.Vector4(0,0,0,0)])),colors={Right:originalSkinTone(source,'Right'),Left:originalSkinTone(source,'Left')},removed=[];
 for(const mesh of skinMeshes){
  const geometry=mesh.geometry,pos=geometry.attributes.position,joints=geometry.attributes.skinIndex,weights=geometry.attributes.skinWeight,index=geometry.index;
  if(!index||!joints||!weights)continue;
  const sides=['Right','Left'].map(side=>({id:mesh.skeleton.bones.indexOf(bones[side+'Hand']),wrist:mesh.worldToLocal(bones[side+'Hand'].getWorldPosition(V())),axis:side==='Right'?RIGHT_AXIS:LEFT_AXIS,cut:side==='Right'?.012:.005}));
  const tag=sides.map(s=>{const a=new Float32Array(pos.count);for(let i=0;i<pos.count;i++){let weight=0;for(let k=0;k<4;k++)if(joints.getComponent(i,k)===s.id)weight+=weights.getComponent(i,k);const along=V().fromBufferAttribute(pos,i).sub(s.wrist).dot(s.axis);a[i]=along>s.cut?weight:0;}return a;});
  const keep=[];let cut=0;for(let i=0;i<index.count;i+=3){const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);if(tag.some(t=>Math.max(t[a],t[b],t[c])>.60)){cut++;continue;}keep.push(a,b,c);}
  if(cut){const copy=geometry.clone();copy.setIndex(new THREE.BufferAttribute(new index.array.constructor(keep),1));copy.clearGroups();mesh.geometry=copy;removed.push(cut);}
 }
 // ArenaSkinPalm consists exclusively of right-hand faces on all canonical
 // variants; hide only this mesh and leave the source untouched.
 rig.traverse(o=>{if(o.isSkinnedMesh&&o.material?.name==='ArenaSkinPalm'){o.visible=false;o.userData.replacedCanonicalPalm=true;}});
 const right=createArticulatedHand(bones.RightHand,{skin:skinMaterial(colors.Right,appearance)},true,{socket:false}),left=createArticulatedHand(bones.LeftHand,{skin:skinMaterial(colors.Left,appearance)},false,{socket:false});
 return {right,left,appearance,removed,colors,channels:articulatedHandChannels(right,left)};
}
