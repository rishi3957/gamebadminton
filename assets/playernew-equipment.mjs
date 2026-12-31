// PLAYERNEW: original sculpt-specific apparel treatment and original racket.
// No external assets or previous character/equipment code. All coordinates
// refer to the supplied original mesh's rest positions.
import * as THREE from '../three.module.min.js';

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
   mesh.geometry=geo;mesh.material=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.83,metalness:0});
   mesh.castShadow=true;mesh.receiveShadow=true;
   meshes.push({mesh,mask});
 });
 if(!meshes.length)return null;
 viz.playerNewAppearance={meshes,palette:{...PLAYERNEW_PALETTE},vertexCount:meshes.reduce((n,m)=>n+m.mask.count,0),meshCount:meshes.length};
 setPlayerNewAppearance(viz,chosen);return viz.playerNewAppearance;
}

// Original oval graphite racket: single hand grip, tapered shaft, rounded
// oval frame and interlaced string array. Local contact plane is XY, +Y is
// the shaft/centre direction, and sweet spot is fixed at (0,.63,0).
// Conventional rig may scale uniformly ~.83 for ~0.68m physical length.
export const PLAYERNEW_RACKET=Object.freeze({
 sweetSpotY:.63,headWidth:.242,headLength:.288,gripStart:-.046,gripEnd:.139,
 worldScale:.83
});
function shaftSegment(group,name,material,r1,r2,a,b,facets=10) {
 const start=new THREE.Vector3(...a),end=new THREE.Vector3(...b);
 const difference=end.clone().sub(start);
 const m=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,difference.length(),facets),material);
 m.name=name;m.position.copy(start.add(end).multiplyScalar(.5));
 m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),difference.normalize());
 m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
