import * as THREE from './three.module.min.js';
import {createFramePacer,frameTarget} from './assets/frame-pacing.mjs?v=184';
import {commentary} from './assets/commentary.mjs?v=2';
import {initFullscreenUX} from './assets/fullscreen-ux.mjs?v=1';
import {dailyRewards} from './assets/daily-rewards.mjs?v=1';
import {careerOVR} from './assets/career-ovr.mjs?v=1';
import {RIVAL_PROFILES,rivalProfile,rivalShotBias,rivalShotTime,rivalReaction} from './server/rival-profiles.mjs?v=158';
import {createGamepadInput,radialStick,sanitizeStickAim} from './assets/gamepad-controls.mjs?v=158';
import('./assets/model-cache.mjs?v=170').then(m=>m.pruneRetiredModels()).catch(()=>{});
let createRacketRibbon=null,clearRacketRibbon=()=>{},updateRacketRibbon=()=>{},proxyWhipClock=null;
// The lightweight proxy uses the same clock when its animation module is
// available; native rigs keep their exact IK/stroke path below.
import('./assets/badminton-kinetics.js?v=110').then(m=>{proxyWhipClock=m.kineticWhipClock;}).catch(()=>{});
import {athleteHeadGeometry} from './assets/athlete-head.js';
import {athleteHandGeometry} from './assets/athlete-hand.js';
import {athleteLimbGeometry} from './assets/athlete-limbs.js';
import {equipmentDimensions,featherBladeData,corkDomeProfile,racketStringLayout,featherFabric,corkFabric,wovenNetFabric,stitchedTapeFabric} from './assets/equipment-detail.js?v=118';
import {actionOrbitGoal,advanceActionOrbit,actionDepthFollow,landscapeSinglesFraming} from './assets/action-camera.js?v=86';
import {cameraRetreat,winningOpportunity,provablyUnreachable,eligibleImpactSlowMotion,slowClockStep} from './assets/cinematic-camera.mjs?v=86';
import {LIVE_CAMERA_LABELS,LIVE_CAMERA_ORDER,matchPressure,boardScoreModel,paintBroadcastBoard,endReactionEnvelope} from './assets/broadcast-presentation.mjs?v=158';
import {RESULT_COLORS,landingPresentation,athleteState,releasePresentation,chipPlacement,ARENA_LIGHTING as lightRig,lightGroundSlope,createCourtOcclusion} from './assets/court-presentation.js?v=219';
import {solveTrajectory,solveBackhandSmash,samplePosition,netCrossingPosition,tuneTouchDurationPure,legalLandingPure,landingFaultReason,tryTapeGraze,velocityAtPosition,TAPE_GRAZE_HEIGHT} from './server/shuttle-physics.js?v=158';
import {visualFootTarget,solveBentLeg,visualStrokeFootTarget,athleticFootOrder,visualGazeAngles,visualServeArm,visualSplitTargets,sampleBackhandPivotFoot,automaticVisualFootwork} from './server/footwork-visual.js?v=86';
import {HIT_ZONE_RADIUS,timingQuality,contactTimingGrade,moveActor,planInterception,atContactMarker,contactEligible,serviceSign,servicePositionLegal,serviceStancePosition,constrainServiceStance,servicePartnerObstructs,servicePartnerClearPosition,serviceCountdown,SERVICE_LIMIT_SECONDS,SERVICE_COUNTDOWN_SECONDS,doublesServiceCourtActor,isGameWon,planShot,swipeServeShot,swipeServePowerGrade,swipeServeProfile,markerFeedback,contactHeight,GROUND_CONTACT_HEIGHT,manualReleaseBuffer,localFatigueSpeed,localFatigueReach,localMovementCost,localStrokeCost,localFatigueSeverity,localFormatMultiplier,localFatigueAcceleration,localFatigueRecovery,localActionCost,localExhaustedShot,localBoosterAllocation,localBoosterCooldown,localBoosterAvailable,localBoosterEnergy,localShouldUseBooster,isTrickStroke,isRescueTrick,isDeceptiveTrick,deceptiveTrickEligible,trickChance,emergencyTrick,highBackhandContact,chooseSmartButton,isSmartButton,chooseAutomaticReach,REACH_SPEED,incomingFlightRate,rallyContactContext,contextualRallyStroke,rallyTacticBias,RALLY_LABELS,rallyTargetDepth,rallyStrokeDurationScale,rallyStrokeEnergyScale,spinNetWobble,netExchangeContext,netEscapeDuration,netExchangeBias,netTacticalPool} from './server/match-rules.js?v=159';
let resolveSwipeStroke=null;
const $=id=>document.getElementById(id);
initFullscreenUX();
let showFpsHud=true;try{showFpsHud=localStorage.getItem('oba_show_fps')!=='0';}catch{}
$('bcDailyBtn')?.addEventListener('click',()=>dailyRewards.open());
$('bcOvrBtn')?.addEventListener('click',()=>careerOVR.open());
$('bcPrefsBtn')?.addEventListener('click',()=>{if($('bcOptComm'))$('bcOptComm').checked=commentary.enabled;if($('bcOptFps'))$('bcOptFps').checked=showFpsHud;$('bcPrefsModal').hidden=false;});
$('bcOptComm')?.addEventListener('change',e=>commentary.setEnabled(e.target.checked));
$('bcOptFps')?.addEventListener('change',e=>{showFpsHud=!!e.target.checked;try{localStorage.setItem('oba_show_fps',showFpsHud?'1':'0');}catch{}if($('fps'))$('fps').hidden=!showFpsHud;if(phonePerfPanel&&!showFpsHud)phonePerfPanel.hidden=true;});
document.querySelectorAll('[data-bc-close]').forEach(b=>b.addEventListener('click',()=>{const t=document.getElementById(b.dataset.bcClose);if(t)t.hidden=true;}));
document.querySelectorAll('.bc-modal').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)m.hidden=true;}));
addEventListener('keydown',e=>{if(e.key==='Escape'){['bcDailyModal','bcOvrModal','bcPrefsModal'].forEach(id=>{const el=document.getElementById(id);if(el)el.hidden=true;});}else if((e.key==='p'||e.key==='P')&&!e.repeat&&!e.metaKey&&!e.ctrlKey&&!(e.target?.matches?.('input,textarea,select'))){const btn=document.querySelector('[data-arena-replay]:not([disabled])');if(btn)btn.click();}});
let canvas=$('court'); const stage=$('stage');
const mobileUI=document.body.classList.contains('mobile-ui');
if(!mobileUI)document.body.classList.add('desktop-immersive');
const useLite=new URLSearchParams(location.search).has('lite');
// Android browsers can expose a 3x/4x DPR even on a modest mobile GPU.
// Choose the device budget once, before allocating WebGL or starting a match.
const androidDevice=/Android/i.test(navigator.userAgent||'')||navigator.userAgentData?.platform==='Android';
const fullAndroidGraphics=androidDevice&&new URLSearchParams(location.search).get('modelDetail')!=='compact';
const constrainedAndroid=androidDevice&&((navigator.deviceMemory>0&&navigator.deviceMemory<=2)||(navigator.hardwareConcurrency>0&&navigator.hardwareConcurrency<=4));
const requestedFPS=Number(new URLSearchParams(location.search).get('fps'));
const presentationHz=()=>frameTarget({android:androidDevice,constrained:constrainedAndroid,requested:requestedFPS});
// Graphics are selected before each match, then locked for the full match.
// High uses a safe starting pixel budget and never changes tier in play.
const readDeviceScale=()=>Math.min(2,Math.max(1,window.devicePixelRatio||1));
let deviceScale=readDeviceScale();
// Retina desktop buffers can otherwise allocate several million multisampled
// pixels in High. Keep the same premium shaders and a fixed backing scale
// for a given viewport; never flip materials/lighting in the middle of play.
const HIGH_PIXEL_BUDGET=androidDevice&&!fullAndroidGraphics?(constrainedAndroid?480000:850000):2500000;
function highBackingScale(width=canvas.clientWidth||stage.clientWidth||innerWidth,height=canvas.clientHeight||stage.clientHeight||innerHeight){
 return Math.min(deviceScale,androidDevice&&!fullAndroidGraphics?(constrainedAndroid?1.1:1.5):2,Math.sqrt(HIGH_PIXEL_BUDGET/Math.max(1,width*height)));
}
let walkoutBacking=false,lastResizeWidth=0,lastResizeHeight=0,matchGraphicsLock=null,nextGraphicsMode=null;
const autoInitialScale=()=>Math.min(deviceScale,androidDevice&&!fullAndroidGraphics?(constrainedAndroid?.85:1):1.35);
let qualityMode=fullAndroidGraphics?'high':'auto';try{const q=new URLSearchParams(location.search).get('quality')||localStorage.getItem('arena.graphics');if(['auto','high','low'].includes(q))qualityMode=q;}catch{}
let renderScale=qualityMode==='low'?Math.min(.70,deviceScale):qualityMode==='auto'?Math.min(autoInitialScale(),highBackingScale()):highBackingScale(),autoLowDetail=qualityMode==='auto'&&!fullAndroidGraphics&&deviceScale>1.25;
let humanVariant='male',humanVariants={},maleAthleteTemplate=null,makeVariantAthlete=null,mixamoModule=null,mixamoAppearanceModule=null,mixamoDebug=null,uploadedFemaleModule=null,uploadedFemaleAppearance=null,uploadedMaleModule=null;
const retargetedModelId=pro=>pro?.retargetedModel||(pro?.uploadedFemale?'uploaded-female':null);
let renderer;let webglContextLost=false,webglRecovery=null,webglResumeWhenReady=false;let proModelStatus='lite',proUpdate=null,groundShadowModule=null;
try {if(useLite)throw new Error('Lite selected');renderer=new THREE.WebGLRenderer({canvas,antialias:!androidDevice||fullAndroidGraphics,alpha:false,stencil:false,powerPreference:'high-performance'});}
catch(e){const fresh=canvas.cloneNode();canvas.replaceWith(fresh);canvas=fresh;renderer=null;}
window.ArenaBoot?.stage(1,renderer?'Building court and graphics…':'Preparing compatibility graphics…');
const compatBadge=$('compatBadge');if(compatBadge&&!renderer){compatBadge.hidden=false;compatBadge.textContent=' · LITE';compatBadge.title=useLite?'Compatibility mode selected':'3D graphics unavailable in this browser';}
if(renderer){proModelStatus='loading';renderer.setPixelRatio(renderScale);
renderer.setClearColor(0x111c27);
renderer.outputColorSpace=THREE.SRGBColorSpace;
renderer.toneMapping=THREE.ACESFilmicToneMapping; renderer.toneMappingExposure=1.035;renderer.shadowMap.enabled=false;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;}
const crispAnisotropy=renderer?Math.max(1,Math.min(androidDevice&&!fullAndroidGraphics?4:8,renderer.capabilities.getMaxAnisotropy())):1;
const scene=new THREE.Scene();const crowdFull=[],crowdPerformance=[],crowdPhoto=[];scene.fog=new THREE.Fog(0x142432,24,60);
const camera=new THREE.PerspectiveCamera(45,window.innerWidth/Math.max(1,window.innerHeight),0.20,80);let viewYaw=0,viewTilt=0,cameraZoom=1,actualYaw=0,actionOrbit=0,cameraLook=new THREE.Vector3(0,.35,-.65),camAccumulator=0;
const v=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const mat=(color,roughness=.8)=>new THREE.MeshStandardMaterial({color,roughness});
const M={floor:mat(0x14202f,.76),court:mat(0x43876c,.86),outer:mat(0x234875,.82),line:mat(0xe4f6e5),rim:mat(0x2b4051,.60),black:mat(0x101c27),stand:mat(0x17222c,.93),metal:mat(0x9caab1),net:mat(0xbbd8dc),skin:mat(0xbe8966),skin2:mat(0x9a654b),hair:mat(0x201e1e),shoe:mat(0xe6edf2),player:mat(0xb7ec55),rival:mat(0xee795b),short:mat(0x18272e),white:mat(0xfafde9),cork:mat(0xf2e5b7)};
function mesh(geo,material,x,y,z,parent=scene){const o=new THREE.Mesh(geo,material);o.position.set(x,y,z);parent.add(o);return o;}
const box=(x,y,z,w,h,d,m,p=scene)=>mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,p);
const sphere=(x,y,z,r,m,p=scene)=>mesh(new THREE.SphereGeometry(r,16,12),m,x,y,z,p);
const cyl=(x,y,z,r1,r2,h,m,p=scene,n=12)=>mesh(new THREE.CylinderGeometry(r1,r2,h,n),m,x,y,z,p);
// Broadcast lighting: a brighter neutral overhead key separates the
// silhouette, with balanced fill and a cool rim. Keep one shadow-casting
// light and enough directional contrast to retain material and athlete form.
if(renderer)renderer.toneMappingExposure=Math.min(1.12,(lightRig.exposure||1.035)*1.04);
const arenaHemisphere=new THREE.HemisphereLight(lightRig.sky,lightRig.ground,lightRig.ambient);scene.add(arenaHemisphere);
const key=new THREE.DirectionalLight(lightRig.keyColor,lightRig.keyIntensity);key.position.set(...lightRig.keyPosition);scene.add(key);
const courtShadowSlope=lightGroundSlope(lightRig.keyPosition);
key.castShadow=true;key.shadow.mapSize.set(mobileUI?512:1024,mobileUI?512:1024);Object.assign(key.shadow.camera,{left:-8.8,right:8.8,top:9.5,bottom:-9.5,near:1,far:26});key.shadow.camera.updateProjectionMatrix();key.shadow.bias=-.00015;key.shadow.normalBias=.024;
const fill=new THREE.DirectionalLight(lightRig.fillColor,lightRig.fillIntensity);fill.position.set(...lightRig.fillPosition);scene.add(fill);
const rimLight=new THREE.DirectionalLight(lightRig.rimColor,lightRig.rimIntensity);rimLight.position.set(...lightRig.rimPosition);scene.add(rimLight);
const led=new THREE.MeshBasicMaterial({color:0xb8ff72}),blueLED=new THREE.MeshBasicMaterial({color:0x249bb3}),lightLED=new THREE.MeshBasicMaterial({color:0xe9fbff});
const seatColors=[mat(0x243d53),mat(0x304e65),mat(0x243f48),mat(0x1c3048)];
const concrete=mat(0x374756,.95), railMat=mat(0x687f90,.64), trimMat=mat(0x233643,.72), acoustic=mat(0x2b4051,.95), plaster=mat(0x455a6b,.96), doorMat=mat(0x253644,.86);
// Selective PBR surfaces: the playable mat, its apron and the surrounding
// walk zone retain physical material response. Crowd/architecture keep the
// lower-cost diffuse path; this is not a global shader-cost increase.
const premiumSurfaceMaterials=new Set([M.court,M.outer,M.floor,M.line]);
let premiumMaps=null,stadiumReflection=null,stadiumReflectionFactory=null;const premiumDetail=[];
let walkoutModule=null;if(renderer)try{walkoutModule=await import('./assets/match-walkout.mjs?v=166');}catch(e){console.warn('Walk-out animation unavailable',e);}
if(renderer){
 const {createPremiumCourt,createStadiumReflection}=await import('./assets/premium-court.js?v=126');const maps=premiumMaps=createPremiumCourt(crispAnisotropy);stadiumReflectionFactory=createStadiumReflection;
 M.court.name='ArenaSportMatPVC';M.court.color.setHex(0xffffff);M.court.map=maps.court;M.court.normalMap=maps.courtNormal;M.court.normalScale.set(.30,.30);M.court.roughness=.78;M.court.metalness=.005;
 M.outer.name='ArenaSafetyApron';M.outer.color.setHex(0x25466d);M.outer.map=maps.outer;M.outer.roughness=.72;M.outer.metalness=.005;
 M.floor.name='ArenaEngineeredMaple';M.floor.color.setHex(0xdacdc0);M.floor.map=maps.walk;M.floor.roughness=.76;M.floor.metalness=0;
 M.line.name='ArenaPaintedCourtLines';M.line.color.setHex(0xf0f3ed);M.line.map=maps.line;M.line.roughness=.78;M.line.metalness=0;

}

// No broad floor polygon underneath the mat: an actual frame around each
// surface eliminates intersecting layers and transient diagonal occlusion.
function ringSlab(x,y,z,w,h,d,m){const o=box(x,y,z,w,h,d,m);if(renderer&&(m===M.floor||m===M.outer)){
 // Give the independently batched apron slabs consistent real-world tile
 // dimensions. Long wood plank joins now align around the entire court.
 const p=o.geometry.attributes.position,n=o.geometry.attributes.normal,uv=o.geometry.attributes.uv,meters=m===M.floor?2.8:3.4;
 for(let i=0;i<p.count;i++)if(n.getY(i)>.5)uv.setXY(i,(p.getX(i)+x)/meters,(p.getZ(i)+z)/meters);uv.needsUpdate=true;
 }return o;}
function floorRing(iw,id,ow,od,y,h,m){const w=(ow-iw)/2,d=(od-id)/2;if(w>0)for(const side of [-1,1])ringSlab(side*(iw+w)/2,y,0,w,h,od,m);if(d>0)for(const side of [-1,1])ringSlab(0,y,side*(id+d)/2,iw,h,d,m);}
// BWF/BGL-style tournament mat: 7.4×15.0m green PVC mat extending beyond the 6.1×13.4m regulation lines.
const MAT_W=7.4,MAT_L=15.0;
floorRing(11.72,17.3,31,37,-.17,.30,M.floor);
floorRing(11.52,17.1,11.72,17.3,-.098,.18,trimMat);
floorRing(MAT_W,MAT_L,11.52,17.1,-.048,.12,M.outer);
box(0,.01,0,MAT_W,.035,MAT_L,M.court);
const stripe=(x,z,w,d)=>box(x,.035,z,w,.012,d,M.line);
[-3.05,-2.59,2.59,3.05].forEach(x=>stripe(x,0,.043,13.4));
[-6.7,-5.94,-1.98,1.98,5.94,6.7].forEach(z=>stripe(0,z,6.1,.043));
stripe(0,-4.34,.043,4.72);stripe(0,4.34,.043,4.72);
// Keep the outer shell separate from the court for elevated/side-camera cutaways.
const sideShells=[new THREE.Group(),new THREE.Group()],endShell=new THREE.Group(),roofShell=new THREE.Group();scene.add(...sideShells,endShell,roofShell);
// A purpose-built indoor bowl. Each grandstand has real stepped treads,
// open aisles, individual seat shells, and seated spectators facing the court.
// Geometry is procedural/original and never touches the playing surface.
const crowdSkin=mat(0xffffff,.93),crowdCloth=mat(0xffffff,.92),crowdHair=mat(0xffffff,.95),crowdTrousers=mat(0x29343f,.93),crowdShoes=mat(0x9ba5a5,.92);
const crowdShirts=[0x526c80,0x9e4b48,0x52796e,0xc0a06e,0x54657e,0x796d89,0xd1d4d1,0x3a505e,0x7b934f,0x884f55,0x40566f,0x8d765c];
const crowdSkins=[0xc99372,0xa47757,0xe0b89a,0x84583f,0xb58d70,0x694938];
const crowdHairs=[0x2c2727,0x4b352b,0x352c23,0x66605a,0x191b22];
// Original generated spectator atlas, alpha-cut silhouettes seated on the
// geometric chairs. One batched draw per section, with offline 3D fallback.
let crowdAtlasReady=false,crowdAtlasMaterial=null,crowdPhotoLocked=null,stadiumArchitecture=null,stadiumModule=null;
if(renderer){
 const atlas=new THREE.TextureLoader().load(new URL('./assets/arena-crowd-v52.webp?v=118',import.meta.url).href,()=>{crowdAtlasReady=true;setSceneDetail();},undefined,()=>{crowdAtlasReady=false;setSceneDetail();});
 atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=crispAnisotropy;
 crowdAtlasMaterial=new THREE.MeshBasicMaterial({map:atlas,color:0xe0e5e9,side:THREE.DoubleSide,alphaTest:.40,toneMapped:false,vertexColors:true});
 crowdAtlasMaterial.name='ArenaSpectatorAtlas';
}
function addCrowdPortraits(g,people,yaw,worldX,worldZ,seed){
 if(!crowdAtlasMaterial)return;
 const p=[],uv=[],ix=[],colors=[];const a=Math.cos(yaw),b=Math.sin(yaw),cx=a*(-worldX)-b*(11-worldZ),cz=b*(-worldX)+a*(11-worldZ);
 for(const e of people){
  const h=1.11*(.94+(e.q%11)*.011),w=h*.75,base=e.top-.025,centerZ=-e.depth+.18;
  const turn=Math.max(-.50,Math.min(.50,Math.atan2(cx-e.u,cz-centerZ))),c=Math.cos(turn),s=Math.sin(turn),n=p.length/3;
  // Preserve physical seat occupancy while lightly varying the original sprite/flip.
  let hash=Math.imul(e.id+1,0x9e3779b1)^Math.imul(seed,0x85ebca6b);hash=Math.imul(hash^(hash>>>16),0x7feb352d);hash=Math.imul(hash^(hash>>>15),0x846ca68b);hash^=hash>>>16;const k=hash&15,col=k%4,row=Math.floor(k/4),u0=col/4+.002,u1=(col+1)/4-.002,v0=1-(row+1)/4+.002,v1=1-row/4-.002;
  for(const [x,y] of [[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]])p.push(e.u+x*c,base+y,centerZ-x*s);
  if(hash&16)uv.push(u1,v0,u0,v0,u0,v1,u1,v1);else uv.push(u0,v0,u1,v0,u1,v1,u0,v1);
  const shade=Math.max(.55,.94-e.r*.061)*(.92+.08*(e.q%5)/4);for(let j=0;j<4;j++){const lower=j<2?.82:1;colors.push(shade*lower,shade*lower,Math.min(1,shade*lower*1.04));}
  ix.push(n,n+1,n+2,n,n+2,n+3);
 }
 const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(ix);geometry.computeBoundingSphere();
 const m=new THREE.Mesh(geometry,crowdAtlasMaterial);m.visible=crowdAtlasReady;g.add(m);crowdPhoto.push(m);
}

function grandstand(parent,x,z,yaw,rows,seed){
 const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=yaw;parent.add(g);
 const slots=[],spectators=[],spacing=.75, pitch=.91, rise=.64;
 // Four blocks of five chairs with distinct stepped circulation gaps.
 for(let r=0;r<rows;r++){
  const depth=.47+r*pitch, top=.55+r*rise;
  box(0,top/2,-depth,18.05,top,pitch,concrete,g);
  box(0,top-.035,-depth+.44,18.05,.07,.025,trimMat,g);
  for(const aisle of [-4.55,0,4.55]){
   for(let k=0;k<3;k++){const hy=top-rise+(k+1)*rise/3;if(hy>0)box(aisle,hy/2,-depth+.31-k*.30,.90,hy,.30,railMat,g);}
   box(aisle,top+.018,-depth+.40,.82,.035,.035,lightLED,g);
  }
  for(let block=0;block<4;block++)for(let n=0;n<5;n++){
   const u=(block-1.5)*4.55+(n-2)*spacing;
   const id=slots.length;slots.push({u,depth,top,col:(block+(r%2))%4});
   const q=((id+seed)*137+((id+3)*17)%31)%101;
   if(q>13)spectators.push({u,depth,top,q,id,r});
  }
 }
 for(const aisle of [-4.55,0,4.55])for(let r=0;r<rows;r++){
  const y=.55+r*rise,d=.47+r*pitch;
  box(aisle+.48,y+.41,-d,.035,.83,.035,railMat,g);
  if(r+1<rows)segment(g,v(aisle+.48,y+.82,-d),v(aisle+.48,y+rise+.82,-d-pitch),.024,.024,railMat);
 }
 // Front stainless balustrade and a continuous LED fascia below the sightline.
 box(0,.375,.02,18.2,.72,.16,trimMat,g);
 box(0,.77,.08,18.15,.045,.055,blueLED,g);
 for(let u=-8.5;u<=8.6;u+=1.7)box(u,.94,-.015,.035,.42,.045,railMat,g);
 box(0,1.16,-.015,18.2,.055,.065,railMat,g);
 if(renderer){
  const obj=new THREE.Object3D(),color=new THREE.Color(),normalMatrix=new THREE.Matrix3(),p3=new THREE.Vector3(),n3=new THREE.Vector3();
  const batches=new Map(),fullMaterial=mat(0xffffff,.93),lowMaterial=mat(0xffffff,.93);
  fullMaterial.vertexColors=lowMaterial.vertexColors=true;
  // Bake static seated figures to indexed vertex-color batches, one per LOD
  // and grandstand. Different clothes/skin remain visible without dozens of
  // draw calls. No animation, shadows, textures or extra shader passes.
  const part=(geometry,material,entries,write,detail)=>{
   const target=detail?(detail==='full'?fullMaterial:lowMaterial):material;
   let data=batches.get(target);
   if(!data){data={p:[],n:[],c:[],i:[],detail};batches.set(target,data);}
   const ps=geometry.getAttribute('position'),ns=geometry.getAttribute('normal'),ix=geometry.index;
   entries.forEach((e,i)=>{
    obj.position.set(0,0,0);obj.rotation.set(0,0,0);obj.scale.set(1,1,1);write(e,obj,i);obj.updateMatrix();normalMatrix.getNormalMatrix(obj.matrix);
    const offset=data.p.length/3;
    if(detail){color.copy(material.color);if(e.tint!==undefined)color.setHex(e.tint);}
    for(let j=0;j<ps.count;j++){
     p3.fromBufferAttribute(ps,j).applyMatrix4(obj.matrix);n3.fromBufferAttribute(ns,j).applyNormalMatrix(normalMatrix);
     data.p.push(p3.x,p3.y,p3.z);data.n.push(n3.x,n3.y,n3.z);if(detail)data.c.push(color.r,color.g,color.b);
    }
    for(let j=0;j<(ix?.count??ps.count);j++)data.i.push(offset+(ix?ix.getX(j):j));
   });
   geometry.dispose();
  };
  // Thick tapered cushions, narrow dark lower hinges, and sculpted backs.
  for(let col=0;col<4;col++){
   const a=slots.filter(s=>s.col===col);
   part(new THREE.BoxGeometry(.59,.12,.47),seatColors[col],a,(e,o)=>o.position.set(e.u,e.top+.24,-e.depth+.04));
   part(new THREE.BoxGeometry(.54,.035,.41),seatColors[col],a,(e,o)=>o.position.set(e.u,e.top+.315,-e.depth+.04));
   part(new THREE.BoxGeometry(.58,.44,.115),seatColors[col],a,(e,o)=>{o.position.set(e.u,e.top+.47,-e.depth-.25);o.rotation.x=-.13;});
   part(new THREE.BoxGeometry(.51,.39,.04),seatColors[col],a,(e,o)=>{o.position.set(e.u,e.top+.47,-e.depth-.18);o.rotation.x=-.13;});
  }
  // Visible molded pedestal and armrest trim. One call for the whole section.
  part(new THREE.BoxGeometry(.08,.21,.34),trimMat,slots.flatMap(e=>[-1,1].map(k=>({...e,k}))),(e,o)=>o.position.set(e.u+e.k*.315,e.top+.29,-e.depth+.025));
  const people=spectators.map(e=>({...e,slant:(e.q%9-4)*.018,ht:.94+(e.q%11)*.011,turn:(e.q%13-6)*.028,
   shirt:crowdShirts[(e.id*7+seed)%crowdShirts.length],skin:crowdSkins[(e.id*3+e.q)%crowdSkins.length],hair:crowdHairs[(e.id+e.q)%crowdHairs.length]}));
  addCrowdPortraits(g,people,yaw,x,z,seed);
  const head=(e,o)=>{o.position.set(e.u+e.slant,e.top+e.ht+.05,-e.depth+.015);o.rotation.y=e.turn;o.scale.set(.91,1.16,.91);};
  const torso=(e,o)=>{o.position.set(e.u+e.slant*.4,e.top+e.ht-.23,-e.depth-.035);o.rotation.set(-.10,e.turn,e.slant);o.scale.set(1,.98+(e.q%5)*.02,.88);};
  const hair=(e,o)=>{o.position.set(e.u+e.slant,e.top+e.ht+.115,-e.depth-.017);o.rotation.y=e.turn;o.scale.set(.95,.68,.96);};
  const arms=people.flatMap(e=>[-1,1].map(k=>({...e,k,tint:e.shirt})));
  const legs=people.flatMap(e=>[-1,1].map(k=>({...e,k})));
  const arm=(e,o)=>{o.position.set(e.u+e.k*.175+e.slant*.2,e.top+e.ht-.29,-e.depth+.06);o.rotation.set(-.80,e.turn,e.k*.24);};
  const forearm=(e,o)=>{o.position.set(e.u+e.k*.145,e.top+e.ht-.365,-e.depth+.19);o.rotation.set(-1.32,e.turn,-e.k*.15);};
  const thigh=(e,o)=>{o.position.set(e.u+e.k*.082,e.top+.36,-e.depth+.17);o.rotation.x=Math.PI/2;};
  const shin=(e,o)=>{o.position.set(e.u+e.k*.087,e.top+.17,-e.depth+.32);o.rotation.x=-.18;};
  const shoe=(e,o)=>o.position.set(e.u+e.k*.087,e.top+.045,-e.depth+.37);
  const heads=people.map(e=>({...e,tint:e.skin})),torsos=people.map(e=>({...e,tint:e.shirt})),hairs=people.map(e=>({...e,tint:e.hair}));
  part(new THREE.SphereGeometry(.103,8,5),crowdSkin,heads,head,'full');
  part(new THREE.CylinderGeometry(.15,.12,.32,7),crowdCloth,torsos,torso,'full');
  part(new THREE.SphereGeometry(.104,7,4),crowdHair,hairs,hair,'full');
  part(new THREE.CylinderGeometry(.046,.055,.23,6),crowdCloth,arms,arm,'full');
  part(new THREE.CylinderGeometry(.035,.045,.19,5),crowdSkin,arms.map(e=>({...e,tint:e.skin})),forearm,'full');
  part(new THREE.CylinderGeometry(.072,.071,.30,6),crowdTrousers,legs,thigh,'full');
  part(new THREE.CylinderGeometry(.053,.061,.29,6),crowdTrousers,legs,shin,'full');
  part(new THREE.BoxGeometry(.12,.085,.22),crowdShoes,legs,shoe,'full');
  // Lightweight distant silhouettes retain the same seat occupancy and colors.
  part(new THREE.SphereGeometry(.103,5,3),crowdSkin,heads,head,'low');
  part(new THREE.CylinderGeometry(.15,.12,.32,5,1),crowdCloth,torsos,torso,'low');
  part(new THREE.SphereGeometry(.104,5,3),crowdHair,hairs,hair,'low');
  part(new THREE.BoxGeometry(.13,.13,.37),crowdTrousers,legs,thigh,'low');
  part(new THREE.BoxGeometry(.085,.22,.085),crowdCloth,arms.filter(e=>e.r<2),arm,'low');
  for(const [material,d] of batches){
   const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.Float32BufferAttribute(d.p,3));geometry.setAttribute('normal',new THREE.Float32BufferAttribute(d.n,3));if(d.detail)geometry.setAttribute('color',new THREE.Float32BufferAttribute(d.c,3));geometry.setIndex(d.i);geometry.computeBoundingSphere();
   const m=new THREE.Mesh(geometry,material);g.add(m);if(d.detail==='full')crowdFull.push(m);if(d.detail==='low')crowdPerformance.push(m);
  }
 }
 batchStatic(g);
}
for(const s of [-1,1]){
 box(s*5.67,.13,0,.24,.25,16.3,trimMat);box(s*5.66,.265,0,.06,.035,16.3,led);
 box(s*5.95,.43,0,.28,.84,16.6,M.black);box(s*5.79,.62,0,.032,.10,16.3,blueLED);
 const shell=sideShells[s>0?1:0];shell.position.x=s*1.3;
 grandstand(shell,s*4.98,0,-s*Math.PI/2,5,s>0?37:13);
 box(s*10.0,4.6,0,.42,9.2,24,acoustic,shell);
 box(s*9.76,4.43,0,.13,.48,23,trimMat,shell);box(s*9.66,4.67,0,.045,.045,23,blueLED,shell);
 for(let z=-10.1;z<11;z+=3.35){
  box(s*9.73,6.8,z,.09,3.55,3.12,plaster,shell);
  box(s*9.62,6.6,z+1.59,.21,4.18,.15,trimMat,shell);
  box(s*9.56,5.19,z,.08,.085,2.96,lightLED,shell);
  for(let n=0;n<7;n++)box(s*9.64,5.55+n*.39,z,.055,.038,2.91,railMat,shell);
 }
 for(let j=0;j<6;j++){let lamp=box(s*5.5,7.15,-11+j*4.4,1.85,.10,.46,lightLED,roofShell);lamp.rotation.z=s*.16;box(s*5.5,7.34,-11+j*4.4,2.0,.13,.61,trimMat,roofShell);}
}
// End bowl: four rows put the audience in the actual broadcast background;
// upper ribbon, inset acoustic bays and structural columns frame the score.
grandstand(endShell,0,-8.98,0,4,71);
box(0,4.35,-13.15,22,8.7,.45,M.stand,endShell);
for(let i=0;i<8;i++){const x=-9.98+i*2.85;
 box(x,6.85,-12.89,2.70,2.5,.09,plaster,endShell);
 box(x,5.57,-12.81,2.67,.12,.11,railMat,endShell);
 box(x+1.42,5.65,-12.78,.15,6.2,.17,trimMat,endShell);
 for(let y=6.0;y<8.00;y+=.39)box(x,y,-12.77,2.60,.026,.055,railMat,endShell);
}
for(let x=-9.9;x<10;x+=2.82){box(x,2.2,-12.90,2.64,3.5,.08,plaster,endShell);box(x+1.34,2.2,-12.79,.09,3.54,.10,trimMat,endShell);}
box(0,4.05,-12.78,21.6,.40,.16,trimMat,endShell);
box(0,4.28,-12.63,21.6,.046,.065,blueLED,endShell);
box(0,7.84,-12.64,21.6,.055,.085,lightLED,endShell);
for(let x of [-8.9,8.9]){
 box(x,3.92,-12.23,.20,.24,.24,railMat,endShell);
 box(x,3.99,-12.02,1.65,.095,.12,lightLED,endShell);
}
for(let z of [-8.7,8.7]){box(0,.15,z,11.7,.30,.15,trimMat);box(0,.32,z,11.7,.04,.04,blueLED);}
// LED panel with original branding
// Distinct original architectural shells surround the same regulation court.
// Shuttle, athlete rigs and game physics do not depend on venue.
const cityVenues={
 delhi:{city:'Delhi',name:'Riverfront Open',accent:'#fff2d2',secondary:'#e8b96a',sign:'#17283a',colors:[0x263237,0x38566a,0x695545,0x443a32,0x75675d,0x534943,0x5e6771,0x856b50,0xf2bb76,0x4aa8a3,0x394b58,0x6a4b37,0x2c5861,0x535057]},
 jakarta:{city:'Jakarta',name:'Equator Classic',accent:'#ffe1e4',secondary:'#ee5470',sign:'#44172a',colors:[0x1a342f,0x255b59,0x415b4a,0x213d38,0x4a6256,0x4f6552,0x54746c,0x60776a,0x86e7b0,0xd49654,0x20554b,0x315a56,0x486b46,0x685940]},
 seoul:{city:'Seoul',name:'Skyline Invitational',accent:'#9eeaff',secondary:'#9a8de2',sign:'#19273d',colors:[0x222e49,0x364c76,0x44516d,0x323d59,0x586784,0x48516b,0x8395a6,0x6b7892,0x8cdef0,0x9f8de3,0x324e6b,0x3a4a76,0x4b5075,0x464568]},
 tokyo:{city:'Tokyo',name:'Pacific Rally Masters',accent:'#fff6f5',secondary:'#ee6471',sign:'#651c38',colors:[0x292b3d,0x493c5d,0x594552,0x3b2c3e,0x544d62,0x765f66,0x88808a,0x887b83,0xeeb4a7,0xc76576,0x4b3349,0x57405c,0x783f50,0x4b4d68]},
 malaysia:{city:'Malaysia',name:'Tropical Masters',accent:'#ffefb5',secondary:'#ffd271',sign:'#17493f',colors:[0x223b34,0x385d54,0x527c65,0x355c54,0x617b6c,0x74735d,0x718172,0x786a54,0xe3ce88,0x73bb90,0x245c56,0x477960,0x647d6a,0x355453]},
 birmingham:{city:'Birmingham',name:'Heritage Open',accent:'#e5efff',secondary:'#87b9ef',sign:'#253247',colors:[0x3a3032,0x4b4156,0x5a4850,0x50434b,0x717884,0x776c70,0x859aa8,0x827878,0xbcdbf0,0x9c75aa,0x36475f,0x503a55,0x6c5360,0x484957]},
 copenhagen:{city:'Copenhagen',name:'Nordic Indoor',accent:'#fff3e3',secondary:'#e7b98b',sign:'#31474d',colors:[0x33464e,0x4e6770,0x677d82,0x575f61,0x858a85,0x8b7d68,0x83999e,0x8b7f6d,0xf0d8b5,0x8fbec4,0x4b666a,0x756952,0x597077,0x586e70]},
 hangzhou:{city:'Hangzhou',name:'Lotus Championship',accent:'#f7e9ff',secondary:'#dda2ff',sign:'#4a305b',colors:[0x332d42,0x4b405d,0x554a66,0x46374e,0x716278,0x827080,0x8d82a0,0x8b7385,0xe9d0f6,0xb28ad4,0x4b3d61,0x654663,0x735b83,0x4b4566]},
 alpine:{city:'Alpine Lake',name:'Lakeside Open',accent:'#c5ecd2',secondary:'#88b7b7',sign:'#254a4d',colors:[0xa0b6a5,0x366f71,0x68857c,0x586c63,0x7c9990,0x718980,0x8c9d9b,0x869d90,0xd7f4e7,0x7bb2aa,0x647d75,0x597d75,0x788f7e,0x4c6c6d]},
 coast:{city:'Ocean Coast',name:'Boardwalk Open',accent:'#ffe3ad',secondary:'#6ed5e2',sign:'#225e6b',colors:[0xddc1a0,0x2c8c9c,0xd7be97,0xc4a581,0xaac2c2,0xbda580,0xd1c5b0,0xd5c4ac,0xffebc9,0x67c4cb,0xb5a181,0xdcb487,0x78a9af,0xbabca5]}
};
let activeVenue='centre',nextStadium=null,venueTheme=null,fasciaContext=null,fasciaTexture=null;
const sign=document.createElement('canvas');sign.width=1024;sign.height=160;const sx=sign.getContext('2d');
function paintVenueSign(){
 const t=venueTheme,g=sx.createLinearGradient?.(0,0,1024,160);if(g){g.addColorStop(0,t?.sign||'#102d3b');g.addColorStop(.52,'#071825');g.addColorStop(1,t?.sign||'#102a37');}sx.fillStyle=g||t?.sign||'#071929';sx.fillRect(0,0,1024,160);sx.fillStyle=t?.secondary||'#65d9c4';sx.fillRect(0,0,1024,4);sx.globalAlpha=.28;for(const x of [12,1007])sx.fillRect(x,20,4,118);sx.globalAlpha=1;sx.fillRect(16,147,992,1);
 sx.fillStyle=t?.accent||'#b8f677';sx.font='bold 58px Arial';sx.textAlign='center';
 if(t)sx.fillText((t.city+' · '+t.name).toUpperCase(),512,79,960);else sx.fillText('ONLYBADMINTON ARENA',512,79);
 sx.fillStyle='#bed9e1';sx.font='24px Arial';sx.fillText(t?'ONLYBADMINTON ARENA   •   LOCAL CIRCUIT':'CENTRE COURT   •   EVERY RALLY. EVERY RIVAL.',512,125);
}
paintVenueSign();
const tex=new THREE.CanvasTexture(sign);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=crispAnisotropy;box(0,4.58,-12.61,10.8,1.12,.17,trimMat,endShell);mesh(new THREE.PlaneGeometry(10.5,1.06),new THREE.MeshBasicMaterial({map:tex}),0,4.58,-12.49,endShell);
let boardContext=null,boardTexture=null,boardMesh=null,boardKey='';
if(renderer){const board=document.createElement('canvas');board.width=768;board.height=216;boardContext=board.getContext('2d');boardTexture=new THREE.CanvasTexture(board);boardTexture.colorSpace=THREE.SRGBColorSpace;boardTexture.anisotropy=crispAnisotropy;box(0,5.98,-12.61,6.34,1.55,.20,trimMat,endShell);boardMesh=mesh(new THREE.PlaneGeometry(6,1.36),new THREE.MeshBasicMaterial({map:boardTexture}),0,5.98,-12.47,endShell);}
function matchTeamNames(){
 if(mode==='practice')return ['RETURNS','FEEDS'];
 const slots=network?.role==='guest'?guestMapping(network.localSlot):[0,1,2,3];
 const local=network?firstName(network.memberNames?.[slots[0]],'YOU'):'YOU';
 return mode==='doubles'?[local+' / '+partner.label,cpu.label+' / '+cpu2.label]:[local,cpu.label||'RIVAL'];
}
function currentBoardState(){return boardScoreModel({points,gamesWon,target,games:gamesMax,mode,isGameWon,labels:matchTeamNames(),server,gameNumber,venue:venueTheme?.city||'Centre Court',rally,topSmash:best,practiceReturns,practiceFeeds});}
function paintArenaBoard(){
 if(!boardContext)return;const state=currentBoardState(),k=JSON.stringify(state);if(k===boardKey)return;boardKey=k;
 paintBroadcastBoard(boardContext,state,venueTheme?.accent);boardTexture.needsUpdate=true;
}

// Original woven cord surface, stitched fabric tape and powder-coated
// tournament posts. Existing net, tape and post dimensions are unchanged.
function equipmentTexture(c){const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=crispAnisotropy;return t;}
const ed=equipmentDimensions;
if(renderer){const t=equipmentTexture(wovenNetFabric()),netMaterial=new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide});netMaterial.name='ArenaWovenNet';mesh(new THREE.PlaneGeometry(ed.netWidth,ed.netHeight),netMaterial,0,ed.netCenterY,0);}
const tapeMaterial=renderer?new THREE.MeshStandardMaterial({color:0xffffff,map:equipmentTexture(stitchedTapeFabric()),roughness:.79}):M.white;tapeMaterial.name='ArenaStitchedTape';
box(0,ed.tapeY,0,ed.tapeWidth,ed.tapeHeight,ed.tapeDepth,tapeMaterial);
for(let x of [-3.10,3.10])box(x,1.10,0,.032,.76,.021,M.net);
const postMaterial=new THREE.MeshStandardMaterial({color:0x324d5b,roughness:.31,metalness:.45});postMaterial.name='ArenaNetPost';premiumSurfaceMaterials.add(postMaterial);premiumSurfaceMaterials.add(tapeMaterial);
for(let s of [-1,1]){const x=s*ed.postX;cyl(x,.8,0,ed.postTopRadius,ed.postBottomRadius,ed.postHeight,postMaterial,scene,16);
 // Details fit wholly within the established visual post/base envelopes.
 cyl(x,1.574,0,.046,.048,.035,M.metal,scene,16);cyl(x,.105,0,.064,.0659,.032,M.metal,scene,16);
 box(x,.023,0,.42,.046,.55,M.black);box(x,.062,0,.40,.032,.53,M.rim);box(x,.083,0,.37,.014,.49,M.black);
 for(const z of [-.17,.17])for(const dx of [-.13,.13])cyl(x+dx,.086, z,.012,.012,.007,M.metal,scene,8);
}
const shadowMat=new THREE.MeshBasicMaterial({color:0x0a1a1f,transparent:true,opacity:.40,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1});
if(renderer){const c=document.createElement('canvas');c.width=c.height=64;const g=c.getContext('2d'),r=g.createRadialGradient(32,32,1,32,32,31);r.addColorStop(0,'#000000c0');r.addColorStop(.35,'#0000008c');r.addColorStop(.68,'#00000036');r.addColorStop(1,'#00000000');g.fillStyle=r;g.fillRect(0,0,64,64);shadowMat.map=new THREE.CanvasTexture(c);shadowMat.color.setHex(0xffffff);shadowMat.opacity=.85;}

// Batch static court geometry by material to reduce per-frame GPU state changes.
// Dynamic players, shuttle, markers, scoreboard texture and instanced stands
// remain independent. Local transform, normal and UV data are preserved.
function batchStatic(parent){
 if(!renderer)return;
 const sets=new Map();
 for(const obj of [...parent.children]){
  if(!obj.isMesh||obj.isInstancedMesh||Array.isArray(obj.material)||obj.material.transparent)continue;
  const list=sets.get(obj.material)||[];list.push(obj);sets.set(obj.material,list);
 }
 for(const [material,objects] of sets){
  if(objects.length<2)continue;
  const positions=[],normals=[],uvs=[];
  for(const obj of objects){
   obj.updateMatrix();const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();g.applyMatrix4(obj.matrix);
   const p=g.getAttribute('position'),n=g.getAttribute('normal'),u=g.getAttribute('uv');
   for(let i=0;i<p.count;i++){positions.push(p.getX(i),p.getY(i),p.getZ(i));normals.push(n?.getX(i)??0,n?.getY(i)??1,n?.getZ(i)??0);uvs.push(u?.getX(i)??0,u?.getY(i)??0);}
   g.dispose();obj.geometry.dispose();parent.remove(obj);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));g.computeBoundingSphere();parent.add(new THREE.Mesh(g,material));
 }
}
// Original night-event dressing: numbered panels, overhead steel and
// a neutral umpire stand. No third-party brand or venue art.
let courtOfficial=null,originalCourtside=null,originalCourtsideLayout=[],originalCourtsideUniforms=null;
if(renderer){
 const fascia=document.createElement('canvas');fascia.width=1024;fascia.height=128;
 fasciaContext=fascia.getContext('2d');paintVenueFascia();
 const banner=fasciaTexture=new THREE.CanvasTexture(fascia);banner.colorSpace=THREE.SRGBColorSpace;banner.anisotropy=crispAnisotropy;const bm=new THREE.MeshBasicMaterial({map:banner});
 for(const side of [-1,1]){
  const panel=mesh(new THREE.PlaneGeometry(14.0,.64),bm,5.79*side,.40,0);panel.rotation.y=-side*Math.PI/2;
 }
 mesh(new THREE.PlaneGeometry(11.5,.64),bm,0,.48,-8.77);
 for(const s of [-1,1])mesh(new THREE.PlaneGeometry(4.1,.57),bm,s*6.75,.40,-8.87,endShell);
 const steel=mat(0x35434c,.62),roof=mat(0x4e5e66,.94);
 box(0,9.3,0,22,.20,27,roof,roofShell);box(0,8.3,12.15,22,2.15,.28,roof,roofShell);
 for(let z=-12;z<13;z+=1.35)box(0,9.14,z,21.8,.11,.09,steel,roofShell);
 for(const side of [-1,1]){
  box(side*8.55,8.30,0,1.35,.16,25,steel,roofShell);
  box(side*8.0,8.67,0,.055,.055,25,railMat,roofShell);
  box(side*8.55,8.17,0,.09,.05,25,blueLED,roofShell);
  for(let z=-11;z<=11;z+=2.4)box(side*8.0,8.49,z,.045,.39,.045,railMat,roofShell);
 }
 for(const side of [-1,1]){box(side*6,8.8,0,.16,.21,25,steel,roofShell);box(side*1.9,8.8,0,.13,.18,25,steel,roofShell);}
 for(let z=-10;z<=10;z+=4){box(0,8.4,z,20,.17,.19,steel,roofShell);for(const side of [-1,1]){box(side*3.5,8.21,z,2.2,.065,.48,lightLED,roofShell);box(side*8.75,5.8,z,.14,5.0,.14,steel,sideShells[side>0?1:0]);segment(roofShell,v(side*8.7,8.42,z),v(side*5.4,9.05,z),.045,.045,steel);segment(roofShell,v(side*5.4,9.05,z),v(side*1.85,8.42,z),.045,.045,steel);}}

 // Off-court neutral umpire chair: always outside playing bounds.
 const chairX=-4.35,chairMat=mat(0x1a2e3c,.55),suitMat=mat(0x202b34,.8);
 for(const z of [-.39,.39]){segment(scene,v(chairX+.27,.02,z),v(chairX+.20,2.05,z),.027,.027,railMat);segment(scene,v(chairX-.29,.02,z),v(chairX-.22,2.05,z),.027,.027,railMat);}
 for(let h=.26;h<1.9;h+=.34)box(chairX-.24,h,0,.04,.035,.72,railMat);
 box(chairX,2.04,0,.53,.11,.60,chairMat);box(chairX-.26,2.29,0,.075,.46,.57,chairMat);
 const official=courtOfficial=new THREE.Group();official.position.set(chairX+.06,2.12,0);
 // The seated model's shirt, hands, knees and feet all face local -Z.
 // At the west chair (-X), -90° maps the front to court-centre +X.
 official.rotation.y=-Math.PI/2;scene.add(official);
 const uniform=sphere(0,.33,0,.21,suitMat,official);uniform.scale.set(.95,1.36,.71);
 const head=sphere(0,.64,0,.112,M.skin2,official);head.scale.set(.85,1.12,.94);
 const hair=sphere(0,.70,.02,.111,M.hair,official);hair.scale.set(.90,.55,.90);
 box(0,.37,-.142,.064,.24,.018,M.white,official);
 for(const k of [-1,1]){segment(official,v(k*.17,.44,0),v(k*.20,.23,-.12),.058,.045,suitMat);sphere(k*.20,.22,-.13,.044,M.skin2,official);segment(official,v(k*.10,.13,0),v(k*.10,.07,-.31),.082,.070,suitMat);segment(official,v(k*.10,.07,-.31),v(k*.10,-.25,-.34),.07,.044,suitMat);let foot=sphere(k*.10,-.27,-.40,.077,M.black,official);foot.scale.set(.65,.52,1.17);}
 batchStatic(official);
 official.userData.official='fallback';
 // Actual shoe sole sits on the added platform; all chair parts remain
 // outside the side line. Fallback remains visible until texture/model ready.
 box(chairX+.39,1.675,0,.42,.028,.54,chairMat);
 for(const z of [-.24,.24])segment(scene,v(chairX+.19,1.46,z),v(chairX+.49,1.675,z),.018,.018,railMat);
 // Compact umpire score terminal and gooseneck microphone: restrained
 // tournament equipment attached to the existing chair, not gameplay.
 const screenShell=mat(0x162731,.63),terminalFace=mat(0x274a58,.48);
 box(chairX+.28,2.34,.39,.22,.18,.035,screenShell);box(chairX+.28,2.34,.412,.18,.135,.008,terminalFace);
 for(let i=0;i<3;i++)box(chairX+.22+i*.057,2.275,.413,.038,.013,.008,blueLED);
 segment(scene,v(chairX+.10,2.12,.36),v(chairX+.21,2.31,.36),.014,.014,railMat);
 segment(scene,v(chairX+.20,2.38,-.34),v(chairX+.28,2.60,-.27),.011,.010,screenShell);
 segment(scene,v(chairX+.28,2.60,-.27),v(chairX+.19,2.66,-.23),.010,.013,screenShell);

 if(!new URLSearchParams(location.search).has('legacyUmpire')){
  import('./assets/court-umpire.js?v=170').then(({loadCourtOfficial})=>loadCourtOfficial(official,{scene,camera,getState:()=>({phase,paused,clock,z:shuttle.position.z,y:shuttle.position.y})})).catch(()=>{official.userData.official='fallback';});
 }
}
if(renderer||typeof location.href==='string')try{const {createOriginalCourtside,ORIGINAL_COURTSIDE_LAYOUT,OFFICIAL_ATTIRE}=await import('./assets/original-courtside.mjs?v=170');originalCourtsideLayout=ORIGINAL_COURTSIDE_LAYOUT;originalCourtsideUniforms=OFFICIAL_ATTIRE;if(renderer){originalCourtside=createOriginalCourtside(scene);originalCourtside?.traverse?.(o=>{if(o.isMesh||o.isGroup){o.updateMatrix();o.matrixAutoUpdate=false;}});}}catch(error){console.warn('Optional original courtside dressing unavailable',error);}
const courtOcclusion=renderer?createCourtOcclusion(THREE,scene,originalCourtsideLayout):null;
// Prestige tier: original segmented floodlights and the upper LED ribbon.
// No extra shadow-casting lights or full-screen postprocess; all fixtures
// are baked static batches and removed from Low/Adaptive performance mode.
if(renderer){
 const ribbon=document.createElement('canvas');ribbon.width=1024;ribbon.height=64;const r=ribbon.getContext('2d'),g=r.createLinearGradient(0,0,0,64);g.addColorStop(0,'#102e43');g.addColorStop(.48,'#061c2b');g.addColorStop(1,'#102f43');r.fillStyle=g;r.fillRect(0,0,1024,64);r.fillStyle='#66cfdb';r.fillRect(0,0,1024,3);r.fillStyle='#94e9b9';r.fillRect(0,61,1024,2);r.textAlign='center';r.textBaseline='middle';r.font='800 27px Arial';r.fillStyle='#bde6e9';for(let i=0;i<3;i++){r.fillText(i%2?'CENTRE COURT':'ONLYBADMINTON ARENA',(i+.5)*1024/3,32,306);r.fillStyle='#477f8e';r.fillRect((i+1)*1024/3-2,14,4,35);r.fillStyle='#bde6e9';}r.globalAlpha=.08;r.fillStyle='#d5f8f3';for(let y=7;y<60;y+=4)r.fillRect(0,y,1024,1);r.globalAlpha=1;
 const ribbonMap=new THREE.CanvasTexture(ribbon);ribbonMap.colorSpace=THREE.SRGBColorSpace;ribbonMap.anisotropy=crispAnisotropy;const ribbonMaterial=new THREE.MeshBasicMaterial({map:ribbonMap,toneMapped:false});
 const fixtureBody=mat(0x1c2e40,.64),fixtureLens=new THREE.MeshBasicMaterial({color:0xe9f9ff,toneMapped:false}),fixtureDivider=mat(0x426079,.55);
 const glow=document.createElement('canvas');glow.width=128;glow.height=64;const l=glow.getContext('2d'),falloff=l.createRadialGradient(64,32,3,64,32,62);falloff.addColorStop(0,'rgba(194,232,255,.15)');falloff.addColorStop(.35,'rgba(177,226,255,.075)');falloff.addColorStop(1,'rgba(141,214,255,0)');l.fillStyle=falloff;l.fillRect(0,0,128,64);const glowMap=new THREE.CanvasTexture(glow);glowMap.colorSpace=THREE.SRGBColorSpace;const glowMat=new THREE.MeshBasicMaterial({map:glowMap,transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.AdditiveBlending,toneMapped:false});
 for(const side of [-1,1]){const shell=sideShells[side>0?1:0],detail=new THREE.Group();detail.name='ArenaPremiumStadiumWing';shell.add(detail);premiumDetail.push(detail);
  // Upper ribbon is beyond the audience's seating, not above the playable plane.
  box(side*9.51,4.56,0,.12,.52,22.5,fixtureBody,detail);const banner=mesh(new THREE.PlaneGeometry(22.35,.43),ribbonMaterial,side*9.435,4.56,0,detail);banner.rotation.y=-side*Math.PI/2;
  for(let j=0;j<6;j++){const z=-11+j*4.4;const light=box(side*5.5,7.08,z,1.73,.085,.46,fixtureBody,detail);light.rotation.z=side*.16;
   for(let k=0;k<6;k++){const lens=box(side*5.5+(k-2.5)*.269,7.021,z,.222,.025,.34,fixtureLens,detail);lens.rotation.z=side*.16;}
   for(const k of [-1,1])box(side*5.5,7.12,z+k*.255,1.78,.035,.045,fixtureDivider,detail);
   const halo=mesh(new THREE.PlaneGeometry(2.4,.83),glowMat,side*5.5,7.015,z,detail);halo.rotation.set(-Math.PI/2,0,side*.16);halo.renderOrder=1;
  }batchStatic(detail);
 }
 const far=new THREE.Group();far.name='ArenaPremiumEndRibbon';endShell.add(far);premiumDetail.push(far);for(const s of [-1,1]){box(s*8.28,4.59,-12.60,4.67,.45,.12,fixtureBody,far);mesh(new THREE.PlaneGeometry(4.54,.36),ribbonMaterial,s*8.28,4.59,-12.51,far);}batchStatic(far);
}
for(const shell of [...sideShells,endShell,roofShell])batchStatic(shell);
batchStatic(scene);
// Venue geometry is diffuse and stationary. Use the lighter diffuse lighting
// path for the venue only; the skinned athletes, racket, shuttle and all contact
// markers retain their exact original materials and physical behavior.
const venueMaterials=new Map();
if(renderer&&!new URLSearchParams(location.search).has('legacyLighting')){
 scene.traverse(o=>{if(!o.isMesh||!o.material?.isMeshStandardMaterial)return;const src=o.material;if(premiumSurfaceMaterials.has(src)){o.receiveShadow=true;return;}let dst=venueMaterials.get(src);if(!dst){dst=new THREE.MeshLambertMaterial({name:src.name,color:src.color.clone(),map:src.map,vertexColors:src.vertexColors,side:src.side,transparent:src.transparent,opacity:src.opacity,depthWrite:src.depthWrite,alphaTest:src.alphaTest,fog:src.fog});venueMaterials.set(src,dst);}o.material=dst;});
}
// Reuse material instances already assigned to the batched meshes. No extra
// meshes, textures, draw calls, lights or shaders are created for a city.
const decorativeMaterials=[M.floor,M.outer,M.stand,trimMat,acoustic,concrete,railMat,plaster,led,blueLED,...seatColors].map(m=>venueMaterials.get(m)||m);
const centreColors=decorativeMaterials.map(m=>m.color.getHex());venueMaterials.clear();
// Preserve Centre Court exactly. Its children remain under the existing
// camera cutaway shells; alternate venues occupy the same cutaway groups.
const stadiumShells=[...sideShells,endShell,roofShell];
const originalStadium=stadiumShells.map(shell=>{
 const group=new THREE.Group();group.name='CentreCourtArchitecture';
 for(const child of [...shell.children])group.add(child);
 shell.add(group);return group;
});
// Freeze stationary stadium matrices so Three.js skips recalculating
// hundreds of static transforms every frame on mobile CPUs.
function freezeStaticTree(root){
 if(!root)return;
 root.traverse(o=>{
  if(o===root)return;
  if(o.isMesh||o.isGroup){o.updateMatrix();o.matrixAutoUpdate=false;}
 });
}
originalStadium.forEach(freezeStaticTree);
// Broadcast volumetric spotlight beam cones (1 single InstancedMesh draw call,
// Fresnel + vertical fade shader, zero extra dynamic lights — matches BGL look).
if(renderer){
 const beamGeo=new THREE.ConeGeometry(2.35,7.4,10,1,true);
 beamGeo.translate(0,-3.7,0);
 const beamMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.FrontSide,
  uniforms:{uColor:{value:new THREE.Color(0xcdeeff)},uIntensity:{value:.078}},
  vertexShader:`varying vec2 vUv; varying vec3 vNormalV; varying vec3 vViewDir;
   void main(){
    vUv=uv;
    vec4 mvPos=modelViewMatrix*instanceMatrix*vec4(position,1.0);
    vNormalV=normalize(normalMatrix*mat3(instanceMatrix)*normal);
    vViewDir=normalize(-mvPos.xyz);
    gl_Position=projectionMatrix*mvPos;
   }`,
  fragmentShader:`uniform vec3 uColor; uniform float uIntensity;
   varying vec2 vUv; varying vec3 vNormalV; varying vec3 vViewDir;
   void main(){
    float fresnel=pow(abs(dot(normalize(vNormalV),normalize(vViewDir))),1.8);
    float vert=smoothstep(0.0,0.45,vUv.y)*smoothstep(1.0,0.68,vUv.y);
    float alpha=fresnel*vert*uIntensity;
    if(alpha<0.002)discard;
    gl_FragColor=vec4(uColor,alpha);
   }`
 });
 const beamPositions=[];
 for(const side of [-1,1])for(const z of [-6.6,-2.2,2.2,6.6])beamPositions.push([side*5.2,7.12,z,side*.24]);
 const beams=new THREE.InstancedMesh(beamGeo,beamMat,beamPositions.length);
 beams.name='ArenaVolumetricSpotCones';beams.frustumCulled=false;beams.renderOrder=2;
 const _bm=new THREE.Object3D();
 beamPositions.forEach(([x,y,z,rz],i)=>{_bm.position.set(x,y,z);_bm.rotation.set(0,0,rz);_bm.scale.set(1,1,1);_bm.updateMatrix();beams.setMatrixAt(i,_bm.matrix);});
 beams.visible=false; // Removed volumetric spotlight cones per user preference (cleaner arena + faster mobile GPU)
beams.instanceMatrix.needsUpdate=true;beams.matrixAutoUpdate=false;beams.updateMatrix();
 roofShell.add(beams);premiumDetail.push(beams);
 // Soft radial broadcast falloff vignette on the outer apron (kept on all
 // platforms for FULL HIGH broadcast contrast).
 const aoGeo=new THREE.PlaneGeometry(31,37);aoGeo.rotateX(-Math.PI/2);
 const aoMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,
  vertexShader:`varying vec2 vPos; void main(){vPos=position.xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}`,
  fragmentShader:`varying vec2 vPos;
   void main(){
    float dx=max(abs(vPos.x)-3.25,0.0)/11.5;
    float dz=max(abs(vPos.y)-6.90,0.0)/11.0;
    float d=clamp(length(vec2(dx,dz)),0.0,1.0);
    float alpha=smoothstep(0.08,0.92,d)*0.48;
    if(alpha<0.004)discard;
    gl_FragColor=vec4(0.02,0.04,0.07,alpha);
   }`
 });
 const courtAO=new THREE.Mesh(aoGeo,aoMat);
 courtAO.name='ArenaCourtAOVignette';courtAO.position.y=-.012;courtAO.matrixAutoUpdate=false;courtAO.updateMatrix();courtAO.renderOrder=0;
 scene.add(courtAO);
}
if(typeof location.href==='string')try{stadiumModule=await import('./assets/stadium-architecture.mjs?v=158');}catch{console.warn('Stadium architecture unavailable');}
// Recolour the original PVC albedo using its luminance variation, preserving
// cloth wear and normal/roughness maps. White legal lines stay independent.
const stadiumMatColors={delhi:0x1b8271,jakarta:0x4143ab,seoul:0x276aa6,tokyo:0x197956,malaysia:0x258472,birmingham:0x356e99,copenhagen:0x268678,hangzhou:0x416e9b,alpine:0x278e83,coast:0x238ead};
let venueMatTexture=null,venueFloorBrand=null,venueBrandTexture=null;
function setVenueMat(id){
 if(!renderer||!premiumMaps)return;
 if(venueMatTexture){M.court.map=premiumMaps.court;venueMatTexture.dispose();venueMatTexture=null;}
 if(venueFloorBrand){venueFloorBrand.removeFromParent();venueFloorBrand.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});venueFloorBrand=null;venueBrandTexture?.dispose();venueBrandTexture=null;}
 const rgb=stadiumMatColors[id];if(rgb===undefined){M.court.color.setHex(0xffffff);M.court.needsUpdate=true;return;}
 const c=document.createElement('canvas'),source=premiumMaps.court.image;c.width=source.width;c.height=source.height;const x=c.getContext('2d');x.drawImage(source,0,0);const im=x.getImageData(0,0,c.width,c.height),data=im.data,r=rgb>>16&255,g=rgb>>8&255,b=rgb&255;
 for(let i=0;i<data.length;i+=4){const value=data[i+1]/106;data[i]=Math.round(r*value);data[i+1]=Math.round(g*value);data[i+2]=Math.round(b*value);}
 x.putImageData(im,0,0);venueMatTexture=new THREE.CanvasTexture(c);venueMatTexture.colorSpace=THREE.SRGBColorSpace;venueMatTexture.anisotropy=crispAnisotropy;M.court.map=venueMatTexture;M.court.color.setHex(0xffffff);M.court.needsUpdate=true;
 // Sponsor-style event lettering, confined to the side apron (outside the lines).
 const t=document.createElement('canvas');t.width=1024;t.height=160;const tc=t.getContext('2d');tc.fillStyle='#faffff';tc.textAlign='center';tc.textBaseline='middle';tc.font='900 84px Arial';tc.fillText(venueTheme.city.toUpperCase(),512,80,978);
 venueBrandTexture=new THREE.CanvasTexture(t);venueBrandTexture.colorSpace=THREE.SRGBColorSpace;venueBrandTexture.anisotropy=crispAnisotropy;venueFloorBrand=new THREE.Group();scene.add(venueFloorBrand);
 for(const side of [-1,1]){const label=mesh(new THREE.PlaneGeometry(5.6,.46),new THREE.MeshBasicMaterial({map:venueBrandTexture,transparent:true,depthWrite:false,opacity:.65,polygonOffset:true,polygonOffsetFactor:-1}),side*4.28,.037,0,venueFloorBrand);label.rotation.set(-Math.PI/2,0,side*Math.PI/2);label.renderOrder=1;}
}
const blenderArenaGroups={},blenderArenaLoading=new Set();
const BLENDER_ARENAS={
 tokyo:'./assets/blender_tokyo_arena.glb?v=2',
 jakarta:'./assets/blender_jakarta_arena.glb?v=1',
 delhi:'./assets/blender_delhi_arena.glb?v=1',
 seoul:'./assets/blender_seoul_arena.glb?v=1',
 alpine:'./assets/blender_alpine_arena.glb?v=1',
 coast:'./assets/blender_coast_arena.glb?v=1'
};
function ensureBlenderArena(id){
 const url=BLENDER_ARENAS[id];if(!url||blenderArenaGroups[id]||blenderArenaLoading.has(id)||!renderer)return;
 blenderArenaLoading.add(id);
 import('./assets/vendor/GLTFLoader.js').then(({GLTFLoader})=>{
  new GLTFLoader().load(url,gltf=>{
   const g=gltf.scene;g.name='BlenderArena_'+id;g.visible=(activeVenue===id);
   blenderArenaGroups[id]=g;scene.add(g);
  },undefined,()=>{blenderArenaLoading.delete(id);});
 }).catch(()=>{blenderArenaLoading.delete(id);});
}
function installStadium(id){
 if(stadiumArchitecture){stadiumArchitecture.dispose();stadiumArchitecture=null;}
 if(BLENDER_ARENAS[id])ensureBlenderArena(id);
 Object.entries(blenderArenaGroups).forEach(([k,g])=>{g.visible=(k===id);});
 const p=stadiumModule?.STADIUMS[id];
 if(renderer&&p){
  stadiumArchitecture=stadiumModule.buildStadium(THREE,id,{signTexture:tex,boardTexture,atlasMaterial:crowdAtlasMaterial});
  stadiumArchitecture.groups.forEach((g,i)=>{const shell=stadiumShells[i];g.position.copy(shell.position).multiplyScalar(-1);freezeStaticTree(g);shell.add(g);});
  stadiumArchitecture.detail(crowdPhotoLocked??crowdAtlasReady,qualityMode==='low'||qualityMode==='auto'&&autoLowDetail);
 }
 originalStadium.forEach(g=>g.visible=!stadiumArchitecture);setVenueMat(id);
 // Only change intensity and ambient tint, retaining key position and shadow
 // projection. No new lights, passes, dynamic graphics tiers or game state.
 if(renderer){
  arenaHemisphere.color.setHex(p?.sky??lightRig.sky);arenaHemisphere.intensity=lightRig.ambient*(p?.ambient??1);
  key.intensity=lightRig.keyIntensity*(p?.key??1);fill.intensity=lightRig.fillIntensity*(p?.fill??1);rimLight.intensity=lightRig.rimIntensity*(p?.rim??1);
  renderer.setClearColor(p?.background??0x111c27);scene.fog.color.setHex(p?.background??0x142432);
 }
}

function paintVenueFascia(){
 const c=fasciaContext;if(!c)return;const t=venueTheme;
 const colors=t?[t.sign,t.sign,t.sign,t.sign]:['#13354b','#0a2630','#163d42','#17232f'];
 const words=t?[t.city.toUpperCase(),t.name.toUpperCase(),'LOCAL CIRCUIT','MATCH POINT']:['CENTRE COURT','EVERY RALLY','RIVALRY SERIES','MATCH POINT'];
 for(let i=0;i<4;i++){const x=i*256,g=c.createLinearGradient(x,0,x+256,128);g.addColorStop(0,colors[i]);g.addColorStop(.66,'#081d2b');g.addColorStop(1,colors[i]);c.fillStyle=g;c.fillRect(x,0,256,128);c.globalAlpha=.18;c.fillStyle=t?.secondary||'#61d4dc';c.fillRect(x,2,256,2);c.fillRect(x+4,117,248,2);c.globalAlpha=.05;c.fillStyle='#d2f2ea';for(let y=6;y<114;y+=4)c.fillRect(x,y,256,1);c.globalAlpha=1;
  if(t){c.fillStyle=t.secondary;c.fillRect(x,0,256,5);c.fillRect(x+4,108,248,3);c.fillStyle=t.accent;c.fillRect(x+12,18,30,3);c.fillRect(x+214,18,30,3);}
  c.fillStyle=t?.accent||'#c4e6e9';c.textAlign='center';c.font='bold 25px Arial';if(t)c.fillText(words[i],x+128,57,232);else c.fillText(words[i],x+128,57);c.font='16px Arial';c.fillStyle=t?'#f0f0ea':'#bce86d';c.fillText('ONLYBADMINTON',x+128,86);
 }
}
function setVenue(id){
 const next=Object.hasOwn(cityVenues,id)?id:'centre';if(next===activeVenue)return;
 activeVenue=next;venueTheme=cityVenues[next]||null;
 if(renderer){
  decorativeMaterials.forEach((m,i)=>m.color.setHex(venueTheme?.colors[i]??centreColors[i]));
  if(venueTheme){M.floor.color.setHex(({delhi:0x929da2,jakarta:0x9aa6a0,seoul:0xaeb7c2,tokyo:0xb0b7c2,malaysia:0xa8b6a3,birmingham:0x9babb9,copenhagen:0xc6b898,hangzhou:0xaaa3bc,alpine:0xb2b99d,coast:0xf0d1aa})[next]);M.outer.color.setHex(({delhi:0x263e63,jakarta:0x61273c,seoul:0x435a8b,tokyo:0x283c70,malaysia:0x285d56,birmingham:0x473e65,copenhagen:0x45676d,hangzhou:0x563c72,alpine:0x3e786b,coast:0x357f8a})[next]);}
  paintVenueSign();tex.needsUpdate=true;paintVenueFascia();if(fasciaTexture)fasciaTexture.needsUpdate=true;
 }
 installStadium(next);
 // Switching venue invalidates the compatibility renderer's cached backdrop.
 backgroundKey='';
 canvas.setAttribute('aria-label',venueTheme?(renderer?'3D':'Lite')+' badminton court • '+venueTheme.city+', '+venueTheme.name:'3D badminton court');
 boardKey='';
}
function stadiumPickerAllowed(){return !network&&broadcastOptions?.source!=='cup'&&['ready','flight','point','nextgame','interval','recovery'].includes(phase)&&!guidedLesson;}
function paintStadiumPicker(){
 const wrap=$('courtStadiumPicker'),select=$('courtStadiumSelect'),status=$('stadiumPickerStatus');if(!wrap||!select||!status)return;
 const allowed=stadiumPickerAllowed(),value=nextStadium??activeVenue,locked=!!(paused||broadcastLock||webglContextLost||runtimeSimulationBlocked());
 wrap.hidden=!allowed;document.body.classList.toggle('arena-stadium-active',allowed);
 if(select.value!==value)select.value=value;select.disabled=!allowed||locked;wrap.classList.toggle('is-pending',!!nextStadium);
 const notification=nextStadium?'NEXT POINT':'';if(status.textContent!==notification)status.textContent=notification;
}
function applyNextStadium(){
 if(nextStadium===null||network||broadcastOptions?.source==='cup'||broadcastLock)return false;
 const next=nextStadium;nextStadium=null;if(next===activeVenue){paintStadiumPicker();return false;}
 setVenue(next);styleVenueWalkout(walkoutDressing);paintArenaBoard();paintStadiumPicker();arenaEmit('venueChanged',{id:activeVenue});return true;
}
function requestStadium(id){
 if(!stadiumPickerAllowed()||paused||broadcastLock||webglContextLost||runtimeSimulationBlocked()||!(id==='centre'||Object.hasOwn(cityVenues,id))){paintStadiumPicker();return false;}
 nextStadium=id===activeVenue?null:id;arenaEmit('venuePreference',{id});
 // A serve-ready selection is safe immediately. A rally selection waits
 // until the next regulation serve/feed: no score, pose or timer reset.
 if(phase==='ready')applyNextStadium();else paintStadiumPicker();return true;
}
function venueInfo(){return {id:activeVenue,city:venueTheme?.city||null,name:venueTheme?.name||'Centre Court',visual:renderer?'3d':'lite',style:stadiumModule?.STADIUMS[activeVenue]?.style??'centre',architecture:stadiumArchitecture?.stats??null};}
function flatDisc(r,m){const ob=mesh(new THREE.CircleGeometry(r,32),m,0,.055,0);ob.rotation.x=-Math.PI/2;return ob;}
function segment(p,a,b,ra,rb,m){let len=a.distanceTo(b);let ob=mesh(new THREE.CylinderGeometry(rb,ra,len,10),m,0,0,0,p);ob.position.copy(a).add(b).multiplyScalar(.5);ob.quaternion.setFromUnitVectors(v(0,1,0),b.clone().sub(a).normalize());return ob;}
// Original parametric athlete anatomy. Elliptical cross sections with
// continuous skinned joints, rather than disconnected cylinders and balls.
function contourGeometry(profile,segments=28,weights=null){
 const pos=[],uv=[],skinIndices=[],skinWeights=[],indices=[];
 for(let j=0;j<profile.length;j++){
  const [y,rx,rz,cz=0,shape=0]=profile[j];
  for(let i=0;i<=segments;i++){
   const angle=i/segments*2*Math.PI,front=Math.max(0,-Math.cos(angle));
   pos.push(rx*Math.sin(angle),y,cz+rz*Math.cos(angle)-shape*front*front);
   uv.push(i/segments,j/(profile.length-1));
   if(weights){const w=weights(y);skinIndices.push(0,1,0,0);skinWeights.push(1-w,w,0,0);}
  }
 }
 for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;if(profile[1][0]<profile[0][0])indices.push(a,b,a+1,a+1,b,b+1);else indices.push(a,a+1,b,a+1,b+1,b);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(indices);g.computeVertexNormals();
 if(weights){g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));g.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));}
 return g;
}
function limb(parent,upper,lower,rad1,rad2,material,skin,side=1){
 const g=new THREE.Bone();parent.add(g);const elbow=new THREE.Bone();elbow.position.y=-upper;g.add(elbow);
 const leg=upper>.35,profile=leg?[
  [.025,.074,.083],[-.022,.112,.095],[-.10,.108,.096,-.005],[-.19,.104,.088,-.006],[-.26,.091,.077],[-.28,.084,.072],
  [-.36,.071,.067,-.003],[-.42,.065,.061,-.008],[-.475,.079,.069,.012],[-.55,.081,.076,.013],[-.64,.070,.065,.01],[-.73,.050,.048,0],[-.83,.045,.044,0]
 ]:[
  [.015,.049,.051],[-.025,.077,.075],[-.095,.082,.076,-.004],[-.15,.073,.064,-.005],[-.17,.064,.058],
  [-.22,.061,.057,-.005],[-.29,.050,.048],[-.34,.061,.054,.005],[-.40,.057,.049,.006],[-.48,.045,.040],[-.55,.035,.033]
 ];
 const blend=y=>THREE.MathUtils.smoothstep(-y,upper-.074,upper+.074);
 const geo=contourGeometry(profile,24,blend),seam=(leg?5:4)*24*6;
 // Same continuous geometry across sleeve/short hem; each region has its own material.
 geo.addGroup(0,seam,0);if(!renderer)geo.addGroup(seam,geo.index.count-seam,1);
 const shape=new THREE.SkinnedMesh(geo,[material,skin]);shape.frustumCulled=false;g.add(shape);
 // Actual anatomical CC0 derivative below original sleeve/shorts seam.
 // Same bones and continuous blend region; no reference game assets.
 const detail=renderer?new THREE.SkinnedMesh(athleteLimbGeometry(THREE,leg?'leg':'arm',side),skin):null;
 if(detail){detail.frustumCulled=false;g.add(detail);}
 const bind=()=>{g.updateWorldMatrix(true,true);const skeleton=new THREE.Skeleton([g,elbow]);shape.bind(skeleton);if(detail)detail.bind(skeleton);};
 return {g,elbow,length:lower,bind};
}
// Original athletic shoe last: tapered heel, asymmetrical toe/instep and
// rounded layered outsole. This replaces the previous sphere-and-box shoe.
function shoeLoft(profile,segments=24){
 const points=[],indices=[];for(const [z,width,height,bottom] of profile)for(let i=0;i<=segments;i++){const a=i/segments*Math.PI*2;points.push(width*Math.sin(a),bottom+height*(.5+.5*Math.cos(a)),z);}
 for(let j=0;j<profile.length-1;j++)for(let i=0;i<segments;i++){const a=j*(segments+1)+i,b=a+segments+1;indices.push(a,b,a+1,a+1,b,b+1);}
 for(const end of [0,profile.length-1]){const [z,,h,bottom]=profile[end],center=points.length/3;points.push(0,bottom+h*.5,z);for(let i=0;i<segments;i++){const a=end*(segments+1)+i;indices.push(...(end===0?[center,a,a+1]:[center,a+1,a]));}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(points,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function sportShoe(foot,upperMat){
 const outline=[[-.192,.011],[-.183,.043],[-.16,.071],[-.115,.081],[-.065,.077],[-.02,.067],[.035,.063],[.066,.051],[.081,.011]];
 mesh(shoeLoft(outline.map(([z,w])=>[z,w+.006,.017,-.045])),M.short,0,0,0,foot);
 mesh(shoeLoft(outline.map(([z,w])=>[z,w+.004,.026,-.035])),M.white,0,0,0,foot);
 mesh(shoeLoft(outline.map(([z,w],i)=>[z,w,[.019,.037,.046,.060,.081,.089,.075,.048,.016][i],-.018])),upperMat,0,0,0,foot);
 const trim=mat(0x334856,.78);for(const s of [-1,1]){const panel=mesh(new THREE.TorusGeometry(.032,.004,5,15,.96*Math.PI),trim,s*.059,.013,-.025,foot);panel.rotation.y=s*Math.PI/2;panel.rotation.z=-.35;}
 for(let i=0;i<4;i++)box(0,.052-i*.003,-.018-i*.023,.052-i*.003,.006,.005,M.white,foot);
 box(0,.033,.058,.057,.009,.010,M.short,foot);batchStatic(foot);
}
let fabric=null;
if(renderer){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#eeeeee';ctx.fillRect(0,0,128,128);for(let y=0;y<128;y+=4){for(let x=0;x<128;x+=4){ctx.fillStyle=(x+y)%8?'#e3e3e3':'#fafafa';ctx.fillRect(x,y,2,2);}}fabric=new THREE.CanvasTexture(c);fabric.colorSpace=THREE.SRGBColorSpace;fabric.wrapS=fabric.wrapT=THREE.RepeatWrapping;fabric.repeat.set(3,3);}
function player(shirt,skin,side){
 if(fabric){shirt.map=fabric;shirt.roughness=.88;M.short.map=fabric;M.short.roughness=.94;}

 const root=new THREE.Group();scene.add(root);const shoeMaterial=M.shoe.clone(),racketMaterial=M.metal.clone();
 const body=new THREE.Group();root.add(body);body.position.y=.94;
 mesh(contourGeometry([[-.108,.10,.091],[-.065,.169,.116],[.015,.196,.133],[.082,.190,.128],[.118,.158,.109]],32),M.short,0,0,0,body);
 const profile=[[.085,.145,.105],[.13,.185,.126],[.21,.175,.117],[.31,.182,.13],[.42,.206,.138,-.007,.012],[.50,.228,.132],[.55,.224,.117],[.60,.142,.085],[.63,.078,.067]];
 const detailedProfile=[];for(let j=0;j<profile.length-1;j++){const a=profile[j],b=profile[j+1];for(let k=0;k<3;k++){const t=k/3;detailedProfile.push(Array.from({length:5},(_,idx)=>THREE.MathUtils.lerp(a[idx]||0,b[idx]||0,t)));}}detailedProfile.push(profile.at(-1));
 const torsoGeo=contourGeometry(detailedProfile,48),shirtPositions=torsoGeo.getAttribute('position'),shirtColors=[];
 for(let i=0;i<shirtPositions.count;i++){
  const x=Math.abs(shirtPositions.getX(i)),y=shirtPositions.getY(i),z=Math.abs(shirtPositions.getZ(i));
  const panel=THREE.MathUtils.smoothstep(x,.16,.22)*(1-THREE.MathUtils.smoothstep(y,.48,.58))*(1-THREE.MathUtils.smoothstep(z,.05,.14));
  const rim=Math.sin(Math.PI*THREE.MathUtils.smoothstep(y,.085,.60)),fold=Math.sin(y*64+z*43+x*32)*Math.sin(y*22-x*48);
  const drape=.0043*rim*fold;const signedX=shirtPositions.getX(i),signedZ=shirtPositions.getZ(i);
  shirtPositions.setX(i,signedX*(1+drape*5));shirtPositions.setZ(i,signedZ+Math.sign(signedZ)*drape);
  const crease=.035*fold*rim;const shade=1-.23*panel+crease;shirtColors.push(shade,shade,shade);
 }
 torsoGeo.computeVertexNormals();torsoGeo.setAttribute('color',new THREE.Float32BufferAttribute(shirtColors,3));shirt.vertexColors=true;
 const torso=mesh(torsoGeo,shirt,0,0,0,body);
 const collar=mesh(new THREE.TorusGeometry(.091,.012,8,24),M.short,0,.624,0,body);collar.rotation.x=Math.PI/2;
 // Custom derivative head mesh (CC0 anatomical base, Arena proportions).
 // Per-athlete materials, haircut and face details are built in this scene.
 const headGeo=athleteHeadGeometry(THREE,'face'),pos=headGeo.getAttribute('position'),colors=[];
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
  const lip=Math.exp(-(((y-.755)/.011)**2)-((x/.036)**4))*Math.max(0,Math.min(1,(-z-.073)*34));
  const beard=Math.exp(-(((y-.728)/.028)**2)-((x/.084)**2))*Math.max(0,Math.min(1,(-z-.047)*18))*(side===1?.025:.105);
  const underEye=Math.exp(-(((y-.801)/.013)**2)-(((Math.abs(x)-.047)/.021)**2))*Math.max(0,Math.min(1,(-z-.068)*24))*.065;
  const brow=Math.exp(-(((y-(.834+.04*(Math.abs(x)-.043)))/.0038)**2)-(((Math.abs(x)-.049)/.025)**4))*Math.max(0,Math.min(1,(-z-.067)*27))*.61;
  colors.push(1-beard-underEye*.54-brow,1-lip*.27-beard-underEye-brow,1-lip*.13-beard-underEye*.7-brow);
 }
 headGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
 const faceMat=skin.clone();faceMat.vertexColors=true;faceMat.roughness=.79;
 // Analytic haircut evaluated per fragment: smooth boundary even over the
 // relatively low-density scalp, without any copied photo/texture.
 faceMat.onBeforeCompile=shader=>{
  shader.uniforms.hairVariant={value:side===1?0:.07};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 arenaHeadPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\narenaHeadPosition=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 arenaHeadPosition;\nuniform float hairVariant;').replace('#include <color_fragment>',`#include <color_fragment>
   vec3 q=arenaHeadPosition;
   float yy=(q.y-.663)/.1066+5.86,zz=.65-q.z/.126;
   float line=7.32+.51*clamp((zz+.16)/1.55,0.,1.)+.075*abs(q.x/.141)+hairVariant;
   line+=.025*sin(q.x*96.+q.z*24.)+.015*sin(q.x*194.-q.z*71.);
   float hair=smoothstep(line-.075,line+.065,yy);
   float grain=.78+.13*sin(q.x*840.+q.z*360.+q.y*100.)+.07*sin(q.x*240.-q.z*460.);
   vec3 hairColor=vec3(.021,.018,.016)*(grain+.45);
   diffuseColor.rgb=mix(diffuseColor.rgb,hairColor,hair);
  `);
 };
 faceMat.customProgramCacheKey=()=> 'arena-close-crop-v2';
 const headPivot=new THREE.Group();headPivot.position.set(0,.65,0);body.add(headPivot);
 const head=mesh(headGeo,faceMat,0,-.65,0,headPivot);head.scale.x=side===1?1.01:.96;
 // Close-cropped painted scalp follows the continuous source surface rather
 // than floating above the skull; compact original eye materials.
 const eyeWhite=mat(0xcac7bc,.48),irisMat=mat(side===1?0x493723:0x32271d,.38);
 for(const sign of [-1,1]){
  const ex=sign*.0435,ey=.815,ez=-.0715;
  const eyeball=sphere(ex,ey-.65,ez,.016,eyeWhite,headPivot);eyeball.scale.set(1,.78,.98);
  const iris=sphere(ex,ey-.65,-.0855,.0075,irisMat,headPivot);iris.scale.set(.84,.91,.30);
  const pupil=sphere(ex,ey-.65,-.0875,.004,M.black,headPivot);pupil.scale.z=.31;
 }
 // Panelled jersey, trim at shoulders, number on back.
 const sleeveMat=shirt.clone();sleeveMat.vertexColors=false;sleeveMat.color.multiplyScalar(.88);const panelMat=shirt.clone();panelMat.vertexColors=false;panelMat.color.multiplyScalar(.48);
 for(let side of [-1,1]){const trim=box(side*.13,.54,-.123,.10,.012,.009,M.white,body);trim.rotation.z=side*.19;}
 const crest=mesh(new THREE.CircleGeometry(.032,10),M.white,-.09,.46,-.169,body);crest.rotation.y=Math.PI;
 if(renderer){const jersey=document.createElement('canvas');jersey.width=128;jersey.height=128;const jc=jersey.getContext('2d');jc.clearRect(0,0,128,128);jc.fillStyle='#16282e';jc.font='bold 51px Arial';jc.textAlign='center';jc.fillText(side===1?'07':'18',64,70);jc.font='bold 16px Arial';jc.fillText('ARENA',64,105);const jt=new THREE.CanvasTexture(jersey);const jmesh=mesh(new THREE.PlaneGeometry(.20,.20),new THREE.MeshBasicMaterial({map:jt,transparent:true,depthWrite:false}),0,.37,.163,body);}
 const arms=[-1,1].map(s=>{const a=limb(body,.29,.26,.073,.054,sleeveMat,skin,s);a.g.position.set(s*.211,.532,0);a.g.rotation.z=s*.23;const shoulder=sphere(0,-.025,0,.068,sleeveMat,a.g);shoulder.scale.set(.89,.70,.81);
  const cuff=cyl(0,-.147,0,.070,.068,.023,panelMat,a.g);
  // Free hand retains the continuous anatomical derivative. The racket
  // hand is a separate authored grip rig below, attached to the actual handle.
  if(s<0){const hand=mesh(athleteHandGeometry(THREE,s),skin,0,-.251,.007,a.elbow);hand.scale.set(.88,.84,.88);hand.rotation.y=.12;}
  const wrist=cyl(0,-.254,0,.035,.023,.052,skin,a.elbow);wrist.rotation.z=0;
  cyl(0,-.227,0,.039,.041,.029,M.white,a.elbow);a.bind();return a;});
 const legs=[-1,1].map(s=>{const a=limb(body,.42,.42,.106,.066,M.short,skin,s);a.g.position.set(s*.118,0,0);
  cyl(0,-.256,0,.091,.087,.026,panelMat,a.g);
  cyl(0,-.34,0,.052,.047,.12,M.white,a.elbow);cyl(0,-.286,0,.055,.054,.018,M.short,a.elbow);
  const foot=new THREE.Group();foot.position.y=-.42;a.elbow.add(foot);a.foot=foot;
  if(renderer)sportShoe(foot,shoeMaterial);else{const shoe=sphere(0,.013,-.062,.105,shoeMaterial,foot);shoe.scale.set(.72,.49,1.36);const sole=box(0,-.031,-.065,.148,.026,.234,M.short,foot);sole.rotation.x=-.015;}
  a.bind();return a;});
 const racket=new THREE.Group();arms[1].elbow.add(racket);racket.position.set(0,-.275,-.005);racket.rotation.z=2.7;
 cyl(0,.132,0,.018,.024,.296,M.black,racket);cyl(0,.39,0,.008,.008,.26,M.metal,racket);
 // Closed grip follows racket twist; all four digits visibly encircle the
 // handle instead of an open hand floating beside it. Wrist joint overlaps
 // palm at the pivot; contact solver still drives the exact racket centre.
 const grip=new THREE.Group();grip.name='ProxyGrip';racket.add(grip);
 const palm=sphere(.020,.041,.017,.035,skin,grip);palm.scale.set(.75,1.35,.72);
 const wristJoin=sphere(.007,.009,.006,.026,skin,grip);wristJoin.scale.set(.85,1.12,.90);
 for(let i=0;i<4;i++){
  const y=.016+i*.019,rad=i===0?.0115:i===3?.009:.0105,curve=[];
  for(let j=0;j<=8;j++){const a=(.58+j/8*3.76);curve.push(v(Math.cos(a)*.029,y+(j/8-.5)*.004,Math.sin(a)*.029));}
  const tube=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(curve),10,rad,7,false);mesh(tube,skin,0,0,0,grip);
  const end=curve.at(-1),tip=sphere(end.x,end.y,end.z,rad*.97,skin,grip);tip.scale.set(.95,1.1,.96);
 }
 const thumbCurve=new THREE.CatmullRomCurve3([v(.028,.017,.016),v(.033,.040,.002),v(.024,.057,-.012),v(.009,.066,-.027)]);
 mesh(new THREE.TubeGeometry(thumbCurve,9,.011,8,false),skin,0,0,0,grip);sphere(.009,.066,-.027,.011,skin,grip);
 batchStatic(grip);
 racketMaterial.roughness=.34;racketMaterial.metalness=.26;
 const ring=mesh(new THREE.TorusGeometry(ed.racketHeadRadius,ed.racketHeadTube,8,42),racketMaterial,0,ed.racketHeadY,0,racket);ring.scale.y=ed.racketHeadStretch;
 // Fine string bed inside the original frame; racket handle and contact
 // datum are unchanged, including the native hand grip radius.
 const strings=racketStringLayout(),d=strings.thickness;
 for(const q of strings.vertical)box(q.x,q.y,0,d,q.length,d,M.white,racket);
 for(const q of strings.horizontal)box(q.x,q.y,0,q.length,d,d,M.white,racket);
 batchStatic(racket);
 const shadow=flatDisc(.48,shadowMat);shadow.scale.set(1.18,.85,1);
 return {root,body,headPivot,arms,legs,racket,shoeMaterial,racketMaterial,sleeveMaterial:sleeveMat,panelMaterial:panelMat,shadow,side,stroke:'ready',strokeDuration:0,swingAge:0,x:0,z:side*3.45,vx:0,vz:0,swing:0,walk:0,face:side===1?0:Math.PI};
}
const human=player(M.player,M.skin,1),cpu=player(M.rival,M.skin2,-1),partner=player(mat(0x71d6b3),M.skin2,1),cpu2=player(mat(0xf1a26d),M.skin,-1);
human.label='YOU';cpu.label='Kai';partner.label='Partner';cpu2.label='Sora';const players=[human,cpu,partner,cpu2];
partner.root.visible=partner.shadow.visible=cpu2.root.visible=cpu2.shadow.visible=false;
function firstName(value,fallback){return typeof value==='string'&&value.trim()?value.trim().split(/\s+/u)[0].slice(0,45):fallback;}
function nameTag(p,label){
 p.label=label;if(!renderer)return;if(p.nameTag?.userData.label===label)return;
 if(!p.nameTag){const c=document.createElement('canvas');c.width=256;c.height=64;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false}));sp.scale.set(.75,.188,1);sp.position.y=2.14;p.root.add(sp);p.nameTag=sp;}
 const t=p.nameTag.material.map,c=t.image,g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.font='bold 29px Arial';g.fillStyle='#e5ecec';g.strokeStyle='#08121b';g.lineWidth=5;g.textAlign='center';g.textBaseline='middle';g.strokeText(label,128,32,238);g.fillText(label,128,32,238);t.needsUpdate=true;p.nameTag.userData.label=label;
}
for(const p of players)nameTag(p,p.label);
function applyMatchNames(){
 const namedRival=firstName(broadcastOptions.opponent,['Kai','Mira','Jin','Arjun'][difficulty]||'Kai');
 if(!network){nameTag(human,'YOU');nameTag(cpu,namedRival);nameTag(partner,'Partner');nameTag(cpu2,['Sora','Tara','Leo','Riya'][difficulty]||'Sora');if(!broadcastOptions.opponent)broadcastOptions.opponent=namedRival;return;}
 const localSlots=network.role==='guest'?guestMapping(network.localSlot):[0,1,2,3];
 for(let i=0;i<players.length;i++)nameTag(players[i],i===0?'YOU':firstName(network.memberNames?.[localSlots[i]],i===2?'Partner':'Rival'));
}
function showTrickCue(p,stroke){if(!renderer)return;if(!p.trickCue){const c=document.createElement('canvas');c.width=512;c.height=160;const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;p.trickCue=new THREE.Sprite(new THREE.SpriteMaterial({map:t,transparent:true,depthTest:false,depthWrite:false,toneMapped:false}));p.trickCue.scale.set(1.85,.578,1);p.root.add(p.trickCue);}const t=p.trickCue.material.map,c=t.image,g=c.getContext('2d');g.clearRect(0,0,c.width,c.height);g.fillStyle='rgba(15,23,38,.76)';g.beginPath();g.roundRect(10,14,492,132,22);g.fill();g.textAlign='center';g.textBaseline='middle';g.lineWidth=7;g.strokeStyle='#17243a';g.font='900 43px Arial';g.strokeText('TRICK SHOT!',256,52);g.fillStyle='#ffd36c';g.fillText('TRICK SHOT!',256,52);g.font='bold 31px Arial';g.fillStyle='#e4fffb';g.fillText(({tweener:'BETWEEN THE LEGS',behindBack:'BEHIND THE BACK',reverseSlice:'REVERSE SLICE',fakeSmashDrop:'FAKE SMASH DROP'})[stroke]||'DECEPTION',256,111);t.needsUpdate=true;p.trickCueUntil=clock+1.45;p.trickCue.visible=true;p.trickCue.position.set(0,2.39,0);p.trickCue.material.opacity=1;}
function paintTrickCues(){for(const p of players)if(p.trickCue){const remaining=(p.trickCueUntil||0)-clock;p.trickCue.visible=p.root.visible&&phase==='flight'&&remaining>0;p.trickCue.material.opacity=clamp(remaining/.28,0,1);p.trickCue.position.y=2.35+.22*(1-clamp(remaining/1.45,0,1));}}

const shuttle=new THREE.Group();shuttle.name='ArenaFeatherShuttle';shuttle.scale.setScalar(ed.shuttleScale);scene.add(shuttle);
// Original feather vanes and stitched cork skin. The scaled dome's crown
// exactly preserves the existing grip/pinch datum; the visible feather
// cone radius, tip y and authoritative shuttle pivot remain unchanged.
const corkMat=renderer?new THREE.MeshStandardMaterial({color:0xffffff,map:equipmentTexture(corkFabric()),roughness:.86}):M.cork;corkMat.name='ArenaCork';
const corkGeo=new THREE.LatheGeometry(corkDomeProfile().map(([x,y])=>new THREE.Vector2(x,y)),24);mesh(corkGeo,corkMat,0,0,0,shuttle);
const blade=featherBladeData(),featherGeo=new THREE.BufferGeometry();featherGeo.setAttribute('position',new THREE.Float32BufferAttribute(blade.position,3));featherGeo.setAttribute('color',new THREE.Float32BufferAttribute(blade.color,3));featherGeo.setAttribute('uv',new THREE.Float32BufferAttribute(blade.uv,2));featherGeo.setIndex(blade.index);featherGeo.computeVertexNormals();
const featherMat=new THREE.MeshStandardMaterial({color:0xffffff,roughness:.77,side:THREE.DoubleSide,vertexColors:true,map:renderer?equipmentTexture(featherFabric()):null});featherMat.name='ArenaFeathers';mesh(featherGeo,featherMat,0,0,0,shuttle);
const quillMat=mat(0xe0ded0,.75);quillMat.name='ArenaQuill';
for(let j=0;j<16;j++){let a=j/16*Math.PI*2;segment(shuttle,v(.026*Math.cos(a),-.014,.026*Math.sin(a)),v(.108*Math.cos(a),-.185,.108*Math.sin(a)),.003,.004,quillMat);}
for(const [r,y]of [[.042,-.043],[.060,-.074]]){const tie=mesh(new THREE.TorusGeometry(r,.0031,5,24),M.white,0,y,0,shuttle);tie.rotation.x=Math.PI/2;}
batchStatic(shuttle);
const birdShadow=flatDisc(.080,new THREE.MeshBasicMaterial({color:0x172522,transparent:true,opacity:.6,depthWrite:false}));
const shuttleTrail=[],trailVertices=new Float32Array(12*3),trailColors=new Float32Array(12*3);
let trailLine=null;if(renderer){const geometry=new THREE.BufferGeometry();geometry.setAttribute('position',new THREE.BufferAttribute(trailVertices,3));geometry.setAttribute('color',new THREE.BufferAttribute(trailColors,3));geometry.setDrawRange(0,0);trailLine=new THREE.Line(geometry,new THREE.LineBasicMaterial({vertexColors:true,transparent:true,opacity:.72,depthWrite:false}));trailLine.frustumCulled=false;trailLine.visible=false;scene.add(trailLine);}
function resetTrail(){shuttleTrail.length=0;if(trailLine)trailLine.visible=false;}
function appendTrail(position){shuttleTrail.push(position.clone());if(shuttleTrail.length>12)shuttleTrail.shift();}
function paintTrail(){if(!trailLine)return;trailLine.visible=phase==='flight'&&shuttleTrail.length>1;if(!trailLine.visible)return;const n=shuttleTrail.length;for(let i=0;i<n;i++){const p=shuttleTrail[i],k=i/Math.max(1,n-1),b=i*3;trailVertices[b]=p.x;trailVertices[b+1]=p.y;trailVertices[b+2]=p.z;if(flight?.backhandSmash){trailColors[b]=.13+.87*k;trailColors[b+1]=.82+.18*k;trailColors[b+2]=1;}else if(flight?.trick){trailColors[b]=.04+.96*k;trailColors[b+1]=.70+.24*k;trailColors[b+2]=1-.66*k;}else{trailColors[b]=.08+.87*k;trailColors[b+1]=.20+.76*k;trailColors[b+2]=.22+.72*k;}}trailLine.geometry.attributes.position.needsUpdate=true;trailLine.geometry.attributes.color.needsUpdate=true;trailLine.geometry.setDrawRange(0,n);}

// The fixed outer radius is the shared physical contact zone. A bright inner
// timing sweep communicates time-to-contact without shrinking the legal area.
const marker=mesh(new THREE.RingGeometry(.465,HIT_ZONE_RADIUS,64),new THREE.MeshBasicMaterial({color:0xbffd64,transparent:true,opacity:.94,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),0,.053,0);marker.rotation.x=-Math.PI/2;
const markerFill=flatDisc(.465,new THREE.MeshBasicMaterial({color:0xbffd64,transparent:true,opacity:.19,depthWrite:false,toneMapped:false}));
const markerCenter=mesh(new THREE.RingGeometry(.057,.093,24),new THREE.MeshBasicMaterial({color:0xf3fbff,transparent:true,opacity:.87,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),0,0,.004,marker);
// RingGeometry emits two triangles per angular segment; change draw range only.
const markerSweep=mesh(new THREE.RingGeometry(.395,.455,64,1,Math.PI/2),new THREE.MeshBasicMaterial({color:0xf4fcff,transparent:true,opacity:.90,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),0,0,.006,marker);
let markerTimingFraction=0;
// User preference gates ONLY drawing. The marker's world visibility,
// contact radius, position, timing sweep, network state and camera tracking
// remain authoritative; all material visibility is restored on Show.
const contactMarkerVisible=()=>window.ArenaTouchLayout?.getContactMarkerVisible?.()!==false;
function syncContactMarkerPresentation(){
 const shown=contactMarkerVisible();marker.material.visible=markerFill.material.visible=shown;
 for(const child of marker.children)if(child.material)child.material.visible=shown;
}
window.addEventListener('arena-contact-marker-visibility',syncContactMarkerPresentation);syncContactMarkerPresentation();
function paintContactTarget(state,remaining,height=1.1){
 syncContactMarkerPresentation();
 // Pure presentation: contextual accents are driven only by an actual
 // valid contact cue, not a predicted or fabricated action availability.
 if(mobileUI){const shots=document.querySelector('.touch-shots'),cue=state==='hit'?(shuttle.position.y<1.8?(Math.abs(human.z)<3?'net':'soft'):'attack'):'none';if(shots.dataset.contactCue!==cue)shots.dataset.contactCue=cue;if(!shots.classList.contains('serve-state'))setText('touchLabel',['soft','net'].includes(cue)?'SOFT NOW':cue==='attack'?'HIT NOW':'SHOTS');}
 const incoming=['move','wait','reach','recover','hit'].includes(state),hit=state==='hit';
 markerFill.material.opacity=hit?.35:incoming?.22:.085;
 marker.material.opacity=hit?1:incoming?.96:.62;
 markerCenter.visible=incoming;markerSweep.visible=incoming&&Number.isFinite(remaining);
 markerTimingFraction=hit?1:clamp(1-Math.max(0,remaining??1)/1.05,0,1);
 markerSweep.geometry.setDrawRange(0,Math.floor(64*markerTimingFraction)*6);
}
// Distinct, presentation-only world overlays. A service target is not a
// contact marker; a landing result is shown only after a real ground landing.
const serviceZone=mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0x85dfff,transparent:true,opacity:.20,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),0,.047,0);
serviceZone.rotation.x=-Math.PI/2;serviceZone.visible=false;
const serviceOrigin=mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0x85dfff,transparent:true,opacity:.075,depthWrite:false,side:THREE.DoubleSide,toneMapped:false}),0,.046,0);
serviceOrigin.rotation.x=-Math.PI/2;serviceOrigin.visible=false;
const serverRing=mesh(new THREE.RingGeometry(.43,.54,64,1,0,Math.PI*2),new THREE.MeshBasicMaterial({color:0x9deaff,transparent:true,opacity:.95,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),0,.058,0);
serverRing.rotation.x=-Math.PI/2;serverRing.renderOrder=2;serverRing.visible=false;
const landingRing=mesh(new THREE.RingGeometry(.31,.43,48),new THREE.MeshBasicMaterial({color:RESULT_COLORS.in,transparent:true,opacity:1,depthWrite:false,toneMapped:false,side:THREE.DoubleSide}),0,.060,0);
landingRing.rotation.x=-Math.PI/2;landingRing.visible=false;
const landingDot=mesh(new THREE.CircleGeometry(.075,16),landingRing.material,0,0,.003,landingRing);
let landingOutcome=null,lastReleaseCue=null,serviceActor=null,contactFeedbackTimer=null,contactFeedbackSequence=0,guestContactSequence=0;
function showActualLanding(inBounds,reason,pos){
 landingOutcome=landingPresentation(inBounds,reason,pos.x,pos.z);
 if(!landingOutcome)return;
 landingRing.position.set(landingOutcome.x,.060,landingOutcome.z);
 landingRing.material.color.setHex(RESULT_COLORS[landingOutcome.kind]);
}
function refreshServiceZone(){
 serviceZone.visible=phase==='ready'&&mode!=='practice'&&!paused&&networkConnected;
 serviceActor=serviceZone.visible?(network?.role==='guest'?players[guestMapping(network.localSlot).indexOf(guestServerSlot)]:serverActor()):null;
 serverRing.visible=serviceOrigin.visible=!!serviceActor;
 if(serviceActor){const w=mode==='doubles'?3.05:2.59,max=mode==='doubles'?5.94:6.70;
 serviceZone.position.set(-serviceSign(serviceActor.side,points[server])*w/2,.047,-serviceActor.side*(1.98+max)/2);serviceZone.scale.set(w,max-1.98,1);
 serviceOrigin.position.set(-serviceZone.position.x,.046,-serviceZone.position.z);serviceOrigin.scale.copy(serviceZone.scale);serverRing.position.set(serviceActor.root.position.x,.058,serviceActor.root.position.z);
 }else serviceZone.visible=false;
 if(!['point','ending','nextgame','interval'].includes(phase)){landingOutcome=null;landingRing.visible=false;$('landingTag').hidden=true;delete $('callout').dataset.landingOutcome;}
 if(phase==='ready'||phase==='menu'||phase==='result')clearContactFeedback();
 if(paused||phase==='menu'||phase==='result')$('athleteCue').hidden=true;
}
function paintCourtWorld(){
 if(paused||!networkConnected){serviceZone.visible=serviceOrigin.visible=serverRing.visible=false;}
 if(serverRing.visible&&serviceActor)serverRing.position.set(serviceActor.root.position.x,.058,serviceActor.root.position.z);
 landingRing.visible=!!landingOutcome&&!paused&&networkConnected&&['point','ending','nextgame','interval'].includes(phase);
 const callout=$('callout');
 if(landingRing.visible){if(callout.dataset.landingOutcome!==landingOutcome.kind)callout.dataset.landingOutcome=landingOutcome.kind;}
 else{if(callout.dataset.landingOutcome)delete callout.dataset.landingOutcome;const tag=$('landingTag');if(!tag.hidden)tag.hidden=true;}
}
let sprintLeft=0,sprintCooldown=0,splitLeft=0,splitCooldown=0,networkConnected=true;
let points=[0,0],target=21,difficulty=0,assist=true,server=0,phase='menu',paused=false,flight=null,clock=0,pointTimer=0,rally=0,best=0,longest=0,queued=null,queueTime=0,aiHitAt=.83,aiMiss=false,manualUntil=0,moveKeys=new Set(),totalHits=0;
let elapsedGame=0,lastMotionPaint=-1,simulationAccumulator=0,simulationTick=0,requestedSeed=null,gameRngState=0;
function gameRandom(){if(requestedSeed==null)return Math.random();gameRngState^=gameRngState<<13;gameRngState^=gameRngState>>>17;gameRngState^=gameRngState<<5;return (gameRngState>>>0)/4294967296;}
let gameScores=[],intervalTaken=false,courtEnd=0;
let completedPoints=0,recoveryBreak=null;
const RECOVERY_DURATION=3.5;
const recoveryEase=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const recoveryYaw=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*recoveryEase(t);
let drillKind='tutorial',drillStreak=0,drillBest=0,drillFaults=0,matchStartedAt=0,matchId='',matchHistory=[];
// Dedicated shot practice uses the same physical ball/marker/landing path as
// ordinary play. Legacy open drills remain unchanged when called normally.
let shotTraining=false;
const SHOT_DRILLS=Object.freeze({clear:{title:'Overhead clear',cue:'Forehand or ↑ swipe · reach the ring · hit high',strokes:['clear','forehand'],height:[1.90,2.65]},forehand:{title:'Forehand',cue:'Forehand or ↑ swipe · contact your racket side',strokes:['forehand','clear'],height:[1.52,1.84]},backhand:{title:'Backhand',cue:'Backhand or ← swipe · reach the left-side ring',strokes:['backhand']},smash:{title:'Smash',cue:'Smash or fast ↓ swipe · hit high · moderate power',strokes:['smash','backhandSmash'],height:[1.85,3.10]},drop:{title:'Drop shot',cue:'Drop or ↗ swipe · soft touch over the net',strokes:['drop','backhandDrop','net']},drive:{title:'Flat drive',cue:'Drive or → swipe · meet the shuttle at chest height',strokes:['drive','backhandDrive']},backhandDrive:{title:'Backhand drive',cue:'Drive · contact on your left side',strokes:['backhandDrive']},backhandDrop:{title:'Backhand drop',cue:'Soft swipe ↗ · high left-side contact',strokes:['backhandDrop']},backhandSmash:{title:'Backhand smash',cue:'Fast swipe ↓ · high left-side contact',strokes:['backhandSmash']},lowDrop:{title:'Low forehand drop',cue:'Drop or ↗ swipe · low contact, soft touch',strokes:['drop'],height:[.43,1.65]},backhandLift:{title:'Backhand lift',cue:'Backhand or ← swipe · lift a low shuttle',strokes:['backhand'],height:[.43,1.51]},lift:{title:'Defensive lift',cue:'Forehand or ↑ swipe · lift a low shuttle high',strokes:['clear','forehand','backhand'],height:[.43,1.51]},net:{title:'Net shot',cue:'Net or ↖ swipe · use a gentle touch',strokes:['net'],height:[.43,1.75]},jumpSmash:{title:'Jump smash',cue:'Jump just before HIT NOW · then smash or ↓ swipe',strokes:['jumpSmash']},lungeNet:{title:'Lunge return',cue:'Tap LUNGE or C close to HIT NOW',strokes:['lungeNet']},diveNet:{title:'Dive save',cue:'Tap DIVE or Z close to HIT NOW',strokes:['diveNet']},shortServe:{title:'Short serve',cue:'Gentle swipe or Short Serve · aim for front service box',strokes:['shortServe'],serve:true},flickServe:{title:'Flick serve',cue:'Longer faster swipe or Flick Serve · aim deep, not out',strokes:['flickServe'],serve:true},behindBack:{title:'Behind the back',cue:'Reach the ring · hold early or double-tap, then ← swipe on TRICK NOW',strokes:['behindBack'],trick:true},tweener:{title:'Tweener',cue:'Reach the ring · hold early or double-tap, then ↑ swipe on TRICK NOW',strokes:['tweener'],trick:true},reverseSlice:{title:'Reverse slice',cue:'Hold early or double-tap · → swipe for cross-court slice drop at TRICK NOW',strokes:['reverseSlice'],trick:true},fakeSmashDrop:{title:'Fake smash drop',cue:'Hold early or double-tap · ↓ swipe for a smash feint and soft drop at TRICK NOW',strokes:['fakeSmashDrop'],trick:true}});
const activeShotDrill=()=>mode==='practice'&&shotTraining?SHOT_DRILLS[drillKind]||null:null;
const trainingTrick=()=>activeShotDrill()?.trick?drillKind:null;
const serveTraining=()=>!!activeShotDrill()?.serve;
function drillMatchingStroke(f){const drill=activeShotDrill();if(!drill)return true;if(f?.from!==0||!drill.strokes.includes(f.trainingStroke))return false;return !drill.height||f.a.y>=drill.height[0]&&f.a.y<=drill.height[1];}
function drillCue(){const d=activeShotDrill();return d?(d.title.toUpperCase()+' • '+d.cue):null;}
// Practice alone retains an above-court coach cue; the match HUD stays
// minimal. Instructions match the currently active input scheme.
const drillInstructions={
 clear:['Brisk swipe ↑ at high contact · reach the ring','DEFEND at high contact · reach the ring'],
 forehand:['Brisk swipe ↑ · meet shuttle on racket side','DEFEND · meet shuttle on racket side'],
 backhand:['Brisk swipe ← · meet shuttle on your left','DEFEND · meet shuttle on your left'],
 smash:['Fast swipe ↓ at high contact · moderate power','SMASH at high contact · moderate power'],
 drop:['Soft swipe ↗ · cushion over the net','ATTACK at high contact · use a soft release'],
 drive:['Fast swipe → · hit at chest height','ATTACK · hit at chest height'],
 backhandDrive:['Fast swipe → on the left side · chest height','ATTACK · left-side chest-height contact'],
 backhandDrop:['Soft swipe ↗ · high left contact','ATTACK at high left contact · soft release'],
 backhandSmash:['Fast swipe ↓ · high left contact','SMASH · high left contact'],
 lowDrop:['Soft swipe ↗ · low front-court contact','For exact low drop, choose Swipe mode and softly swipe ↗'],
 backhandLift:['Swipe ← · meet the low shuttle on your left','DEFEND · meet the low shuttle on your left'],
 lift:['Swipe ↑ · low contact, lift high','DEFEND · low contact, lift high'],
 net:['Soft swipe ↖ · gentle touch near net','DEFEND or ATTACK at net height · soft release'],
 jumpSmash:['JUMP before green ring, then fast swipe ↓','JUMP before green ring, then SMASH'],
 lungeNet:['Tap LUNGE when the ring turns green','Tap LUNGE when the ring turns green'],
 diveNet:['Tap DIVE when the shuttle is low and out of reach','Tap DIVE when the shuttle is low and out of reach'],
 shortServe:['Gentle swipe · land in the front diagonal box','SHORT SERVE · diagonal front service box'],
 flickServe:['Longer, faster swipe · aim deep, not out','FLICK SERVE · aim deep, not out'],
 behindBack:['Hold early or double-tap, then swipe ← at TRICK NOW','Use Swipe · hold early or double-tap, then ← at TRICK NOW'],
 tweener:['Hold early or double-tap, then swipe ↑ at TRICK NOW','Use Swipe · hold early or double-tap, then ↑ at TRICK NOW'],
 reverseSlice:['Hold early or double-tap, then swipe → at TRICK NOW','Use Swipe · hold early or double-tap, then → at TRICK NOW'],
 fakeSmashDrop:['Hold early or double-tap, then swipe ↓ at TRICK NOW','Use Swipe · hold early or double-tap, then ↓ at TRICK NOW'],
 defense:['Reach green ring; swipe ↑ to lift or ↖ to block','Reach green ring; DEFEND to lift or block'],
 tutorial:['Reach green ring; swipe ↑ to return','Reach green ring; DEFEND to return']
};
function paintTrainingCoach(){
 const el=$('trainingCoach'),visible=mode==='practice'&&phase!=='menu'&&!guidedLesson;
 if(el.hidden===visible)el.hidden=!visible;if(!visible)return;
 const d=activeShotDrill(),buttons=window.ArenaSwipeMode?.get()!=='swipe',text=drillInstructions[drillKind]||drillInstructions.tutorial;
 setText('trainingCoachTitle',d?.title|| (drillKind==='defense'?'Defense drill':'Return practice'));
 const cue=text[buttons?1:0];
 setText('trainingCoachHint',contactMarkerVisible()?cue:cue.replace('reach the ring','move to the shuttle').replace('Reach green ring','Reach the shuttle at HIT NOW').replace('before green ring','before HIT NOW').replace('when the ring turns green','at HIT NOW'));
}

let markerFeedbackState='hidden';
let onlineMenuOpen=false,onlineRestarted=false;
let network=null,remoteControls=new Map(),lastNetSent=0,guestServerSlot=0,guestReadyReceiverSlot=null,guestMarkerColor=null,guestLastSeq=-1,guestShuttleTarget=null,guestRotationTarget=null,guestFlightSide=null,guestRallyForecast=null;
let broadcastLock=null,broadcastOptions={intro:false,replay:false};
let activeRivalProfile=rivalProfile('balanced');
let rivalFemaleTemplate=null,rivalVariants={},rivalDisplayId='balanced';
const styleFor=p=>!network&&mode!=='practice'&&(p===cpu||p===cpu2)?activeRivalProfile:null;
const rivalReadCount=(p,f)=>p.rivalRead?.shot===f.shot&&!f.serve?p.rivalRead.run:0;
const receivingReaction=(p,f,base)=>rivalReaction(styleFor(p),base,rivalReadCount(p,f));
const arenaListeners=new Map();function arenaEmit(name,data){for(const f of arenaListeners.get(name)||[]){try{f(data);}catch(e){console.warn('Arena listener',e);}}}
let slowRemaining=0,decisiveCapture=null,decisiveHighlight=null;
let tapeRngState=0,trickRngState=0;
const trickRandom=()=>{if(requestedSeed==null)return Math.random();trickRngState^=trickRngState<<13;trickRngState^=trickRngState>>>17;trickRngState^=trickRngState<<5;return (trickRngState>>>0)/4294967296;};
const tapeRandom=()=>{if(requestedSeed==null)return Math.random();tapeRngState^=tapeRngState<<13;tapeRngState^=tapeRngState>>>17;tapeRngState^=tapeRngState<<5;return (tapeRngState>>>0)/4294967296;};
const reducedMotionQuery=window.matchMedia?.('(prefers-reduced-motion: reduce)');
const reducedMotion=()=>!!reducedMotionQuery?.matches;
const cinematicAllowed=()=>!network&&mode!=='practice'&&!reducedMotion()&&!document.hidden&&!webglContextLost&&!webglRecovery&&!broadcastLock;
function resetCinematics(){slowRemaining=0;decisiveCapture=null;decisiveHighlight=null;const e=$('cinematicCue');if(e)e.hidden=true;}
function captureDecisiveFrame(){
 const c=decisiveCapture;if(!c||c.flight!==flight||flight.t>.153||!renderer)return;
 const visual=getReplayVisual();if(visual)c.frames.push({t:flight.t,visual,cam:{position:camera.position.toArray(),quaternion:camera.quaternion.toArray(),fov:camera.fov}});
}
function prepareDecisiveShot(f,p,shot,power,speed){
 decisiveCapture=null;
 if(!cinematicAllowed())return;
 if(f.serve||!winningOpportunity({points,side:f.from,target,isGameWon}))return;
 const cross=netCrossing(f),netClear=!!cross&&(cross.p.y>1.600001||Math.abs(cross.p.x)>3.19);
 const unreachable=!!f.plan&&provablyUnreachable({receivers:[{x:f.receiver.x,z:f.receiver.z,maxSpeed:14}],marker:f.plan.zone,remaining:Math.min(f.duration,f.plan.t*f.duration+.15)});
 const live=eligibleImpactSlowMotion({mode,side:f.from,legal:legalLanding(f),netClear,opportunity:true,unreachable});
 decisiveCapture={flight:f,frames:[],live};
 if(live){slowRemaining=.6;}
 else captureDecisiveFrame();
}
function confirmDecisiveShot(f,winner,reason){
 const c=decisiveCapture;decisiveCapture=null;
 if(!cinematicAllowed()||!f||winner!==f.from||f.serve||reason!=='Shuttle lands in'||!isGameWon(points,winner,target))return;
 // A clean direct winner is only knowable after it lands. Replay the
 // recorded impact for .6 wall seconds at quarter speed, then slow the
 // confirmed landing; never grant either side extra live reaction time.
 if(c&&c.flight===f&&!c.live&&c.frames.length>=2)decisiveHighlight={frames:c.frames,elapsed:0};
 slowRemaining=.6;
 arenaEmit('winningSlowMotion',{matchId,side:winner,recordedImpact:!!decisiveHighlight,liveImpact:!!c?.live,rate:.25,seconds:.6});
}
let impactCamera=null;
function drawConfirmedImpact(){
 if(!decisiveHighlight||!renderer)return false;
 const frames=decisiveHighlight.frames,at=Math.min(.15,decisiveHighlight.elapsed*.25);let i=0;while(i+1<frames.length&&frames[i+1].t<=at)i++;
 const a=frames[i],b=frames[Math.min(i+1,frames.length-1)],blend=b.t>a.t?clamp((at-a.t)/(b.t-a.t),0,1):0;
 const actual=getReplayVisual();if(!actual)return false;
 impactCamera??=new THREE.PerspectiveCamera(45,camera.aspect,.10,65);impactCamera.aspect=camera.aspect;impactCamera.fov=a.cam.fov*.975;
 impactCamera.position.fromArray(a.cam.position);impactCamera.quaternion.fromArray(a.cam.quaternion);impactCamera.updateProjectionMatrix();impactCamera.updateMatrixWorld();
 const objects=[marker,markerFill,serviceZone,serviceOrigin,serverRing,landingRing,trailLine,...players.map(p=>p.groundShadow?.plane)].filter(Boolean);const visible=objects.map(o=>o.visible);
 try{applyReplayVisual(a.visual,b.visual,blend);for(const o of objects)o.visible=false;const focus=[{p:shuttle.position.clone(),r:.15},{p:human.root.position.clone().add(v(0,1.0,0)),r:.8}];const d=cameraRetreat(focus.map(({p,r})=>({...impactCamera.worldToLocal(p),radius:r})),{fov:impactCamera.fov,aspect:impactCamera.aspect,safeX:.90,safeY:.90});if(d>0){impactCamera.position.add(v(0,0,d).applyQuaternion(impactCamera.quaternion));impactCamera.updateMatrixWorld();}if(activePhysicalShadows)renderer.shadowMap.needsUpdate=true;renderer.render(scene,impactCamera);return true;}
 finally{try{applyReplayVisual(actual);}finally{objects.forEach((o,i)=>o.visible=visible[i]);if(activePhysicalShadows)renderer.shadowMap.needsUpdate=true;}}
}
function cinematicDelta(dt,wall=dt){
 if(!cinematicAllowed()||paused){resetCinematics();return dt;}
 wall=Math.max(dt,Math.min(.5,wall));let scale=wall>0?dt/wall:1;
 const cue=$('cinematicCue');
 if(decisiveHighlight){
  const remaining=.6-decisiveHighlight.elapsed;decisiveHighlight.elapsed=Math.min(.6,decisiveHighlight.elapsed+wall);
  if(decisiveHighlight.elapsed<.6){if(cue){cue.hidden=false;cue.textContent='WINNING SHOT · 0.25×';}return 0;}
  const spill=Math.max(0,wall-remaining);decisiveHighlight=null;wall=spill;
 }
 const wasSlow=slowRemaining>0;const q=slowClockStep(slowRemaining,wall);slowRemaining=q.remaining;if(wasSlow&&slowRemaining<=0&&['point','nextgame','interval'].includes(phase))maybeAIRecovery();
 if(cue){cue.hidden=!(slowRemaining>0)&&phase!=='ending';if(slowRemaining>0)cue.textContent='SLOW MOTION · 0.25×';else if(phase==='ending')cue.textContent=gamesWon[0]>gamesWon[1]?'MATCH WON · '+points.join(' – '):'MATCH COMPLETE · '+points.join(' – ');}
 return q.simulation*scale;
}
let armedTrickFlight=null,armedTrickType=null;
let autoReachEnabled=true,autoReachFlight=null,autoReachKind=null;
let queuedTechnique=null,queuedSwipeAim=null,queuedSwipeIntent=null,queuedSmartIntent=null,bhMode=false,diveLeft=0,diveCooldown=0,shotPower=.58,shotInputT=.6,activeCharge=null,lastGrade='READY',mode='singles',selectedMode='singles',gamesMax=1,gamesWon=[0,0],gameNumber=1,stamina=100,partnerHits=0,practiceReturns=0,practiceFeeds=0,cameraMode='action',lastStamina=-1;
const inputResetters=new Set();let gamepadInput=null,joystickTouch=null;let joyX=0,joyZ=0,gamepadX=0,gamepadZ=0,joystickPointer=null,jumpLeft=0,lungeLeft=0,lungeCooldown=0,strokeAim=0;
// The joystick owns a held local sprint independently of the existing
// keyboard/button burst. A single crossing pays the ordinary activation
// cost; actual movement keeps paying the sprint distance-fatigue rate.
let joySprintActive=false,joySprintLatched=false,joySprintBurstOwned=false,joySprintRequested=false;
const isSprinting=()=>sprintLeft>0||joySprintActive;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const SKILLS=[
 {name:'EASY',speed:3.85,reaction:.31,reach:.93,contact:2.20,precision:.46,error:.20,aggression:.18},
 {name:'MEDIUM',speed:4.9,reaction:.22,reach:1.05,contact:2.32,precision:.31,error:.10,aggression:.39},
 {name:'HARD',speed:5.85,reaction:.14,reach:1.16,contact:2.39,precision:.18,error:.035,aggression:.82},
 {name:'EXPERT',speed:6.65,reaction:.075,reach:1.23,contact:2.42,precision:.085,error:.012,aggression:.92}
];
// Auto footwork is an input aid, not a second hidden difficulty penalty.
 // Local normal play must be at least as fast as ordinary manual movement;
 // difficulty still controls the opponent, while online/practice stay exact.
const localNormalAssist=()=>!network&&mode!=='practice';
const assistSpeed=()=>((localNormalAssist()?[6.8,5.9,5.6,5.6]:[6.8,5.9,4.65,3.8])[difficulty]||6.8);
const assistReaction=()=>((localNormalAssist()?[0,.07,.07,.07]:[0,.07,.19,.24])[difficulty]||0);
const assistReach=()=>[1.55,1.42,1.14,.96][difficulty]||1.55;
const controlledActor=p=>p===human||isRemoteActor(p);
const baseSkillFor=p=>isRemoteActor(p)?{speed:remoteControls.get(players.indexOf(p))?.assist?assistSpeed():5.6,reaction:.10,reach:assistReach(),contact:GROUND_CONTACT_HEIGHT,error:0,precision:.16,aggression:.62}:p===partner?SKILLS[2]:p===human?{speed:assist?assistSpeed():5.6,reaction:.10,reach:assist?assistReach():1.04,contact:GROUND_CONTACT_HEIGHT,precision:.16,error:.03,aggression:.62}:SKILLS[difficulty]||SKILLS[0];
// Local-only fatigue: every active player pays for actual court movement.
// The existing referee/host/guest protocol and its energy rules are unchanged.
const energyOf=p=>p===human?stamina:p.localEnergy??100;
const exhausted=p=>!network&&!!p.exhausted;
const energyZone=p=>exhausted(p)?'exhausted':energyOf(p)<=15?'critical':energyOf(p)<30?'low':'normal';
const resetFatigue=p=>{p.exhausted=false;p.exhaustUntil=0;p.exhaustDeadline=0;p.breathAt=0;p.idleSeconds=0;p.pointRestLeft=0;p.intervalRestLeft=0;p.boostersUsed=0;p.lastBoosterPoint=null;p.recovery=null;p.recoveryGlowUntil=0;if(p.pro?.recoveryProps){const r=p.pro.recoveryProps;r.station.group.visible=r.fx.group.visible=r.bottle.visible=r.towel.visible=false;}};
function beginExhaustion(p){
 if(network||p.exhausted)return;
 p.exhausted=true;p.exhaustUntil=clock+3;p.exhaustDeadline=clock+3.5;p.breathAt=Math.max(p.breathAt||0,clock);p.autoSplitUntil=p.autoLungeUntil=p.impactHoldUntil=p.trickCueUntil=0;
 if(p===human){autoReachFlight=autoReachKind=null;sprintLeft=splitLeft=lungeLeft=diveLeft=0;stopJoystickSprint(false);message('OUT OF BREATH • recover');}
 arenaEmit('fatigue',{slot:players.indexOf(p),side:p.side>0?0:1,exhausted:true,energy:0});
}
const changeLocalEnergy=(p,delta)=>{
 const before=energyOf(p),scaled=delta<0?delta*localFormatMultiplier(gamesMax):delta,next=clamp(before+scaled,0,100);
 if(!network&&next<=0&&!p.exhausted)beginExhaustion(p);
 if(p===human)setStamina(next);else p.localEnergy=next;
};
const fatigueSpeed=p=>localFatigueSpeed(energyOf(p),exhausted(p));
const fatigueReach=p=>network?1:localFatigueReach(energyOf(p),exhausted(p));
const fatigueAccel=p=>localFatigueAcceleration(energyOf(p),exhausted(p));
const fatigueRecovery=p=>localFatigueRecovery(energyOf(p),exhausted(p));
const skillFor=p=>{const cfg=baseSkillFor(p);return network?cfg:{...cfg,speed:cfg.speed*fatigueSpeed(p),reachScale:fatigueReach(p)};};
// Recovery charges are match-wide, per athlete and never affect online referee play.
const recoveryEnabled=()=>!network&&mode!=='practice';
const recoveryWindow=()=>recoveryEnabled()&&!decisiveHighlight&&slowRemaining<=0&&completedPoints>0&&!paused&&!broadcastLock&&!webglContextLost&&!webglRecovery&&['point','ready','interval','nextgame'].includes(phase);
const boosterArgs=p=>({totalGames:gamesMax,used:p.boostersUsed||0,completedPoints,lastUsedPoint:p.lastBoosterPoint,energy:energyOf(p),gameNumber,points,target});
const boosterRemaining=p=>Math.max(0,localBoosterAllocation(gamesMax)-(p.boostersUsed||0));
const boosterWait=p=>p.lastBoosterPoint==null?0:Math.max(0,localBoosterCooldown(gamesMax)-(completedPoints-p.lastBoosterPoint));
function paintRecoveryHud(){
 const panel=$('energyDrinkPanel'),btn=$('energyDrink');if(!panel||!btn)return;
 const active=phase==='recovery'&&!!recoveryBreak,eligible=recoveryWindow(),visible=recoveryEnabled()&&!paused&&(eligible||active);
 if(panel.hidden===visible)panel.hidden=!visible;
 const can=eligible&&localBoosterAvailable(boosterArgs(human))&&human.lastBoosterPoint!==completedPoints;
 if(btn.disabled===can)btn.disabled=!can;
 const rival=mode==='doubles'?boosterRemaining(cpu)+'/'+boosterRemaining(cpu2):boosterRemaining(cpu);
 const wait=boosterWait(human);
 const description=active?'BREAK '+Math.max(0,RECOVERY_DURATION-recoveryBreak.elapsed).toFixed(1)+'s':boosterRemaining(human)===0?'USED':wait?'COOLDOWN':human.lastBoosterPoint===completedPoints?'NEXT POINT':energyOf(human)>=100?'FULL':'RECOVER';
 setText('energyDrinkText',description);
 setText('energyDrinkStatus','YOU '+boosterRemaining(human)+' · AI '+rival+(wait?' · '+wait+'pt':'')+(mode==='doubles'?' · P '+boosterRemaining(partner):''));
 btn.title=can?'Recover 37.5 stamina points between rallies':description;
 $('stamina').dataset.energyRecovering=String(!!human.recovery||clock<(human.recoveryGlowUntil||0));
 $('rivalStamina').dataset.energyRecovering=String([cpu,...(mode==='doubles'?[cpu2]:[])].some(p=>p.recovery||clock<(p.recoveryGlowUntil||0)));
}
function activateRecovery(actors){
 if(!recoveryWindow())return false;
 const chosen=actors.filter(p=>p.root.visible&&localBoosterAvailable(boosterArgs(p))&&p.lastBoosterPoint!==completedPoints);
 if(!chosen.length)return false;
 recoveryBreak={elapsed:0,priorPhase:phase,priorTimer:pointTimer,priorMessage:$('callout').textContent,priorTiming:$('timing').textContent,priorHelp:$('help').textContent,actors:chosen};
 clearMovement();jumpLeft=lungeLeft=diveLeft=sprintLeft=splitLeft=0;queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;
 phase='recovery';flight=null;marker.visible=markerFill.visible=false;
 for(const p of chosen){
  p.boostersUsed=(p.boostersUsed||0)+1;p.lastBoosterPoint=completedPoints;
  const side=p.x>=0?1:-1,targetX=side*(mode==='doubles'?3.53:3.38);let recoveryZ=clamp(Math.abs(p.z),1.45,5.5);if(side<0&&recoveryZ>2&&recoveryZ<4.45)recoveryZ=4.85;if(side>0&&p.side<0&&recoveryZ>2&&recoveryZ<3.75)recoveryZ=4.15;const targetZ=p.side*recoveryZ;
  // Face the technical table with the nondominant hand on the outside
  // of the court. Keep every actual starting position for an exact return.
  const stationYaw=side>0?Math.PI:0,originYaw=p.root.rotation.y;
  p.recovery={elapsed:0,side,walking:true,originX:p.x,originZ:p.z,originYaw,originRelative:p.relativeYaw||0,targetX,targetZ,station:[targetX,0,targetZ],stationYaw,yaw:originYaw};
  p.swing=p.swingAge=0;p.stroke='ready';p.swingMode=null;p.contactPos=null;p.visualStrikeVector=null;p.visualOutgoing=null;p.autoSplitUntil=p.autoLungeUntil=p.impactHoldUntil=p.trickCueUntil=0;
  arenaEmit('booster',{slot:players.indexOf(p),side:p.side>0?0:1,matchId,remaining:boosterRemaining(p),completedPoints});
 }
 message(chosen.includes(human)?'ENERGY DRINK • court-side recovery':'RIVAL / PARTNER • recovery timeout');hud('RECOVERY TIMEOUT','3.5 seconds • next serve paused');
 score();return true;
}
function requestRecovery(){return activateRecovery([human]);}
function maybeAIRecovery(){
 if(!recoveryWindow()||decisiveHighlight||slowRemaining>0)return false;
 return activateRecovery(players.filter(p=>p!==human&&p.root.visible&&localShouldUseBooster(boosterArgs(p))));
}
function tickRecovery(dt){
 const b=recoveryBreak;if(!b)return false;
 b.elapsed=Math.min(RECOVERY_DURATION,b.elapsed+dt);
 // Walk to the nearest touchline, keeping foot targets, actual velocity and
 // original match coordinates separate from the scoring/serve state.
 for(const p of players)if(p.root.visible){
  p.previousVX=p.vx;p.previousVZ=p.vz;p.vx=p.vz=0;
  const r=p.recovery;
  if(r){
   const t=b.elapsed,arrival=.76,returnStart=2.83;
   r.elapsed=t;r.walking=t<arrival||t>returnStart;
   const outbound=recoveryEase(t/arrival),inbound=recoveryEase((t-returnStart)/(RECOVERY_DURATION-returnStart));
   const travel=outbound*(1-inbound),x=r.originX+(r.targetX-r.originX)*travel,z=r.originZ+(r.targetZ-r.originZ)*travel;
   p.vx=(x-p.x)/Math.max(dt,.001);p.vz=(z-p.z)/Math.max(dt,.001);p.x=x;p.z=z;
   const walkYaw=Math.atan2(r.originX-r.targetX,r.originZ-r.targetZ),returnYaw=walkYaw+Math.PI;
   if(t<arrival){const facing=recoveryYaw(r.originYaw,walkYaw,t/.24);r.yaw=recoveryYaw(facing,r.stationYaw,(t-.48)/.28);}
   else if(t>returnStart){const facing=recoveryYaw(r.stationYaw,returnYaw,(t-returnStart)/.22);r.yaw=recoveryYaw(facing,r.originYaw,(t-3.25)/.25);}
   else r.yaw=r.stationYaw;
  }
  animatePlayer(p,dt);
 }
 const segment=b.elapsed<.76?'COURTSIDE • walk and rest':b.elapsed<1.59?'TOWEL • cool down':b.elapsed<2.67?'HYDRATE • replenish energy':b.elapsed<2.83?'BREATHE • reset': 'RETURN • ready to play';
 if(b.segment!==segment){b.segment=segment;hud('RECOVERY TIMEOUT',segment);}
 paintRecoveryHud();
 if(b.elapsed+1e-7<RECOVERY_DURATION)return true;
 for(const p of b.actors){
  const before=energyOf(p);changeLocalEnergy(p,localBoosterEnergy(before)-before);
  p.x=p.recovery.originX;p.z=p.recovery.originZ;p.relativeYaw=p.recovery.originRelative;p.recovery=null;p.vx=p.vz=0;p.recoveryGlowUntil=clock+1.25;
  if(p.exhausted&&clock>=p.exhaustUntil&&energyOf(p)>18){p.exhausted=false;p.exhaustUntil=p.exhaustDeadline=0;arenaEmit('fatigue',{slot:players.indexOf(p),side:p.side>0?0:1,exhausted:false,energy:energyOf(p)});}
  p.breathAt=clock+1.15;
  arenaEmit('boosterComplete',{slot:players.indexOf(p),side:p.side>0?0:1,matchId,energy:energyOf(p),restored:energyOf(p)-before,remaining:boosterRemaining(p),completedPoints});
 }
 recoveryBreak=null;phase=b.priorPhase;pointTimer=b.priorTimer;clearMovement();
 // All score, server, service timer and original coordinates are restored.
 // Do not call ready() here; doing so would restart the pre-existing timer.
 for(const p of b.actors)animatePlayer(p,0);
 message(b.priorMessage);hud(b.priorTiming,b.priorHelp);score();
 return true;
}
function paintRivalEnergy(){
 paintRecoveryHud();
 const label=$('rivalStamina'),row=$('rivalEnergyRow');const hide=!!network||mode==='practice';if(row.hidden!==hide)row.hidden=hide;
 const own=energyZone(human);$('stamina').setAttribute('aria-label','Your stamina '+$('stamina').textContent+', '+own);stage.dataset.fatigueState=network?'normal':own;
 $('stamina').dataset.energyZone=network?(stamina<12?'critical':stamina<30?'low':'normal'):own;
 if(row.hidden)return;
 const a=energyOf(cpu)>0?Math.max(1,Math.round(energyOf(cpu))):0,b=energyOf(cpu2)>0?Math.max(1,Math.round(energyOf(cpu2))):0,sa=energyZone(cpu),sb=energyZone(cpu2);
 label.textContent=mode==='doubles'?a+'%/'+b+'%':a+'%';
 label.setAttribute('aria-label',mode==='doubles'?'Rival 1 '+a+' percent '+sa+', Rival 2 '+b+' percent '+sb:'Rival '+a+' percent '+sa);
 const zones=[sa,...(mode==='doubles'?[sb]:[])];label.dataset.energyZone=['exhausted','critical','low','normal'].find(z=>zones.includes(z));
 $('rivalEnergyFill').style.width=(mode==='doubles'?Math.min(a,b):a)+'%';
}
// Trick follow-through is presentation only; keep V71 fatigue and court movement windows.
const gameplaySwinging=p=>p.swing>0&&(!isRescueTrick(p.stroke)||p.swingAge<(p.stroke==='behindBack'?.55:.52));
const localEnergyTick=(dt)=>{
 if(network||paused||['menu','result','ending'].includes(phase))return;
 const rest=['point','interval','nextgame'].includes(phase);
 for(const p of players)if(p.root.visible){
  if(energyOf(p)<=0&&!p.exhausted)beginExhaustion(p);
  if(p.exhausted){
   // Metabolic recovery continues even when walking slowly; the enforced
   // exhausted phase lasts 3s and until energy rises above 18%.
   const recovery=dt*8.2;changeLocalEnergy(p,recovery);if(rest){const key=phase==='interval'||phase==='nextgame'?'intervalRestLeft':'pointRestLeft';p[key]=Math.max(0,(p[key]??0)-recovery);}
   if(clock>=p.exhaustUntil&&energyOf(p)>18){
    p.exhausted=false;p.exhaustUntil=p.exhaustDeadline=0;
    arenaEmit('fatigue',{slot:players.indexOf(p),side:p.side>0?0:1,exhausted:false,energy:energyOf(p)});
   }
  }else if(rest){
   const interval=phase==='interval'||phase==='nextgame',key=interval?'intervalRestLeft':'pointRestLeft',rate=interval?(phase==='nextgame'?18/2.3:6):3.2;
   const dose=Math.min(p[key]??0,dt*rate);
   p[key]=Math.max(0,(p[key]??0)-dose);if(dose>0)changeLocalEnergy(p,dose);
  }
  else if(['ready','flight'].includes(phase)){
   const pressing=p===human&&(moveKeys.size||Math.hypot(joyX+gamepadX,joyZ+gamepadZ)>.08||jumpLeft||sprintLeft||splitLeft||lungeLeft||diveLeft);
   const active=pressing||gameplaySwinging(p)||Math.hypot(p.vx,p.vz)>.18||(p.autoLungeUntil||0)>clock||(p.autoSplitUntil||0)>clock;
   p.idleSeconds=active?0:(p.idleSeconds||0)+dt;
   if(p.idleSeconds>.25){
    const dose=phase==='ready'?Math.min(p.pointRestLeft??0,dt*.9):dt*.55;
    if(phase==='ready')p.pointRestLeft=Math.max(0,(p.pointRestLeft??0)-dose);
    if(dose>0)changeLocalEnergy(p,dose);
   }
  }
  if((energyOf(p)<15||p.exhausted)&&['flight','ready','point','interval','nextgame'].includes(phase)){
   if(clock>=(p.breathAt||0)){arenaEmit('breath',{slot:players.indexOf(p),side:p.side>0?0:1,exhausted:p.exhausted,intensity:p.exhausted?1:clamp((15-energyOf(p))/15,0,1),matchId});p.breathAt=clock+1.15;}
  }else p.breathAt=0;
 }
};

let rightServer=[human,cpu],formation='READY',lastTeamReceiver=null,serviceWait=0,guestServiceCountdown=null;
function activeServiceCountdown(){return phase==='ready'&&mode!=='practice'?(network?.role==='guest'?guestServiceCountdown:serviceCountdown(serviceWait)):null;}
function paintServiceClock(){
 const el=$('serviceClock');if(!el)return;
 const n=activeServiceCountdown(),visible=n!==null&&!paused&&!broadcastLock&&networkConnected;
 if(el.hidden===visible)el.hidden=!visible;if(!visible)return;
 const text=(server===0?(mode==='doubles'?'YOUR TEAM':'YOUR'):'RIVAL')+' SERVE · '+n+'s';
 if(el.textContent!==text){el.textContent=text;el.dataset.urgent=String(n<=3);}
}
const team=side=>side===0?[human,partner]:[cpu,cpu2];
const other=(p,side)=>team(side).find(a=>a!==p);
function designatedServiceReceiver(from){const receiving=1-from,right=rightServer[receiving];return mode==='doubles'?doublesServiceCourtActor(right,other(right,receiving),points[from]):receiving===0?human:cpu;}
function serviceStanceActive(){return phase==='ready'&&(mode!=='practice'||serveTraining());}
function readyReceiverActor(){
 if(network?.role==='guest'&&mode==='doubles'){
  const slot=guestMapping(network.localSlot).indexOf(guestReadyReceiverSlot);
  return slot>=0?players[slot]:null;
 }
 return designatedServiceReceiver(server);
}
function requiredServiceActor(p){return p===serverActor()||p===readyReceiverActor();}
// Delivery is the short actual wind-up/release, not the whole ready
// interval or service countdown. The remote protocol submits the release
// itself, so host enforcement also runs at the exact commit.
function serviceDeliveryActive(){
 if(mode!=='doubles'||phase!=='ready'||paused||broadcastLock||onlineMenuOpen)return false;
 const serving=serverActor();
 if(serving===human)return !!(activeCharge||keyboardCharge||mouseGesture?.serve);
 return !isRemoteActor(serving)&&network?.role!=='guest'&&pointTimer<=.18;
}
function serviceDistractionPartner(p){return serviceDeliveryActive()&&!requiredServiceActor(p);}
function enforceServiceDeliveryPartners(force=false){
 if(mode!=='doubles'||phase!=='ready'||network?.role==='guest'||!force&&!serviceDeliveryActive())return;
 const serving=serverActor(),receiving=readyReceiverActor();if(!serving||!receiving)return;
 for(const p of players)if(p.root.visible&&!requiredServiceActor(p)){
  const hadMotion=p===human&&(jumpLeft||sprintLeft||splitLeft||lungeLeft||diveLeft||joySprintActive);
  if(p===human){jumpLeft=sprintLeft=splitLeft=lungeLeft=diveLeft=0;stopJoystickSprint(false);}
  const c=isRemoteActor(p)?remoteControls.get(players.indexOf(p)):null;
  const remoteMotion=c&&(c.jumpUntil>clock||c.boostUntil>clock||c.lungeUntil>clock||c.diveUntil>clock);
  if(c){c.jumpUntil=c.boostUntil=c.lungeUntil=c.diveUntil=0;}
  const q=servicePartnerClearPosition(p,serving,receiving);
  const moved=Math.hypot(p.x-q.x,p.z-q.z)>1e-7;
  if(moved){p.x=q.x;p.z=q.z;p.vx=p.vz=0;p.footTargets=null;p.splitVisual=null;}
  if(force&&(moved||hadMotion||remoteMotion))animatePlayer(p,0);
 }
}
function wrongServiceReceiver(f,p){return f?.serviceReceiverSlot!=null&&f.serviceReceiverSlot!==players.indexOf(p);}
function serverActor(){if(network?.role==='guest'&&Number.isInteger(guestServerSlot)){const i=guestMapping(network.localSlot).indexOf(guestServerSlot);if(i>=0)return players[i];}if(mode!=='doubles')return server===0?human:cpu;return points[server]%2===0?rightServer[server]:other(rightServer[server],server);}
function humanServing(){if(network?.role==='guest')return guestServerSlot===network.localSlot;return server===0&&serverActor()===human;}
function setFormation(v){if(v!==formation){formation=v;$('formationLabel').textContent=v;} const el=$('formationHud'),hide=mode!=='doubles';if(el.hidden!==hide)el.hidden=hide;}

let last=performance.now(),smoothed=60;
function setText(id,value){const el=$(id);if(el.textContent!==value)el.textContent=value;}
// The full flight telemetry is retained for diagnostics and network clients;
// the only visible value is the instantaneous speed in the stamina card.
let liveShuttleMetrics=null;
function paintShuttleTelemetry(metrics=null){
 const valid=metrics&&[metrics.kmh,metrics.elapsed,metrics.duration].every(n=>Number.isFinite(n)&&n>=0);
 liveShuttleMetrics=valid?{kmh:metrics.kmh,elapsed:metrics.elapsed,duration:metrics.duration}:null;
 setText('flightMetrics',valid?Math.round(metrics.kmh)+' km/h · '+metrics.elapsed.toFixed(2)+' / '+metrics.duration.toFixed(2)+'s':'SHUTTLE —');
 setText('shuttleSpeed',valid?Math.round(metrics.kmh)+' km/h':'—');
}

let backhandCueUntil=0;
function message(t){
 const cue=$('callout');
 if(t==='BACKHAND SMASH!'){backhandCueUntil=clock+.48;cue.dataset.strokeCue='backhandSmash';}
 else if(cue.dataset.strokeCue){
  if(phase==='flight'&&flight?.backhandSmash&&clock<backhandCueUntil&&/^(MOVE •|WAIT •|ADJUST REACH •|HIT NOW •|PARTNER •)/.test(t))return;
  delete cue.dataset.strokeCue;
 }
 setText('callout',t);
}
function hud(t,h){setText('timing',t);setText('help',h||'');}
// Persistent player-selected racket-side mode, not a hidden one-shot
// modifier. Explicit Backhand remains explicit; service never changes.
function setBackhandMode(on){bhMode=!!on;for(const id of ['bhToggle','desktopBhToggle']){const el=$(id);if(el){el.setAttribute('aria-pressed',String(bhMode));el.textContent=bhMode?'BH ON':'BH OFF';}}syncTouchLabels();}
document.addEventListener('arena:manual-backhand-hidden',()=>{if(bhMode)setBackhandMode(false);});
function toggleBackhandMode(){if(!onlineMenuOpen&&!paused&&['ready','flight','point','nextgame','interval'].includes(phase))setBackhandMode(!bhMode);}
function backhandPreference(shot,technique=null,enabled=bhMode,serving=false){
 if(!enabled||serving)return technique;
 if(shot==='clear'&&(!technique||['clear','forehand'].includes(technique)))return 'backhand';
 if(shot==='drop'&&(!technique||technique==='drop'))return 'backhandDrop';
 if(shot==='smash'&&(!technique||technique==='smash'))return 'backhandSmash';
 return technique;
}
// The old shot DOM identities remain stable for saved touch layouts.
const smartButtonsEnabled=()=>window.ArenaSwipeMode?.get()!=='swipe';
const smartButtonFor=el=>smartButtonsEnabled()?el?.dataset?.smartButton:null;
function contextualSmartFor(action,actor,ball,x,z,jumping,power,ctx){
 const base=chooseSmartButton(action,{height:ball.y,depth:ball.z,lateral:(ball.x-x)*actor.side,jump:jumping});
 const force=clamp(Number.isFinite(power)?power:.58,0,1),type=action==='smash'?'smash':action==='defend'?'forehand':base?.shot==='drop'?'drop':base?.shot==='drive'?'drive':'forehand';
 return contextualRallyStroke(base,{button:action,type,velocity:.35+force*1.35,length:.25+force*.60,downward:action==='smash'},ctx);
}
function contextSmart(action,actual=false,power=.58,controller=false){
 if((!smartButtonsEnabled()&&!controller)||!isSmartButton(action))return null;
 const serving=phase==='ready'&&humanServing();
 if(serving)return chooseSmartButton(action,{serving:true});
 if(network?.role==='guest'){const g=guestContext();return contextualSmartFor(action,human,g.ball,g.x,g.z,human.netMotion?.jump>0,power,g.ctx);}
 const at=actual||!flight||flight.from!==1||inContactWindow(human,flight,shuttle.position,flight.t/flight.duration),ball=at?shuttle.position:flight.plan.c,x=at?human.x:flight.plan.zone.x,z=at?human.z:flight.plan.zone.z;
 return contextualSmartFor(action,human,ball,x,z,jumpLeft>0,power,contactContextFor(human,ball,x,z,at,jumpLeft>0));
}
function smartButtonShot(action,power,stick=touchStickAim(),controller=false){
 const chosen=contextSmart(action,false,power,controller);if(!chosen)return;
 const serving=phase==='ready'&&humanServing();if(serving&&action==='smash')return;
 hit(chosen.shot,power,serving?null:chosen.technique,null,null,serving?null:action,stick,controller);
 if(!controller&&touchAimPointer===null)clearTouchAim();
}

function syncTouchLabels(){
 const serveNow=phase==='ready'&&humanServing()&&!paused,smart=smartButtonsEnabled();
 document.querySelector('.shot-grid').classList.toggle('serve-state',serveNow);
 $('touchLabel').textContent=serveNow?'CHOOSE SERVE':bhMode?'BH SHOTS':'SHOTS';document.querySelector('.touch-shots').classList.toggle('serve-state',serveNow);if(phase!=='flight'||paused)document.querySelector('.touch-shots').dataset.contactCue='none';
 const labels=serveNow?{backhand:['SHORT SERVE','LOW'],forehand:['FLICK SERVE','HIGH'],drop:['SHORT SERVE','LOW'],net:['SHORT SERVE','LOW'],drive:['FLICK SERVE','HIGH'],smash:['FLICK SERVE','HIGH']}:{backhand:['BACKHAND','LEFT'],forehand:bhMode?['BH CLEAR','BACKHAND']:['FOREHAND','RIGHT'],drop:[bhMode?'BH DROP':'DROP','SLICE'],net:['NET','HAIRPIN'],drive:['DRIVE','FLAT'],smash:[bhMode?'BH SMASH':jumpLeft>0?'JUMP SMASH':'SMASH','POWER']};
 document.querySelectorAll('[data-mobile-shot]').forEach(b=>{let type=b.dataset.mobileShot,label=labels[type];if(label){b.querySelector('strong').textContent=label[0];b.querySelector('small').textContent=label[1];}b.disabled=paused||!['flight','ready','point','nextgame','interval'].includes(phase);});
 for(const b of document.querySelectorAll('[data-shot]')){const type=b.dataset.shot,on=bhMode&&!serveNow,labels=serveNow?{clear:'FLICK SERVE',drop:'SHORT SERVE',smash:'FLICK SERVE',net:'SHORT SERVE',drive:'FLICK SERVE',backhand:'SHORT SERVE'}:{clear:on?'BH CLEAR':'CLEAR',drop:on?'BH DROP':'DROP',smash:on?'BH SMASH':'SMASH',net:'NET',drive:'DRIVE',backhand:'BACKHAND'};if(labels[type])b.querySelector('strong').textContent=labels[type];}
 if(smart){
  $('touchLabel').textContent=serveNow?'CHOOSE SERVE':'SMART SHOTS';
  for(const b of document.querySelectorAll('[data-smart-button]')){
   const action=b.dataset.smartButton,caption=serveNow?{attack:['FLICK SERVE','HIGH'],defend:['SHORT SERVE','LOW'],smash:['SMASH','HIGH ONLY']}[action]:{attack:['ATTACK','DRIVE / DROP'],defend:['DEFEND','LIFT / CLEAR'],smash:['SMASH','HIGH ONLY']}[action];
   b.querySelector('strong').textContent=caption[0];b.querySelector('small').textContent=caption[1];b.disabled=paused||!['flight','ready'].includes(phase)||serveNow&&action==='smash';b.title=action==='smash'?'High contact: smash; low contact: safe drive, net or lift':action==='attack'?'Attacking placement chosen for your contact':'Defensive lift, clear or net return';
  }
 }
 $('mobileHelp').textContent=serveNow?'Hold Short or Flick, release to serve':smart?'Hold for power • release to choose attack, defend or smash':bhMode?'BH: clear/drop/smash • drive/net unchanged':'Automatic forehand/backhand • swipe to hit';
 // Desktop legacy labels are restored when switching to Swipe.
 if(!smart)for(const b of document.querySelectorAll('.shot[data-smart-button]')){b.querySelector('small').textContent={smash:'5 • Power',clear:'K / 4 • Deep',drop:'Q / 1 • Soft'}[b.dataset.shot];b.disabled=false;b.removeAttribute('title');}
 if(!smart)for(const b of document.querySelectorAll('.touch-shot[data-smart-button]'))b.removeAttribute('title');
}
function setStamina(x){stamina=clamp(x,0,100);let n=!network&&stamina>0?Math.max(1,Math.round(stamina)):Math.round(stamina);if(n!==lastStamina){const label=$('stamina');label.textContent=n+'%';label.dataset.energyZone=network?(n<12?'critical':n<30?'low':'normal'):energyZone(human);label.setAttribute('aria-label','Your stamina '+n+' percent, '+label.dataset.energyZone);$('energyFill').style.width=n+'%';lastStamina=n;}}
function paintVenueCaption(){const header=document.querySelector('.app header'),picker=$('courtStadiumPicker');if(!header||!picker)return;let caption=$('arenaVenueCaption');if(!caption){caption=document.createElement('span');caption.id='arenaVenueCaption';caption.setAttribute('aria-label','Current stadium');header.insertBefore(caption,$('centerCam'));}caption.textContent=venueTheme?.city||'Centre Court';caption.title=venueTheme?.name||'Centre Court';caption.hidden=!picker.hidden||!['ready','flight','point','nextgame','interval','recovery','ending'].includes(phase);}
function score(){paintStadiumPicker();paintVenueCaption();if($('lite'))$('lite').disabled=!['menu','result'].includes(phase);paintTrainingCoach();paintServiceClock();paintRivalEnergy();refreshServiceZone();paintArenaBoard(); $('receiverLabel').textContent='YOU '+totalHits+' · AI '+partnerHits;const names=matchTeamNames(),nameText=n=>n.length>17?n.slice(0,16)+'…':n;const youLabel=mode==='practice'?(serveTraining()?'SERVES':'RETURNS'):nameText(names[0]),rivalLabel=mode==='practice'?(serveTraining()?'ATTEMPTS':'FEEDS'):nameText(names[1]);$('youName').textContent=youLabel;$('youName').title=names[0];$('rivalName').textContent=rivalLabel;$('rivalName').title=names[1];$('you').textContent=mode==='practice'?practiceReturns:points[0];$('rival').textContent=mode==='practice'?practiceFeeds:points[1];$('modeLabel').textContent=mode==='doubles'?'DOUBLES':mode==='practice'?'PRACTICE':'SINGLES';$('targetLabel').textContent=mode==='practice'?'DRILL':'TO '+target;$('gameLabel').textContent=mode==='practice'?'RETURNS / FEEDS':'G'+gameNumber+' • '+gamesWon[0]+'–'+gamesWon[1];const pressure=matchPressure({points,gamesWon,target,games:gamesMax,mode,isGameWon}),skill=$('skillLabel');skill.textContent=pressure.label||(network?'ONLINE':(SKILLS[difficulty]||SKILLS[0]).name);skill.dataset.pressure=pressure.label;skill.dataset.pressureSide=pressure.side===null?'':String(pressure.side);skill.title=pressure.label?(pressure.label+(pressure.side!==null?' · '+names[pressure.side]:'')):(network?'ONLINE':(SKILLS[difficulty]||SKILLS[0]).name);$('serverYou').textContent=server===0?(mode==='doubles'&&serverActor()===partner?'● PARTNER':'● SERVE'):'';$('serverAI').textContent=server===1?'● SERVE':'';if($('serviceCourtLabel')){const sPts=points[server]||0;$('serviceCourtLabel').textContent=mode==='practice'?'DRILL COURT':(sPts%2===0?'EVEN · RIGHT':'ODD · LEFT');}if($('staminaState')){const st=Math.round(stamina),el=$('staminaState');const [lbl,cls]=st>=75?['FRESH','tone-fresh']:st>=45?['STEADY','tone-steady']:st>=20?['TIRED','tone-tired']:['DRAINED','tone-drained'];el.textContent=lbl;el.className='bc-stam-pill '+cls;}if($('pauseStats')&&paused){const ps=$('pauseStats');ps.hidden=false;const mins=String(Math.floor(elapsedGame/60)).padStart(2,'0'),secs=String(Math.floor(elapsedGame%60)).padStart(2,'0');ps.innerHTML=`<div><small>Fastest Smash</small><b>${best?best+' km/h':'—'}</b></div><div><small>Longest Rally</small><b>${longest}</b></div><div><small>Your Shots</small><b>${totalHits}</b></div><div><small>Match Time</small><b>${mins}:${secs}</b></div>`;}$('rally').textContent=rally;$('speed').textContent=best?best+' km/h':'—';$('serve').disabled=!(phase==='ready'&&humanServing()&&!paused);syncTouchLabels();syncSplitFeedback();}
function setMode(m){mode=m;let d=m==='doubles';partner.root.visible=partner.shadow.visible=cpu2.root.visible=cpu2.shadow.visible=d;setFormation('READY');}
function resetPositions(){for(const p of players){p.lastContactFeedback=null;clearRacketRibbon(p.whipRibbon);p.autoSplitUntil=p.autoLungeUntil=p.impactHoldUntil=p.trickCueUntil=0;if(p.trickCue)p.trickCue.visible=false;p.visualAutomaticFootwork=null;p.previousVX=p.previousVZ=0;}jumpLeft=lungeLeft=diveLeft=sprintLeft=splitLeft=0;autoReachFlight=autoReachKind=null;strokeAim=0;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;human.x=server===0?(points[0]%2===0?.85:-.85):-.4;human.z=server===0?3.5:3.85;cpu.x=server===1?(points[1]%2===0?-.85:.85):.4;cpu.z=server===1?-3.5:-3.85;
 if(mode!=='doubles'&&(mode!=='practice'||serveTraining())){
  // Both opponents use the SERVING score, not their own receiving score.
  // The same right/left relative court on opposite ends is world-diagonal.
  const serving=serverActor(),receive=readyReceiverActor()||designatedServiceReceiver(server);
  serving.x=serviceSign(serving.side,points[server])*.85;receive.x=serviceSign(receive.side,points[server])*1.15;
 }
 if(mode==='doubles'){
  // Position according to right/left service courts; partners stay out of the service lane.
  for(let side=0;side<2;side++){const worldRight=side===0?1:-1;const a=rightServer[side],b=other(a,side);a.x=worldRight*1.35;b.x=-a.x;a.z=b.z=worldRight*3.65;}
  const serving=serverActor(),servingMate=other(serving,serving.side===1?0:1);serving.z=serving.side*2.7;servingMate.z=serving.side*4.55;
  const receive=readyReceiverActor()||designatedServiceReceiver(server);if(receive){receive.z=receive.side*3.05;other(receive,receive.side===1?0:1).z=receive.side*4.45;}
 }
 for(const p of players){p.swing=p.swingAge=p.vx=p.vz=0;p.contactPos=null;p.visualStrikeVector=null;p.visualOutgoing=null;p.swingMode=null;if(p.pro){p.pro.lastContact=null;p.pro.contactPose=null;p.pro.impact=null;}p.relativeYaw=0;p.motion=null;p.netMotion=null;p.netPreview=null;p.footTargets=null;p.backhandPivot=null;p.splitVisual=null;p.stroke='ready';p.lastTactic=null;p.tacticalRun=0;p.rivalRead=null;}}
// A new service assignment is a discrete legal court change, not a
// locomotion transition. Commit the rendered root, stance and shoe targets
// synchronously before scoring, intro/replay capture or a first render.
function snapReadyServiceVisuals(){
 for(const p of players)if(p.root.visible){
  p.visualX=p.x;p.visualZ=p.z;p.lastPose=null;p.footTargets=null;p.backhandPivot=null;p.splitVisual=null;p.gaze=undefined;
  animatePlayer(p,0);
 }
}
function positionBird(){resetTrail();let p=serverActor();shuttle.position.set(p.x+.15,1.25,p.z-p.side*.33);shuttle.quaternion.identity();birdShadow.position.set(shuttle.position.x,.055,shuttle.position.z);marker.visible=markerFill.visible=false;}
let guidedLesson=null,guidedRequested=false;
function paintLesson(force=false){
 const el=$('guidedLesson');if(!guidedLesson){el.hidden=true;return;}el.hidden=false;
 const l=guidedLesson,step=l.step,progress=step===0?Math.min(1,l.distance/.8):step===1?0:step===2?Math.min(1,practiceReturns/3):1;
 const key=step+':'+Math.floor(progress*20);if(!force&&key===l.key)return;l.key=key;
 $('lessonStep').textContent=step===3?'LESSON COMPLETE':'LESSON '+(step+1)+' / 3';
 $('lessonTitle').textContent=['Move on court','Time your swing','Land three returns','You are ready'][step];
 $('lessonHint').textContent=step===0?(mobileUI?'Move the joystick to take a few steps.':'Hold W A S D to take a few steps.'):step===1?(window.ArenaSwipeMode?.get()==='swipe'?'Move into the ring. When it turns green, swipe ↑.':'Move into the ring. When it turns green, press DEFEND.'):step===2?'Send three shuttles inside the court. '+Math.min(3,practiceReturns)+' / 3':'You moved, made contact and landed three real returns. Try a match or keep practicing.';
 $('lessonProgress').style.width=Math.round(progress*100)+'%';$('lessonFinish').hidden=step!==3;$('lessonSkip').hidden=step===3;
}
function stopLesson(){guidedLesson=null;guidedRequested=false;paintLesson(true);paintTrainingCoach();}
function lessonManualMove(meters){if(!guidedLesson||guidedLesson.step!==0)return;guidedLesson.distance+=meters;if(guidedLesson.distance>=.8){guidedLesson.step=1;pointTimer=.6;}paintLesson();}
function lessonContact(){if(guidedLesson?.step===1){guidedLesson.step=2;paintLesson(true);}}
function lessonReturn(){if(guidedLesson?.step===2&&practiceReturns>=3){guidedLesson.step=3;paintLesson(true);}else if(guidedLesson?.step===2)paintLesson();}
$('lessonSkip').onclick=()=>{stopLesson();pointTimer=.6;};
$('lessonFinish').onclick=()=>{stopLesson();menu();};
function ready(){phase='ready';applyNextStadium();serviceWait=0;flight=null;paintShuttleTelemetry();activeCharge=null;meter('READY',.58,null,'Reach the ring • time your hit');queued=null;rally=0;if(mode==='practice')server=serveTraining()?0:1;pointTimer=humanServing()?0:activeShotDrill()?1.35:.95;for(const p of players)p.idleSeconds=0;resetPositions();positionBird();if(mode!=='practice')snapReadyServiceVisuals();score();message(humanServing()?(window.ArenaSwipeMode?.get()==='swipe'?'Your serve • swipe freely · speed + length = power':mobileUI?'Your serve • hold Short or Flick':'Your serve • hold left Short / right Flick'):server===0&&mode==='doubles'?'Partner is serving…':mode==='practice'?'New feed • get ready':'Rival is serving…');hud(humanServing()?'YOUR SERVE':server===0?'PARTNER SERVE':'RECEIVE','Get ready');if(activeShotDrill()){message(drillCue());meter('TRAINING',.58,null,activeShotDrill().cue);}setFormation('SERVICE POSITION');}
let lastRecordedPoint=null,guestReplayPoint=0,guestReplayLastTick=null;
function begin(){if(!network&&webglContextLost){message('Graphics unavailable • waiting for recovery');return;}resetWebglRecovery();restoreWalkoutBacking();broadcastLock=null;if(renderer&&proModelStatus!=='ready'){message(proModelStatus==='error'?'Athlete model unavailable • retry':'Loading athlete model…');return;}if(nextStadium&&!network&&broadcastOptions?.source!=='cup')applyNextStadium();nextStadium=null;resetRuntimeSimulationFault();resetRenderRecovery();lockMatchGraphics();guidedLesson=guidedRequested&&selectedMode==='practice'?{step:0,distance:0,key:''}:null;guidedRequested=false;paintLesson(true);$('onlineResultStatus').hidden=true;elapsedGame=0;lastMotionPaint=-1;simulationAccumulator=0;simulationTick=0;clock=0;manualUntil=0;sprintCooldown=splitCooldown=lungeCooldown=diveCooldown=0;gameRngState=requestedSeed==null?0:(requestedSeed>>>0)||0x9e3779b9;tapeRngState=((requestedSeed>>>0)^0x85ebca6b)>>>0||1;trickRngState=((requestedSeed>>>0)^0xc2b2ae35)>>>0||1;resetCinematics();matchStartedAt=Date.now();matchId=String(matchStartedAt)+'-'+Math.random().toString(36).slice(2,8);drillStreak=drillBest=drillFaults=0;points=[0,0];gamesWon=[0,0];gameScores=[];intervalTaken=false;courtEnd=0;gameNumber=1;completedPoints=0;lastRecordedPoint=null;guestReplayPoint=0;guestReplayLastTick=null;recoveryBreak=null;rightServer=[network?.role==='guest'&&network.localSlot>=2?partner:human,cpu];lastTeamReceiver=null;server=network?.role==='guest'&&network.localSlot%2===1?1:0;if(network?.role==='guest'){guestServerSlot=0;guestReadyReceiverSlot=1;guestServiceCountdown=null;}best=longest=rally=totalHits=partnerHits=practiceReturns=practiceFeeds=0;paused=false;clearMovement();target=+$('target').value;difficulty=+$('difficulty').value;gamesMax=+$('games').value;cameraMode=$('cameraMode').value;paintCameraControls();viewYaw=0;viewTilt=0;cameraZoom=1;setMode(selectedMode);applyMatchNames();if(bhMode)setBackhandMode(false);for(const p of players){resetFatigue(p);p.localEnergy=100;}setStamina(100);for(const c of remoteControls.values()){c.energy=100;c.hits=0;c.topSmash=0;c.shot=null;c.x=c.z=0;c.at=-Infinity;c.boostUntil=c.boostCooldown=c.jumpUntil=c.lungeUntil=c.lungeCooldown=c.diveUntil=c.diveCooldown=c.manualUntil=0;c.autoReachFlight=c.autoReachKind=null;}resize();$('setup').classList.add('hidden');$('result').classList.add('hidden');$('pauseOverlay').classList.add('hidden');ready();updateCamera(0,true);arenaEmit('matchStart',arenaStats());recordReplayFrame(false,true,null,simulationTick,true);}
function menu(){nextStadium=null;resetRuntimeSimulationFault();resetRenderRecovery();setOnlineOptions(false);for(const p of players)clearRacketRibbon(p.whipRibbon);resetCinematics();restoreWalkoutBacking();broadcastLock=null;unlockMatchGraphics();resetWebglRecovery();setVenue('centre');stopLesson();if(network){window.ArenaMultiplayer?.leave();disconnectNetwork();}clearMovement();paused=false;phase='menu';paintTrainingCoach();flight=null;points=[0,0];gamesWon=[0,0];gameScores=[];intervalTaken=false;courtEnd=0;gameNumber=1;completedPoints=0;recoveryBreak=null;rightServer=[human,cpu];lastTeamReceiver=null;server=0;best=rally=0;if(bhMode)setBackhandMode(false);for(const p of players){resetFatigue(p);p.localEnergy=100;}setStamina(100);setMode(selectedMode);resetPositions();positionBird();score();$('result').classList.add('hidden');$('pauseOverlay').classList.add('hidden');$('setup').classList.remove('hidden');hud('WAITING TO START','Choose a mode to begin');message('Ready to play?');arenaEmit('menu',arenaStats());shotTraining=false;drillKind='tutorial';}
function touchDrillFeedback(f){
 if(!['net','drop','backhandDrop','lowDrop'].includes(drillKind)||f.sender!==human||f.serve||!['drop','net'].includes(f.shot))return '';
 const crossing=netCrossingPosition(f);
 if(!crossing)return '';
 const clearance=Math.max(0,Math.round((crossing.p.y-TAPE_GRAZE_HEIGHT)*100));
 const tape=f.tapeGraze?'Touched tape':clearance+' cm over tape';
 return tape+' · '+Math.abs(f.b.z).toFixed(1)+' m past net';
}
function finishPoint(winner,reason){
 if(phase!=='flight'&&!(phase==='ready'&&reason==='SERVICE TIMEOUT'&&mode!=='practice'))return;const landedFlight=flight;finishBufferedTrickAttempt();cancelAutoReach();for(const c of remoteControls.values())cancelRemoteAutoReach(c);clearMovement();longest=Math.max(longest,rally);flight=null;queued=null;marker.visible=markerFill.visible=false;phase='point';pointTimer=1.25;if(!network)for(const p of players)if(p.root.visible){p.pointRestLeft=4.5;p.intervalRestLeft=0;}
 if(mode==='practice'){const match=winner===0&&drillMatchingStroke(landedFlight);if(serveTraining()&&landedFlight.from===0)practiceFeeds++;if(match){practiceReturns++;lessonReturn();drillStreak++;drillBest=Math.max(drillBest,drillStreak);}else{drillFaults++;drillStreak=0;}document.querySelectorAll('.shot,.touch-shot').forEach(b=>b.classList.remove('chosen'));message((match?'DRILL • successful '+(serveTraining()?'serve':'return'):winner===0&&activeShotDrill()?'LEGAL RETURN • try '+activeShotDrill().title:'DRILL • next feed')+(landingOutcome?' • '+landingOutcome.label:''));hud('PRACTICE',(serveTraining()?'Serves ':'Returns ')+practiceReturns+' / '+practiceFeeds);server=serveTraining()?0:1;score();const feedback=winner===0?touchDrillFeedback(landedFlight):'';
  if(feedback)setText('meterHint',feedback);
  recordReplayFrame(true);arenaEmit('drillUpdate',arenaStats());return;}
 const previousServer=server;if(mode==='doubles'&&winner===server)rightServer[winner]=other(rightServer[winner],winner);points[winner]++;completedPoints++;server=winner;score();
 // Read-only point metadata for the umpire call; use the exact game's rules,
 // before scores/game counters advance. No audio callback alters authority.
 confirmDecisiveShot(landedFlight,winner,reason);
 const gameComplete=isGameWon(points,winner,target),matchComplete=gameComplete&&gamesWon[winner]+1>=Math.floor(gamesMax/2)+1;
 const nextScore=[...points];nextScore[winner]++;const gamePoint=!gameComplete&&isGameWon(nextScore,winner,target),matchPoint=gamePoint&&gamesWon[winner]+1>=Math.floor(gamesMax/2)+1;
 const interval=!gameComplete&&target===21&&!intervalTaken&&points[winner]===11;
 lastRecordedPoint={number:completedPoints,game:gameNumber,points:[...points],winner,reason,matchComplete,tick:simulationTick};recordReplayFrame(true,false,lastRecordedPoint);commentary.onPoint({winner,reason,previousServer,server,points,gamesWon,gameComplete,matchComplete,gamePoint,matchPoint,interval,changeEnds:interval&&gamesMax===3&&gameNumber===3,rally});arenaEmit('point',{...arenaStats(),winner,reason,previousServer,servingSide:server,gameComplete,matchComplete,gamePoint,matchPoint,interval,changeEnds:interval&&gamesMax===3&&gameNumber===3});document.querySelectorAll('.shot,.touch-shot').forEach(b=>b.classList.remove('chosen'));message((winner===0?'YOUR POINT':'RIVAL POINT')+'  •  '+reason);hud('POINT COMPLETE',points[0]+' – '+points[1]);meter('POINT COMPLETE',shotPower,null,'Prepare for the next serve');$('serve').disabled=true;
 if(isGameWon(points,winner,target)){
  gameScores.push([...points]);gamesWon[winner]++;score();if(gamesWon[winner]>=Math.floor(gamesMax/2)+1){phase='ending';pointTimer=1.6;}
  else{phase='nextgame';pointTimer=2.3;if(!network)for(const p of players)if(p.root.visible){p.intervalRestLeft=18;p.pointRestLeft=0;}message('GAME '+gameNumber+' COMPLETE • '+points[0]+'–'+points[1]);hud('NEXT GAME',gamesWon[0]+' – '+gamesWon[1]);}
 }else if(target===21&&!intervalTaken&&points[winner]===11){
  intervalTaken=true;phase='interval';pointTimer=3;if(network)setStamina(Math.min(100,stamina+15));else for(const p of players)if(p.root.visible){p.intervalRestLeft=18;p.pointRestLeft=0;}for(const c of remoteControls.values())c.energy=Math.min(100,c.energy+15);
  if(gamesMax===3&&gameNumber===3){courtEnd=1-courtEnd;message('MID-GAME • CHANGE ENDS');}
  else message('MID-GAME INTERVAL • recover');hud('INTERVAL',points.join(' – '));score();
 }
 // AI may only call a timeout after a scored rally; critical point logic is
 // shared with the pure rules, not tied to serving or rally length.
 maybeAIRecovery();
 paintRecoveryHud();
}
function endMatch(){setOnlineOptions(false);phase='result';paintStadiumPicker();paintVenueCaption();paintOnlineOptions();paintRecoveryHud();syncTouchLabels();$('resultTag').textContent='MATCH COMPLETE • '+mode.toUpperCase()+' • '+(venueTheme?.city||'Centre Court').toUpperCase();$('resultTitle').textContent=gamesWon[0]>gamesWon[1]?'Victory.':'Good fight.';if($('bcMedalBadge')){$('bcMedalBadge').textContent=gamesWon[0]>gamesWon[1]?'1ST':'2ND';$('bcMedalBadge').className='bc-medal '+(gamesWon[0]>gamesWon[1]?'place-1':'place-2');}if(mode!=='practice'){const won=gamesWon[0]>gamesWon[1];dailyRewards.onMatchEnd(won);careerOVR.onMatchEnd(won);}$('resultScore').textContent=gamesMax>1?gamesWon[0]+' : '+gamesWon[1]:points[0]+' : '+points[1];$('resultStats').textContent=matchTeamNames().join(' vs ')+' • '+(gamesMax>1?'Games: '+gameScores.map(x=>x.join('–')).join(' / ')+' • ':'')+'Longest rally: '+longest+' shots • Top smash: '+(best?best+' km/h':'—')+' • Your shots: '+totalHits+(mode==='doubles'?' • Partner shots: '+partnerHits:'');$('result').classList.remove('hidden');hud('MATCH COMPLETE','Play again');const result=arenaStats();matchHistory.push(result);arenaEmit('matchEnd',result);if(network?.role==='host')network.sendSnapshot?.(arenaSnapshot());}
// Original quadratic-drag shuttle model. Acceleration is gravity minus
// k*speed*velocity. A damped inverse solver selects launch velocity for
// the requested shot type, duration and aim; no trajectory is forced over the net.
function trajectory(a,b,duration){const q=solveTrajectory(a,b,duration);return {...q,landing:v(q.landing.x,q.landing.y,q.landing.z)};}
function launchDrillFeed(){
 const spread=gameRandom()>.5?1:-1,kind=drillKind;
 let shot='clear',x=spread*(.55+gameRandom()*1.55),z=5.0+gameRandom(),duration=1.80,contact=v(cpu.x,1.75,cpu.z);
 if(kind==='smash'){x=spread*(1.2+gameRandom());z=5.35+gameRandom()*.8;duration=1.96;contact=v(cpu.x,1.85,cpu.z);}
 if(kind==='net'){shot='net';cpu.x=spread*.7;cpu.z=-1.85;contact=v(cpu.x,1.75,-1.5);x=-spread*(.55+gameRandom()*.9);z=1.10+gameRandom()*.7;duration=tuneTouchDuration(contact,v(x,.035,z),1.72,.50,1.35);}
 if(kind==='defense'){shot='smash';cpu.x=spread*.7;cpu.z=-4.2;contact=v(cpu.x,2.85,cpu.z);x=-spread*(1.05+gameRandom()*1.10);z=3.35+gameRandom()*1.4;duration=[.90,.82,.74,.67][difficulty];duration=Math.max(duration,tuneTouchDuration(contact,v(x,.035,z),1.68,.40,1.20));}
 if(kind==='tutorial'){x=spread*.9;z=4.35;duration=1.9;}
 if(activeShotDrill()){
  const netFeed=()=>{shot='net';cpu.x=spread*.55;cpu.z=-1.8;contact=v(cpu.x,1.75,-1.50);x=-spread*.9;z=1.50;duration=tuneTouchDuration(contact,v(x,.035,z),1.75,.55,1.40);};
  if(['forehand','drive','backhandDrive'].includes(kind)){shot='drive';x=1.25;z=4.70;cpu.x=.5;cpu.z=-3.4;contact=v(cpu.x,2.15,cpu.z);duration=tuneTouchDuration(contact,v(x,.035,z),2.00,.75,1.65);if(kind==='backhandDrive'){x=-1.15;cpu.x=-.5;contact=v(cpu.x,2.15,cpu.z);duration=tuneTouchDuration(contact,v(x,.035,z),2.00,.75,1.65);}}
  if(kind==='backhand'){x=-1.65;z=5.35;duration=1.83;}
  if(['clear','drop','jumpSmash','backhandDrop','backhandSmash'].includes(kind)){x=kind.startsWith('backhand')?-1.0:.65;z=['jumpSmash','backhandSmash'].includes(kind)?3.85:5.45;duration=kind==='jumpSmash'?2.15:1.95;contact=v(cpu.x,1.85,cpu.z);}
  if(['lift','lungeNet','diveNet','backhandLift'].includes(kind)){netFeed();if(kind==='backhandLift'){x=-.9;duration=tuneTouchDuration(contact,v(x,.035,z),1.75,.55,1.40);}}
  if(kind==='lowDrop'){shot='drive';x=.8;z=4.40;cpu.x=.45;cpu.z=-3.4;contact=v(cpu.x,2.12,cpu.z);duration=tuneTouchDuration(contact,v(x,.035,z),2.05,.75,1.65);}
  if(trainingTrick()){shot='clear';if(['reverseSlice','fakeSmashDrop'].includes(kind)){cpu.x=.65;cpu.z=-3.55;contact=v(cpu.x,1.85,cpu.z);x=.65;z=4.25;duration=2.05;}else{cpu.x=-.45;cpu.z=-3.55;contact=v(cpu.x,1.85,cpu.z);x=-.45;z=5.30;duration=1.85;}}
 }
 shuttle.position.copy(contact);practiceFeeds++;launch(1,shot,false,cpu,1,.58,{x,z,duration});if(activeShotDrill())meter('TRAINING',.58,null,activeShotDrill().cue);arenaEmit('drillUpdate',arenaStats());
}
function sample(f,t){const p=samplePosition(f,t);return v(p.x,p.y,p.z);}
function netCrossing(f){const cross=netCrossingPosition(f);return cross?{t:cross.t,p:v(cross.p.x,cross.p.y,cross.p.z)}:null;}
const tuneTouchDuration=tuneTouchDurationPure;
function legalLanding(f){return legalLandingPure(f,mode);}
function netCollision(f,t){if(f.crossedNet)return false;const cross=f.netCross||(f.netCross=netCrossing(f));if(!cross||t<cross.t)return false;f.crossedNet=true;const c=cross.p;
 if(c.y<=1.55&&Math.abs(c.x)<=3.19){shuttle.position.copy(c);shuttle.position.y=Math.max(.08,c.y);return true;}return false;
}
function chargePower(ms,quickTap=true,kind){if(phase==='ready'&&humanServing())return network? .58 : .18+.82*clamp(ms/650,0,1);const ceiling=network?(stamina>=60?1:.56+.44*stamina/60):1;if(quickTap&&ms<82)return Math.min(kind==='forehand'&&!(bhMode&&phase==='flight')?.32:.58,ceiling);const rate=650+(network?(100-stamina)*3.2:localFatigueSeverity(stamina)*190);return clamp((ms-65)/rate,.06,ceiling);}
function powerZone(power){return power<.27?'NET RISK':power<.35?'LOW POWER':power>.80?'OVERCHARGED':power>=.54&&power<=.76?'SWEET SPOT':'OPTIMAL';}
function serveMeterKind(){
 if(phase!=='ready'||!humanServing())return null;
 if(activeCharge?.owner===swipeOwner||window.ArenaSwipeMode?.get()==='swipe'&&!activeCharge&&!keyboardCharge&&!gamepadInput?.charge&&!mouseGesture)return 'swipe';
 if(network)return null;
 const g=activeCharge||keyboardCharge||gamepadInput?.charge||(mouseGesture&&!mouseGesture.dragged?mouseGesture:null);
 if(g&&g===mouseGesture)return g.button===0?'short':'flick';
 const smart=smartButtonFor(g?.owner);if(smart)return smart==='defend'?'short':'flick';
 const type=g?.owner?.dataset?.mobileShot||g?.owner?.dataset?.shot||g?.type;
 return ['drop','net','backhand'].includes(type)?'short':'flick';
}
function powerPresentation(power,serveKind=serveMeterKind(),elevation=activeCharge?.serveIntent?.()?.elevation??0,measured=false){
 if(serveKind==='swipe')return swipeServePowerGrade(mode,power,elevation);
 if(serveKind==='short')return power<.40?{label:'SHORT / NET RISK',key:'low'}:{label:power>.80?'HIGH POWER':'SHORT SERVE',key:'optimal'};
 if(serveKind==='flick')return power>(mode==='doubles'?.72:.84)?{label:'LONG SERVE RISK',key:'over'}:{label:power<.35?'LOW POWER':'FLICK SERVE',key:'optimal'};
 if(!serveKind&&(measured||activeCharge?.owner===swipeOwner)&&power>.80)return {label:'HIGH POWER',key:'optimal'};
 return {label:powerZone(power),key:power<.35?'low':power>.80?'over':'optimal'};
}
function paintPower(power,serveKind=serveMeterKind(),elevation=undefined,measured=false){const fill=$('powerFill'),width=Math.round(power*100)+'%',zone=powerPresentation(power,serveKind,elevation,measured),value=$('powerValue');if(fill.style.width!==width)fill.style.width=width;if(fill.style.height!==width)fill.style.height=width;setText('powerValue',width);if(value.dataset.zone!==zone.key)value.dataset.zone=zone.key;if(value.dataset.powerGrade!==zone.label)value.dataset.powerGrade=zone.label;const readout=value.parentElement;if(readout?.getAttribute&&readout.getAttribute('aria-valuenow')!==String(Math.round(power*100)))readout.setAttribute('aria-valuenow',String(Math.round(power*100)));}
function paintChargeGauge(power){
 const gauge=$('chargeGauge');if(power==null){if(!gauge.hidden)gauge.hidden=true;return;}
 // Display charge in the fixed right HUD dock, never next to the athlete.
 // The swipe meter owns the same slot during a swipe, not a second cue.
 if(gauge.hidden)gauge.hidden=false;const swipe=String(activeCharge?.owner===swipeOwner);if(gauge.dataset.swipe!==swipe)gauge.dataset.swipe=swipe;
 const width=Math.round(power*100)+'%',zone=powerPresentation(power);
 const fill=$('chargeGaugeFill'),needle=$('chargeGaugeNeedle');if(fill.style.width!==width)fill.style.width=width;if(fill.style.height!==width)fill.style.height=width;if(needle.style.bottom!==width)needle.style.bottom=width;
 setText('chargeGaugeLabel','POWER');
 setText('chargeGaugeText',width);setText('chargeGaugeZone',zone.label);if(gauge.dataset.zone!==zone.key)gauge.dataset.zone=zone.key;const value=String(Math.round(power*100));if(gauge.getAttribute('aria-valuenow')!==value)gauge.setAttribute('aria-valuenow',value);
}
// Feedback is an actual-contact event, never an idle power classification
// or a queued/dry swing. The host records it by hitter slot for online guests.
function clearContactFeedback(){
 clearTimeout(contactFeedbackTimer);contactFeedbackTimer=null;lastReleaseCue=null;
 const el=$('contactFeedback');if(el){el.hidden=true;el.inert=true;}
}
function showContactFeedback(record){
 const el=$('contactFeedback');if(!el||!record)return;
 clearTimeout(contactFeedbackTimer);
 const release=releasePresentation(record.grade,record.power);lastReleaseCue=release?{...release,until:clock+.9}:null;
 setText('contactFeedbackGrade',record.grade);setText('contactFeedbackPower',record.powerGrade);
 el.dataset.grade=record.grade;el.dataset.zone=record.zone;el.inert=false;el.hidden=false;
 contactFeedbackTimer=setTimeout(clearContactFeedback,950);
}
function recordContactFeedback(p,serve,shot,power,contactGrade,serviceLegal,stroke,serveSwipe=null,variation=null,swipeLength=null){
 if(p!==human&&!isRemoteActor(p))return;
 const zone=powerPresentation(power,serve?(serveSwipe?'swipe':shot==='drop'?'short':'flick'):null,serveSwipe?.elevation,!serve&&Number.isFinite(swipeLength));
 const powerGrade=serve&&!serviceLegal?'FOOT FAULT':serve&&['SHORT SERVE','FLICK SERVE'].includes(zone.label)?powerZone(power):zone.label;
 const record={seq:++contactFeedbackSequence,tick:simulationTick,stroke,...(Object.hasOwn(RALLY_LABELS,variation)?{variation}:{}),...(serve&&serveSwipe?{swipeServe:true}:{}),...(!serve&&Number.isFinite(swipeLength)?{swipeLength}:{}),grade:serve?(serviceLegal?'SERVE HIT':'SERVICE FAULT'):(contactGrade||'HIT'),power:clamp(power,0,1),powerGrade,zone:serve&&!serviceLegal?'low':zone.key};
 p.lastContactFeedback=record;
 if(p===human)showContactFeedback(record);
}
function syncGuestContactFeedback(record,tick){
 if(!record||!Number.isSafeInteger(record.seq)||record.seq<=guestContactSequence)return;
 guestContactSequence=record.seq;
 if(!Number.isFinite(record.tick)||!Number.isFinite(tick)||tick<record.tick||tick-record.tick>57||!Number.isFinite(record.power))return;
 if(!['PERFECT','GOOD','EARLY','LATE','STRETCH','HIT','SERVE HIT','SERVICE FAULT'].includes(record.grade)||!['NET RISK','LOW POWER','OVERCHARGED','SWEET SPOT','OPTIMAL','SHORT / NET RISK','HIGH POWER','LONG SERVE RISK','FOOT FAULT','SERVE POWER','NET / SHORT RISK'].includes(record.powerGrade)||!['low','over','optimal'].includes(record.zone))return;
 const freeServe=record.swipeServe===true&&['SERVE HIT','SERVICE FAULT'].includes(record.grade)&&['shortServe','flickServe'].includes(record.stroke);
 paintPower(record.power,freeServe?'swipe':null,undefined,Number.isFinite(record.swipeLength));if(freeServe){const el=$('powerValue');el.dataset.zone=record.zone;el.dataset.powerGrade=record.powerGrade;}else if(Number.isFinite(record.swipeLength))swipeMode?.confirmDistance(clamp(record.swipeLength,0,1.25),rallyTargetDepth(record.swipeLength));showContactFeedback(record);if(typeof record.stroke==='string'&&Object.hasOwn(strokeNames,record.stroke))swipeMode?.commitStroke(freeServe?'SERVE':Object.hasOwn(RALLY_LABELS,record.variation)?RALLY_LABELS[record.variation]:strokeNames[record.stroke]);
}
function meter(grade,power,height,hint,serveKind=serveMeterKind(),elevation=undefined){setText('shotGrade',grade);if(mode==='practice')setText('trainingCoachStatus',['PERFECT','GOOD','EARLY','LATE','STRETCH'].includes(grade)?'CONTACT':grade);setText('heightLabel',height==null?'Contact —':'Contact '+height.toFixed(2)+'m');paintPower(power,serveKind,elevation);setText('meterHint',hint);}
const qualityFor=timingQuality,atMarker=atContactMarker,timingQAEnabled=new URLSearchParams(location.search).has('timingqa');
let timingQALast=null,timingQASequence=0;
function aiTightNetReceive(actor,f){return !network&&!controlledActor(actor)&&mode!=='practice'&&!f.serve&&['net','drop'].includes(f.shot)&&Math.abs(f.b.z)<1.25;}
function inContactWindow(actor,f,ball,t){const remote=remoteControls.get(players.indexOf(actor)),manual=controlledActor(actor);const maxY=manual?contactHeight(actor===human?jumpLeft:Math.max(0,(remote?.jumpUntil||0)-clock)):skillFor(actor).contact;return contactEligible(actor,f,ball,t,{manual,maxY,reachScale:fatigueReach(actor),frontReach:aiTightNetReceive(actor,f)});}
function interceptPlan(actor,f){const cfg=skillFor(actor),rate=f.rate||1;return planInterception(actor,f,{mode,cfg:{...cfg,speed:cfg.speed/rate},manual:controlledActor(actor),reaction:(actor===human?(assist?assistReaction():([0,.07,.19,.24][difficulty]||0)):receivingReaction(actor,f,cfg.reaction))*rate,stanceAligned:!network&&actor===human&&mode!=='practice'&&assist,backhandStance:!network&&mode!=='practice'&&!exhausted(actor)&&(actor===human?assist:!controlledActor(actor)&&cfg.aggression>=.39),frontReach:aiTightNetReceive(actor,f)});}
function assignReceiver(f){
 const receiving=1-f.from,available=f.serviceReceiverSlot!=null?[players[f.serviceReceiverSlot]]:mode==='doubles'?team(receiving):[receiving===0?human:cpu];
 const ranked=available.map(p=>({p,plan:interceptPlan(p,f)})).sort((a,b)=>a.plan.cost-b.plan.cost);
 let choice=ranked[0];
 if(f.serviceReceiverSlot==null&&receiving===0&&mode==='doubles'&&!isRemoteActor(partner)){
  // Player-first receiving: the AI teammate supports genuinely unreachable balls.
  const h=ranked.find(a=>a.p===human),p=ranked.find(a=>a.p===partner);
  const zone=h.plan.zone,hd=Math.hypot(human.x-zone.x,human.z-zone.z),pd=Math.hypot(partner.x-zone.x,partner.z-zone.z);
  const clearlyPartnersSide=p.plan.slack>=.05&&pd+1.35<hd&&lastTeamReceiver===human;
  if((h.plan.slack>=-.24||h.plan.cost<=p.plan.cost+.48)&&!clearlyPartnersSide)choice=h;
  lastTeamReceiver=choice.p;
 }
 f.receiver=choice.p;f.plan=choice.plan;f.reaction=receivingReaction(f.receiver,f,skillFor(f.receiver).reaction)*(f.rate||1);
 if(styleFor(f.receiver)?.id!=='balanced'&&styleFor(f.receiver)&&!f.serve)f.receiver.rivalRead={shot:f.shot,run:rivalReadCount(f.receiver,f)+1};
 if(f.receiver===human&&f.from===1&&activeShotDrill()){const desired={clear:2.30,forehand:1.70,backhand:1.85,drop:2.05,drive:1.45,backhandDrive:1.45,backhandDrop:2.05,backhandSmash:2.25,lowDrop:1.15,backhandLift:.92,lift:.92,net:1.15,jumpSmash:2.76,lungeNet:.95,diveNet:.80,behindBack:.94,tweener:.62,reverseSlice:2.22,fakeSmashDrop:2.36}[drillKind];if(desired){let best=null;for(let i=500;i<=985;i++){const t=i/1000,c=sample(f,t),earlier=sample(f,t-.008);if(c.y>=earlier.y||c.z<.82||c.y<.45)continue;const local=drillKind==='behindBack'?[-.35,.43]:drillKind==='tweener'?[0,.46]:drillKind==='reverseSlice'?[.28,-.20]:drillKind==='fakeSmashDrop'?[.22,-.20]:drillKind==='backhandSmash'?[-.28,-.13]:drillKind==='jumpSmash'?[.23,-.20]:['backhand','backhandDrive','backhandDrop','backhandLift'].includes(drillKind)?[-.54,-.13]:[0,-.13],zone={x:clamp(c.x-local[0],-2.75,2.75),z:clamp(c.z-local[1],.85,6.55)};if(!contactEligible({...human,x:zone.x,z:zone.z},{...f,plan:{t,zone}},c,t,{manual:true,maxY:contactHeight(drillKind==='jumpSmash'?.31:0),reachScale:fatigueReach(human)}))continue;const error=Math.abs(c.y-desired);if(!best||error<best.error)best={t,c,zone,error,slack:0,cost:0};}if(best&&best.error<.30)f.plan=best;}}
 f.missed=gameRandom()<skillFor(f.receiver).error;
 if(!network&&renderer&&mode!=='practice'&&f.receiver!==human&&trickChance(difficulty)>0)f.trickRoll=trickRandom();
}
function claimShot(f){
 if(f.serviceReceiverSlot!=null)return !wrongServiceReceiver(f,human);
 if(mode!=='doubles'||f.receiver!==partner)return true;
 const t=f.t/f.duration;
 if(atMarker(human,f)&&t<=f.plan.t+.10){f.receiver=human;f.missed=false;hud('YOUR SHOT','You have called the shuttle');return true;}
 const plan=interceptPlan(human,f);
 if(plan.slack>=-.18&&plan.t>t+.035&&plan.t<.96){f.receiver=human;f.plan=plan;f.missed=false;f.reaction=0;message('YOUR SHOT • move to the ring');return true;}
 return false;
}
function coverPosition(cover,runner,contact,attacking){
  const side=cover.side;
  if(attacking) {
   // Front/back: when one moves deep, the other owns the net and vice versa.
   return {x:clamp(contact.x*.27,-.8,.8),z:side*(Math.abs(contact.z)>3.6?1.75:5.05)};
  }
  // Side-by-side defense: own the opposite half; shade toward the shuttle gently.
  return {x:contact.x>=0?-1.38:1.38,z:side*3.60};
}
function pairBase(side,attacking){
 const ts=team(side);
 if(attacking){const ordered=ts.slice().sort((a,b)=>Math.abs(a.z)-Math.abs(b.z));return new Map([[ordered[0],{x:clamp(ordered[0].x*.24,-.65,.65),z:ordered[0].side*1.8}],[ordered[1],{x:clamp(ordered[1].x*.30,-.85,.85),z:ordered[1].side*4.8}]]);}
 const ordered=ts.slice().sort((a,b)=>a.x-b.x);return new Map([[ordered[0],{x:-1.45,z:ordered[0].side*3.65}],[ordered[1],{x:1.45,z:ordered[1].side*3.65}]]);
}
function aiCoverSpeed(p){
 const speed=skillFor(p).speed,teammate=other(p,p.side===human.side?0:1);
 return Math.min(speed*.72,Math.hypot(p.x-teammate.x,p.z-teammate.z)<.78?Math.max(0,speed-2.4):speed);
}
function recoverPair(side,f,dt){
 const attack=f.shot!=='clear'&&!(f.serve&&f.shot==='clear');
 const base=f.sendBase||pairBase(side,attack);
 for(const p of team(side)){if(p===human||isRemoteActor(p))continue;const b=base.get(p);drive(p,b.x,b.z,dt,aiCoverSpeed(p));}
 if(side===0)setFormation(attack?'FRONT / BACK':'SIDE BY SIDE');
}
// Evaluate an AI attack using the same reduced-impulse backhand flight
// that launch() will actually commit, rather than a forehand proxy.
function tacticalAttackFlight(actor,ball,target,duration,reference=trajectory(ball,target,duration)){
 const backhand=!network&&highBackhandContact((ball.x-actor.x)*actor.side,ball.y);
 const velocity=backhand?solveBackhandSmash(ball,target,duration,{mode,clean:true,reference}):reference;
 return {a:ball,b:velocity.landing,...velocity,duration:velocity.duration??duration,backhand};
}
function tacticalShot(actor,from,ball){
 const style=styleFor(actor),cfg=skillFor(actor),foes=mode==='doubles'?team(1-from):[from===0?cpu:human],side=actor.side,w=mode==='doubles'?2.78:2.30;
 let candidates=[];const context=phase==='flight'&&flight?contactContextFor(actor,ball):null;
 const exchange=phase==='flight'?netExchangeContext({actor,ball,foes,flight,mode}):null;
 const tight=phase==='flight'&&flight&&aiTightNetReceive(actor,flight)&&Math.abs(ball.z)<.48;
 const add=(shot,x,z,T,attack)=>{const a=ball,b=v(x,.035,-side*z);T=rivalShotTime(style,shot,T);if(tight&&['net','drop','clear'].includes(shot)){T=Math.max(T,tuneTouchDuration(a,b,1.76,.55,shot==='clear'?2.65:1.90));}const velocity=trajectory(a,b,T),f=shot==='smash'?tacticalAttackFlight(actor,a,b,T,velocity):{a,b:velocity.landing,...velocity,duration:T};const crossing=netCrossing(f);
  const height=crossing?crossing.p.y:0;
  // A CPU smash must clear the tape with its actual downward trajectory.
  // Judge a contextual backhand by its real landing and flight duration;
  // the forehand reference alone may predict a shot that is a net fault.
  if(shot==='smash'&&(f.vy>=0||height<(f.backhand?1.57:1.59)||f.backhand&&!legalLanding(f)))return;
  const landing=f.backhand?f.b:b;
  const nearest=Math.min(...foes.map(p=>Math.hypot(p.x-landing.x,p.z-landing.z)));
  // Net clearance and empty court matter more at higher levels.
  const risk=height<1.59?5:height<1.73?.6:0;
  const recovery=nearest-Math.min(foes.length>1?1.2:.8,cfg.aggression*.80);const value=recovery/((f.backhand?f.duration:T)+.30)*(.54+cfg.aggression*.90)+attack*cfg.aggression-risk;
  const pacing=!network&&gamesMax===3&&energyOf(actor)<40?(40-energyOf(actor))/40:0;const fatigueChoice=pacing*(['clear','drop','net'].includes(shot)?.75:shot==='smash'?-1.75:-.65);
  const repeat=actor.lastTactic&&actor.lastTactic.shot===shot&&Math.abs(actor.lastTactic.x-x)<.4;const variety=repeat?Math.min(1.6,(actor.tacticalRun||1)*.52):0;
  const netSafe=!!(exchange||tight)&&height>1.67&&legalLanding(f);
  candidates.push({shot,x,z:b.z,duration:T,netSafe,value:value-variety+fatigueChoice+rivalShotBias(style,{shot,height:ball.y,depth:Math.abs(ball.z),pressure:context?.pressure,nearest,repeat:actor.lastTactic?.shot===shot?(actor.lastTactic.styleRun||1):0})+rallyTacticBias(shot,context)+netExchangeBias(exchange,{shot,x,z:b.z,duration:T,height,legal:netSafe,aggression:cfg.aggression})});
 };
 for(const x of [-w,0,w]){
  add('clear',x,5.85,netEscapeDuration(exchange,x,5.85)??1.70,0);
  add('drop',x*.90,1.58,1.19-cfg.aggression*.09,.94);if(Math.abs(ball.z)<2.2&&ball.y<2.1)add('net',x*.48,1.02,1.06,1.1);
  if(ball.y>1.55)add('drive',x*.90,4.65,1.03-cfg.aggression*.10,.90);
  const highBH=!network&&highBackhandContact((ball.x-actor.x)*actor.side,ball.y),attackTime=.90-cfg.aggression*.31;
  if(ball.y>2.12||highBH)add('smash',x*.98,4.7,attackTime,2.1);
  // Backhand attacks from the forecourt/midcourt can use a shorter
  // angle rather than blindly targeting the deep forehand lane.
  if(highBH){add('smash',x*.90,3.2,attackTime*.86,2.05);add('smash',x*.95,3.85,attackTime*.94,2.08);}
 }
 candidates.sort((a,b)=>b.value-a.value);const limit=cfg.aggression>.85?2:cfg.aggression>.7?3:cfg.aggression>.3?4:6;
 const feasible=tight?candidates.filter(c=>c.netSafe):[];const pool=netTacticalPool(feasible.length?feasible:candidates,limit,exchange,cfg.aggression);let c={...pool[Math.floor(gameRandom()*pool.length)]};
 const error=cfg.precision*(gameRandom()*2-1);
 // Recheck a selected smash after ordinary aim error, as the player's
 // precision changes both flight distance and vertical trajectory. Keep the
 // same error on the alternate shot instead of retrying until it lands in.
 if(c.shot==='smash'){
  const b=v(c.x+error,.035,c.z+error*.72),f=tacticalAttackFlight(actor,ball,b,c.duration);
  const cross=netCrossing(f);
  if(f.vy>=0||!cross||cross.p.y<=1.55||f.backhand&&!legalLanding(f))c={...candidates.find(candidate=>candidate.shot!=='smash')};
 }
 actor.tacticalRun=actor.lastTactic&&actor.lastTactic.shot===c.shot&&Math.abs(actor.lastTactic.x-c.x)<.4?(actor.tacticalRun||1)+1:1;actor.lastTactic={shot:c.shot,x:c.x,styleRun:actor.lastTactic?.shot===c.shot?(actor.lastTactic.styleRun||1)+1:1,netRun:exchange&&['net','drop'].includes(c.shot)?exchange.run:0};c.x+=error;c.z+=error*.72;
 return c;
}


// Only genuine legal returns can become tricks. This does not enlarge the
// marker, shoulder reach, timing window or bypass doubles receiving rules.
let trickPoseEligible=null;
function trickFor(actor,f,ball,manual=false,preview=false,at=f?.t,requested=null){
 if(network||(mode==='practice'&&!(trainingTrick()&&actor===human&&manual))||!renderer||!actor.pro||!trickPoseEligible||!f||f.receiver!==actor||!ball||energyOf(actor)<=15||exhausted(actor)||wrongServiceReceiver(f,actor))return null;
 const x=(ball.x-actor.x)*actor.side,z=(ball.z-actor.z)*actor.side;
 if(highBackhandContact(x,ball.y))return null;
 const current=Math.hypot(actor.vx,actor.vz),prev=Math.hypot(actor.previousVX||0,actor.previousVZ||0),vx=current>=prev?actor.vx:actor.previousVX||0,vz=current>=prev?actor.vz:actor.previousVZ||0;
 const vel=velocityAtPosition(f,clamp(at/f.duration,0,1));
 const remaining=f.plan.t*f.duration-at;
 if(preview&&(at-f.t>.341||remaining<-.24))return null;
 const urgent=preview?Math.min(.10,remaining):remaining;
 let type=emergencyTrick({localX:x,localZ:z,height:ball.y,energy:energyOf(actor),speed:Math.max(current,prev),lateral:vx*actor.side,forward:-vz*actor.side,lunge:(actor.autoLungeUntil||0)>clock||(actor===human&&lungeLeft>0),remaining:urgent,shuttleSpeed:Math.hypot(vel.x,vel.y,vel.z),manual});
 // Human requests never silently turn into another trick. An armed hold
 // with no direction yet may visually load the available stroke family.
 if(requested&&type!==requested)type=null;
 if(!type&&(!requested||isDeceptiveTrick(requested))&&deceptiveTrickEligible({localX:x,localZ:z,height:ball.y,energy:energyOf(actor),remaining:urgent})){
  if(manual)type=isDeceptiveTrick(requested)?requested:'fakeSmashDrop';
  else if(actor!==human&&f.trickRoll!=null&&f.trickRoll<trickChance(difficulty)*.32)type=f.trickRoll<trickChance(difficulty)*.16?'reverseSlice':'fakeSmashDrop';
 }
 if(!type||(mode==='practice'&&type!==trainingTrick())||requested&&type!==requested)return null;
 if(isRescueTrick(type)&&!(retargetedModelId(actor.pro)?uploadedFemaleModule.canAnimateRetargetedTrick(type,x,ball.y,z,actor.pro,preview||type==='tweener',actor,ball):trickPoseEligible(type,x,ball.y,z,actor.pro,preview||type==='tweener',actor,ball)))return null;
 if(actor!==human){const chance=trickChance(difficulty);if(!chance)return null;if(f.trickRoll==null){if(preview)return null;f.trickRoll=trickRandom();}if(f.trickRoll>=chance)return null;}
 return type;
}
// Anticipation must forecast a real reachable incoming sample, not merely
// the ideal marker centre (which often lies outside the special corridor).
// Track a single uninterrupted preparation on the incoming flight. A
// late/impossible special saves as an ordinary shot, never a post-hit trick.
function prepareTrick(actor,f,manual=false,requested=null){
 if(!f||f.receiver!==actor||!renderer||network||(mode==='practice'&&!(trainingTrick()&&actor===human))||!actor.pro||energyOf(actor)<=15||exhausted(actor)||f.trickAutoDenied||!legalLanding(f)||wrongServiceReceiver(f,actor))return null;
 if(actor!==human&&(!trickChance(difficulty)||f.trickRoll==null||f.trickRoll>=trickChance(difficulty)))return null;
 if(actor.swing>0)return null;
 const planned=f.plan.t*f.duration;
 if(planned-f.t>.50||f.t-planned>.24)return null;
 let picked=null;
 // Scan the *actual* flight, through the existing contact gate. Earliest
 // feasible target keeps preparation synced to the actual launch window.
 for(let at=Math.max(f.t,planned-(trainingTrick()?.005:.16));at<=Math.min(f.t+.34,f.duration,planned+.24)+1e-7;at+=1/120){
  const t=at/f.duration,ball=sample(f,t);
  if(!inContactWindow(actor,f,ball,t))continue;
  const type=trickFor(actor,f,ball,manual||!!trainingTrick(),true,at,requested||trainingTrick());
  if(type){picked={type,at,ball};break;}
 }
 const old=f.trickPreparation;
 if(!picked){if(old?.actor===actor&&clock-old.last>.045)f.trickPreparation=null;return null;}
 const same=old?.actor===actor&&(old.type===picked.type||isDeceptiveTrick(old.type)&&isDeceptiveTrick(picked.type))&&clock-old.last<=.055;
 const prep={...picked,actor,started:same?old.started:clock,last:clock};
 f.trickPreparation=prep;return prep;
}
function trickPreparation(actor,f){const p=f?.trickPreparation;return p?.actor===actor&&clock-p.last<=.055?p:null;}
function trickReturn(actor,f,ball,manual=false,preferred=null,requested=null){
 const type=trickFor(actor,f,ball,manual,false,f?.t,requested),prep=trickPreparation(actor,f);
 if(!type||!(prep?.type===type||isDeceptiveTrick(prep?.type)&&isDeceptiveTrick(type))||clock-prep.started<.105)return null;
 // Shared overhead load can resolve into either deceptive release; rescue
 // routes require their exact preparation. No trick is selected post-hit.
 return {type,shot:isDeceptiveTrick(type)?'drop':['drop','net'].includes(preferred)?'drop':'clear'};
}
// A prepared trick can choose a slightly later *already legal* contact;
// the bird keeps flying normally. Never delay normal input for an
// unprepared or expired special, and never extend the contact window.
function awaitingTrick(actor,f,manual=false,requested=null){
 const prep=trickPreparation(actor,f);
 if(!prep||!(manual||actor!==human)||prep.at-f.t>.12||prep.at-f.t<-.025||clock-prep.started>=.105&&prep.at<=f.t+.008)return false;
 const at=Math.max(prep.at,f.t+1/60,f.t+.105-(clock-prep.started)),t=at/f.duration;
 if(t>=1||at-f.t>.12)return false;
 const ball=sample(f,t);
 const type=trickFor(actor,f,ball,manual,true,at,requested);return inContactWindow(actor,f,ball,t)&&(type===prep.type||isDeceptiveTrick(type)&&isDeceptiveTrick(prep.type));
}
function localContactTechnique(actor,shot,requested,ball){
 if(!network&&ball&&shot==='smash'&&highBackhandContact((ball.x-actor.x)*actor.side,ball.y)){const defensive=localExhaustedShot(shot,requested,ball.y,ball.z,exhausted(actor));return defensive?.stroke||'backhandSmash';}
 if(isTrickStroke(requested))return requested;
 if(network||!ball||['shortServe','flickServe','lungeNet','diveNet','jumpSmash'].includes(requested))return requested;
 const backhand=/^backhand/i.test(requested||'')||(ball.x-actor.x)*actor.side<-.45;
 if(shot==='clear')return backhand?'backhand':requested==='forehand'?'forehand':'clear';
 if(shot==='drop')return backhand?'backhandDrop':requested==='net'?'net':'drop';
 if(shot==='smash'){const defensive=localExhaustedShot(shot,requested,ball.y,ball.z,exhausted(actor));if(defensive)return defensive.stroke;return backhand?'backhandSmash':requested||'smash';}
 if(shot==='drive')return backhand?'backhandDrive':'drive';
 return requested||shot;
}
function launch(from,shot,serve=false,hitter=null,quality=1,power=.58,tactical=null,technique=null,swipeAim=null,trickOnly=false,contactGrade=null,serveSwipe=null,swipeLength=null,rallyVariant=null,stickAim=null,launchMultiplier=1){
 const p=hitter||(from===0?human:cpu), side=p.side, opponent=from===0?cpu:human,remote=isRemoteActor(p)?remoteControls.get(players.indexOf(p)):null;
 // All return-launch callers have passed a real contact check. A wrong
 // partner's actual first return faults; merely pressing/swinging does not.
 if(!serve&&flight&&flight.from!==from&&wrongServiceReceiver(flight,p)){finishPoint(flight.from,'WRONG SERVICE RECEIVER');return;}
 if(serve)enforceServiceDeliveryPartners(true);
 let start=serve?v(p.x+.12,1.15,p.z-side*.37):shuttle.position.clone();start.y=Math.max(start.y,.45);
 if(!serve&&!network){const defensive=localExhaustedShot(shot,technique,start.y,start.z,exhausted(p));if(defensive){if(trickOnly)return false;shot=defensive.shot;technique=defensive.stroke;power=Number.isFinite(swipeLength)?Math.min(power,defensive.power):defensive.power;tactical=null;}}

 const selected=technique||(shot==='smash'&&p===human&&jumpLeft>0?'jumpSmash':shot==='drop'&&Math.abs(start.z)<2.5?'net':shot);
 const resolvedVariant=!serve&&rallyVariant&&rallyVariant.shot===shot&&rallyVariant.technique===selected&&Object.hasOwn(RALLY_LABELS,rallyVariant.variant)?rallyVariant:null;
 let stroke=serve?(shot==='drop'?'shortServe':'flickServe'):resolvedVariant?selected:localContactTechnique(p,shot,selected,start);
 if(trickOnly&&(!isTrickStroke(stroke)||stroke!==technique))return false;

 let aim=(gameRandom()>.5?1:-1);
 if(remote){const directed=remote.x*side;aim=directed<-.24?-1:directed>.24?1:technique==='backhand'?-side:technique==='forehand'?side:opponent.x>0?-1:1;}
 if(p===human){const aimX=(joyX+gamepadX+(moveKeys.has('right')?1:0)-(moveKeys.has('left')?1:0))*Math.cos(actualYaw)+(joyZ+gamepadZ+(moveKeys.has('down')?1:0)-(moveKeys.has('up')?1:0))*Math.sin(actualYaw);if(aimX<-.24)aim=-1;else if(aimX>.24)aim=1;else if(strokeAim)aim=strokeAim;else aim=opponent.x>0?-1:1;strokeAim=0;}
 if(!serve&&isTrickStroke(stroke)&&!tactical&&!Number.isFinite(swipeAim))aim=start.x>=0?-1:1;
 const planned=planShot({start,side,shot,stroke:controlledActor(p)||!network&&stroke==='backhandSmash'?stroke:selected,serve,quality,power,tactical,aim,controlled:controlledActor(p),jumping:p===human?jumpLeft>0:remote?.jumpUntil>clock,energy:remote?remote.energy:network?stamina:energyOf(p),difficulty,mode,from,viewTilt:p===human?viewTilt:0,swipeAim,stickAim,poweredServe:serve&&!network&&p===human,serveSwipe,poweredSwipe:!serve&&controlledActor(p)&&Number.isFinite(swipeAim),swipeLength,rallyProfile:resolvedVariant?.profile,localFatigue:!network,exhausted:exhausted(p),launchMultiplier:clamp(Number.isFinite(launchMultiplier)?launchMultiplier:1,0,network?1:1.5),random:gameRandom});
 if(!serve&&p===human&&Number.isFinite(swipeLength)&&!isTrickStroke(stroke))swipeMode?.confirmDistance(swipeLength,rallyTargetDepth(swipeLength));
 const velocity={...planned.velocity,landing:v(planned.velocity.landing.x,planned.velocity.landing.y,planned.velocity.landing.z)},duration=planned.duration,b=velocity.landing;
 const serviceLegal=!serve||(mode==='practice'&&!serveTraining())||servicePositionLegal(p,points[from],mode);
 const requestedTrick=isTrickStroke(stroke);
 const commitStroke=()=>{
 if(!serve){if(!network)changeLocalEnergy(p,-localStrokeCost(shot,power,stroke)*rallyStrokeEnergyScale(resolvedVariant?.profile));else if(controlledActor(p)){if(remote)remote.energy=planned.nextEnergy;else setStamina(planned.nextEnergy);}}


 if(!serve){rally++;if(p===human){totalHits++;lessonContact();}if(p===partner)partnerHits++;if(remote)remote.hits++;}
 if(mode==='practice'&&from===1&&serve)practiceFeeds++;
 if(controlledActor(p)&&shot==='smash'&&!serve){const speed=Math.round(3.6*Math.hypot(velocity.vx,velocity.vz,velocity.vy));if(remote)remote.topSmash=Math.max(remote.topSmash,speed);else{best=Math.max(best,speed);dailyRewards.onSmash();}commentary.onHit({side:from,shot,speedKmh:speed,diving:!!p.diveTimer});}
 else if(!serve&&(shot==='net'||p.diveTimer>0)){commentary.onHit({side:from,shot,speedKmh:0,diving:!!p.diveTimer});}

 };
 if(!requestedTrick)commitStroke();
 // Visual stringbed direction only: estimate the actual impulse from the
 // already solved outgoing path and the incoming sampled path. Neither
 // trajectory, eligibility nor the physical contact centre is modified.
 const outgoing=v(velocity.vx,velocity.vy,velocity.vz),incoming=v();
 if(!serve&&flight&&flight.from!==from&&flight.duration>0){const t=clamp(flight.t/flight.duration,0,1),a=Math.max(0,t-.5/flight.steps),b=Math.min(1,t+.5/flight.steps);if(b>a)incoming.copy(sample(flight,b)).sub(sample(flight,a)).multiplyScalar(1/((b-a)*flight.duration));}
 const impulse=outgoing.clone().sub(incoming);
 const priorTrickLunge=requestedTrick?{auto:p.autoLungeUntil,manual:lungeLeft}:null;
 if(stroke==='tweener'){p.autoLungeUntil=0;if(p===human)lungeLeft=0;}
 // A last-moment save still carries the previous step's body momentum.
 // Render that contact using the just-measured velocity if braking stopped
 // this tick; restore simulation velocity immediately (no extra motion/reach).
 const contactVX=p.vx,contactVZ=p.vz;
 if(requestedTrick&&Math.hypot(p.previousVX||0,p.previousVZ||0)>Math.hypot(contactVX,contactVZ)){p.vx=p.previousVX||0;p.vz=p.previousVZ||0;}
 beginStroke(p,stroke,start,impulse,outgoing,resolvedVariant?.profile);
 if(requestedTrick){p.vx=contactVX;p.vz=contactVZ;}
 // A candidate may be geometrically feasible in the previous pose yet
 // unsafe after the kinetic chain moves. Fall back to an ordinary defense
 // before stamina, score counters, cue or audio are committed.
 if(isTrickStroke(stroke)&&((isRescueTrick(stroke)&&p.pro?.trickSafe!==true)||!(p.pro?.impact?.error<.006))){p.autoLungeUntil=priorTrickLunge.auto;if(p===human)lungeLeft=priorTrickLunge.manual;if(p.pro){p.pro.lastContact=null;p.pro.contactPose=null;}if(trickOnly){if(flight)flight.trickAutoDenied=true;p.swing=p.swingAge=0;p.swingMode=null;p.stroke='ready';p.contactPos=null;p.visualStrikeVector=null;p.visualOutgoing=null;animatePlayer(p,0);return false;}stroke=localContactTechnique(p,shot,shot,start);beginStroke(p,stroke,start,impulse,outgoing);}
 const trick=isTrickStroke(stroke);if(requestedTrick)commitStroke();if(p!==human)finishBufferedTrickAttempt();if(trick)showTrickCue(p,stroke);

 const rate=incomingFlightRate({online:!!network,mode,difficulty,from});
 resetTrail();appendTrail(start);flight={a:start,b,...velocity,duration,rate,t:0,from,shot,serve,trick,backhandSmash:stroke==='backhandSmash',serviceLegal,serviceReceiverSlot:serve&&mode==='doubles'?players.indexOf(designatedServiceReceiver(from)):null,receiver:null,crossedNet:false,sender:p,swipePower:!serve&&controlledActor(p)&&Number.isFinite(swipeAim)?power:null,swipeLength:Number.isFinite(swipeLength)?swipeLength:null,rallyVariation:resolvedVariant?.variant??null,spinNet:resolvedVariant?.profile==='spinNet'};

 if(activeShotDrill())flight.trainingStroke=stroke;
 assignReceiver(flight);
 if(!network&&mode!=='practice'){
  if(!serve&&(p.autoLungeUntil||0)>clock){p.impactHoldUntil=clock+.085;p.autoLungeUntil=clock+.23;}
  for(const a of mode==='doubles'?team(1-from):[from===0?cpu:human])if(a!==p&&a.root.visible)a.autoSplitUntil=clock+.36;
 }
 if(mode==='doubles')flight.sendBase=pairBase(from,shot!=='clear');phase='flight';shuttle.position.copy(start);
 if(mode==='doubles')setFormation(from===0?(shot==='clear'?'SIDE BY SIDE':'FRONT / BACK'):(shot==='clear'?'ATTACK ROTATION':'DEFENSIVE COVER'));
 const shotSpeed=Math.round(3.6*Math.hypot(velocity.vx,velocity.vy,velocity.vz));
 prepareDecisiveShot(flight,p,shot,power,shotSpeed);
 recordContactFeedback(p,serve,shot,power,contactGrade,serviceLegal,stroke,serveSwipe,resolvedVariant?.variant,!isTrickStroke(stroke)?swipeLength:null);
 if(p===human&&(queuedSwipeIntent||swipeMode?.isReleasing()))swipeMode?.commitStroke(serveSwipe?'SERVE':resolvedVariant?.label||strokeNames[stroke]);
 arenaEmit('shot',{stroke,...(resolvedVariant?{variation:resolvedVariant.variant,shotLabel:resolvedVariant.label}:{}),speed:shotSpeed,slot:players.indexOf(p),matchId,side:from,serve:!!serve,...(trick?{trick:true,reaction:stroke==='tweener'?'gasp':'cheer'}:{}),...(serve&&from===0?{power}:{})});
 queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;score();message(stroke==='backhandSmash'&&quality>=.80?'BACKHAND SMASH!':from===0?(serve?(serveSwipe?'SERVE':strokeNames[stroke])+' in play':(p===partner?'PARTNER ':'')+(resolvedVariant?.label||strokeNames[stroke])+(stroke==='backhandSmash'?'':'!')):(mode==='practice'?'DRILL FEED':(p===cpu2?'Rival 2 ':'Rival ')+strokeNames[stroke]));hud(stroke==='backhandSmash'&&quality>=.80?'BACKHAND SMASH!':from===0?'RALLY IN PLAY':flight.receiver===partner?'PARTNER COVERING':'TRACK THE SHUTTLE',from===0?'Watch your rival':flight.receiver===human?'YOUR SHOT • reach the ring':'Partner covers this shot');recordReplayFrame(false,true);
}
// Held directional intent is distinct from a legal shuttle contact. The
// same named trick can be performed as a dry swing, but never launches a
// shuttle, emits a shot event, grants a drill return or displays a success cue.
function requestedDryTrick(intent){
 if(network||!intent?.trickRequested||!isTrickStroke(intent.requestedTrickType))return null;
 return intent.requestedTrickType;
}
function finishBufferedTrickAttempt(){
 const type=queued&&requestedDryTrick(queuedSwipeIntent);
 if(!type)return false;
 queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;
 document.querySelectorAll('.shot,.touch-shot').forEach(b=>b.classList.remove('chosen'));
 if(flight){flight.trickAutoDenied=true;flight.manualTrickAttempt=type;}
 cancelAutoReach();freeSwing(human,type,shotPower);
 message(strokeNames[type]+' • no contact');
 return true;
}
function strokeReady(actor){return actor.swing<=0||actor.swingAge>=(actor.swingMode==='dry'?.28:.14)/(network?1:fatigueRecovery(actor));}
function rallyVelocity(f,t){const p=velocityAtPosition(f,t);return {vx:p.x,vy:p.y,vz:p.z};}
function contactContextFor(actor,ball,x=actor.x,z=actor.z,actual=true,jumping=false){
 if(!ball)return null;
 const remote=network?.role==='host'?remoteControls.get(players.indexOf(actor)):null;
 const reach=actor===human?(diveLeft>0?'dive':lungeLeft>0?'lunge':null):remote?((remote.diveUntil||0)>clock?'dive':remote.lungeUntil>clock?'lunge':null):actor.autoLungeUntil>clock?'lunge':null;
 const f=flight,vel=f?rallyVelocity(f,actual?clamp(f.t/f.duration,0,1):f.plan?.t??0):{};
 return rallyContactContext({actor:{x,z,side:actor.side},ball,incoming:vel,incomingShot:f?.serve?'serve':f?.shot,playerVelocity:{vx:actor.vx||actor.previousVX,vz:actor.vz||actor.previousVZ},reach,jump:jumping});
}
function guestContext(){
 const q=guestRallyForecast,ball=q?.ball||guestShuttleTarget||shuttle.position;
 return {ball,x:q?.zone?.x??human.x,z:q?.zone?.z??human.z,ctx:rallyContactContext({actor:{x:q?.zone?.x??human.x,z:q?.zone?.z??human.z,side:human.side},ball,incoming:q?.velocity,incomingShot:q?.shot,playerVelocity:{vx:human.vx,vz:human.vz},reach:human.netMotion?.dive>0?'dive':human.netMotion?.lunge>0?'lunge':null,jump:human.netMotion?.jump>0})};
}
function resolveActorSwipe(intent,actor,ball,x,jumping,z=actor.z,actual=true,ctx=null){
 if(!intent||!resolveSwipeStroke||!ball)return null;
 const base=resolveSwipeStroke(intent.type,{height:ball.y,depth:ball.z,lateral:(ball.x-x)*actor.side,backhand:intent.backhand,jump:jumping,soft:intent.soft,downward:intent.downward,trickRequested:intent.trickRequested,fastAttack:intent.fastAttack,velocity:intent.velocity,length:intent.length});
 return Number.isFinite(intent.length)&&!intent.trickRequested?contextualRallyStroke(base,intent,ctx||contactContextFor(actor,ball,x,z,actual,jumping)):base;
}
function contextSwipe(intent,actual=false){
 if(!intent||!resolveSwipeStroke)return null;
 if(network?.role==='guest'){
  if(phase!=='flight'||guestFlightSide===network.localSlot%2)return null;
  const g=guestContext();return resolveActorSwipe(intent,human,g.ball,g.x,human.netMotion?.jump>0,g.z,false,g.ctx);
 }
 if(!flight||flight.from!==1)return null;
 const at=actual||inContactWindow(human,flight,shuttle.position,flight.t/flight.duration),ball=at?shuttle.position:flight.plan.c;
 const x=at?human.x:flight.plan.zone.x,z=at?human.z:flight.plan.zone.z;
 const resolved=resolveActorSwipe(intent,human,ball,x,jumpLeft>0,z,at);
 const defensive=!network&&resolved&&localExhaustedShot(resolved.shot,resolved.technique,ball.y,ball.z,exhausted(human));
 return defensive?{shot:defensive.shot,technique:defensive.stroke,label:'TIRED '+defensive.shot.toUpperCase(),fatigued:true,power:defensive.power}:resolved;
}

function hit(shot,power=.58,technique=null,swipeAim=null,swipeIntent=null,smartIntent=null,stickAim=null,controller=false){
 stickAim=swipeIntent?null:sanitizeStickAim(stickAim);
 if(runtimeStatus.recovering||network&&!networkConnected||onlineMenuOpen||paused||phase==='menu'||phase==='result'||phase==='ending'||phase==='interval'||phase==='recovery'||!network&&['point','nextgame'].includes(phase))return;
 const serving=phase==='ready'&&humanServing();
 const serveSwipe=serving&&swipeIntent?.serve===true&&Number.isFinite(swipeIntent.elevation)&&Number.isFinite(swipeAim)?{aim:clamp(swipeAim,-1,1),elevation:clamp(swipeIntent.elevation,-1,1)}:null;
 if(serveSwipe)shot=swipeServeShot(power,serveSwipe.elevation,mode);
 if(serving&&shot==='backhand')shot='drop';
 if(shot==='backhand'){shot='clear';technique='backhand';strokeAim=-1;}
 if(shot==='forehand'){shot='clear';technique='forehand';strokeAim=1;}
 const selectedInput=technique||shot;if(!smartIntent)technique=backhandPreference(shot,technique,bhMode,serving);
 if(!serving&&['backhand','backhandSmash','backhandDrop'].includes(technique))strokeAim=-1;
 if(network?.role==='guest'){if(!networkConnected||!['ready','flight'].includes(phase))return;network.sendInput?.({action:'shot',shot,power,technique:technique||undefined,...(!serving&&isSmartButton(smartIntent)?{smart:smartIntent}:{}),...(stickAim?{stickAim}:{}),...((!serving||serveSwipe)&&swipeIntent&&Number.isFinite(swipeIntent.velocity)?{swipe:{type:swipeIntent.type,velocity:swipeIntent.velocity,...(Number.isFinite(swipeIntent.length)?{length:swipeIntent.length}:{}),backhand:!!swipeIntent.backhand,downward:!!swipeIntent.downward,aim:swipeAim,...(Number.isFinite(swipeIntent.launchMultiplier)&&swipeIntent.launchMultiplier!==1?{launchMultiplier:clamp(swipeIntent.launchMultiplier,0,1)}:{}),...(serveSwipe?{serve:true,elevation:serveSwipe.elevation}:{})}}:{})});return;}
 const requestedAttempt=requestedDryTrick(swipeIntent),dryType=requestedAttempt||technique||(shot==='smash'&&jumpLeft>0?'jumpSmash':shot);
 if(phase==='flight'&&flight?.from===1){if(requestedAttempt){flight.manualTrickAttempt=requestedAttempt;flight.trickAutoDenied=false;cancelAutoReach();}else if(flight.manualTrickAttempt){flight.manualTrickAttempt=null;flight.trickAutoDenied=false;}}
 if((phase==='flight'||requestedAttempt)&&!strokeReady(human)){if(requestedAttempt&&flight?.from===1){flight.trickAutoDenied=true;queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;}message('RECOVER • racket cooldown');return;}
 if(requestedAttempt&&(phase!=='flight'||flight.from!==1)){freeSwing(human,dryType,power);message(strokeNames[dryType]+' • no contact');return;}
 if(phase==='ready'&&humanServing()){const servePower=network&&!serveSwipe? .58 :clamp(Number.isFinite(power)?power:.58,.05,1);const short=shot==='drop'||shot==='net';shotPower=servePower;launch(0,short?'drop':'clear',true,null,1,servePower,null,null,null,false,null,serveSwipe,null,null,stickAim,serveSwipe?swipeIntent.launchMultiplier:1);meter('SERVE',servePower,1.15,serveSwipe?'Swipe serve • aim into the diagonal box':short?'Short serve • watch the tape and service line':'Flick serve • watch the back service line',serveSwipe?'swipe':!network?(short?'short':'flick'):null,serveSwipe?.elevation);return;}
 if(phase!=='flight'||flight.from!==1){freeSwing(human,dryType,power);message(strokeNames[dryType]+' • no contact');return;}
 if(wrongServiceReceiver(flight,human)){
  if(requestedAttempt){flight.trickAutoDenied=true;freeSwing(human,dryType,power);message('PARTNER RECEIVES SERVE • avoid contact');return;}
  if(legalLanding(flight)&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration))launch(0,shot,false,human,1,power,null,technique,swipeAim);
  else{freeSwing(human,dryType,power);message('PARTNER RECEIVES SERVE • avoid contact');}
  return;
 }
 if(!claimShot(flight)){if(requestedAttempt)flight.trickAutoDenied=true;freeSwing(human,dryType,power);message(strokeNames[dryType]+' • partner covering');return;}queued=shot;queuedTechnique=technique||shot;queuedSwipeAim=Number.isFinite(swipeAim)?clamp(swipeAim,-1,1):null;queuedSwipeIntent=swipeIntent;queuedSmartIntent=smartIntent?{action:smartIntent,flight,stickAim,controller}:null;queueTime=clock;shotPower=clamp(power,.05,1);shotInputT=flight.t/flight.duration;document.querySelectorAll('.shot,.touch-shot').forEach(b=>b.classList.toggle('chosen',smartIntent?b.dataset.smartButton===smartIntent||smartIntent==='auto'&&b.dataset.smartButton==='attack':b.dataset.shot===shot||b.dataset.mobileShot===shot||b.dataset.mobileShot===selectedInput||(shot==='clear'&&b.dataset.mobileShot==='forehand'&&selectedInput!=='backhand')));
 const t=flight.t/flight.duration;
 if(!tryHumanHit()){
  const remaining=flight.plan.t*flight.duration-flight.t;
  if(legalLanding(flight)&&remaining>=-.24&&(assist||remaining<=manualReleaseBuffer(dryType))){
   // A valid early input prepares the stroke and waits for actual contact.
   // No phantom dry swing followed by a second snap at impact.
   human.swing=0;human.swingAge=0;human.stroke=dryType;human.swingMode='windup';human.contactPos=null;
   message((strokeNames[requestedAttempt||queuedTechnique]||strokeNames[shot])+' READY • reach the ring');
  }else{if(requestedAttempt){finishBufferedTrickAttempt();return;}queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;freeSwing(human,dryType,power);message(legalLanding(flight)?remaining>0?'TOO EARLY • release closer to contact':'MISSED CONTACT • recover':'OUT • leave the shuttle');}
 }
}
function tryHumanHit(){if(!flight||flight.from!==1||!queued||!strokeReady(human))return false;
 const t=flight.t/flight.duration,ball=shuttle.position;
 // Hit only once the bird has crossed the net, then within a reachable contact window.
 if(!legalLanding(flight)||!inContactWindow(human,flight,ball,t))return false;
 const request=requestedDryTrick(queuedSwipeIntent);
 if(swipeMode?.isTrickArmed?.())return false;
 const highBackhandAttack=!request&&!network&&highBackhandContact((ball.x-human.x)*human.side,ball.y)&&contextSwipe(queuedSwipeIntent,true)?.technique==='backhandSmash';
 if(!highBackhandAttack&&awaitingTrick(human,flight,!!queuedSwipeIntent?.trickRequested,request))return false;
 let exact=null;
 if(request){
  const remaining=flight.plan.t*flight.duration-flight.t;
  if(trainingTrick()===request&&remaining>.005)return false;
  exact=trickReturn(human,flight,ball,true,null,request);
  if(!exact||exact.type!==request)return false;
 }
 const dist=Math.hypot(human.x-ball.x,human.z-ball.z);
 if(dist>1.24)return false;
 let intended=request?{shot:exact.shot,technique:request,label:strokeNames[request]}:contextSwipe(queuedSwipeIntent,true)||(queuedSmartIntent?.flight===flight?contextSmart(queuedSmartIntent.action,true,shotPower,queuedSmartIntent.controller):null);const defensive=!request&&!network&&localExhaustedShot(intended?.shot||queued,intended?.technique||queuedTechnique,ball.y,ball.z,exhausted(human));if(defensive)intended={shot:defensive.shot,technique:defensive.stroke,label:'TIRED '+defensive.shot.toUpperCase(),fatigued:true,power:defensive.power};if(intended?.fatigued)shotPower=Number.isFinite(queuedSwipeIntent?.length)?Math.min(shotPower,intended.power):intended.power;let type=intended?.shot||queued,q=qualityFor(shotInputT,dist,queuedSwipeIntent||queuedSmartIntent?{planT:flight.plan.t,duration:flight.duration,contactT:t,markerDistance:Math.hypot(human.x-flight.plan.zone.x,human.z-flight.plan.zone.z),speed:Math.hypot(human.vx,human.vz)}:null);const height=ball.y,releaseDelta=(shotInputT-flight.plan.t)*flight.duration,contactDelta=(t-flight.plan.t)*flight.duration,markerDistance=Math.hypot(human.x-flight.plan.zone.x,human.z-flight.plan.zone.z),grade=contactTimingGrade({releaseDelta,contactDelta,markerDistance});
 const timingResult=timingQAEnabled?{seq:timingQASequence+1,grade,releaseDelta,contactDelta,markerDistance,quality:q,shot:type,smartIntent:queuedSmartIntent?.action??null,smartTechnique:queuedSmartIntent?intended?.technique??null:null,smartLabel:queuedSmartIntent?intended?.label??null:null,swipeIntent:queuedSwipeIntent,swipeTechnique:queuedSmartIntent?null:intended?.technique??null,swipeLabel:queuedSmartIntent?null:intended?.label??null,variation:intended?.variant??null,rallyContext:contactContextFor(human,ball,human.x,human.z,true,jumpLeft>0),swipePower:Number.isFinite(queuedSwipeAim)?shotPower:null,contactHeight:height,flightDuration:flight.duration,planT:flight.plan.t,releaseT:shotInputT}:null;
 document.querySelectorAll('.shot,.touch-shot').forEach(b=>b.classList.remove('chosen'));
 const paintContactGrade=()=>meter(grade,shotPower,height,type==='smash'&&height<2?'Low contact • smash risks the net':({PERFECT:'Release timed to the contact window',GOOD:'In reach • aim for the centre of the window',EARLY:'Released before the best contact time',LATE:'Released after the best contact time',STRETCH:'Near the edge of the reachable zone'}[grade]));
 if(!request){paintContactGrade();if(timingResult){timingQASequence++;timingQALast=timingResult;}}
 let action=intended?.technique||queuedTechnique||type;
 if(!request&&!intended?.variant&&type==='net'&&autoReachFlight===flight&&lungeLeft>0)action=autoReachKind==='dive'?'diveNet':'lungeNet';
 if(!request&&!intended?.variant&&type==='smash'&&!network&&highBackhandContact((ball.x-human.x)*human.side,ball.y))action='backhandSmash';else if(action==='smash'&&jumpLeft>0)action='jumpSmash';if(!intended&&action==='drop'&&Math.abs(ball.z)<2.3)action='net';
 const rescue=request?exact:highBackhandAttack?null:trickReturn(human,flight,ball,!!queuedSwipeIntent?.trickRequested,type,null);if(rescue){type=rescue.shot;action=rescue.type;if(timingResult){timingResult.shot=type;timingResult.swipeTechnique=action;timingResult.swipeLabel=strokeNames[action];timingResult.trick=true;}}
 const accepted=launch(0,type,false,null,q,shotPower,null,action,queuedSwipeAim,!!request,grade,null,queuedSwipeIntent?.length,rescue||request?null:intended,rescue||request?null:queuedSmartIntent?.stickAim,queuedSwipeIntent?.launchMultiplier);
 if(accepted===false){if(request){finishBufferedTrickAttempt();return true;}return false;}
 if(request)paintContactGrade();
 if(timingResult){if(rescue){timingResult.swipeTechnique=human.stroke;timingResult.swipeLabel=strokeNames[human.stroke];timingResult.trick=isTrickStroke(human.stroke);}if(request){timingQASequence++;timingQALast=timingResult;}}
 if(intended&&!rescue&&human.stroke!=='backhandSmash')message(intended.label+'!');return true;}
function drive(p,x,z,dt,speed,freeDirection=false){const beforeX=p.x,beforeZ=p.z;
 const manualPlayer=p===human&&freeDirection;
 if(!network&&(mode!=='practice'||manualPlayer)){
  if(flight?.sender===p&&gameplaySwinging(p))speed*=fatigueRecovery(p);
  const w=mode==='doubles'?3:2.75;const tx=freeDirection?x:clamp(x,-w,w),tz=freeDirection?z:p.side*clamp(z*p.side,.85,6.55);
  const dx=tx-p.x,dz=tz-p.z,d=Math.hypot(dx,dz);
  if((p.impactHoldUntil||0)>clock&&(p!==human||clock>=manualUntil))speed=0;
  // The tiny automatic receiving load completes before explosive chase.
  // A held direction or explicit action always remains responsive.
  else if(!freeDirection&&!exhausted(p)&&!gameplaySwinging(p)&&(p.autoSplitUntil||0)-clock>.275&&!(p===human&&(jumpLeft||lungeLeft||diveLeft||splitLeft)))speed=0;
  else if(d>.001&&speed>0&&Math.hypot(p.vx,p.vz)<.001){
   const previous=((p.previousVX||0)*dx+(p.previousVZ||0)*dz)/d;
   // Start moving immediately, with a shorter first step when reversing.
   const firstStep=manualPlayer&&previous<-.5?.24:.52;
   speed=Math.min(speed,Math.max(speed*firstStep,Math.max(0,previous)+58*fatigueAccel(p)*dt),Math.sqrt(2*32*d));
  }
  x=tx;z=tz;
 }
 moveActor(p,x,z,dt,speed,mode);
 // Clamp the actual authoritative movement (including remote host inputs),
 // not just input direction or the camera. Normal rally movement is free.
 if(serviceStanceActive()&&requiredServiceActor(p))constrainServiceStance(p,points[server],mode,false,beforeX,beforeZ,dt);
 else if(serviceDistractionPartner(p)){
  const serving=serverActor(),receiving=readyReceiverActor();
  if(servicePartnerObstructs(p,serving,receiving)){
   const before={...p,x:beforeX,z:beforeZ},q=servicePartnerObstructs(before,serving,receiving)?servicePartnerClearPosition(p,serving,receiving):before;
   p.x=q.x;p.z=q.z;p.vx=(p.x-beforeX)/Math.max(dt,.001);p.vz=(p.z-beforeZ)/Math.max(dt,.001);
  }
 }
 // Charge actual displacement, not held input against a boundary or a
 // second time for a contact-transition tick. Boost costs replace the
 // normal distance rate; dedicated action debit stays at activation.
 if(!network&&['ready','flight'].includes(phase)){const distance=Math.hypot(p.x-beforeX,p.z-beforeZ);if(distance>0){const reach=(p===human&&(lungeLeft>0||diveLeft>0))||(p.autoLungeUntil||0)>clock,effort=reach?'reach':((p===human&&isSprinting())||Math.hypot(p.vx,p.vz)>6.2)?'sprint':'normal';changeLocalEnergy(p,-localMovementCost(distance,effort,{previousVX:p.previousVX,previousVZ:p.previousVZ,vx:p.vx,vz:p.vz}));p.idleSeconds=0;}}
}
// Joint-specific procedural keyframes: shoulder X/Z, shoulder twist, elbow
// flex, wrist turn, torso twist/lean, off-hand and knee compression.
// The swing starts at contact, following a visible wind-up as the bird arrives.
const strokeNames={ready:'READY',clear:'CLEAR',forehand:'FOREHAND',backhand:'BACKHAND',backhandDrive:'BACKHAND DRIVE',drive:'FLAT DRIVE',drop:'DROP SHOT',net:'NET SHOT',smash:'SMASH',jumpSmash:'JUMP SMASH',backhandSmash:'BACKHAND SMASH',backhandDrop:'BACKHAND DROP',shortServe:'SHORT SERVE',flickServe:'FLICK SERVE',lungeNet:'LUNGE RETURN',diveNet:'DIVE SAVE',behindBack:'BEHIND THE BACK',tweener:'TWEENER',reverseSlice:'REVERSE SLICE',fakeSmashDrop:'FAKE SMASH DROP'};
const neutral=[-.20,.36,0,-.38,0,2.7,0,0,-.055,0,-.16,.13,.13];
const STROKES={
 // [duration, wind-up pose, contact pose, follow-through pose]
 forehand:[.46,[2.65,.45,-.30,-.65,.15,2.45,-.2,-.30,-.12,.05,.44,.24,.27],[2.68,.24,.1,-.08,.0,3.02,.1,.15,-.1,0,.35,.12,.22],[1.07,-.36,.35,-.35,-.1,2.25,.22,.55,.14,-.12,-.18,.22,.13]],
 clear:[.51,[2.75,.5,-.30,-.77,.15,2.29,-.22,-.45,-.13,.10,.67,.25,.25],[2.92,.18,.05,-.10,0,3.05,.07,.08,-.12,0,.65,.1,.2],[1.34,-.23,.31,-.43,-.10,2.22,.2,.42,.07,-.06,-.12,.22,.14]],
 backhand:[.42,[1.65,-.75,-.5,-.98,-.25,2.08,.7,-.68,.08,-.13,.30,.27,.22],[1.72,-.64,-.45,-.08,-.12,3.02,.34,-.82,.05,-.18,.38,.22,.16],[.84,.63,.2,-.35,.20,2.21,-.22,-.22,.1,.12,.18,.24,.14]],
 drive:[.32,[1.22,.82,-.55,-.92,0,2.25,-.30,-.38,.1,-.06,.06,.32,.25],[1.42,.24,.1,-.06,.06,3.02,.04,.1,.08,0,.16,.23,.22],[1.16,-.53,.25,-.42,-.1,2.27,.37,.39,.12,-.10,.05,.25,.24]],
 drop:[.40,[2.49,.40,-.28,-.68,.1,2.40,-.18,-.25,-.1,.05,.50,.22,.25],[2.32,.24,.04,-.16,.0,2.93,.20,.08,-.08,0,.32,.15,.18],[1.85,.03,.1,-.30,0,2.48,.22,.22,.02,-.04,.0,.20,.18]],
 net:[.35,[.66,.39,-.1,-.76,0,1.96,.4,.02,.20,.06,-.2,.45,.33],[1.12,.16,.0,-.05,0,2.87,.22,.04,.30,.07,-.43,.60,.24],[.68,.23,.1,-.42,.0,2.34,.38,.10,.18,.02,-.22,.43,.26]],
 smash:[.47,[2.82,.60,-.32,-.85,.14,2.32,-.32,-.47,-.17,.12,.78,.42,.39],[2.72,.18,.18,-.04,0,3.06,.04,.15,-.02,.02,.7,.12,.22],[.65,-.68,.40,-.27,-.2,2.08,.56,.72,.35,-.18,-.40,.42,.22]],
 jumpSmash:[.57,[2.85,.64,-.32,-.92,.15,2.30,-.30,-.54,-.2,.15,.85,.70,.65],[2.93,.11,.1,-.02,0,3.06,.0,.2,-.10,.04,.86,.17,.20],[.68,-.71,.46,-.25,-.2,2.06,.60,.74,.35,-.2,-.48,.63,.47]],
 backhandSmash:[.47,[2.35,-.72,-.60,-.92,-.25,2.05,.74,-.84,-.12,-.19,.4,.3,.27],[2.64,-.43,-.48,-.04,-.12,3.04,.32,-.92,-.08,-.15,.5,.13,.23],[.91,.68,.24,-.24,.3,2.16,-.24,-.18,.23,.13,-.20,.34,.24]],
 backhandDrop:[.38,[2.1,-.66,-.50,-.83,-.2,2.25,.57,-.61,-.04,-.13,.30,.29,.24],[2.14,-.47,-.44,-.16,-.06,2.91,.37,-.69,.0,-.09,.34,.19,.22],[1.53,.02,-.10,-.38,0,2.45,.23,-.34,.05,.02,.11,.22,.19]],
 shortServe:[.38,[.60,.12,-.18,-.75,-.12,2.12,.22,-.26,.11,.06,.88,.23,.30],[.78,-.27,-.18,-.23,-.05,2.72,.12,-.25,.13,.04,.62,.22,.24],[.96,-.08,.03,-.52,0,2.38,.35,.04,.02,0,.16,.22,.18]],
 flickServe:[.49,[.69,.10,-.18,-.87,-.12,1.96,.32,-.30,.12,.04,.88,.30,.32],[1.13,-.10,.0,-.14,0,3.0,.18,.03,.03,0,.44,.16,.19],[1.47,.20,.03,-.43,.04,2.23,.46,.26,-.04,.08,.06,.22,.19]],
 lungeNet:[.46,[.66,.55,-.15,-.68,0,2.08,.38,.04,.32,.07,-.35,.65,.38],[1.2,.24,.0,-.03,0,2.92,.17,.12,.44,.08,-.58,.82,.22],[.78,.33,.14,-.37,0,2.45,.36,.22,.28,.06,-.20,.54,.28]],
 diveNet:[.67,[.86,.35,-.1,-.42,0,2.44,.2,.02,.61,.10,-.35,.57,.43],[1.40,.20,.02,-.02,0,3.02,.02,.1,1.05,.15,-.7,.17,.27],[.88,.4,.1,-.3,0,2.60,.25,.20,.75,.10,-.4,.45,.40]]
};
STROKES.behindBack=[.79,[.25,-.55,-.8,-1.0,.30,2.4,-.4,-.60,.18,.10,.25,.35,.35],[.60,-.65,-.7,-.55,.18,2.9,.35,-.72,.22,.06,.30,.46,.38],[.95,-.35,.2,-.45,.06,2.6,.20,-.18,.13,0,.20,.30,.25]];
STROKES.tweener=[.80,[.10,.25,-.40,-.40,0,2.30,-.30,.04,.55,0,.40,.74,.49],[.55,.05,-.20,-.12,.10,2.85,.20,0,.68,0,.50,.86,.52],[.88,.21,.1,-.43,0,2.35,.20,.03,.30,0,.25,.45,.30]];
STROKES.reverseSlice=[.57,...STROKES.drop.slice(1)];
STROKES.fakeSmashDrop=[.63,STROKES.smash[1],STROKES.drop[2],STROKES.drop[3]];
// Canvas/proxy uses the same actor-local convention as the native rig.
for(const type of ['backhand','backhandSmash','backhandDrop'])for(const key of STROKES[type].slice(1))key[7]=Math.abs(key[7]);
STROKES.backhandDrive=[STROKES.drive[0],...STROKES.backhand.slice(1)];
const lerpPose=(a,b,t)=>a.map((n,i)=>n+(b[i]-n)*t),smooth=t=>t*t*(3-2*t);
function kineticProxyPose(type,phase,t,stand,clip,duration){
 const clock=proxyWhipClock?.(type,phase,t,duration);if(!clock)return null;
 const j=clock.joints,channels=[j.shoulder,j.shoulder,j.shoulder,j.elbow,j.elbow,j.wrist,j.wrist,j.trunk,j.trunk,j.trunk,j.shoulder,j.hips,j.hips];
 const prep=phase==='prep'||phase==='dry'&&clock.progress<=.52,power={drop:'smash',backhandDrop:'backhandSmash',fakeSmashDrop:'smash'}[type],load=power?STROKES[power][1]:clip[1];
 const blend=(a,b,x)=>a+(b-a)*smooth(clamp(x,0,1));
 return channels.map((u,i)=>{
  if(prep){
   const goal=power?blend(STROKES[power][2][i],clip[2][i],(clock.progress-.42)/.10):clip[2][i];
   return u<.79?blend(stand[i],load[i],u/.79):blend(load[i],goal,(u-.79)/.21);
  }
  return u<.33?blend(clip[2][i],clip[3][i],u/.33):blend(clip[3][i],stand[i],(u-.33)/.67);
 });
}
function alignRacketAtContact(p,contact){
 if(!contact||p.pro)return;
 p.root.updateWorldMatrix(true,false);p.body.updateMatrixWorld(true);
 const upper=p.arms[1].g,lower=p.arms[1].elbow,racket=p.racket;
 const a=upper.getWorldPosition(v()),b=lower.getWorldPosition(v()),c=racket.getWorldPosition(v()),d=racket.localToWorld(v(0,.63,0)),j=[a.clone(),b,c,d],lengths=[.29,.275,.63],root=a.clone();
 const target=contact.clone();const reach=lengths.reduce((x,y)=>x+y,0);
 if(root.distanceTo(target)>reach-.008)target.copy(root).add(contact.clone().sub(root).normalize().multiplyScalar(reach-.008));
 for(let n=0;n<24;n++){j[3]=target.clone();for(let i=2;i>=0;i--)j[i]=j[i+1].clone().add(j[i].clone().sub(j[i+1]).normalize().multiplyScalar(lengths[i]));j[0]=root.clone();for(let i=0;i<3;i++)j[i+1]=j[i].clone().add(j[i+1].clone().sub(j[i]).normalize().multiplyScalar(lengths[i]));if(j[3].distanceTo(target)<.002)break;}
 function align(obj,a,b,axis){const world=new THREE.Quaternion().setFromUnitVectors(axis,b.clone().sub(a).normalize()),parentQ=obj.parent.getWorldQuaternion(new THREE.Quaternion()).invert();obj.quaternion.copy(parentQ.multiply(world));obj.updateMatrixWorld(true);}
 align(upper,j[0],j[1],v(0,-1,0));align(lower,j[1],j[2],v(0,-1,0));align(racket,j[2],j[3],v(0,1,0));
}
function beginStroke(p,type,contact,visualImpulse=null,visualOutgoing=null,rallyProfile=null){const s=STROKES[type]||STROKES.clear;p.stroke=type;p.swingMode='contact';p.strokeDuration=s[0]*rallyStrokeDurationScale(rallyProfile);p.swing=p.strokeDuration;p.swingAge=0;p.contactPos=contact.clone();p.visualStrikeVector=visualImpulse;p.visualOutgoing=visualOutgoing;
 // Set the contact pose immediately so the racket and shuttle launch occur in the same render frame.
 animatePlayer(p,0);alignRacketAtContact(p,contact);
}
function freeSwing(p,type,power){
 const clip=STROKES[type]||STROKES.clear;p.stroke=type;p.swingMode='dry';p.strokeDuration=clip[0]+.15;p.swing=p.strokeDuration;p.swingAge=0;p.contactPos=null;p.visualStrikeVector=null;p.visualOutgoing=null;p.windFrom=p.lastPose?.slice()||neutral.slice();
 // A swing is animation-only until genuine contact, consumes modest energy.
 if(p===human){const cost=type==='smash'||type==='jumpSmash'||type==='backhandSmash'?.65:.25;if(network)setStamina(stamina-(cost>.3?1.5:.8));else if(['ready','flight'].includes(phase))changeLocalEnergy(p,-cost*.35);}
 animatePlayer(p,0);
}
function strokePreview(p){if(network?.role==='guest')return p.netPreview?.stroke||null;if(phase==='ready'&&serverActor()===p){
 if(p===human){if(activeCharge?.owner===swipeOwner){const g=activeCharge.serveIntent?.();if(g)return swipeServeShot(g.power,g.elevation,mode)==='drop'?'shortServe':'flickServe';}const smart=smartButtonFor(activeCharge?.owner);if(smart)return smart==='defend'?'shortServe':'flickServe';const type=activeCharge?.owner?.dataset?.mobileShot||activeCharge?.owner?.dataset?.shot||keyboardCharge?.type||gamepadInput?.charge?.type;if(mouseGesture&&!mouseGesture.dragged)return mouseGesture.button===0?'shortServe':'flickServe';if(type)return ['drop','net','backhand'].includes(type)?'shortServe':'flickServe';}
 return 'shortServe';}
 if(phase!=='flight'||!flight||flight.receiver!==p)return null;
 if(isRemoteActor(p)){const q=remoteControls.get(players.indexOf(p))?.shot;return q?(resolveActorSwipe(q.swipe,p,flight.plan.c,flight.plan.zone.x,remoteControls.get(players.indexOf(p))?.jumpUntil>clock,flight.plan.zone.z,false)?.technique||q.technique||q.shot):null;}
 if(p===human){const intent=queuedSwipeIntent||activeCharge?.swipeIntent?.();const special=trickPreparation(p,flight),preview=contextSwipe(intent);const requested=requestedDryTrick(intent);if(requested)return requested;if(special)return special.type;if(preview)return preview.technique; const smart=queuedSmartIntent?.flight===flight?queuedSmartIntent.action:smartButtonFor(activeCharge?.owner)||(keyboardCharge?.type==='auto'?'auto':null)||gamepadInput?.charge?.action;const smartPreview=contextSmart(smart,false,shotPower,!!(queuedSmartIntent?.controller||gamepadInput?.charge));if(smartPreview)return smartPreview.technique;if(queuedTechnique)return localContactTechnique(p,queued,queuedTechnique==='smash'&&jumpLeft>0?'jumpSmash':queuedTechnique,flight.plan.c);
  const type=activeCharge?.owner?.dataset?.mobileShot||activeCharge?.owner?.dataset?.shot||keyboardCharge?.type||(mouseGesture&&!mouseGesture.dragged?(mouseGesture.combo|| (mouseGesture.chord?'smash':mouseGesture.button===0?'backhand':'forehand')):null);
  if(type==='backhand')return 'backhand';
  if(type==='forehand'||type==='clear')return localContactTechnique(p,'clear',backhandPreference('clear',type),flight.plan.c);
  if(type==='smash')return localContactTechnique(p,'smash',backhandPreference('smash',jumpLeft>0&&!bhMode?'jumpSmash':'smash'),flight.plan.c);
  if(type==='drop')return localContactTechnique(p,'drop',backhandPreference('drop','drop'),flight.plan.c);
  if(type&&type!=='auto')return localContactTechnique(p,type,type,flight.plan.c);
  // The selected mode has a visible receiving posture when an eligible
  // ball is approaching the selected player's actual racket-side area.
  // This is a visual preview only, never a queued shot or granted reach.
  const remaining=flight.plan.t*flight.duration-flight.t;
  if(!network&&bhMode&&!jumpLeft&&!lungeLeft&&!diveLeft&&remaining<=.38&&remaining>=-.16&&Math.hypot(human.x-flight.plan.zone.x,human.z-flight.plan.zone.z)<=.85&&(flight.plan.c.x-human.x)*human.side<=.52)return 'backhand';
  return null;
 }const special=trickPreparation(p,flight);if(special)return special.type;const predicted=(!network&&highBackhandContact((flight.plan.c.x-p.x)*p.side,flight.plan.c.y)||flight.plan.c.y>2.3&&difficulty>=2)?'smash':flight.plan.c.y<1.1?'net':'clear';return localContactTechnique(p,predicted,predicted,flight.plan.c);
}
// Zero-GC scratch objects reused by plantFeet / poseServeHand every frame.
const _pfHip=new THREE.Vector3(),_pfKnee=new THREE.Vector3(),_pfAnkle=new THREE.Vector3(),_pfDir=new THREE.Vector3(),_pfDown=new THREE.Vector3(0,-1,0),_pfUp=new THREE.Vector3(0,1,0);
const _pfQ=new THREE.Quaternion(),_pfParentQ=new THREE.Quaternion(),_pfFootQ=new THREE.Quaternion();
function _alignLimbScratch(obj,a,b){_pfDir.subVectors(b,a).normalize();_pfQ.setFromUnitVectors(_pfDown,_pfDir);obj.parent.getWorldQuaternion(_pfParentQ);obj.quaternion.copy(_pfParentQ.invert().multiply(_pfQ));obj.updateMatrixWorld(true);}
// Keep weight-bearing feet on the court. Only the renderer consumes these
// targets; authoritative positions, collision and timing remain unchanged.
function plantFeet(p,dt,groundedStroke=false,compression=0){
 const yaw=p.root.rotation.y,x=p.root.position.x,z=p.root.position.z,speed=Math.hypot(p.vx,p.vz),serving=phase==='ready'&&serverActor()===p;
 // Maintain a smooth, upright athletic knee flex without per-frame vertical oscillation.
 const readyFlex=serving||groundedStroke?0:speed>.2?.012:.024;
 const targetBodyY=.88-readyFlex-(speed>.2?.020:0)-(groundedStroke?Math.min(.045,compression*.04):0);
 p.smoothBodyY=p.smoothBodyY==null?targetBodyY:THREE.MathUtils.lerp(p.smoothBodyY,targetBodyY,dt>0?1-Math.exp(-dt*10):1);
 if(p.body.position.y>p.smoothBodyY)p.body.position.y=p.smoothBodyY;
 p.footTargets??=[null,null];
 const split=visualSplitTargets(p.footTargets,p.splitVisual,{remaining:p.motion?.split||0,x,z,yaw,speed,ground:(p.pro ? .130 : .077),serving,swinging:groundedStroke});
 p.splitVisual=split.state;if(split.targets)p.body.position.y+=split.body;
 if(!p.pro){p.root.updateWorldMatrix(true,false);p.body.updateMatrixWorld(true);}
 const recovering=groundedStroke&&p.swingMode==='contact'&&p.swingAge>0;
 const order=athleticFootOrder({vx:p.vx,vz:p.vz,yaw,targets:p.footTargets,recovering});
 const pivotPreview=strokePreview(p),pivotBall=flight?.receiver===p?flight.plan?.c:null,pivotRemaining=flight?.receiver===p?flight.plan.t*flight.duration-flight.t:Infinity,pivotActive=!serving&&!p.motion?.jump&&!p.motion?.lunge&&!p.motion?.dive&&!p.motion?.split&&(p.swing>0&&['backhandSmash','backhandDrop'].includes(p.stroke)&&p.backhandPivot||['backhandSmash','backhandDrop'].includes(pivotPreview)&&pivotBall?.y>=1.65&&(pivotBall.x-p.x)*p.side<-.20);
 const pivot=sampleBackhandPivotFoot(p.footTargets,p.backhandPivot,{active:!!pivotActive,remaining:pivotRemaining,speed,x,z,yaw,dt,ground:p.pro?.130:.077});p.backhandPivot=pivot.state;
 for(const i of order){
  const leg=p.legs[i],side=i===0?-1:1;
  const target=split.targets?.[i]||pivot.targets?.[i]||(groundedStroke?visualStrokeFootTarget:visualFootTarget)(p.footTargets[i],{x,z,yaw,vx:p.vx,vz:p.vz,side,dt,phase:i*.5,ground:(p.pro ? .130 : .077),athletic:true,serving,split:p.motion?.split||0,lunge:p.motion?.lunge||0,otherFoot:p.footTargets[1-i],recovering,exhausted:!!p.motion?.exhausted});if(serviceStanceActive()&&requiredServiceActor(p)){
   const legal=serviceStancePosition(p,target.position.x,target.position.z,points[server],mode,false,.19);
   target.position.x=legal.x;target.position.z=legal.z;
  }
  p.footTargets[i]=target;
  // Native rigs consume the exact same target; the hidden legacy leg solve
  // contributes no visible pose or contact information.
  if(p.pro)continue;
  leg.g.getWorldPosition(_pfHip);const result=solveBentLeg(_pfHip,target.position,{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)});
  if(!result)continue;
  _pfKnee.set(result.knee.x,result.knee.y,result.knee.z);_pfAnkle.set(result.ankle.x,result.ankle.y,result.ankle.z);
  _alignLimbScratch(leg.g,_pfHip,_pfKnee);_alignLimbScratch(leg.elbow,_pfKnee,_pfAnkle);
  _pfFootQ.setFromAxisAngle(_pfUp,yaw+side*.10);
  leg.elbow.getWorldQuaternion(_pfParentQ);
  leg.foot.quaternion.copy(_pfParentQ.invert().multiply(_pfFootQ));
 }
}
function poseFor(p,dt){let mph=Math.hypot(p.vx,p.vz);p.walk+=dt*(3.8+mph*2.7);let stride=Math.min(mph/4.2,1)*.64,step=Math.sin(p.walk);const lateral=mph>.05?Math.min(1,Math.abs(p.vx)/mph):0,localX=clamp(p.vx*p.side/6.2,-1,1),localZ=clamp(p.vz*p.side/6.2,-1,1);
 const remote=isRemoteActor(p)?remoteControls.get(players.indexOf(p)):null;
 const jump=network?.role==='guest'?(p.netMotion?.jump||0):p===human?jumpLeft:remote?Math.max(0,remote.jumpUntil-clock):0;
 const manualSplit=network?.role==='guest'?(p.netMotion?.split||0):p===human?splitLeft:0;
 const dive=network?.role==='guest'?(p.netMotion?.dive||0):p===human?diveLeft:remote?Math.max(0,(remote.diveUntil||0)-clock):0;
 const manualLunge=network?.role==='guest'?(p.netMotion?.lunge||0):p===human?lungeLeft:remote?Math.max(0,remote.lungeUntil-clock):0;
 const auto=automaticVisualFootwork(p.visualAutomaticFootwork,{clock,dt,splitUntil:p.autoSplitUntil,lungeUntil:p.autoLungeUntil,impactHoldUntil:p.impactHoldUntil,eligible:!network&&phase==='flight'&&!exhausted(p),manual:jump>0||dive>0||manualLunge>0||manualSplit>0,swinging:p.swing>0});
 p.visualAutomaticFootwork=auto.state;
 const prep=trickPreparation(p,flight),split=Math.max(manualSplit,auto.split),lunge=prep?.type==='tweener'&&prep.at-flight.t<.21?0:Math.max(manualLunge,auto.lunge);
 p.motion={jump,split,dive,lunge,autoReach:network?.role==='guest'?p.netMotion?.autoReach||null:p===human&&(diveLeft>0||lungeLeft>0)?autoReachKind:remote&&remote.lungeUntil>clock?remote.autoReachKind:null,fatigue:network?0:localFatigueSeverity(energyOf(p)),exhausted:exhausted(p),breathPhase:clock+players.indexOf(p)*.41,...(p.recovery?{recovery:{elapsed:p.recovery.elapsed,side:p.recovery.side,walking:p.recovery.walking,station:p.recovery.station,stationYaw:p.recovery.stationYaw}}:{})};
 const intended=(phase==='ready'&&serverActor()===p)? .15: -localX*.18-localZ*.05+Math.sin(p.walk)*.028*stride;
 p.relativeYaw=network?.role==='guest'?(p.netMotion?.yaw??0):p.swing>0?(p.relativeYaw||0):THREE.MathUtils.lerp(p.relativeYaw||0,intended,1-Math.exp(-Math.max(dt,.001)*14));
 const airborne=jump>0?Math.sin((1-jump/.62)*Math.PI)*.57:0;
 const breathBob=(!jump&&!dive&&!lunge&&p.swing<=0)?Math.sin(clock*2.4+players.indexOf(p)*.9)*.008*(1-Math.min(mph/2,1)):0;
 p.root.position.set(network?.role==='guest'?(p.visualX??p.x):p.x,airborne,network?.role==='guest'?(p.visualZ??p.z):p.z);p.root.rotation.set(0,p.recovery?.yaw??p.face+p.relativeYaw,0);
 p.body.position.y=.90+Math.abs(step)*stride*.056+breathBob-(phase==='flight'&&mph<.12?.028:0);
 if(split>0&&mph>.20)p.body.position.y-=.045*Math.sin(Math.PI*split/.36);
 if(lunge>0)p.body.position.y-=.07*Math.sin(Math.PI*clamp(lunge/.62,0,1));
 p.shadow.position.set(p.root.position.x,.052,p.root.position.z);p.shadow.scale.set(1.18-airborne*.16,.85-airborne*.12,1);
 // Athletic ready position: keep the racket ahead at waist/chest level,
 // with forearm flexed rather than dragging it behind the moving player.
 const serving=phase==='ready'&&serverActor()===p;
 let stand=serving?[-.32-step*stride*.57,.42,0,-.65,0,2.65,0,-localX*.20,-.075+Math.min(mph,3)*.045,localX*.06,-.36+step*stride*.55,.22,.22]:[.40-step*stride*.20,.30,-.10,1.10,-.08,2.95,.10,-localX*.20,-.105+Math.min(mph,3)*.045,localX*.06,-.20+step*stride*.45,.29,.29];
 // The compatibility silhouette and software renderer share a restrained
 // idle sway. Do not affect native IK or any armed/contact pose.
 if(!p.pro&&p.swing<=0&&!serving&&!strokePreview(p)&&!jump&&!split&&!dive&&!lunge&&!p.recovery){const idle=(1-clamp(mph/.9,0,1)),t=clock+players.indexOf(p)*.74;stand=stand.slice();stand[8]+=.016*Math.sin(t*2.5)*idle;stand[9]+=.018*Math.sin(t*1.15+.5)*idle;stand[0]+=.025*Math.sin(t*1.38)*idle;stand[6]+=.02*Math.sin(t*1.6+.5)*idle;}
 let pose=stand;
 if(p.swing>0){const clip=STROKES[p.contactPos?.y<1.75&&['drop','backhandDrop'].includes(p.stroke)?'net':p.stroke]||STROKES.clear;
  if(p.swingMode==='dry'&&p.swingAge<.15){const q=p.swingAge/.15;pose=q<.55?lerpPose(p.windFrom||stand,clip[1],smooth(q/.55)):lerpPose(clip[1],clip[2],smooth((q-.55)/.45));}
  else{const age=p.swingAge-(p.swingMode==='dry'?.15:0),q=clamp(age/clip[0],0,1);pose=q<.45?lerpPose(clip[2],clip[3],smooth(q/.45)):lerpPose(clip[3],stand,smooth((q-.45)/.55));}
  if(!p.pro){const type=p.contactPos?.y<1.75&&['drop','backhandDrop'].includes(p.stroke)?'net':p.stroke;pose=kineticProxyPose(type,p.swingMode==='dry'?'dry':'post',clamp(p.swingAge/p.strokeDuration,0,1),p.swingMode==='dry'?p.windFrom||stand:stand,clip,p.strokeDuration)||pose;}
  p.swingAge+=dt;p.swing=Math.max(0,p.strokeDuration-p.swingAge);
 }else{
  let type=strokePreview(p);if(flight?.plan?.c?.y<1.75&&['drop','backhandDrop'].includes(type))type='net';if(type&&STROKES[type]){let weight=phase==='ready'?.62:network?.role==='guest'?clamp(1-(p.netPreview?.remaining??.46)/.46,0,1):clamp(1-(flight.plan.t*flight.duration-flight.t)/.46,0,1);pose=lerpPose(stand,STROKES[type][1],smooth(weight));if(!p.pro)pose=kineticProxyPose(type,'prep',weight,stand,STROKES[type],.46)||pose;}
 }
 if(dt>0&&p.lastPose){const alpha=1-Math.exp(-dt*24);pose=lerpPose(p.lastPose,pose,alpha);}
 const proxyStroke=p.swing>0?p.stroke:strokePreview(p);
 if(/^backhand/.test(proxyStroke||''))pose[7]=Math.abs(pose[7]);
 p.lastPose=pose.slice();const tiredPose=!renderer&&p.swing<=0&&phase==='flight'?(p.motion.exhausted?1:p.motion.fatigue*.55):0;p.body.rotation.set(pose[8]+tiredPose*(.28+.045*Math.sin(clock*7)),pose[7],pose[9]+(p.swing>0?0:-localX*.14));p.arms[1].g.rotation.set(pose[0],pose[2],pose[1]);p.arms[1].elbow.rotation.set(pose[3],0,pose[4]);p.racket.rotation.set(pose[6],0,pose[5]);
 p.arms[0].g.rotation.set(pose[10],0,-.32);p.arms[0].elbow.rotation.set(-.53,0,0);
 for(let i=0;i<2;i++){const sign=i===0?-1:1,compression=pose[11+i],lift=Math.max(0,-sign*step)*stride,shuffle=lateral*stride;
  const leading=localX*sign>0, lateralArc=shuffle*(leading?Math.max(0,step*sign):Math.max(0,-step*sign));
  const hipX=sign*step*stride*(1-.71*lateral)-.38*compression+(lunge>0&&i===1?-.36:0);
  p.legs[i].g.rotation.set(hipX,localX*.18,sign*.07+(p.swing>0?0:localX*.38+sign*lateralArc*.55));
  p.legs[i].elbow.rotation.set(Math.max(.10,compression+lift*.88+(jump>0?.20:0)),0,0);
  p.legs[i].foot.rotation.set(0,0,0);
 }
 if(renderer&&p.root.visible&&jump<=0&&dive<=0&&lunge<=0&&phase!=='menu')plantFeet(p,dt,p.swing>0,(pose[11]+pose[12])*.5);else{p.footTargets=null;p.splitVisual=null;}
 if(renderer&&p.root.visible&&!p.pro){p.root.updateWorldMatrix(true,false);p.body.updateMatrixWorld(true);const gazeAt=phase==='flight'||phase==='ready'?p.body.worldToLocal(shuttle.position.clone()).sub(v(0,.80,0)):v(0,0,-2);p.gaze=visualGazeAngles(gazeAt,p.gaze,dt);p.headPivot.rotation.set(p.gaze.pitch,p.gaze.yaw,0,'YXZ');}
 if(p.swing>0&&p.swingMode==='contact'&&p.swingAge<.045&&p.contactPos)alignRacketAtContact(p,p.contactPos);
 if(dive>0){const k=Math.sin((1-dive/.72)*Math.PI);p.body.rotation.x=Math.max(p.body.rotation.x,.95*k);p.body.position.y-=.38*k;}
}
function poseServeHand(p){
 if(p.pro)return;
 if(phase!=='ready'||serverActor()!==p||p.swing>0)return;
 p.root.updateWorldMatrix(true,false);p.body.updateMatrixWorld(true);const arm=p.arms[0];arm.g.getWorldPosition(_pfHip);const yaw=p.root.rotation.y;
 const q=visualServeArm(_pfHip,shuttle.position,{x:-Math.cos(yaw),y:-.65,z:Math.sin(yaw)});if(!q)return;
 _pfKnee.set(q.elbow.x,q.elbow.y,q.elbow.z);_pfAnkle.set(q.wrist.x,q.wrist.y,q.wrist.z);
 _alignLimbScratch(arm.g,_pfHip,_pfKnee);_alignLimbScratch(arm.elbow,_pfKnee,_pfAnkle);
}
// Read-only shot animation audit: fixed pose samples and exact contact samples
// before the shuttle launch; no normal mode work or control/physics changes.
const shotQAEnabled=new URLSearchParams(location.search).has('shotqa'),postureQAEnabled=new URLSearchParams(location.search).has('postureqa'),shotQARows=[];let postureQAStage=null;
function recordShotQA(p,dt){
 if(!shotQAEnabled||!p.pro||!p.root.visible)return;
 const slot=players.indexOf(p),preview=strokePreview(p),active=p.swing>0||!!preview||!!p.motion?.lunge||!!p.motion?.dive;
 if(!active&&p.shotQAActive!==true&&!(postureQAEnabled&&postureQAStage&&p===human))return;p.shotQAActive=active;
 const bone=n=>p.pro.bones[n].getWorldPosition(v()).toArray();
 const row={slot,tick:simulationTick,dt,postureStage:postureQAStage,phase,preview,remaining:flight?Math.max(0,flight.plan.t*flight.duration-flight.t):null,stroke:p.stroke,visualStroke:p.pro.visualStroke,swing:p.swing,swingAge:p.swingAge,swingMode:p.swingMode,root:[p.x,p.z],yaw:p.root.rotation.y,velocity:[p.vx,p.vz],motion:{...p.motion},footTargets:p.footTargets?.map(f=>f?{swing:f.swing,position:[f.position.x,f.position.y,f.position.z]}:null)??null,contact:p.contactPos?.toArray()??null,impact:p.pro.impact??null,
  bones:Object.fromEntries(['Hips','Spine','Chest','Neck','Head','RightUpperArm','RightLowerArm','RightHand','LeftUpperArm','LeftLowerArm','LeftHand','LeftUpperLeg','LeftLowerLeg','LeftFoot','RightUpperLeg','RightLowerLeg','RightFoot'].map(n=>[n,bone(n)])),racket:p.pro.racket.localToWorld(v(0,.63,0)).toArray(),reach:p.pro.reachVisual??null,whip:p.pro.whip??null,ribbon:p.whipRibbon?{visible:p.whipRibbon.mesh.visible,count:p.whipRibbon.state?.samples?.length??0,head:p.whipRibbon.head.toArray(),last:p.whipRibbon.state?.samples?.at(-1)?.tip??null}:null,pose:getReplayVisual()};
 shotQARows.push(row);if(shotQARows.length>2400)shotQARows.shift();
}
// Sound-only observations of real renderer foot contacts. No work or state
// allocation when the court audio listener is absent; no simulation changes.
function emitAthleteFootstep(p,dt){
 if(!arenaListeners.get('footstep')?.size||!renderer||paused||network||!['ready','flight'].includes(phase)){if(p.audioStepState)p.audioStepState=null;return;}
 if(!(dt>0))return;
 const feet=p.footTargets,mask=feet?((feet[0]?.swing?1:0)|(feet[1]?.swing?2:0)):0,m=p.motion||{},lead=!!p.pro?.reachVisual?.leadAnchor;
 const slot=players.indexOf(p),old=p.audioStepState;
 if(!old||old.id!==matchId){p.audioStepState={id:matchId,mask,hasFeet:!!feet,jump:m.jump>0,split:m.split>0,lead,last:-Infinity};return;}
 const speed=Math.hypot(p.vx,p.vz),priorSpeed=Math.hypot(p.previousVX||0,p.previousVZ||0),planted=old.hasFeet&&feet?(old.mask&~mask):0,hardBrake=priorSpeed>=3.2&&priorSpeed-speed>=1.6&&(planted||speed<.4);
 let kind=old.jump&&!(m.jump>0)?'landing':lead&&!old.lead?'lunge':old.split&&!(m.split>0)&&feet?'split':hardBrake?'brake':planted?'step':null;
 if(kind&&clock-old.last>=.085){old.last=clock;arenaEmit('footstep',{matchId,slot,side:p.side===1?0:1,kind,speed:kind==='brake'?priorSpeed:speed,foot:kind==='step'?(planted&1?'left':'right'):'both'});}
 old.mask=mask;old.hasFeet=!!feet;old.jump=m.jump>0;old.split=m.split>0;old.lead=lead;
}
// Presentation-only match reaction: one compact non-racket salute or
// a bowed head, after the existing rig solver. Bone lengths/positions,
// grip, root, planted feet and all authoritative motion are untouched.
function paintMatchReaction(p){
 if(phase!=='ending'||network||reducedMotion()||slowRemaining||decisiveHighlight)return;
 const w=endReactionEnvelope(pointTimer),winner=p.side===(gamesWon[0]>gamesWon[1]?1:-1);
 if(w<=0)return;
 if(p.pro){
  const b=p.pro.bones,head=b.Head;if(!head)return;
  if(!winner){head.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.26*w,0,0)));p.root.updateMatrixWorld(true);return;}
  const upper=b.LeftUpperArm,lower=b.LeftLowerArm,hand=b.LeftHand;if(!upper||!lower||!hand)return;
  p.root.updateMatrixWorld(true);const q=p.root.getWorldQuaternion(new THREE.Quaternion()),right=v(1,0,0).applyQuaternion(q),forward=v(0,0,-1).applyQuaternion(q);
  const aim=(joint,child,direction)=>{
   const now=child.getWorldPosition(v()).sub(joint.getWorldPosition(v())).normalize(),dst=direction.clone().normalize();if(now.lengthSq()<.1||dst.lengthSq()<.1)return;
   const turn=new THREE.Quaternion().setFromUnitVectors(now,dst),world=joint.getWorldQuaternion(new THREE.Quaternion()),parentInv=joint.parent.getWorldQuaternion(new THREE.Quaternion()).invert();
   joint.quaternion.copy(parentInv.multiply(turn.multiply(world)));joint.updateMatrixWorld(true);
  };
  const sideDir=right.clone().negate().multiplyScalar(.24).addScaledVector(forward,.14);sideDir.y=-.14;
  const oldDir=lower.getWorldPosition(v()).sub(upper.getWorldPosition(v()));
  aim(upper,lower,oldDir.lerp(sideDir,w));
  const palmDir=forward.clone().multiplyScalar(.13).addScaledVector(right,-.035);palmDir.y=.30+.04*Math.sin((1.6-pointTimer)*12);
  aim(lower,hand,hand.getWorldPosition(v()).sub(lower.getWorldPosition(v())).lerp(palmDir,w));
  // Relax the racket hand down at the hip while the free hand acknowledges
  // the crowd. Retain the original wrist-to-racket socket and grip.
  const ru=b.RightUpperArm,rl=b.RightLowerArm,rh=b.RightHand;
  if(ru&&rl&&rh){const down=right.clone().multiplyScalar(.17).addScaledVector(forward,.04);down.y=-.24;
   aim(ru,rl,rl.getWorldPosition(v()).sub(ru.getWorldPosition(v())).lerp(down,w));
   const carry=right.clone().multiplyScalar(.07).addScaledVector(forward,.16);carry.y=-.22;
   aim(rl,rh,rh.getWorldPosition(v()).sub(rl.getWorldPosition(v())).lerp(carry,w));
  }
  p.root.updateMatrixWorld(true);
 }else if(winner){p.arms[0].g.rotation.x=THREE.MathUtils.lerp(p.arms[0].g.rotation.x,-.72,w);p.arms[0].elbow.rotation.x=THREE.MathUtils.lerp(p.arms[0].elbow.rotation.x,-1.45,w);}else p.headPivot.rotation.x+=.22*w;
}
function animatePlayer(p,dt){
 const intent=p===human?(queuedSwipeIntent||activeCharge?.swipeIntent?.()):null;
 if(p.pro&&proUpdate&&phase==='flight'&&flight?.receiver===p)prepareTrick(p,flight,!!intent?.trickRequested||p===human&&armedTrickFlight===flight,p===human?(intent?.requestedTrickType||(armedTrickFlight===flight?armedTrickType:null)):null);
 poseFor(p,dt);poseServeHand(p);if(p.pro&&proUpdate){
 const preview=strokePreview(p),special=isTrickStroke(preview)?trickPreparation(p,flight):null,incoming=phase==='flight'&&flight?.plan?.c&&flight.receiver===p&&!!preview;
 const plannedContact=special?.ball||(incoming?flight.plan.c:null),remaining=flight?Math.max(0,((special?.at??flight.plan.t*flight.duration)-flight.t)/(flight.rate||1)):null;
 // Blend the static planned contact and the approaching live shuttle
 // continuously; switching abruptly at eligibility would create a snap.
 const liveT=incoming?clamp((.22-remaining)/.14,0,1):0;
 const previewContact=special?special.ball.clone():incoming?v(plannedContact.x,plannedContact.y,plannedContact.z).lerp(shuttle.position,liveT*liveT*(3-2*liveT)):null;
 const serving=phase==='ready'&&serverActor()===p,charge=serving&&p===human?(activeCharge||keyboardCharge||gamepadInput?.charge||(mouseGesture&&!mouseGesture.dragged?mouseGesture:null)):null;
 const serveCharge=charge?Math.max(0,(performance.now()-charge.started)/1000):0;
 const opponent=players.filter(q=>q.root.visible&&q.side!==p.side).reduce((best,q)=>!best||Math.hypot(q.x-p.x,q.z-p.z)<Math.hypot(best.x-p.x,best.z-p.z)?q:best,null);
 const animate=retargetedModelId(p.pro)?uploadedFemaleModule.updateRetargetedAthlete:p.pro.mixamo?mixamoModule.updateMixamoAthlete:proUpdate;
 animate(p.pro,p,dt,{phase,serving,serveCharge,preview,remaining,shuttle:shuttle.position,opponent:opponent?v(opponent.x,1.55,opponent.z):null,plannedContact,previewContact,actionTarget:phase==='flight'&&flight?.plan?.zone&&(flight.receiver===p||p===human&&flight.from===1)?flight.plan.zone:null});
 const progress=p.pro.whip?.progress,active=renderer&&!webglContextLost&&!broadcastLock&&p.root.visible&&phase!=='menu'&&Number.isFinite(progress)&&progress>=.35&&progress<=.60;
 if(active&&!p.whipRibbon&&createRacketRibbon)p.whipRibbon=createRacketRibbon(scene);
 if(p.whipRibbon)updateRacketRibbon(p.whipRibbon,p.pro.racket,progress,dt,active,camera,p.pro.visualStroke);
 }else if(p.whipRibbon)clearRacketRibbon(p.whipRibbon);paintMatchReaction(p);emitAthleteFootstep(p,dt);if(gaitQAEnabled&&p===human&&dt>0)recordGaitQA('tick',performance.now());if(shotQAEnabled)recordShotQA(p,dt);}
function refreshContactMarker(f,paint=false){
 if(!f||phase!=='flight'){markerFeedbackState='hidden';return;}
 const t=clamp(f.t/f.duration,0,1),valid=legalLanding(f),zone=f.plan.zone,receiver=f.receiver;
 const special=trainingTrick(),prep=special?trickPreparation(human,f):null;
 const eligible=valid&&f.from===1&&inContactWindow(human,f,shuttle.position,t)&&(!special||prep?.type===special&&clock-prep.started>=.105&&trickFor(human,f,shuttle.position,true,true,f.t,special)===special);
 const feedback=markerFeedback({legal:valid,incoming:f.from===1,selected:!wrongServiceReceiver(f,human)&&(receiver===human||!!queued),inside:atMarker(human,f),eligible,recovering:eligible&&!strokeReady(human),remaining:f.plan.t*f.duration-f.t});
 markerFeedbackState=feedback.state;marker.material.color.setHex(feedback.color);markerFill.material.color.setHex(feedback.color);
 marker.visible=markerFill.visible=true;marker.position.set(valid?zone.x:f.b.x,.053,valid?zone.z:f.b.z);markerFill.position.set(marker.position.x,.051,marker.position.z);
 // Subtle visual pulse on the actual contact window, without changing ring radius.
 paintContactTarget(feedback.state,f.plan.t*f.duration-f.t,f.plan.c?.y);
 if(paint&&f.from===1){const name=feedback.state;
  // The shot meter must never retain a previous green HIT NOW cue after
  // the contact window has closed. Active power charging keeps its own meter.
  if(!queued||name==='late'||name==='out'){
   const status={other:['COVER','Partner covers the shuttle'],out:['OUT','Leave the shuttle'],move:['MOVE','Reach the contact ring'],wait:['WAIT','Hold position until HIT NOW'],reach:['ADJUST REACH','Wait for a reachable contact'],recover:['RECOVER','Racket cooldown'],late:['TOO LATE','Recover for the next shot']}[name];
   if(status)meter(status[0],shotPower,shuttle.position.y,status[1]);
  }
  if(name==='other'){hud(wrongServiceReceiver(f,human)?'PARTNER RECEIVES SERVE':'PARTNER COVERING','Cover the open half');if(!queued)message(wrongServiceReceiver(f,human)?'PARTNER RECEIVES SERVE • avoid contact':'PARTNER • cover the open court');}else if(name==='out'){hud('OUT • LEAVE IT','Do not hit');if(!queued)message('OUT • leave the shuttle');}else if(name==='move'){hud('MOVE TO RING','Reach the yellow contact zone');if(!queued)message('MOVE • reach the ring');}else if(name==='wait'){hud('IN POSITION',special?'Hold now • swipe on green':'Blue ring • wait for the shuttle');if(!queued)message(special?'HOLD NOW • swipe when the ring turns green':'WAIT • inside the ring');}else if(name==='late'){hud('TOO LATE','Red ring • recover');if(!queued)message('TOO LATE • recover');}else if(name==='recover'){hud('RECOVER','Racket cooldown • reset stance');if(!queued)message('RECOVER • racket cooldown');}else if(name==='reach'){hud('ADJUST REACH','Wait until the ring turns green');if(!queued)message('ADJUST REACH • wait for HIT NOW');}else if(name==='hit'&&special){hud('TRICK NOW!','Swipe now • release the trick');if(!queued){message('TRICK NOW • '+strokeNames[special]);meter('TRICK NOW',shotPower,shuttle.position.y,'Release your armed swipe');}}else if(name==='hit'){hud('HIT NOW!','Green ring • valid contact');if(!queued){message(shuttle.position.y<1.8?'HIT NOW • clear or drop':'HIT NOW • contact in reach');meter('HIT NOW',shotPower,shuttle.position.y,shuttle.position.y<1.8?'Low shuttle: lift or clear':'High contact: smash opportunity');}}}
}
// A contact-transition tick must not discard a held local direction.
function moveManual(dt){
 let dx=joyX+gamepadX+(moveKeys.has('right')?1:0)-(moveKeys.has('left')?1:0),dz=joyZ+gamepadZ+(moveKeys.has('down')?1:0)-(moveKeys.has('up')?1:0);
 if(Math.hypot(dx,dz)>.08){cancelAutoReach();const sx=dx,sz=dz;dx=sx*Math.cos(actualYaw)+sz*Math.sin(actualYaw);dz=sz*Math.cos(actualYaw)-sx*Math.sin(actualYaw);manualUntil=clock+.40;if(network)setStamina(stamina-dt*(isSprinting()?10:3));let n=Math.hypot(dx,dz),beforeX=human.x,beforeZ=human.z;drive(human,human.x+dx/n*10,human.z+dz/n*10,dt,(lungeLeft>0?9:isSprinting()?8.2:splitLeft>0?6.6:5.6)*(network?(.65+.35*stamina/100):fatigueSpeed(human))*Math.min(1,n),true);lessonManualMove(Math.hypot(human.x-beforeX,human.z-beforeZ));return true;}
 return false;
}
// Actual assisted movement and interception planning share the same
 // speed/reaction policy. No snap or expanded contact radius is involved.
function moveAssisted(dt){
 if(onlineMenuOpen||!assist||clock<manualUntil||phase!=='flight'||!flight)return false;
 if(flight.from===1){
  const c=flight.plan.c;
  if(mode==='doubles'&&flight.receiver===partner&&!queued){const b=coverPosition(human,partner,c,flight.shot==='clear');drive(human,b.x,b.z,dt,4.2*(network?1:fatigueSpeed(human)));}
  else if(legalLanding(flight)&&flight.t>=assistReaction()*(flight.rate||1))drive(human,flight.plan.zone.x,flight.plan.zone.z,dt,(assistSpeed()+(splitLeft>0?1.2:0))*(network?1:fatigueSpeed(human)));
  else return false;
 }else if(mode==='doubles'){const b=(flight.sendBase||pairBase(0,flight.shot!=='clear')).get(human);drive(human,b.x,b.z,dt,4.0*(network?1:fatigueSpeed(human)));}
 else drive(human,clamp(flight.a.x*.24,-.65,.65),3.6,dt,3.7*(network?1:fatigueSpeed(human)));
 return true;
}
let deferPlayerAnimation=false;
function update(dt){
 if(paused)return;
 if(network?.role==='host'&&!networkConnected)return;
 sprintLeft=Math.max(0,sprintLeft-dt);sprintCooldown=Math.max(0,sprintCooldown-dt);splitLeft=Math.max(0,splitLeft-dt);splitCooldown=Math.max(0,splitCooldown-dt);$('sprint').classList.toggle('active',isSprinting());if(joySprintBurstOwned&&sprintLeft<=0){joySprintBurstOwned=false;paintJoystickSprint();}syncSplitFeedback();
 clock+=dt;simulationTick++;if(!['menu','result'].includes(phase))elapsedGame+=dt;if(phase==='recovery'&&tickRecovery(dt))return;if(network)setStamina(stamina+dt*(phase==='flight'?2.0:8));else localEnergyTick(dt);const wasJumping=jumpLeft>0;jumpLeft=Math.max(0,jumpLeft-dt);if(wasJumping&&jumpLeft===0)syncTouchLabels();lungeLeft=Math.max(0,lungeLeft-dt);lungeCooldown=Math.max(0,lungeCooldown-dt);diveLeft=Math.max(0,diveLeft-dt);diveCooldown=Math.max(0,diveCooldown-dt);if(!lungeLeft&&!diveLeft)autoReachFlight=autoReachKind=null;for(const p of players){p.previousVX=p.vx;p.previousVZ=p.vz;p.vx=p.vz=0;}
 if(paused)return;
 if(phase==='ready'){
  enforceServiceDeliveryPartners();
  if(mode!=='practice'){
   serviceWait=Math.min(SERVICE_LIMIT_SECONDS,serviceWait+dt);
   if(serviceWait+1e-7>=SERVICE_LIMIT_SECONDS){finishPoint(1-server,'SERVICE TIMEOUT');return;}
   paintServiceClock();
  }
  if(!humanServing()&&!isRemoteActor(serverActor())&&guidedLesson?.step!==0){pointTimer-=dt;if(pointTimer<=0){if(mode==='practice')launchDrillFeed();else launch(server,gameRandom()>.5?'drop':'clear',true,serverActor());}}
 }else if(['point','ending','nextgame','interval'].includes(phase)){pointTimer-=dt;if(pointTimer<=0){if(phase==='ending')endMatch();else{if(phase==='nextgame'){gameNumber++;points=[0,0];intervalTaken=false;courtEnd=1-courtEnd;rightServer=[human,cpu];if(network)setStamina(100);for(const c of remoteControls.values())c.energy=100;}ready();}}}
 if(phase==='flight'&&flight){
 let f=flight; f.t+=dt*(f.rate||1);
 if(!network&&mode!=='practice'&&!f.crossedNet&&!f.serve&&['drop','drive'].includes(f.shot)){
  const cross=f.netCross||(f.netCross=netCrossing(f));
  if(cross&&f.t>=cross.t*f.duration){
   const altered=tryTapeGraze(f,tapeRandom,cross);
   if(altered){
    Object.assign(f,altered);f.b=v(altered.b.x,altered.b.y,altered.b.z);f.crossedNet=true;f.netCross=netCrossing(f);f.plan=interceptPlan(f.receiver,f);f.reaction=Math.max(f.reaction,f.t+.10);
    if(f.receiver===human){finishBufferedTrickAttempt();queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;}
    arenaEmit('netCord',{matchId,side:f.from,shot:f.shot,rebound:f.tapeGraze.rebound,contact:f.tapeGraze.contact,landing:altered.b});message('NET CORD • watch the dribble');
   }
  }
 }
 let t=clamp(f.t/f.duration,0,1);
 const pos=sample(f,t),d=velocityAtPosition(f,t);shuttle.position.copy(pos);appendTrail(pos);const vel=v(d.x,d.y,d.z);if(t>.018&&Math.floor(clock*10)!==f.lastSpeedFrame){f.lastSpeedFrame=Math.floor(clock*10);const rate=f.rate||1,kmh=3.6*vel.length()*rate;paintShuttleTelemetry({kmh,elapsed:f.t/rate,duration:f.duration/rate});}if(vel.lengthSq()>1e-8){const desired=new THREE.Quaternion().setFromUnitVectors(v(0,1,0),vel.normalize());if(f.tapeGraze&&f.t>=f.tapeGraze.contactTime){const age=f.t-f.tapeGraze.contactTime,wobble=.44*Math.exp(-age*8)*Math.sin(age*28);desired.multiply(new THREE.Quaternion().setFromAxisAngle(v(0,0,1),wobble));}if(f.spinNet){const wobble=spinNetWobble(f.t);desired.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(wobble.pitch,wobble.roll,0)));}shuttle.quaternion.slerp(desired,1-Math.exp(-dt*(f.spinNet?38:f.shot==='net'?10:22)));}birdShadow.position.set(pos.x,.052,pos.z);
 if(netCollision(f,t)){finishPoint(1-f.from,'NET FAULT');meter('NET FAULT',shotPower,null,f.serve&&f.from===0?'Underpowered serve • use more power':f.from===0&&f.swipePower!=null&&f.swipePower<.34?'Too little power • shuttle hit the net':'Low contact or flat trajectory');return;}
 const inBounds=legalLanding(f);
 // Select a genuine reach before the existing close-contact posture cue,
 // so the same incoming shuttle never pays for two kinds of lunge.
 if(inBounds&&!moveKeys.size&&Math.hypot(joyX+gamepadX,joyZ+gamepadZ)<=.08)maybeAutoReach();
 if(!network&&mode!=='practice'&&inBounds&&f.receiver){
  const r=f.receiver,remaining=f.plan.t*f.duration-f.t,wide=Math.abs(f.plan.c.x)>1.75&&f.plan.c.y<1.65&&(f.plan.c.z-r.z)*r.side<.32,low=f.plan.c.y<1.28;
  if((r!==human||autoReachEnabled&&assist&&!f.autoReachStarted)&&(wide||low)&&remaining<=.30&&remaining>=-.14&&Math.hypot(r.x-f.plan.zone.x,r.z-f.plan.zone.z)<1.15&&energyOf(r)>=5&&!exhausted(r)&&!(r===human&&(jumpLeft||lungeLeft||diveLeft))&&!f.autoLungeStarted){r.autoLungeUntil=clock+.34;f.autoLungeStarted=true;const load=Math.hypot(r.x-f.plan.zone.x,r.z-f.plan.zone.z);changeLocalEnergy(r,-localActionCost('lunge')*(.22+.30*clamp(load/1.15,0,1)));}
 }
 refreshContactMarker(f);
 if(mode==='practice'&&f.from===0){
   if(t>=1){const reason=inBounds?'Drill return':landingFaultReason(f);showActualLanding(inBounds,reason,pos);arenaEmit('shuttleLand',{reason,side:f.from});finishPoint(inBounds?0:1,reason);return;}
 }else{
   const receiving=1-f.from,receiver=f.receiver,cfg=skillFor(receiver),contact=f.plan.c;
   if(mode==='doubles'){
     recoverPair(f.from,f,dt);
     const cover=other(receiver,receiving),attack=f.shot==='clear';
     if(cover!==human&&!isRemoteActor(cover)){const b=coverPosition(cover,receiver,contact,attack);drive(cover,b.x,b.z,dt,aiCoverSpeed(cover));}
     if(receiving===0)setFormation(attack?'ATTACK ROTATION':'SIDE BY SIDE');
   }else if(f.from===1&&!isRemoteActor(cpu)){drive(cpu,clamp(f.a.x*.26,-.70,.70),-(styleFor(cpu)?.recovery??3.55),dt,skillFor(cpu).speed*.68);}
   if(receiver!==human&&!isRemoteActor(receiver)&&f.t>=f.reaction&&inBounds)drive(receiver,f.plan.zone.x,f.plan.zone.z,dt,cfg.speed);
   const humanCanTake=receiving===0&&queued&&inContactWindow(human,f,pos,t);
   if(receiver!==human&&!isRemoteActor(receiver)&&inBounds&&!f.missed&&!humanCanTake&&(network||strokeReady(receiver))&&inContactWindow(receiver,f,pos,t)&&!awaitingTrick(receiver,f)){
     let choice=tacticalShot(receiver,receiving,pos);const save=trickReturn(receiver,f,pos,false,choice.shot);
     if(save){const w=mode==='doubles'?2.55:2.15,x=save.type==='fakeSmashDrop'?clamp(pos.x,-2.05,2.05):(pos.x>=0?-1:1)*w,depth=save.type==='fakeSmashDrop'?1.30:save.type==='reverseSlice'?1.95:save.shot==='drop'?1.55:5.65,z=-receiver.side*depth,duration=save.shot==='drop'?tuneTouchDuration(pos,v(x,.035,z),isDeceptiveTrick(save.type)?1.73:1.77,.55,1.75):1.90;choice={shot:save.shot,x,z,duration};}
     launch(receiving,choice.shot,false,receiver,1,.58,choice,save?.type);
     // Launch and choose the new flight first, preserving the existing contact
     // physics and AI decisions. Advance only the held local manual movement
     // once, then paint the new flight cue and the moved athlete in this tick.
     if(!network&&mode!=='practice'&&phase==='flight'&&(moveManual(dt)||moveAssisted(dt))){refreshContactMarker(flight,true);if(!deferPlayerAnimation)animatePlayer(human,dt);}
     return;
   }

 }
 if(t>=1){const reason=inBounds?'Shuttle lands in':landingFaultReason(f);showActualLanding(inBounds,reason,pos);arenaEmit('shuttleLand',{reason,side:f.from});finishPoint(inBounds?f.from:1-f.from,reason);if(!inBounds)meter(reason,shotPower,null,reason==='NET FAULT'?'Shuttle did not cross the net':reason==='SERVICE FAULT'?(f.serve&&f.from===0&&Math.abs(pos.z)<1.98-.022?'Too little power • before short service line':f.serve&&f.from===0&&Math.abs(pos.z)>(mode==='doubles'?5.94:6.70)+.022?'Too much power • beyond back service line':'Serve from your box into the diagonal target'):'Too much power or missed aim');return;}
 }
 if(phase==='flight'||phase==='ready'){
 const manuallyMoving=moveManual(dt);
 if(!manuallyMoving)maybeAutoReach();
 if(manuallyMoving){}
 else if(lungeLeft>0&&flight&&flight.from===1&&(!autoReachFlight||autoReachFlight===flight)&&(network||!wrongServiceReceiver(flight,human))){const c=flight.plan.zone;drive(human,c.x,c.z,dt,(autoReachKind==='dive'?REACH_SPEED.dive:REACH_SPEED.lunge)*(network?1:fatigueSpeed(human)));}
 else moveAssisted(dt);
 if(phase==='ready'&&humanServing())positionBird();
 if(phase==='flight'&&flight.from===1){if(queued){if(!tryHumanHit()&&(!legalLanding(flight)||flight.t-flight.plan.t*flight.duration>.24))finishBufferedTrickAttempt();}else if(!flight.autoReachStarted&&!flight.trickAutoDenied&&!flight.manualTrickAttempt&&!swipeMode?.isTrickArmed?.()&&armedTrickFlight!==flight&&strokeReady(human)&&legalLanding(flight)&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration)){const save=trickReturn(human,flight,shuttle.position);if(save){const h=shuttle.position.y,done=launch(0,save.shot,false,human,.80,.58,null,save.type,null,true);if(done!==false)meter('TRICK SHOT',.58,h,'Emergency return • high stamina cost');}}}
 }
 if(mode==='doubles'&&phase==='flight'){
 for(const side of [0,1]){const [a,b]=team(side);const d=Math.hypot(a.x-b.x,a.z-b.z);if(d<.78){const p=a===human?b:flight?.receiver===b?a:b,q=p===a?b:a;if(p===flight?.receiver||isRemoteActor(p))continue;const dx=p.x-q.x,dz=p.z-q.z;
  // Cover/recovery already spent part of this tick's AI movement budget.
  // Separation uses only the remaining distance; velocity is the total move.
  const vx=p.vx,vz=p.vz,remaining=Math.max(0,skillFor(p).speed-Math.hypot(vx,vz));
  if(remaining>0){drive(p,p.x+(Math.abs(dx)<.1?(p===b?1:-1):dx)*1.5,p.z+dz*1.5,dt,Math.min(2.4,remaining));p.vx+=vx;p.vz+=vz;}}}
 }
 if(network?.role==='host')stepRemoteActors(dt);if(phase==='flight'&&flight)refreshContactMarker(flight,true);if(!deferPlayerAnimation)for(const p of players)if(p.root.visible)animatePlayer(p,dt);
 if(phase==='flight'&&decisiveCapture&&!decisiveCapture.live)captureDecisiveFrame();
}

// Canvas compatibility renderer uses the same world coordinates, perspective camera,
// pose rig, shuttle motion and game logic as the WebGL renderer.
let ctx=renderer?null:canvas.getContext('2d');let backgroundCanvas=null,backgroundKey='';
const project=(x,y,z)=>{let p=v(x,y,z).project(camera);return [(p.x+1)*canvas.width*.5,(1-p.y)*canvas.height*.5];};
const W=(o,x=0,y=0,z=0)=>{let p=v(x,y,z);o.localToWorld(p);return [p.x,p.y,p.z];};
const P=a=>project(...a);
function poly(a,fill,stroke,width=1){if(!a.length)return;ctx.beginPath();for(let i=0;i<a.length;i++){i?ctx.lineTo(...a[i]):ctx.moveTo(...a[i]);}ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke();}}
function surface(x0,x1,z0,z1,y=0,fill,stroke,width){poly([[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1]].map(P),fill,stroke,width);}
function line(a,b,color,width){ctx.beginPath();ctx.moveTo(...P(a));ctx.lineTo(...P(b));ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.stroke();}
function circle(p,r,c){ctx.beginPath();ctx.arc(p[0],p[1],Math.max(.7,r),0,Math.PI*2);ctx.fillStyle=c;ctx.fill();}
function scaleAt(x,y,z){return Math.max(2,Math.hypot(...(()=>{let a=project(x,y,z),b=project(x,y+1,z);return [a[0]-b[0],a[1]-b[1]]})()));}
function ellipseAt(x,z,rx,rz,color){let vertices=[];for(let i=0;i<32;i++){let a=i/32*Math.PI*2;vertices.push(project(x+Math.cos(a)*rx,.035,z+Math.sin(a)*rz));}poly(vertices,color);}
// Same prop positions in Lite or temporary recovery view. Static silhouettes
// are painted into the cached court backdrop; no extra per-frame work.
function drawLiteCourtside(){
 for(const [kind,x,z,yaw,index] of originalCourtsideLayout){
  const c=Math.cos(yaw),s=Math.sin(yaw),rise=kind==='crate'?(index||0):0,at=(a,b,d)=>[x+c*a+s*d,b+rise,z-s*a+c*d],sz=scaleAt(x,.5,z),w=Math.max(1,sz*.025);
  const rect=(a,b,d,dx,dy,dz,color,top=color)=>{
   const q=(i,j,k)=>at(a+i*dx,b+j*dy,d+k*dz);
   poly([q(-.5,0,.5),q(.5,0,.5),q(.5,1,.5),q(-.5,1,.5)].map(P),color);
   poly([q(-.5,0,-.5),q(-.5,0,.5),q(-.5,1,.5),q(-.5,1,-.5)].map(P),color);
   poly([q(-.5,1,-.5),q(.5,1,-.5),q(.5,1,.5),q(-.5,1,.5)].map(P),top);
  };
  ellipseAt(x,z,.35,.30,'#09212b55');
  if(kind==='judge'){
   const role=index===2?'service':index===5?'technical':'line',attire=originalCourtsideUniforms?.[role],uniform=attire?.lite||({service:'#894557',technical:'#727e85',line:'#78b4ce'}[role]);
   rect(0,.44,0,.45,.07,.42,'#173449','#294b60');rect(0,.51,-.19,.44,.44,.06,'#253b4d');
   for(const k of [-1,1]){line(at(k*.19,.04,.16),at(k*.19,.46,.16),'#91a7b0',w);line(at(k*.19,.04,-.16),at(k*.19,.86,-.16),'#91a7b0',w);line(at(k*.10,.51,.02),at(k*.10,.47,.31),'#172837',sz*.14);line(at(k*.10,.47,.31),at(k*.10,.07,.35),'#172837',sz*.11);}
   line(at(0,.53,0),at(0,.92,0),uniform,sz*.33);circle(P(at(0,1.07,0)),sz*.105,index===1?'#825b44':'#c99274');circle(P(at(0,1.14,-.01)),sz*.089,role==='line'?'#263b55':'#382b28');if(role==='line')line(at(-.075,1.13,.045),at(.075,1.13,.045),'#263b55',Math.max(1,sz*.04));
   for(const k of [-1,1]){line(at(k*.16,.88,0),at(k*.19,.64,.12),uniform,sz*.10);line(at(k*.19,.64,.12),at(k*.12,.53,.29),uniform,sz*.085);}
  }else if(kind==='desk'){
   for(const a of [-.32,.32])for(const d of [-.17,.17])line(at(a,.03,d),at(a,.69,d),'#8395a3',w);
   rect(0,.66,0,.76,.06,.46,'#1a2836','#3f5968');rect(-.09,.73,.01,.30,.025,.23,'#344450');rect(-.09,.75,-.09,.30,.23,.025,'#5d9cad','#90bdcb');
  }else if(kind==='station'){
   rect(0,.015,0,.56,.42,.88,'#1e3449','#152733');rect(0,.425,0,.59,.035,.90,'#152733');
  }else if(kind==='serviceTable'){
   rect(0,.71,0,.72,.035,.30,'#152733');for(const a of [-.32,.32])line(at(a,.02,0),at(a,.71,0),'#91a7b0',w);
  }else if(kind==='crate'){
   rect(0,.03,0,.52,.23,.38,'#315d78','#142e42');
   for(const a of [-.15,0,.15])for(const d of [-.075,.075]){line(at(a,.23,d),at(a,.36,d),'#b1d9e3',Math.max(2,sz*.079));circle(P(at(a,.37,d)),sz*.032,'#ecf4eb');}
  }else if(kind==='cooler'){
   rect(0,.04,0,.54,.39,.39,'#3a789a','#76b3c6');rect(0,.43,0,.57,.065,.42,'#d5e4e5');
  }else if(kind==='kit'){
   line(at(-.34,.19,0),at(.34,.19,0),'#314752',sz*.31);line(at(-.22,.30,0),at(.22,.30,0),'#152733',sz*.045);
   for(const k of [-1,1])line(at(.32,.16,k*.07),at(.65,.19,k*.07),'#192c34',sz*.045);
  }
 }
}
function drawSoftware(){
 const w=canvas.width,h=canvas.height;if(!w||!h)return;
 const cacheKey=activeVenue+'|'+w+'x'+h+'|'+cameraMode+'|'+camera.position.x.toFixed(2)+'|'+camera.position.y.toFixed(2)+'|'+camera.position.z.toFixed(2)+'|'+cameraLook.x.toFixed(2)+'|'+cameraLook.z.toFixed(2);
 if(!backgroundCanvas||backgroundKey!==cacheKey){
  if(!backgroundCanvas)backgroundCanvas=document.createElement('canvas');if(backgroundCanvas.width!==w)backgroundCanvas.width=w;if(backgroundCanvas.height!==h)backgroundCanvas.height=h;backgroundKey=cacheKey;
  const targetCtx=ctx;ctx=backgroundCanvas.getContext('2d');try{
  const venue=stadiumModule?.STADIUMS[activeVenue];
  if(venue){
   // Explicit compatibility mode also gets a different physical backdrop:
   // projected stands, portals, roof beams and windows rather than a tint.
   const hex=c=>'#'+c.toString(16).padStart(6,'0'),wall=hex(venue.wall),frame=hex(venue.structure),glow=hex(venue.light),seat=hex(venue.seat),back=venue.backZ;
   ctx.fillStyle=hex(venue.background);ctx.fillRect(0,0,w,h);surface(-15,15,-18,18,-.06,hex(venue.wall));
   const quad=(x0,y0,x1,y1,z,c)=>poly([[x0,y0,z],[x1,y0,z],[x1,y1,z],[x0,y1,z]].map(P),c);
   if(venue.roof)quad(-14,0,14,venue.roof,back-.15,wall);
   if(activeVenue==='alpine'||activeVenue==='coast'){
    surface(-40,40,-48,-13,-.25,activeVenue==='alpine'?'#6ca5b1':'#55b6ca');
    for(let x=-16;x<=16;x+=3){if(activeVenue==='alpine'){poly([[x-3,0,-28],[x,7+(x%5),-31],[x+3.8,0,-28]].map(P),'#607e88');line([x,0,-16.5],[x,2.6,-16.5],'#796557',2);poly([[x-1,1,-16.5],[x,3.5,-16.5],[x+1,1,-16.5]].map(P),'#426e57');}else{line([x,0,-16.0],[x+.3,3.7,-16.0],'#917251',3);for(const a of [-1,1])line([x+.3,3.7,-16.0],[x+.3+a*1.35,3.1,-15.7],'#517f58',3);}}
   }
   if(activeVenue==='delhi'||activeVenue==='tokyo'){
    const led=activeVenue==='tokyo'?'#ee6471':'#e8b96a';
    quad(-13,3.50,13,4.15,back+.08,activeVenue==='tokyo'?'#451930':'#17283a');line([-13,4.15,back+.1],[13,4.15,back+.1],led,3);
    for(let x=-12;x<12;x+=2.8){quad(x,5.7,x+2.5,8.0,back+.01,'#293244');line([x,5.7,back+.04],[x+2.45,7.96,back+.04],frame,2);}
    quad(-1.9,0,1.9,2.6,-10.32,'#111b28');line([-2.0,2.7,-10.31],[2.0,2.7,-10.31],led,3);
   }else if(activeVenue==='seoul'){
    quad(-13,3.2,13,4.15,back+.04,'#192638');for(let x=-12;x<12;x+=2.4)quad(x,3.4,x+2.2,3.99,back+.1,'#4c7da4');
    line([-13,4.2,back+.11],[13,4.2,back+.11],glow,3);
   }else if(activeVenue==='jakarta')for(let x=-12;x<13;x+=3.8){quad(x,5.6,x+2.8,8.1,back+.02,'#263d38');line([x,7.9,back+.03],[x+2.8,7.9,back+.03],glow,2);}
   if(['malaysia','birmingham','copenhagen','hangzhou'].includes(activeVenue)){
    const nordic=activeVenue==='copenhagen',british=activeVenue==='birmingham';
    quad(-1.85,0,1.85,2.62,-10.34,'#111c28');line([-2.0,2.78,-10.32],[2.0,2.78,-10.32],glow,3);
    for(let x=-11;x<=11;x+=3.3){if(nordic||british){quad(x-1.3,6.15,x+1.3,8.35,back+.04,nordic?'#82aabb':'#26394a');for(let k=0;k<3;k++)line([x-1.3,6.55+k*.8,back+.06],[x+1.3,6.55+k*.8,back+.06],frame,2);}else{line([x-1.3,7.1,back+.04],[x,9.1,back+.04],frame,4);line([x,9.1,back+.04],[x+1.3,7.1,back+.04],glow,3);}}
   }
   function liteStand(side,rows,base=0,start=venue.sideStart,from=-9.4,to=9.4){
    for(let r=rows-1;r>=0;r--){const x=side*(start+r*venue.pitch),y=base+.28+r*venue.rise;
     poly([[x,y,from],[x+side*venue.pitch,y,from],[x+side*venue.pitch,y,to],[x,y,to]].map(P),frame,'#384b55',1);
     for(let z=from+.25,n=0;z<to-.4;z+=.74,n++){if(n%12===5)continue;
      poly([[x+side*.12,y+.15,z],[x+side*.66,y+.15,z],[x+side*.66,y+.47,z+.54],[x+side*.12,y+.47,z+.54]].map(P),seat);
      if((n*31+r*19)%100<venue.occupancy*100){const a=[x+side*.43,y+.53,z+.28],b=[a[0],a[1]+.18,a[2]];line([a[0],a[1]-.22,a[2]],a,['#7e98a7','#9c7471','#709184'][n%3],Math.max(1.4,scaleAt(...a)*.19));circle(P(b),Math.max(1,scaleAt(...b)*.075),'#b79b86');}
     }
    }
   }
   // Far stand visible directly behind the net in the default and TV views.
   for(let r=venue.rows-1;r>=0;r--){const z=-venue.endStart-r*venue.pitch,y=.30+r*venue.rise;
    for(let x=-10;x<10;x+=.72){if((['delhi','tokyo','malaysia','birmingham','copenhagen','hangzhou'].includes(activeVenue))&&Math.abs(x)<2.6)continue;
     quad(x,y,x+.63,y+.38,z,seat);if((Math.round((x+10)*100)+r*19)%100<venue.occupancy*100){const a=[x+.28,y+.59,z+.12],b=[a[0],a[1]+.18,a[2]];line([a[0],a[1]-.22,a[2]],a,['#778b9b','#9a8280','#6c8b78'][r%3],Math.max(1.5,scaleAt(...a)*.18));circle(P(b),Math.max(1,scaleAt(...b)*.075),'#c19e84');}}
   }
   for(const side of [-1,1]){
    if(activeVenue==='seoul')liteStand(side,3,4.8,venue.sideStart+2.9,-10,10);
    if(activeVenue==='tokyo'){liteStand(side,3,4.6,12.1,-11,11);liteStand(side,6,0,venue.sideStart,-9.4,9.4);}
    else if(activeVenue==='delhi'){liteStand(side,4,3.6,10.65,-10,10);liteStand(side,5,0,venue.sideStart,-9,-.9);liteStand(side,5,0,venue.sideStart,.9,9);}
    else liteStand(side,venue.rows);
    for(let z=-11;z<12;z+=3.1){
     if(activeVenue==='delhi'||activeVenue==='tokyo')line([side*13,9.6,z],[0,venue.roof,z],frame,3);
     else if(activeVenue==='jakarta')line([side*12,10,z],[0,12,z],frame,3);
     else if(activeVenue==='seoul')line([side*9,9.4,z],[side*8,9.4,z+2.8],glow,3);
     else if(activeVenue==='copenhagen'){line([side*13,9.1,z],[side*6,11.6,z],frame,3);line([side*6,11.6,z],[0,9.5,z],frame,3);}
     else if(['malaysia','birmingham','hangzhou'].includes(activeVenue)){line([side*14,9,z],[side*7,venue.roof-1.2,z],frame,3);line([side*7,venue.roof-1.2,z],[0,venue.roof,z],frame,3);}

    }
   }
   const y=venue.signY;quad(-5.1,y-.53,5.1,y+.53,back+.25,'#102431');const cp=project(0,y,back+.27);ctx.fillStyle=venueTheme.accent;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='900 '+Math.max(8,scaleAt(0,y,back)*.48)+'px system-ui';ctx.fillText(venueTheme.city.toUpperCase()+' · '+venueTheme.name.toUpperCase(),...cp);
  }else{
  const gradient=ctx.createLinearGradient(0,0,0,h);gradient.addColorStop(0,'#071522');gradient.addColorStop(.42,'#172f43');gradient.addColorStop(1,'#0b2936');ctx.fillStyle=gradient;ctx.fillRect(0,0,w,h);
  surface(-14,14,-13,15,-.09,'#183447');
  // Tiered arena seating, ceiling trusses, tunnel, broadcast floodlights.
  const wall=ctx.createLinearGradient(0,0,0,h*.48);wall.addColorStop(0,'#081624');wall.addColorStop(1,'#27465a');
  poly([[-13,0,-12.7],[13,0,-12.7],[13,8,-12.7],[-13,8,-12.7]].map(P),wall,'#3e596b',1.7);
  for(let x=-12;x<=12;x+=3){line([x,0,-12.65],[x,8,-12.65],'#253d50',4);line([x+.10,0,-12.64],[x+.10,8,-12.64],'#43657a88',1);}
  line([-12,5.25,-12.5],[12,5.25,-12.5],'#76fba777',2);
  line([-12,2.0,-12.5],[12,2.0,-12.5],'#3cc8dfaa',3);
  poly([[-2.2,0,-12.53],[2.2,0,-12.53],[2.2,1.98,-12.53],[-2.2,1.98,-12.53]].map(P),'#081520','#62899a',2);
  for(let i=0;i<5;i++){let x=-1.8+i*.9;line([x,0,-12.52],[x,1.95,-12.52],'#203d49',1);}
  let signPts=[[-5.7,4.35,-12.5],[5.7,4.35,-12.5],[5.7,2.60,-12.5],[-5.7,2.60,-12.5]].map(P);poly(signPts,'#081a29','#6b9aa9',1.4);
  line([-5.6,4.27,-12.49],[5.6,4.27,-12.49],'#aaf17a',2);
  let center=project(0,3.55,-12.45),sp=Math.max(9,scaleAt(0,3,-12.5)*.51);ctx.fillStyle='#c9fc8b';ctx.font='900 '+sp+'px system-ui';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(venueTheme?venueTheme.city.toUpperCase()+' • LITE':'ONLYBADMINTON ARENA',center[0],center[1]);
  const sub=project(0,2.95,-12.45);ctx.fillStyle='#a5d0da';ctx.font='700 '+Math.max(venueTheme?9:7,sp*.37)+'px system-ui';ctx.fillText(venueTheme?(venueTheme.city+' · '+venueTheme.name).toUpperCase():'CENTRE COURT  /  NIGHT SESSION',sub[0],sub[1]);
  // Stadium lights: soft light spill plus bright fixtures, baked into backdrop.
  for(let side of [-1,1])for(let n=0;n<5;n++){
   const lp=project(side*5.2,6.6,-10+n*4.4);const radius=Math.max(12,scaleAt(side*5.2,6.6,-10+n*4.4)*1.1);const glow=ctx.createRadialGradient(lp[0],lp[1],1,lp[0],lp[1],radius);glow.addColorStop(0,'#e7ffff80');glow.addColorStop(.32,'#b3efff3b');glow.addColorStop(1,'#94d9ff00');ctx.fillStyle=glow;ctx.fillRect(lp[0]-radius,lp[1]-radius,radius*2,radius*2);
   line([side*4.5,6.6,-10+n*4.4],[side*5.9,6.6,-10+n*4.4],'#ecffff',2.4);
  }
  for(let side of [-1,1]){
   for(let j=4;j>=0;j--){let x=side*(6.2+j*.9),baseY=j*.48;
    poly([[x,baseY,-9],[x+side*.9,baseY,-9],[x+side*.9,baseY,9],[x,baseY,9]].map(P),j%2?'#203344':'#1a2c3b','#3e5867',1);
    line([x,baseY+.02,-9],[x,baseY+.02,9],'#5b7c8b80',1.1);
    for(let n=0;n<23;n++){if(n===10||n===11)continue;let z=-8.55+n*.77;let palette=['#27546c','#346b70','#253f57','#3b5365'];const c=palette[(n+j)%4];
     poly([[x+side*.13,baseY+.15,z],[x+side*.76,baseY+.15,z],[x+side*.76,baseY+.15,z+.58],[x+side*.13,baseY+.15,z+.58]].map(P),c,'#0b223180',.6);
     poly([[x+side*.76,baseY+.15,z],[x+side*.76,baseY+.48,z],[x+side*.76,baseY+.48,z+.58],[x+side*.76,baseY+.15,z+.58]].map(P),'#213e4e','#51728655',.5);
     if((n*5+j*7+Math.round(side+1))%5!==0){let a=[x+side*.43,baseY+.43,z+.29],head=[a[0],a[1]+.22,a[2]],bodyColor=['#45647b','#78586b','#527c75','#66758a','#334b63'][(n+j)%5];line([a[0],a[1]-.17,a[2]],a,bodyColor,Math.max(1.7,scaleAt(...a)*.20));circle(P(head),Math.max(1.1,scaleAt(...head)*.083),'#bc9d88');}
    }
   }
   for(let z=-8;z<=8;z+=2.6){line([side*5.98,.22,z],[side*5.98,1.02,z],'#829fad',2);}
   line([side*5.98,1.02,-8.7],[side*5.98,1.02,8.7],'#9fb5bd88',2);
   poly([[side*5.79,0,-8.6],[side*5.79,0,8.6],[side*5.79,.45,8.6],[side*5.79,.45,-8.6]].map(P),'#0b2433','#385867',1.2);
   line([side*5.77,.46,-8.6],[side*5.77,.46,8.6],'#80f8a5',2);
   line([side*5.80,.2,-8.6],[side*5.80,.2,8.6],'#38c8e0',1.6);
  }
  }
  surface(-5.76,5.76,-8.55,8.55,0,'#0b4054','#46798a',1.7);
  const cgrad=ctx.createLinearGradient(0,project(0,0,-6.7)[1],0,project(0,0,6.7)[1]);const matColor=stadiumMatColors[activeVenue];if(matColor!==undefined){const c=new THREE.Color(matColor);cgrad.addColorStop(0,'#'+c.clone().multiplyScalar(.85).getHexString());cgrad.addColorStop(.52,'#'+c.clone().multiplyScalar(1.15).getHexString());cgrad.addColorStop(1,'#'+c.getHexString());}else{cgrad.addColorStop(0,'#1b7769');cgrad.addColorStop(.52,'#0c8b73');cgrad.addColorStop(1,'#0a6b63');}
  surface(-3.05,3.05,-6.7,6.7,.02,cgrad);
  for(let z=-6.6;z<6.7;z+=.4)line([-3.04,.025,z],[3.04,.025,z],'#e3ffde0b',.65);
  // Tournament court markings.
  for(let x of [-3.05,-2.59,2.59,3.05])line([x,.038,-6.7],[x,.038,6.7],'#effaf2',2);
  for(let z of [-6.7,-5.94,-1.98,1.98,5.94,6.7])line([-3.05,.038,z],[3.05,.038,z],'#effaf2',2);
  line([0,.038,-1.98],[0,.038,-6.7],'#effaf2',2);line([0,.038,1.98],[0,.038,6.7],'#effaf2',2);
  // Court number on surround (not playing lines).
  let courtTag=project(-3.65,.04,5.75);ctx.fillStyle='#83d2d7';ctx.font='900 '+Math.max(8,scaleAt(-3.65,0,5.75)*.26)+'px system-ui';ctx.fillText('01',courtTag[0],courtTag[1]);drawLiteCourtside();
  }finally{ctx=targetCtx;}
 }
 ctx.drawImage(backgroundCanvas,0,0);
 // Compatibility keeps the technical benches visible after Skip rather than
 // trying to animate an unsupported native skinned entrance.
 if(!network&&mode!=='practice'&&phase!=='menu')for(const side of [1,-1]){
  const x=-side*3.91,z=side*4.57,c=side===1?'#17636a':'#a36b28',sz=scaleAt(x,.6,z);
  ellipseAt(x,z,.30,.32,'#09192155');surface(x-.20,x+.20,z-.20,z+.20,.44,'#1e394a');line([x-side*.19,.04,z-.18],[x-side*.19,.44,z-.18],'#8399a4',Math.max(1,sz*.025));line([x-side*.19,.04,z+.18],[x-side*.19,.82,z+.18],'#8399a4',Math.max(1,sz*.025));
  line([x,.5,z],[x,.89,z],c,Math.max(3,sz*.35));circle(P([x,1.07,z]),sz*.12,'#bd8e6c');circle(P([x,1.13,z]),sz*.095,'#343639');for(const a of [-.10,.10]){line([x,.53,z+a],[x+side*.32,.44,z+a],'#172c39',sz*.13);line([x+side*.32,.44,z+a],[x+side*.37,.10,z+a],'#223744',sz*.12);}
  line([x,.17,side*4.87],[x,.17,side*5.65],side===1?'#355646':'#594049',Math.max(3,sz*.28));line([x,.32,side*5.09],[x,.32,side*5.36],'#132331',Math.max(1,sz*.04));
 }
 for(const [o,c] of [[serviceOrigin,'#85dfff13'],[serviceZone,'#85dfff33']])if(o.visible){const x=o.position.x,z=o.position.z,w=o.scale.x*.5,d=o.scale.y*.5;surface(x-w,x+w,z-d,z+d,o.position.y,c);}
 const drawCourtRing=(obj,r,color)=>{const a=[];for(let i=0;i<64;i++){const t=i/64*Math.PI*2;a.push(project(obj.position.x+r*Math.cos(t),obj.position.y,obj.position.z+r*Math.sin(t)));}ctx.beginPath();a.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();ctx.strokeStyle=color;ctx.lineWidth=3;ctx.stroke();};
 if(serverRing.visible)drawCourtRing(serverRing,.49,'#9deaff');
 if(landingRing.visible){const color='#'+landingRing.material.color.getHexString();drawCourtRing(landingRing,.37,color);ellipseAt(landingRing.position.x,landingRing.position.z,.075,.075,color);}
 for(let p of players.filter(p=>p.root.visible))ellipseAt(p.x,p.z,.52,.33,'#0c262b72');
 if(marker.visible&&contactMarkerVisible()){const color=guestMarkerColor&&network?.role==='guest'?guestMarkerColor:'#'+marker.material.color.getHexString();ellipseAt(marker.position.x,marker.position.z,.60,.60,color+'44');const a=[];for(let i=0;i<=32;i++){let t=i/32*Math.PI*2;a.push(project(marker.position.x+.60*Math.cos(t),.046,marker.position.z+.60*Math.sin(t)));}poly(a,null,color,3.4);if(markerCenter.visible){const x=marker.position.x,z=marker.position.z;ellipseAt(x,z,.085,.085,'#f4fcff');if(markerSweep.visible&&markerTimingFraction>0){const arc=[];for(let i=0;i<=Math.ceil(32*markerTimingFraction);i++){const t=Math.PI/2+i/32*Math.PI*2;arc.push(project(marker.position.x+.425*Math.cos(t),.052,marker.position.z+.425*Math.sin(t)));}ctx.beginPath();arc.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.strokeStyle='#f4fcff';ctx.lineWidth=1.8;ctx.stroke();}}}
 ellipseAt(shuttle.position.x,shuttle.position.z,.10,.10,'#132b21aa');
 for(const p of players.filter(p=>p.root.visible))p.root.updateMatrixWorld(true);
 function drawPlayer(p,shirt,skin){
   const b=p.body,sc=scaleAt(p.x,1,p.z);skin=p.cosmeticSkin||skin;
   // Anatomical shading and jersey panel styling on the same articulated pose rig.
   const shade=(a,b,c0,c1)=>{const a2=P(a),b2=P(b);let g=ctx.createLinearGradient(a2[0]-sc*.15,a2[1],b2[0]+sc*.15,b2[1]);g.addColorStop(0,c0);g.addColorStop(1,c1);return g;};
   for(let l of p.legs){const hip=W(l.g),knee=W(l.elbow),ankle=W(l.elbow,0,-.42,0),calf=W(l.elbow,0,-.26,0);
    line(hip,knee,'#111f2a',sc*.23);line(hip,knee,p.cosmeticShorts||'#263543',sc*.18);
    line(knee,calf,shade(knee,calf,skin,'#875d49'),sc*.14);line(calf,ankle,'#c6d9db',sc*.125);line(calf,ankle,'#edf6f1',sc*.092);
    const foot=W(l.elbow,0,-.42,-.135);line(ankle,foot,'#101c24',sc*.19);line(ankle,foot,p.cosmeticShoe||'#eff5ee',sc*.145);
   }
   const shoulders=[W(b,-.23,.56,0),W(b,.23,.56,0)],waist=[W(b,-.18,.11,0),W(b,.18,.11,0)];
   const bodyPoly=[shoulders[0],shoulders[1],W(b,.205,.28,0),waist[1],waist[0],W(b,-.205,.28,0)].map(P);
   const shirtGrad=ctx.createLinearGradient(bodyPoly[0][0],bodyPoly[0][1],bodyPoly[2][0],bodyPoly[2][1]+sc*.3);shirtGrad.addColorStop(0,shirt);shirtGrad.addColorStop(1,p.side===1?'#318f74':'#a94147');poly(bodyPoly,shirtGrad,'#10252b',1);
   // Subtle athletic contrast panels and sleeve piping.
   poly([W(b,-.23,.56,0),W(b,-.145,.53,0),W(b,-.11,.12,0),W(b,-.18,.11,0)].map(P),'#16333e55');
   poly([W(b,.23,.56,0),W(b,.145,.53,0),W(b,.11,.12,0),W(b,.18,.11,0)].map(P),'#16333e55');
   line(W(b,-.15,.52,0),W(b,-.03,.52,0),'#e7fff0aa',Math.max(1,sc*.024));
   const num=P(W(b,0,.33,0));ctx.font='900 '+Math.max(7,sc*.17)+'px system-ui';ctx.textAlign='center';ctx.fillStyle=p.side===1?'#18342d':'#fff1de';ctx.fillText(p===human?'07':p===partner?'11':p===cpu?'18':'23',num[0],num[1]);
   for(let l of p.arms){const a=W(l.g),e=W(l.elbow),hand=W(l.elbow,0,-.26,0);
    line(a,e,'#162b36',sc*.17);line(a,e,shirtGrad,sc*.135);line(e,hand,shade(e,hand,skin,'#91644e'),sc*.108);circle(P(e),sc*.055,skin);circle(P(hand),sc*.052,skin);}
   const neckA=W(b,0,.60,0),neckB=W(b,0,.71,0);line(neckA,neckB,skin,sc*.12);
   const head=W(b,0,.805,0),hp2=P(head);let hg=ctx.createRadialGradient(hp2[0]-sc*.037,hp2[1]-sc*.035,1,hp2[0],hp2[1],sc*.16);hg.addColorStop(0,skin);hg.addColorStop(1,'#79503e');circle(hp2,sc*.148,hg);
   let ha=P(W(b,0,.867,.02));circle(ha,sc*.119,p.cosmeticHair||'#1a202b');circle(P(W(b,-.055,.865,.02)),sc*.061,p.cosmeticHair||'#27313e');
   if(p.side<0){for(let q of [-1,1])circle(P(W(b,q*.043,.80,-.12)),Math.max(.7,sc*.012),'#19232c');}
   // Graphite racket and visible string lattice.
   const arm=p.arms[1],hand=W(arm.elbow,0,-.24,0),tip=W(p.racket,0,.63,0),rp=P(tip),hp=P(hand);line(hand,tip,'#b5dce1',Math.max(1,sc*.031));ctx.save();ctx.translate(...rp);ctx.rotate(Math.atan2(rp[1]-hp[1],rp[0]-hp[0])+Math.PI/2);ctx.beginPath();ctx.ellipse(0,0,sc*.12,sc*.17,0,0,Math.PI*2);ctx.fillStyle='#a3cad82b';ctx.fill();ctx.strokeStyle=p.cosmeticRacket||'#e2f5e8';ctx.lineWidth=Math.max(1,sc*.035);ctx.stroke();ctx.clip();ctx.strokeStyle='#e3f7f577';ctx.lineWidth=.55;for(let i=-3;i<=3;i++){ctx.beginPath();ctx.moveTo(i*sc*.033,-sc*.17);ctx.lineTo(i*sc*.033,sc*.17);ctx.stroke();ctx.beginPath();ctx.moveTo(-sc*.12,i*sc*.041);ctx.lineTo(sc*.12,i*sc*.041);ctx.stroke();}ctx.restore();
   const label=project(p.x,2.14,p.z);ctx.fillStyle='#101e29dd';const w=Math.max(40,Math.min(110,p.label.length*6.5+12));ctx.fillRect(label[0]-w/2,label[1]-9,w,18);ctx.textAlign='center';ctx.font='bold 11px system-ui';ctx.fillStyle='#fff';ctx.fillText(p.label,label[0],label[1],w-8);
 }
 drawPlayer(cpu,'#df775f','#bd805b');if(mode==='doubles')drawPlayer(cpu2,'#ee9869','#c38963');
 // Net over the far player, under the near player.
 poly([[-3.13,.73,0],[3.13,.73,0],[3.13,1.53,0],[-3.13,1.53,0]].map(P),'#c3d5d52d');
 for(let x=-3.1;x<3.12;x+=.15)line([x,.73,0],[x,1.50,0],'#c3d5d555',.65);
 for(let y=.73;y<1.53;y+=.10)line([-3.12,y,0],[3.12,y,0],'#c3d5d555',.65);
 line([-3.18,1.53,0],[3.18,1.53,0],'#f2f7f8',3);for(let x of [-3.18,3.18])line([x,0,0],[x,1.60,0],'#9fb5bd',3);
 if(mode==='doubles')drawPlayer(partner,'#6ed6b3','#bd805b');drawPlayer(human,human.cosmeticColor||'#b3ec62','#d29a6d');
 if(phase==='flight'&&shuttleTrail.length>1){for(let i=1;i<shuttleTrail.length;i++){const a=shuttleTrail[i-1],b=shuttleTrail[i];line([a.x,a.y,a.z],[b.x,b.y,b.z],(flight?.backhandSmash?'rgba(170,237,255,':'rgba(205,249,235,')+(.12+.48*i/shuttleTrail.length)+')',flight?.backhandSmash?2.2:1.5);}}
 const ball=shuttle.position,ballP=project(ball.x,ball.y,ball.z),sc=scaleAt(ball.x,ball.y,ball.z);const growth=ed.shuttleScale/.56;let tip=ball.clone().add(v(0,-.21*growth,0).applyQuaternion(shuttle.quaternion)),tailP=project(tip.x,tip.y,tip.z);let dx=tailP[0]-ballP[0],dy=tailP[1]-ballP[1],len=Math.hypot(dx,dy)||1;let r=Math.max(3,sc*.12)*growth;poly([ballP,[tailP[0]-dy/len*r,tailP[1]+dx/len*r],[tailP[0]+dy/len*r,tailP[1]-dx/len*r]],'#fafde9','#a8b5b5',1);circle(ballP,Math.max(2,sc*.055)*growth,'#f8f1dc');
}

function syncOrientation(){if(!mobileUI)return;const forced=new URLSearchParams(location.search).get('mobile')==='landscape';const landscape=forced||(!document.body.classList.contains('mobile-preview')&&(window.innerWidth||0)>(window.innerHeight||0));document.body.classList.toggle('mobile-landscape',landscape);}
// A screen-edge fit alone is not enough on compact touch screens: the
// incoming contact ring must stay above the actual shot-heading controls.
// Pitch is render-only; do not alter cameraLook/viewTilt/zoom or marker world.
let compactMarkerPitch=0,compactMarkerBounds=null,compactMarkerBoundsAt=-Infinity;
function compactMarkerHeadingNdc(){
 const now=performance.now(),w=window.innerWidth,h=window.innerHeight;
 if(!compactMarkerBounds||compactMarkerBounds.w!==w||compactMarkerBounds.h!==h||now-compactMarkerBoundsAt>120){
  const heading=document.querySelector('.shot-heading'),r=heading?.getBoundingClientRect(),stageRect=stage.getBoundingClientRect();
  compactMarkerBoundsAt=now;
  const safe=r&&r.height>0&&stageRect.height>0?r.top-12-stageRect.top:null;
  compactMarkerBounds={w,h,ndc:safe!==null&&safe>0&&safe<stageRect.height?1-2*safe/stageRect.height:null};
 }
 return compactMarkerBounds.ndc;
}
function applyCompactMarkerPitch(trackIncoming,elapsed,snap){
 const compact=mobileUI&&cameraMode==='action'&&cameraZoom<=1.02&&typeof window!=='undefined'&&window.innerWidth<=360&&window.innerHeight>window.innerWidth&&!document.body.classList.contains('mobile-landscape');
 if(!compact){compactMarkerPitch=0;compactMarkerBounds=null;return;}
 let required=0;
 if(trackIncoming){
  const safeNdc=compactMarkerHeadingNdc(),ring=camera.worldToLocal(marker.position.clone());
  if(safeNdc!==null&&ring.z<-.25){
   // Projection y = tan(view angle)/tan(vertical FOV/2). Rotate the camera
   // down just enough to lift the marker above the measured clear boundary.
   const targetAngle=Math.atan(safeNdc*Math.tan(camera.fov*Math.PI/360)),ringAngle=Math.atan2(ring.y,-ring.z);
   required=clamp(targetAngle-ringAngle+.004,0,Math.PI/9);
  }
 }
 // Honor the clearance immediately; ease only the surplus correction away
 // as the marker rises or the rally finishes. This avoids both a one-frame
 // obstruction and a delayed camera snap; explicit zoom/mode resets above.
 compactMarkerPitch=snap?required:Math.max(required,THREE.MathUtils.lerp(compactMarkerPitch,required,1-Math.exp(-elapsed*8)));
 if(compactMarkerPitch<.0001)compactMarkerPitch=0;
 if(compactMarkerPitch){camera.rotateX(-compactMarkerPitch);camera.updateMatrixWorld();}
}
// The close desktop action view has to make space for the full predicted
// target, not merely its center. Use a temporary camera-axis retreat: local
// x/y stay unchanged while depth increases, so the ground ring is guaranteed
// a usable inset even for a sudden deep feed behind the athlete. The extra
// offset is removed before the next base interpolation (no accumulating drift).
const markerCameraOffset=new THREE.Vector3(),broadcastCameraOffset=new THREE.Vector3();let markerCameraRetreat=0,broadcastCameraRetreat=0;
function protectActionMarker(active,elapsed,snap,eligible,safeX=.76){
 if(!eligible){markerCameraRetreat=0;return;}
 let required=0;
 if(active){
  const tanV=Math.tan(camera.fov*Math.PI/360),safeY=.76,r=HIT_ZONE_RADIUS+.035;
  for(const x of [-r,r])for(const z of [-r,r]){
   const p=camera.worldToLocal(v(marker.position.x+x,.055,marker.position.z+z));
   required=Math.max(required,Math.abs(p.x)/(tanV*camera.aspect*safeX)+p.z,Math.abs(p.y)/(tanV*safeY)+p.z,.25+p.z);
  }
 }
 // Safety is immediate; release it smoothly as the player moves into the
 // contact zone or the flight finishes. Explicit manual camera override wins.
 markerCameraRetreat=snap?required:Math.max(required,markerCameraRetreat*Math.exp(-elapsed*4));
 if(markerCameraRetreat<.001)markerCameraRetreat=0;
 if(markerCameraRetreat){markerCameraOffset.set(0,0,markerCameraRetreat).applyQuaternion(camera.quaternion);camera.position.add(markerCameraOffset);camera.updateMatrixWorld();}
}
function updateCamera(dt,snap=false){
 camAccumulator+=dt;if(!renderer&&!snap&&camAccumulator<.085)return;
 const elapsed=snap?.16:Math.max(.001,camAccumulator);camAccumulator=0;
 camera.position.sub(markerCameraOffset).sub(broadcastCameraOffset);markerCameraOffset.set(0,0,0);broadcastCameraOffset.set(0,0,0);
 const narrow=camera.aspect<.95,wide=mobileUI&&camera.aspect>1.3,d=(narrow?Math.max(1.02,(mode==='doubles'?.84:.75)/camera.aspect):1)*(wide?1.10:1);
 const presets={behind:{y:3.75,z:9.65,yaw:0,follow:.78,look:1.35},action:{y:3.94,z:12.60,yaw:0,follow:.49,look:.89},tv:{y:8.8,z:16.5,yaw:-Math.PI/2,follow:0},high:{y:18.5,z:4.4,yaw:0,follow:0,look:.3},free:{y:8.4,z:14.9,yaw:-.66,follow:.15}};
 const preset=presets[cameraMode]||presets.behind;
 const compactDoubles=mobileUI&&narrow&&mode==='doubles'&&cameraMode==='action';
 const desktopAction=cameraMode==='action'&&!mobileUI&&!narrow&&mode!=='doubles';
 const follow=phase==='menu'?0:mode==='doubles'&&cameraMode==='action'?(compactDoubles?.88:preset.follow*.47):(narrow&&mode==='doubles'?preset.follow*.56:desktopAction?.86:cameraMode==='action'&&!narrow&&!wide?.72:preset.follow);
 const trackIncoming=phase==='flight'&&flight?.from===1&&marker.visible&&cameraMode==='action'&&cameraZoom<=1.02;
 const orbitEnabled=cameraMode==='action'&&phase!=='menu'&&Math.abs(viewYaw)<.01&&Math.abs(viewTilt)<.01&&cameraZoom<=1.02;
 const orbitGoal=actionOrbitGoal({x:human.x,z:human.z,vx:human.vx,targetX:trackIncoming?marker.position.x:null,enabled:orbitEnabled,narrow,wide,doubles:mode==='doubles'});
 actionOrbit=orbitEnabled?advanceActionOrbit(actionOrbit,orbitGoal*(desktopAction?.62:1),elapsed,snap):0;
 const theta=preset.yaw+viewYaw+actionOrbit;
 const landscapeAction=wide&&cameraMode==='action'&&mode!=='doubles'&&phase!=='menu',landscapeFrame=landscapeSinglesFraming();
 const bias=landscapeAction?landscapeFrame.markerBias:narrow?.26:.10,biasMax=landscapeAction?landscapeFrame.markerBiasMax:narrow?.82:.40;
 const ringBias=trackIncoming?clamp((marker.position.x-human.x)*bias,-biasMax,biasMax):0;
 const refNarrow=cameraMode==='action'&&narrow,portraitSingles=refNarrow&&mode!=='doubles'&&phase!=='menu',desktopSingles=cameraMode==='action'&&!narrow&&!wide&&mode!=='doubles'&&phase!=='menu',landscapeSingles=cameraMode==='action'&&wide&&mode!=='doubles'&&phase!=='menu',frameScale=refNarrow?Math.min(d,1.12):d;
 const tx=human.x*follow+ringBias,baseZ=(mobileUI?-.25:-.65),tz=baseZ+(human.z-3.65)*follow*(portraitSingles||landscapeSingles?.45:.35);
 const actionDepth=cameraMode==='action'&&phase!=='menu'?actionDepthFollow(human.z,{portrait:portraitSingles,desktop:!narrow&&!wide,landscape:landscapeSingles,doubles:mode==='doubles'}):0;
 // Portrait singles use a closer shoulder-follow camera with a lower eye line.
 // Keeping the feet near 2/3 of the viewport while enlarging the athlete
 // leaves room for the charge cue and opponent above, and touch controls below.
 const rr=(portraitSingles?11.15:desktopSingles?8.0:landscapeSingles?landscapeFrame.radius:preset.z*frameScale*(mode==='doubles'&&cameraMode==='action'?1.09:1))+actionDepth,desired=new THREE.Vector3(tx+Math.sin(theta)*rr,portraitSingles?2.95+viewTilt:desktopSingles?2.65+viewTilt:landscapeSingles?landscapeFrame.height+viewTilt:refNarrow?preset.y+viewTilt:(preset.y+viewTilt+(narrow?1.15:0))*d,tz+Math.cos(theta)*rr);
 const autoFraming=['action','behind'].includes(cameraMode)&&cameraZoom<=1.02;
 const cinematicZoom=autoFraming&&cinematicAllowed()&&slowRemaining>0&&!trackIncoming?1.025:1;

 const target=new THREE.Vector3(tx,(portraitSingles?.54:desktopSingles?.45:landscapeSingles?landscapeFrame.look:preset.look??.35)-viewTilt*.32,tz);
 let desiredFov=((narrow?50:45)+(cameraMode==='action'?(narrow?2:3):0))/(cameraZoom*cinematicZoom);
 if(renderer&&phase==='recovery'&&recoveryBreak&&!reducedMotion()&&!broadcastLock&&!webglContextLost){
  const b=recoveryBreak,actor=b.actors.includes(human)?human:b.actors[0],r=actor?.recovery,t=b.elapsed;
  if(r){
   const w=recoveryEase(t/.55)*(1-recoveryEase((t-2.86)/.64)),side=r.side,front=r.stationYaw===0?-1:1;
   // Sideline track to a close three-quarter shot on the face and hand.
   const sweep=recoveryEase((t-.40)/1.45),distance=narrow?2.30:2.55;
   const cine=new THREE.Vector3(actor.x+side*(distance*(.83-.30*sweep)),1.80+.13*(1-sweep),actor.z+front*(distance*(.62+.23*sweep)));
   const aim=new THREE.Vector3(actor.x+side*.10,1.12+.20*recoveryEase((t-.9)/.65),actor.z);
   desired.lerp(cine,w);target.lerp(aim,w);
   desiredFov=THREE.MathUtils.lerp(desiredFov,narrow?49:39,w);
  }
 }
 if(renderer&&phase==='ending'&&!network&&!reducedMotion()&&!broadcastLock&&!slowRemaining&&!decisiveHighlight){
  const win=gamesWon[0]>gamesWon[1]?human:cpu,w=endReactionEnvelope(pointTimer),side=win.side;
  const cine=v(win.x+side*(narrow?2.2:3.3),2.58,win.z-side*(narrow?3.8:4.4));
  desired.lerp(cine,w);target.lerp(v(win.x,1.22,win.z),w);desiredFov=THREE.MathUtils.lerp(desiredFov,narrow?47:38,w);
 }
 const a=snap?1:1-Math.exp(-elapsed*3.8);camera.position.lerp(desired,a);cameraLook.lerp(target,a);actualYaw=Math.atan2(camera.position.x-cameraLook.x,camera.position.z-cameraLook.z);camera.lookAt(cameraLook);camera.updateMatrixWorld();
 // The close camera must not crop the player's feet/ring when an incoming
 // high clear lifts the look target. Respect explicitly requested zoom.
 if(phase!=='menu'&&phase!=='recovery'&&['action','behind'].includes(cameraMode)&&cameraZoom<=1.02){
  const feet=camera.worldToLocal(v(human.x,.02,human.z+.20));if(feet.z<-.25){const required=Math.atan(Math.abs(feet.y)/(-feet.z*.86))*360/Math.PI;desiredFov=Math.min(narrow?60:58,Math.max(desiredFov,required));}
  if(trackIncoming&&desktopAction&&shuttle.position.y>2.6){
   const bird=camera.worldToLocal(shuttle.position.clone());
   if(bird.z<-.25&&bird.y>0){
    const required=Math.atan((bird.y+.12)/(-bird.z*.87))*360/Math.PI;
    desiredFov=Math.min(60,Math.max(desiredFov,required));
   }
  }
  if(trackIncoming&&!desktopSingles){const ring=camera.worldToLocal(v(marker.position.x,.04,marker.position.z+.18));if(ring.z<-.25){const vertical=(Math.abs(ring.y)+.14)/(-ring.z*.86),horizontal=(Math.abs(ring.x)+.19)/(-ring.z*camera.aspect*.88);const required=Math.atan(Math.max(vertical,horizontal))*360/Math.PI;desiredFov=Math.min(narrow?64:66,Math.max(desiredFov,required));}}
 }
 if(Math.abs(camera.fov-desiredFov)>.06){camera.fov=THREE.MathUtils.lerp(camera.fov,desiredFov,snap?1:1-Math.exp(-elapsed*6));camera.updateProjectionMatrix();}
 protectActionMarker(trackIncoming,elapsed,snap,(desktopSingles||landscapeSingles)&&cameraZoom<=1.02,landscapeSingles?landscapeFrame.markerSafeX:.76);
 applyCompactMarkerPitch(trackIncoming,elapsed,snap);
 // In standard gameplay views, keep both ends of both bodies (all four
 // in doubles) and the actual shuttle inside a safe camera frustum.
 // A user-controlled orbit/zoom in Buttons mode is still respected.
 const autoFit=['ready','flight','point'].includes(phase)&&!broadcastLock&&cameraZoom<=1.02&&Math.abs(viewYaw)<.02&&Math.abs(viewTilt)<.02;
 if(autoFit){
  const focus=players.filter(p=>p.root.visible).flatMap(p=>[v(p.root.position.x,p.root.position.y+.10,p.root.position.z),v(p.root.position.x,p.root.position.y+2.10,p.root.position.z)]).map(p=>({...camera.worldToLocal(p),radius:.16}));
  if(phase==='flight'||phase==='ready')focus.push({...camera.worldToLocal(shuttle.position.clone()),radius:.10});
  if(cameraMode==='high')for(const x of [-3.05,3.05])for(const z of [-6.70,6.70])focus.push({...camera.worldToLocal(v(x,.02,z)),radius:.06});
  const needed=cameraRetreat(focus,{fov:camera.fov,aspect:camera.aspect,safeX:.94,safeY:.92});
  broadcastCameraRetreat=snap?needed:Math.max(needed,broadcastCameraRetreat*Math.exp(-elapsed*5));
  if(broadcastCameraRetreat<.005)broadcastCameraRetreat=0;
  if(broadcastCameraRetreat){broadcastCameraOffset.set(0,0,broadcastCameraRetreat).applyQuaternion(camera.quaternion);camera.position.add(broadcastCameraOffset);camera.updateMatrixWorld();}
 }else broadcastCameraRetreat=0;
 // Regular rally camera follows the athlete/landing ring only. No shot-triggered zoom, shake or freeze.
 // Elevated/framing presets can sit outside the hall. Cut away only the shell
 // facing the camera, never the court, net, players or other arena details.
 roofShell.visible=camera.position.y<7.8&&!(Math.abs(camera.position.x)>9.6&&camera.position.y>6.0);sideShells[0].visible=camera.position.x>-9.6;sideShells[1].visible=camera.position.x<9.6;endShell.visible=camera.position.z>-12.2;
}
function resize(){
 syncOrientation();
 // Project against the rendered court viewport. The window ratio is only
 // a sensible initial value before the canvas dimensions are known.
 const width=canvas.clientWidth||stage.clientWidth,height=canvas.clientHeight||stage.clientHeight;
 if(width<=0||height<=0)return;
 const native=readDeviceScale(),sizeChanged=width!==lastResizeWidth||height!==lastResizeHeight,dprChanged=native!==deviceScale;
 if(dprChanged)deviceScale=native;
 // Keep the chosen density unless a genuinely larger viewport would exceed
 // the hard allocation budget. Never change it from FPS or a DPR callback.
 const next=matchGraphicsLock?Math.min(matchGraphicsLock.scale,Math.sqrt(HIGH_PIXEL_BUDGET/Math.max(1,width*height))):(qualityMode==='high'?highBackingScale(width,height):qualityMode==='low'?Math.min(.70,native):Math.min(autoInitialScale(),highBackingScale(width,height)));
 const ratioChanged=next!==renderScale;
 renderScale=next;lastResizeWidth=width;lastResizeHeight=height;
 // Repeated visualViewport / ResizeObserver callbacks at identical sizes
 // used to clear the drawing buffer and snap the live rally camera.
 // The intro owns its separate backing until the broadcast releases it.
 if(!walkoutBacking){
  if(renderer&&!webglContextLost&&!renderer.getContext().isContextLost()){
   const sz=renderer.getSize(new THREE.Vector2());
   if(ratioChanged||renderer.getPixelRatio()!==next||sz.x!==width||sz.y!==height)renderer.setDrawingBufferSize(width,height,next);
  }else if(!renderer&&sizeChanged){canvas.width=width;canvas.height=height;}
 }
 if(sizeChanged){camera.aspect=width/height;camera.updateProjectionMatrix();updateCamera(0,true);}
}
new ResizeObserver(resize).observe(stage);window.addEventListener('resize',resize);window.addEventListener('orientationchange',()=>{clearMovement();resize();setTimeout(resize,160);setTimeout(resize,420);});window.visualViewport?.addEventListener('resize',resize);resize();
function placeCourtChip(el,world,obstacles){
 const p=world.clone().project(camera),stageRect=stage.getBoundingClientRect();
 if(p.z< -1||p.z>1){el.hidden=true;return null;}
 el.hidden=false;
 const r=el.getBoundingClientRect(),pos=chipPlacement({x:(p.x+1)*stageRect.width*.5,y:(1-p.y)*stageRect.height*.5,w:r.width,h:r.height,width:stageRect.width,height:stageRect.height,obstacles});
 if(pos){el.style.left=pos.left+'px';el.style.top=pos.top+'px';return {left:pos.left,right:pos.left+r.width,top:pos.top,bottom:pos.top+r.height};}
 el.hidden=true;return null;
}
function paintAthleteCue(){
 const cue=$('athleteCue'),landing=$('landingTag');
 const active=exhausted(human)&&['flight','ready'].includes(phase)?'OUT OF BREATH':athleteState({phase,paused,connected:networkConnected,serving:phase==='ready'&&humanServing(),jump:human.motion?.jump??0,airborne:human.root.position.y,lunge:human.motion?.lunge??0,dive:human.motion?.dive??0,lungeCooldown:network?.role==='guest'?0:lungeCooldown,diveCooldown:network?.role==='guest'?0:diveCooldown,racketReady:strokeReady(human),stamina,speed:Math.hypot(human.vx,human.vz)});
 // The only athlete-attached text is their name tag. Keep diagnostic
 // state and all shot/status HUD feedback without a duplicate overhead chip.
 cue.dataset.state=active||'';setText('athleteState',active||'');const release=lastReleaseCue&&clock<lastReleaseCue.until?lastReleaseCue:null;const releaseEl=$('athleteRelease');if(releaseEl.hidden===!!release)releaseEl.hidden=!release;setText('athleteRelease',release?.label||'');releaseEl.dataset.grade=release?.grade||'';if(!cue.hidden)cue.hidden=true;
 if(!landingRing.visible){if(!landing.hidden)landing.hidden=true;return;}
 const stageRect=stage.getBoundingClientRect(),obstacles=[];for(const e of document.querySelectorAll('.scoreboard,#serviceClock,.telemetry,.shot-meter,.callout,.formation-hud,.guided-lesson,#trainingCoach,#energyDrinkPanel,#powerDock>*:not(#assist),.mobile-controls button,#joystick,#assist')){if(e.hidden)continue;const r=e.getBoundingClientRect();if(!r.width||!r.height||getComputedStyle(e).visibility==='hidden')continue;obstacles.push({left:r.left-stageRect.left,right:r.right-stageRect.left,top:r.top-stageRect.top,bottom:r.bottom-stageRect.top});}
 setText('landingTag',landingOutcome.label);landing.dataset.kind=landingOutcome.kind;placeCourtChip(landing,v(landingOutcome.x,.11,landingOutcome.z),obstacles);
}
function paintMotionHud(now){
 paintCourtWorld();
 if(now-lastMotionPaint<120)return;lastMotionPaint=now;paintAthleteCue();paintRivalEnergy();
 const t=Math.max(0,Math.floor(elapsedGame)),speed=Math.hypot(human.vx,human.vz);
 $('moveSpeed').textContent=speed.toFixed(1)+' m/s';$('matchClock').textContent=String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0');
}
let lastSimAnimMs=0,animFrameParity=0;
function advanceSimulation(dt,interactive=false){
 const budgeted=interactive&&androidDevice&&!network&&renderer,started=budgeted?performance.now():0;
 const defer=interactive&&!shotQAEnabled&&!gaitQAEnabled;
 simulationAccumulator=Math.min(.12,simulationAccumulator+Math.max(0,dt));
 let steps=0,animDt=0;
 deferPlayerAnimation=defer;
 try{
  while(simulationAccumulator+1e-8>=1/60&&!paused){const slowBefore=slowRemaining,phaseBefore=phase;update(1/60);animDt+=1/60;if(phase==='flight'){if(!androidDevice||simulationTick%2===0)recordReplayFrame();}else if(mode!=='practice'&&(phaseBefore!==phase||simulationTick%6===0))recordReplayFrame(false,phaseBefore!==phase,null,simulationTick,true);simulationAccumulator-=1/60;steps++;if(decisiveHighlight||slowRemaining>slowBefore+1e-7){simulationAccumulator=0;break;}
   // Avoid a six-step CPU catch-up spiral after a long phone frame. Keep
   // pending fixed-step time for subsequent frames and never vary physics dt.
   if(budgeted&&(steps>=3||(steps>=2&&performance.now()-started>=12)))break;
  }
 }finally{deferPlayerAnimation=false;}
 // Run 3D skeleton IK & retargeting ONCE per rendered frame. In Doubles on
 // Android, stagger idle non-receiving AI partners/opponents onto alternating
 // frames so CPU stays near Singles speed while YOU & active hitters stay 60 Hz.
 if(defer&&steps>0&&!paused){
  const a0=profileEnabled?performance.now():0;
  const dtClamped=Math.min(.05,animDt);
  animFrameParity=(animFrameParity+1)&1;
  const staggerDoubles=androidDevice&&mode==='doubles';
  for(let i=0;i<players.length;i++){
   const p=players[i];if(!p.root.visible)continue;
   if(staggerDoubles&&p!==human&&p.swing<=0&&flight?.receiver!==p&&((i+animFrameParity)&1))continue;
   animatePlayer(p,dtClamped);
  }
  if(profileEnabled)lastSimAnimMs=performance.now()-a0;
 }
 else lastSimAnimMs=0;
 return steps;
}
function setSceneDetail(){const low=qualityMode==='low'||(qualityMode==='auto'&&autoLowDetail),photo=crowdPhotoLocked??crowdAtlasReady;
 for(const o of crowdFull)o.visible=!photo&&!low;for(const o of crowdPerformance)o.visible=!photo&&low;for(const o of crowdPhoto)o.visible=photo;for(const o of premiumDetail)o.visible=!low;stadiumArchitecture?.detail(photo,low);
 if(renderer&&premiumMaps){
  // Keep Auto geometry budget, but retain authentic surface maps and reflections.
  const detailed=qualityMode!=='low',reflectionDetail=detailed&&(!androidDevice||fullAndroidGraphics||qualityMode==='high');if(reflectionDetail&&!stadiumReflection&&stadiumReflectionFactory)stadiumReflection=stadiumReflectionFactory();
  const map=(m,key,value)=>{if(m[key]!==value){m[key]=value;m.needsUpdate=true;}};
  map(M.court,'roughnessMap',reflectionDetail?premiumMaps.courtRoughness:null);map(M.outer,'normalMap',reflectionDetail?premiumMaps.outerNormal:null);map(M.floor,'normalMap',reflectionDetail?premiumMaps.walkNormal:null);M.outer.normalScale.set(.18,.18);M.floor.normalScale.set(.20,.20);
  for(const [m,intensity] of [[M.court,.38],[M.outer,.32],[M.floor,.44],[postMaterial,.72],[M.line,.16]]){map(m,'envMap',reflectionDetail?stadiumReflection:null);m.envMapIntensity=intensity;}
  M.court.normalScale.set(detailed?.32:.20,detailed?.32:.20);M.court.roughness=detailed?.56:.62;
  M.outer.roughness=detailed?.54:.62;M.floor.roughness=detailed?.48:.58;
 }
}
setSceneDetail();
function graphicsScaleFor(value){
 return value==='low'?Math.min(.70,deviceScale):value==='auto'?Math.min(autoInitialScale(),highBackingScale()):highBackingScale();
}
function applyGraphicsPreset(value,{match=false}={}){
 qualityMode=value;autoLowDetail=value==='auto'&&!fullAndroidGraphics&&(deviceScale>1.25||(match&&smoothed<27));
 const next=graphicsScaleFor(value);
 if(renderer&&next!==renderScale&&!walkoutBacking&&!webglContextLost&&!renderer.getContext().isContextLost())renderer.setPixelRatio(next);
 renderScale=next;setSceneDetail();
}
function setGraphicsQuality(value,{persist=true}={}){
 if(!['auto','high','low'].includes(value))return false;
 if(persist)try{localStorage.setItem('arena.graphics',value);}catch{}
 // Settings changes during Play, Pause, points, intervals and replay are
 // requests for the next match. Never recompile or reallocate mid-match.
 if(matchGraphicsLock&&phase!=='menu'&&phase!=='result'){nextGraphicsMode=value;return true;}
 if(matchGraphicsLock&&broadcastLock){nextGraphicsMode=value;return true;}
 matchGraphicsLock=null;nextGraphicsMode=null;applyGraphicsPreset(value);return true;
}
function lockMatchGraphics(){
 const value=nextGraphicsMode??qualityMode;nextGraphicsMode=null;
 crowdPhotoLocked=crowdAtlasReady;applyGraphicsPreset(value,{match:true});
 matchGraphicsLock=Object.freeze({mode:qualityMode,scale:renderScale,lowDetail:autoLowDetail,photo:crowdPhotoLocked});
}
function unlockMatchGraphics(){
 matchGraphicsLock=null;crowdPhotoLocked=null;
 const value=nextGraphicsMode??qualityMode;nextGraphicsMode=null;applyGraphicsPreset(value);
}
// Auto is now a preset selected at kickoff, not a live FPS controller.
// Keep the frame sampler for diagnostics; frame drops must never switch
// the real scene, render scale, or renderer.

const perfParams=new URLSearchParams(location.search);
const phonePerf=(androidDevice||perfParams.has('perf'))&&perfParams.get('perf')!=='0';
const profileEnabled=phonePerf||perfParams.has('profile');const frameProfiles=[];
// Read-only gait QA: one sample after EVERY fixed simulation pose update,
// plus one after each actually rendered frame. No normal-mode allocation.
const gaitQAEnabled=new URLSearchParams(location.search).has('gaitqa');
let gaitQAStage='idle',gaitQALastTick=-1;const gaitQATicks=[],gaitQARenders=[];
function recordGaitQA(kind,now){
 if(!gaitQAEnabled||gaitQAStage==='idle'||!human.pro)return;
 if(kind==='tick'&&gaitQALastTick===simulationTick)return;if(kind==='tick')gaitQALastTick=simulationTick;
 const targets=human.footTargets?.map(f=>f?{swing:f.swing,position:[f.position.x,f.position.y,f.position.z],swingAge:f.swingAge??null,swingDuration:f.swingDuration??null,plantAge:f.plantAge??null}:null)??null;
 const a={tick:simulationTick,time:now,stage:gaitQAStage,phase,root:[human.x,human.z],velocity:[human.vx,human.vz],yaw:human.root.rotation.y,motion:{...human.motion},targets,feet:['LeftFoot','RightFoot'].map(n=>human.pro.bones[n].getWorldPosition(v()).toArray()),reach:human.pro.reachVisual?{name:human.pro.reachVisual.name,progress:human.pro.reachVisual.progress,leadAnchor:human.pro.reachVisual.leadAnchor?.slice()??null}:null};
 const rows=kind==='tick'?gaitQATicks:gaitQARenders;rows.push(a);if(rows.length>5000)rows.shift();
}

let activeProjectedShadows=false,activePhysicalShadows=false;
let liveMatrixTraversal=false;
const guardedMatrixBranches=new WeakSet();
function guardMatrixBranch(o){if(!androidDevice||!o||guardedMatrixBranches.has(o))return;guardedMatrixBranches.add(o);const original=o.updateMatrixWorld;o.updateMatrixWorld=function(force){if(liveMatrixTraversal&&!this.visible)return;return original.call(this,force);};}
function configureArenaCast(pro){if(pro?.group?.parent){guardMatrixBranch(pro.group.parent);for(const child of pro.group.parent.children)guardMatrixBranch(child);}pro?.group?.traverse(o=>{if((o.isSkinnedMesh||pro?.procedural&&o.isMesh)&&!o.material?.transparent){o.castShadow=true;o.receiveShadow=true;}});}
let shadowPassFrame=0;
function updatePhysicalShadows(now,force=false){
 if(!renderer)return;
 // Physical skinned-mesh shadows on explicit HIGH; Auto uses the
 // cheaper direction-matched bone projection, including shoe contacts.
 const enabled=qualityMode==='high'&&!webglContextLost;
 if(enabled!==activePhysicalShadows||renderer.shadowMap.enabled!==enabled){activePhysicalShadows=enabled;renderer.shadowMap.enabled=enabled;force=true;}
 // On Android, refresh the physical shadow depth map every 3rd frame in Singles
 // (20 Hz) and every 4th frame in Doubles (15 Hz) while rendering the full HIGH
 // scene at 60 Hz with crisp real-time silhouettes for all players.
 if(enabled){
  const cadence=mode==='doubles'?4:3;
  shadowPassFrame=(shadowPassFrame+1)%cadence;
  if(force||!androidDevice||shadowPassFrame===0)renderer.shadowMap.needsUpdate=true;
 }
}
function paintAthleteShadows(now=performance.now(),force=false){updatePhysicalShadows(now,force);if(!groundShadowModule)return;
 // Stable silhouette/sole contact across the entire Auto match with
 // small throttled alpha textures; Low retains the original cheap blob.
 const enable=qualityMode!=='low';
 if(!enable){if(activeProjectedShadows)for(const p of players)if(p.groundShadow)p.groundShadow.plane.visible=false;activeProjectedShadows=false;shadowMat.opacity=.85;return;}
 if(!activeProjectedShadows){activeProjectedShadows=true;force=true;}
 shadowMat.opacity=activePhysicalShadows?.12:.34;
 const interval=activePhysicalShadows?(androidDevice?180:40):125;
 for(const p of players)if(p.groundShadow){p.groundShadow.material.opacity=activePhysicalShadows?.50:1;
  const index=players.indexOf(p),stagger=androidDevice&&!activePhysicalShadows?interval*index/(mode==='doubles'?4:2):null;
  visualPass('contact shadow '+index,now,()=>groundShadowModule.paintGroundShadow(p.groundShadow,p,now,force,{light:courtShadowSlope,interval,contactOnly:activePhysicalShadows,stagger}),()=>{p.groundShadow.plane.visible=false;});}}
// A failed optional render must never terminate the single animation
// scheduler. Keep bounded local diagnostics, with no network reporting.
const runtimeStatus={frames:0,lastFrameAt:0,stage:'initial',failures:0,lastError:null,lastGraphicsError:null,visualFailures:0,presentedFrames:0,graphicsRetries:0,contextRebuilds:0,contextLosses:0,contextRestores:0,failedMatch:null,renderFailures:0,retryAt:0,fallback:false,recovering:false,watchdogFrames:0,lastWatchdogAt:0};
let runtimeRecoveryNotice=null,runtimeRecoveryBadge=null,lastRuntimeLog=-Infinity,hostHeartbeat=0,lastContextRebuildMatch=null,requestedContextRebuild=null;
function reportRuntimeFailure(stage,error){
 const now=performance.now();runtimeStatus.failures++;
 runtimeStatus.lastError={stage,message:String(error?.message||error).slice(0,240),phase,tick:simulationTick,at:Math.round(now)};
 if(now-lastRuntimeLog>2500||runtimeStatus.failures===1){lastRuntimeLog=now;console.warn('Arena runtime '+stage+' interrupted',error);}
}
// Optional visual effects must never hold an otherwise healthy court hostage.
// Retry only the affected effect, at a bounded cadence. Track exact failure
// stage locally (never upload diagnostics or change the chosen tier).
const visualRetry=new Map();
function graphicsFailure(stage,error){
 reportRuntimeFailure(stage,error);
 runtimeStatus.lastGraphicsError={...runtimeStatus.lastError,stack:String(error?.stack||'').slice(0,1600),quality:qualityMode,venue:activeVenue,model:humanVariant,contextLost:!!renderer?.getContext().isContextLost()};
}
function visualPass(name,now,draw,repair){
 const failure=visualRetry.get(name);if(failure&&now<failure.retryAt)return false;
 try{draw();visualRetry.delete(name);return true;}
 catch(error){if(webglContextLost||renderer?.getContext().isContextLost())throw error;
  runtimeStatus.visualFailures++;graphicsFailure(name,error);
  const count=(failure?.count||0)+1;visualRetry.set(name,{count,retryAt:now+Math.min(2000,150*2**Math.min(4,count-1))});
  try{repair?.();}catch(e){graphicsFailure(name+' cleanup',e);}
  return false;
 }
}
function restoreRendererState(){
 // No new WebGL context, graphics mode or backing allocation. A thrown
 // Three render can leave a shadow framebuffer/viewport/scissor bound.
 renderer.resetState();renderer.setRenderTarget(null);
 const size=renderer.getSize(new THREE.Vector2());
 renderer.setViewport(0,0,size.x,size.y);renderer.setScissorTest(false);
 if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
}
function paintLiveCourt(){
 // A winning-shot highlight is cosmetic. If its render fails, drop this
 // one highlight (not the rally/result) and immediately retry live 3D.
 if(decisiveHighlight){
  try{if(drawConfirmedImpact())return;}
  catch(error){if(webglContextLost||renderer.getContext().isContextLost())throw error;graphicsFailure('winning highlight',error);resetCinematics();restoreRendererState();}
 }
 renderLiveScene();
}
function renderLiveScene(){liveMatrixTraversal=true;try{renderer.render(scene,camera);}finally{liveMatrixTraversal=false;}}
// If the main renderer repeatedly fails despite state reset, the existing
// context may own invalid GPU resources. Rebuild it at most once per match,
// only after five consecutive failed primary+retry frames. Never force a
// loss for slow frames, optional effects, or an already-lost GPU.
function requestContextRebuild(){
 if(!['flight','ready','point','ending','nextgame','interval','recovery'].includes(phase)||lastContextRebuildMatch===matchId||requestedContextRebuild||broadcastLock||webglContextLost||renderer.getContext().isContextLost())return;
 const extension=renderer.getContext().getExtension('WEBGL_lose_context');
 if(!extension)return;
 lastContextRebuildMatch=matchId;requestedContextRebuild=extension;
 try{extension.loseContext();runtimeStatus.contextRebuilds++;}catch(error){requestedContextRebuild=null;graphicsFailure('context rebuild',error);}
}
function finishWebglRecovery(){
 if(webglRecovery!=='restoring')return;
 const resume=webglResumeWhenReady&&!runtimeSimulationBlocked()&&!broadcastLock;
 resetWebglRecovery();
 if(resume){paused=false;simulationAccumulator=0;last=performance.now();$('pauseOverlay').classList.add('hidden');score();arenaEmit('pause',{matchId,paused:false});}
}
function runtimeSimulationBlocked(){return runtimeStatus.failedMatch!==null&&runtimeStatus.failedMatch===matchId;}
function resetRuntimeSimulationFault(){
 if(runtimeStatus.failedMatch===null)return;runtimeStatus.failedMatch=null;
 if(!webglRecovery){$('resume').disabled=false;$('resume').textContent='RESUME';$('restart').disabled=false;$('pauseHeading').textContent='Take a breath.';$('pauseTag').textContent='MATCH PAUSED';}
}
function blockRuntimeSimulation(error){
 reportRuntimeFailure('simulation',error);runtimeStatus.failedMatch=matchId;simulationAccumulator=0;
 // A partially executed authoritative step is not safe to repeat. Stop
 // awarding points and offer a visible restart or quit, not silent hangs.
 try{clearMovement();}catch(error){reportRuntimeFailure('input reset',error);}
 if(network){try{setOnlineOptions(true);}catch(error){reportRuntimeFailure('online options',error);}}
 else{paused=true;try{$('pauseOverlay').classList.remove('hidden');}catch{}}
 $('pauseHeading').textContent='Match interrupted';$('pauseTag').textContent='RESTART REQUIRED';$('resume').disabled=true;$('resume').textContent='RESTART OR QUIT';$('restart').disabled=false;
 message('MATCH INTERRUPTED • restart or return to menu');
}
function showRenderRecovery(){
 if(!renderer)return;
 // No 2D emergency renderer over the live scene: retry the SAME selected
 // 3D tier. A status chip is not a new game view, and never captures input.
 if(!runtimeRecoveryNotice){
  const notice=document.createElement('div');notice.className='arena-render-recovery';notice.setAttribute('role','status');
  Object.assign(notice.style,{position:'absolute',left:'50%',top:'42%',transform:'translate(-50%,-50%)',padding:'10px 14px',border:'1px solid #a1c9d7',borderRadius:'10px',background:'#10212bed',color:'#e6f4f8',font:'700 12px system-ui,sans-serif',zIndex:'4',pointerEvents:'none',textAlign:'center',maxWidth:'85%'});
  notice.textContent='Restoring 3D graphics…';canvas.insertAdjacentElement('afterend',notice);runtimeRecoveryNotice=notice;
 }
 if(!runtimeStatus.recovering){
  runtimeStatus.recovering=true;
  // Offline simulation waits for a successful 3D frame, not invisible
  // point awards. For online, neutralize local controls while authority
  // and room communication continue independently.
  simulationAccumulator=0;
  try{clearMovement();}catch(error){reportRuntimeFailure('graphics input reset',error);}
  if(compatBadge){runtimeRecoveryBadge={hidden:compatBadge.hidden,text:compatBadge.textContent,title:compatBadge.title};compatBadge.hidden=false;compatBadge.textContent=' · 3D RECOVERY';compatBadge.title='Restoring the selected graphics quality';}
 }
 runtimeRecoveryNotice.textContent=lastContextRebuildMatch===matchId&&runtimeStatus.renderFailures>=5&&!requestedContextRebuild?'3D still unavailable • pause to restart or quit':'Restoring 3D graphics…';
 runtimeRecoveryNotice.hidden=false;
}
function hideRenderRecovery(){
 if(!runtimeStatus.recovering)return;
 runtimeStatus.recovering=false;if(runtimeRecoveryNotice)runtimeRecoveryNotice.hidden=true;
 if(compatBadge&&runtimeRecoveryBadge){compatBadge.hidden=runtimeRecoveryBadge.hidden;compatBadge.textContent=runtimeRecoveryBadge.text;compatBadge.title=runtimeRecoveryBadge.title;runtimeRecoveryBadge=null;}
}
function resetRenderRecovery(){runtimeStatus.renderFailures=0;runtimeStatus.retryAt=0;hideRenderRecovery();}
function renderFrame(now,raw){
 if(!renderer){if(!broadcastLock)drawSoftware();return;}
 if(broadcastLock&&!webglRecovery)return;
 if(webglContextLost){if(network)showRenderRecovery();return;}
 if(runtimeStatus.retryAt>now){showRenderRecovery();return;}
 try{
  visualPass('coach animation',now,syncWalkoutTechnicalVisibility);
  visualPass('courtside animation',now,()=>originalCourtside?.update(clock,shuttle.position,{phase,paused,landing:landingOutcome,low:qualityMode==='low'||qualityMode==='auto'&&autoLowDetail}));
  visualPass('shuttle trail',now,paintTrail,()=>{if(trailLine)trailLine.visible=false;});
  visualPass('trick cues',now,paintTrickCues,()=>{for(const p of players)if(p.trickCue)p.trickCue.visible=false;});
  visualPass('athlete shadows',now,()=>paintAthleteShadows(now));
  try{paintLiveCourt();}
  catch(error){
   if(webglContextLost||renderer.getContext().isContextLost())throw error;
   // Healthy context, interrupted render: unwind the renderer and retry
   // the same scene immediately. Transient exceptions never enter the
   // match-wide pause/retry loop or cancel a user's active swipe.
   graphicsFailure('render attempt',error);runtimeStatus.graphicsRetries++;
   resetCinematics();restoreRendererState();renderLiveScene();
  }
  if(renderer.getContext().isContextLost()){pauseForWebglLoss();if(network)showRenderRecovery();return;}
  runtimeStatus.presentedFrames++;resetRenderRecovery();finishWebglRecovery();
  if(gaitQAEnabled&&!broadcastLock)recordGaitQA('render',performance.now());
 }catch(error){
  if(webglContextLost||renderer.getContext().isContextLost()){pauseForWebglLoss();if(network)showRenderRecovery();return;}
  graphicsFailure('render',error);runtimeStatus.renderFailures++;
  // Actual failed primary AND retry frames still require a brief safe
  // wait. Do not repeatedly try a failed winning-shot presentation.
  try{restoreRendererState();}catch(e){graphicsFailure('renderer reset',e);}
  runtimeStatus.retryAt=now+Math.min(1000,50*2**Math.min(5,runtimeStatus.renderFailures-1));
  showRenderRecovery();
  if(runtimeStatus.renderFailures>=5)requestContextRebuild();
 }
}

function sendHostFrame(){
 if(network?.role==='host'&&!paused&&performance.now()-lastNetSent>(mode==='doubles'?100:66)){lastNetSent=performance.now();try{network.sendSnapshot?.(arenaSnapshot());}catch(error){reportRuntimeFailure('host snapshot',error);}}
}
function hostRuntimeWatchdog(){
 if(!network||!networkConnected||paused||broadcastLock||runtimeSimulationBlocked()||!['flight','ready','point','ending','nextgame','interval','recovery'].includes(phase))return;
 const now=performance.now();if(now-runtimeStatus.lastFrameAt<350)return;
 // Guest input must not depend on an active graphics frame either. A
 // background/throttled tab still sends the held input and neutral release.
 if(network.role==='guest'){sendGuestInput();return;}
 if(network.role!=='host')return;
 // Browser background tabs may stop RAF even while timers/events still
 // run. Share the same monotonic clock and bounded fixed-step accumulator
 // with the foreground loop; never double-advance or catch up a suspended tab.
 const dt=Math.min(.10,Math.max(0,(now-last)/1000));last=now;
 runtimeStatus.stage='host watchdog';try{if(dt>0)advanceSimulation(dt);runtimeStatus.watchdogFrames++;runtimeStatus.lastWatchdogAt=Math.round(now);}catch(error){blockRuntimeSimulation(error);}finally{runtimeStatus.stage='idle';}
 sendHostFrame();
}
function startHostHeartbeat(){if(!hostHeartbeat)hostHeartbeat=setInterval(hostRuntimeWatchdog,100);}
function stopHostHeartbeat(){if(hostHeartbeat){clearInterval(hostHeartbeat);hostHeartbeat=0;}}
// High-refresh displays can submit twice as many shadow + main passes as
// needed. Bound GPU work at 60 Hz (30 for constrained devices or explicit comparison),
// independent of the fixed 60 Hz simulation and graphics quality. No adaptive
// tier or resolution switching during a match.
const framePacer=createFramePacer();let coveredMenuKey='',coveredMenuWarmFrames=0,presentationDt=0;
// The full-screen career layer is opaque. Do not keep drawing the hidden
// court, skinned shadows and stadium underneath it. Warm the scene after a
// model/preset change before idling; explicit Locker/intro/replay previews
// render themselves and are not throttled by this live-court scheduler.
function coveredCareerMenu(){
 const layer=document.getElementById('arena-career');
 return phase==='menu'&&!network&&layer?.isConnected===true&&layer.hidden===false;
}
function presentationDue(now){
 if(document.hidden||phase==='menu'&&document.body.classList.contains('arena-booting')){framePacer.reset();return false;}
 const covered=coveredCareerMenu();
 if(!covered){coveredMenuKey='';coveredMenuWarmFrames=0;}
 if(runtimeStatus.recovering||webglRecovery==='restoring')return true;
 if(covered){
  const key=[proModelStatus,humanVariant,qualityMode,renderScale].join('|');
  if(key!==coveredMenuKey){coveredMenuKey=key;coveredMenuWarmFrames=0;framePacer.reset();}
  if(!renderer||coveredMenuWarmFrames>=8){framePacer.reset();return false;}
 }
 if(!renderer)return true;
 if(!framePacer.due(now,presentationHz()))return false;
 if(covered)coveredMenuWarmFrames++;
 return true;
}
function tick(now){
 const profStart=profileEnabled?performance.now():0;const frameTime=Math.max(last,now);let raw=(frameTime-last)/1000;last=frameTime;const dt=Math.min(.10,Math.max(0,raw));let profSim=profStart,profCamera=profStart,presented=false,simSteps=0;presentationDt=Math.min(.10,presentationDt+dt);
 try{
  runtimeStatus.stage='context';if(renderer&&!webglContextLost&&renderer.getContext().isContextLost())pauseForWebglLoss();
  runtimeStatus.stage='controller';gamepadInput?.poll(now);
  runtimeStatus.stage='simulation';
  if(network?.role==='guest'){try{guestTick(dt);}catch(error){reportRuntimeFailure('guest update',error);}}
  else{
   if(!paused&&!runtimeSimulationBlocked()&&(network||!runtimeStatus.recovering))try{const simdt=cinematicDelta(dt,raw);if(simdt>0)simSteps=advanceSimulation(simdt,true);}catch(error){blockRuntimeSimulation(error);}
   // A transport callback is not part of the physics transaction.
   sendHostFrame();
  }
  profSim=profileEnabled?performance.now():0;
  const due=presentationDue(now);runtimeStatus.stage='camera/HUD';try{
   if(due){updateCamera(presentationDt);paintMotionHud(now);presentationDt=0;}const charge=activeCharge||keyboardCharge||gamepadInput?.charge||(mouseGesture&&!mouseGesture.dragged?mouseGesture:null);
   if(charge&&!paused&&['flight','ready'].includes(phase)){if(phase==='ready'&&humanServing()&&!network)setText('shotGrade','SERVE READY');const power=charge.powerAt?charge.powerAt(performance.now()):chargePower(performance.now()-charge.started,false);charge.onPower?.(power);paintPower(power);paintChargeGauge(power);}else paintChargeGauge(null);
  }catch(error){reportRuntimeFailure('camera/HUD',error);}
  profCamera=profileEnabled?performance.now():0;runtimeStatus.stage='render';if(due){presented=true;renderFrame(now,raw);}
 }catch(error){reportRuntimeFailure(runtimeStatus.stage,error);}
 finally{
  runtimeStatus.stage='idle';runtimeStatus.frames++;runtimeStatus.lastFrameAt=Math.round(performance.now());
  requestAnimationFrame(tick);
  if(profileEnabled){frameProfiles.push({at:now,frame:raw*1000,presented,simulation:profSim-profStart,anim:lastSimAnimMs,steps:simSteps,debt:simulationAccumulator*1000,camera:profCamera-profSim,render:performance.now()-profCamera,calls:renderer?.info.render.calls??0,triangles:renderer?.info.render.triangles??0,scale:renderScale});if(frameProfiles.length>480)frameProfiles.shift();}
  // Do not use cheap hidden-menu RAF callbacks to overestimate GPU ability.
  if(presented||!coveredCareerMenu())smoothed=smoothed*.96+Math.min(120,1/Math.max(raw,.001))*.04;
 }
}
let fpsLastAt=performance.now(),fpsLastPresented=runtimeStatus.presentedFrames;
let phonePerfPanel=null,phonePerfLastFrames=0;
if(phonePerf){phonePerfPanel=document.createElement('pre');phonePerfPanel.id='arena-phone-perf';phonePerfPanel.hidden=true;phonePerfPanel.textContent='FPS measuring…';Object.assign(phonePerfPanel.style,{position:'absolute',left:'50%',bottom:'max(8px, env(safe-area-inset-bottom))',transform:'translateX(-50%)',margin:'0',padding:'5px 8px',background:'#051521e8',color:'#e8ffcc',border:'1px solid #7cbf9e',borderRadius:'6px',zIndex:'20',font:'700 10px/1.25 monospace',pointerEvents:'none',whiteSpace:'pre',maxWidth:'96%'});stage.append(phonePerfPanel);}
function paintPhonePerf(now,fps,windowMs){
 if(!phonePerfPanel)return;const sample=frameProfiles.slice(-Math.max(1,Math.round((runtimeStatus.frames-phonePerfLastFrames))));phonePerfLastFrames=runtimeStatus.frames;
 const percentile=(rows,key)=>{const n=rows.map(x=>x[key]).sort((a,b)=>a-b);return n.length?n[Math.floor((n.length-1)*.95)].toFixed(1):'—';};
 const stepped=sample.filter(x=>x.steps>0).map(x=>({cost:x.simulation/x.steps})),tickHz=Math.round(sample.reduce((n,x)=>n+(x.steps||0),0)*1000/Math.max(1,windowMs));
 const drawn=sample.filter(x=>x.presented),gaps=drawn.slice(1).map((row,i)=>({gap:row.at-drawn[i].at})),callbackHz=Math.round(sample.length*1000/Math.max(1,windowMs));const g=renderer?.info.render;
 phonePerfPanel.hidden=!showFpsHud||phase==='menu'||!!broadcastLock;phonePerfPanel.textContent=`V192 | ${Math.round(fps)} / ${presentationHz()} FPS | RAF ${callbackHz} Hz | ${qualityMode.toUpperCase()}\nP95 RAF ${percentile(sample,'frame')}ms | draw ${percentile(gaps,'gap')}ms\nSim ${percentile(sample,'simulation')}ms (anim ${percentile(sample,'anim')}ms) | submit ${percentile(drawn,'render')}ms\nTick ${tickHz} Hz | step ${percentile(stepped,'cost')}ms | debt ${percentile(sample,'debt')}ms\n${canvas.width}×${canvas.height} | ${g?.calls??0} calls | ${g?.triangles??0} tris | recovery ${runtimeStatus.contextLosses}`;
}

let fpsInterval=setInterval(()=>{const now=performance.now(),fps=renderer?(runtimeStatus.presentedFrames-fpsLastPresented)*1000/Math.max(1,now-fpsLastAt):smoothed;const windowMs=now-fpsLastAt;fpsLastAt=now;fpsLastPresented=runtimeStatus.presentedFrames;paintPhonePerf(now,fps,windowMs);$('fps').textContent=Math.round(fps)+' FPS'+(renderer?(runtimeStatus.recovering?' • 3D RECOVERY': ' • '+Math.round(renderScale*100)+'% RES'):' • COMPAT')},1000);
// The renderer itself reinitializes Three.js resources after a context restore.
// Offline gameplay must not award invisible points while the GPU is unavailable.
function paintWebglRecovery(){
 const waiting=webglRecovery==='lost'||webglRecovery==='restoring';
 $('pauseHeading').textContent=waiting?'Graphics interrupted':'Graphics restored';
 $('pauseTag').textContent=waiting?'MATCH FROZEN':'READY TO RESUME';
 $('resume').disabled=waiting;$('resume').textContent=waiting?'WAITING FOR GRAPHICS':'RESUME';$('restart').disabled=waiting;
}
function resetWebglRecovery(){
 webglResumeWhenReady=false;if(!webglRecovery)return;
 webglRecovery=null;$('pauseHeading').textContent='Take a breath.';$('pauseTag').textContent='MATCH PAUSED';
 $('resume').disabled=false;$('resume').textContent='RESUME';$('restart').disabled=false;
}
function paintOnlineOptions(){
 const online=!!network,guest=network?.role==='guest';
 $('pauseHeading').textContent=online?'Match options':'Take a breath.';
 $('pauseTag').textContent=online?'LIVE ONLINE • MATCH CONTINUES':'MATCH PAUSED';
 $('roomOptions').hidden=!online;
 $('onlineOptionsHint').hidden=!online;
 $('onlineOptionsHint').textContent=guest?'The host can restart this match. Play continues while options are open.':'Play continues while options are open. Restart resets the score for everyone in this room.';
 $('restart').disabled=guest;$('restart').textContent=guest?'RESTART MATCH (HOST ONLY)':'RESTART MATCH';
 $('retry').disabled=guest;$('retry').textContent=guest?'WAITING FOR HOST REMATCH':'PLAY AGAIN';
}
function setOnlineOptions(open){
 if(open&&!network)return false;
 const changed=onlineMenuOpen!==!!open;onlineMenuOpen=!!open;
 if(changed){clearMovement();network?.cancelInput?.();if(open){cancelAutoReach();sprintLeft=splitLeft=lungeLeft=diveLeft=0;}queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;paintChargeGauge(null);if(network?.role==='guest')network.sendInput?.({assist:open?false:assist,autoReach:open?false:autoReachEnabled,moveX:0,moveZ:0});}
 if(network||changed)$('pauseOverlay').classList.toggle('hidden',!onlineMenuOpen);
 if(network||changed)paintOnlineOptions();
 if(open&&changed){const heading=$('pauseHeading');heading.setAttribute('tabindex','-1');heading.focus?.({preventScroll:true});}
 return true;
}
function restartOnlineMatch(){
 if(network?.role!=='host'||!networkConnected||!['flight','ready','point','ending','nextgame','interval','result'].includes(phase))return false;
 if(renderer&&(webglContextLost||proModelStatus!=='ready'))return false;
 // Preserve transport, room slots, outbound sequence, and per-slot input
 // high-watermarks. A new match ID rejects any old in-flight packets.
 setOnlineOptions(false);onlineRestarted=true;broadcastOptions.intro=false;
 begin();network.sendSnapshot?.(arenaSnapshot());return true;
}
function requestOnlineRestart(){
 if(network?.role!=='host')return false;
 const service=window.ArenaMultiplayer?.network;
 const ok=service?.active?service.restart():restartOnlineMatch();if(!ok){$('onlineOptionsHint').textContent='Connection not ready. Open Room Options to reconnect before restarting.';message('Reconnect before restarting the match');}return ok;
}
function togglePause(){if(broadcastLock||runtimeSimulationBlocked())return;if(network){if(['flight','ready','point','ending','nextgame','interval'].includes(phase))setOnlineOptions(!onlineMenuOpen);return;}if(!['flight','ready','point','ending','nextgame','interval','recovery'].includes(phase))return;if(webglRecovery==='lost'||webglRecovery==='restoring')return;resetWebglRecovery();paused=!paused;if(paused)resetCinematics();$('pauseOverlay').classList.toggle('hidden',!paused);clearMovement();score();arenaEmit('pause',{matchId,paused});}
$('start').onclick=()=>{broadcastOptions={intro:true,replay:true};begin();};$('retry').onclick=()=>{broadcastOptions.intro=false;return network?requestOnlineRestart():begin();};$('menu').onclick=menu;$('quit').onclick=menu;$('restart').onclick=()=>{broadcastOptions.intro=false;return network?requestOnlineRestart():begin();};$('resume').onclick=togglePause;$('pause').onclick=togglePause;$('roomOptions').onclick=()=>{if(network&&onlineMenuOpen)window.ArenaMultiplayer?.open({fromMatch:true});};
// Resume only on a deliberate backdrop click/tap, never while interacting
// with the menu, dragging a setting, or waiting for graphics recovery.
const pauseBackdrop=$('pauseOverlay');
let pauseBackdropPress=null;
pauseBackdrop.addEventListener('pointerdown',e=>{
 pauseBackdropPress=e.target===pauseBackdrop&&e.isPrimary&&e.button===0?{x:e.clientX,y:e.clientY}:null;
});
pauseBackdrop.addEventListener('pointercancel',()=>{pauseBackdropPress=null;});
pauseBackdrop.addEventListener('click',e=>{
 const press=pauseBackdropPress;pauseBackdropPress=null;
 if(e.target!==pauseBackdrop||!press||Math.hypot(e.clientX-press.x,e.clientY-press.y)>12||
    pauseBackdrop.classList.contains('hidden')||$('resume').disabled||
    !(paused||onlineMenuOpen)||document.querySelector('dialog[open],#arena-layout-editor:not([hidden])'))return;
 e.preventDefault();e.stopPropagation();
 togglePause();
});
chargeControl($('serve'),power=>{if(!paused&&phase==='ready'&&humanServing())hit('clear',power);});
function setAssist(value){const changed=assist!==!!value;assist=!!value;if(changed&&assist)clearJoystick();if(!assist){cancelAutoReach();human.autoLungeUntil=human.impactHoldUntil=0;}$('assist').setAttribute('aria-pressed',String(assist));$('assist').innerHTML='AUTO FOOTWORK <b>'+(assist?'ON':'OFF')+'</b>';$('landingHint').textContent=assist?'Auto footwork on':'Manual footwork';}
$('assist').onclick=()=>{if(guidedLesson&&guidedLesson.step<3){message('Manual controls during lesson');return;}setAssist(!assist);message(assist?'Auto footwork enabled':'Manual footwork enabled');};
document.querySelectorAll('[data-shot]').forEach(b=>chargeControl(b,power=>{const smart=smartButtonFor(b);if(smart)smartButtonShot(smart,power);else if(!smartButtonsEnabled())hit(b.dataset.shot,power);}));
// Count active input sources, not just directions: alternate keys and
// simultaneous pointers can hold the same direction without cancelling one another.
const movementSources=new Map(),webglCancelledKeys=new Set();
function setMovementSource(source,direction){
 if(direction&&(runtimeStatus.recovering||network&&!networkConnected||onlineMenuOpen||!network&&(webglRecovery||broadcastLock||phase==='recovery')))return;
 if(direction)movementSources.set(source,direction);else movementSources.delete(source);
 moveKeys.clear();for(const held of movementSources.values())moveKeys.add(held);
}
document.querySelectorAll('[data-move]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId);setMovementSource('pointer:'+e.pointerId,b.dataset.move);});for(let name of ['pointerup','pointercancel','lostpointercapture'])b.addEventListener(name,e=>{const source='pointer:'+e.pointerId;if(movementSources.get(source)===b.dataset.move)setMovementSource(source,null);});});
let mapping={w:'up',arrowup:'up',a:'left',arrowleft:'left',s:'down',arrowdown:'down',d:'right',arrowright:'right'};
let keyboardCharge=null;
const keyShots={q:'drop','1':'drop',e:'net','2':'net',f:'drive','3':'drive',k:'forehand','4':'forehand','5':'smash','6':'backhand',j:'auto'};
function autoShot(power){if(smartButtonsEnabled())smartButtonShot('auto',power);}
function releaseKeyboardShot(k){const g=keyboardCharge;if(!g||g.key!==k)return;keyboardCharge=null;
 if(!canControl()||g.token!==(phase==='flight'?flight:'serve'))return;
 const power=chargePower(performance.now()-g.started,true,g.type);if(g.type==='auto')autoShot(power);else mobileShot(g.type,power);
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)resetCinematics();});
document.addEventListener('keydown',e=>{if(broadcastLock)return;let k=e.key.toLowerCase();if(onlineMenuOpen){if(document.querySelector('dialog[open]'))return;if(k==='escape'){e.preventDefault();togglePause();}else if((mapping[k]||keyShots[k]||[' ','c','z','shift','x','b'].includes(k))&&!(k===' '&&document.activeElement?.closest?.('#pauseOverlay button')))e.preventDefault();return;}if(['input','select','textarea'].includes(document.activeElement.tagName.toLowerCase()))return;if(mapping[k]){e.preventDefault();if(!network&&webglRecovery)webglCancelledKeys.add(k);else if(network||!e.repeat||!webglCancelledKeys.has(k)){webglCancelledKeys.delete(k);setMovementSource('key:'+k,mapping[k]);}}if(e.repeat)return;if(k===' '){e.preventDefault();if(mouseGesture&&!mouseGesture.dragged&&mouseGesture.button===0&&phase==='flight'){mouseGesture.combo='backhandSmash';return;}if(phase==='ready'&&humanServing()&&!paused)hit('clear');else jump();}if(k==='q'&&mouseGesture&&!mouseGesture.dragged&&mouseGesture.button===0&&phase==='flight'){e.preventDefault();mouseGesture.combo='backhandDrop';return;}if(keyShots[k]&&canControl()&&(k!=='j'||smartButtonsEnabled())){e.preventDefault();if(!keyboardCharge){keyboardCharge={key:k,type:keyShots[k],started:performance.now(),token:phase==='flight'?flight:'serve'};paintPower(chargePower(0,false));}}if(k==='b'){e.preventDefault();toggleBackhandMode();}if(k==='h'&&!mobileUI){e.preventDefault();toggleDesktopControls();}if(k==='c')lunge();if(k==='z')dive();if(k==='shift')sprint();if(k==='x'||k==='tab'&&canControl()){if(k==='tab')e.preventDefault();splitStep();}if(k==='g')centerView();if(k==='p'&&!network)window.ArenaReplay?.open();if(k==='escape')togglePause();});
document.addEventListener('keyup',e=>{const k=e.key.toLowerCase();if(mapping[k]){webglCancelledKeys.delete(k);setMovementSource('key:'+k,null);}if(keyShots[k])releaseKeyboardShot(k);});window.addEventListener('blur',clearMovement);document.addEventListener('visibilitychange',()=>{if(document.hidden)clearMovement();if(document.hidden&&!network&&!paused&&['flight','ready'].includes(phase))togglePause();});

function paintJoystickSprint(){const el=$('joystick');if(!el)return;const active=joySprintActive||joySprintBurstOwned&&sprintLeft>0,state=active?'active':joySprintRequested?'requested':joySprintLatched?'blocked':'idle';if(el.dataset.sprintState!==state)el.dataset.sprintState=state;}
function stopJoystickSprint(resetLatch=true){if(joySprintBurstOwned)sprintLeft=0;joySprintActive=joySprintBurstOwned=joySprintRequested=false;if(resetLatch)joySprintLatched=false;paintJoystickSprint();}
function clearJoystick(){joyX=joyZ=0;joystickPointer=null;joystickTouch=null;stopJoystickSprint();const knob=$('joyKnob');if(knob)knob.style.transform='translate(-50%,-50%)';}
function resetServeChargeMeter(){if(phase==='ready'&&humanServing()&&!network){setText('shotGrade','READY');paintPower(.58);paintChargeGauge(null);}}
function clearMovement(){movementSources.clear();moveKeys.clear();clearJoystick();activeCharge=null;keyboardCharge=null;for(const reset of inputResetters)reset();resetServeChargeMeter();}
const joystick=$('joystick');
const touchBy=(list,id)=>Array.from(list||[]).find(t=>t.identifier===id);
const consume=e=>{if(e.cancelable)e.preventDefault();};
function updateJoystick(e){let rect=joystick.getBoundingClientRect(),rx=e.clientX-(rect.left+rect.width/2),rz=e.clientY-(rect.top+rect.height/2),max=rect.width*.31,raw=Math.hypot(rx,rz),len=raw||1,k=Math.min(1,max/len);if(!(max>0)){clearJoystick();return;}let x=rx*k,y=rz*k;joyX=Math.abs(x/max)>.10?x/max:0;joyZ=Math.abs(y/max)>.10?y/max:0;const localScale=(joystick.offsetWidth||rect.width)/Math.max(1,rect.width);$('joyKnob').style.transform='translate(calc(-50% + '+(x*localScale)+'px),calc(-50% + '+(y*localScale)+'px))';
 const physical=Number(joystick.dataset.sprintRadiusPx),base=Math.min(rect.width,rect.height)*.5||1,absolute=Number.isFinite(physical)&&physical>0,radius=absolute?clamp(physical,24,240):clamp(Number(joystick.dataset.sprintRadius)||160,40,180)/100*base,releaseBand=absolute?clamp(radius*.14,4,24):base*.16,direction=joystick.dataset.sprintDirection||'any',axis={up:-rz/len,down:rz/len,left:-rx/len,right:rx/len}[direction]??1;
 // The release band follows the independent screen-space threshold; wider angle on exit
 // suppress tremor at the threshold. An unsuccessful crossing (cooldown,
 // low stamina) stays latched until the player deliberately pulls inside.
 if(joySprintLatched){if(raw<radius-releaseBand||axis<.34)stopJoystickSprint(true);return;}
 if(raw>=radius&&axis>=.57){joySprintLatched=true;if(sprint('joystick')){if(network?.role==='guest')joySprintRequested=true;else if(network)joySprintBurstOwned=true;}paintJoystickSprint();}
}
function canControl(){return (!network||networkConnected)&&!runtimeStatus.recovering&&!onlineMenuOpen&&!paused&&['flight','ready'].includes(phase);}
$('energyDrink')?.addEventListener('click',requestRecovery);
joystick.addEventListener('touchstart',e=>{if(!canControl()||joystickTouch!==null)return;const t=e.changedTouches[0];if(!t)return;consume(e);clearJoystick();joystickTouch=t.identifier;updateJoystick(t);},{passive:false});
document.addEventListener('touchmove',e=>{if(joystickTouch===null)return;const t=touchBy(e.touches,joystickTouch);if(!t){clearJoystick();return;}consume(e);updateJoystick(t);},{passive:false,capture:true});
for(const event of ['touchend','touchcancel'])document.addEventListener(event,e=>{if(joystickTouch!==null&&(touchBy(e.changedTouches,joystickTouch)||!touchBy(e.touches,joystickTouch)))clearJoystick();},{passive:true,capture:true});
joystick.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||!canControl())return;consume(e);clearJoystick();joystickPointer=e.pointerId;try{joystick.setPointerCapture(e.pointerId);}catch{}updateJoystick(e);});
document.addEventListener('pointermove',e=>{if(e.pointerId===joystickPointer){if(e.buttons===0){clearJoystick();return;}consume(e);updateJoystick(e);}},{passive:false,capture:true});
for(const event of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(event,e=>{if(e.pointerId===joystickPointer)clearJoystick();},{capture:true});
window.addEventListener('resize',clearJoystick);window.addEventListener('arena-viewport-resize',clearJoystick);document.addEventListener('arena:shot-input',clearJoystick);
function mobileShot(type,power=.58,swipeAim=null,swipeIntent=null){
 const trick=requestedDryTrick(swipeIntent);if(trick){hit(isDeceptiveTrick(trick)?'drop':'clear',power,trick,swipeAim,swipeIntent);return;}
 if(phase==='ready'&&humanServing()){if(swipeIntent?.serve===true){hit(swipeServeShot(power,swipeIntent.elevation,mode),power,null,swipeAim,swipeIntent);}else hit(type==='backhand'||type==='drop'||type==='net'?'drop':'clear',power);return;}
 const contextual=contextSwipe(swipeIntent);if(contextual){hit(contextual.shot,power,contextual.technique,swipeAim,swipeIntent);return;}
 if(type==='backhand'){strokeAim=-1;hit('clear',power,'backhand',swipeAim,swipeIntent);}
 else if(type==='forehand'){strokeAim=1;hit('clear',power,'forehand',swipeAim,swipeIntent);}
 else{strokeAim=0;hit(type,power,null,swipeAim,swipeIntent);}
}
// A local normal-match athlete cannot jump and perform a grounded reach
// at the same time, or exchange a live lunge for a dive mid-action. Keep
// the first action (and its buffered shot) intact; never debit a retry.
function cancelAutoReach(){if(autoReachFlight){lungeLeft=diveLeft=0;autoReachFlight=autoReachKind=null;}}
function cancelRemoteAutoReach(c){if(c.autoReachFlight){c.lungeUntil=c.diveUntil=0;c.autoReachFlight=c.autoReachKind=null;}}
function setAutoReach(value){autoReachEnabled=!!value;if(!autoReachEnabled){cancelAutoReach();human.autoLungeUntil=human.impactHoldUntil=0;}return autoReachEnabled;}
function maybeAutoReach(){
 const f=flight;
 if(!autoReachEnabled||!assist||onlineMenuOpen||paused||mode==='practice'&&(activeShotDrill()||guidedLesson)||phase!=='flight'||!f||f.from!==1||f.receiver!==human||f.autoReachStarted||f.autoLungeStarted||f.manualTrickAttempt||armedTrickFlight===f||swipeMode?.isTrickArmed?.()||!legalLanding(f)||clock<manualUntil||jumpLeft||lungeLeft||diveLeft||exhausted(human)||!strokeReady(human)||f.t<assistReaction()*(f.rate||1))return;
 const factor=network?1:fatigueSpeed(human),lc=network?6:localActionCost('lunge'),dc=network?12:localActionCost('dive');
 const kind=chooseAutomaticReach(human,f.plan,{remaining:(f.plan.t*f.duration-f.t)/(f.rate||1),normalSpeed:(assistSpeed()+(splitLeft>0?1.2:0))*factor,lungeSpeed:REACH_SPEED.lunge*factor,diveSpeed:REACH_SPEED.dive*factor,acceleration:network?Infinity:58*fatigueAccel(human),currentVX:human.previousVX,currentVZ:human.previousVZ,reachScale:fatigueReach(human),lungeAvailable:lungeCooldown<=0&&stamina>=lc+2,diveAvailable:diveCooldown<=0&&stamina>=dc+5});
 if(!kind)return;
 f.autoReachStarted=kind;autoReachFlight=f;autoReachKind=kind;lungeLeft=kind==='dive'?.62:.52;lungeCooldown=1.15;
 if(kind==='dive'){diveLeft=.72;diveCooldown=2.2;}
 if(network)setStamina(stamina-(kind==='dive'?dc:lc));else changeLocalEnergy(human,-(kind==='dive'?dc:lc));
 message(kind==='dive'?'AUTO DIVE • time your return':'AUTO LUNGE • time your return');arenaEmit('automaticReach',{matchId,slot:0,kind,tick:simulationTick});
}
function maybeRemoteAutoReach(p,c,from){
 if(c.autoReachFlight&&c.lungeUntil<=clock&&(c.diveUntil||0)<=clock)c.autoReachFlight=c.autoReachKind=null;
 const f=flight;if(!c.autoReach||!c.assist||phase!=='flight'||!f||f.from===from||f.receiver!==p||f.autoReachStarted||!legalLanding(f)||clock<c.manualUntil||c.jumpUntil>clock||c.lungeUntil>clock||(c.diveUntil||0)>clock||!strokeReady(p))return;
 const kind=chooseAutomaticReach(p,f.plan,{remaining:(f.plan.t*f.duration-f.t)/(f.rate||1),normalSpeed:assistSpeed(),currentVX:p.previousVX,currentVZ:p.previousVZ,lungeAvailable:clock>=c.lungeCooldown&&c.energy>=8,diveAvailable:clock>=(c.diveCooldown||0)&&c.energy>=17});
 if(!kind)return;
 f.autoReachStarted=kind;c.autoReachFlight=f;c.autoReachKind=kind;c.lungeUntil=clock+(kind==='dive'?.62:.52);c.lungeCooldown=clock+1.15;
 if(kind==='dive'){c.diveUntil=clock+.72;c.diveCooldown=clock+2.2;}
 c.energy-=kind==='dive'?12:6;arenaEmit('automaticReach',{matchId,slot:players.indexOf(p),kind,tick:simulationTick});
}
function normalReachActive(){return !network&&mode!=='practice'&&(lungeLeft>0||diveLeft>0);}
function normalJumpOrReachActive(){return !network&&mode!=='practice'&&(jumpLeft>0||lungeLeft>0||diveLeft>0);}
function jump(){if(runtimeStatus.recovering||onlineMenuOpen||network&&!networkConnected||serviceDistractionPartner(human))return;if(network?.role==='guest'){network.sendInput?.({action:'jump'});return;}if(!paused&&['flight','ready'].includes(phase)&&jumpLeft===0&&!normalReachActive()){const cost=network?8:localActionCost('jump');if(exhausted(human)||stamina<cost){message('OUT OF BREATH • recover stamina');return;}if(network)setStamina(stamina-cost);else changeLocalEnergy(human,-cost);jumpLeft=.62;syncTouchLabels();message(window.ArenaSwipeMode?.get()==='swipe'?'JUMP • swipe ↓ Smash for aerial attack':'JUMP • tap smash for an aerial attack');}}
function lunge(){if(runtimeStatus.recovering||onlineMenuOpen||network&&!networkConnected)return;if(network?.role==='guest'){network.sendInput?.({action:'lunge'});return;}if(paused||phase!=='flight'||!flight||flight.from!==1||lungeCooldown>0||autoReachFlight||normalJumpOrReachActive())return;const cost=network?6:localActionCost('lunge');if(exhausted(human)||stamina<cost){message('Recover stamina');return;}if(network)setStamina(stamina-cost);else changeLocalEnergy(human,-cost);lungeLeft=.52;lungeCooldown=1.15;hit('net',.58,'lungeNet');message('LUNGE • reach for the shuttle');}
function dive(){if(runtimeStatus.recovering||onlineMenuOpen||network&&!networkConnected)return;if(network?.role==='guest'){network.sendInput?.({action:'dive'});return;}if(paused||phase!=='flight'||flight.from!==1||diveCooldown>0||exhausted(human)||stamina<(network?12:localActionCost('dive'))||autoReachFlight||normalJumpOrReachActive())return;if(network)setStamina(stamina-12);else changeLocalEnergy(human,-localActionCost('dive'));diveLeft=.72;diveCooldown=2.2;lungeLeft=.62;hit('net',.58,'diveNet');message('DIVE SAVE • recover after landing');}
function sprint(source='button'){if(!canControl()||joySprintActive||serviceDistractionPartner(human))return false;if(network?.role==='guest'){if(source==='joystick'&&stamina<7)return false;network.sendInput?.({action:'sprint'});return true;}if(sprintCooldown>0||exhausted(human)||stamina<(network?7:localActionCost('sprint'))||source==='joystick'&&(lungeLeft>0||diveLeft>0))return false;if(source==='joystick'&&!network)joySprintActive=true;else sprintLeft=.78;sprintCooldown=1.05;if(network)setStamina(stamina-4);else changeLocalEnergy(human,-localActionCost('sprint'));message('SPRINT • move to reach the shuttle');return true;}
// Split is a short movement boost, not an automatic move. A native tap
// should show acknowledgement immediately, even before the next fixed tick.
function syncSplitFeedback(){
 const el=$('split'),state=!canControl()?'inactive':splitLeft>0?'active':splitCooldown>0?'cooldown':exhausted(human)||stamina<(network?3:localActionCost('split'))?'low-energy':'ready';
 el.classList.toggle('active',state==='active');
 if(el.dataset.splitState===state)return;el.dataset.splitState=state;
 const hint={inactive:'Split step available during play',active:'Split step active — move now',cooldown:'Split step recovering', 'low-energy':'Recover stamina for split step',ready:'Split step — then move to react faster'}[state];
 el.title=hint;el.setAttribute('aria-description',hint);
}
function splitStep(){
 if(!canControl()||serviceDistractionPartner(human))return;if(network?.role==='guest'){network.sendInput?.({action:'split'});return;}
 if(splitCooldown>0||exhausted(human)||stamina<(network?3:localActionCost('split'))){
  syncSplitFeedback();
  // A blocked retry must not replace a live hit/shot/point cue.
  if(phase==='ready'||$('callout').textContent.startsWith('SPLIT STEP'))message(splitCooldown>0?'SPLIT STEP • recovering':'SPLIT STEP • recover stamina');
  return;
 }
 splitLeft=.36;splitCooldown=.72;if(network)setStamina(stamina-2);else changeLocalEnergy(human,-localActionCost('split'));syncSplitFeedback();message('SPLIT STEP • move now');
}
function tapControl(el,fn){
 el.addEventListener('touchstart',e=>{consume(e);fn();},{passive:false});
 el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;consume(e);fn();});
 el.addEventListener('click',e=>{if(e.detail===0)fn();});
}
function chargeControl(el,fn){
 let id=null,kind=null,started=0,token=null,slideCombo=null,slideTarget=null;
 const reset=()=>{id=null;kind=null;token=null;slideCombo=null;if(slideTarget)slideTarget.classList.remove('chosen');slideTarget=null;el.classList.remove('chosen');};
 inputResetters.add(reset);
 function start(nextId,nextKind){
  if(id!==null)reset();if(!canControl())return;
  id=nextId;kind=nextKind;started=performance.now();token=phase==='flight'?flight:'serve';activeCharge={started,owner:el,commit:finish};el.classList.add('chosen');
 }
 function finish(){
  if(id===null)return;const oldToken=token,combo=slideCombo,ms=performance.now()-started,power=chargePower(ms,true,smartButtonFor(el)||el.dataset.mobileShot);
  reset();if(activeCharge?.owner===el)activeCharge=null;
  // Same release validity as keyboard and canvas mouse: a charge cannot
  // transfer to a replacement flight, nor fire during a point break.
  if(!canControl()||oldToken!==(phase==='flight'?flight:'serve'))return;
  if(combo&&phase==='flight'){strokeAim=-1;hit(combo,power,combo==='smash'?'backhandSmash':'backhandDrop');}else fn(power);
 }
 function cancel(){reset();if(activeCharge?.owner===el){activeCharge=null;resetServeChargeMeter();}}
 el.addEventListener('touchstart',e=>{const t=e.changedTouches[0];if(!t)return;consume(e);start(t.identifier,'touch');},{passive:false});
 document.addEventListener('touchend',e=>{if(kind==='touch'&&touchBy(e.changedTouches,id)){consume(e);finish();}},{passive:false,capture:true});
 if(el.dataset.mobileShot==='backhand')document.addEventListener('touchmove',e=>{if(smartButtonsEnabled()||kind!=='touch')return;const t=touchBy(e.touches,id);if(!t)return;const target=document.elementFromPoint?.(t.clientX,t.clientY)?.closest?.('[data-mobile-shot]');if(target&&['smash','drop'].includes(target.dataset.mobileShot)){slideCombo=target.dataset.mobileShot;if(slideTarget&&slideTarget!==target)slideTarget.classList.remove('chosen');slideTarget=target;target.classList.add('chosen');consume(e);}},{passive:false,capture:true});

 document.addEventListener('touchcancel',e=>{if(kind==='touch'&&(touchBy(e.changedTouches,id)||!touchBy(e.touches,id)))cancel();},{passive:true,capture:true});
 el.addEventListener('pointerdown',e=>{if(e.pointerType==='touch')return;consume(e);start(e.pointerId,'pointer');if(id!==null)try{el.setPointerCapture(id);}catch{}});
 document.addEventListener('pointerup',e=>{if(kind==='pointer'&&e.pointerId===id){consume(e);finish();}},{capture:true});
 for(const event of ['pointercancel','lostpointercapture'])document.addEventListener(event,e=>{if(kind==='pointer'&&e.pointerId===id)cancel();},{capture:true});
 el.addEventListener('click',e=>{if(e.detail===0)fn(.58);});
}
document.querySelectorAll('[data-mobile-shot]').forEach(b=>chargeControl(b,power=>{const smart=smartButtonFor(b);if(smart)smartButtonShot(smart,power);else if(!smartButtonsEnabled())mobileShot(b.dataset.mobileShot,power);}));
tapControl($('sprint'),sprint);tapControl($('split'),splitStep);tapControl($('jump'),jump);tapControl($('lunge'),lunge);tapControl($('dive'),dive);tapControl($('bhToggle'),toggleBackhandMode);
// Swipe gestures select the same existing physical stroke/charge pipeline.
// The gesture owner is private metadata, never a synthetic button click.
const swipeOwner={dataset:{mobileShot:''}};
const trickInputAvailable=()=>!network&&!!renderer&&!webglContextLost&&proModelStatus==='ready'&&!!human.pro&&!!trickPoseEligible&&(phase==='menu'||phase==='result'||mode!=='practice'||!!trainingTrick());
const swipeAvailable=typeof document.querySelector('.touch-shots')?.append==='function';
// A delayed release belongs to exactly one service opportunity, including
// guest snapshots where the same server may serve again after a scored point.
const swipeServiceTurn=()=>[matchId,gameNumber,points.join(':'),network?.role==='guest'?guestServerSlot:players.indexOf(serverActor()),mode==='practice'?practiceFeeds:completedPoints].join('|');
if(swipeAvailable)resolveSwipeStroke=(await import('./assets/swipe-intent.mjs?v=159')).resolveSwipeStroke;
document.addEventListener('arena:shot-input',e=>{if(e.detail?.mode==='swipe'&&queuedSmartIntent){queued=null;queuedTechnique=null;queuedSmartIntent=null;}syncTouchLabels();});
const swipeMode=swipeAvailable?(await import('./assets/swipe-shot.mjs?v=165')).installSwipeShotMode({
 canSwitch:()=>phase==='menu'||phase==='result'||!broadcastLock&&(paused||mode==='practice'&&!network&&!guidedLesson),
 tricksAvailable:trickInputAvailable,
 begin:()=>canControl()&&!broadcastLock&&!activeCharge&&(phase==='flight'||phase==='ready'&&(humanServing()||trickInputAvailable()))?{matchId,phase,flight,point:completedPoints,feed:practiceFeeds,guestSide:guestFlightSide,serving:phase==='ready'&&humanServing(),serviceTurn:phase==='ready'&&humanServing()?swipeServiceTurn():null,fixedServe:false,localFatigue:!network,trickEligible:trickInputAvailable()&&(phase==='flight'||!humanServing())}:null,
 valid:g=>canControl()&&!broadcastLock&&g.matchId===matchId&&(
  g.phase===phase&&(phase==='flight'?g.flight===flight&&(network?.role!=='guest'||g.guestSide===guestFlightSide):g.serving?humanServing()&&g.serviceTurn===swipeServiceTurn():!humanServing()&&trickInputAvailable())||
  g.trickEligible&&!g.serving&&phase==='flight'&&flight?.from===1&&g.point===completedPoints&&g.feed===practiceFeeds&&(g.phase==='ready'||g.flight?.from===0)),

 armTrick:(armed,state,type=null)=>{if(armed&&state?.flight===flight&&trickInputAvailable()&&state.trickEligible){armedTrickFlight=flight;armedTrickType=isTrickStroke(type)?type:null;if(type){if(flight?.manualTrickAttempt)flight.trickAutoDenied=false;cancelAutoReach();if(queued){queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;}}}else if(!armed&&armedTrickFlight===state?.flight){armedTrickFlight=null;armedTrickType=null;}},
 isServing:()=>phase==='ready'&&humanServing()&&!paused,
 servePowerGrade:(power,elevation)=>swipeServePowerGrade(mode,power,elevation),
 targetDepth:(g,power)=>{if(g.state.serving)return swipeServeProfile(mode,power,g.elevation).depth;return rallyTargetDepth(g.length);},
 stamina:()=>stamina,backhand:()=>bhMode,
 guideLabel:(type,normal)=>bhMode&&['forehand','drop','smash'].includes(type)?'BH '+normal:normal,
 label:(type,g)=>contextSwipe(g?{type,velocity:g.velocity,length:g.length,soft:g.soft,fastAttack:g.fastAttack,downward:!!g.downward,backhand:bhMode,trickRequested:!!g.trickRequested,requestedTrickType:g.requestedTrickType||null}:null)?.label||(type==='forehand'&&bhMode?'BH CLEAR':type==='forehand'?'CLEAR':type==='backhand'?'BACKHAND':type==='smash'&&bhMode?'BH SMASH':type==='drop'&&bhMode?'BH DROP':type==='smash'&&jumpLeft>0?'JUMP SMASH':type.toUpperCase()),
 select:(type,started,g)=>{swipeOwner.dataset.mobileShot=type;activeCharge={started,owner:swipeOwner,powerAt:g.powerAt,onPower:g.paintPower,serveIntent:()=>g.state.serving?{power:g.powerAt(),elevation:g.elevation}:null,swipeIntent:()=>({type:g.type,velocity:g.velocity,length:g.length,soft:g.soft,fastAttack:g.fastAttack,downward:!!g.downward,backhand:bhMode,trickRequested:!!g.trickRequested,requestedTrickType:g.requestedTrickType||null})};const power=g.powerAt(started);paintPower(power);paintChargeGauge(power)},
 cancel:()=>{if(activeCharge?.owner===swipeOwner){activeCharge=null;resetServeChargeMeter();}},
 release:(type,started,g,power)=>{if(activeCharge?.owner===swipeOwner)activeCharge=null;paintPower(power,g.state.serving?'swipe':null,g.elevation,!g.state.serving);if((g.state.phase!==phase||g.state.flight!==flight||g.state.phase==='ready'&&!g.state.serving)&&!g.requestedTrickType)return;mobileShot(type,power,g.aim,g.state.serving?{type,velocity:g.velocity,serve:true,elevation:g.elevation,launchMultiplier:g.multipliers.launch}:{type,velocity:g.velocity,length:g.length,launchMultiplier:g.multipliers.launch*(g.requestedTrickType?1:(g.breakdown?.launchResponse??1)),soft:g.soft,fastAttack:g.fastAttack,downward:!!g.downward,backhand:bhMode,trickRequested:!!g.trickRequested,requestedTrickType:g.requestedTrickType||null})}
}):null;
if(swipeMode)inputResetters.add(swipeMode.cancel);

// Controller movement and the optional right aiming stick are independent
// of the left touch joystick. Aim is captured at shot RELEASE, not at
// delayed contact, so moving after releasing cannot redirect a shot.
let touchAim={x:0,z:0},touchAimPointer=null;
const padAimWorld=axis=>Math.hypot(axis.x,axis.z)>.001?{x:clamp(axis.x*Math.cos(actualYaw)+axis.z*Math.sin(actualYaw),-1,1),depth:clamp(-(axis.z*Math.cos(actualYaw)-axis.x*Math.sin(actualYaw)),-1,1)}:null;
const touchStickAim=()=>smartButtonsEnabled()?padAimWorld(touchAim):null;
const controllerDOM=typeof stage.append==='function'&&typeof document.head?.append==='function';
const padCss=document.createElement('link');padCss.rel='stylesheet';padCss.href='./assets/gamepad-controls.css?v=158';padCss.addEventListener('load',()=>window.ArenaTouchLayout?.apply?.());if(controllerDOM)document.head.append(padCss);
const padStatus=document.createElement('div');padStatus.id='arena-controller-status';padStatus.hidden=true;padStatus.setAttribute('role','status');if(controllerDOM)stage.append(padStatus);
gamepadInput=createGamepadInput({
 canControl:()=>canControl()&&!broadcastLock&&!runtimeSimulationBlocked()&&!document.hidden&&document.hasFocus(),
 canPause:()=>!broadcastLock&&!runtimeSimulationBlocked()&&!document.hidden&&document.hasFocus()&&!document.querySelector('dialog[open]')&&['flight','ready','point','ending','nextgame','interval','recovery'].includes(phase),
 token:()=>phase==='flight'?(network?.role==='guest'?'guest:'+matchId+':'+gameNumber+':'+points.join(':')+':'+guestFlightSide:flight):'serve:'+matchId+':'+points.join(':')+':'+server,
 canCharge:()=>!activeCharge&&!keyboardCharge&&!mouseGesture,
 onMove:axis=>{gamepadX=axis.x;gamepadZ=axis.z;},
 onStatus:status=>{const hidden=!status||!['flight','ready'].includes(phase)||paused||onlineMenuOpen||!!broadcastLock;if(padStatus.hidden!==hidden)padStatus.hidden=hidden;const text=status==='CONTROLLER READY'?'PAD · A ATTACK · X DEFEND · B SMASH · Y JUMP':status;if(padStatus.textContent!==text)padStatus.textContent=text;},
 onShot:(action,held,aim)=>smartButtonShot(action,chargePower(held,true,action==='defend'?'drop':action),padAimWorld(aim),true),
 onAction:action=>({jump,lunge,dive,sprint,split:splitStep})[action]?.(),
 onPause:togglePause
});
inputResetters.add(()=>gamepadInput.reset());
const AIM_STORE='arena.touch-aim.v1';
let touchAimEnabled=false;try{touchAimEnabled=localStorage.getItem(AIM_STORE)==='true';}catch{}
const aimStick=document.createElement('div');aimStick.id='aimStick';aimStick.className='arena-aim-stick';aimStick.setAttribute('role','group');aimStick.setAttribute('aria-label','Right analog aiming stick');aimStick.innerHTML='<i class="aim-depth">DEEP ▲</i><i class="aim-left">◀</i><i class="aim-right">▶</i><i class="aim-short">▼ SHORT</i><div class="arena-aim-knob">AIM</div>';if(controllerDOM)document.querySelector('.mobile-controls')?.append(aimStick);
const aimKnob=aimStick.querySelector('.arena-aim-knob');
function clearTouchAim(){const id=touchAimPointer;touchAimPointer=null;touchAim={x:0,z:0};if(aimStick.dataset)delete aimStick.dataset.aimLatched;if(aimKnob?.style)aimKnob.style.transform='translate(-50%,-50%)';if(id!==null&&aimStick.hasPointerCapture?.(id))try{aimStick.releasePointerCapture(id)}catch{}}
function positionTouchAim(event){const r=aimStick.getBoundingClientRect(),radius=Math.max(1,Math.min(r.width,r.height)*.36);touchAim=radialStick((event.clientX-r.left-r.width/2)/radius,(event.clientY-r.top-r.height/2)/radius,.12);aimKnob.style.transform='translate(calc(-50% + '+(touchAim.x*Math.min(22,radius*.72))+'px),calc(-50% + '+(touchAim.z*Math.min(22,radius*.72))+'px))';}
aimStick.addEventListener('pointerdown',event=>{if(!canControl()||broadcastLock||!smartButtonsEnabled()||touchAimPointer!==null)return;event.preventDefault();touchAimPointer=event.pointerId;aimStick.setPointerCapture?.(event.pointerId);positionTouchAim(event);});
aimStick.addEventListener('pointermove',event=>{if(event.pointerId===touchAimPointer){event.preventDefault();positionTouchAim(event);}});
aimStick.addEventListener('pointerup',event=>{if(event.pointerId===touchAimPointer){touchAimPointer=null;aimStick.dataset.aimLatched=String(Math.hypot(touchAim.x,touchAim.z)>.001);}});
for(const type of ['pointercancel','lostpointercapture'])aimStick.addEventListener(type,event=>{if(event.pointerId===touchAimPointer)clearTouchAim();});
inputResetters.add(clearTouchAim);
function syncTouchAim(){document.body.dataset.touchAim=String(touchAimEnabled);if(!touchAimEnabled||!smartButtonsEnabled())clearTouchAim();document.querySelectorAll('[data-arena-touch-aim]').forEach(e=>{e.checked=touchAimEnabled;});window.ArenaTouchLayout?.apply?.();}
function setTouchAim(value){touchAimEnabled=!!value;try{localStorage.setItem(AIM_STORE,String(touchAimEnabled));}catch{}syncTouchAim();return touchAimEnabled;}
document.addEventListener('arena:shot-input',syncTouchAim);
function mountPadPrefs(root){if(!root||root.querySelector('.arena-controller-prefs'))return;const details=document.createElement('details');details.className='arena-controller-prefs';details.innerHTML='<summary>Controller & dual-stick controls</summary><p>Standard USB / Bluetooth controller</p><dl><dt>Left stick / D-pad</dt><dd>Move</dd><dt>Right stick</dt><dd>Direction + depth (aim)</dd><dt>A / Cross</dt><dd>Attack / flick serve</dd><dt>X / Square</dt><dd>Defend / short serve</dd><dt>B / Circle</dt><dd>Smash</dd><dt>Y / Triangle</dt><dd>Jump</dd><dt>LB / L1 · RB / R1</dt><dd>Split step · Sprint</dd><dt>LT / L2 · RT / R2</dt><dd>Lunge · Dive</dd><dt>Start / Options</dt><dd>Pause / resume</dd></dl><p>Hold a shot button to charge; release to hit. Keyboard and swipe stay available.</p><label><input type="checkbox" data-arena-touch-aim> Optional right aim stick (touch Buttons mode)</label><small>In Buttons mode, drag AIM and release, then release a shot button; the target is held for that shot. Up = deep, down = short. Tap centre to clear.</small>';root.append(details);const checkbox=details.querySelector('input');checkbox.checked=touchAimEnabled;checkbox.onchange=()=>setTouchAim(checkbox.checked);}
function syncPadPrefs(){const career=document.querySelector('#arena-career');if(career){const controls=[...career.querySelectorAll('.ac-card')].find(e=>e.querySelector('h2')?.textContent==='Controls');mountPadPrefs(controls);}mountPadPrefs(document.querySelector('#pauseOverlay .panel'));}
let padPrefsObserver=null;function observePadPrefs(){const career=document.querySelector('#arena-career');if(!career)return false;if(!padPrefsObserver){padPrefsObserver=new MutationObserver(syncPadPrefs);padPrefsObserver.observe(career,{childList:true,subtree:true});syncPadPrefs();}return true;}if(controllerDOM){syncPadPrefs();if(!observePadPrefs()&&typeof MutationObserver==='function'){const pending=new MutationObserver(()=>{if(observePadPrefs())pending.disconnect();});pending.observe(document.body,{childList:true});}syncTouchAim();}
window.ArenaController={getState:()=>({connected:gamepadInput.connected,move:gamepadInput.move,aim:gamepadInput.aim,charging:gamepadInput.charge?.action??null,touchAimEnabled,touchAim:{...touchAim}}),setTouchAim};

document.addEventListener('arena:shot-input',()=>{paintTrainingCoach();if(guidedLesson)paintLesson(true);});

$('lite').textContent=renderer?'LITE MODE':'3D MODE';
$('lite').onclick=()=>{if(!['menu','result'].includes(phase))return;let u=new URL(location.href);if(renderer)u.searchParams.set('lite','1');else u.searchParams.delete('lite');location.href=u.toString();};
// The court and HUD are game controls, not selectable document content.
const editableTarget=e=>e&&typeof e.closest==='function'&&e.closest('input,textarea,select,[contenteditable="true"]');
document.addEventListener('contextmenu',e=>{if(!editableTarget(e.target))e.preventDefault();},{capture:true});
document.addEventListener('selectstart',e=>{if(!editableTarget(e.target))e.preventDefault();},{capture:true});
document.addEventListener('dragstart',e=>{if(!editableTarget(e.target))e.preventDefault();},{capture:true});
// Suppress Safari's native zoom gestures while preserving simultaneous joystick/shot pointers.
const gameTouches=()=>mobileUI&&!['menu','result'].includes(phase)&&!paused;
const noGestureZoom=e=>{if(mobileUI&&e.cancelable)e.preventDefault();};
for(const name of ['gesturestart','gesturechange','gestureend'])document.addEventListener(name,noGestureZoom,{passive:false,capture:true});
document.addEventListener('dblclick',e=>{if(mobileUI&&e.cancelable&&!editableTarget(e.target))e.preventDefault();},{passive:false,capture:true});
document.addEventListener('selectionchange',()=>{const selection=window.getSelection?.();if(selection&&!selection.isCollapsed){const node=selection.anchorNode;const element=node?.nodeType===1?node:node?.parentElement;if(element&&!editableTarget(element))selection.removeAllRanges();}});

document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{selectedMode=b.dataset.mode;setMode(selectedMode);document.querySelectorAll('[data-mode]').forEach(a=>a.classList.toggle('selected',a===b));$('start').textContent=selectedMode==='doubles'?'PLAY DOUBLES':selectedMode==='practice'?'START PRACTICE':'PLAY SINGLES';$('games').disabled=selectedMode==='practice';$('target').disabled=selectedMode==='practice';resetPositions();positionBird();score();});
$('difficulty').onchange=()=>{difficulty=+$('difficulty').value;score();};
function toggleDesktopControls(){if(mobileUI)return;const compact=document.body.classList.toggle('desktop-immersive');$('desktopControlToggle').setAttribute('aria-pressed',String(!compact));$('desktopControlToggle').textContent=compact?'KEYS':'HIDE KEYS';resize();}
$('desktopControlToggle').onclick=toggleDesktopControls;$('desktopBhToggle').onclick=toggleBackhandMode;
function paintCameraControls(){const label=LIVE_CAMERA_LABELS[cameraMode]||'Action';for(const opt of ($('cameraMode').options||[]))if(Object.hasOwn(LIVE_CAMERA_LABELS,opt.value))opt.textContent=LIVE_CAMERA_LABELS[opt.value];$('centerCam').title='Camera: '+label+' · next view';$('centerCam').setAttribute('aria-label','Camera: '+label+'. Switch to next view');$('centerCam').textContent=({action:'ACT',behind:'REAR',free:'DIAG',tv:'SIDE',high:'TOP'})[cameraMode]||'CAM';$('cameraToggle').textContent='CAMERA: '+label.toUpperCase();}
function centerView(){viewYaw=0;viewTilt=0;cameraZoom=1;updateCamera(.16,true);message('CAMERA CENTERED');}
function setLiveCameraMode(next){if(!Object.hasOwn(LIVE_CAMERA_LABELS,next)||broadcastLock||webglContextLost)return false;cameraMode=next;$('cameraMode').value=next;viewYaw=0;viewTilt=0;cameraZoom=1;actionOrbit=0;paintCameraControls();updateCamera(.016);return true;}
function cycleLiveCamera(){return setLiveCameraMode(LIVE_CAMERA_ORDER[(LIVE_CAMERA_ORDER.indexOf(cameraMode)+1)%LIVE_CAMERA_ORDER.length]);}
$('centerCam').onclick=cycleLiveCamera;
$('cameraToggle').onclick=cycleLiveCamera;
let cameraTouch=null,cameraPointer=null,lastLookX=0,lastLookY=0,mouseGesture=null;
const swipeCameraLocked=()=>swipeMode?.get()==='swipe';
function syncSwipeCameraLock(){const locked=swipeCameraLocked();$('centerCam').disabled=false;$('cameraToggle').disabled=false;paintCameraControls();if(locked){cameraTouch=null;cameraPointer=null;mouseGesture=null;viewYaw=0;viewTilt=0;cameraZoom=1;updateCamera(.16,true);}}
document.addEventListener('arena:shot-input',syncSwipeCameraLock);syncSwipeCameraLock();
function cameraLookMove(t){if(swipeCameraLocked())return;const dx=t.clientX-lastLookX,dy=t.clientY-lastLookY;lastLookX=t.clientX;lastLookY=t.clientY;
 const bound=cameraMode==='free'?Math.PI:1.12;viewYaw=clamp(viewYaw-dx*.007,-bound,bound);viewTilt=clamp(viewTilt+dy*.028,-2.7,5.2);}
function startCameraLook(t){lastLookX=t.clientX;lastLookY=t.clientY;}
canvas.addEventListener('touchstart',e=>{if(swipeCameraLocked()||!canControl()||cameraTouch!==null)return;let t=e.changedTouches[0];if(!t)return;consume(e);cameraTouch=t.identifier;startCameraLook(t);},{passive:false});
document.addEventListener('touchmove',e=>{if(swipeCameraLocked()||cameraTouch===null)return;const t=touchBy(e.touches,cameraTouch);if(!t){cameraTouch=null;return;}consume(e);cameraLookMove(t);},{passive:false,capture:true});
for(const name of ['touchend','touchcancel'])document.addEventListener(name,e=>{if(cameraTouch!==null&&(touchBy(e.changedTouches,cameraTouch)||!touchBy(e.touches,cameraTouch)))cameraTouch=null;},{capture:true});
canvas.addEventListener('wheel',e=>{if(swipeCameraLocked()){if(e.cancelable)e.preventDefault();return}if(!canControl())return;e.preventDefault();cameraZoom=clamp(cameraZoom*Math.exp(-e.deltaY*.0012),.72,1.45);updateCamera(.16,true);message('ZOOM '+Math.round(cameraZoom*100)+'%');},{passive:false});
canvas.addEventListener('pointerdown',e=>{if(swipeCameraLocked()||e.pointerType==='touch'||!canControl()||![0,2].includes(e.button))return;consume(e);if(mouseGesture&&cameraPointer===e.pointerId){mouseGesture.buttons|=1<<e.button;mouseGesture.chord=(mouseGesture.buttons&5)===5;return;}cameraPointer=e.pointerId;mouseGesture={x:e.clientX,y:e.clientY,button:e.button,buttons:1<<e.button,started:performance.now(),dragged:false,serve:phase==='ready'&&humanServing(),token:phase==='flight'?flight:'serve'};paintPower(chargePower(0,false));startCameraLook(e);try{canvas.setPointerCapture(e.pointerId)}catch{}});
document.addEventListener('mousedown',e=>{if(!swipeCameraLocked()&&mouseGesture&&[0,2].includes(e.button)){mouseGesture.buttons|=1<<e.button;if((mouseGesture.buttons&5)===5||(e.buttons&3)===3){mouseGesture.chord=true;consume(e);}}},{capture:true});
document.addEventListener('pointermove',e=>{if(!swipeCameraLocked()&&cameraPointer===e.pointerId){if(e.buttons===0){cameraPointer=null;mouseGesture=null;return;}consume(e);if(mouseGesture&&(e.buttons&3)===3)mouseGesture.chord=true;if(mouseGesture&&Math.hypot(e.clientX-mouseGesture.x,e.clientY-mouseGesture.y)>7)mouseGesture.dragged=true;if(mouseGesture?.dragged)cameraLookMove(e);}},{capture:true,passive:false});
document.addEventListener('pointerup',e=>{if(swipeCameraLocked()||cameraPointer!==e.pointerId)return;if(mouseGesture?.chord&&e.buttons!==0)return;const g=mouseGesture;cameraPointer=null;mouseGesture=null;if(!g||g.dragged||!canControl()||g.token!==(phase==='flight'?flight:'serve'))return;consume(e);const power=chargePower(performance.now()-g.started,true,!g.serve&&!g.chord&&!g.combo&&g.button===2?'forehand':null);if(g.serve&&phase==='ready'&&humanServing())hit(g.button===0?'drop':'clear',power);else if(phase==='flight'){if(g.combo){strokeAim=-1;hit(g.combo==='backhandSmash'?'smash':'drop',power,g.combo);}else mobileShot(g.chord?'smash':g.button===0?'backhand':'forehand',power);}},{capture:true});
for(const name of ['pointercancel','lostpointercapture'])document.addEventListener(name,e=>{if(cameraPointer===e.pointerId){cameraPointer=null;mouseGesture=null;resetServeChargeMeter();}},{capture:true});
inputResetters.add(()=>{cameraTouch=null;cameraPointer=null;mouseGesture=null;});


function arenaStats(){return {matchId,completedPoints,mode,difficulty,target,games:gamesMax,gameNumber,points:[...points],gamesWon:[...gamesWon],gameScores:gameScores.map(x=>[...x]),courtEnd,won:gamesWon[0]>gamesWon[1],totalHits,partnerHits,longestRally:longest,topSmash:Math.round(best),practiceFeeds,practiceReturns,drill:drillKind,drillStreak,drillBest,drillFaults,durationMs:Math.max(0,Date.now()-matchStartedAt),phase};}
// CPU-only appearance cache. The two variants reuse already-loaded source
// templates; detached rig and pose-driver groups cannot leak into the court.
// Preview may borrow a cached CPU variant only while the match is stopped.
function applyRivalAppearance(profile){
 if(!renderer||!rivalVariants.male||!cpu.pro)return false;
 try{
  const next=rivalVariants.male;
  if(cpu.pro!==next){
   const old=cpu.pro;old.group.removeFromParent();old.driver?.group?.removeFromParent();
   cpu.root.add(next.group);if(next.driver?.group){cpu.root.add(next.driver.group);next.driver.group.visible=false;}
   cpu.pro=next;cpu.footTargets=null;cpu.splitVisual=null;cpu.backhandPivot=null;
  }
  const palette=profile.id==='balanced'?{shirt:'#ee795b',shorts:'#182534',racket:'#ee795b'}:{shirt:profile.jersey,shorts:'#182534',skin:profile.skin,hair:profile.hair,racket:profile.accent};
  const mid=retargetedModelId(next);
  if(mid==='mixamo-pro-4k'&&mixamoPro4KModule?.applyMixamoPro4KAppearance)mixamoPro4KModule.applyMixamoPro4KAppearance(next,palette);
  else blenderMaleModule?.applyBlenderMaleAppearance?.(next,palette);
  rivalDisplayId=profile.id;return true;
 }catch(e){console.warn('Rival appearance unavailable',e);return false;}
}
function drawRivalPreview(target,id){
 if(!renderer||phase!=='menu'||proModelStatus!=='ready')return false;
 const before=rivalProfile(rivalDisplayId),selected=rivalProfile(id);
 try{
  if(!applyRivalAppearance(selected))return false;
  animatePlayer(cpu,0);
  return drawAvatarPreview(target,{rivalActor:true,zoom:1.18,yawDegrees:-12});
 }finally{
  if(rivalDisplayId!==before.id){applyRivalAppearance(before);animatePlayer(cpu,0);}
 }
}
function startExternalMatch(o={}){
 if(!network&&!o.multiplayer&&webglContextLost){message('Graphics unavailable • waiting for recovery');return false;}
 if(renderer&&proModelStatus!=='ready'){message(proModelStatus==='error'?'Athlete model did not load • retry':'Loading athlete model…');return false;}
 activeRivalProfile=!network&&!o.multiplayer&&o.source!=='cup'&&o.mode!=='practice'?rivalProfile(o.rivalProfile):rivalProfile('balanced');
 applyRivalAppearance(activeRivalProfile);
 broadcastOptions={intro:!o.multiplayer&&o.broadcastIntro==='on',replay:!o.multiplayer&&o.broadcastReplay==='on',source:o.source,opponent:typeof o.opponent==='string'?o.opponent.slice(0,45):activeRivalProfile.id!=='balanced'?activeRivalProfile.name:null};
 nextStadium=null;setVenue(!o.multiplayer&&!network?(o.source==='cup'?o.venue:['quick','training'].includes(o.source)?o.stadium:'centre'):'centre');
 guidedRequested=o.guided===true&&o.mode==='practice'&&!o.multiplayer;
 if(o.graphics)setGraphicsQuality(o.graphics,{persist:!o.graphicsTransient});
 requestedSeed=Number.isSafeInteger(o.seed)&&o.seed>=0&&o.seed<=0xffffffff?o.seed>>>0:null;
 selectedMode=['singles','doubles','practice'].includes(o.mode)?o.mode:'singles';
 const d=Number(o.difficulty);$('difficulty').value=String(Number.isFinite(d)?clamp(Math.floor(d),0,3):0);
 $('target').value=String([7,15,21].includes(+o.target)?+o.target:21);$('games').value=String(+o.games===3?3:1);
 $('cameraMode').value=['behind','action','tv','high','free'].includes(o.camera)?o.camera:'action';
 drillKind=['smash','net','defense','tutorial',...Object.keys(SHOT_DRILLS)].includes(o.drill)?o.drill:'tutorial';
 shotTraining=selectedMode==='practice'&&!!SHOT_DRILLS[drillKind]&&(o.shotTraining===true||!['smash','net'].includes(drillKind));
 if(shotTraining&&SHOT_DRILLS[drillKind].trick&&!renderer){message('Trick training requires full 3D');return false;}
 const layoutReach=window.ArenaTouchLayout?.getReachAssist?.();
 if(['auto','manual'].includes(layoutReach))setAutoReach(layoutReach==='auto');
 else if(!o.multiplayer&&!network&&['auto','manual'].includes(o.reachAssist))setAutoReach(o.reachAssist==='auto');
 setAssist(!guidedRequested&&o.assist!==false&&o.footwork!=='manual');
 begin();
}
function isRemoteActor(p){return network?.role==='host'&&remoteControls.has(players.indexOf(p));}
function connectNetwork(o){if(!o||!['host','guest'].includes(o.role))throw Error('Invalid network role');stopHostHeartbeat();onlineRestarted=false;network={role:o.role,localSlot:clamp(Number(o.localSlot)||0,0,3),memberNames:Object.fromEntries((Array.isArray(o.members)?o.members:[]).filter(m=>Number.isInteger(m.slot)&&m.slot>=0&&m.slot<4&&typeof m.name==='string').map(m=>[m.slot,m.name])),sendInput:payload=>o.sendInput?.({...payload,matchId}),cancelInput:o.cancelInput,sendSnapshot:o.sendSnapshot};paintOnlineOptions();remoteControls.clear();guestServerSlot=0;guestReadyReceiverSlot=o.role==='guest'?1:null;guestServiceCountdown=null;guestLastSeq=-1;lastNetSent=0;networkConnected=true;guestShuttleTarget=guestRotationTarget=null;guestFlightSide=null;guestRallyForecast=null;for(const p of players){p.visualX=p.x;p.visualZ=p.z;}
 startHostHeartbeat();
 if(o.role==='host')for(const i of o.remoteSlots||[]){const slot=Number(i);if([1,2,3].includes(slot))remoteControls.set(slot,{x:0,z:0,at:-Infinity,shot:null,boostUntil:0,boostCooldown:0,jumpUntil:0,lungeUntil:0,lungeCooldown:0,diveUntil:0,diveCooldown:0,autoReach:false,autoReachFlight:null,autoReachKind:null,manualUntil:0,assist:true,energy:100,hits:0,topSmash:0,seq:-1});}
}
function setNetworkConnected(connected){networkConnected=!!connected;paintServiceClock();if(!connected){clearContactFeedback();cancelAutoReach();clearMovement();queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;remoteControls.forEach(c=>{cancelRemoteAutoReach(c);c.x=c.z=0;c.at=-Infinity;c.shot=null});message('Connection interrupted • reconnect to continue');}return networkConnected;}
function disconnectNetwork(){stopHostHeartbeat();setOnlineOptions(false);network=null;onlineRestarted=false;paintOnlineOptions();networkConnected=true;remoteControls.clear();guestMarkerColor=null;guestShuttleTarget=guestRotationTarget=null;guestFlightSide=null;guestRallyForecast=null;clearMovement();}
function receiveInput(slot,payload){if(network?.role!=='host'||!payload||typeof payload!=='object')return false;const c=remoteControls.get(Number(slot));if(!c||payload.matchId!==undefined&&payload.matchId!==matchId||onlineRestarted&&payload.matchId!==matchId)return false;
 if(Number.isFinite(payload.seq)){if(payload.seq<=c.seq)return false;c.seq=payload.seq;}
 if(Number.isFinite(payload.moveX)&&Number.isFinite(payload.moveZ)){c.x=clamp(payload.moveX,-1,1);c.z=clamp(payload.moveZ,-1,1);c.at=clock;if(typeof payload.assist==='boolean')c.assist=payload.assist;if(typeof payload.autoReach==='boolean')c.autoReach=payload.autoReach;if(!c.assist||!c.autoReach||Math.hypot(c.x,c.z)>.06)cancelRemoteAutoReach(c);}
 const allowed=['clear','forehand','backhand','drive','drop','net','smash'];
 if(payload.action==='shot'&&allowed.includes(payload.shot)&&((phase==='ready'&&serverActor()===players[slot])||(phase==='flight'&&flight&&flight.from!==slot%2))){const technique=Object.hasOwn(STROKES,payload.technique)&&!isTrickStroke(payload.technique)?payload.technique: ['forehand','backhand'].includes(payload.shot)?payload.shot:null;const g=payload.swipe,swipe=g&&['forehand','backhand','drive','drop','net','smash'].includes(g.type)&&Number.isFinite(g.velocity)&&Number.isFinite(g.aim)?{type:g.type,velocity:clamp(g.velocity,0,8),...(Number.isFinite(g.length)?{length:clamp(g.length,0,1.25)}:{}),aim:clamp(g.aim,-1,1),backhand:g.backhand===true,downward:g.downward===true,...(Number.isFinite(g.launchMultiplier)?{launchMultiplier:clamp(g.launchMultiplier,0,1)}:{}),...(g.serve===true&&Number.isFinite(g.elevation)?{serve:true,elevation:clamp(g.elevation,-1,1)}:{})}:null;c.shot={inputT:flight?flight.t/flight.duration:0,shot:payload.shot==='forehand'||payload.shot==='backhand'?'clear':payload.shot,technique,power:clamp(Number(payload.power)||.58,.05,1),token:phase==='ready'?'serve':flight,swipe,stickAim:swipe?null:sanitizeStickAim(payload.stickAim),smart:isSmartButton(payload.smart)?payload.smart:null};}
 if(!['ready','flight'].includes(phase))return true;
 if(['sprint','split'].includes(payload.action)&&!serviceDistractionPartner(players[slot])&&clock>=c.boostCooldown&&c.energy>=(payload.action==='sprint'?7:3)){c.boostUntil=clock+(payload.action==='sprint'?.78:.36);c.boostCooldown=clock+(payload.action==='sprint'?1.05:.72);c.energy-=payload.action==='sprint'?4:2;}
 if(payload.action==='jump'&&!serviceDistractionPartner(players[slot])&&clock>=c.jumpUntil&&c.energy>=8){c.energy-=8;c.jumpUntil=clock+.62;}
 if(['lunge','dive'].includes(payload.action)&&flight&&flight.from!==slot%2&&clock>=c.lungeUntil&&clock>=(c.diveUntil||0)&&clock>=c.lungeCooldown&&c.energy>=(payload.action==='dive'?12:6)){const dive=payload.action==='dive';c.energy-=dive?12:6;c.lungeUntil=clock+(dive?.62:.52);c.lungeCooldown=clock+(dive?2.2:1.15);if(dive){c.diveUntil=clock+.72;c.diveCooldown=clock+2.2;}c.shot={shot:'net',technique:dive?'diveNet':'lungeNet',power:.58,inputT:flight.t/flight.duration,token:flight};}
 return true;
}
function stepRemoteActors(dt){for(const [slot,c] of remoteControls){const p=players[slot];if(!p.root.visible)continue;const side=p.side,from=side===1?0:1;let dx=clock-c.at<.5?c.x*side:0,dz=clock-c.at<.5?c.z*side:0;
 c.energy=clamp(c.energy+dt*(phase==='flight'?2:8),0,100);
 const fresh=clock-c.at<.65;
 if(!fresh)cancelRemoteAutoReach(c);
 if(fresh&&Math.hypot(dx,dz)<=.06)maybeRemoteAutoReach(p,c,from);
 if(Math.hypot(dx,dz)>.06&&['ready','flight'].includes(phase)){c.manualUntil=clock+.40;c.energy=Math.max(0,c.energy-dt*(c.boostUntil>clock?10:3));drive(p,p.x+dx*10,p.z+dz*10,dt,(c.boostUntil>clock?8.2:5.6)*(.65+.35*c.energy/100)*Math.min(1,Math.hypot(dx,dz)));}
 else if(fresh&&phase==='flight'&&flight&&flight.from!==from&&flight.receiver===p&&(c.lungeUntil>clock&&(!c.autoReachFlight||c.autoReachFlight===flight)||c.assist&&clock>=c.manualUntil)&&legalLanding(flight)){const zone=flight.plan.zone;drive(p,zone.x,zone.z,dt,c.lungeUntil>clock&&(!c.autoReachFlight||c.autoReachFlight===flight)?(c.autoReachKind==='dive'?REACH_SPEED.dive:REACH_SPEED.lunge):assistSpeed());}
 if(phase==='ready'&&serverActor()===p)positionBird();
 if(!c.shot)continue;if((c.shot.token==='serve'&&phase!=='ready')||(c.shot.token&&c.shot.token!=='serve'&&c.shot.token!==flight)){c.shot=null;continue;}
 if(phase==='ready'&&serverActor()===p){const q=c.shot;c.shot=null;const g=q.swipe?.serve===true?{aim:q.swipe.aim*p.side,elevation:q.swipe.elevation}:null;launch(from,g?swipeServeShot(q.power,g.elevation,mode):q.shot==='drop'||q.shot==='net'?'drop':'clear',true,p,1,g?q.power:.58,null,null,null,false,null,g,null,null,q.stickAim?{x:q.stickAim.x*p.side,depth:q.stickAim.depth}:null,q.swipe?.launchMultiplier);return;}
 if(phase==='flight'&&flight&&flight.from!==from&&legalLanding(flight)&&inContactWindow(p,flight,shuttle.position,flight.t/flight.duration)){const q=c.shot;c.shot=null;const intent=resolveActorSwipe(q.swipe,p,shuttle.position,p.x,c.jumpUntil>clock)||(!q.swipe&&q.smart?contextualSmartFor(q.smart,p,shuttle.position,p.x,p.z,c.jumpUntil>clock,q.power,contactContextFor(p,shuttle.position,p.x,p.z,true,c.jumpUntil>clock)):null),shot=intent?.shot||q.shot;const type=!intent?.variant&&shot==='net'&&c.autoReachFlight===flight&&c.lungeUntil>clock?(c.autoReachKind==='dive'?'diveNet':'lungeNet'):intent?.technique||(shot==='smash'&&c.jumpUntil>clock?'jumpSmash':q.technique);const grade=contactTimingGrade({releaseDelta:((q.inputT??flight.t/flight.duration)-flight.plan.t)*flight.duration,contactDelta:flight.t-flight.plan.t*flight.duration,markerDistance:Math.hypot(p.x-flight.plan.zone.x,p.z-flight.plan.zone.z)});launch(from,shot,false,p,qualityFor(q.inputT??flight.t/flight.duration,Math.hypot(p.x-shuttle.position.x,p.z-shuttle.position.z),q.swipe||q.smart?{planT:flight.plan.t,duration:flight.duration,contactT:flight.t/flight.duration,markerDistance:Math.hypot(p.x-flight.plan.zone.x,p.z-flight.plan.zone.z),speed:Math.hypot(p.vx,p.vz)}:null),q.power,null,type,q.swipe?q.swipe.aim*p.side:null,false,grade,null,q.swipe?.length,intent,q.stickAim?{x:q.stickAim.x*p.side,depth:q.stickAim.depth}:null,q.swipe?.launchMultiplier);return;}
 if(phase==='point'||phase==='interval'||phase==='ending'||phase==='result')c.shot=null;
}}
let snapshotSequence=0;
function arenaSnapshot(){return {seq:++snapshotSequence,tick:simulationTick,mode,phase,points:[...points],gamesWon:[...gamesWon],gameNumber,target,difficulty,matchId,gamesMax,gameScores:gameScores.map(x=>[...x]),courtEnd,longest,elapsedGame,flightFrom:flight?.from??null,rallyForecast:phase==='flight'&&flight?.plan?{shot:flight.serve?'serve':flight.shot,ball:{x:flight.plan.c.x,y:flight.plan.c.y,z:flight.plan.c.z},zone:{x:flight.plan.zone.x,z:flight.plan.zone.z},velocity:rallyVelocity(flight,flight.plan.t)}:null,receiverSlot:flight?players.indexOf(flight.receiver):null,serviceReceiverSlot:flight?.serviceReceiverSlot??null,server,serverSlot:players.indexOf(serverActor()),readyReceiverSlot:phase==='ready'&&readyReceiverActor()?players.indexOf(readyReceiverActor()):null,serviceCountdown:activeServiceCountdown(),stamina,rally,best,formation,liveShuttleMetrics,lastRecordedPoint,shuttle:{position:shuttle.position.toArray(),quaternion:shuttle.quaternion.toArray()},marker:{visible:marker.visible,x:marker.position.x,z:marker.position.z,color:'#'+marker.material.color.getHexString(),state:marker.visible?markerFeedbackState:'hidden'},actors:players.map((p,i)=>({displayName:p.label,energy:i===0?stamina:remoteControls.get(i)?.energy??(network?100:energyOf(p)),...(!network?{exhausted:exhausted(p),exhaustRemaining:Math.max(0,(p.exhaustUntil||0)-clock),boostersRemaining:boosterRemaining(p),boosterCooldown:boosterWait(p),recoveryElapsed:p.recovery?.elapsed??null}:{}),hits:i===0?totalHits:i===2&&!isRemoteActor(p)?partnerHits:remoteControls.get(i)?.hits??0,topSmash:i===0?best:remoteControls.get(i)?.topSmash??0,contact:p.contactPos?.toArray()??null,contactFeedback:p.lastContactFeedback??null,preview:strokePreview(p)?{stroke:strokePreview(p),remaining:flight?Math.max(0,flight.plan.t*flight.duration-flight.t):0}:null,motion:{...p.motion,yaw:p.relativeYaw||0},x:p.x,z:p.z,vx:p.vx,vz:p.vz,stroke:p.stroke,swing:p.swing,swingAge:p.swingAge,strokeDuration:p.strokeDuration,swingMode:p.swingMode,visible:p.root.visible})),message:$('callout').textContent};}
function guestMapping(slot){const ownSide=slot%2,otherSide=1-ownSide,ally=slot===0?2:slot===2?0:slot===1?3:1;return [slot,otherSide,ally,otherSide+2];}
function applySnapshot(s){if(network?.role!=='guest'||!s||!Number.isFinite(s.seq)||s.seq<=guestLastSeq||!Array.isArray(s.actors)||s.actors.length!==4)return false;
 const newMatch=typeof s.matchId==='string'&&s.matchId!==matchId;
 const nextReadyReceiver=Number.isInteger(s.readyReceiverSlot)&&s.readyReceiverSlot>=0&&s.readyReceiverSlot<4?s.readyReceiverSlot:null;
 const readyChange=s.phase==='ready'&&(newMatch||phase!=='ready'||guestServerSlot!==s.serverSlot||guestReadyReceiverSlot!==nextReadyReceiver||points[server]!==s.points[s.server]||gameNumber!==s.gameNumber||courtEnd!==(s.courtEnd??courtEnd));
 if(!newMatch&&broadcastLock?.kind==='replay'&&phase==='result'){guestLastSeq=s.seq;return true;}
 if(newMatch){resetRenderRecovery();lockMatchGraphics();clearContactFeedback();guestContactSequence=0;broadcastLock=null;guestReplayPoint=0;guestReplayLastTick=null;lastRecordedPoint=null;setOnlineOptions(false);clearMovement();resetCinematics();$('setup').classList.add('hidden');$('result').classList.add('hidden');$('onlineResultStatus').hidden=true;for(const p of players){p.footTargets=null;p.lastPose=null;clearRacketRibbon(p.whipRibbon);}guestShuttleTarget=null;guestFlightSide=null;completedPoints=0;matchStartedAt=Date.now();}
 guestLastSeq=s.seq;const map=guestMapping(network.localSlot),turn=network.localSlot%2===0?1:-1,prevPhase=phase;setMode(s.mode==='doubles'?'doubles':'singles');if(newMatch)applyMatchNames();setFormation(s.formation||'READY');phase=s.phase;paused=false;guestServerSlot=s.serverSlot;guestReadyReceiverSlot=nextReadyReceiver;guestServiceCountdown=Number.isInteger(s.serviceCountdown)&&s.serviceCountdown>=0&&s.serviceCountdown<=SERVICE_COUNTDOWN_SECONDS?s.serviceCountdown:null;server=turn===1?s.server:1-s.server;points=turn===1?s.points.slice():s.points.slice().reverse();gamesWon=turn===1?s.gamesWon.slice():s.gamesWon.slice().reverse();gameNumber=s.gameNumber;target=s.target;difficulty=s.difficulty;if(typeof s.matchId==='string')matchId=s.matchId;if(s.gamesMax===1||s.gamesMax===3)gamesMax=s.gamesMax;gameScores=Array.isArray(s.gameScores)?s.gameScores.map(x=>turn===1?[...x]:[...x].reverse()):gameScores;courtEnd=s.courtEnd??courtEnd;longest=s.longest??longest;elapsedGame=s.elapsedGame??elapsedGame;const own=s.actors[map[0]],ally=s.actors[map[2]];stamina=own.energy??s.stamina;totalHits=own.hits??0;partnerHits=ally.hits??0;rally=s.rally;best=own.topSmash??s.best;flight=null;paintShuttleTelemetry(phase==='ready'?null:s.liveShuttleMetrics);
 for(let i=0;i<4;i++){const p=players[i],a=s.actors[map[i]];if(!a)continue;p.x=a.x*turn;p.z=a.z*turn;if(readyChange){p.footTargets=null;p.splitVisual=null;p.backhandPivot=null;p.lastPose=null;p.gaze=undefined;p.visualAutomaticFootwork=null;}if(readyChange||newMatch||s.phase!==prevPhase||!Number.isFinite(p.visualX)||Math.hypot(p.x-p.visualX,p.z-p.visualZ)>2.1||(a.swingMode==='contact'&&a.swingAge<.10)){p.visualX=p.x;p.visualZ=p.z;}p.vx=a.vx*turn;p.vz=a.vz*turn;p.stroke=Object.hasOwn(STROKES,a.stroke)?a.stroke:'ready';p.swing=a.swing;p.swingAge=a.swingAge;p.strokeDuration=a.strokeDuration;p.swingMode=a.swingMode;p.netMotion=a.motion||null;p.netPreview=a.preview&&Object.hasOwn(STROKES,a.preview.stroke)?a.preview:null;p.contactPos=Array.isArray(a.contact)&&a.contact.length===3?v(a.contact[0]*turn,a.contact[1],a.contact[2]*turn):null;p.root.visible=p.shadow.visible=a.visible;animatePlayer(p,0);}
 guestShuttleTarget=v().fromArray(s.shuttle.position);guestShuttleTarget.x*=turn;guestShuttleTarget.z*=turn;guestRotationTarget=new THREE.Quaternion().fromArray(s.shuttle.quaternion);if(turn===-1)guestRotationTarget.premultiply(new THREE.Quaternion().setFromAxisAngle(v(0,1,0),Math.PI));
 if(readyChange||newMatch||s.phase!==prevPhase||guestFlightSide!==s.flightFrom||shuttle.position.distanceTo(guestShuttleTarget)>2.1){shuttle.position.copy(guestShuttleTarget);shuttle.quaternion.copy(guestRotationTarget);}
 guestFlightSide=s.flightFrom;
 const fq=s.rallyForecast;guestRallyForecast=fq&&s.receiverSlot===network.localSlot&&[fq.ball?.x,fq.ball?.y,fq.ball?.z,fq.zone?.x,fq.zone?.z,fq.velocity?.vx,fq.velocity?.vy,fq.velocity?.vz].every(Number.isFinite)?{shot:fq.shot,ball:{x:fq.ball.x*turn,y:fq.ball.y,z:fq.ball.z*turn},zone:{x:fq.zone.x*turn,z:fq.zone.z*turn},velocity:{vx:fq.velocity.vx*turn,vy:fq.velocity.vy,vz:fq.velocity.vz*turn}}:null;birdShadow.position.set(shuttle.position.x,.052,shuttle.position.z);
 if(prevPhase==='flight'&&['point','ending','nextgame','interval'].includes(phase)&&guestShuttleTarget.y<=.12&&guestShuttleTarget.y>=-.12){
  const reason=typeof s.message==='string'&&s.message.match(/(?:YOUR POINT|RIVAL POINT)\s*•\s*(Shuttle lands in|OUT|SERVICE FAULT)$/)?.[1];
  if(reason)showActualLanding(reason==='Shuttle lands in',reason,guestShuttleTarget);
 }
 marker.visible=markerFill.visible=s.marker.visible;marker.position.set(s.marker.x*turn,.053,s.marker.z*turn);markerFill.position.set(marker.position.x,.051,marker.position.z);guestMarkerColor=s.marker.color;marker.material.color.set(s.marker.color);markerFill.material.color.set(s.marker.color);setStamina(stamina);score();if(['flight','point','ending','interval','nextgame'].includes(phase))syncGuestContactFeedback(own.contactFeedback,s.tick);if(phase==='ready'){const teammate=mode==='doubles'&&s.serverSlot%2===network.localSlot%2;message(humanServing()?'Your serve • swipe or use controls':teammate?'Partner is serving…':'Opponent is serving…');hud(humanServing()?'YOUR SERVE':teammate?'PARTNER SERVE':'RECEIVE','Online match');}else if(phase==='flight'&&s.flightFrom!=null){const incoming=s.flightFrom!==network.localSlot%2,receiver=s.receiverSlot===network.localSlot,near=Math.hypot(human.x-marker.position.x,human.z-marker.position.z)<=HIT_ZONE_RADIUS;const otherServiceReceiver=incoming&&s.serviceReceiverSlot!=null&&!receiver;const color=incoming?(otherServiceReceiver?'#e19b86':near?'#bffd64':'#f9d05d'):'#f7a38b';marker.material.color.set(color);markerFill.material.color.set(color);guestMarkerColor=color;const window=s.contactWindow;const presentation=incoming&&receiver?(near?(s.marker.state==='hit'?'hit':'wait'):'move'):'other';paintContactTarget(presentation,window?.remaining);const timing=window&&Number.isFinite(window.remaining)?(window.remaining>window.early?'Contact in '+window.remaining.toFixed(1)+'s':window.remaining>=-window.late?'SWING NOW':'Late contact'):null;message(incoming?(receiver?(near?(timing||'AT CONTACT ZONE • time your swing'):'Move to the yellow ring'):(otherServiceReceiver?'Partner receives serve • avoid contact':'Partner covers • stay ready')):'Shot in play');hud(incoming?(receiver?'RECEIVE':'PARTNER COVERING'):'RALLY IN PLAY',incoming&&receiver?(timing||'Reach the ring • time your hit'):'Watch the shuttle');}
 else if(['point','ending','nextgame','interval'].includes(phase)){const result=(s.message||'').replace(/YOUR POINT|RIVAL POINT/g,x=>turn===1?x:x==='YOUR POINT'?'RIVAL POINT':'YOUR POINT');message(result||'Point complete');hud(phase==='interval'?'INTERVAL':phase==='nextgame'?'NEXT GAME':'POINT COMPLETE',points.join(' – '));}else message(s.message||'Online match');if(newMatch)arenaEmit('matchStart',arenaStats());
 // A missing packet span is not a recorded movement. Retain the genuine
 // samples on both sides, flag the gap and hold rather than interpolate
 // through unknown motion in continuous playback.
 const replayPacketGap=Number.isFinite(s.tick)&&guestReplayLastTick!==null&&s.tick-guestReplayLastTick>60;
 if(Number.isFinite(s.tick)){
  if(replayPacketGap)arenaEmit('replayGap',{matchId,continuityOnly:true,from:guestReplayLastTick*1000/60,to:s.tick*1000/60});
  else if(newMatch&&s.tick>60)arenaEmit('replayGap',{matchId,continuityOnly:true,from:0,to:s.tick*1000/60});
  guestReplayLastTick=s.tick;
 }
 const meta=s.lastRecordedPoint;if(meta&&Number.isInteger(meta.number)&&meta.number>guestReplayPoint&&Number.isFinite(meta.tick)&&Array.isArray(meta.points)&&meta.points.length===2){const postPoint=['point','ending','nextgame','interval','result','recovery'].includes(phase);if(meta.number>guestReplayPoint+1||!postPoint)arenaEmit('replayGap',{matchId});guestReplayPoint=meta.number;arenaEmit('replayCoverage',{number:meta.number});const localPoint={...meta,points:turn===1?[...meta.points]:[...meta.points].reverse(),winner:turn===1?meta.winner:1-meta.winner};if(!newMatch&&postPoint)recordReplayFrame(true,false,localPoint,replayPacketGap?s.tick:Math.min(meta.tick,s.tick));}if(phase==='flight')recordReplayFrame(false,false,null,s.tick);else if(phase!=='result'&&!meta?.matchComplete)recordReplayFrame(false,newMatch||prevPhase!==phase,null,s.tick,true);if(phase==='result'&&(newMatch||prevPhase!=='result'))endMatch();return true;
}
function sendGuestInput(){
 if(network?.role!=='guest'||!networkConnected||paused||broadcastLock||!['ready','flight','point','nextgame','ending','interval','recovery'].includes(phase))return;
 try{if(performance.now()-lastNetSent>(mode==='doubles'?125:85)){lastNetSent=performance.now();const x=onlineMenuOpen?0:joyX+gamepadX+(moveKeys.has('right')?1:0)-(moveKeys.has('left')?1:0),z=onlineMenuOpen?0:joyZ+gamepadZ+(moveKeys.has('down')?1:0)-(moveKeys.has('up')?1:0);network.sendInput?.({assist:onlineMenuOpen?false:assist,autoReach:onlineMenuOpen?false:autoReachEnabled,moveX:clamp(x*Math.cos(actualYaw)+z*Math.sin(actualYaw),-1,1),moveZ:clamp(z*Math.cos(actualYaw)-x*Math.sin(actualYaw),-1,1)});}}catch(error){reportRuntimeFailure('guest input',error);}
}
function guestTick(dt){
 if(broadcastLock?.kind==='replay')return;
 sendGuestInput();
 if(!paused&&networkConnected){
  const alpha=1-Math.exp(-dt*18);
  for(const p of players)if(p.root.visible){p.visualX=THREE.MathUtils.lerp(p.visualX??p.x,p.x,alpha);p.visualZ=THREE.MathUtils.lerp(p.visualZ??p.z,p.z,alpha);animatePlayer(p,dt);}
  if(guestShuttleTarget){shuttle.position.lerp(guestShuttleTarget,1-Math.exp(-dt*28));shuttle.quaternion.slerp(guestRotationTarget,alpha);birdShadow.position.set(shuttle.position.x,.052,shuttle.position.z);}
 }
}
// The Game 1 entrance runs against the original match court and native
// models. Render-only takeover is restored before any live API is exposed;
// Skip never waits on the animation and the service positions are untouched.
let walkoutCamera=null,walkoutDressing=null,walkoutCoachState=[],compactCoachFactory=null;
const useCompactCoaches=()=>androidDevice&&!fullAndroidGraphics&&qualityMode!=='high';
// The paused broadcast owns the drawing buffer, not the live camera. Restore
// the selected graphics backing on every exit (including external restart).
function restoreWalkoutBacking(){
 if(!walkoutBacking)return;walkoutBacking=false;
 if(renderer&&!webglContextLost&&!renderer.getContext().isContextLost())renderer.setDrawingBufferSize(canvas.clientWidth||stage.clientWidth,canvas.clientHeight||stage.clientHeight,renderScale);
}
function ensureWalkoutDressing(){
 if(walkoutDressing||!renderer||!walkoutModule||!maleAthleteTemplate||!makeVariantAthlete)return walkoutDressing;
 try{walkoutDressing=walkoutModule.createWalkoutDressing(scene,side=>{
   const root=new THREE.Group(),body=new THREE.Group(),shadow=flatDisc(.41,shadowMat);root.name=side===1?'ArenaHomeCoach':'ArenaRivalCoach';root.add(body);shadow.scale.set(1.1,.84,1);
   const coach={root,body,shadow,racket:human.racket,racketMaterial:human.racketMaterial,side};
   coach.pro=makeVariantAthlete(maleAthleteTemplate,coach,side===1?'#17636a':'#a36b28',.98,'C');coach.pro.racket.visible=false;
   // Distinct understated technical staff kits, again on native mesh/rig.
   for(const m of coach.pro.appearanceTints||[]){if(m.hairColor)m.hairColor.set(.29,.31,.32,.68);if(m.shortsColor)m.shortsColor.set(.065,.11,.15,.86);if(m.shoeColor)m.shoeColor.set(.065,.10,.14,.92);}
   // Coaches already have a stable contact shadow. Avoid another full skinned depth pass.
   return coach;
 });
 if(compactCoachFactory)for(const team of walkoutDressing.teams){
  try{const compact=compactCoachFactory(team.side),asset=compact.asset,seat=.45,sole=-.3837949634,butt=.021,scale=seat/(butt-sole);asset.name='ArenaMobileSeatedCoach';asset.scale.setScalar(scale);asset.position.copy(team.chair.position);asset.position.y-=sole*scale;asset.rotation.copy(team.chair.rotation);asset.visible=false;walkoutDressing.root.add(asset);team.compactCoach=compact;}catch(e){console.warn('Compact coach unavailable',e);}
 }
 return walkoutDressing;}catch(e){console.warn('Optional courtside entourage unavailable',e);return null;}
}
function styleVenueWalkout(dressing){
 if(!dressing)return;const outdoor=activeVenue==='alpine'||activeVenue==='coast',p=stadiumModule?.STADIUMS[activeVenue];
 for(const t of dressing.teams){const gate=t.gate;if(gate.back)gate.back.visible=!outdoor;if(gate.frame)gate.frame.color.setHex(p?.structure??0x26394a);
  if(venueTheme)gate.led.color.set(venueTheme.secondary);else gate.led.color.setHex(t.side===1?0xc1ff78:0x77dfff);
  t.beam.beam.visible=false;t.beam.light.intensity=0;t.beam.light.visible=false; // Disable walkout spotlighting across all venues
 }
}
function seatWalkoutCoaches(visible=true){
 const dressing=visible?ensureWalkoutDressing():walkoutDressing;if(!dressing)return;
 walkoutCoachState=walkoutModule.setWalkoutDressingSeated(dressing,visible);if(visible)styleVenueWalkout(dressing);
 for(const t of dressing.teams){
  t.compactActive=visible&&useCompactCoaches()&&!!t.compactCoach;
  if(t.compactCoach)t.compactCoach.asset.visible=t.compactActive;
  if(t.compactActive&&t.coach?.root){t.coach.root.visible=false;t.coach.root.removeFromParent();}
 }
}
// Only the presentation geometry changes. No authority actors are created.
function syncWalkoutTechnicalVisibility(){if(!walkoutDressing?.root.visible)return;for(const t of walkoutDressing.teams){
  const conflict=phase==='recovery'&&players.some(p=>p.recovery?.station&&Math.hypot(p.recovery.station[0]+t.side*3.91,p.recovery.station[2]-t.side*4.72)<1.17);
  t.chair.visible=t.bag.visible=!conflict;if(t.coach?.root)t.coach.root.visible=!conflict&&!t.compactActive;if(t.coach?.shadow)t.coach.shadow.visible=!conflict;
  if(t.compactActive){const c=t.compactCoach;c.asset.visible=!conflict;
   if(!conflict&&Math.abs(clock-(c.lastGaze??-1))>.12){c.lastGaze=clock;const dx=shuttle.position.x-c.asset.position.x,dz=shuttle.position.z-c.asset.position.z,yaw=Math.atan2(-dx,-dz)-c.asset.rotation.y;
    const want=clamp(Math.atan2(Math.sin(yaw),Math.cos(yaw)),-.38,.38);c.head.rotation.y+=(want-c.head.rotation.y)*.3;}}

 }walkoutModule.animateSeatedCoaches(walkoutDressing,clock,shuttle.position);}

function renderMatchIntro(target,seconds){
 if(!renderer||renderer.getContext().isContextLost()||!walkoutModule||broadcastLock?.kind!=='intro'||!paused||webglContextLost||!target||proModelStatus!=='ready')return false;
 const ctx=target.getContext('2d');if(!ctx)return false;
 const actors=players.map((p,i)=>({p,i})).filter(({p})=>p.root.visible&&p.pro),saved=actors.map(({p})=>walkoutModule.rememberWalkout(p));
 if(!actors.length)return false;
 const allHidden=[marker,markerFill,serviceZone,serviceOrigin,serverRing,landingRing,trailLine,shuttle,birdShadow,...players.flatMap(p=>[p.nameTag,p.trickCue,p.whipRibbon?.mesh,p.groundShadow?.plane])].filter(Boolean),hidden=allHidden.map(o=>o.visible),oldShadowOpacity=shadowMat.opacity,oldViewport=renderer.getViewport(new THREE.Vector4());
 const shellState=[...sideShells,endShell,roofShell].map(o=>[o,o.visible]);
 const lights=[arenaHemisphere,key,fill,rimLight],lightState=lights.map(l=>l.intensity),oldExposure=renderer.toneMappingExposure,oldFog=scene.fog.color.clone(),oldFogNear=scene.fog.near,oldFogFar=scene.fog.far;
 try{
  const t=THREE.MathUtils.clamp(seconds,0,walkoutModule.WALKOUT_SECONDS),coaches=walkoutModule.poseWalkoutDressing(ensureWalkoutDressing(),t),states=actors.map(({p,i},j)=>{const sample=walkoutModule.sampleWalkout(t,i,{x:p.x,z:p.z,yaw:p.face+(p.relativeYaw||0)},mode==='doubles');return (retargetedModelId(p.pro)?uploadedFemaleModule.poseRetargetedWalkout:p.pro.mixamo?mixamoModule.poseMixamoWalkout:walkoutModule.poseWalkout)(p,sample,saved[j]);});
  styleVenueWalkout(walkoutDressing);for(const o of allHidden)o.visible=false;shadowMat.opacity=.85;
  const desired=target.width/target.height;
  // Render the full frame at up to the same safe GPU pixel budget as play.
  // Keep a single backing allocation, including on fullscreen/Retina intro.
  const introScale=Math.min(1,Math.sqrt(HIGH_PIXEL_BUDGET/Math.max(1,target.width*target.height))),iw=Math.max(1,Math.floor(target.width*introScale)),ih=Math.max(1,Math.floor(target.height*introScale));
  if(!walkoutBacking||canvas.width!==iw||canvas.height!==ih||renderer.getPixelRatio()!==1){walkoutBacking=true;renderer.setDrawingBufferSize(iw,ih,1);}
  const cinema=(activeVenue==='alpine'||activeVenue==='coast')?0:1-THREE.MathUtils.smoothstep(t,7.5,walkoutModule.WALKOUT_SECONDS);
  arenaHemisphere.intensity=lightState[0]*(1-.28*cinema);key.intensity=lightState[1]*(1-.12*cinema);fill.intensity=lightState[2]*(1-.20*cinema);rimLight.intensity=lightState[3]+.85*cinema;
  renderer.toneMappingExposure=oldExposure*(1-.07*cinema);scene.fog.color.lerp(new THREE.Color(0x0a1423),cinema*.72);scene.fog.near=THREE.MathUtils.lerp(oldFogNear,16,cinema);scene.fog.far=THREE.MathUtils.lerp(oldFogFar,45,cinema);
  if(!walkoutCamera)walkoutCamera=new THREE.PerspectiveCamera(54,desired,.10,80);
  const cam=walkoutModule.walkoutCamera(t,camera.position.toArray(),cameraLook.toArray(),camera.fov,desired);walkoutCamera.aspect=desired;walkoutCamera.fov=cam.fov;walkoutCamera.position.fromArray(cam.position);walkoutCamera.lookAt(v(...cam.look));walkoutCamera.updateProjectionMatrix();walkoutCamera.updateMatrixWorld(true);
  // Crop only distant spectator shell when changing to an elevated gameplay view.
  roofShell.visible=walkoutCamera.position.y<7.8;sideShells[0].visible=walkoutCamera.position.x>-9.6;sideShells[1].visible=walkoutCamera.position.x<9.6;endShell.visible=walkoutCamera.position.z>-12.2;
  renderer.setViewport(0,0,iw,ih);if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;renderer.render(scene,walkoutCamera);
  ctx.drawImage(canvas,0,0,target.width,target.height);
  return {time:t,stage:walkoutModule.sampleWalkout(t,0,{x:human.x,z:human.z,yaw:human.face+(human.relativeYaw||0)},mode==='doubles').stage,actors:states,coaches,camera:cam};
 }catch(e){console.warn('Match walk-out render failed',e);return false;}finally{
  renderer.setViewport(oldViewport);lights.forEach((l,i)=>l.intensity=lightState[i]);renderer.toneMappingExposure=oldExposure;scene.fog.color.copy(oldFog);scene.fog.near=oldFogNear;scene.fog.far=oldFogFar;for(let j=0;j<actors.length;j++){const actor=actors[j].p;walkoutModule.restoreWalkout(actor,saved[j]);if(actor.pro?.mixamo&&mixamoModule.getMixamoGrip(actor.pro)?.skeleton)mixamoModule.setMixamoSkeleton(actor.pro,true);}
  shadowMat.opacity=oldShadowOpacity;allHidden.forEach((o,i)=>o.visible=hidden[i]);shellState.forEach(([o,visible])=>o.visible=visible);seatWalkoutCoaches(true);if(renderer.shadowMap.enabled)renderer.shadowMap.needsUpdate=true;
 }
}
let avatarScene=null;
function drawAvatarPreview(target,options={}){
 if(!renderer||webglContextLost||renderer.getContext().isContextLost()||proModelStatus!=='ready'||phase!=='menu'||!target||typeof target.getContext!=='function')return false;
 const ctx=target.getContext('2d');if(!ctx||!canvas.width||!canvas.height)return false;
 if(!avatarScene){
  avatarScene=new THREE.Scene();
  // A studio cyclorama: soft navy-to-teal light falloff with a fine,
  // neutral backdrop, so white shoes, skin and colored kits read clearly.
  const backdrop=document.createElement('canvas');backdrop.width=backdrop.height=512;
  const b=backdrop.getContext('2d'),bg=b.createLinearGradient(0,0,512,512);bg.addColorStop(0,'#071522');bg.addColorStop(.52,'#183744');bg.addColorStop(1,'#0a1c26');b.fillStyle=bg;b.fillRect(0,0,512,512);
  const halo=b.createRadialGradient(270,175,12,270,175,310);halo.addColorStop(0,'rgba(75,139,146,.52)');halo.addColorStop(.5,'rgba(38,88,101,.24)');halo.addColorStop(1,'rgba(13,30,40,0)');b.fillStyle=halo;b.fillRect(0,0,512,512);
  b.strokeStyle='rgba(146,203,204,.055)';b.lineWidth=1;for(let i=-512;i<768;i+=46){b.beginPath();b.moveTo(i,0);b.lineTo(i+512,512);b.stroke();}
  const panel=new THREE.CanvasTexture(backdrop);panel.colorSpace=THREE.SRGBColorSpace;avatarScene.background=panel;
  avatarScene.add(new THREE.HemisphereLight(0xeaf4ff,0x58666a,.84));
  const key=new THREE.DirectionalLight(0xfff7ec,3.3);key.position.set(-2.4,4.5,-3.4);avatarScene.add(key);
  const fill=new THREE.DirectionalLight(0xd9ecff,.70);fill.position.set(2.6,2.4,-2.6);avatarScene.add(fill);
  const rim=new THREE.DirectionalLight(0xcfebff,1.65);rim.position.set(2.2,3.4,2.2);avatarScene.add(rim);
  // Grounded, brushed-metal presentation platform, separate from gameplay
  // lighting and geometry. Soft contact shading costs one transparent plane.
  const baseMat=new THREE.MeshStandardMaterial({color:0x101d24,roughness:.54,metalness:.34});
  const topMat=new THREE.MeshStandardMaterial({color:0x28444b,roughness:.65,metalness:.12});
  const edgeMat=new THREE.MeshStandardMaterial({color:0x527a84,roughness:.38,metalness:.68});
  mesh(new THREE.CylinderGeometry(.93,.98,.055,64),baseMat,0,-.069,0,avatarScene);
  mesh(new THREE.CylinderGeometry(.915,.94,.035,64),topMat,0,-.0275,0,avatarScene);
  const edge=mesh(new THREE.TorusGeometry(.916,.008,8,72),edgeMat,0,-.035,0,avatarScene);edge.rotation.x=Math.PI/2;
  const inlay=mesh(new THREE.TorusGeometry(.825,.0035,6,64),new THREE.MeshBasicMaterial({color:0x6d9ea2,transparent:true,opacity:.68}),0,-.008,0,avatarScene);inlay.rotation.x=Math.PI/2;
  const shade=document.createElement('canvas');shade.width=shade.height=128;const c=shade.getContext('2d');const fade=c.createRadialGradient(64,64,4,64,64,60);fade.addColorStop(0,'rgba(1,9,13,.72)');fade.addColorStop(.37,'rgba(1,9,13,.43)');fade.addColorStop(1,'rgba(1,9,13,0)');c.fillStyle=fade;c.fillRect(0,0,128,128);
  const shadowTex=new THREE.CanvasTexture(shade);const contact=mesh(new THREE.PlaneGeometry(1.48,1.12),new THREE.MeshBasicMaterial({map:shadowTex,transparent:true,depthWrite:false,toneMapped:false}),0,-.006,0,avatarScene);contact.rotation.x=-Math.PI/2;
 }
 const desired=target.width/target.height,sz=renderer.getSize(new THREE.Vector2()),vw=Math.min(sz.x,sz.y*desired),vh=vw/desired,vx=(sz.x-vw)/2,vy=(sz.y-vh)/2,ratio=renderer.getPixelRatio();
 const p=options.rivalActor?cpu:human,cam=new THREE.PerspectiveCamera(35,desired,.1,65);
 const wide=target.width>target.height;
 const panX=Number.isFinite(options?.panX)?clamp(options.panX,-.8,.8):0;
 const panY=Number.isFinite(options?.panY)?clamp(options.panY,-.9,.9):0;
 cam.position.set(.32+panX,wide?1.32+panY:1.52+panY,wide?-3.55:-3.85);cam.lookAt(panX,(wide?0.96:0.94)+panY,0);const zoom=Number.isFinite(options?.zoom)?clamp(options.zoom,.8,3):1,yaw=Number.isFinite(options?.yawDegrees)?clamp(options.yawDegrees,-180,180):0;cam.zoom=zoom;cam.updateProjectionMatrix();
 const oldProRacketVis=p.pro?.racket?.visible;
 if(p.pro?.racket&&options?.showRacket===false)p.pro.racket.visible=false;
 const oldRootVisible=p.root.visible,parent=p.root.parent,originalPosition=p.root.position.clone(),originalRotation=p.root.quaternion.clone(),oldProPos=p.pro?.group?.position?.clone()??null,tag=p.nameTag?.visible,oldViewport=renderer.getViewport(new THREE.Vector4()),oldExposure=renderer.toneMappingExposure;
 try{
  renderer.toneMappingExposure=1.12;
  avatarScene.add(p.root);p.root.visible=true;p.root.position.set(0,0,0);p.root.rotation.set(0,.20+yaw*Math.PI/180,0);
  if(p.pro?.group){p.pro.group.position.set(0,0,0);}
  p.root.updateMatrixWorld(true);
  if(p.pro?.bones?.LeftFoot&&p.pro?.bones?.RightFoot){
   const lf=p.pro.bones.LeftFoot.getWorldPosition(v()),rf=p.pro.bones.RightFoot.getWorldPosition(v());
   const minFootY=Math.min(lf.y,rf.y)-0.08;
   p.root.position.y-=minFootY;
   p.root.updateMatrixWorld(true);
  }
  if(p.pro?.skeletons){for(const s of p.pro.skeletons)s.update();}
  if(p.nameTag)p.nameTag.visible=false;
  renderer.setViewport(vx,vy,vw,vh);renderer.render(avatarScene,cam);
  ctx.clearRect(0,0,target.width,target.height);
  ctx.drawImage(canvas,vx*ratio,(sz.y-vy-vh)*ratio,vw*ratio,vh*ratio,0,0,target.width,target.height);
  return true;
 }catch{return false;}finally{renderer.toneMappingExposure=oldExposure;renderer.setViewport(oldViewport);if(p.pro?.racket&&oldProRacketVis!==undefined)p.pro.racket.visible=oldProRacketVis;if(p.pro?.group&&oldProPos)p.pro.group.position.copy(oldProPos);parent.add(p.root);p.root.visible=oldRootVisible;p.root.position.copy(originalPosition);p.root.quaternion.copy(originalRotation);p.root.updateMatrixWorld(true);if(p.pro?.skeletons){for(const s of p.pro.skeletons)s.update();}if(p.nameTag)p.nameTag.visible=tag;}
}
// Local presentation intermission (including a completed room match). No
// simulation, game events, or player inputs are replayed.
function getBroadcastOptions(){return network||mode==='practice'?{intro:false,replay:false}:{...broadcastOptions};}
function canReviewLastPoint(){return !decisiveHighlight&&slowRemaining<=0&&(!network||phase==='result')&&!broadcastLock&&!webglContextLost&&!webglRecovery&&(mode==='practice'?paused&&!['recovery','menu'].includes(phase):['point','ready','ending','nextgame','interval','result'].includes(phase));}
function setBroadcastLock(kind,active,id){
 if(id!==matchId||!['intro','replay'].includes(kind))return false;
 if(active){
  if(network&&(kind!=='replay'||phase!=='result')||broadcastLock||webglContextLost||kind==='intro'&&(mode==='practice'||paused||phase!=='ready')||kind==='replay'&&!canReviewLastPoint())return false;
  broadcastLock={kind,id,priorPaused:paused,...(kind==='replay'?{liveVenue:activeVenue}:{})};paused=true;clearMovement();
  if(kind==='intro')for(const p of players)if(p.root.visible)animatePlayer(p,0);
 }else{
  if(!broadcastLock||broadcastLock.kind!==kind||broadcastLock.id!==id)return false;
  const priorPaused=broadcastLock.priorPaused;if(kind==='intro')restoreWalkoutBacking();if(kind==='replay'&&broadcastLock.liveVenue!=null&&activeVenue!==broadcastLock.liveVenue){setVenue(broadcastLock.liveVenue);styleVenueWalkout(walkoutDressing);}broadcastLock=null;clearMovement();simulationAccumulator=0;if(webglRecovery)webglResumeWhenReady=!priorPaused&&!runtimeSimulationBlocked();paused=priorPaused||!!webglRecovery;
 }
 score();arenaEmit('presentation',{kind,active,matchId:id});return true;
}
function renderLiteIntro(target){
 if(renderer||broadcastLock?.kind!=='intro'||!target)return false;
 const introCtx=target.getContext('2d');if(!introCtx)return false;
 const w=canvas.width,h=canvas.height,aspect=camera.aspect;
 try{canvas.width=target.width;canvas.height=target.height;camera.aspect=target.width/target.height;camera.updateProjectionMatrix();drawSoftware();introCtx.drawImage(canvas,0,0);return true;}
 finally{canvas.width=w;canvas.height=h;camera.aspect=aspect;camera.updateProjectionMatrix();}
}
// Recorded, renderer-only replay frames. Never mutate the authoritative x/z,
// flight, points, stamina, clocks, input state or animation counters.
const poseRecord=o=>({p:o.position.toArray(),q:o.quaternion.toArray()});
// Preserve the historical root-local racket pose contract as well as the
// new bone-local pose, so native QA and older replay frames remain valid.
const rootRacketPose=p=>({p:p.root.worldToLocal(p.pro.racket.getWorldPosition(v())).toArray(),q:p.root.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(p.pro.racket.getWorldQuaternion(new THREE.Quaternion())).toArray()});
function recordRibbon(ribbon){
 if(!ribbon?.mesh.visible)return null;
 const count=Math.min(ribbon.pos.length/6,Math.floor(ribbon.geometry.drawRange.count/6)+1);
 if(count<2)return null;
 return {count,p:ribbon.pos.slice(0,count*6),c:ribbon.colors.slice(0,count*8)};
}
// Shared immutable bone name table plus 7 float32s per joint. This retains
// every native bone but avoids two ordinary JS arrays/object per joint in
// each 60Hz sample (especially important for 30s of doubles).
const replayBoneTables=new WeakMap();
function recordBones(bones){
 let boneNames=replayBoneTables.get(bones);
 if(!boneNames){boneNames=Object.freeze(Object.keys(bones));replayBoneTables.set(bones,boneNames);}
 const boneData=new Float32Array(boneNames.length*7);
 for(let i=0;i<boneNames.length;i++){const b=bones[boneNames[i]];b.position.toArray(boneData,i*7);b.quaternion.toArray(boneData,i*7+3);}
 return {boneNames,boneData};
}
function getReplayVisual(visibleOnly=false,recording=false){if(!renderer||proModelStatus!=='ready')return null;return {
 venue:activeVenue,shuttle:poseRecord(shuttle),shadow:birdShadow.position.toArray(),actors:players.map(p=>({
 model:retargetedModelId(p.pro)||(p.pro?.mixamo?'mixamo':null),visible:p.root.visible,root:poseRecord(p.root),shadow:p.shadow.position.toArray(),shadowScale:p.shadow.scale.toArray(),
 handShape:p.pro?.handMorph?.morphTargetInfluences&&(!visibleOnly||p.root.visible)?p.pro.handMorph.morphTargetInfluences.slice(0,2):null,group:p.pro&&(!visibleOnly||p.root.visible)?poseRecord(p.pro.group):null,racket:!recording&&p.pro&&(!visibleOnly||p.root.visible)?rootRacketPose(p):null,racketHand:p.pro&&(!visibleOnly||p.root.visible)?poseRecord(p.pro.racket):null,bones:!recording&&p.pro&&(!visibleOnly||p.root.visible)?Object.fromEntries(Object.entries(p.pro.bones).map(([name,b])=>[name,poseRecord(b)])):null,
 ...(recording&&p.pro&&p.root.visible?{...recordBones(p.pro.bones),ribbon:recordRibbon(p.whipRibbon)}:{})
 }))};}
// The recorder subscribes once. Avoid allocations and snapshot sequence
// increments when replay is not installed. Room hosts capture the same
// fixed-step poses; guests capture received snapshots. Point-ending
// samples are emitted before timers/AI recovery can move the game onward.
function recordReplayFrame(final=false,anchor=false,point=null,tick=simulationTick,timelineOnly=false){
 if(broadcastLock&&!(timelineOnly&&tick===0&&broadcastLock.kind==='intro')||!arenaListeners.get('replayFrame')?.size||!Number.isFinite(tick))return;
 if(timelineOnly){if(mode==='practice'||!['ready','point','interval','nextgame','recovery','ending'].includes(phase)||lastRecordedPoint?.matchComplete||lastRecordedPoint?.tick===tick)return;}
 else if(!final&&phase!=='flight')return;
 const visual=webglContextLost?null:getReplayVisual(true,true),bird=visual?.shuttle;
 const frame={mode,phase,venue:activeVenue,points:[...(point?.points||points)],gameNumber:point?.game??gameNumber,rally,tick,elapsedGame,shuttle:{position:bird?.p??shuttle.position.toArray(),quaternion:bird?.q??shuttle.quaternion.toArray()},actors:players.map(p=>({x:p.x,z:p.z,visible:p.root.visible}))};
 arenaEmit('replayFrame',{matchId,t:tick*1000/60,final,anchor,point,frame,visual,timelineOnly});
}
function applyReplayPose(o,a,b,t){if(!o||!a)return;o.position.fromArray(a.p);o.quaternion.fromArray(a.q);if(b&&t>0){o.position.lerp(v(...b.p),t);o.quaternion.slerp(new THREE.Quaternion().fromArray(b.q),t);}}
function applyReplayVisual(a,b=null,t=0){applyReplayPose(shuttle,a.shuttle,b?.shuttle,t);birdShadow.position.fromArray(a.shadow);if(b&&t>0)birdShadow.position.lerp(v(...b.shadow),t);
 for(let i=0;i<players.length;i++){const p=players[i],q=a.actors[i],next=b?.actors[i];if(!q)continue;p.root.visible=p.shadow.visible=q.visible;applyReplayPose(p.root,q.root,next?.root,t);p.shadow.position.fromArray(q.shadow);p.shadow.scale.fromArray(q.shadowScale);if(next&&t>0){p.shadow.position.lerp(v(...next.shadow),t);p.shadow.scale.lerp(v(...next.shadowScale),t);}if(p.pro&&(q.bones||q.boneData)){const identity=retargetedModelId(p.pro)||(p.pro.mixamo?'mixamo':null),rigid=identity!==null;if(identity!==(q.model??null))continue;applyReplayPose(p.pro.group,q.group,next?.group,t);
 if(q.boneData){const compatible=next?.boneNames===q.boneNames&&next?.boneData;for(let j=0;j<q.boneNames.length;j++){
  const bone=p.pro.bones[q.boneNames[j]],offset=j*7;if(!bone)continue;
  if(!rigid)bone.position.fromArray(q.boneData,offset);bone.quaternion.fromArray(q.boneData,offset+3).normalize();
  if(compatible&&t>0){if(!rigid)bone.position.lerp(v().fromArray(next.boneData,offset),t);bone.quaternion.slerp(new THREE.Quaternion().fromArray(next.boneData,offset+3).normalize(),t);}
 }}else for(const [name,pose] of Object.entries(q.bones)){const bone=p.pro.bones[name],after=next?.bones?.[name];if(!bone)continue;if(rigid){bone.quaternion.fromArray(pose.q).normalize();if(after&&t>0)bone.quaternion.slerp(new THREE.Quaternion().fromArray(after.q).normalize(),t);}else applyReplayPose(bone,pose,after,t);}if(q.racketHand)applyReplayPose(p.pro.racket,q.racketHand,next?.racketHand,t);else if(q.racket){
 const r=p.pro.racket,localPos=v(...q.racket.p),localQ=new THREE.Quaternion().fromArray(q.racket.q);
 if(next?.racket&&t>0){localPos.lerp(v(...next.racket.p),t);localQ.slerp(new THREE.Quaternion().fromArray(next.racket.q),t);}
 p.root.updateMatrixWorld(true);r.position.copy(r.parent.worldToLocal(p.root.localToWorld(localPos)));r.quaternion.copy(r.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(p.root.getWorldQuaternion(new THREE.Quaternion())).multiply(localQ));
 }if(p.pro.handMorph?.morphTargetInfluences){for(let j=0;j<2;j++){const old=q.handShape?.[j]??0,after=next?.handShape?.[j]??old;p.pro.handMorph.morphTargetInfluences[j]=old+(after-old)*t;}}}}
 scene.updateMatrixWorld(true);for(const p of players)if(p.pro?.mixamo&&mixamoModule.getMixamoGrip(p.pro)?.skeleton)mixamoModule.setMixamoSkeleton(p.pro,true);
}
let replayCamera=null,introStageScene=null;
const replayRibbons=[];
function paintRecordedRibbons(a,b,t){
 for(let i=0;i<players.length;i++){
  const first=a.actors[i]?.ribbon,second=b?.actors[i]?.ribbon,r=t<.5?first:(second??(!b?first:null));let mesh=replayRibbons[i];
  if(!r){if(mesh)mesh.mesh.visible=false;continue;}
  if(!mesh){if(!createRacketRibbon)continue;mesh=replayRibbons[i]=createRacketRibbon(scene);mesh.mesh.name='RecordedRacketRibbon';}
  const count=Math.min(r.count,mesh.pos.length/6);
  // Same-length consecutive recorded strips are smoothly blended; changes
  // in sample count keep the exact nearest recorded exposure.
  const blend=first&&second&&first.count===second.count&&first.count===count;
  for(let j=0;j<count*6;j++)mesh.pos[j]=blend?first.p[j]+(second.p[j]-first.p[j])*t:r.p[j];
  for(let j=0;j<count*8;j++)mesh.colors[j]=blend?first.c[j]+(second.c[j]-first.c[j])*t:r.c[j];
  mesh.geometry.attributes.position.needsUpdate=true;mesh.geometry.attributes.tint.needsUpdate=true;
  mesh.geometry.setDrawRange(0,Math.max(0,count-1)*6);mesh.mesh.visible=count>=2;
 }
}
function getIntroStageScene(){
 if(introStageScene)return introStageScene;
 const stage=new THREE.Scene();stage.background=new THREE.Color(0x0a1a25);
 stage.add(new THREE.HemisphereLight(0xeaf4ff,0x536661,1.05));
 const key=new THREE.DirectionalLight(0xfff7ec,3.35);key.position.set(-3,5,2);stage.add(key);
 const rim=new THREE.DirectionalLight(0xd9efff,1.40);rim.position.set(4,3,-7);stage.add(rim);
 const floor=mat(0x245b57,.82),line=mat(0xd6f2da,.7),wall=mat(0x122b39,.88),trim=new THREE.MeshBasicMaterial({color:0x7edab5});
 mesh(new THREE.BoxGeometry(12,.04,9),floor,0,-.025,-4.12,stage);
 for(const x of [-3.05,3.05])mesh(new THREE.BoxGeometry(.026,.01,6.1),line,x,.002,-4.1,stage);
 for(const z of [-6.8,-2.2])mesh(new THREE.BoxGeometry(6.1,.01,.026),line,0,.002,z,stage);
 mesh(new THREE.BoxGeometry(13,5,.08),wall,0,2.5,-7.3,stage);
 for(const x of [-3.8,3.8])mesh(new THREE.BoxGeometry(.07,3.0,.06),trim,x,1.55,-7.2,stage);
 mesh(new THREE.BoxGeometry(12,.035,.03),trim,0,.85,-7.15,stage);
 mesh(new THREE.BoxGeometry(12,.025,.03),trim,0,3.1,-7.15,stage);
 introStageScene=stage;return stage;
}
function renderReplayVisual(target,a,b,t=0,angle='courtside'){
 if(!renderer||webglContextLost||renderer.getContext().isContextLost()||!a||!target||(!paused&&!['result','menu'].includes(phase)))return false;
 const ctx=target.getContext('2d');if(!ctx)return false;if(broadcastLock?.kind==='replay'&&a.venue&&(a.venue==='centre'||Object.hasOwn(cityVenues,a.venue))&&a.venue!==activeVenue){setVenue(a.venue);styleVenueWalkout(walkoutDressing);}const live=getReplayVisual();if(!live)return false;
 const hidden=[marker,markerFill,serviceZone,serviceOrigin,serverRing,landingRing,trailLine,boardMesh,stadiumArchitecture?.scoreboard,...players.map(p=>p.whipRibbon?.mesh),...(String(angle).startsWith('intro-')?players.map(p=>p.nameTag):[]),...(angle==='intro-versus'?[shuttle,birdShadow]:[])].filter(Boolean),vis=hidden.map(o=>o.visible),oldViewport=renderer.getViewport(new THREE.Vector4());
 if(!replayCamera)replayCamera=new THREE.PerspectiveCamera(52,canvas.width/canvas.height,.10,65);
 const stagedParents=[],povHidden=[],oldShadowOpacity=shadowMat.opacity,shellState=[...sideShells,endShell,roofShell].map(o=>[o,o.visible]);let renderScene=scene;
 try{applyReplayVisual(a,b,clamp(t,0,1));for(const o of hidden)o.visible=false;
  const desired=target.width/target.height,sz=renderer.getSize(new THREE.Vector2()),vw=Math.min(sz.x,sz.y*desired),vh=vw/desired,vx=(sz.x-vw)/2,vy=(sz.y-vh)/2,ratio=renderer.getPixelRatio();
  replayCamera.aspect=desired;replayCamera.up.set(0,1,0);replayCamera.fov=angle==='behind'?46:52;replayCamera.updateProjectionMatrix();
  const p=human.root.position,ball=shuttle.position;
  if(angle==='intro-versus'){
   // One combined original arena portrait for both teams. Stage placement is
   // render-only; the authoritative court positions and animation are restored
   // by finally. No fabricated walking or foot sliding.
   renderScene=getIntroStageScene();shadowMat.opacity=.62;
   const roster=[human,partner,cpu,cpu2].filter(a=>a.root.visible),progress=clamp(t,0,1),sweep=Math.sin(Math.PI*progress),z=-4.12,spacing=roster.length===4?1.48:1.75;
   for(let i=0;i<roster.length;i++){const a=roster[i],x=(i-(roster.length-1)/2)*spacing,yaw=Math.PI+(i<roster.length/2?-.15:.15);
    stagedParents.push([a.root,a.root.parent],[a.shadow,a.shadow.parent]);renderScene.add(a.root,a.shadow);
    a.root.position.set(x,a.root.position.y,z);a.root.quaternion.setFromAxisAngle(v(0,1,0),yaw);a.shadow.position.x=x;a.shadow.position.z=z;
    const head=a.pro.bones.Head;if(head)head.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(.085*Math.sin(Math.PI*2*progress),.065*sweep,0)));
   }
   renderScene.updateMatrixWorld(true);
   replayCamera.fov=roster.length===4?47:39;replayCamera.updateProjectionMatrix();replayCamera.position.set(.36*sweep,1.42,z+3.45+.28*(1-progress));replayCamera.lookAt(0,1.02,z);replayCamera.updateMatrixWorld(true);
   const points=[];for(const a of roster){for(const bone of Object.values(a.pro.bones)){const q=bone.getWorldPosition(v());points.push(q.clone().add(v(.12,.15,.08)),q.clone().add(v(-.12,-.15,-.08)));}for(const x of [-.17,.17])for(const y of [.48,.82])points.push(a.pro.racket.localToWorld(v(x,y,0)));}
   const fit=Math.max(1,...points.map(q=>{const n=q.project(replayCamera);return Math.max(Math.abs(n.x)/.88,Math.abs(n.y)/.88);}));
   if(fit>1){replayCamera.fov=Math.min(78,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(replayCamera.fov)/2)*fit)));replayCamera.updateProjectionMatrix();}
  }else if(angle==='intro-home'||angle==='intro-away'){
   const home=angle==='intro-home',team=(home?[human,partner]:[cpu,cpu2]).filter(a=>a.root.visible),sign=home?1:-1;
   const centre=team.reduce((sum,a)=>sum.add(a.root.position),v()).multiplyScalar(1/team.length);
   const progress=clamp(t,0,1),sweep=Math.sin(Math.PI*progress),settle=1-progress;
   // Render-only acknowledgment from the live athlete's own ready pose:
   // their feet and racket grip do not move. The subtle head nod and
   // smooth dolly are restored with the captured pose in finally.
   for(const a of team){const head=a.pro.bones.Head;if(head){const nod=.065*Math.sin(Math.PI*2*progress),turn=.045*sweep*sign;head.quaternion.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(nod,turn,0)));}}
   const distance=(team.length===2?3.10:2.70)+.24*settle,offset=(team.length===2?-1.6:.48)+.38*sweep;
   replayCamera.fov=team.length===2?59:49;replayCamera.updateProjectionMatrix();replayCamera.position.set(centre.x+sign*offset,1.32,centre.z-sign*distance);replayCamera.lookAt(centre.x,.97,centre.z);replayCamera.updateMatrixWorld(true);
   // Fit the actual skinned athlete extremities and racket, not an assumed
   // body height. This matters for side-by-side doubles and custom models.
   const points=[];
   for(const a of team){for(const bone of Object.values(a.pro.bones)){const q=bone.getWorldPosition(v());points.push(q.clone().add(v(.12,.15,.08)),q.clone().add(v(-.12,-.15,-.08)));}
    for(const x of [-.17,.17])for(const y of [.48,.82])points.push(a.pro.racket.localToWorld(v(x,y,0)));
   }
   const fit=Math.max(1,...points.map(q=>{const n=q.project(replayCamera);return Math.max(Math.abs(n.x)/.88,Math.abs(n.y)/.88);}));
   if(fit>1){replayCamera.fov=Math.min(78,THREE.MathUtils.radToDeg(2*Math.atan(Math.tan(THREE.MathUtils.degToRad(replayCamera.fov)/2)*fit)));replayCamera.updateProjectionMatrix();}
  }else if(angle==='broadcast'){
   // Elevated full-court TV angle keeps both halves and their sidelines in
   // frame; a fixed, centered view has no tracking or zoom.
   replayCamera.fov=55;replayCamera.updateProjectionMatrix();replayCamera.position.set(-8.9,6.8,.35);replayCamera.lookAt(0,.65,0);
  }else if(angle==='net'){
   // Net-mounted sideline camera, looking across the tape at contact.
   replayCamera.fov=69;replayCamera.updateProjectionMatrix();replayCamera.position.set(3.72,2.25,1.85);replayCamera.lookAt(-.35,clamp(ball.y*.20+.78,.90,1.95),clamp(ball.z*.48,-3.2,3.2));
  }else if(angle==='follow'){
   // Deterministic moving camera derived from the recorded shuttle. No
   // accumulated camera lag: scrubbing backwards lands on the same shot.
   const end=p.z>=0?1:-1;
   // Chase the shuttle along the long axis, not from another sideline.
   // A fixed end-relative offset avoids an abrupt flip at every hit.
   replayCamera.fov=72;replayCamera.updateProjectionMatrix();replayCamera.position.set(clamp(ball.x*.80+end*.85,-2.8,2.8),clamp(ball.y+2.15,3.0,9.6),ball.z+end*3.9);replayCamera.lookAt(ball.x,clamp(ball.y*.82,.55,8.0),ball.z-end*.40);
  }else if(angle==='overhead'){
   // Ceiling camera with the full court's long axis horizontal in a
   // broadcast frame. A slight tilt keeps the net and athlete silhouettes.
   // This is actual native geometry, unlike the 2D tactical diagram.
   replayCamera.fov=39;replayCamera.up.set(1,0,0);replayCamera.position.set(-.28,16.7,.02);replayCamera.lookAt(0,0,0);
   replayCamera.updateProjectionMatrix();replayCamera.updateMatrixWorld(true);
   const bounds=[{p:ball,r:.24},...[-3.05,3.05].flatMap(x=>[-6.7,6.7].map(z=>({p:v(x,0,z),r:.10})))];
   const d=cameraRetreat(bounds.map(({p,r})=>({...replayCamera.worldToLocal(p.clone()),radius:r})),{fov:replayCamera.fov,aspect:desired,safeX:.91,safeY:.88});
   if(d>0)replayCamera.position.add(v(0,0,d).applyQuaternion(replayCamera.quaternion));
  }else if(angle==='reverse'){
   // Opposite elevated broadcast camera retains the full rally and offers
   // the reverse view of racket-face and backhand contact.
   replayCamera.fov=56;replayCamera.position.set(8.9,5.9,-1.0);replayCamera.lookAt(0,.76,0);replayCamera.updateProjectionMatrix();
  }else if(angle==='impact'){
   // Tight side-follow camera focuses on the shuttle and nearest striker
   // together at contact. It pulls out with shuttle height, and includes
   // a player's real head/racket extents rather than cropping their arm.
   const closest=players.filter(a=>a.root.visible).sort((a,b)=>Math.hypot(a.root.position.x-ball.x,a.root.position.z-ball.z)-Math.hypot(b.root.position.x-ball.x,b.root.position.z-ball.z))[0];
   const root=closest?.root.position??p,distance=Math.hypot(root.x-ball.x,root.z-ball.z),contact=1-THREE.MathUtils.smoothstep(distance,1.2,4.2);
   const focus=v(THREE.MathUtils.lerp(ball.x,root.x,contact*.72),THREE.MathUtils.lerp(clamp(ball.y,.65,7),1.12,contact*.75),THREE.MathUtils.lerp(ball.z,root.z,contact*.72));
   replayCamera.fov=45;replayCamera.updateProjectionMatrix();replayCamera.position.set(focus.x+2.6,clamp(focus.y+.55,1.75,8.5),focus.z-.85);replayCamera.lookAt(focus);replayCamera.updateMatrixWorld(true);
   const bounds=[{p:ball,r:.18}];
   if(closest&&contact>.10){bounds.push({p:closest.root.position.clone().add(v(0,.95,0)),r:1.05});if(closest.pro?.racket)bounds.push({p:closest.pro.racket.localToWorld(v(0,.63,0)),r:.27});}
   const d=cameraRetreat(bounds.map(({p,r})=>({...replayCamera.worldToLocal(p.clone()),radius:r})),{fov:replayCamera.fov,aspect:desired,safeX:.82,safeY:.83});
   if(d>0)replayCamera.position.add(v(0,0,d).applyQuaternion(replayCamera.quaternion));
  }else if(angle==='umpire'){
   // The camera is mounted just above and court-side of the actual chair,
   // not behind the official's head or in the spectator shell.
   replayCamera.fov=91;replayCamera.position.set(-3.20,3.8,.04);replayCamera.lookAt(.65,1.05,clamp(ball.z*.23,-1.5,1.5));replayCamera.updateProjectionMatrix();
  }else if(angle==='tape'){
   // Tape-level mini camera just inside the west post. Lower than the
   // existing side-net view, with the real woven net and service lines.
   replayCamera.fov=84;replayCamera.position.set(-2.78,1.60,-.22);replayCamera.lookAt(.65,clamp(.76+ball.y*.22,1.05,2.00),clamp(ball.z*.50,-3.1,3.1));replayCamera.updateProjectionMatrix();
  }else if(angle==='player-pov'||angle==='opponent-pov'){
   // First-person lens follows the actual recorded eye/head position.
   // Stable horizon + bounded tracking yaw/pitch make a fast smash
   // watchable. The alternate POV uses the opponent rig and court side.
   const athlete=angle==='player-pov'?human:cpu,root=athlete.root.position,sign=root.z>=0?1:-1;
   const eye=athlete.pro?.bones.Head?.getWorldPosition(v())??root.clone().add(v(0,1.64,0));eye.y+=.065;
   const dx=ball.x-eye.x,dz=ball.z-eye.z,distance=Math.hypot(dx,dz);
   const yaw=clamp(Math.atan2(dx,Math.max(.55,-sign*dz)),-1.22,1.22),requestedPitch=Math.atan2(ball.y-eye.y,Math.max(.85,distance));
   // Widen the first-person lens as a high shuttle nears the athlete.
   // Keep some court/horizon in view even while tracking an overhead,
   // and avoid a 140-degree yaw flip when the ball passes behind the head.
   const fov=82+14*THREE.MathUtils.smoothstep(requestedPitch,.65,1.40);
   const pitch=clamp(requestedPitch,-.38,.26);
   const forward=v(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-sign*Math.cos(yaw)*Math.cos(pitch));
   replayCamera.fov=fov;replayCamera.position.copy(eye).addScaledVector(forward,.14);replayCamera.lookAt(eye.clone().addScaledVector(forward,7));replayCamera.updateProjectionMatrix();
   // Only the viewpoint athlete's own rendering surfaces are concealed
   // from the near lens. Keep racket geometry and its original world
   // pose, and hide the floating name tag. Restore in the same render
   // transaction; never hide the real live actor or modify its rig.
   const racket=athlete.pro?.racket,keep=new Set();if(racket){racket.traverse(o=>keep.add(o));for(let o=racket.parent;o&&o!==athlete.root;o=o.parent)keep.add(o);}
   athlete.root.traverse(o=>{if((o.isMesh||o.isSprite||o.isLine)&&!keep.has(o)){povHidden.push([o,o.visible]);o.visible=false;}});
   if(athlete.nameTag&&!povHidden.some(([o])=>o===athlete.nameTag)){povHidden.push([athlete.nameTag,athlete.nameTag.visible]);athlete.nameTag.visible=false;}
  }else if(angle==='corner'){
   // Low off-court diagonal shows the entire tactical depth with near
   // sideline perspective, unlike the straight central baseline view.
   const sign=p.z>=0?1:-1;replayCamera.fov=66;replayCamera.position.set(5.5,2.55,-sign*8.6);replayCamera.lookAt(-.35,1.0,ball.z*.12);replayCamera.updateProjectionMatrix();
  }else if(angle==='cable'){
   // Elevated cable-crane lens travels along the rally rather than the
   // fixed overhead view. Every position derives from recorded frames,
   // so seeking backwards never depends on prior camera motion.
   const sign=p.z>=0?1:-1;replayCamera.fov=58;replayCamera.position.set(ball.x*.36,clamp(10.0+ball.y*.18,10,12),clamp(ball.z*.38-sign*4.6,-8.4,8.4));replayCamera.lookAt(ball.x*.18,.65,ball.z*.35);replayCamera.updateProjectionMatrix();
  }else if(angle==='behind'){
   const sign=p.z>=0?1:-1;
   replayCamera.fov=62;replayCamera.position.set(p.x*.30,2.9,sign*9.4);replayCamera.lookAt(ball.x*.08,1.10,0);replayCamera.updateProjectionMatrix();
  }
  else{const x=p.x>0?-3.85:3.85;replayCamera.position.set(x,1.62,clamp(p.z+2.25,-6.2,7.6));replayCamera.lookAt(p.x*.7+ball.x*.3,clamp((p.y+1.20+ball.y)*.45,1.1,2.4),p.z*.55+ball.z*.45);}
  if(renderScene===scene){
   // Camera-dependent stadium cutaway: the sky camera sits above the
   // solid ceiling, and long lenses must never be blocked by exterior
   // walls. Restore all live visibility in finally.
   roofShell.visible=replayCamera.position.y<7.8;sideShells[0].visible=replayCamera.position.x>-9.6;sideShells[1].visible=replayCamera.position.x<9.6;endShell.visible=replayCamera.position.z>-12.2;
   paintAthleteShadows(performance.now(),true);paintRecordedRibbons(a,b,clamp(t,0,1));
  }replayCamera.updateMatrixWorld(true);renderer.setViewport(vx,vy,vw,vh);renderer.clear(true,true,true);renderer.render(renderScene,replayCamera);
  ctx.fillStyle='#07131c';ctx.fillRect(0,0,target.width,target.height);ctx.drawImage(canvas,vx*ratio,(sz.y-vy-vh)*ratio,vw*ratio,vh*ratio,0,0,target.width,target.height);return true;
 }catch{return false;}finally{for(const r of replayRibbons)if(r)r.mesh.visible=false;renderer.setViewport(oldViewport);for(const [object,parent] of stagedParents)parent?.add(object);shadowMat.opacity=oldShadowOpacity;for(const [object,visible] of povHidden)object.visible=visible;applyReplayVisual(live);for(const [shell,visible] of shellState)shell.visible=visible;paintAthleteShadows(performance.now(),true);hidden.forEach((o,i)=>o.visible=vis[i]);}
}
const athleteModels=new Set(['male','female','court-male','court-female','blender-male','blender-female','mixamo-pro-4k','female-seg-mixamo-4k','playermiii']);
const courtStyleFor=model=>model==='court-male'?'male':model==='court-female'?'female':null;
function courtKitColor(color,model){
 const style=courtStyleFor(model);
 if(style&&['#befa68','#b7ec55','#235cb8'].includes(color))return style==='male'?'#235cb8':'#142b54';
 return color;
}
const baseCosmeticKeys=['shirtColor','shoeColor','racketColor','skinColor','hairColor','shortsColor'];
const racketGearKeys=['racketGripColor','racketStringColor','racketShaftColor','racketAccentColor'];
const cosmeticKeys=[...baseCosmeticKeys,...racketGearKeys];
const cosmeticProps={shirtColor:'cosmeticColor',shoeColor:'cosmeticShoe',racketColor:'cosmeticRacket',skinColor:'cosmeticSkin',hairColor:'cosmeticHair',shortsColor:'cosmeticShorts',racketGripColor:'cosmeticRacketGrip',racketStringColor:'cosmeticRacketStrings',racketShaftColor:'cosmeticRacketShaft',racketAccentColor:'cosmeticRacketAccent'};
const modelAppearanceKeys=['skinColor','hairColor','shoeColor','shortsColor'];
const customRacketDefaults=new WeakMap();
function racketGearMaterials(pro){const r=pro?.racket;const m=r?.userData?.materials||r?.getObjectByName?.('ProceduralRacketVisual')?.userData?.materials;return m?.grip?.isMaterial&&m?.strings?.isMaterial&&m?.shaft?.isMaterial&&m?.accent?.isMaterial?m:null;}
function applyRacketGear(){const m=racketGearMaterials(human.pro);if(!m)return;for(const [key,names] of [['racketGripColor',['grip','tape']],['racketStringColor',['strings']],['racketShaftColor',['shaft']],['racketAccentColor',['accent']]])for(const name of names){const material=m[name];if(!material?.color)continue;if(!customRacketDefaults.has(material))customRacketDefaults.set(material,material.color.clone());const value=human[cosmeticProps[key]];if(cosmeticHex(value)){material.color.set(value);if(name==='tape')material.color.multiplyScalar(.76);}else material.color.copy(customRacketDefaults.get(material));}}
const cosmeticHex=value=>typeof value==='string'&&/^#[a-fA-F0-9]{6}$/.test(value);
function getCosmeticCapabilities(){
 if(!renderer)return baseCosmeticKeys.slice();
 if(proModelStatus!=='ready')return [];
 const extra=racketGearMaterials(human.pro)?racketGearKeys:[];
 if(human.pro?.mixamo&&!human.pro.mixamoAppearance)return ['racketColor',...extra,'previewOrbit','athleteModel'];
 if(retargetedModelId(human.pro)==='uploaded-male')return ['shirtColor','shortsColor','skinColor','racketColor',...extra,'previewOrbit','athleteModel'];
 return [...baseCosmeticKeys,...extra,'previewOrbit','athleteModel'];
}
function mixamoDebugState(){return human.pro?.mixamo&&mixamoModule?{active:true,...mixamoModule.getMixamoGrip(human.pro)}:{active:false};}
function changeMixamoGrip(partial){
 if(!human.pro?.mixamo||!mixamoModule||!partial||typeof partial!=='object')return false;
 const clean={};for(const k of ['rx','ry','rz','px','py','pz'])if(Number.isFinite(partial[k]))clean[k]=clamp(partial[k],k[0]==='r'?-Math.PI*2:-.30,k[0]==='r'?Math.PI*2:.30);
 if(!Object.keys(clean).length)return false;const ok=mixamoModule.setMixamoGrip(human.pro,clean)!==false;if(ok)arenaEmit('mixamoGrip',mixamoDebugState());return ok;
}
function resetMixamoGrip(){if(!human.pro?.mixamo||!mixamoModule)return false;const ok=mixamoModule.resetMixamoGrip(human.pro)!==false;if(ok)arenaEmit('mixamoGrip',mixamoDebugState());return ok;}
function changeMixamoSkeleton(visible){if(!human.pro?.mixamo||!mixamoModule)return false;mixamoModule.setMixamoSkeleton(human.pro,!!visible);const ok=!!mixamoModule.getMixamoGrip(human.pro)?.skeleton===!!visible;if(ok)arenaEmit('mixamoGrip',mixamoDebugState());return ok;}
async function ensureMixamoDebug(){
 try{if(!mixamoDebug){const {installMixamoGripDebug}=await import('./assets/mixamo-grip-debug.mjs?v=106');mixamoDebug=installMixamoGripDebug({getState:mixamoDebugState,applyGrip:changeMixamoGrip,setSkeleton:changeMixamoSkeleton,resetGrip:resetMixamoGrip});}mixamoDebug.refresh();}catch(e){console.warn('Mixamo debug panel unavailable',e);}
}
const ATHLETE_MODEL_KEY='arena.athleteModel';
function getAthleteModel(){return humanVariant;}
function configureAthleteTemplate(template){
 template.scene.traverse(o=>{
  if(!o.isMesh)return;
  for(const material of Array.isArray(o.material)?o.material:[o.material]){
   if(!material)continue;
   for(const key of ['map','emissiveMap']){
    const texture=material[key];
    if(!texture)continue;
    if(texture.colorSpace!==THREE.SRGBColorSpace){
     texture.colorSpace=THREE.SRGBColorSpace;
     texture.needsUpdate=true;
    }
    texture.anisotropy=crispAnisotropy;
   }
  }
 });
}
let blenderMaleModule=null,blenderFemaleModule=null,mixamoPro4KModule=null,femaleSegMixamo4KModule=null,playermiiiModule=null;
async function switchAthleteModel(model,{initial=false}={}){
 if(!athleteModels.has(model)||!renderer||(!initial&&(phase!=='menu'||proModelStatus!=='ready'))||!makeVariantAthlete)return false;
 if(model===humanVariant)return true;
 proModelStatus='loading';if(!initial)arenaEmit('modelReady',{status:'loading'});
 try{
  if(!humanVariants[model]){
   const style=courtStyleFor(model);
   if(model==='uploaded-female'){
    uploadedFemaleModule??=await import('./assets/uploaded-female.mjs?v=201');
    uploadedFemaleAppearance??=await import('./assets/uploaded-female-appearance.mjs?v=126');
    const template=await uploadedFemaleModule.loadUploadedFemale();configureAthleteTemplate(template);
    const viz=uploadedFemaleModule.makeUploadedFemale(template,human,maleAthleteTemplate,human.cosmeticColor||'#b7ec55',.98,'07');
    try{if(!uploadedFemaleAppearance.applyPlayerNewAppearance(viz,{}))throw Error('Uploaded female has no visible skin');humanVariants[model]=viz;}
    catch(error){viz.group.removeFromParent();viz.driver.group.removeFromParent();throw error;}
   }else if(model==='blender-male'){
    uploadedFemaleModule??=await import('./assets/uploaded-female.mjs?v=268');
    blenderMaleModule??=await import('./assets/blender-untitled-male.mjs?v=261');
    const template=await blenderMaleModule.loadBlenderMale();configureAthleteTemplate(template);
    const viz=blenderMaleModule.makeBlenderMale(template,human,maleAthleteTemplate,human.cosmeticColor||'#b7ec55',.98,'07');
    try{blenderMaleModule.applyBlenderMaleAppearance(viz,{});humanVariants[model]=viz;}catch(error){viz.group.removeFromParent();viz.driver?.group?.removeFromParent();throw error;}
   }else if(model==='mixamo-pro-4k'){
    uploadedFemaleModule??=await import('./assets/uploaded-female.mjs?v=268');
    mixamoPro4KModule??=await import('./assets/mixamo-pro-4k.mjs?v=261');
    const template=await mixamoPro4KModule.loadMixamoPro4K();configureAthleteTemplate(template);
    const viz=mixamoPro4KModule.makeMixamoPro4K(template,human,maleAthleteTemplate,human.cosmeticColor||'#b7ec55',.98,'07');
    try{mixamoPro4KModule.applyMixamoPro4KAppearance(viz,{});humanVariants[model]=viz;}catch(error){viz.group.removeFromParent();viz.driver?.group?.removeFromParent();throw error;}
   }else if(model==='female-seg-mixamo-4k'){
    uploadedFemaleModule??=await import('./assets/uploaded-female.mjs?v=268');
    femaleSegMixamo4KModule??=await import('./assets/female-seg-mixamo-4k.mjs?v=261');
    const template=await femaleSegMixamo4KModule.loadFemaleSegMixamo4K();configureAthleteTemplate(template);
    const viz=femaleSegMixamo4KModule.makeFemaleSegMixamo4K(template,human,maleAthleteTemplate,human.cosmeticColor||'#b7ec55',.98,'07');
    try{femaleSegMixamo4KModule.applyFemaleSegMixamo4KAppearance(viz,{});humanVariants[model]=viz;}catch(error){viz.group.removeFromParent();viz.driver?.group?.removeFromParent();throw error;}
   }else if(model==='playermiii'){
    uploadedFemaleModule??=await import('./assets/uploaded-female.mjs?v=272');
    playermiiiModule??=await import('./assets/playermiii.mjs?v=7');
    const template=await playermiiiModule.loadPlayerMiii();configureAthleteTemplate(template);
    const viz=playermiiiModule.makePlayerMiii(template,human,maleAthleteTemplate,human.cosmeticColor||'#b7ec55',.98,'07');
    try{playermiiiModule.applyPlayerMiiiAppearance(viz,{});humanVariants[model]=viz;}catch(error){viz.group.removeFromParent();viz.driver?.group?.removeFromParent();throw error;}
   }else if(model==='blender-female'){
    uploadedFemaleModule??=await import('./assets/uploaded-female.mjs?v=268');
    blenderFemaleModule??=await import('./assets/blender-female.mjs?v=261');
    const template=await blenderFemaleModule.loadBlenderFemale();configureAthleteTemplate(template);
    const viz=blenderFemaleModule.makeBlenderFemale(template,human,maleAthleteTemplate,human.cosmeticColor||'#b7ec55',.98,'07');
    try{blenderFemaleModule.applyBlenderFemaleAppearance(viz,{});humanVariants[model]=viz;}catch(error){viz.group.removeFromParent();viz.driver?.group?.removeFromParent();throw error;}
   }else if(model==='mixamo'){
    mixamoModule??=await import('./assets/mixamo-athlete.mjs?v=171');
    const template=await mixamoModule.loadMixamoAthlete();
    configureAthleteTemplate(template);
    const viz=mixamoModule.makeMixamoAthlete(template,human,human.cosmeticColor||'#b7ec55',.98,'07');
    viz.mixamo??=true;
    try{mixamoAppearanceModule??=await import('./assets/mixamo-appearance.mjs?v=126');mixamoAppearanceModule.applyMixamoAppearance(viz,{});}catch(error){console.warn('Mixamo appearance unavailable',error);}
    humanVariants[model]=viz;
   }else{
    let template=maleAthleteTemplate;
    if(model==='female'||style==='female'){
     const {loadFemaleAthlete}=await import('./assets/athlete-variant.js?v=170');
     template=await loadFemaleAthlete(maleAthleteTemplate.sportsMotion,{courtStyle:!!style});
     configureAthleteTemplate(template);
    }
    humanVariants[model]=makeVariantAthlete(template,human,courtKitColor(human.cosmeticColor||'#b7ec55',model),.98,'07',style);
   }
   configureArenaCast(humanVariants[model]);
  }
  const old=human.pro,next=humanVariants[model];
  if(old!==next){human.root.remove(old.group);if(retargetedModelId(old)){old.driver?.group?.removeFromParent();}human.root.add(next.group);human.pro=next;if(retargetedModelId(old)||retargetedModelId(next)){human.footTargets=null;human.splitVisual=null;human.backhandPivot=null;}}
  humanVariant=model;try{localStorage.setItem(ATHLETE_MODEL_KEY,model);}catch{}
  if(model==='mixamo')void ensureMixamoDebug();else mixamoDebug?.refresh();
  setCosmetics(Object.fromEntries(cosmeticKeys.map(k=>[k,human[cosmeticProps[k]]??null])));animatePlayer(human,0);return true;
 }catch(e){console.warn('Optional athlete unavailable',e);return false;}
 finally{if(!initial){proModelStatus='ready';arenaEmit('modelReady',{status:'ready'});}}
}
function applyProAppearance(){if(retargetedModelId(human.pro)){
 const palette={},fields={shirt:'shirtColor',shorts:'shortsColor',skin:'skinColor',hair:'hairColor',shoes:'shoeColor',racket:'racketColor'};
 for(const [k,key] of Object.entries(fields)){const value=human[cosmeticProps[key]];if(cosmeticHex(value))palette[k]=value;}
 const mid=retargetedModelId(human.pro);if(mid==='uploaded-female')uploadedFemaleAppearance?.applyPlayerNewAppearance(human.pro,palette);else if(mid==='blender-male')blenderMaleModule?.applyBlenderMaleAppearance(human.pro,palette);else if(mid==='blender-female')blenderFemaleModule?.applyBlenderFemaleAppearance(human.pro,palette);else if(mid==='mixamo-pro-4k')mixamoPro4KModule?.applyMixamoPro4KAppearance(human.pro,palette);else if(mid==='female-seg-mixamo-4k')femaleSegMixamo4KModule?.applyFemaleSegMixamo4KAppearance(human.pro,palette);else if(mid==='playermiii')playermiiiModule?.applyPlayerMiiiAppearance(human.pro,palette);return;
 }if(human.pro?.mixamo){const frame=human.pro.racket?.userData?.materials?.frame;if(frame?.color&&human.racketMaterial?.color)frame.color.copy(human.racketMaterial.color);if(mixamoAppearanceModule&&human.pro.mixamoAppearance){const fields={shirt:'shirtColor',shorts:'shortsColor',skin:'skinColor',hair:'hairColor',shoes:'shoeColor'},palette={};for(const [k,key] of Object.entries(fields)){const value=human[cosmeticProps[key]];palette[k]=cosmeticHex(value)?value:mixamoAppearanceModule.MIXAMO_DEFAULT_COLORS[k];}mixamoAppearanceModule.setMixamoAppearance(human.pro,palette);}return;}for(const masks of human.pro?.appearanceTints||[]){for(const key of modelAppearanceKeys){const value=human[cosmeticProps[key]],u=masks[key];if(cosmeticHex(value)){const c=new THREE.Color(value);u.set(c.r,c.g,c.b,1);}else u.set(0,0,0,0);}}const procedural=human.pro?.procedural;if(procedural){const map={skinColor:'skin',hairColor:'hair',shoeColor:'shoes',shortsColor:'shorts'};for(const [key,name] of Object.entries(map)){const material=procedural.materials[name],value=human[cosmeticProps[key]];if(material?.isMaterial){if(cosmeticHex(value))material.color.set(value);else material.color.copy(procedural.defaults[name]);}}if(procedural.materials.skinShade)procedural.materials.skinShade.color.copy(procedural.materials.skin.color).multiplyScalar(.66);if(procedural.materials.lip)procedural.materials.lip.color.copy(procedural.materials.skin.color).lerp(new THREE.Color(0x994c42),.32);procedural.frame.color.copy(human.racketMaterial.color);}}
function setCosmetics(o={}){
 if(!o||typeof o!=='object')return false;
 for(const key of cosmeticKeys){if(!Object.hasOwn(o,key))continue;const value=o[key];if(cosmeticHex(value))human[cosmeticProps[key]]=value;else if(value===null&&(racketGearKeys.includes(key)||modelAppearanceKeys.includes(key)&&key!=='shoeColor'))delete human[cosmeticProps[key]];}
 if(cosmeticHex(human.cosmeticColor)){M.player.color.set(human.cosmeticColor);human.sleeveMaterial.color.set(human.cosmeticColor).multiplyScalar(.76);human.panelMaterial.color.set(human.cosmeticColor).multiplyScalar(.48);for(const t of human.pro?.tints||[])t.set(courtKitColor(human.cosmeticColor,humanVariant));}
 if(cosmeticHex(human.cosmeticShoe))human.shoeMaterial.color.set(human.cosmeticShoe);
 if(cosmeticHex(human.cosmeticRacket)){human.racketMaterial.color.set(human.cosmeticRacket);human.grab3dFrame?.color.set(human.cosmeticRacket);}
 applyProAppearance();applyRacketGear();if(human.pro?.skort)human.pro.skort.material.color.set(human.cosmeticShorts||'#142640');if(human.pro?.ponytail)human.pro.ponytail.material.color.set(human.cosmeticHair||'#231c1b');return true;
}
// Read-only diagnostic for the static official. Never changes scene/camera state.
function umpireProfile(){
 if(!profileEnabled||!courtOfficial||!renderer)return null;
 const position=courtOfficial.getWorldPosition(v()),forward=v(0,0,-1).transformDirection(courtOfficial.matrixWorld),toward=v(-position.x,0,-position.z).normalize(),view=camera.position.clone().sub(position);view.y=0;view.normalize();
 const r=stage.getBoundingClientRect(),project=p=>{const q=p.project(camera);return [r.left+(q.x+1)*r.width/2,r.top+(1-q.y)*r.height/2,q.z];};
 const bounds=new THREE.Box3().setFromObject(courtOfficial),corners=[];
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])corners.push(project(v(x,y,z)));
 const geometry=[];courtOfficial.traverse(o=>{if(!o.isMesh||o.name==='ArenaOfficialRoleBadge')return;const g=o.geometry,p=g.getAttribute('position');let checksum=0;for(let i=0;i<p.array.length;i++)checksum+=(i%127+1)*p.array[i];geometry.push({vertices:p.count,triangles:(g.index?.count??p.count)/3,checksum});});
 const model=courtOfficial.userData.officialRender,head=model?.headPivot;
 return {position:position.toArray(),forward:forward.toArray(),towardCourt:forward.dot(toward),camera:camera.position.toArray(),towardCamera:forward.dot(view),rotationY:courtOfficial.rotation.y,geometry,corners,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,model:courtOfficial.userData.official,attire:model?.attire||null,seatY:model?.seatY??null,soleY:model?.soleY??null,headAngles:head?[head.rotation.x,head.rotation.y]:null,bounds:{min:bounds.min.toArray(),max:bounds.max.toArray()}};
}
const ArenaAPI={version:1,setCameraMode:setLiveCameraMode,getCameraMode:()=>cameraMode,getBroadcastScore:currentBoardState,getCinematicState:()=>({impactFrames:0,slowRemaining,recordedImpact:!!decisiveHighlight,recordedElapsed:decisiveHighlight?.elapsed??0,cameraRetreat:0}),getTimingQA:()=>timingQAEnabled?{last:timingQALast,current:flight&&flight.from===1?{delta:flight.t-flight.plan.t*flight.duration,markerDistance:Math.hypot(human.x-flight.plan.zone.x,human.z-flight.plan.zone.z),eligible:legalLanding(flight)&&inContactWindow(human,flight,shuttle.position,flight.t/flight.duration),duration:flight.duration,planT:flight.plan.t}:null}:null,getUmpireProfile:umpireProfile,setPostureQAStage:stage=>{if(postureQAEnabled)postureQAStage=stage?String(stage):null;},getShotQA:()=>shotQAEnabled?shotQARows.slice():null,resetShotQA:()=>{if(shotQAEnabled){shotQARows.length=0;for(const p of players)p.shotQAActive=false;}},getVenue:venueInfo,getContactQA:()=>new URLSearchParams(location.search).has('contactqa')?players.map((p,slot)=>({slot,label:p.label,impacts:p.pro?.contactQARows?.slice()??[]})):null,getGaitQA:()=>gaitQAEnabled?{ticks:gaitQATicks.slice(),renders:gaitQARenders.slice()}:null,setGaitQAStage:stage=>{if(gaitQAEnabled)gaitQAStage=String(stage);},resetGaitQA:()=>{if(gaitQAEnabled){gaitQAStage='idle';gaitQALastTick=-1;gaitQATicks.length=gaitQARenders.length=0;}},getGroundShadowProfile:()=>profileEnabled?players.map(p=>({visible:!!p.groundShadow?.plane.visible,stats:p.groundShadow?.stats??null})):null,drawLiteDiagnostic:()=>{if(profileEnabled&&!renderer){drawSoftware();return true;}return false;},getCameraProfile:()=>{if(!profileEnabled)return null;const rect=stage.getBoundingClientRect(),proj=o=>{const p=o.project(camera);return [(rect.left+(p.x+1)*rect.width/2)/innerWidth,(rect.top+(1-p.y)*rect.height/2)/innerHeight,p.z];};return {viewport:[innerWidth,innerHeight],stage:[rect.left,rect.top,rect.width,rect.height],mode:cameraMode,actionOrbit,position:camera.position.toArray(),look:cameraLook.toArray(),fov:camera.fov,compactMarkerPitch,head:human.pro?proj(human.pro.bones.Head.getWorldPosition(v())):null,feet:human.pro?['LeftFoot','RightFoot'].map(n=>proj(human.pro.bones[n].getWorldPosition(v()))):null,net:proj(v(0,1.53,0)),shuttle:proj(shuttle.position.clone()),shuttleWorld:shuttle.position.toArray(),marker:marker.visible?proj(marker.position.clone()):null,markerGround:marker.visible?[-1,1].flatMap(x=>[-1,1].map(z=>proj(v(marker.position.x+x*HIT_ZONE_RADIUS,.055,marker.position.z+z*HIT_ZONE_RADIUS)))):null,markerRetreat:markerCameraRetreat,markerState:markerFeedbackState,nearCorners:[proj(v(-3.05,0,6.7)),proj(v(3.05,0,6.7))]};},getRenderProfile:()=>profileEnabled?frameProfiles.slice():null,resetRenderProfile:()=>{if(profileEnabled)frameProfiles.length=0;},getTutorial:()=>guidedLesson?{step:guidedLesson.step,distance:guidedLesson.distance,returns:practiceReturns}:null,getGraphics:()=>({androidDevice,fullAndroidGraphics,constrainedAndroid,presentationHz:presentationHz(),antialias:renderer?.getContext().getContextAttributes()?.antialias??null,mode:qualityMode,scale:renderScale,locked:!!matchGraphicsLock,lockedScale:matchGraphicsLock?.scale??null,nextMode:nextGraphicsMode,webgl:!!renderer,modelStatus:proModelStatus,cameraZoom,trailPoints:shuttleTrail.length,fallbackReason:renderer?null:useLite?'selected':'unavailable',nativeDpr:window.devicePixelRatio||1,maxScale:highBackingScale(),clarityFloor:graphicsScaleFor('auto'),autoStartScale:graphicsScaleFor('auto'),backingWidth:canvas.width,backingHeight:canvas.height,cssWidth:stage.clientWidth,cssHeight:stage.clientHeight,detail:qualityMode==='low'||autoLowDetail&&qualityMode==='auto'?'performance':'full'}),setGraphicsQuality,setAutoReach,setFingerCurl:val=>{const v=Math.max(0,Math.min(1.5,Number(val)||0));window.__arenaFingerCurl=v;if(human?.pro)animatePlayer(human,0);return v;},setFingerScale:(digit,val)=>{if(!['Index','Middle','Ring','Pinky','Thumb'].includes(digit))return null;const v=Math.max(0,Math.min(1.8,Number(val)));if(!Number.isFinite(v))return null;window.__arenaFingerScale={...(window.__arenaFingerScale||{}),[digit]:v};if(human?.pro)animatePlayer(human,0);return v;},setPalmSpread:val=>{const v=Math.max(-1,Math.min(1,Number(val)||0));window.__arenaPalmSpread=v;if(human?.pro)animatePlayer(human,0);return v;},setKnuckleEuler:(x,y,z)=>{const c=n=>Math.max(-90,Math.min(90,Number(n)||0));const e={x:c(x),y:c(y),z:c(z)};window.__arenaKnuckleEuler=e;if(human?.pro)animatePlayer(human,0);return e;},setKnucklePalm:val=>{const v=Math.max(-90,Math.min(120,Number(val)||0));window.__arenaKnucklePalm=v;if(human?.pro)animatePlayer(human,0);return v;},setWristAngle:val=>{const v=Math.max(-180,Math.min(180,Number(val)||0));window.__arenaWristAngle=v;if(human?.pro)animatePlayer(human,0);return v;},setWristEuler:(x,y,z)=>{const c=n=>Math.max(-180,Math.min(180,Number(n)||0));const e={x:c(x),y:c(y),z:c(z)};window.__arenaWristEuler=e;window.__arenaWristAngle=e.x;if(human?.pro)animatePlayer(human,0);return e;},setThumbEuler:(x,y,z)=>{const c=n=>Math.max(-180,Math.min(180,Number(n)||0));const e={x:c(x),y:c(y),z:c(z)};window.__arenaThumbEuler=e;if(human?.pro)animatePlayer(human,0);return e;},setThumbTipBend:val=>{const v=Math.max(-90,Math.min(90,Number(val)||0));window.__arenaThumbTipBend=v;if(human?.pro)animatePlayer(human,0);return v;},setThumbBone:(idx,val)=>{if(!['t1','t2','t3'].includes(idx))return null;const v=Math.max(-90,Math.min(90,Number(val)||0));window.__arenaThumbBones={...(window.__arenaThumbBones||{}),[idx]:v};if(human?.pro)animatePlayer(human,0);return v;},setRacketOffset:(x,y,z)=>{const c=n=>Math.max(-80,Math.min(80,Number(n)||0));const o={x:c(x),y:c(y),z:c(z)};window.__arenaRacketOffset=o;if(human?.pro)animatePlayer(human,0);return o;},setRacketEuler:(x,y,z)=>{const c=n=>Math.max(-180,Math.min(180,Number(n)||0));const e={x:c(x),y:c(y),z:c(z)};window.__arenaRacketEuler=e;if(human?.pro)animatePlayer(human,0);return e;},getRivalProfiles:()=>RIVAL_PROFILES.map(({weights,...p})=>({...p})),getRivalProfile:()=>activeRivalProfile.id,getAutoReach:()=>autoReachEnabled,startMatch:startExternalMatch,on(name,fn){if(typeof fn!=='function')return()=>{};if(!arenaListeners.has(name))arenaListeners.set(name,new Set());arenaListeners.get(name).add(fn);return()=>arenaListeners.get(name)?.delete(fn);},getStats:arenaStats,getVisualStats:()=>players.map(p=>p.pro?{label:p.label,head:p.pro.bones.Head.getWorldPosition(v()).toArray(),hips:p.pro.bones.Hips.getWorldPosition(v()).toArray(),shoulder:p.pro.bones.RightUpperArm.getWorldPosition(v()).toArray(),legRoots:['LeftUpperLeg','RightUpperLeg'].map(n=>p.pro.bones[n].getWorldPosition(v()).toArray()),knees:['LeftLowerLeg','RightLowerLeg'].map(n=>p.pro.bones[n].getWorldPosition(v()).toArray()),hands:['LeftHand','RightHand'].map(n=>p.pro.bones[n].getWorldPosition(v()).toArray()),elbows:['LeftLowerArm','RightLowerArm'].map(n=>p.pro.bones[n].getWorldPosition(v()).toArray()),feet:['LeftFoot','RightFoot'].map(n=>p.pro.bones[n].getWorldPosition(v()).toArray()),footTargets:p.footTargets?.map(f=>f?{swing:f.swing,position:[f.position.x,f.position.y,f.position.z]}:null)??null,racket:p.pro.racket.localToWorld(v(0,.63,0)).toArray(),contact:p.contactPos?.toArray()??null,stroke:p.stroke,swing:p.swing,swingAge:p.swingAge,swingMode:p.swingMode,impact:p.pro.impact??null,reach:p.pro.reachVisual??null}:null),getCosmeticCapabilities,getAthleteModel,setAthleteModel:model=>switchAthleteModel(model),getSnapshot:arenaSnapshot,restartOnlineMatch,isOnlineOptionsOpen:()=>onlineMenuOpen,isPaused:()=>paused,getBroadcastOptions,canReviewLastPoint,getBroadcastLock:()=>broadcastLock?{...broadcastLock}:null,setBroadcastLock,renderLiteIntro,getReplayVisual,renderReplayVisual,setCosmetics,drawAvatarPreview,drawRivalPreview,openMenu:menu,connectNetwork,receiveInput,applySnapshot,disconnectNetwork,setNetworkConnected};
ArenaAPI.getUploadedFemaleQA=()=>human.pro?.uploadedFemale?uploadedFemaleModule?.getUploadedFemaleQA(human.pro):null;
ArenaAPI.releaseVersion=document.documentElement?.dataset?.arenaRelease||'';
ArenaAPI.getRetargetedAthleteQA=()=>retargetedModelId(human.pro)?uploadedFemaleModule?.getRetargetedQA(human.pro):null;
ArenaAPI.getMixamoGrip=mixamoDebugState;ArenaAPI.setMixamoGrip=changeMixamoGrip;ArenaAPI.resetMixamoGrip=resetMixamoGrip;ArenaAPI.setMixamoSkeleton=changeMixamoSkeleton;
ArenaAPI.getMixamoRigQA=()=>{const p=human.pro;if(!p?.mixamo)return null;return {bones:Object.entries(p.bones).map(([name,b])=>({name,actual:b.name,position:b.position.toArray(),scale:b.scale.toArray(),quaternion:b.quaternion.toArray()})),racketParent:p.racket.parent?.name,clips:p.mixamoClips??Object.keys(p.mixamo?.clips??{}),grip:mixamoDebugState(),model:humanVariant};};
ArenaAPI.getLightingProfile=()=>profileEnabled?{physical:activePhysicalShadows,map:key.shadow.map?[key.shadow.map.width,key.shadow.map.height]:null,casters:players.filter(p=>p.root.visible).reduce((n,p)=>{p.pro?.group?.traverse(o=>{if((o.isSkinnedMesh||p.pro?.procedural&&o.isMesh)&&o.castShadow)n++;});return n;},0),courtPBR:M.court.isMeshStandardMaterial,normal:!!M.court.normalMap,roughnessTexture:!!M.court.roughnessMap,reflection:!!M.court.envMap,apronNormal:!!M.outer.normalMap,wood:!!M.floor.map,linePBR:M.line.isMeshStandardMaterial,detailFixtures:premiumDetail.filter(o=>o.visible).length,projected:activeProjectedShadows,occlusion:!!courtOcclusion?.mesh.visible,occlusionFootprints:courtOcclusion?.footprints.length??0,keySlope:[courtShadowSlope.x,courtShadowSlope.z],crowdAtlas:crowdAtlasReady,exposure:renderer?.toneMappingExposure??null}:null;
ArenaAPI.getCourtPresentationQA=()=>profileEnabled?{phase,paused,service:serviceZone.visible?{slot:players.indexOf(serviceActor),zone:[serviceZone.position.x,serviceZone.position.z,serviceZone.scale.x,serviceZone.scale.y],origin:[serviceOrigin.position.x,serviceOrigin.position.z,serviceOrigin.scale.x,serviceOrigin.scale.y],ring:serverRing.position.toArray(),ringSweep:serverRing.geometry.parameters.thetaLength,actor:[serviceActor.root.position.x,serviceActor.root.position.z]}:null,landing:landingRing.visible?{...landingOutcome,ring:landingRing.position.toArray(),color:landingRing.material.color.getHexString()}:null,contactMarker:marker.visible,athleteState:$('athleteCue').dataset.state,athleteVisible:!$('athleteCue').hidden,release:lastReleaseCue&&clock<lastReleaseCue.until?{...lastReleaseCue}:null}:null;
for(const event of ['matchStart','menu','modelReady','pause'])ArenaAPI.on(event,()=>swipeMode?.refreshCapabilities());
for(const event of ['matchStart','menu','matchEnd'])ArenaAPI.on(event,()=>swipeMode?.resetSelection());
$('courtStadiumSelect')?.addEventListener?.('change',e=>{requestStadium(e.target.value);e.target.blur();});
ArenaAPI.on('matchStart',()=>seatWalkoutCoaches(!network&&mode!=='practice'));
ArenaAPI.on('menu',()=>seatWalkoutCoaches(false));
ArenaAPI.getRuntimeStatus=()=>({...runtimeStatus,phase,tick:simulationTick,webglContextLost,webglRecovery,simulationBlocked:runtimeSimulationBlocked(),lastError:runtimeStatus.lastError?{...runtimeStatus.lastError}:null});
ArenaAPI.getCourtsideOfficials=()=>profileEnabled&&originalCourtside?originalCourtside.officialQA?.()??[]:null;
ArenaAPI.getWalkoutCoaches=()=>renderer?walkoutCoachState.map(t=>{const team=walkoutDressing?.teams.find(x=>x.side===t.side),active=!!walkoutDressing?.root.visible;return {...t,visible:active&&!!team?.coach?.root.visible,bagVisible:active&&!!team?.bag.visible,chairVisible:active&&!!team?.chair.visible};}):(!network&&mode!=='practice'&&phase!=='menu'?[1,-1].map(side=>({side,seated:true,dropped:true,bag:[-side*3.89,.20,side*5.25],visible:true,bagVisible:true,chairVisible:true,compatibility:true})):[]);
if(typeof window!=='undefined'){ArenaAPI.renderMatchIntro=renderMatchIntro;
window.Arena=ArenaAPI;try{window.dispatchEvent(new CustomEvent('arena-ready',{detail:ArenaAPI}));}catch{}}

function pauseForWebglLoss(){if(!webglContextLost){runtimeStatus.contextLosses++;for(const p of players)clearRacketRibbon(p.whipRibbon);}
 webglContextLost=true;
 if(network||webglRecovery==='lost'||!['flight','ready','point','ending','nextgame','interval','recovery'].includes(phase))return;
 webglResumeWhenReady=webglRecovery==='restoring'?webglResumeWhenReady:!paused&&!broadcastLock&&!runtimeSimulationBlocked();webglRecovery='lost';paused=true;resetCinematics();
 for(const source of movementSources.keys())if(source.startsWith('key:'))webglCancelledKeys.add(source.slice(4));
 clearMovement();queued=null;queuedTechnique=null;queuedSwipeAim=null;queuedSwipeIntent=null;queuedSmartIntent=null;
 document.querySelectorAll('.shot,.touch-shot').forEach(b=>b.classList.remove('chosen'));
 paintChargeGauge(null);$('pauseOverlay').classList.remove('hidden');paintWebglRecovery();score();arenaEmit('pause',{matchId,paused:true});
}
if(renderer){
 canvas.addEventListener('webglcontextlost',e=>{
  // Permit Three.js to restore rendering on every device; host physics
  // continues independently while GPU work is suspended.
  e.preventDefault();
  pauseForWebglLoss();
  // Only explicitly simulated recovery can request extension restoration.
  // A real device loss is restored by the browser when its GPU is ready.
  const extension=requestedContextRebuild;
  if(extension)setTimeout(()=>{if(requestedContextRebuild!==extension||!webglContextLost)return;try{extension.restoreContext();}catch(error){graphicsFailure('context rebuild restore',error);}},200);
 });
 canvas.addEventListener('webglcontextrestored',()=>{
  webglContextLost=false;requestedContextRebuild=null;runtimeStatus.contextRestores++;runtimeStatus.retryAt=0;visualRetry.clear();
  // A restored device owns fresh GPU state; re-apply the exact locked
  // backing only once if viewport changed while the GPU was unavailable.
  try{resize();restoreRendererState();}catch(error){graphicsFailure('context restore setup',error);}
  swipeMode?.refreshCapabilities();
  if(!network&&webglRecovery==='lost')webglRecovery='restoring';
 });
}
menu();for(const p of players)if(p.root.visible)animatePlayer(p,0);requestAnimationFrame(tick);

// Full skinned athlete and its motion library must load before WebGL play.
async function prepareProAthletes(){
 if(!renderer)return;
 window.ArenaBoot?.stage(2,'Loading athlete rig and motion library…');
 try{const [{loadProAthlete,makeProAthlete,updateProAthlete,canAnimateTrick},ribbon]=await Promise.all([import('./assets/pro-athlete.js?v=171'),import('./assets/racket-whip-ribbon.mjs?v=86')]);({createRacketRibbon,clearRacketRibbon,updateRacketRibbon}=ribbon);const template=await loadProAthlete();configureAthleteTemplate(template);maleAthleteTemplate=template;makeVariantAthlete=makeProAthlete;proUpdate=updateProAthlete;trickPoseEligible=canAnimateTrick;
  const colors=[human.cosmeticColor||'#b7ec55','#ee795b','#71d6b3','#f1a26d'];for(let i=0;i<players.length;i++){players[i].pro=makeProAthlete(template,players[i],colors[i],.98,['07','18','11','24'][i]);configureArenaCast(players[i].pro);}
  humanVariants.male=human.pro;
  window.ArenaBoot?.stage(3,'Preparing your locker athlete…');
  let requestedAthlete;
  try{requestedAthlete=localStorage.getItem(ATHLETE_MODEL_KEY);}catch{}
  if(!requestedAthlete||!['blender-male','blender-female','mixamo-pro-4k','female-seg-mixamo-4k','playermiii'].includes(requestedAthlete))requestedAthlete='female-seg-mixamo-4k';
  if(requestedAthlete&&requestedAthlete!=='male'){
   const restored=athleteModels.has(requestedAthlete)&&await switchAthleteModel(requestedAthlete,{initial:true});
   if(!restored){try{localStorage.removeItem(ATHLETE_MODEL_KEY);}catch{}}
  }
  window.ArenaBoot?.stage(4,'Loading opponent and doubles athletes…');
  // Upgrade AI opponent (cpu) to Rohan · Pro (mixamo-pro-4k) & doubles partner/rival2 to real 3D athletes!
  try{
   uploadedFemaleModule??=await import('./assets/uploaded-female.mjs?v=268');
   blenderMaleModule??=await import('./assets/blender-untitled-male.mjs?v=261');
   blenderFemaleModule??=await import('./assets/blender-female.mjs?v=261');
   mixamoPro4KModule??=await import('./assets/mixamo-pro-4k.mjs?v=261');
   const [bmTpl,bfTpl,rohanTpl]=await Promise.all([blenderMaleModule.loadBlenderMale(),blenderFemaleModule.loadBlenderFemale(),mixamoPro4KModule.loadMixamoPro4K()]);
   configureAthleteTemplate(bmTpl);configureAthleteTemplate(bfTpl);configureAthleteTemplate(rohanTpl);rivalFemaleTemplate=bfTpl;
   const oppDefs=[
    [1,'rohan',rohanTpl,'#ee795b','#182534','18'],
    [2,'female',bfTpl,'#71d6b3','#182534','11'],
    [3,'male',bmTpl,'#f1a26d','#182534','24']
   ];
   for(const [idx,kind,tpl,shirt,shorts,num] of oppDefs){
    const actor=players[idx];if(!actor)continue;
    const old=actor.pro;
    const viz=kind==='rohan'
     ?mixamoPro4KModule.makeMixamoPro4K(tpl,actor,template,shirt,.98,num)
     :kind==='female'
     ?blenderFemaleModule.makeBlenderFemale(tpl,actor,template,shirt,.98,num)
     :blenderMaleModule.makeBlenderMale(tpl,actor,template,shirt,.98,num);
    if(kind==='rohan')mixamoPro4KModule.applyMixamoPro4KAppearance(viz,{shirt,shorts,racket:shirt});
    else if(kind==='female')blenderFemaleModule.applyBlenderFemaleAppearance(viz,{shirt,shorts,racket:shirt});
    else blenderMaleModule.applyBlenderMaleAppearance(viz,{shirt,shorts,racket:shirt});
    if(old){actor.root.remove(old.group);}
    actor.pro=viz;actor.footTargets=null;actor.splitVisual=null;actor.backhandPivot=null;
    configureArenaCast(viz);if(idx===1)rivalVariants.male=viz;
   }
  }catch(e){console.warn('AI athlete upgrade skipped',e);}
  window.ArenaBoot?.stage(5,'Finalizing athlete animations…');
  if(androidDevice&&!fullAndroidGraphics)try{const {loadSeatedOfficialTemplate,cloneSeatedOfficial}=await import('./assets/court-umpire.js?v=170'),template=await loadSeatedOfficialTemplate();compactCoachFactory=side=>cloneSeatedOfficial(template,{role:side===1?'coachHome':'coachAway',skin:side===1?0xffe6d2:0xd9b59a,hair:0x68686a});}catch(e){console.warn('Mobile coach template unavailable',e);}

  if(!new URLSearchParams(location.search).has('legacyShadow')){try{groundShadowModule=await import('./assets/player-ground-shadow.js?v=169');for(const p of players)p.groundShadow=groundShadowModule.createGroundShadow(THREE,scene,androidDevice&&!fullAndroidGraphics?64:128);}catch{groundShadowModule=null;}}proModelStatus='ready';applyProAppearance();for(const p of players)if(p.root.visible)animatePlayer(p,0);arenaEmit('modelReady',{status:'ready'});
 }catch(e){proModelStatus='error';for(const p of players){if(p.pro){p.root.remove(p.pro.group);p.body.visible=true;p.pro=null;}}console.error('Arena athlete load failed',e);arenaEmit('modelReady',{status:'error'});}
}
void prepareProAthletes();
