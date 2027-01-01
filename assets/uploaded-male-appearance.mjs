/* PlayerMale's supplied body/suit diffuse images are white. Color their
 * original geometry/materials without painting new texture files or changing
 * weights, joints, fit, or the other Locker athletes. */
import * as THREE from '../three.module.min.js';
import {applyAthleteDetail} from './athlete-detail.mjs?v=126';
export const PLAYER_MALE_PALETTE=Object.freeze({skin:'#c99476',shirt:'#2466bf',shorts:'#1c293a',racket:'#25a7ba',shoes:null,hair:null});
// The supplied suit is one material but two disconnected garment meshes.
// Weld only for classification (never modify the actual geometry); UV seams
// and overlapping shirt hem/trouser waistband stay on their own garments.
export function classifyMaleGarments(geometry){
 const p=geometry.getAttribute('position'),idx=geometry.index,parent=Int32Array.from({length:p.count},(_,i)=>i),welded=new Map();
 function root(i){while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i];}return i;}
 const join=(a,b)=>{parent[root(a)]=root(b);};
 for(let i=0;i<p.count;i++){const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>Math.round(x*1e5)).join(',');if(welded.has(key))join(i,welded.get(key));else welded.set(key,i);}
 const count=idx?.count??p.count;for(let i=0;i+2<count;i+=3){const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,c=idx?idx.getX(i+2):i+2;join(a,b);join(a,c);}
 const max=new Map();for(let i=0;i<p.count;i++){const r=root(i);max.set(r,Math.max(max.get(r)??-Infinity,p.getY(i)));}
 // Actual source shirt extends from .925m to 1.493m, pants .064–.994m.
 return Uint8Array.from({length:p.count},(_,i)=>max.get(root(i))>1.10?1:0);
}
export function installMaleAppearance(viz){
 if(viz.maleAppearance)return viz.maleAppearance;
 const body=[],suits=[],shoes=[],hair=[];
 viz.rig.traverse(o=>{if(!o.isSkinnedMesh||Array.isArray(o.material))return;const name=o.material.name??'';
  if(/Human\.body/i.test(name)){body.push(o.material);o.material.roughness=.48;applyAthleteDetail(o.material,{kind:'skin',skinTone:true});}
  if(/Human\.shoes/i.test(name)){shoes.push({m:o.material,original:o.material.color.clone()});o.material.roughness=.52;applyAthleteDetail(o.material,{kind:'shoes',shoeDesign:true,offset:.017});}
  if(/Human\.short02/i.test(name)){hair.push({m:o.material,original:o.material.color.clone()});o.material.roughness=.38;applyAthleteDetail(o.material,{kind:'hair'});}
  if(/Human\.high-poly/i.test(name)){o.material.roughness=.34;o.material.needsUpdate=true;}
  if(/male_casualsuit/i.test(name)){const g=o.geometry.clone(),mask=classifyMaleGarments(g);g.setAttribute('color',new THREE.Float32BufferAttribute(new Float32Array(mask.length*3),3));o.geometry=g;o.material.vertexColors=true;o.material.color.set(0xffffff);o.material.roughness=.62;o.material.metalness=.04;o.material.needsUpdate=true;applyAthleteDetail(o.material,{kind:'cloth',kit:true});suits.push({g,mask});}
 });
 if(!body.length||!suits.length)throw Error('PlayerMale source wardrobe unavailable');
 return viz.maleAppearance={body,suits,shoes,hair,palette:null};
}
export function applyMaleAppearance(viz,choices={}){
 if(!viz?.retargetedModel||viz.retargetedModel!=='uploaded-male')return false;
 const a=installMaleAppearance(viz),palette={...PLAYER_MALE_PALETTE,...choices};
 if(a.palette&&Object.keys(PLAYER_MALE_PALETTE).every(k=>palette[k]===a.palette[k]))return true;
 a.palette=palette;for(const m of a.body)m.color.set(palette.skin);for(const key of ['shoes','hair'])for(const {m,original} of a[key]){if(palette[key])m.color.set(palette[key]);else m.color.copy(original);}
 const shirt=new THREE.Color(palette.shirt),pants=new THREE.Color(palette.shorts);for(const {g,mask} of a.suits){const colors=g.getAttribute('color');for(let i=0;i<mask.length;i++){const c=mask[i]?shirt:pants;colors.setXYZ(i,c.r,c.g,c.b);}colors.needsUpdate=true;}
 const frame=viz.racket?.userData?.frameMaterial;if(frame?.color)frame.color.set(palette.racket);return true;
}
