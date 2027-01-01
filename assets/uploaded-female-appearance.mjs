// PLAYERNEW: original sculpt-specific apparel treatment and original racket.
// No external assets or previous character/equipment code. All coordinates
// refer to the supplied original mesh's rest positions.
import * as THREE from '../three.module.min.js';
import {applyAthleteDetail,addAthleteDetailRegions} from './athlete-detail.mjs?v=126';

export const PLAYERNEW_PALETTE=Object.freeze({
 shirt:0x147f83, shorts:0x24303c, skin:0xc68f70, hair:0x352a27,
 shoes:0xe6e9e7, socks:0xf0f3f1, trim:0xead39a, sole:0x748e83
});
const PALETTE_KEYS=Object.keys(PLAYERNEW_PALETTE);
const mix=(a,b,t)=>a+(b-a)*t;
const ramp=(a,b,value)=>{const t=THREE.MathUtils.clamp((value-a)/(b-a),0,1);return t*t*(3-2*t)};
/**
 * This rest mesh is 1.8995m tall, with floor at -0.95164.
 * Returns transition between adjacent apparel regions. Skin weights distinguish
 * hands near the shorts/shirt from the torso. No animated coordinate is used.
 */
export function classifyPlayerNewVertex(x,y,z,armInfluence=0){
 const h=y+.95164, a=Math.abs(x+.00208);
 const front=ramp(-.072,.045,z);
 if(h>1.605){
   // Slicked-back hair and sculpted bun. Front hairline rises, rear hairline
   // follows occiput. Ear relief prevents the temple hair cutting through ears.
   const ear=.042*ramp(.050,.071,a)*ramp(-.060,-.019,z)*(1-ramp(.028,.052,z));
   const line=mix(1.70,1.792,ramp(-.073,.060,z))-.023*ramp(.044,.073,a)+ear;
   return ['skin','hair',ramp(line-.006,line+.006,h)];
 }
 // Sleeveless armhole follows actual curved opening (not a straight sleeve).
 if((armInfluence>.38 || h>1.40 && h<1.60 && a>.145) && a>.12){
   const armhole=mix(.156,.136,ramp(1.415,1.565,h));
   if(h<1.395 || a>armhole+.010)return ['skin','skin',0];
   if(a>armhole-.010)
      return ['trim','skin',ramp(armhole,armhole+.009,a)];
 }
 // V-neck, actual shoulder neckline rises at sides and curves around rear.
 const neckline=mix(1.599,1.506+.094*ramp(0,.076,a),front);
 if(h>1.50&&a<.09){
   if(h>neckline+.004)return ['skin','skin',0];
   if(h>neckline-.009)return ['trim','skin',ramp(neckline-.004,neckline+.004,h)];
 }
 if(h<.236){
   // Right and left shoe tongues rise above low collar, separate ankle sock.
   const shoeTop=.104+.030*ramp(-.055,.015,z)*(1-ramp(.026,.102,z))+.013*(1-ramp(-.115,-.075,z));
   if(h<.032)return ['sole','shoes',ramp(.014,.034,h)];
   if(h<shoeTop+.006)return ['shoes','socks',ramp(shoeTop-.005,shoeTop+.005,h)];
   return ['socks','skin',ramp(.194,.205,h)];
 }
 // Real shorts have a short outer side vent. Hem curves up toward side.
 const hem=.797+.016*ramp(.08,.205,a)+.021*ramp(.211,.234,a);
 const waist=1.003+.020*(1-front)+.007*ramp(.128,.180,a);
 if(h<hem+.006)return ['skin','shorts',ramp(hem-.007,hem+.007,h)];
 if(h<waist+.008)return ['shorts','shirt',ramp(waist-.006,waist+.006,h)];
 // Subtle contrasting side seam on the tank, shaped to body width.
 const panelEdge=.132+.03*ramp(1.25,1.43,h)-.005*ramp(1.02,1.18,h);
 if(h<1.43&&h>1.04&&a>panelEdge&&front<.7)
   return ['shirt','shorts',.46*ramp(panelEdge,panelEdge+.018,a)*(1-ramp(.5,.7,front))];
 return ['shirt','shirt',0];
}

