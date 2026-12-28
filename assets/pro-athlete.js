/* Arena Pro: complete licensed skinned athlete, actual locomotion clips and
 * original badminton-specific world-space contact/pose choreography.
 * Renderer only: the established game engine remains authoritative. */
import * as THREE from '../three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {clone} from './vendor/SkeletonUtils.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),Q=()=>new THREE.Quaternion(),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),ease=t=>t*t*(3-2*t);
const tags=['Hips','Spine','Chest','Neck','Head','LeftUpperArm','LeftLowerArm','LeftHand','RightUpperArm','RightLowerArm','RightHand','LeftUpperLeg','LeftLowerLeg','LeftFoot','RightUpperLeg','RightLowerLeg','RightFoot'];
const idle={hand:[.30,1.12,-.39],tip:[.43,1.69,-.58],off:[-.40,1.10,-.22],twist:0,lean:.23};
const service={hand:[.27,.99,-.30],tip:[.12,1.23,-.79],off:[-.10,1.25,-.29],twist:.18,lean:.08};
// Position targets are metres in player coordinates, not Euler-only canned
// rotations. Each clip gets independent loading, contact and recovery paths.
const strokes={
 clear:{wind:[.37,1.52,.17],tip:[.51,2.12,.43],follow:[.02,1.22,-.44],end:[-.36,1.20,-.74],off:[-.32,1.46,-.22],twist:.65,lean:-.06},
 smash:{wind:[.41,1.55,.23],tip:[.60,2.14,.48],follow:[-.11,.93,-.43],end:[-.50,.73,-.75],off:[-.30,1.54,-.28],twist:.77,lean:-.14},
 jumpSmash:{wind:[.42,1.58,.24],tip:[.63,2.18,.48],follow:[-.10,.94,-.46],end:[-.51,.72,-.76],off:[-.32,1.61,-.29],twist:.85,lean:-.15},
 forehand:{wind:[.43,1.21,.18],tip:[.94,1.39,.30],follow:[.12,1.32,-.42],end:[-.34,1.58,-.64],off:[-.40,1.22,-.15],twist:.52,lean:.06},
 backhand:{wind:[-.10,1.32,.09],tip:[-.58,1.53,.27],follow:[.26,1.39,-.36],end:[.78,1.60,-.55],off:[-.37,1.13,-.08],twist:-.58,lean:.05},
 drive:{wind:[.38,1.23,.08],tip:[.93,1.36,.12],follow:[.12,1.34,-.44],end:[-.36,1.50,-.64],off:[-.35,1.20,-.19],twist:.43,lean:.10},
 drop:{wind:[.37,1.51,.13],tip:[.52,2.03,.41],follow:[.15,1.28,-.37],end:[.06,1.28,-.96],off:[-.27,1.43,-.20],twist:.49,lean:.02},
 backhandSmash:{wind:[-.12,1.55,.12],tip:[-.54,2.00,.20],follow:[.24,1.18,-.38],end:[.72,.96,-.65],off:[-.37,1.20,-.10],twist:-.75,lean:-.04},
 backhandDrop:{wind:[-.12,1.46,.08],tip:[-.54,1.86,.20],follow:[.09,1.31,-.42],end:[.22,1.37,-1.0],off:[-.37,1.12,-.12],twist:-.50,lean:.05},
 net:{wind:[.29,1.08,-.28],tip:[.42,1.38,-.82],follow:[.21,1.15,-.41],end:[.24,1.28,-1.00],off:[-.39,.98,.05],twist:.16,lean:.17},
 lungeNet:{wind:[.31,.99,-.37],tip:[.37,1.25,-.91],follow:[.22,.98,-.47],end:[.25,1.10,-1.08],off:[-.47,1.00,.11],twist:.19,lean:.29},
 diveNet:{wind:[.33,.78,-.45],tip:[.37,1.07,-1.02],follow:[.22,.70,-.52],end:[.26,.83,-1.16],off:[-.39,.80,.20],twist:.23,lean:.38},
 shortServe:{wind:service.hand,tip:service.tip,follow:[.24,1.17,-.39],end:[.08,1.46,-.94],off:service.off,twist:.21,lean:.08},
 flickServe:{wind:service.hand,tip:service.tip,follow:[.27,1.36,-.37],end:[.19,1.80,-.78],off:service.off,twist:.31,lean:.06}
};
export async function loadProAthlete(){
 const read=async path=>{const r=await fetch(new URL(path,import.meta.url));if(!r.ok)throw Error('Sports motion unavailable');return r.json();};
 const [template,footwork,racket]=await Promise.all([new GLTFLoader().loadAsync(new URL('./court-athlete.glb',import.meta.url).href),read('./motion/accad-footwork.json'),read('./motion/racket-kinetics.json')]);template.sportsMotion={footwork:footwork.clips,racket:racket.clips};return template;
}
function rootless(clip,hips){const q=clip.clone();for(const track of q.tracks){if(track.name==='Hips.position'){for(let i=0;i<track.values.length;i+=3){track.values[i]=hips.x;track.values[i+2]=hips.z;}}}return q;}
function recolor(mat,color,number){const tint=new THREE.Color(color);const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.clearRect(0,0,128,128);x.textAlign='center';x.textBaseline='middle';x.fillStyle='#f4f6e9';x.font='900 67px Arial';x.fillText(number||'07',64,51);x.font='bold 16px Arial';x.fillText('ARENA',64,96);const mark=new THREE.CanvasTexture(c);mark.colorSpace=THREE.SRGBColorSpace;mat=mat.clone();mat.roughness=.83;mat.metalness=0;mat.onBeforeCompile=shader=>{shader.uniforms.arenaKit={value:tint};shader.uniforms.arenaMark={value:mark};shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 arenaRest;').replace('#include <begin_vertex>','#include <begin_vertex>\narenaRest=position;');shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 arenaRest;uniform vec3 arenaKit;uniform sampler2D arenaMark;').replace('#include <color_fragment>',`#include <color_fragment>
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
 vec3 cloth=arenaKit*(.49+.40*luminance)*weave;cloth=mix(cloth,arenaKit*.30,clamp(cuff*.8+sidePanel*.40+shoulderStripe*.42,0.,.88));
 diffuseColor.rgb=mix(c,cloth,smoothstep(.10,.93,fabricMask));
 vec2 markUV=vec2(.5-arenaRest.x/.24,(arenaRest.y-1.06)/.32);if(arenaRest.z<-.075&&markUV.x>=0.&&markUV.x<=1.&&markUV.y>=0.&&markUV.y<=1.){vec4 logo=texture2D(arenaMark,markUV);diffuseColor.rgb=mix(diffuseColor.rgb,logo.rgb,logo.a*fabricMask*.86);}
 `);};mat.customProgramCacheKey=()=> 'arena-court-kit-v3';return {mat,tint};}
export function makeProAthlete(template,actor,color,scale=.98,number='07'){
 const group=new THREE.Group();group.name='ArenaProAthlete';actor.root.add(group);group.rotation.y=Math.PI;group.scale.setScalar(scale);
 const rig=clone(template.scene);group.add(rig);const bones={},tints=[];
 rig.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isSkinnedMesh){o.frustumCulled=false;const kit=recolor(o.material,color,number);o.material=kit.mat;tints.push(kit.tint);
 o.castShadow=false;o.receiveShadow=false;}});
 if(tags.some(n=>!bones[n]))throw Error('Complete athlete rig required');
 const rest=Object.fromEntries(tags.map(n=>[n,{position:bones[n].position.clone(),rotation:bones[n].quaternion.clone()}]));
 // Local root translation is removed from authored locomotion; physics moves the athlete.
 const motions={};
 for(const name of ['idle-subtle','walk','jog','sprint']){const c=template.animations.find(a=>a.name===name);if(c){const tracks={};for(const track of c.tracks){const m=/^(.*)\.quaternion$/.exec(track.name);if(m&&bones[m[1]])tracks[m[1]]=track.createInterpolant();}motions[name]={duration:c.duration,tracks};}}
 const racket=actor.racket.clone(true);racket.name='ProRacket';racket.scale.setScalar(.86);const hand=racket.getObjectByName('ProxyGrip');if(hand)racket.remove(hand);actor.root.add(racket);
 actor.body.visible=false; // hide the old procedural body, keep its physics/canonical transforms.
 return {group,rig,bones,rest,motions,sportsMotion:template.sportsMotion,locomotionPhase:0,gaitPhase:0,gaitName:'ready',gaitSample:null,baseRotations:{},racket,scale,tints,pose:null,lastStroke:'ready'};
}
const world=(o)=>o.getWorldPosition(V());
function aimBone(bone,child,end){const a=world(bone),old=world(child).sub(a).normalize(),dir=end.clone().sub(a).normalize();if(old.lengthSq()<.5||dir.lengthSq()<.5)return;const desired=Q().setFromUnitVectors(old,dir).multiply(bone.getWorldQuaternion(Q()));bone.quaternion.copy(bone.parent.getWorldQuaternion(Q()).invert().multiply(desired));bone.updateMatrixWorld(true);}
function twoBone(a,target,upper,lower,hint){let axis=target.clone().sub(a),raw=axis.length();if(raw<.0001)axis.set(0,-1,0),raw=1;axis.normalize();let d=clamp(raw,Math.abs(upper-lower)+.008,upper+lower-.004),hintV=hint.clone().addScaledVector(axis,-hint.dot(axis));if(hintV.lengthSq()<1e-6)hintV=V(0,0,1).addScaledVector(axis,-axis.z);hintV.normalize();const p=(d*d+upper*upper-lower*lower)/(2*d),h=Math.sqrt(Math.max(0,upper*upper-p*p));return [a.clone().addScaledVector(axis,p).addScaledVector(hintV,h),a.clone().addScaledVector(axis,d)];}
function armTo(viz,side,target,hint){const a=viz.bones[side+'UpperArm'],b=viz.bones[side+'LowerArm'],c=viz.bones[side+'Hand'];const lens=[viz.rest[side+'LowerArm'].position.length()*viz.scale,viz.rest[side+'Hand'].position.length()*viz.scale];const [elbow,wrist]=twoBone(world(a),target,...lens,hint);aimBone(a,b,elbow);aimBone(b,c,wrist);return world(c);}
function legTo(viz,side,target,hint){const a=viz.bones[side+'UpperLeg'],b=viz.bones[side+'LowerLeg'],c=viz.bones[side+'Foot'];const [knee,ankle]=twoBone(world(a),target,viz.rest[side+'LowerLeg'].position.length()*viz.scale,viz.rest[side+'Foot'].position.length()*viz.scale,hint);aimBone(a,b,knee);aimBone(b,c,ankle);const worldFacing=viz.group.getWorldQuaternion(Q());c.quaternion.copy(c.parent.getWorldQuaternion(Q()).invert().multiply(worldFacing));c.updateMatrixWorld(true);}
function contactChain(viz,target,tipHint){const a=viz.bones.RightUpperArm,b=viz.bones.RightLowerArm,c=viz.bones.RightHand,root=world(a),w=world(c),dir=tipHint.clone().sub(w).normalize(),j=[root.clone(),world(b),w,w.clone().addScaledVector(dir,.582)],lens=[viz.rest.RightLowerArm.position.length()*viz.scale,viz.rest.RightHand.position.length()*viz.scale,.582];const reach=lens.reduce((x,y)=>x+y,0),goal=target.clone();if(goal.distanceTo(root)>reach-.004)goal.copy(root).add(target.clone().sub(root).normalize().multiplyScalar(reach-.004));
 for(let n=0;n<24;n++){j[3]=goal.clone();for(let i=2;i>=0;i--)j[i]=j[i+1].clone().add(j[i].clone().sub(j[i+1]).normalize().multiplyScalar(lens[i]));j[0]=root.clone();for(let i=0;i<3;i++)j[i+1]=j[i].clone().add(j[i+1].clone().sub(j[i]).normalize().multiplyScalar(lens[i]));if(j[3].distanceTo(goal)<.002)break;}
 aimBone(a,b,j[1]);aimBone(b,c,j[2]);return j[3];}
function sampleRecorded(clip,t){if(!clip?.frames?.length)return null;let u=clamp(t,0,1)*(clip.frames.length-1),i=Math.floor(u),j=Math.min(clip.frames.length-1,i+1),k=u-i;return clip.frames[i].map((v,n)=>v+(clip.frames[j][n]-v)*k);}
function racketClip(viz,type){const clips=viz.sportsMotion?.racket;
 if(['clear','smash','jumpSmash','drop','flickServe'].includes(type))return clips?.overhead;
 if(['backhandSmash','backhand','backhandDrop'].includes(type))return clips?.backhand;
 if(['net','lungeNet','diveNet','shortServe'].includes(type))return clips?.touchFore;return type==='drive'?clips?.touchFore:clips?.forehand;}
function recordedArc(viz,type,pose,t,section){
 const clip=racketClip(viz,type);if(!clip)return pose;const begin=section==='prep'?0:clip.peak,end=section==='prep'?clip.peak:1;
 const a=sampleRecorded(clip,begin),b=sampleRecorded(clip,end),q=sampleRecorded(clip,begin+(end-begin)*t);
 // Transfer the observed curvature, timing and counterbalance, never the
 // tennis contact point. Authored badminton endpoints and impact IK win.
 const d=q.map((x,i)=>x-(a[i]+(b[i]-a[i])*t)),gain=section==='prep'?.62:.72;
 const h=[6,7,8].map(i=>clamp(d[i]*gain,-.21,.21)),off=[9,10,11].map(i=>clamp(d[i]*.60,-.18,.18));
 return {hand:pose.hand.map((x,i)=>x+h[i]),tip:pose.tip.map((x,i)=>x+h[i]*.86),off:pose.off.map((x,i)=>x+off[i]),twist:pose.twist+clamp(d[13]*.65,-.34,.34),lean:pose.lean+clamp(d[14]*.40,-.18,.18)};
}
function sportGait(viz,actor,dt){
 const speed=Math.hypot(actor.vx,actor.vz),yaw=actor.root.rotation.y,lateral=actor.vx*Math.cos(yaw)-actor.vz*Math.sin(yaw),ahead=-actor.vx*Math.sin(yaw)-actor.vz*Math.cos(yaw);
 const name=speed<.25?'ready':Math.abs(lateral)>Math.abs(ahead)*1.08?(lateral<0?'sideLeft':'sideRight'):ahead<0?'backward':'forward',clip=viz.sportsMotion?.footwork?.[name];
 if(!clip)return null;const tempo=name==='ready'?.85:clamp(speed/1.65,.75,3.15);if(viz.gaitName!==name){viz.gaitName=name;viz.gaitPhase=0;}
 viz.gaitPhase=(viz.gaitPhase+dt*tempo/Math.max(.2,clip.duration))%1;
 const q=sampleRecorded(clip,viz.gaitPhase),alpha=1-Math.exp(-Math.max(.014,dt)*18);
 viz.gaitSample=viz.gaitSample?viz.gaitSample.map((x,i)=>x+(q[i]-x)*alpha):q;return viz.gaitSample;
}
function blendPose(a,b,w){const o={};for(const k of ['hand','tip','off'])o[k]=a[k].map((x,i)=>x+(b[k][i]-x)*w);for(const k of ['twist','lean'])o[k]=a[k]+(b[k]-a[k])*w;return o;}
const loadPose=s=>({hand:s.wind,tip:s.tip,off:s.off,twist:s.twist,lean:s.lean});
const followPose=s=>({hand:s.follow,tip:s.end,off:[-.35,.98,.06],twist:-s.twist*.46,lean:Math.max(.11,s.lean+.12)});
function shotPose(viz,actor,info){let base=info.serving?service:idle;const s=strokes[actor.stroke]||strokes.clear;
 if(actor.swing>0){let t=clamp(actor.swingAge/Math.max(.12,actor.strokeDuration),0,1);if(actor.swingMode==='dry'){if(t<.30)return blendPose(base,loadPose(s),ease(t/.30));if(t<.68)return blendPose(loadPose(s),followPose(s),ease((t-.30)/.38));return blendPose(followPose(s),base,ease((t-.68)/.32));}
  const impact=viz.contactPose&&viz.lastContact===actor.contactPos?viz.contactPose:{...loadPose(s),twist:s.twist*.10,lean:Math.max(.02,s.lean+.07)};if(t<.52){const k=clamp((t-.075)/.445,0,1);return recordedArc(viz,actor.stroke,blendPose(impact,followPose(s),ease(k)),k,'follow');}return blendPose(followPose(s),base,ease((t-.52)/.48));}
 if(info.preview&&strokes[info.preview]){const k=clamp(1-(info.remaining??.5)/.50,0,1);return recordedArc(viz,info.preview,blendPose(base,loadPose(strokes[info.preview]),ease(k)),k,'prep');}
 if(!info.serving){const lunge=actor.motion?.lunge||0,dive=actor.motion?.dive||0,split=actor.motion?.split||0;
  if(dive>0)return blendPose(base,loadPose(strokes.diveNet),Math.sin(Math.PI*clamp(dive/.72,0,1)));
  if(lunge>0)return blendPose(base,loadPose(strokes.lungeNet),Math.sin(Math.PI*clamp(lunge/.62,0,1)));
  if(split>0)return blendPose(base,{...base,off:[-.45,1.01,-.12],lean:.29},Math.sin(Math.PI*clamp(split/.36,0,1)));
 }
 return base;
}
export function updateProAthlete(viz,actor,dt,info){if(!viz)return;
 const newImpact=actor.swing>0&&actor.swingMode==='contact'&&actor.contactPos&&actor.swingAge<.10&&(!viz.lastContact||viz.lastContact.distanceToSquared(actor.contactPos)>1e-10||actor.swingAge<.001&&viz.lastContact!==actor.contactPos);
 const speed=Math.hypot(actor.vx,actor.vz),desired=speed<.3?'idle-subtle':speed<2.2?'walk':speed<5.2?'jog':'sprint';
 const {bones,rest}=viz,motion=viz.motions[desired]||viz.motions['idle-subtle'];
 // Sample each clip in absolute rotation space. AnimationMixer's unchanged
 // value optimization is not compatible with mutating its bones with IK.
 // Explicit samples keep the visible skeleton stable during idle and motion.
 viz.locomotionPhase=(viz.locomotionPhase+Math.max(0,dt)*(desired==='idle-subtle'?1:clamp(speed/(desired==='walk'?1.5:desired==='jog'?3.4:5.7),.55,1.7)))%(motion?.duration||1);
 for(const name of tags){const t=motion?.tracks[name];const sample=t?Q().fromArray(t.evaluate(viz.locomotionPhase)):rest[name].rotation.clone();let previous=viz.baseRotations[name];if(!previous)previous=viz.baseRotations[name]=sample.clone();else previous.slerp(sample,1-Math.exp(-Math.max(dt,.016)*16));bones[name].position.copy(rest[name].position);bones[name].quaternion.copy(previous);}
 const target=shotPose(viz,actor,info);viz.pose=viz.pose?blendPose(viz.pose,target,1-Math.exp(-Math.max(dt,.016)*18)):target;
 if(newImpact)viz.pose=target;
 const pose=viz.pose,gait=sportGait(viz,actor,dt),weight=actor.swing>0||info.preview||info.serving?1:.65,diveLean=.75*Math.sin(Math.PI*clamp((actor.motion?.dive||0)/.72,0,1));const facingYaw=actor.root.rotation.y,localX=actor.vx*Math.cos(facingYaw)-actor.vz*Math.sin(facingYaw),localForward=-actor.vx*Math.sin(facingYaw)-actor.vz*Math.cos(facingYaw);
 // Core weight shift and upper-body lean are applied from the rest skeleton,
 // never accumulated over previous frames. Player physics supplies root/hip.
 const overhead=(actor.swing>0&&actor.contactPos?.y>1.75)||(['clear','smash','jumpSmash','backhandSmash','drop','backhandDrop'].includes(info.preview));const extension=overhead?.055:info.serving?-.025:-.070,gaitLift=!newImpact&&actor.swing<=0&&gait?clamp(gait[12]*.60,-.048,.045):0;bones.Hips.position.set(rest.Hips.position.x-clamp(localX*.008,-.04,.04),Math.max(.54,actor.body.position.y+extension+gaitLift)/viz.scale,rest.Hips.position.z+clamp(localForward*.007,-.035,.035));
 bones.Hips.quaternion.copy(rest.Hips.rotation).multiply(Q().setFromEuler(new THREE.Euler(-pose.lean*.18-diveLean*.38-clamp(localForward*.018,-.11,.11)-(actor.swing<=0&&gait?clamp(gait[14]*.22,-.10,.10):0),-pose.twist*.18*weight+(actor.swing<=0&&gait?clamp(gait[13]*.32,-.16,.16):0),clamp(localX*.025,-.14,.14))));
 bones.Spine.quaternion.copy(rest.Spine.rotation).multiply(Q().setFromEuler(new THREE.Euler(-pose.lean*.42-diveLean*.45,-pose.twist*.26*weight,0)));
 bones.Chest.quaternion.copy(rest.Chest.rotation).multiply(Q().setFromEuler(new THREE.Euler(-pose.lean*.58-diveLean*.55,-pose.twist*.56*weight,0)));
 bones.Neck.quaternion.copy(rest.Neck.rotation).multiply(Q().setFromEuler(new THREE.Euler(0,-(actor.gaze?.yaw||0)*.20,0)));
 bones.Head.quaternion.copy(rest.Head.rotation).multiply(Q().setFromEuler(new THREE.Euler(-(actor.gaze?.pitch||0)*.35,-(actor.gaze?.yaw||0)*.35,0)));
 actor.root.updateMatrixWorld(true);
 // At genuine contact, reach through the shoulder and hip instead of
 // stretching the rig. Small weight transfer and extension are bounded;
 // the court-space root and the planted foot targets do not move.
 if(newImpact){
  const shoulder=world(bones.RightUpperArm),towards=actor.contactPos.clone().sub(shoulder);
  const reach=(rest.RightLowerArm.position.length()+rest.RightHand.position.length())*viz.scale+.582-.014;
  const distance=towards.length(),excess=Math.max(0,distance-reach);
  if(excess>.006&&distance>.01){
   const shift=towards.multiplyScalar(Math.min(.21,excess+.014)/distance);
   shift.y=clamp(shift.y,-.085,.18);const planar=Math.hypot(shift.x,shift.z);if(planar>.16){shift.x*=.16/planar;shift.z*=.16/planar;}
   const parent=bones.Hips.parent,hip=world(bones.Hips);bones.Hips.position.copy(parent.worldToLocal(hip.add(shift)));
   actor.root.updateMatrixWorld(true);
  }
 }
 const yaw=actor.root.rotation.y,forward=V(-Math.sin(yaw),0,-Math.cos(yaw)),right=V(Math.cos(yaw),0,-Math.sin(yaw));
 // Use authoritative visual foot-lock targets, with anatomical geared legs.
 for(const [i,side] of ['Left','Right'].entries()){const foot=actor.legs[i].foot.getWorldPosition(V());
  // Real captured swing-foot arc and knee timing modulate the synthetic
  // stance target. Weight-bearing planted feet remain locked in world space.
  if(gait&&actor.footTargets?.[i]?.swing&&actor.swing<=0){const n=i*3,target=actor.root.localToWorld(V(gait[n],.077+gait[n+1],gait[n+2]));const delta=target.sub(foot);delta.y=clamp(delta.y,-.07,.11);const horizontal=Math.hypot(delta.x,delta.z);if(horizontal>.16){delta.x*=.16/horizontal;delta.z*=.16/horizontal;}foot.addScaledVector(delta,.58);}
  legTo(viz,side,foot,forward);}
 const local=a=>actor.root.localToWorld(V(...a));let off=local(pose.off);if(info.serving&&info.shuttle)off=info.shuttle.clone().addScaledVector(forward,-.035);
 const shoulderLeft=world(bones.LeftUpperArm),offHigh=clamp((off.y-shoulderLeft.y+.08)/.38,0,1);armTo(viz,'Left',off,right.clone().multiplyScalar(-(.26+.46*offHigh)).add(V(0,-.95+offHigh*1.14,0)));
 let tip=local(pose.tip),wrist;
 if(newImpact){tip=contactChain(viz,actor.contactPos,tip);wrist=world(bones.RightHand);viz.lastContact=actor.contactPos;viz.contactPose={hand:actor.root.worldToLocal(wrist.clone()).toArray(),tip:actor.root.worldToLocal(tip.clone()).toArray(),off:pose.off.slice(),twist:pose.twist,lean:pose.lean};}
 else{const desiredHand=local(pose.hand),shoulder=world(bones.RightUpperArm),high=clamp((desiredHand.y-shoulder.y+.07)/.38,0,1);wrist=armTo(viz,'Right',desiredHand,right.clone().multiplyScalar(.30+.50*high).add(V(0,-.95+high*1.20,0)));}
 const d=tip.clone().sub(wrist).normalize(),origin=wrist.clone().addScaledVector(d,.04);const origQ=actor.racket.getWorldQuaternion(Q()),origDir=V(0,1,0).applyQuaternion(origQ);const q=Q().setFromUnitVectors(origDir,d).multiply(origQ);viz.racket.position.copy(actor.root.worldToLocal(origin));viz.racket.quaternion.copy(actor.root.getWorldQuaternion(Q()).invert().multiply(q));viz.racket.updateMatrixWorld(true);
 if(newImpact){const tip=viz.racket.localToWorld(V(0,.63,0));viz.impact={seq:(viz.impactSequence=(viz.impactSequence||0)+1),age:actor.swingAge,error:tip.distanceTo(actor.contactPos),target:actor.contactPos.toArray(),racket:tip.toArray(),shoulder:world(bones.RightUpperArm).toArray(),feet:[world(bones.LeftFoot).toArray(),world(bones.RightFoot).toArray()],stroke:actor.stroke};}
 // Local contact pose remains attached to the athlete after impact. Never
 // drag the racket toward the old shuttle world position during follow-through.
 if(actor.contactPos&&viz.lastContact&&viz.lastContact.distanceToSquared(actor.contactPos)<1e-10)viz.lastContact=actor.contactPos;
}
