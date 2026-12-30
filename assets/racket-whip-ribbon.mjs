/* Original renderer-only short exposure ribbon. Samples are attached to the
 * real solved racket head in world space, never the shuttle or a fake path. */
import * as THREE from '../three.module.min.js';
export const RIBBON_MAX_SAMPLES=11,RIBBON_LIFETIME=.11,RIBBON_TIP_Y=.81;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
export function ribbonStyle(type){
 if(/fakeSmashDrop|drop|net|shortServe|reverseSlice/i.test(type??''))return {brightness:.48,width:.62};
 if(/smash/i.test(type??''))return {brightness:1,width:1.15};
 if(/drive|behindBack|tweener|flickServe/i.test(type??''))return {brightness:.76,width:.82};
 return {brightness:1,width:.93};
}
export function ribbonEnvelope(progress,type){
 if(!Number.isFinite(progress)||progress<=.35||progress>=.60)return 0;
 const inGain=clamp((progress-.35)/.045,0,1),outGain=clamp((.60-progress)/.06,0,1);
 return .36*ribbonStyle(type).brightness*inGain*inGain*(3-2*inGain)*outGain*outGain*(3-2*outGain);
}
export function appendRibbonSample(state,{progress,dt,tip,edge,active=true}){
 if(!active||!Number.isFinite(progress)||progress<.35||progress>.60||!tip?.every(Number.isFinite)||!edge?.every(Number.isFinite))return {samples:[],clock:0,progress:null};
 let samples=state?.samples??[],clock=(state?.clock??0)+Math.max(0,Number.isFinite(dt)?dt:0);
 const prev=samples.at(-1);
 if(state?.progress>progress+.02||prev&&Math.hypot(...tip.map((v,i)=>v-prev.tip[i]))>1.05){samples=[];clock=0;}
 // An immediate contact solve may occur at dt=0. Retain an actual moved
 // head point, but never fill the strip with coincident samples.
 if(!samples.length||Math.hypot(...tip.map((v,i)=>v-samples.at(-1).tip[i]))>.008){
  samples=[...samples,{tip:[...tip],edge:[...edge],clock}];
 }
 samples=samples.filter(s=>clock-s.clock<=RIBBON_LIFETIME).slice(-RIBBON_MAX_SAMPLES);
 return {samples,clock,progress};
}
export function createRacketRibbon(scene){
 const geometry=new THREE.BufferGeometry(),pos=new Float32Array(RIBBON_MAX_SAMPLES*2*3),colors=new Float32Array(RIBBON_MAX_SAMPLES*2*4),indices=[];
 geometry.setAttribute('position',new THREE.BufferAttribute(pos,3).setUsage(THREE.DynamicDrawUsage));
 geometry.setAttribute('tint',new THREE.BufferAttribute(colors,4).setUsage(THREE.DynamicDrawUsage));
 for(let i=0;i<RIBBON_MAX_SAMPLES-1;i++){const a=i*2;indices.push(a,a+1,a+2,a+1,a+3,a+2);}
 geometry.setIndex(indices);geometry.setDrawRange(0,0);
 const material=new THREE.ShaderMaterial({transparent:true,depthWrite:false,depthTest:true,side:THREE.DoubleSide,toneMapped:false,
  vertexShader:'attribute vec4 tint; varying vec4 vTint; void main(){vTint=tint;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec4 vTint; void main(){gl_FragColor=vTint;}'});
 const mesh=new THREE.Mesh(geometry,material);mesh.name='RacketWhipRibbon';mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=12;scene.add(mesh);
 return {mesh,geometry,pos,colors,state:null,head:new THREE.Vector3(),edge:new THREE.Vector3(),motion:new THREE.Vector3(),view:new THREE.Vector3()};
}
export function clearRacketRibbon(ribbon){if(!ribbon)return;ribbon.state=null;ribbon.mesh.visible=false;ribbon.geometry.setDrawRange(0,0);}
export function updateRacketRibbon(ribbon,racket,progress,dt,active,camera=null,type=null){
 if(!ribbon)return;
 const style=ribbonStyle(type),gain=ribbonEnvelope(progress,type);
 if(!racket||!active||progress<.35||progress>.60){clearRacketRibbon(ribbon);return;}
 // Top outer frame, slightly beyond the string centre (.63 local Y).
 racket.updateWorldMatrix(true,false);
 racket.localToWorld(ribbon.head.set(0,RIBBON_TIP_Y,0));
 racket.localToWorld(ribbon.edge.set(.105*style.width,RIBBON_TIP_Y,0));ribbon.edge.sub(ribbon.head);
 // Camera-facing sweep width makes the thin ribbon readable from either
 // court end instead of vanishing edge-on with the flipping stringbed.
 const prev=ribbon.state?.samples?.at(-1);
 if(camera&&prev){
  ribbon.motion.copy(ribbon.head).sub(ribbon.view.fromArray(prev.tip));
  ribbon.view.copy(camera.position).sub(ribbon.head);
  if(ribbon.motion.lengthSq()>.000064&&ribbon.view.lengthSq()>.0001){
   ribbon.motion.cross(ribbon.view).normalize().multiplyScalar(.11*style.width);
   if(ribbon.motion.dot(ribbon.view.fromArray(prev.edge))<0)ribbon.motion.negate();
   ribbon.edge.copy(ribbon.motion);
  }
 }
 ribbon.state=appendRibbonSample(ribbon.state,{progress,dt,tip:ribbon.head.toArray(),edge:ribbon.edge.toArray()});
 const {samples,clock}=ribbon.state,n=samples.length;
 for(let i=0;i<n;i++){
  const s=samples[i],age=clamp((clock-s.clock)/RIBBON_LIFETIME,0,1),along=i/Math.max(1,n-1),fade=(1-age)**1.45*along;
  for(let side=0;side<2;side++){const v=i*2+side,w=(side?1:-1)*(.22+.78*along)*(1-.35*age);
   for(let k=0;k<3;k++)ribbon.pos[v*3+k]=s.tip[k]+s.edge[k]*w;
   ribbon.colors.set([.58+.42*along,.88+.12*along,1,gain*fade],v*4);
  }
 }
 ribbon.geometry.attributes.position.needsUpdate=true;ribbon.geometry.attributes.tint.needsUpdate=true;
 ribbon.geometry.setDrawRange(0,Math.max(0,n-1)*6);ribbon.mesh.visible=n>=2&&gain>.005;
}