function ovalFrame(group,material,accentMaterial,cx,cy,segments=84){
 // Closed rounded rectangular-tube graphite rim.
 const verts=[],normals=[],uv=[],idx=[],radial=10;
 const width=.113,height=.137;
 for(let i=0;i<=segments;i++){
   const t=i/segments*Math.PI*2,c=Math.cos(t),s=Math.sin(t);
   const x=cx+width*c,y=cy+height*s;
   const n=new THREE.Vector2(c/width,s/height).normalize();
   for(let k=0;k<=radial;k++){
     const angle=k/radial*Math.PI*2,rc=Math.cos(angle),rs=Math.sin(angle);
     const radius=.0072+.0006*Math.max(0,-s);
     verts.push(x+n.x*radius*rc,y+n.y*radius*rc,.0059*rs);
     normals.push(n.x*rc,n.y*rc,rs);uv.push(i/segments,k/radial);
     if(i<segments&&k<radial){const a=i*(radial+1)+k,b=a+radial+1;idx.push(a,b,a+1,b,b+1,a+1);}
   }
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));
 g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);
 for(let i=0;i<segments;i++) {
   const angle=(i+.5)/segments*Math.PI*2;
   const accent=(angle>.20&&angle<.62)||(angle>2.52&&angle<2.94)||(angle>4.25&&angle<5.18);
   const materialIndex=accent?1:0,last=g.groups[g.groups.length-1];
   if(last?.materialIndex===materialIndex)last.count+=radial*6;else g.addGroup(i*radial*6,radial*6,materialIndex);
 }
 const mesh=new THREE.Mesh(g,[material,accentMaterial]);mesh.name='PlayerNew.OvalGraphiteFrame';mesh.castShadow=true;mesh.receiveShadow=true;group.add(mesh);
 return mesh;
}
export function createPlayerNewRacket(options={}){
 const g=new THREE.Group();g.name='PlayerNew.OriginalRacket';
 const mat=(color,roughness=.65,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
 const grip=mat(0xf4f1eb,.94),wrap=mat(0xced3d5,1),butt=mat(0x263d45,.66),
 shaft=mat(0x354550,.41,.3),frame=mat(options.color??0x147f83,.33,.31),accent=mat(0xe8d8a5,.42,.2),string=mat(0xe7eeef,.82);
 // Racket finish camera readability derives from real white strings, not
 // a flat opaque disk. The grip has a real spiralling overgrip seam.
 shaftSegment(g,'PlayerNew.OctagonalGrip',grip,.016,.014,[0,-.043,0],[0,.138,0],8);
 shaftSegment(g,'PlayerNew.ButtCap',butt,.018,.018,[0,-.046,0],[0,-.034,0],8);
 shaftSegment(g,'PlayerNew.TopCollar',accent,.0137,.010,[0,.127,0],[0,.154,0],12);
 const spiral=[];
 for(let i=0;i<=180;i++){
   const t=i/180,angle=t*Math.PI*2*10,r=mix(.0161,.0143,t);
   spiral.push(new THREE.Vector3(r*Math.cos(angle),mix(-.031,.125,t),r*Math.sin(angle)));
 }
 const seam=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(spiral),180,.00115,5,false),wrap);seam.name='PlayerNew.HelicalOvergrip';g.add(seam);
 shaftSegment(g,'PlayerNew.TaperedShaft',shaft,.006,.0048,[0,.15,0],[0,.477,0],12);
 shaftSegment(g,'PlayerNew.Throat',accent,.007,.009,[0,.466,0],[0,.499,0],12);
 ovalFrame(g,frame,accent,0,.63);
 // Real thin round strings; woven alternating over/under visually simulated
 // by family offset, leaving arbitrary space for shuttle viewing.
 const strings=new THREE.Group();strings.name='PlayerNew.StringBed';
 const rx=.1075,ry=.1315,cy=.63;
 for(let i=-9;i<=9;i++){
   const x=i*.0108,dy=ry*Math.sqrt(1-(x/rx)**2);
   shaftSegment(strings,'PlayerNew.MainString',string,.00072,.00072,[x,cy-dy,.0008],[x,cy+dy,.0008],5);
 }
 for(let i=-11;i<=11;i++){
   const y=i*.0111,dx=rx*Math.sqrt(1-(y/ry)**2);
   shaftSegment(strings,'PlayerNew.CrossString',string,.00065,.00065,[-dx,cy+y,-.0008],[dx,cy+y,-.0008],5);
 }
 // Collapse all thin string cylinders into one static mesh (one draw call).
 const p=[],n=[],ix=[];const normalMatrix=new THREE.Matrix3();
 for(const child of strings.children){
   child.updateMatrix();normalMatrix.getNormalMatrix(child.matrix);
   const at=child.geometry.getAttribute('position'),nt=child.geometry.getAttribute('normal'),base=p.length/3;
   const v=new THREE.Vector3(),normal=new THREE.Vector3();
   for(let i=0;i<at.count;i++){
     v.fromBufferAttribute(at,i).applyMatrix4(child.matrix);p.push(v.x,v.y,v.z);
     normal.fromBufferAttribute(nt,i).applyMatrix3(normalMatrix).normalize();n.push(normal.x,normal.y,normal.z);
   }
   for(const j of child.geometry.index.array)ix.push(j+base);
   child.geometry.dispose();
 }
 const bedGeometry=new THREE.BufferGeometry();
 bedGeometry.setAttribute('position',new THREE.Float32BufferAttribute(p,3));bedGeometry.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));bedGeometry.setIndex(ix);
 const bed=new THREE.Mesh(bedGeometry,string);bed.name='PlayerNew.StringBed';bed.receiveShadow=true;g.add(bed);
 g.userData.sweetSpot=new THREE.Vector3(0,.63,0);g.userData.frameMaterial=frame;g.userData.recommendedScale=.83;
 return g;
}
export function setPlayerNewRacketColor(racket,color) {
 if(color!=null&&racket?.userData?.frameMaterial)racket.userData.frameMaterial.color.set(color);
}
