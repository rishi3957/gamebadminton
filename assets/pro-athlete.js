/* Arena Pro: complete licensed skinned athlete, actual locomotion clips and
 * original badminton-specific world-space contact/pose choreography.
 * Renderer only: the established game engine remains authoritative. */
import * as THREE from '../three.module.min.js';
import {createBadmintonPlayer,setProceduralHandShape} from './procedural-player.js?v=88';
import {createBadmintonRacket} from './procedural-racket.js?v=86';
import {proStrokeGuide,proMotionFlow,PLAYERNEW_PRO_READY,proReadyCarriage,proReadyPelvisCorrection} from './playernew-pro-motion.js?v=101';
import {buildProAccessories} from './playernew-pro-look.js?v=100';
import {makePlayerNewProMaterial} from './playernew-pro-material.js?v=100';
import {makeArenaMaterial} from './athlete-materials.js?v=88';
import {refineOrganicGeometry,sampleLivingMotion} from './athlete-organic.mjs?v=86';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {loadCachedModel} from './model-cache.mjs';
import {clone} from './vendor/SkeletonUtils.js';
import {visualPlantCompression,reachablePlantCompression} from '../server/footwork-visual.js?v=86';
import {isTrickShot,solveTrickShotChain,trickChainClearance,trickRacketClearance,trickShaftTorsoClearance} from './trick-shot-chain.js?v=86';
import {solveVisualContactChain,anatomicalGripChain} from './contact-chain.js?v=86';
import {racketFaceOrientation,refineContactFaceChain,continuousGripChain} from './racket-face.js?v=86';
import {extendRacketGrip,installNativeHandMorphs,setNativeHandShape,sampleGripProfile,chooseNativeGripRoll,freeHandOrientation} from './hand-biomechanics.js?v=99';
import {freeArmSupport} from './off-arm-kinetics.js?v=86';
import {torsoReachTurn,torsoReachLimits} from './contact-torso.js?v=86';
import {sampleReachAction,reachActionDirection,shortestActionYaw,lungeLeadReserve} from './reach-actions.js?v=86';
import {sampleBodyBalance,chestGazeAngles,sampleLocomotionArms,sampleNeutralCarriage,readyStanceGain,readyPelvisCorrection,readyArmGuides} from './body-balance.js?v=86';
import {sampleRecoveryAnimation,recoveryHandTarget,recoveryPropOrientation,updateRecoveryProps} from './recovery-animation.js?v=101';
import {sampleFatiguePosture} from './fatigue-posture.js?v=86';
import {sampleGaitDynamics,sampleCourtTravel,easeSupportDynamics} from './gait-dynamics.js?v=86';
import {badmintonStrokeNames,strokeBasePose,strokePreparationWindow,blendStrokePose,sampleBadmintonStroke,isForehandOverhead,recordedOverheadNames,blendRecordedOverhead,visualStrokeType,overheadPreparationRise,sampleJumpSmashFeet,jumpSmashCounterbalance,sampleJumpLandingBlend,sampleJumpSmashBody,sampleBackhandSmashDrive,isBackhandVisualStroke,strokeTorsoYaw,isKineticWhipStroke,kineticWhipClock,sampleKineticWhipStroke,sampleServiceLoad} from './badminton-kinetics.js?v=86';
import {addCourtPonytail,fitCourtSkort,shapeCourtHair} from './court-athlete-style.js?v=88';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
// Query-only impact instrumentation. No normal-play allocations or solver changes.
const CONTACT_QA=typeof location!=='undefined'&&new URLSearchParams(location.search).has('contactqa');
const tags=['Hips','Spine','Chest','Neck','Head','LeftUpperArm','LeftLowerArm','LeftHand','RightUpperArm','RightLowerArm','RightHand','LeftUpperLeg','LeftLowerLeg','LeftFoot','RightUpperLeg','RightLowerLeg','RightFoot'];
const idle={hand:[.30,1.12,-.39],tip:[.43,1.69,-.58],off:[-.40,1.10,-.22],twist:0,lean:.23};
const service={hand:[.25,.76,.055],tip:[.16,1.08,-.42],off:[-.10,1.25,-.29],twist:.18,lean:.08};
const supportedStrokes=new Set(badmintonStrokeNames);
export async function loadProAthlete(){
 const read=async path=>{const r=await fetch(new URL(path,import.meta.url));if(!r.ok)throw Error('Sports motion unavailable');return r.json();};
 const [template,footwork,overhead,racketAsset]=await Promise.all([loadCachedModel(new GLTFLoader(),new URL('./court-athlete.glb',import.meta.url)),read('./motion/accad-footwork.json'),read('./motion/nthu-badminton-motion.json').catch(()=>null),loadCachedModel(new GLTFLoader(),new URL('./grab3d-racket/racket.glb',import.meta.url)).catch(()=>null)]);template.racketAsset=racketAsset?.scene??null;template.sportsMotion={footwork:footwork.clips,overhead:overhead?.clips||null};return template;
}
function rootless(clip,hips){const q=clip.clone();for(const track of q.tracks){if(track.name==='Hips.position'){for(let i=0;i<track.values.length;i+=3){track.values[i]=hips.x;track.values[i+2]=hips.z;}}}return q;}
// v2 athlete uses actual independently skinned kit, skin and hair materials.
// Match-specific colors are uniforms so existing cosmetic API stays intact.
function recolorSeparateMaterial(mat,color,number,style){return makeArenaMaterial(mat,color,number,style);}
function recolor(mat,color,number,style){if(mat.name?.startsWith('Arena')||['Eye','Eyebrow','Eyelash','Iris','Cornea'].includes(mat.name))return recolorSeparateMaterial(mat,color,number,style);const tint=new THREE.Color(color),appearance=Object.fromEntries(['skinColor','hairColor','shoeColor','shortsColor'].map(k=>[k,new THREE.Vector4(0,0,0,0)]));const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.clearRect(0,0,128,128);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#f4f6e9';x.font='900 67px Arial';x.fillText(number||'07',64,51);x.font='bold 16px Arial';x.fillText('ARENA',64,96);const mark=new THREE.CanvasTexture(c);mark.colorSpace=THREE.SRGBColorSpace;mat=mat.clone();mat.roughness=.83;mat.metalness=0;mat.onBeforeCompile=shader=>{shader.uniforms.arenaKit={value:tint};shader.uniforms.arenaMark={value:mark};shader.uniforms.arenaSkin={value:appearance.skinColor};shader.uniforms.arenaHair={value:appearance.hairColor};shader.uniforms.arenaShoe={value:appearance.shoeColor};shader.uniforms.arenaShorts={value:appearance.shortsColor};shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 arenaRest;').replace('#include <begin_vertex>','#include <begin_vertex>\narenaRest=position;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 arenaRest;uniform vec3 arenaKit;uniform sampler2D arenaMark;uniform vec4 arenaSkin,arenaHair,arenaShoe,arenaShorts;').replace('#include <color_fragment>',`#include <color_fragment>
 vec3 c=diffuseColor.rgb;float maxc=max(c.r,max(c.g,c.b));float minc=min(c.r,min(c.g,c.b));float clothHue=smoothstep(.015,.075,c.b-c.r)*smoothstep(.005,.045,c.g-c.r);
 // Original short-sleeve performance jersey: a continuous rest-space
 // garment region with an actual expanded sleeve silhouette, not patches.
 float side=arenaRest.x<0.?-1.:1.;vec3 shoulder=vec3(side*.179,1.352,-.061),axis=normalize(vec3(side*.140,-.323,.010));
 vec3 arm=arenaRest-shoulder;float along=dot(arm,axis),radial=length(arm-axis*along);
 float sleeve=smoothstep(.115,.175,abs(arenaRest.x)) * smoothstep(-.11,-.045,along) * (1.-smoothstep(.162,.182,along)) * smoothstep(.99,1.12,arenaRest.y) * (1.-smoothstep(.12,.17,radial));
 float torso=smoothstep(.94,.99,arenaRest.y)*(1.-smoothstep(1.47,1.54,arenaRest.y))*(1.-smoothstep(.18,.25,abs(arenaRest.x)));
 float neck=smoothstep(1.41,1.49,arenaRest.y)*(1.-smoothstep(.055,.115,abs(arenaRest.x)));torso*=1.-neck;
 float oldCloth=smoothstep(.87,.98,arenaRest.y)*(1.-smoothstep(1.50,1.61,arenaRest.y))*(1.-smoothstep(.17,.23,abs(arenaRest.x)))*clothHue;
 float fabricMask=max(max(torso,sleeve),oldCloth);float luminance=dot(c,vec3(.2126,.7152,.0722));float weave=.99+.016*sin(arenaRest.y*280.)*sin(arenaRest.x*260.+arenaRest.z*230.);
 float cuff=smoothstep(.132,.147,along)*(1.-smoothstep(.159,.172,along))*sleeve;
 float sidePanel=smoothstep(.158,.208,abs(arenaRest.x))*(1.-smoothstep(1.25,1.39,arenaRest.y))*torso;
 float shoulderStripe=smoothstep(1.395,1.415,arenaRest.y)*(1.-smoothstep(1.455,1.48,arenaRest.y))*smoothstep(.10,.16,abs(arenaRest.x))*max(torso,sleeve);
 // Original tailored match kit: rib-knit neckline, angular ventilated
 // shoulder yoke, fine contrast piping and side mesh. All details modulate
 // the chosen kit colour and use the existing garment mask/rig.
 float yokeLine=1.385-abs(arenaRest.x)*.48;
 float yoke=smoothstep(yokeLine-.014,yokeLine+.008,arenaRest.y)*torso;
 float piping=(1.-smoothstep(.005,.011,abs(arenaRest.y-yokeLine)))*torso;
 float collarDist=length(vec2(arenaRest.x,(arenaRest.y-1.49)*.72));
 float collar=(1.-smoothstep(.064,.079,collarDist))*smoothstep(1.395,1.47,arenaRest.y)*torso;
 float sideSeam=(1.-smoothstep(.005,.013,abs(abs(arenaRest.x)-(.169-.025*(arenaRest.y-1.05)))))*torso;
 float meshPanel=sidePanel*(.88+.12*sin(arenaRest.y*180.)*sin(arenaRest.z*180.));
 vec3 cloth=arenaKit*(.46+.46*luminance)*weave;
 cloth=mix(cloth,arenaKit*(.27+.12*luminance),clamp(cuff*.82+meshPanel*.52+shoulderStripe*.28+yoke*.32+collar*.83,0.,.90));
 cloth=mix(cloth,arenaKit*.83,clamp(piping*.29+sideSeam*.34,0.,.47));
 diffuseColor.rgb=mix(c,cloth,smoothstep(.10,.93,fabricMask));
 // Independent cosmetic masks use the actual baked diffuse colors and rest
 // coordinates. The skin/face detail, hair strands, shoes' dark sole, shirt
 // decals and black shorts seams retain the original texture modulation.
 float warm=smoothstep(.035,.13,c.r-c.g)*smoothstep(.012,.055,c.g-c.b);
 float skinMask=warm*smoothstep(.075,.17,luminance)*(1.-smoothstep(.12,.75,fabricMask));
 float hairMask=smoothstep(1.595,1.645,arenaRest.y)*(1.-smoothstep(.075,.17,luminance))*smoothstep(.008,.035,c.r-c.b);
 float shoeMask=(1.-smoothstep(.145,.171,arenaRest.y))*smoothstep(.105,.34,luminance)*(1.-smoothstep(.04,.13,c.r-c.b));
 float shortsMask=smoothstep(.638,.664,arenaRest.y)*(1.-smoothstep(.953,.984,arenaRest.y))*(1.-smoothstep(.18,.225,abs(arenaRest.x)))*(1.-smoothstep(.035,.095,luminance))*(1.-warm)*(1.-smoothstep(.08,.65,fabricMask));
 vec3 skinTint=clamp(c*arenaSkin.rgb/vec3(.59,.36,.27),0.,1.);
 vec3 hairTint=arenaHair.rgb*clamp(luminance/.063,.18,1.65);
 vec3 shoeTint=arenaShoe.rgb*(.25+.75*luminance);
 vec3 shortsTint=arenaShorts.rgb*clamp(.48+luminance*5.0,.48,.95);
 diffuseColor.rgb=mix(diffuseColor.rgb,skinTint,arenaSkin.a*skinMask);
 diffuseColor.rgb=mix(diffuseColor.rgb,hairTint,arenaHair.a*hairMask);
 diffuseColor.rgb=mix(diffuseColor.rgb,shoeTint,arenaShoe.a*shoeMask);
 diffuseColor.rgb=mix(diffuseColor.rgb,shortsTint,arenaShorts.a*shortsMask);
 vec2 markUV=vec2(.5-arenaRest.x/.24,(arenaRest.y-1.06)/.32);if(arenaRest.z<-.075&&markUV.x>=0.&&markUV.x<=1.&&markUV.y>=0.&&markUV.y<=1.){vec4 logo=texture2D(arenaMark,markUV);diffuseColor.rgb=mix(diffuseColor.rgb,logo.rgb,logo.a*fabricMask*.86);}
 `);};mat.customProgramCacheKey=()=> 'arena-court-kit-v5';return {mat,tint,appearance};}
/** Geometry-only alternative. The canonical joint transforms are deliberately
 * the same as the existing contact solver; all visible pieces are rigid, and
 * there is no GLTF load, skin, morph geometry or stretch for this athlete. */
export function makeProceduralArenaAthlete(actor,color,scale=.98,number='07',sportsMotion=null){
 scale=Number.isFinite(scale)&&scale>0?scale:1;
 const group=new THREE.Group();group.name='ArenaProceduralAthlete';group.rotation.y=Math.PI;group.scale.setScalar(scale);
 const model=createBadmintonPlayer({arenaRig:true,shirtColor:color,number});
 const {root:rig,bones,materials,racketSocket:racket}=model;group.add(rig);bones.Head.userData.proceduralMouth=[0,.016,.079];bones.Head.userData.proceduralBrow=[0,.105,.075];
 if(tags.some(n=>!bones[n]))throw Error('Complete procedural athlete joints required');
 const rest=Object.fromEntries(tags.map(n=>[n,{position:bones[n].position.clone(),rotation:bones[n].quaternion.clone(),scale:bones[n].scale.clone()}]));
 const visual=createBadmintonRacket({frameColor:'#9caab1'});visual.name='ProceduralRacketVisual';racket.name='ProRacket';racket.add(visual);racket.scale.setScalar(.86/scale);
 const defaults=Object.fromEntries(Object.entries(materials).filter(([,m])=>m?.isMaterial).map(([k,m])=>[k,m.color.clone()]));
 // The replay and walk-out already capture two scalar hand-pose channels.
 // Drive articulated digit pivots through that same contract, not morphs.
 const channels=[.865,1],influences=[.865,1];for(let i=0;i<2;i++)Object.defineProperty(influences,i,{enumerable:true,configurable:true,get(){return channels[i];},set(value){channels[i]=Number.isFinite(value)?value:0;setProceduralHandShape(model,clamp((channels[0]-.74)/.26,0,1),clamp(channels[1],0,1));}});
 const handMorph={morphTargetInfluences:influences};
 const rigidSoles={Left:[],Right:[]};for(const side of ['Left','Right'])bones[side+'Foot'].traverse(o=>{if(o.isMesh&&o.material===materials.rubber)rigidSoles[side].push(o);});
 const soleProbe=rigidSoles.Left.length&&rigidSoles.Right.length?{rigid:rigidSoles}:null;
 actor.root.add(group);actor.body.visible=false;group.updateMatrixWorld(true);
 return {group,rig,bones,rest,skeletons:new Set(),soleProbe,skort:null,ponytail:null,handMorph,recoveryFemale:false,motions:{},sportsMotion,locomotionPhase:0,gaitPhase:0,gaitName:'ready',gaitSample:null,baseRotations:{},racket,scale,tints:[materials.shirt.color],appearanceTints:[],pose:null,lastStroke:'ready',procedural:{model,materials,defaults,frame:visual.userData.materials.frame}};
}
export function makeProAthlete(template,actor,color,scale=.98,number='07',style=null){
 if(style==='procedural')return makeProceduralArenaAthlete(actor,color,scale,number,template?.sportsMotion??null);
 scale=style==='playernew-exact'?1:Number.isFinite(scale)&&scale>0?scale:1;
 const group=new THREE.Group();group.name='ArenaProAthlete';actor.root.add(group);group.rotation.y=Math.PI;group.scale.setScalar(scale);
 const rig=clone(template.scene);group.add(rig);const bones={},tints=[],appearanceTints=[],proPatterns=[];let recoveryFemale=false;
 rig.traverse(o=>{if(o.isBone)bones[o.name]=o;});
 if(tags.some(n=>!bones[n]))throw Error('Complete athlete rig required');
 rig.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  if(o.material?.name==='ArenaGrabBody')recoveryFemale=true;
  o.frustumCulled=false;
  if(style==='playernew'||style==='playernew-exact'){o.material=o.material.clone();}else{const kit=style==='playernew-pro'?makePlayerNewProMaterial(o.material,color):recolor(o.material,color,number,style);o.material=kit.mat;tints.push(kit.tint);appearanceTints.push(kit.appearance);if(kit.pattern)proPatterns.push(kit.pattern);}
  o.castShadow=false;o.receiveShadow=false;
 });
 let handMorph;if(style==='playernew-exact'){/* Original Bf closed-grip geometry is already authored. */}else if(style==='playernew-pro'){rig.traverse(o=>{if(o.isSkinnedMesh&&o.morphTargetInfluences?.length===2)handMorph=o;});}else handMorph=installNativeHandMorphs(rig);
 let shorts;
 rig.traverse(o=>{
  if(!o.isSkinnedMesh)return;
  if(style!=='playernew-exact'){refineOrganicGeometry(o);shapeCourtHair(o,style);}
  if(o.material.name==='ArenaShorts')shorts=o;
 });
 const skort=style==='female'&&shorts?fitCourtSkort(shorts):null;
 const ponytail=skort?addCourtPonytail(bones.Head):null;
 const rest=Object.fromEntries(tags.map(n=>[n,{position:bones[n].position.clone(),rotation:bones[n].quaternion.clone(),scale:bones[n].scale.clone()}]));
 // A genuine skinned outsole differs from the procedural proxy ankle datum.
 // Cache its low vertex indices once. During rare pitched reach actions,
 // test actual posed sole against court floor, never move an x/z lock.
 let soleProbe=null;rig.traverse(o=>{if(!o.isSkinnedMesh||!['ArenaShoes','PlayerNewOriginal','PlayerNewProOriginal','PlayerNewExactOriginal'].includes(o.material.name))return;const pos=o.geometry.attributes.position,indices={Left:[],Right:[]};for(let i=0;i<pos.count;i++)if(pos.getY(i)<(template.exact? .030/template.exact.meta.scale:.030))indices[pos.getX(i)>0?'Left':'Right'].push(i);soleProbe={mesh:o,indices};});
 // Local root translation is removed from authored locomotion; physics moves the athlete.
 const motions={};
 for(const name of ['idle-subtle','walk','jog','sprint']){const c=template.animations.find(a=>a.name===name);if(c){const tracks={};for(const track of c.tracks){const m=/^(.*)\.quaternion$/.exec(track.name);if(m&&bones[m[1]]&&track.ValueTypeName==='quaternion')tracks[m[1]]=track.createInterpolant();}motions[name]={duration:c.duration,tracks};}}
 const racket=actor.racket.clone(true);racket.name='ProRacket';racket.scale.setScalar(.86);const hand=racket.getObjectByName('ProxyGrip');if(hand)racket.remove(hand);const source=template.racketAsset??actor.racketAsset;if(source){actor.racketAsset=source;for(const child of [...racket.children])racket.remove(child);const mesh=source.clone(true);mesh.name='Grab3DRacketVisual';mesh.traverse(o=>{if(o.isMesh)extendRacketGrip(o);if(o.isMesh&&o.material.name==='Grab3DFrame'){if(!actor.grab3dFrame){actor.grab3dFrame=o.material.clone();actor.grab3dFrame.map=null;actor.grab3dFrame.color.copy(actor.racketMaterial.color);}o.material=actor.grab3dFrame;}});racket.add(mesh);}bones.RightHand.add(racket);
 const proAccessories=style==='playernew-pro'?buildProAccessories(rig,bones,proPatterns):null;
 const skeletons=new Set();
 rig.traverse(o=>{if(o.isSkinnedMesh){o.frustumCulled=false;skeletons.add(o.skeleton);}});
 group.updateMatrixWorld(true);
 for(const skeleton of skeletons)skeleton.update();
 actor.body.visible=false; // hide the old procedural body, keep its physics/canonical transforms.
 return {group,rig,bones,rest,skeletons,soleProbe,skort,ponytail,handMorph,recoveryFemale,motions,playerNewPro:style==='playernew-pro',proAccessories,sportsMotion:template.sportsMotion,locomotionPhase:0,gaitPhase:0,gaitName:'ready',gaitSample:null,baseRotations:{},racket,scale:template.exact?scale*template.exact.meta.scale:scale,tints,appearanceTints,pose:null,lastStroke:'ready',exact:template.exact?.create()??null};
}
const world=(o)=>o.getWorldPosition(V());
export function attachSolvedRacket(racket,hand,root,origin,worldQ){
 racket.position.copy(hand.worldToLocal(origin.clone()));
 racket.quaternion.copy(hand.getWorldQuaternion(Q()).invert().multiply(worldQ));
 const handScale=hand.getWorldScale(V()),worldScale=root.getWorldScale(V()).multiplyScalar(.86);
 racket.scale.set(worldScale.x/handScale.x,worldScale.y/handScale.y,worldScale.z/handScale.z);racket.updateMatrixWorld(true);
}

function aimBone(bone,child,end){const a=world(bone),old=world(child).sub(a).normalize(),dir=end.clone().sub(a).normalize();if(old.lengthSq()<.5||dir.lengthSq()<.5)return;const desired=Q().setFromUnitVectors(old,dir).multiply(bone.getWorldQuaternion(Q()));bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(desired));bone.updateMatrixWorld(true);}
function twoBone(a,target,upper,lower,hint){let axis=target.clone().sub(a),raw=axis.length();if(raw<.0001)axis.set(0,-1,0),raw=1;axis.normalize();let d=clamp(raw,Math.abs(upper-lower)+.008,upper+lower-.004),hintV=hint.clone().addScaledVector(axis,-hint.dot(axis));if(hintV.lengthSq()<1e-6)hintV=V(0,0,1).addScaledVector(axis,-axis.z);hintV.normalize();const p=(d*d+upper*upper-lower*lower)/(2*d),h=Math.sqrt(Math.max(0,upper*upper-p*p));return [a.clone().addScaledVector(axis,p).addScaledVector(hintV,h),a.clone().addScaledVector(axis,d)];}
function armTo(viz,side,target,hint){const a=viz.bones[side+'UpperArm'],b=viz.bones[side+'LowerArm'],c=viz.bones[side+'Hand'];const lens=[viz.rest[side+'LowerArm'].position.length()*viz.scale,viz.rest[side+'Hand'].position.length()*viz.scale];const [elbow,wrist]=twoBone(world(a),target,...lens,hint);aimBone(a,b,elbow);aimBone(b,c,wrist);return world(c);}
function visibleSoleY(viz,side){const q=viz.soleProbe;if(q?.rigid){let y=Infinity;const p=V();for(const o of q.rigid[side]){o.updateWorldMatrix(true,false);const a=o.geometry.attributes.position;for(let i=0;i<a.count;i++){p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld);y=Math.min(y,p.y);}}return y;}if(!q?.indices[side].length)return Infinity;const o=q.mesh,p=V();o.updateWorldMatrix(true,false);o.skeleton.update();let y=Infinity;for(const i of q.indices[side]){o.getVertexPosition(i,p);p.applyMatrix4(o.matrixWorld);y=Math.min(y,p.y);}return y;}
function legTo(viz,side,target,hint,footPitch=0,footYaw=null){const a=viz.bones[side+'UpperLeg'],b=viz.bones[side+'LowerLeg'],c=viz.bones[side+'Foot'];const [knee,ankle]=twoBone(world(a),target,viz.rest[side+'LowerLeg'].position.length()*viz.scale,viz.rest[side+'Foot'].position.length()*viz.scale,hint);aimBone(a,b,knee);aimBone(b,c,ankle);const worldFacing=(Number.isFinite(footYaw)?Q().setFromAxisAngle(V(0,1,0),footYaw):viz.group.getWorldQuaternion(Q())).multiply(Q().setFromAxisAngle(V(1,0,0),footPitch));c.quaternion.copy(c.parent.getWorldQuaternion(Q()).invert().multiply(worldFacing));c.updateMatrixWorld(true);}
function trickObstacles(viz){
 const b=viz.bones,P=n=>world(b[n]),hip=P('Hips'),chest=P('Chest'),neck=P('Neck'),o=[{a:hip.clone().add(V(0,.075,0)),b:chest,radius:.13},{a:chest,b:neck,radius:.13}];
 for(const s of ['Left','Right'])o.push({a:P(s+'UpperLeg'),b:P(s+'LowerLeg'),radius:.073},{a:P(s+'LowerLeg'),b:P(s+'Foot'),radius:.054});
 return o;
}
function trickAt(viz,type,target,wristHint=null,elbowHint=null,corridor=true){
 if(!viz?.bones||!isTrickShot(type))return null;const root=viz.group.parent,yaw=root.rotation.y,b=viz.bones,origin=world(root),right=V(Math.cos(yaw),0,-Math.sin(yaw)),forward=V(-Math.sin(yaw),0,-Math.cos(yaw)),at=(x,y,z)=>origin.clone().addScaledVector(right,x).add(V(0,y,0)).addScaledVector(forward,-z);
 const lens=[viz.rest.RightLowerArm.position.length()*viz.scale,viz.rest.RightHand.position.length()*viz.scale,.582];
 return solveTrickShotChain({type,shoulder:world(b.RightUpperArm),elbowHint:elbowHint??at(.34,type==='tweener'?.79:.98,type==='tweener'?-.15:.24),wristHint:wristHint??at(type==='tweener'?.07:.18,type==='tweener'?.57:.89,type==='tweener'?-.10:.30),tip:target,lens,obstacles:trickObstacles(viz),forward,right,origin,corridor});
}
// Cheap actor-local geometry gate for preview. On actual contact the same
// live skeleton must admit a collision-safe exact-length route. No rule or
// target is changed here. z is positive physically behind the athlete.
export function canAnimateTrick(type,x,height,z,viz=null,preview=true,actor=null,ball=null){
 const eligible=type==='behindBack'?height>=.60&&height<=1.35&&z>=.24&&z<=.72&&Math.abs(x)<=.48:type==='tweener'?height>=.48&&height<=.78&&z>=.43&&z<=.60&&Math.abs(x)<=.16:false;
 if(!eligible)return false;if(preview)return true;if(!viz)return false;
 const root=viz.group.parent,target=ball?.clone?ball.clone():root.localToWorld(V(x,height,z)),route=trickAt(viz,type,target);return type==='tweener'?true:!!route?.safe&&route.clearance>.004;
}
function contactChain(viz,target,tipHint,qa=null,strategy='adaptive',faceContext=null){
 const a=viz.bones.RightUpperArm,b=viz.bones.RightLowerArm,c=viz.bones.RightHand,root=world(a),w=world(c),lens=[viz.rest.RightLowerArm.position.length()*viz.scale,viz.rest.RightHand.position.length()*viz.scale,.582];
 const {j:original,goal,reach,reachable,targetDistance,iterations,seed,seedRacketDir}=solveVisualContactChain(root,world(b),w,tipHint,target,lens,{capture:!!qa,strategy});
 const trick=isTrickShot(viz.visualStroke)?trickAt(viz,viz.visualStroke,target,w,world(b)):null;
 const initial=anatomicalGripChain(original,lens),refined=!trick?.safe&&faceContext?refineContactFaceChain(initial,lens,faceContext):null,j=trick?.safe?trick.j:refined?.j??initial;
 if(isTrickShot(viz.visualStroke)){viz.trickSafe=!!trick?.safe;viz.trickClearance=trick?.clearance??-Infinity;if(qa)qa.trick={safe:viz.trickSafe,clearance:viz.trickClearance};}
 if(qa&&refined?.changed)qa.faceRedundancy={priorPlaneError:refined.priorFaceError,planeError:refined.face.planeError,wristTravel:refined.wristTravel,elbowTravel:refined.elbowTravel};
 if(qa)qa.chain={lens:[...lens],reach,shoulder:root.toArray(),distanceToTarget:targetDistance,goal:goal.toArray(),clampDistance:goal.distanceTo(target),reachable,seed,seedRacketDir,iterations};
 aimBone(a,b,j[1]);aimBone(b,c,j[2]);
 if(qa){const actual=[world(a),world(b),world(c)];Object.assign(qa.chain,{solved:j.map(p=>p.toArray()),residualToGoal:j[3].distanceTo(goal),residualToTarget:j[3].distanceTo(target),actualArm:actual.map(p=>p.toArray()),jointMappingErrors:actual.map((p,i)=>p.distanceTo(j[i])),solvedLengths:lens.map((_,i)=>j[i].distanceTo(j[i+1])),actualArmLengths:[actual[0].distanceTo(actual[1]),actual[1].distanceTo(actual[2])]});}
 return j[3];}
function sampleRecorded(clip,t){if(!clip?.frames?.length)return null;let u=clamp(t,0,1)*(clip.frames.length-1),i=Math.floor(u),j=Math.min(clip.frames.length-1,i+1),k=u-i;return clip.frames[i].map((v,n)=>v+(clip.frames[j][n]-v)*k);}
function sportGait(viz,actor,dt){
 const speed=Math.hypot(actor.vx,actor.vz),yaw=actor.root.rotation.y,lateral=actor.vx*Math.cos(yaw)-actor.vz*Math.sin(yaw),ahead=-actor.vx*Math.sin(yaw)-actor.vz*Math.cos(yaw);
 const name=speed<.25?'ready':Math.abs(lateral)>Math.abs(ahead)*1.08?(lateral<0?'sideLeft':'sideRight'):ahead<0?'backward':'forward',clip=viz.sportsMotion?.footwork?.[name];
 if(!clip)return null;const tempo=name==='ready'?.85:clamp(speed/1.65,.75,3.15);if(viz.gaitName!==name){viz.gaitName=name;viz.gaitPhase=0;}
 viz.gaitPhase=(viz.gaitPhase+dt*tempo/Math.max(.2,clip.duration))%1;
 const q=sampleRecorded(clip,viz.gaitPhase),alpha=1-Math.exp(-Math.max(.014,dt)*18);
 viz.gaitSample=viz.gaitSample?viz.gaitSample.map((x,i)=>x+(q[i]-x)*alpha):q;return viz.gaitSample;
}
function strokeCurve(viz,type,phase,t,base,impact=null,duration){
 const kinetic=isKineticWhipStroke(type),clock=kinetic?kineticWhipClock(type,phase,t,duration):null;
 if(clock)viz.whip=clock;
 if(viz.playerNewPro)return proStrokeGuide({type,phase,t,base,impact,duration});
 const p=kinetic?sampleKineticWhipStroke({type,phase,t,base,impact,duration}):sampleBadmintonStroke({type,phase,t,base,impact});if(!isForehandOverhead(type)||!viz.overheadClip)return p;
 const split=kinetic?.52:.43,section=phase==='dry'?(t<split?'prep':'post'):phase,u=clock?clock.joints.shoulder:phase==='dry'?(t<split?t/split:(t-split)/(1-split)):t;
 // Recorded motion supplies authentic loading curvature, not common shot
 // identity: the distinct authored release dominates after real impact.
 const gain=section==='prep'?.75:['reverseSlice','fakeSmashDrop'].includes(type)?.10:type==='drop'?.24:type==='clear'?.46:.40;
 return blendRecordedOverhead(p,viz.overheadClip,section,u,gain);
}
function shotPose(viz,actor,info,newImpact){viz.whip=null;const base=info.serving?service:viz.playerNewPro?PLAYERNEW_PRO_READY:idle,physical=supportedStrokes.has(actor.stroke)?actor.stroke:'clear';
 const chosen=actor.contactPos?visualStrokeType(physical,actor.contactPos.y,actor.contactPos.z,(actor.contactPos.x-actor.x)*actor.side):physical;
 const type=actor.swingMode==='contact'?(newImpact?chosen:viz.contactStrokeType??chosen):physical;
 if(newImpact)viz.contactStrokeType=type;
 viz.visualStroke=type;
 const previewType=info.plannedContact?visualStrokeType(info.preview,info.plannedContact.y,info.plannedContact.z,(info.plannedContact.x-actor.x)*actor.side):info.preview;
 // Cycle real overhead variants only between stroke events; never choose a
 // different clip in the middle of a swing or assign a source shot label.
 const overheadActive=(actor.swing>0&&isForehandOverhead(type))||(!info.serving&&isForehandOverhead(previewType));
 if(overheadActive&&!viz.overheadActive){const clips=viz.sportsMotion?.overhead;const i=(viz.overheadIndex=(viz.overheadIndex??-1)+1)%recordedOverheadNames.length;viz.overheadSource=recordedOverheadNames[i];viz.overheadClip=clips?.[viz.overheadSource]||null;}
 viz.overheadActive=overheadActive;
 if(newImpact)return strokeCurve(viz,type,'prep',1,base);
 if(actor.swing>0){const t=clamp(actor.swingAge/Math.max(.12,actor.strokeDuration),0,1);
  if(actor.swingMode==='dry')return strokeCurve(viz,type,'dry',t,base,null,actor.strokeDuration);
  const impact=viz.contactPose&&viz.lastContact&&actor.contactPos&&viz.lastContact.distanceToSquared(actor.contactPos)<1e-10?viz.contactPose:null;
  return strokeCurve(viz,type,'post',t,base,impact,actor.strokeDuration);
 }
 if(info.serving&&actor.swing<=0){
  const serveType=info.preview==='flickServe'?'flickServe':'shortServe';viz.visualStroke=serveType;
  if(info.serveCharge>0)return strokeCurve(viz,serveType,'prep',clamp(info.serveCharge/.44,0,.83),base);
  return strokeBasePose(base);
 }
 if(info.preview&&supportedStrokes.has(info.preview)&&!info.serving){
  const preview=previewType;viz.visualStroke=preview;
  const duration=strokePreparationWindow(preview),t=clamp(1-(info.remaining??duration)/duration,0,1);
  return strokeCurve(viz,preview,'prep',t,base);
 }
 if(!info.serving){const lunge=actor.motion?.lunge||0,dive=actor.motion?.dive||0,split=actor.motion?.split||0;
  if(dive>0)return blendStrokePose(base,sampleKineticWhipStroke({type:'diveNet',phase:'prep',t:.75,base}),Math.sin(Math.PI*clamp(dive/.72,0,1)));
  if(lunge>0)return blendStrokePose(base,sampleKineticWhipStroke({type:'lungeNet',phase:'prep',t:.75,base}),Math.sin(Math.PI*clamp(lunge/.62,0,1)));
  if(split>0)return blendStrokePose(base,{...base,off:[-.45,1.01,-.12],lean:.29},Math.sin(Math.PI*clamp(split/.36,0,1)));
 }
 return strokeBasePose(base);
}
// Only the visual rig turns toward the action's incoming contact zone. The
// simulation/camera actor root keeps its original world position and yaw.
function reachContext(viz,actor,info){
 let sample=(actor.swing>0&&isTrickShot(actor.stroke)||isTrickShot(info.preview))?null:sampleReachAction(actor.motion),synthetic=false,bird=null;
 const shot=actor.swing>0?actor.stroke:info.preview;
 // A low front-court flick still needs a planted lunge when the athlete
 // is already in reach (and therefore the rules did not request a save).
 // This is visual support only: no change to actor.motion, energy or reach.
 if(!sample&&!info.serving&&!actor.motion?.jump&&!actor.motion?.split&&shot){
  bird=actor.swing>0?actor.contactPos:info.plannedContact;
  const local=bird?actor.root.worldToLocal(V(bird.x,bird.y,bird.z)):null,visual=local?visualStrokeType(shot,bird.y,bird.z,local.x):shot;
  if(local&&local.z<-.08&&Math.abs(bird.z)<3.2&&bird.y<1.52&&/net|Lift|LowDrop/i.test(visual)){
   const dur=strokePreparationWindow(visual),u=actor.swing>0?.52+.48*clamp(actor.swingAge/Math.max(.12,actor.strokeDuration),0,1):.52*clamp(1-(info.remaining??dur)/dur,0,1);
   if(u>0&&u<1){sample=sampleReachAction({lunge:.52*(1-u)});synthetic=!!sample;}
  }
 }
 if(!sample){viz.actionName=null;viz.actionLeadAnchor=null;viz.actionLeadReleased=false;viz.group.rotation.set(0,Math.PI,0);viz.reachVisual=null;return null;}
 const root=actor.root,yaw=root.rotation.y;
 if(viz.actionName!==sample.name||sample.t<(viz.actionProgress??0)-.10){
  viz.actionName=sample.name;viz.actionDirection=reachActionDirection({x:root.position.x,z:root.position.z,yaw,vx:actor.vx,vz:actor.vz,target:synthetic?bird:info.actionTarget});
  viz.actionLeadAnchor=null;viz.actionLeadReleased=false;
 }
 viz.actionProgress=sample.t;
 const dir=viz.actionDirection,offset=shortestActionYaw(yaw,dir)*sample.w*(synthetic?.5:1),angle=yaw+offset;
 viz.group.rotation.set(0,Math.PI+offset,0);
 const forward=V(-Math.sin(angle),0,-Math.cos(angle)),right=V(Math.cos(angle),0,-Math.sin(angle));
 // A genuine high contact can require a taller body even during a save.
 // The original contact IK must remain authoritative. Taper attenuation
 // over the start of that actual follow-through, never on a dry attempt.
 const high=actor.swingMode==='contact'&&actor.contactPos&&actor.swingAge<.16?clamp((actor.contactPos.y-(sample.name==='dive'?.85:1.05))/(sample.name==='dive'?.65:.75),0,1)*(1-actor.swingAge/.16):0;
 const w=sample.w*(1-.88*high)*(synthetic?.70:1),point=a=>root.position.clone().addScaledVector(right,a[0]).add(V(0,a[1],0)).addScaledVector(forward,a[2]);
 viz.reachVisual={name:sample.name,progress:sample.t,direction:[dir.x,dir.z],weight:w,leadAnchor:null,synthetic};
 return {sample,w,high,forward,right,point,synthetic};
}
// Original reference controller owns every ordinary frame of the optional
// model. Arena contact is authoritative, so correct only the actual impact
// frame, keeping the original hand-to-racket mount unchanged.
function updateExactReference(viz,actor,dt,info){
 const hit=actor.swing>0&&actor.swingMode==='contact'&&actor.contactPos&&actor.swingAge<.10&&(!viz.lastContact||viz.lastContact.distanceToSquared(actor.contactPos)>1e-10||actor.swingAge<.001&&viz.lastContact!==actor.contactPos);
 viz.exact.apply(viz,actor,info,dt);
 const correction=viz.exactCorrection;
 if(!hit&&correction&&actor.swing>0&&actor.swingMode==='contact'&&actor.swingAge<.085){
  const k=1-clamp(actor.swingAge/.085,0,1),weight=k*k;
  viz.bones.Hips.position.addScaledVector(correction.hip,weight);
  for(const [name,q] of Object.entries(correction.rot))viz.bones[name].quaternion.multiply(Q().slerp(q,weight));
  actor.root.updateMatrixWorld(true);
 }else if(!hit)viz.exactCorrection=null;
 viz.visualStroke=actor.swing>0?actor.stroke:info.preview||'ready';viz.whip=null;viz.reachVisual=null;
 if(hit){
  const b=viz.bones,a=b.RightUpperArm,e=b.RightLowerArm,w=b.RightHand,oldHip=b.Hips.position.clone(),oldRot=Object.fromEntries(['RightUpperArm','RightLowerArm','RightHand'].map(n=>[n,b[n].quaternion.clone()])),tip=viz.racket.localToWorld(V(0,.63,0)),wrist=world(w),lens=[viz.rest.RightLowerArm.position.length()*viz.scale,viz.rest.RightHand.position.length()*viz.scale,tip.distanceTo(wrist)];
  const reach=lens.reduce((x,y)=>x+y,0)-.012,delta=actor.contactPos.clone().sub(world(a)),distance=delta.length();
  if(distance>reach+.006){const shift=delta.multiplyScalar(Math.min(.17,distance-reach+.01)/distance);shift.y=clamp(shift.y,-.08,.15);const hip=world(b.Hips);b.Hips.position.copy(b.Hips.parent.worldToLocal(hip.add(shift)));actor.root.updateMatrixWorld(true);}
  const solved=solveVisualContactChain(world(a),world(e),world(w),tip,actor.contactPos,lens,{strategy:'adaptive'});
  aimBone(a,e,solved.j[1]);aimBone(e,w,solved.j[2]);
  const actualWrist=world(w),current=viz.racket.localToWorld(V(0,.63,0)).sub(actualWrist).normalize(),goal=solved.j[3].clone().sub(actualWrist).normalize();
  const orientation=Q().setFromUnitVectors(current,goal).multiply(w.getWorldQuaternion(Q()));w.quaternion.copy(w.parent.getWorldQuaternion(Q()).invert().multiply(orientation));w.updateMatrixWorld(true);
  viz.exactCorrection={hip:b.Hips.position.clone().sub(oldHip),rot:Object.fromEntries(Object.entries(oldRot).map(([n,q])=>[n,q.invert().multiply(b[n].quaternion)]))};viz.lastContact=actor.contactPos;const actual=viz.racket.localToWorld(V(0,.63,0));viz.impact={seq:(viz.impactSequence=(viz.impactSequence||0)+1),age:actor.swingAge,error:actual.distanceTo(actor.contactPos),target:actor.contactPos.toArray(),racket:actual.toArray(),shoulder:world(a).toArray(),feet:[world(b.LeftFoot).toArray(),world(b.RightFoot).toArray()],stroke:actor.stroke,visualStroke:actor.stroke,referenceMotion:true};
  if(CONTACT_QA){(viz.contactQARows??=[]).push(viz.impact);if(viz.contactQARows.length>512)viz.contactQARows.shift();}
 }
 viz.group.updateMatrixWorld(true);for(const s of viz.skeletons)s.update();
}
export function updateProAthlete(viz,actor,dt,info){if(!viz)return;
 if(viz.exact){
  const arenaOnly=!!info.recovery||!!actor.motion?.recovery||isTrickShot(info.preview)||actor.swing>0&&isTrickShot(actor.stroke);
  if(!arenaOnly){if(viz.exactFallback){viz.exact.reset();viz.exactFallback=false;}updateExactReference(viz,actor,dt,info);return;}
  if(!viz.exactFallback){viz.pose=null;viz.exactCorrection=null;viz.exactFallback=true;}
 }

 const newImpact=actor.swing>0&&actor.swingMode==='contact'&&actor.contactPos&&actor.swingAge<.10&&(!viz.lastContact||viz.lastContact.distanceToSquared(actor.contactPos)>1e-10||actor.swingAge<.001&&viz.lastContact!==actor.contactPos);
 const speed=Math.hypot(actor.vx,actor.vz),desired=speed<.3?'idle-subtle':speed<2.2?'walk':speed<5.2?'jog':'sprint';
 const {bones,rest}=viz,motion=viz.motions[desired]||viz.motions['idle-subtle'],reach=reachContext(viz,actor,info),rw=reach?.w||0;const turn=(a,b)=>a+(b-a)*rw;
 const impactQA=newImpact&&CONTACT_QA?{stroke:actor.stroke,swingAge:actor.swingAge,root:actor.root.position.toArray(),yaw:actor.root.rotation.y,velocity:[actor.vx,actor.vz],motion:{...actor.motion},reachAction:viz.reachVisual?{...viz.reachVisual}:null,preview:info.preview??null,serving:!!info.serving,target:actor.contactPos.toArray()}:null;
 // Sample each clip in absolute rotation space. AnimationMixer's unchanged
 // value optimization is not compatible with mutating its bones with IK.
 // Explicit samples keep the visible skeleton stable during idle and motion.
 viz.locomotionPhase=(viz.locomotionPhase+Math.max(0,dt)*(desired==='idle-subtle'?1:clamp(speed/(desired==='walk'?1.5:desired==='jog'?3.4:5.7),.55,1.7)))%(motion?.duration||1);
 for(const name of tags){const t=motion?.tracks[name];const sample=t?Q().fromArray(t.evaluate(viz.locomotionPhase)):rest[name].rotation.clone();let previous=viz.baseRotations[name];if(!previous)previous=viz.baseRotations[name]=sample.clone();else previous.slerp(sample,1-Math.exp(-Math.max(dt,.016)*16));bones[name].position.copy(rest[name].position);bones[name].scale.copy(rest[name].scale);bones[name].quaternion.copy(previous).normalize();}
 const target=shotPose(viz,actor,info,newImpact),whipAmount=viz.whip&&viz.whip.progress>=.35&&viz.whip.progress<=.60?1:0;
 if(!newImpact&&actor.swing<=0&&!info.serving&&!reach&&(!info.preview||['smash','jumpSmash'].includes(info.preview))){
  const air=jumpSmashCounterbalance(actor.motion?.jump||0);
  if(air){
   // A jump without a held stroke still raises the racket, rather than
   // leaving the player in a suspended waist-high walking carriage.
   if(!info.preview){const body=sampleJumpSmashBody(actor.motion.jump);const airbornePose=sampleKineticWhipStroke({type:'jumpSmash',phase:'prep',t:body.ready,base:target});Object.assign(target,airbornePose);}
   target.off=target.off.map((v,i)=>v+(air.off[i]-v)*air.weight);
  }
 }
 if(viz.playerNewPro){const flow=proMotionFlow(viz.proMotionState,target,dt,{impact:newImpact,clock:viz.whip?.progress,rootKey:[actor.x,actor.z]});viz.proMotionState=flow.state;viz.pose=flow.pose;}else viz.pose=viz.pose?blendStrokePose(viz.pose,target,1-Math.exp(-Math.max(dt,.016)*(actor.swing>0||info.preview?32+whipAmount*26:18))):target;
 if(newImpact)viz.pose=target;
 else if(actor.swing<=0&&isTrickShot(info.preview)&&info.remaining<.08){const k=clamp(1-info.remaining/.08,0,1);viz.pose=blendStrokePose(viz.pose,target,k*k*(3-2*k));}
 const rearTurn=viz.visualStroke?.startsWith('rearBackhand')===true,backhandTurn=isBackhandVisualStroke(viz.visualStroke);
 const pose=viz.pose,gait=sportGait(viz,actor,dt),weight=actor.swing>0||info.preview||info.serving?1:.65,reachPitch=reach?.sample.pitch||0,facingYaw=actor.root.rotation.y;
 // Original rig local +Z points physically forward. Positive pitch is
 // therefore a forward hip hinge, never a backward leaning chest.
 const prepWindow=strokePreparationWindow(viz.visualStroke),preparing=actor.swing<=0&&info.preview&&!info.serving?clamp(1-(info.remaining??prepWindow)/prepWindow,0,1):0;
 const supports=actor.footTargets?.filter(f=>f&&!f.swing)||[],support=supports.length?V(supports.reduce((n,f)=>n+f.position.x,0)/supports.length-actor.root.position.x,0,supports.reduce((n,f)=>n+f.position.z,0)/supports.length-actor.root.position.z):V();
 const rootPosition=actor.root.position;
 if(viz.balanceRoot&&Math.hypot(rootPosition.x-viz.balanceRoot.x,rootPosition.z-viz.balanceRoot.z)>1.05){viz.balanceState=null;viz.gazeState=null;viz.travelState=null;viz.supportDynamics=null;viz.fatigueState=null;viz.livingState=null;viz.travelUpright=null;viz.readyGain=null;viz.readyHip=0;}
 viz.balanceRoot={x:rootPosition.x,z:rootPosition.z};
 const balance=sampleBodyBalance(viz.balanceState,{dt,vx:actor.vx,vz:actor.vz,yaw:facingYaw,lean:pose.lean,tilt:pose.tilt,serving:info.serving,preparing,ankleLift:viz.soleProbe&&!info.serving&&(info.phase==='ready'||info.phase==='flight')?.050:0,swinging:actor.swing>0,impact:newImpact,supportForward:-support.x*Math.sin(facingYaw)-support.z*Math.cos(facingYaw),supportSide:support.x*Math.cos(facingYaw)-support.z*Math.sin(facingYaw)});viz.balanceState=balance.state;
 const localX=balance.localSide,localForward=balance.localForward;
 const supportActive=!newImpact&&actor.swing<=0&&!info.serving&&!reach&&!actor.splitVisual&&!(actor.motion?.jump>0),rawDynamics=sampleGaitDynamics(actor.footTargets,{speed,localForward,localSide:localX,preparing,active:supportActive}),dynamics=easeSupportDynamics(viz.supportDynamics,rawDynamics,dt,supportActive&&preparing<.75);viz.supportDynamics=dynamics;
 const travel=sampleCourtTravel(viz.travelState,{dt,speed,localForward,localSide:localX,preparing,active:!newImpact&&actor.swing<=0&&!info.serving&&!reach&&!(actor.motion?.jump>0),split:actor.splitVisual?actor.motion?.split||0:0,feet:actor.footTargets,accelForward:balance.accelForward,accelSide:balance.accelSide});viz.travelState=travel;
 // Raise out of the receiving crouch once the shoes are actually travelling.
 // A hit, a lunge or a jump takes over immediately.
 const walking=supportActive&&!actor.motion?.exhausted&&['ready','flight'].includes(info.phase);
 const postureTarget=THREE.MathUtils.smoothstep(speed,.35,2.55)*(1-THREE.MathUtils.smoothstep(preparing,.12,.68));
 const upright=walking?THREE.MathUtils.damp(viz.travelUpright||0,postureTarget,13,Math.max(0,dt)):0;
 viz.travelUpright=upright;
 const recovery=actor.swing<=0&&!info.serving&&!reach?sampleRecoveryAnimation(info.recovery??actor.motion?.recovery):null;
 const fatigue=sampleFatiguePosture(viz.fatigueState,{fatigue:actor.motion?.fatigue,exhausted:actor.motion?.exhausted,breathPhase:actor.motion?.breathPhase,dt,speed,preparing,active:!recovery&&!newImpact&&actor.swing<=0&&!info.serving&&!reach&&!actor.splitVisual&&!(actor.motion?.jump>0)&&['ready','flight','point','interval','nextgame'].includes(info.phase)});viz.fatigueState=fatigue.state;
 // The orienting reflex is an independent, bounded visual layer. A new
 // gaze intent passes through head, shoulders then pelvis with overlap;
 // existing actual foot locks and every committed stroke still win.
 const quietService=!!info.serving&&!(info.serveCharge>.001),idlePreparation=info.preview&&!info.serving?clamp(1-preparing/.20,0,1):1;
 const livingActive=!newImpact&&actor.swing<=0&&idlePreparation>0&&(!info.serving||quietService)&&!reach&&!recovery&&!actor.splitVisual&&!(actor.motion?.jump>0)&&!actor.motion?.exhausted&&['ready','flight','point','interval','nextgame','menu'].includes(info.phase);
 const look=info.phase==='flight'||info.phase==='ready'?info.shuttle:info.opponent;
 const gx=(look?.x??actor.x)-actor.x,gz=(look?.z??actor.z)-actor.z,lookLocal=[gx*Math.cos(facingYaw)-gz*Math.sin(facingYaw),-gx*Math.sin(facingYaw)-gz*Math.cos(facingYaw)];
 const living=sampleLivingMotion(viz.livingState,{dt,seed:(viz.livingSeed??=((actor.side===1?.43:1.62)+Math.abs(actor.x)*.05)),speed,active:livingActive,weight:quietService?.65:idlePreparation,yawIntent:Math.atan2(lookLocal[0],Math.max(.40,lookLocal[1]))});viz.livingState=living.state;
 if(quietService){
  // The serving hand remains an exact left pinch and the grip does not
  // slip. Only the upper trunk and attentive head breathe in waiting.
  for(const k of ['hipYaw','spineYaw','chestYaw','hipSide','hipHeight','pressure','leftRelax'])living[k]=0;
  living.hand=[0,0,0];living.tip=[0,0,0];living.off=[0,0,0];
 }
 const readyActive=!newImpact&&actor.swing<=0&&!info.serving&&!reach&&!recovery&&!actor.splitVisual&&!(actor.motion?.jump>0)&&!actor.motion?.exhausted&&['ready','flight'].includes(info.phase);
 const readyWanted=readyStanceGain({speed,preparing,active:readyActive,fatigue:fatigue.gain});
 // Fade the ready carriage into velocity-driven locomotion, rather than
 // snapping the pelvis and wrists down on the first movement tick.
 const readyGain=readyActive?(viz.readyGain??readyWanted)+(readyWanted-(viz.readyGain??readyWanted))*(1-Math.exp(-Math.max(dt,.016)*20)):0;viz.readyGain=readyGain;
 const proReady=viz.playerNewPro?readyGain:0;
 const highPreview=['clear','smash','jumpSmash','reverseSlice','fakeSmashDrop','backhandSmash','drop','backhandDrop','rearBackhandDrop','rearBackhandSmash','rearBackhand'].includes(info.plannedContact?visualStrokeType(info.preview,info.plannedContact.y,info.plannedContact.z,(info.plannedContact.x-actor.x)*actor.side):info.preview)||info.preview==='forehand'&&viz.visualStroke==='clear',overheadContact=actor.swing>0&&(actor.contactPos?.y>1.75||highPreview);
 const jumpRemaining=actor.motion?.jump||0,jumpAttack=actor.stroke==='jumpSmash'||info.preview==='jumpSmash'||info.preview==='smash'||!info.preview&&actor.swing<=0;
 if(jumpRemaining>0){viz.jumpLandingSeen=true;viz.jumpLandingAge=null;viz.jumpAttackSeen=jumpAttack||viz.jumpAttackSeen;}
 else if(viz.jumpLandingSeen&&viz.jumpAttackSeen){viz.jumpLandingAge=Math.min(.24,(viz.jumpLandingAge??0)+Math.max(0,dt));if(viz.jumpLandingAge>=.24&&actor.swing<=0){viz.jumpLandingSeen=false;viz.jumpAttackSeen=false;viz.jumpLandingAge=null;}}
 else if(actor.swing<=0){viz.jumpLandingSeen=false;viz.jumpAttackSeen=false;viz.jumpLandingAge=null;}
 const jumpBody=!newImpact&&!reach&&!info.serving&&(jumpAttack||viz.jumpAttackSeen)?sampleJumpSmashBody(jumpRemaining,{landingAge:viz.jumpLandingAge,armed:!!info.preview,remainingToContact:info.remaining,struck:actor.swing>0}):{height:0,hipPitch:0,chestPitch:0,twist:0,roll:0};
 const landing=sampleJumpLandingBlend(jumpRemaining,viz.jumpLandingSeen,actor.stroke==='jumpSmash'&&actor.swing>0&&!newImpact&&actor.swingAge>.10),baseExtension=overheadContact?.055:info.serving?-.025:-.070+(actor.swing<=0&&highPreview?.125*overheadPreparationRise(info.remaining):0),extension=baseExtension+(-.070-baseExtension)*landing+upright*.064;
 const bhDropBrake=viz.visualStroke==='rearBackhandDrop'&&actor.swing<=0&&viz.whip?clamp((.52-viz.whip.progress)/.10,0,1):0,bhPowerPrep=bhDropBrake>0;
 const bhDrive=(viz.visualStroke==='rearBackhandSmash'||bhPowerPrep)&&actor.swingMode!=='dry'&&!reach&&!info.serving&&!jumpRemaining?sampleBackhandSmashDrive({remaining:info.preview?info.remaining:null,swingAge:actor.swingAge,swinging:actor.swing>0,impact:newImpact}):{height:0,hipPitch:0,chestPitch:0};
 if(bhPowerPrep){const gain=bhDropBrake*bhDropBrake*(3-2*bhDropBrake);for(const key of ['height','hipPitch','chestPitch'])bhDrive[key]*=gain;}
 const service=sampleServiceLoad(viz.serviceLoad,{serving:!!info.serving,following:actor.swing>0&&actor.swingMode==='contact'&&['shortServe','flickServe'].includes(actor.stroke)&&actor.swingAge<.13,dt});viz.serviceLoad=service.load;
 const trickType=isTrickShot(viz.visualStroke)?viz.visualStroke:isTrickShot(info.preview)?info.preview:null,trickGain=trickType==='tweener'?(newImpact?1:actor.swing>0?(()=>{const k=clamp((actor.swingAge-.16)/.42,0,1);return 1-k*k*(3-2*k);})():info.preview?clamp(preparing*1.8,0,1):0):0;
 const gaitLift=!newImpact&&actor.swing<=0&&gait&&!actor.footTargets?clamp(gait[12]*.27,-.022,.023):0,heightLift=actor.swing<=0&&!reach?balance.heightLift:0;
 const yawDrive=strokeTorsoYaw(viz.visualStroke,pose,weight,jumpBody.twist);
 // Locomotion may shade the stance before a shot, but during an actual
 // backhand load/release the opposite-side coil must not flip with gait.
 const bhActive=backhandTurn&&(newImpact||actor.swing>0||!!info.preview),bhWeight=bhActive?clamp((yawDrive.hip+yawDrive.spine+yawDrive.chest)/.18,0,1):0;
 const gaitYaw=(actor.swing<=0&&gait&&!actor.footTargets?clamp(gait[13]*.22,-.11,.11):0)+dynamics.hipYaw+travel.hipYaw;
 const hipYaw=yawDrive.hip+gaitYaw*(1-bhWeight)+living.hipYaw,chestYaw=yawDrive.chest+(dynamics.chestYaw+travel.chestYaw)*(1-bhWeight)+living.chestYaw;
 bones.Hips.position.set(rest.Hips.position.x-(balance.pelvisSide+dynamics.side+travel.side+service.side+living.hipSide)*(1-rw),Math.max(.54,actor.body.position.y+extension+gaitLift+heightLift+dynamics.height+travel.height+fatigue.hipHeight+living.hipHeight+jumpBody.height+bhDrive.height-.095*trickGain)/viz.scale,rest.Hips.position.z+(balance.pelvisForward+travel.forward+service.forward+.012*proReady)*(1-rw));
 bones.Hips.quaternion.copy(rest.Hips.rotation).multiply(Q().setFromEuler(new THREE.Euler(turn(balance.hipPitch*(1-.38*upright)+travel.hipPitch*(1-.54*upright)+fatigue.hipPitch+.045*proReady+jumpBody.hipPitch+bhDrive.hipPitch+.34*trickGain+(recovery?.hipPitch??0)+(actor.swing<=0&&gait&&!actor.footTargets?clamp(gait[14]*.10,-.035,.035):0),reachPitch*.76),turn(bhActive?Math.max(0,hipYaw):hipYaw,0),turn(balance.hipRoll+dynamics.hipRoll+travel.hipRoll+jumpBody.roll*.55,0))));
 bones.Spine.quaternion.copy(rest.Spine.rotation).multiply(Q().setFromEuler(new THREE.Euler(turn(balance.spinePitch*(1-.85*upright)-.025*upright+fatigue.spinePitch+.014*proReady+living.spinePitch+.20*trickGain+(recovery?.spinePitch??0),reachPitch*.16),turn(yawDrive.spine+living.spineYaw,0),turn(balance.spineRoll,0))));
 bones.Chest.quaternion.copy(rest.Chest.rotation).multiply(Q().setFromEuler(new THREE.Euler(turn(balance.chestPitch*(1-.80*upright)+travel.chestPitch*(1-.70*upright)-.028*upright+fatigue.chestPitch+living.chestPitch+jumpBody.chestPitch+bhDrive.chestPitch+.10*trickGain+(recovery?.chestPitch??0),reachPitch*.08),turn(bhActive?Math.max(0,chestYaw):chestYaw,0),turn(balance.chestRoll+dynamics.chestRoll+travel.chestRoll+jumpBody.roll*.45+living.chestRoll,0))));
 bones.Neck.quaternion.copy(rest.Neck.rotation);bones.Head.quaternion.copy(rest.Head.rotation);
 if(newImpact){viz.contactTorso=null;viz.trickSafe=null;viz.trickClearance=null;}
 else if(viz.contactTorso&&actor.swing>0&&actor.swingMode==='contact') {
  const k=clamp(1-actor.swingAge/.18,0,1);for(const [name,q] of Object.entries(viz.contactTorso))bones[name].quaternion.multiply(Q().slerp(q,k*k));
 }else viz.contactTorso=null;
 actor.root.updateMatrixWorld(true);
 if(reach){const parent=bones.Hips.parent,hip=world(bones.Hips);
  // The hidden legacy dive proxy also depresses its pelvis. At a genuine
  // high contact, attenuating the new prone pose alone would still seed a
  // too-low shoulder for the existing arm/racket chain. Restore an upright
  // hip seed only as demanded by the actual contact height, with the same
  // taper during follow-through. Low/missed dive saves remain fully prone.
  if(reach.high>0)hip.y+=(Math.max(hip.y,actor.root.position.y+.89)-hip.y)*reach.high;
  hip.lerp(reach.point([0,reach.sample.hipY,reach.sample.hipForward]),rw);bones.Hips.position.copy(parent.worldToLocal(hip));actor.root.updateMatrixWorld(true);}
 // Visual weight transfer, expressed in actor coordinates and then converted
 // to the hip parent space. Stay inside the established planted-foot reach;
 // the existing exact-contact solver owns any additional impact extension.
 if(!newImpact&&pose.hip.some(n=>Math.abs(n)>.0005)){
  const parent=bones.Hips.parent,hip=world(bones.Hips),local=actor.root.worldToLocal(hip.clone());local.x+=pose.hip[0]*.52*(1-rw);local.y+=pose.hip[1]*.45*(1-rw);local.z+=pose.hip[2]*.52*(1-rw);
  bones.Hips.position.copy(parent.worldToLocal(actor.root.localToWorld(local)));actor.root.updateMatrixWorld(true);
 }
 // At genuine contact, reach through the shoulder and hip instead of
 // stretching the rig. Small weight transfer and extension are bounded;
 // the court-space root and the planted foot targets do not move.
 if(newImpact){
  const shoulder=world(bones.RightUpperArm),towards=actor.contactPos.clone().sub(shoulder);
  const reach=(rest.RightLowerArm.position.length()+rest.RightHand.position.length())*viz.scale+.582-.014;
  const distance=towards.length(),excess=Math.max(0,distance-reach);
  if(impactQA)impactQA.shoulderShift={before:shoulder.toArray(),hipBefore:world(bones.Hips).toArray(),distance,allowed:reach,requestedExcess:excess,applied:[0,0,0]};
  if(excess>.006&&distance>.01){
   const shift=towards.multiplyScalar(Math.min(.21,excess+.014)/distance);
   shift.y=clamp(shift.y,-.085,.18);const planar=Math.hypot(shift.x,shift.z);if(planar>.16){shift.x*=.16/planar;shift.z*=.16/planar;}
   const parent=bones.Hips.parent,hip=world(bones.Hips);if(impactQA)impactQA.shoulderShift.applied=shift.toArray();bones.Hips.position.copy(parent.worldToLocal(hip.add(shift)));
   actor.root.updateMatrixWorld(true);
  }
  if(impactQA){impactQA.shoulderShift.after=world(bones.RightUpperArm).toArray();impactQA.shoulderShift.hipAfter=world(bones.Hips).toArray();}
  // If geometry still misses, rotate existing spinal links toward contact.
  // A modest 11.5° lower / 14.3° upper torso budget limits extra tilt;
  // leave hip joints, shoes and anatomical segment lengths untouched.
  const chainReach=reach+.014,desired=chainReach-.020;
  if(world(bones.RightUpperArm).distanceTo(actor.contactPos)>chainReach-.004+.006){
   const diagnostics=impactQA?{before:world(bones.RightUpperArm).toArray(),turns:[]}:null;
   for(const [name,limit] of Object.entries(torsoReachLimits)){
    const bone=bones[name],pivot=world(bone),shoulder=world(bones.RightUpperArm),turn=torsoReachTurn(pivot,shoulder,actor.contactPos,desired,limit);if(!turn)continue;
    const prior=bone.quaternion.clone(),worldQ=turn.rotation.clone().multiply(bone.getWorldQuaternion(Q()));
    bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(worldQ));
    (viz.contactTorso??={})[name]=prior.invert().multiply(bone.quaternion);actor.root.updateMatrixWorld(true);
    if(diagnostics)diagnostics.turns.push({name,pivot:pivot.toArray(),shoulderBefore:shoulder.toArray(),angle:turn.angle,distance:world(bones.RightUpperArm).distanceTo(actor.contactPos)});
   }
   if(diagnostics){diagnostics.after=world(bones.RightUpperArm).toArray();impactQA.torsoReach=diagnostics;}
  }
 }
 // Calibrated lunge lead support: once planted, never drag its x/z.
 // If the moving pelvis passes that shoe, a small anatomical vertical
 // reserve avoids an over-compressed knee as weight transfers into
 // recovery. Actual impact and court-space motion remain unchanged.
 if(reach?.sample.name==='lunge'&&!newImpact){
  let needed=0;if(reach.sample.plantLead&&viz.actionLeadAnchor&&!viz.actionLeadReleased){const hip=world(bones.RightUpperLeg),ankle=viz.actionLeadAnchor.clone();ankle.y+=.053;needed=lungeLeadReserve(hip,ankle,rest.RightLowerLeg.position.length()*viz.scale,rest.RightFoot.position.length()*viz.scale);}
  const lift=Math.max(needed,(viz.lungeLeadLift||0)*Math.exp(-Math.max(dt,.016)*20));viz.lungeLeadLift=lift;
  if(lift>.0001){const hip=world(bones.Hips);hip.y+=lift;bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));actor.root.updateMatrixWorld(true);}
 }else viz.lungeLeadLift=0;
 const yaw=actor.root.rotation.y,forward=V(-Math.sin(yaw),0,-Math.cos(yaw)),right=V(Math.cos(yaw),0,-Math.sin(yaw));
 // Use actual fixed lock targets, not the proxy leg's potentially clamped
 // endpoint. Lower the pelvis for attainable but long planted steps; a
 // small spring releases the compression after both feet are in reach.
 // Calibrate knees against the actual planted shoes after body hinge.
 // This is render-only; contact, lunge and the split-step stay authoritative.
 if(readyActive&&readyWanted>0&&actor.footTargets?.every(f=>f&&!f.swing)){
  const legs=['Left','Right'].map((side,i)=>({hip:world(bones[side+'UpperLeg']),ankle:actor.footTargets[i].position,upper:rest[side+'LowerLeg'].position.length()*viz.scale,lower:rest[side+'Foot'].position.length()*viz.scale}));
  viz.readyHip=((viz.playerNewPro?proReadyPelvisCorrection(legs):readyPelvisCorrection(legs))+Math.sin((viz.balanceState?.readyPhase||0)*Math.PI*4)*.002)*readyGain;
 }else viz.readyHip=readyActive?(viz.readyHip||0)*Math.exp(-Math.max(dt,.016)*20):0;
 if(Math.abs(viz.readyHip||0)>.0001){
  const hip=world(bones.Hips);hip.y+=viz.readyHip;bones.Hips.position.copy(bones.Hips.parent.worldToLocal(hip));actor.root.updateMatrixWorld(true);
 }
 const planted=actor.footTargets?['Left','Right'].flatMap((side,i)=>{const f=actor.footTargets[i];return f&&!f.swing?[{hip:world(bones[side+'UpperLeg']),ankle:f.position,length:(rest[side+'LowerLeg'].position.length()+rest[side+'Foot'].position.length())*viz.scale}]:[]}):[];
 // Prepare the knee before an imminent actual fast-chase plant rather
 // than dropping the pelvis only once the ankle becomes locked.
 let landingReserve=0;
 if(supportActive&&actor.footTargets?.length)for(const [i,side] of ['Left','Right'].entries()){
  const f=actor.footTargets[i];if(!f?.swing||!f.swingStyle?.fastChase||!f.target)continue;
  const remaining=clamp(f.swingDuration-f.swingAge,0,.20),w=clamp(1-remaining/.065,0,1);if(w<=0)continue;
  const hip=world(bones[side+'UpperLeg']);hip.x+=actor.vx*remaining;hip.z+=actor.vz*remaining;
  const need=visualPlantCompression([{hip,ankle:f.target,length:(rest[side+'LowerLeg'].position.length()+rest[side+'Foot'].position.length())*viz.scale}]);landingReserve=Math.max(landingReserve,need*w*w*(3-2*w));
 }
 if(!newImpact&&planted.length){const need=visualPlantCompression(planted),compression=Math.max(need,landingReserve,(viz.plantCompression||0)*Math.exp(-Math.max(dt,.016)*16));viz.plantCompression=compression;
  if(compression>.0001){const parent=bones.Hips.parent,hip=world(bones.Hips);hip.y-=compression;bones.Hips.position.copy(parent.worldToLocal(hip));actor.root.updateMatrixWorld(true);}
 }else{
  // Releasing a loaded planted leg must not snap the pelvis upright for
  // one frame in an intentional chase crossover. Retain the same decaying
  // compression until the next support arrives; true split/jump stay
  // independent, and contact always uses its exact reachable correction.
  const carry=!newImpact&&!reach&&!actor.splitVisual&&actor.swing<=0&&actor.footTargets?.every(f=>f?.swing)?Math.max(landingReserve,(viz.plantCompression||0)*Math.exp(-Math.max(dt,.016)*16)):0;
  viz.plantCompression=carry;if(carry>.0001){const parent=bones.Hips.parent,hip=world(bones.Hips);hip.y-=carry;bones.Hips.position.copy(parent.worldToLocal(hip));actor.root.updateMatrixWorld(true);}
  // At a genuine grounded impact, use only anatomically necessary pelvis
  // compression, and only when the actual arm/racket target remains safely
  // reachable. It must not exchange accurate contact for a cosmetic lock.
  if(newImpact&&planted.length){
   const need=visualPlantCompression(planted),shoulder=world(bones.RightUpperArm),reach=(rest.RightLowerArm.position.length()+rest.RightHand.position.length())*viz.scale+.582,applied=reachablePlantCompression(need,shoulder,actor.contactPos,reach);
   if(applied>.0001){
    const parent=bones.Hips.parent,hip=world(bones.Hips);hip.y-=applied;bones.Hips.position.copy(parent.worldToLocal(hip));actor.root.updateMatrixWorld(true);viz.plantCompression=applied;
   }
  }
 }
 // Look at the live shuttle in the actual chest frame, not a proxy
 // whose yaw/pitch convention is opposite the skinned athlete's. The
 // neck/head counterbalance the torso while remaining anatomically bounded.
 const chestQ=bones.Chest.getWorldQuaternion(Q()),neck=world(bones.Neck),gazeTarget=info.phase&&info.phase!=='ready'&&info.phase!=='flight'?(livingActive?info.opponent:null):info.shuttle,gazeDir=(gazeTarget?gazeTarget.clone().sub(neck):forward.clone()).applyQuaternion(chestQ.invert());
 gazeDir.y=THREE.MathUtils.lerp(gazeDir.y,Math.max(gazeDir.y,-.30),upright);
 const gaze=chestGazeAngles(gazeDir.x,gazeDir.y,gazeDir.z,viz.gazeState,dt);viz.gazeState=gaze;
 bones.Neck.quaternion.copy(rest.Neck.rotation).multiply(Q().setFromEuler(new THREE.Euler(turn(gaze.pitch*.42+fatigue.neckPitch,-.055),turn(gaze.yaw*.45+living.glanceYaw*.4,0),living.neckRoll)));
 bones.Head.quaternion.copy(rest.Head.rotation).multiply(Q().setFromEuler(new THREE.Euler(turn(gaze.pitch*.58+fatigue.headPitch+(recovery?.headTilt??0)+living.glancePitch,-.12),turn(gaze.yaw*.55+living.glanceYaw*.6,0),living.headRoll)));
 actor.root.updateMatrixWorld(true);
 // Use authoritative visual foot-lock targets, with anatomical geared legs.
 for(const [i,side] of ['Left','Right'].entries()){const lock=actor.footTargets?.[i];let foot=lock?V(lock.position.x,lock.position.y,lock.position.z):actor.legs[i].foot.getWorldPosition(V());
  // Rear-court backhand turns the pelvis and shoulders while the
  // authoritative ankle lock stays fixed. Bend the knee with that stance.
  let kneeHint=rearTurn?forward.clone().applyAxisAngle(V(0,1,0),yawDrive.hip*.65):forward.clone(),footPitch=!reach&&lock?.swing?(lock.footPitch||0):0,footYaw=!reach&&Number.isFinite(lock?.footYaw)?lock.footYaw:null;
  if(trickGain>0)kneeHint.addScaledVector(right,(i===0?-1:1)*.95*trickGain).normalize();
  if(!reach&&footYaw!==null){const toe=V(Math.sin(footYaw),0,Math.cos(footYaw));const chaseKnee=actor.swing<=0&&!info.serving&&!actor.splitVisual?clamp((speed-3.4)/1.2,0,1)*(1-clamp(preparing/.45,0,1))*clamp(Math.abs(Math.atan2(Math.sin(footYaw-facingYaw-Math.PI),Math.cos(footYaw-facingYaw-Math.PI)))/.80,0,1):0;kneeHint.lerp(toe,.28+travel.kneeGain*.17+.24*chaseKnee);if(!rearTurn)kneeHint.applyAxisAngle(V(0,1,0),travel.hipYaw*.34);}
  if(reach){const actionFoot=reach.point(reach.sample.feet[i]);foot.lerp(actionFoot,rw);foot.y=Math.max(actor.root.position.y+.077,foot.y);
   if(reach.sample.name==='lunge'&&i===1&&reach.sample.plantLead){
    if(!viz.actionLeadAnchor&&!viz.actionLeadReleased)viz.actionLeadAnchor=(reach.synthetic?foot:actionFoot).clone();
    if(viz.actionLeadAnchor){const hip=world(bones.RightUpperLeg),max=(rest.RightLowerLeg.position.length()+rest.RightFoot.position.length())*viz.scale-.009;
     if(hip.distanceTo(viz.actionLeadAnchor)<=max){foot.copy(viz.actionLeadAnchor);viz.reachVisual.leadAnchor=foot.toArray();}
     else{viz.actionLeadAnchor=null;viz.actionLeadReleased=true;}
    }
   }
   // The prone trailing knees flex upwards, never through the court. A
   // lunge lead knee bends toward the forward planted shoe.
   kneeHint=reach.sample.name==='dive'?V(0,1,0).addScaledVector(reach.forward,.12):reach.forward.clone().add(V(0,i===0?.35:.06,0));
   footPitch=reach.sample.footPitch[i]*rw;
  }
  // Use the same swing trajectory for the visual shoe and its plant.
  // A second airborne clip offset made the shoe jump at touchdown.
  // Preserve the real ballistic root; only an airborne overhead preparation
  // or jump smash uses an asymmetric, continuously phased scissor-leg guide.
  const jumpFeet=!lock&&!reach&&!info.serving&&(actor.motion?.jump||0)>0&&(info.preview==='jumpSmash'||actor.stroke==='jumpSmash'||!info.preview&&actor.swing<=0)?sampleJumpSmashFeet(actor.motion.jump):null;
  if(jumpFeet){foot.lerp(actor.root.localToWorld(V(...jumpFeet.feet[i])),jumpFeet.weight);footPitch=jumpFeet.pitch[i]*jumpFeet.weight;}
  if(!lock)foot.y=reach?foot.y+.053:Math.max(foot.y+.053,actor.root.position.y+.130);else if(!reach)foot.y=Math.max(foot.y,actor.root.position.y+.130);
  legTo(viz,side,foot,kneeHint,footPitch,footYaw);
  if((reach||lock?.swing&&Math.abs(footPitch)>.045&&foot.y-actor.root.position.y<.225)&&viz.soleProbe){
   // Pitched, calf-weighted shoe surfaces can differ from the flat ankle
   // calibration during a dive. Correct only observed floor penetration.
   const plantedLead=reach?.sample.name==='lunge'&&i===1&&reach.sample.plantLead&&!!viz.actionLeadAnchor;
   for(let j=0;j<2;j++){const dy=actor.root.position.y-visibleSoleY(viz,side);if(!(dy>.002||plantedLead&&dy<-.002))break;foot.y+=clamp(dy+.001,plantedLead?-.018:0,.06);legTo(viz,side,foot,kneeHint,footPitch,footYaw);}
  }
  if(reach&&i===1&&viz.reachVisual.leadAnchor)viz.reachVisual.leadAnchor=foot.toArray();
 }
 const local=a=>actor.root.localToWorld(V(...a));const freeMove=actor.swing<=0&&!info.preview&&!info.serving&&!reach,gaitArms=freeMove?sampleLocomotionArms(actor.footTargets,{speed,localForward,localSide:localX}):{off:[0,0,0],hand:[0,0,0],tip:[0,0,0]};const neutralCarriage=sampleNeutralCarriage({active:actor.swing<=0&&!info.serving&&!reach&&!(actor.motion?.jump>0),preparing:info.preview?preparing:0,speed});const splitCarriage=freeMove&&!!actor.splitVisual&&info.phase==='flight'&&!(actor.motion?.jump>0)? .82:0;
 const gripGain=Math.max(readyGain,splitCarriage);
 const readyGuides=readyArmGuides({gain:viz.playerNewPro?splitCarriage:gripGain,hand:pose.hand,tip:pose.tip,off:pose.off});const offGuide=readyGuides.off.map((v,i)=>v+gaitArms.off[i]+(1-readyGain)*neutralCarriage.off[i]);if(actor.swing<=0&&!info.preview&&!info.serving&&!reach&&speed>.3){offGuide[0]-=clamp(localX*.010,-.045,.045);offGuide[2]+=clamp(localForward*.012,-.055,.055);}let off=local(offGuide);if(reach)off.lerp(reach.point(reach.sample.off),rw);
 const shoulderLeft=world(bones.LeftUpperArm),holding=info.serving&&info.shuttle,gripPinch=viz.playerNewPro?V(-.028,-.100,.055):V(-.083279,-.081122,.045800);
 // Align the actual native left thumb/index pinch, not the wrist itself,
 // to the cork's upper side. The shuttle's real position never changes.
 let pinchPoint=null;
 if(holding){pinchPoint=info.shuttle.clone().add(V(0,.034,0));const axis=pinchPoint.clone().sub(shoulderLeft).normalize();off=pinchPoint.clone().addScaledVector(axis,-gripPinch.length()*viz.scale);}
 const offSupport=pinchPoint?null:freeArmSupport({shoulder:shoulderLeft,otherShoulder:world(bones.RightUpperArm),authored:off,right,forward,upper:rest.LeftLowerArm.position.length()*viz.scale,lower:rest.LeftHand.position.length()*viz.scale,uncommitted:freeMove&&!(actor.motion?.jump>0),speed,gaitOffset:gaitArms.off,stroke:viz.visualStroke,reach:reach?.sample.name??null,swinging:actor.swing>0,remaining:info.remaining});
 if(offSupport)off=offSupport.target;
 if(freeMove)off.y-=upright*.046;
 if(readyGain>0){
  const readyOff=shoulderLeft.clone().addScaledVector(right,viz.playerNewPro?-.105:-.145).addScaledVector(forward,viz.playerNewPro?.24:.29).add(V(0,viz.playerNewPro?-.245:-.105,0));
  off.lerp(readyOff,readyGain);
 }
 off.addScaledVector(right,living.off[0]).add(V(0,living.off[1],0)).addScaledVector(forward,-living.off[2]);
 if(fatigue.gain>0)off.add(V(0,fatigue.offDrop,0)).addScaledVector(forward,-fatigue.offBack);
 if(fatigue.offKneeBlend>0&&!pinchPoint)off.lerp(world(bones.LeftLowerLeg).add(V(0,.05,0)).addScaledVector(forward,.045).addScaledVector(right,-.025),fatigue.offKneeBlend);
 const recoveryHand=recovery?recoveryHandTarget(recovery,{head:bones.Head,shoulder:shoulderLeft,normal:off,forward,right,female:viz.recoveryFemale}):null;if(recoveryHand)off=recoveryHand.target;
 const offHigh=clamp((off.y-shoulderLeft.y+.08)/.38,0,1),offWrist=armTo(viz,'Left',off,recovery?right.clone().multiplyScalar(-.75).add(V(0,-.45,0)).addScaledVector(forward,-.10):offSupport?.hint??right.clone().multiplyScalar(-(.26+.46*offHigh)).add(V(0,-.95+offHigh*1.14,0)));
 if(pinchPoint){
  const hand=bones.LeftHand,old=hand.getWorldQuaternion(Q()),current=gripPinch.clone().applyQuaternion(old).normalize(),goal=pinchPoint.clone().sub(offWrist).normalize();
  const rotation=Q().setFromUnitVectors(current,goal).multiply(old);
  // Rolling about the fixed pinch direction leaves the two-fingertip
  // midpoint in place while keeping the palm in line with the forearm.
  const arm=offWrist.clone().sub(world(bones.LeftLowerArm)).normalize(),palm=V(-.010780,-.919853,.392115).applyQuaternion(rotation);
  const armPlane=arm.clone().addScaledVector(goal,-arm.dot(goal)),palmPlane=palm.clone().addScaledVector(goal,-palm.dot(goal));
  if(armPlane.lengthSq()>.001&&palmPlane.lengthSq()>.001){armPlane.normalize();palmPlane.normalize();const delta=Math.atan2(goal.dot(palmPlane.clone().cross(armPlane)),palmPlane.dot(armPlane));rotation.premultiply(Q().setFromAxisAngle(goal,delta));}
  hand.quaternion.copy(hand.parent.getWorldQuaternion(Q()).invert().multiply(rotation));hand.updateMatrixWorld(true);viz.freeHandQ=null;
 }else{const hand=bones.LeftHand,arm=offWrist.clone().sub(world(bones.LeftLowerArm)).normalize(),baseRotation=freeHandOrientation(hand.getWorldQuaternion(Q()),arm,right,forward,offHigh,viz.freeHandQ,dt),rotation=recoveryHand?recoveryPropOrientation(baseRotation,offWrist,arm,recovery,recoveryHand):baseRotation;viz.freeHandQ=rotation.clone();hand.quaternion.copy(hand.parent.getWorldQuaternion(Q()).invert().multiply(rotation));hand.updateMatrixWorld(true);}


 let tip=local(readyGuides.tip.map((v,i)=>v+living.tip[i]+gaitArms.tip[i]+(1-gripGain)*neutralCarriage.tip[i]+(i===1?fatigue.racketDrop+(fatigue.racketTipDrop||0)+(recovery?.racketDrop??0):i===2?fatigue.racketBack+(recovery?.racketBack??0):0))),wrist;if(reach&&!reach.synthetic&&!/Lift|LowDrop|^net$/i.test(viz.visualStroke))tip.lerp(reach.point(reach.sample.tip),rw);
 const desiredHand=local(readyGuides.hand.map((v,i)=>v+living.hand[i]+gaitArms.hand[i]+(1-gripGain)*neutralCarriage.hand[i]+(i===1?fatigue.racketDrop+(recovery?.racketDrop??0):i===2?fatigue.racketBack+(recovery?.racketBack??0):0)));if(reach&&!reach.synthetic&&!/Lift|LowDrop|^net$/i.test(viz.visualStroke))desiredHand.lerp(reach.point(reach.sample.hand),rw);const shoulder=world(bones.RightUpperArm);
 if(proReady>0){
  const guide=proReadyCarriage(actor.root.worldToLocal(shoulder.clone()).toArray());
  // The shoulder has already followed the crouching trunk. Rebuild the
  // wrist/stringbed around it at the true anatomical height; the living
  // micro-motion stays active and the shot wind-up fades this layer away.
  desiredHand.lerp(local(guide.hand.map((n,i)=>n+living.hand[i])),proReady);
  tip.lerp(local(guide.tip.map((n,i)=>n+living.tip[i])),proReady);
 }
 // During the actual rear power backswing, keep the arm compact as the
 // dominant foot plants. The two anatomical arm links determine the wrist
 // distance for ~110-degree flexion (70-degree interior elbow). Pull the hand and racket guide together
 // only if the authored pose is too open; the real contact IK is untouched.
 if(!newImpact&&!reach&&actor.swing<=0&&info.preview&&(viz.visualStroke==='rearBackhandSmash'||bhPowerPrep)){
  const remaining=info.remaining??1,ease=x=>{const t=clamp(x,0,1);return t*t*(3-2*t);};
  const load=ease((.31-remaining)/.08)*ease((remaining-.105)/.09)*(bhPowerPrep?ease(bhDropBrake):1);
  const upper=rest.RightLowerArm.position.length()*viz.scale,lower=rest.RightHand.position.length()*viz.scale;
  const desired=Math.sqrt(upper*upper+lower*lower-2*upper*lower*Math.cos(70*Math.PI/180)),delta=desiredHand.clone().sub(shoulder),length=delta.length();
  if(length>desired&&load>0){const shift=delta.multiplyScalar((desired-length)*load/length);desiredHand.add(shift);tip.add(shift);}
 }
 if(freeMove){desiredHand.y-=upright*.037;tip.y-=upright*.092;}
 const high=clamp((desiredHand.y-shoulder.y+.07)/.38,0,1);
 const anatomicalHint=right.clone().multiplyScalar(.30+.50*high).add(V(0,-.95+high*1.20,0));
 const strokeHint=right.clone().multiplyScalar(pose.elbow[0]).add(V(0,pose.elbow[1],0)).addScaledVector(forward,-pose.elbow[2]);
 // In load/contact the right elbow should lead UP and across the
 // non-racket side, not be pulled back by the default forehand elbow
 // bias. Actor-local forward is toward the net for either court end.
 const across=backhandTurn&&(actor.swing>0||!!info.preview)&&pose.elbow[0]<-.04;
 if(across)strokeHint.addScaledVector(forward,.12);
 const hint=anatomicalHint.lerp(strokeHint,across?.88:(actor.swing>0||!!info.preview)?.64:.22);if(proReady>0)hint.lerp(right.clone().add(V(0,.12,0)).addScaledVector(forward,.10),proReady);if(reach&&!reach.synthetic)hint.lerp(reach.right.clone().multiplyScalar(.52).addScaledVector(reach.forward,.14).add(V(0,-.52,0)),rw);
 const closedSmash=/smash/i.test(viz.visualStroke)&&viz.visualStroke!=='fakeSmashDrop'&&actor.visualOutgoing?.lengthSq()>1e-8;
 // Aim at measured outgoing flight, retaining exact contact.
 let faceAim=actor.visualOutgoing?.lengthSq()>1e-8?actor.visualOutgoing.clone().normalize():actor.visualStrikeVector;
 if(closedSmash){faceAim=actor.visualOutgoing.clone().normalize();faceAim.y=Math.min(-.075,faceAim.y);faceAim.normalize();}
 if(newImpact){
  // Seed the arm with the actual stroke family before the authoritative
  // contact IK. The solver retains the same lengths and exact ball target.
  if(impactQA)impactQA.poseSeed={desiredHand:desiredHand.toArray(),tipHint:tip.toArray(),elbowHint:hint.toArray()};armTo(viz,'Right',desiredHand,hint);tip=contactChain(viz,actor.contactPos,tip,impactQA,'adaptive',faceAim?{impulse:faceAim,forward,right,previous:viz.racketFaceQ??null,preferClosed:!!closedSmash}:null);wrist=world(bones.RightHand);viz.lastContact=actor.contactPos;
  viz.contactPose={...strokeBasePose(pose),hand:actor.root.worldToLocal(wrist.clone()).toArray(),tip:actor.root.worldToLocal(tip.clone()).toArray()};viz.pose=viz.contactPose;
  }else{
  wrist=armTo(viz,'Right',desiredHand,hint);
  // Final windup must anticipate the actual incoming high/low contact,
  // not snap from a canned wrist/racket guide to the shuttle at impact.
  // Use the physical plan (or live reachable shuttle) purely as a visual
  // hint. Never mark an impact, queue a shot, or alter actual contact.
  if(actor.swing<=0&&info.serving&&info.shuttle){
   const poised=info.shuttle.clone().add(V(-.03,-.16,-actor.side*.04));
   tip=contactChain(viz,tip.clone().lerp(poised,.80),tip,null,24);wrist=world(bones.RightHand);
  }
  if(actor.swing<=0&&!info.serving&&isTrickShot(viz.visualStroke)&&info.previewContact&&!reach){
   // Show the special's backswing and pre-contact flick BEFORE the shuttle
   // changes direction. Target is the same predicted real flight sample,
   // with a small signed approach offset that closes to zero at impact.
   // Do not use the ordinary generic chain (which can cross the torso).
   const remaining=info.remaining??1,k=clamp((.215-remaining)/.215,0,1),u=k*k*(3-2*k),rear=viz.visualStroke==='behindBack';
   if(k>0){
    const aim=info.previewContact.clone().addScaledVector(right,(rear?.12:.035)*(1-u)).addScaledVector(forward,-(rear?.15:.065)*(1-u)).add(V(0,-(rear?.17:.12)*(1-u),0));
    const route=trickAt(viz,viz.visualStroke,aim,wrist,world(bones.RightLowerArm));
    if(route?.safe){aimBone(bones.RightUpperArm,bones.RightLowerArm,route.j[1]);aimBone(bones.RightLowerArm,bones.RightHand,route.j[2]);wrist=world(bones.RightHand);tip=route.j[3];}
   }
  }else if(actor.swing<=0&&!info.serving&&info.preview&&info.previewContact&&(!reach||reach.synthetic)){
   const overhead=isForehandOverhead(viz.visualStroke),rear=viz.visualStroke?.startsWith('rearBackhand'),start=viz.whip?.progress!=null?(rear?.160:overhead?.135:.125):overhead?.150:rear?.220:.22,end=overhead?.035:rear?.040:.060;const anticipation=clamp((start-(info.remaining??1))/(start-end),0,1),smooth=anticipation*anticipation*(3-2*anticipation),weight=.94*(viz.whip?anticipation*anticipation*(.45+.55*anticipation):smooth);
   if(weight>.001){
    // Overhead release rotates around the actual wrist; a straight-line
    // interpolation between opposite shaft vectors collapses the guide
    // near zero length and creates an unnatural single-frame flip.
    let guide=tip.clone().lerp(info.previewContact,weight);
    if(viz.whip||overhead||rear){
     const from=tip.clone().sub(wrist),to=info.previewContact.clone().sub(wrist),a=from.length(),b=to.length();
     if(a>.06&&b>.06){const u=from.normalize(),d=to.normalize(),arc=new THREE.Quaternion().setFromUnitVectors(u,d),direction=u.applyQuaternion(new THREE.Quaternion().slerp(arc,weight));guide=wrist.clone().addScaledVector(direction,THREE.MathUtils.lerp(a,b,weight));}
    }
    tip=contactChain(viz,guide,tip,null,24);wrist=world(bones.RightHand);
   }
  }
 }
 // Apply the same redundancy correction to purely visual pose-guide
 // frames that did not use the contact solver; preserve the actual old tip.
 if(!newImpact){const a=bones.RightUpperArm,b=bones.RightLowerArm,c=bones.RightHand,lens=[rest.RightLowerArm.position.length()*viz.scale,rest.RightHand.position.length()*viz.scale,.582];const actualTip=wrist.clone().addScaledVector(tip.clone().sub(wrist).normalize(),lens[2]);const original=[world(a),world(b),wrist,actualTip],guide=anatomicalGripChain(original,lens),earlyRear=viz.visualStroke?.startsWith('rearBackhand')&&actor.swing<=0&&!!info.preview&&(info.remaining??0)>.22,serveRecovery=actor.stroke==='shortServe'&&actor.swing>0&&actor.swingMode==='contact',guideWeight=earlyRear?1+4*clamp((.36-(info.remaining??1))/.13,0,1):1,refined=earlyRear||serveRecovery?continuousGripChain(guide,lens,viz.previousGripChain,{forward,right,previous:viz.racketFaceQ??null,dt,guideWeight}):guide;if(refined!==original){aimBone(a,b,refined[1]);aimBone(b,c,refined[2]);wrist=world(c);tip=actualTip;}}
 // If a trick's transitional guide would intersect torso or legs,
 // recover through the nearest physically safe redundant arm route instead
 // of drawing a shaft through the player. Ordinary shots are untouched.
 if(!newImpact&&isTrickShot(viz.visualStroke)&&(actor.swing>0||info.preview)&&!reach){
  const a=bones.RightUpperArm,b=bones.RightLowerArm,c=bones.RightHand,obs=trickObstacles(viz),actualTip=wrist.clone().addScaledVector(tip.clone().sub(wrist).normalize(),.582),old=[world(a),world(b),wrist,actualTip];
  if(trickChainClearance(old,obs)<.005){
   const route=trickAt(viz,viz.visualStroke,actualTip,wrist,world(b),false);
   if(route?.safe){aimBone(a,b,route.j[1]);aimBone(b,c,route.j[2]);wrist=world(c);tip=route.j[3];}
   else{const safeHand=actor.root.localToWorld(V(.41,1.04,-.23)),safeTip=actor.root.localToWorld(V(.65,1.45,-.57));wrist=armTo(viz,'Right',safeHand,right.clone().add(V(0,-.65,0)));tip=wrist.clone().addScaledVector(safeTip.sub(wrist).normalize(),.582);}
  }
 }
 viz.previousGripChain=[world(bones.RightUpperArm),world(bones.RightLowerArm),wrist.clone(),tip.clone()];
 const d=tip.clone().sub(wrist).normalize(),origin=wrist.clone().addScaledVector(d,.04),forearm=wrist.clone().sub(world(bones.RightLowerArm)).normalize();
 // Anticipate the upcoming face plane only during the late release, then
 // carry the measured contact impulse briefly through the follow-through.
 // The actual launch always replaces this broad visual direction.
 let faceImpulse=newImpact?faceAim:null,aimWeight=1;
 if(!newImpact&&actor.swing<=0&&info.preview&&!reach){const remaining=info.remaining??1,k=clamp((.18-remaining)/.12,0,1);aimWeight=k*k*(3-2*k);if(aimWeight>0){const type=viz.visualStroke,dropDeception=['drop','backhandDrop','rearBackhandDrop','fakeSmashDrop'].includes(type)&&viz.whip?.progress<=.42,up=dropDeception||/smash/i.test(type)&&type!=='fakeSmashDrop'?-.10:/Lift|clear|rearBackhand$|flickServe/i.test(type)?.55:/net|LowDrop/i.test(type)?.27:.08;faceImpulse=V(0,up,-actor.side);}}
 else if(!newImpact&&actor.swing>0&&actor.swingMode==='contact'&&actor.visualStrikeVector&&actor.swingAge<.12){const k=clamp(1-actor.swingAge/.12,0,1);aimWeight=k*k;faceImpulse=faceAim;}
 const face=racketFaceOrientation({shaft:d,forearm,forward,right,roll:pose.roll,previous:viz.racketFaceQ??null,impulse:faceImpulse,aimWeight,contact:newImpact,dt,whip:whipAmount});
 const q=face.q;viz.racketFaceQ=q.clone();
 if(impactQA)impactQA.face={planeError:face.planeError,impulseProjection:face.impulseProjection,wristBend:face.wristBend,impulse:actor.visualStrikeVector?.toArray()??null,aim:faceAim?.toArray()??null,closed:!!closedSmash,normal:V(0,0,1).applyQuaternion(q).toArray()};

 // The static skinned grip is calibrated to handle-local +Y. Match the
 // hand's rest grasp frame to the actual solved handle rotation. This only
 // rotates the wrist mesh; the bone origin and tip chain remain untouched.
 const gripProfile=sampleGripProfile(viz.visualStroke,{remaining:info.preview?info.remaining:null,swingAge:actor.swingAge,swinging:actor.swing>0,impact:newImpact,holding:!!holding}),grip=chooseNativeGripRoll(q,forearm,gripProfile,viz.gripRoll||0,dt);viz.gripRoll=grip.roll;
 const rightHand=bones.RightHand;rightHand.quaternion.copy(rightHand.parent.getWorldQuaternion(Q()).invert().multiply(grip.q));rightHand.updateMatrixWorld(true);
 // Racket is a true child of the dominant hand. The existing solved face
 // and stringbed world transform remain exact; compensate the rig scale.
 attachSolvedRacket(viz.racket,rightHand,actor.root,origin,q);
 const pressureTarget=clamp(gripProfile.pressure+living.pressure,0,1),squeeze=newImpact?gripProfile.pressure:(viz.gripPressure??pressureTarget)+(pressureTarget-(viz.gripPressure??pressureTarget))*(1-Math.exp(-Math.max(dt,.016)*24)),pinching=!!holding||['shortServe','flickServe'].includes(actor.stroke)&&actor.swing>0&&actor.swingAge<.035,leftRelax=pinching?0:(viz.leftRelax??1)+(1+living.leftRelax-(viz.leftRelax??1))*(1-Math.exp(-Math.max(dt,.016)*12));viz.gripPressure=squeeze;viz.leftRelax=recovery?recovery.leftRelax:leftRelax;setNativeHandShape(viz.handMorph,squeeze,viz.leftRelax);updateRecoveryProps(viz,recovery,recoveryHand);
 viz.group.updateMatrixWorld(true);
 for(const skeleton of viz.skeletons)skeleton.update();
 if(newImpact&&isTrickShot(viz.visualStroke)){
  const obs=trickObstacles(viz),actual=[world(bones.RightUpperArm),world(bones.RightLowerArm),world(bones.RightHand),viz.racket.localToWorld(V(0,.63,0))],limbClear=trickChainClearance(actual,obs),racketClear=trickRacketClearance(viz.racket,obs),torsoClear=trickShaftTorsoClearance(actual,obs);
  viz.trickClearance=Math.min(viz.trickClearance??-Infinity,limbClear,racketClear);viz.trickSafe=!!viz.trickSafe&&viz.trickClearance>=-.001&&grip.wristBend<Math.PI/2&&(viz.visualStroke!=='behindBack'||torsoClear>=.08);
  viz.trickLastTrial={type:viz.visualStroke,safe:viz.trickSafe,clearance:viz.trickClearance,limbClear,racketClear,torsoClear,wrist:grip.wristBend*180/Math.PI,chain:actual.map(p=>p.toArray()),hips:world(bones.Hips).toArray(),knees:['Left','Right'].map(n=>world(bones[n+'LowerLeg']).toArray()),feet:['Left','Right'].map(n=>world(bones[n+'Foot']).toArray()),obstacles:obs.map(o=>({a:o.a.toArray(),b:o.b.toArray(),radius:o.radius}))};
  if(impactQA)impactQA.trick={safe:viz.trickSafe,clearance:viz.trickClearance,limbClear,racketClear,torsoClear};
 }
 if(impactQA)impactQA.nativeGrip={roll:grip.roll,wristBend:grip.wristBend,pressure:squeeze,leftRelax};
 if(newImpact){const tip=viz.racket.localToWorld(V(0,.63,0));viz.impact={seq:(viz.impactSequence=(viz.impactSequence||0)+1),age:actor.swingAge,error:tip.distanceTo(actor.contactPos),target:actor.contactPos.toArray(),racket:tip.toArray(),shoulder:world(bones.RightUpperArm).toArray(),feet:[world(bones.LeftFoot).toArray(),world(bones.RightFoot).toArray()],stroke:actor.stroke,visualStroke:viz.contactStrokeType??actor.stroke,overheadSource:isForehandOverhead(viz.contactStrokeType??actor.stroke)&&viz.overheadClip?viz.overheadSource:null};
  if(impactQA){const solvedTip=V(...impactQA.chain.solved[3]),actualWrist=world(bones.RightHand);Object.assign(impactQA,{visibleTip:tip.toArray(),visibleWrist:actualWrist.toArray(),tipMappingError:tip.distanceTo(solvedTip),visibleRacketLength:tip.distanceTo(actualWrist),visibleError:viz.impact.error});viz.impact.diagnostics=impactQA;(viz.contactQARows??=[]).push(viz.impact);if(viz.contactQARows.length>512)viz.contactQARows.shift();}
 }
 // Local contact pose remains attached to the athlete after impact. Never
 // drag the racket toward the old shuttle world position during follow-through.
 if(actor.contactPos&&viz.lastContact&&viz.lastContact.distanceToSquared(actor.contactPos)<1e-10)viz.lastContact=actor.contactPos;
}