const originalMasks=new WeakMap();
function computePlayerNewMask(mesh) {
 const geo=mesh.geometry;
 if(originalMasks.has(geo))return originalMasks.get(geo);
 const p=geo.getAttribute('position'),j=geo.getAttribute('skinIndex'),w=geo.getAttribute('skinWeight');
 const isArm=mesh.skeleton.bones.map(b=>/arm|hand|index|thumb|middle|ring|pinky/i.test(b.name));
 const primary=new Uint8Array(p.count),secondary=new Uint8Array(p.count),weight=new Uint8Array(p.count);
 for(let i=0;i<p.count;i++){
   let influence=0;
   for(let k=0;k<4;k++)if(isArm[j.array[i*4+k]])influence+=w.array[i*4+k];
   const [one,two,blend]=classifyPlayerNewVertex(p.getX(i),p.getY(i),p.getZ(i),influence);
   primary[i]=PALETTE_KEYS.indexOf(one);secondary[i]=PALETTE_KEYS.indexOf(two);weight[i]=Math.round(255*blend);
 }
 const result={primary,secondary,weight,count:p.count};originalMasks.set(geo,result);return result;
}
export function setPlayerNewAppearance(viz,palette={}){
 const s=viz?.playerNewAppearance;
 if(!s)return false;
 const next={...s.palette};for(const key of PALETTE_KEYS)if(palette[key]!=null)next[key]=palette[key];
 if(s.initialized&&PALETTE_KEYS.every(key=>next[key]===s.palette[key]))return true;
 s.palette=next;s.initialized=true;
 const colors=PALETTE_KEYS.map(key=>new THREE.Color(next[key]));
 for(const {mesh,mask} of s.meshes){
   const attr=mesh.geometry.getAttribute('color'),out=attr.array;
   for(let i=0;i<mask.count;i++){
     const a=colors[mask.primary[i]],b=colors[mask.secondary[i]],t=mask.weight[i]/255;
     out[i*3]=mix(a.r,b.r,t);out[i*3+1]=mix(a.g,b.g,t);out[i*3+2]=mix(a.b,b.b,t);
   }
   attr.needsUpdate=true;
 }
 return true;
}
export function applyPlayerNewAppearance(viz,palette={}){
 const root=viz?.isObject3D?viz:(viz?.model||viz?.rig||viz?.group||viz?.root);
 if(!root?.traverse)return null;
 // Apply denotes a complete cosmetic selection (omitted keys use this
 // character's own defaults). setPlayerNewAppearance is the partial updater.
 const chosen={...PLAYERNEW_PALETTE,...Object.fromEntries(Object.entries(palette).filter(([,v])=>v!=null))};
 setPlayerNewRacketColor(viz.racket,palette.racket??0x147f83);
 if(viz.playerNewAppearance){setPlayerNewAppearance(viz,chosen);return viz.playerNewAppearance;}
 const meshes=[];
 root.traverse(mesh=>{
   if(!mesh.isSkinnedMesh||!mesh.geometry.getAttribute('skinWeight'))return;
   const mask=computePlayerNewMask(mesh),geo=mesh.geometry.clone();
   geo.setAttribute('color',new THREE.BufferAttribute(new Float32Array(mask.count*3),3));
   addAthleteDetailRegions(geo,mask.count,i=>[PALETTE_KEYS[mask.primary[i]],PALETTE_KEYS[mask.secondary[i]],mask.weight[i]/255]);
   mesh.geometry=geo;mesh.material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.60,metalness:.04});
   applyAthleteDetail(mesh.material,{attribute:true,offset:.95164,kit:true,skinTone:true,shoeDesign:true});
   mesh.castShadow=true;mesh.receiveShadow=true;
   meshes.push({mesh,mask});
 });
 if(!meshes.length)return null;
 viz.playerNewAppearance={meshes,palette:{...PLAYERNEW_PALETTE},vertexCount:meshes.reduce((n,m)=>n+m.mask.count,0),meshCount:meshes.length};
 setPlayerNewAppearance(viz,chosen);return viz.playerNewAppearance;
}

export function setPlayerNewRacketColor(racket,color) {
 if(color!=null&&racket?.userData?.frameMaterial)racket.userData.frameMaterial.color.set(color);
}
