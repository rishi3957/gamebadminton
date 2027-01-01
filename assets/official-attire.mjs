/* Original role-specific tournament uniforms, using the existing shared
 * seated human's geometry/UVs. No new public asset or external textures.
 * Colors are fictional arena staff identifiers, not federation dress rules. */
import * as THREE from '../three.module.min.js';
export const OFFICIAL_ATTIRE=Object.freeze({
 umpire:Object.freeze({coat:0x263446,trousers:0x192533,tie:0xd1ac5b,accent:0xd1ac5b,label:'UMPIRE',cap:false,lite:'#263446'}),
 service:Object.freeze({coat:0x894557,trousers:0x273343,tie:0xc8b0a3,accent:0xf2cda7,label:'SERVICE JUDGE',cap:false,lite:'#894557'}),
 technical:Object.freeze({coat:0x727e85,trousers:0x273343,tie:0x3ba7a6,accent:0x83e2d7,label:'TECHNICAL',cap:false,lite:'#727e85'}),
 line:Object.freeze({coat:0x78b4ce,trousers:0x26374d,tie:0x25465e,accent:0xe6f3fb,label:'LINE OFFICIAL',cap:true,lite:'#78b4ce'}),
});
const COACH_ATTIRE=Object.freeze({
 coachHome:Object.freeze({coat:0x17636a,trousers:0x223d4d,tie:0x88c9c4,accent:0x88c9c4,label:'COACH',cap:false,lite:'#17636a'}),
 coachAway:Object.freeze({coat:0xa36b28,trousers:0x604323,tie:0xe6c58f,accent:0xe6c58f,label:'COACH',cap:false,lite:'#a36b28'}),
});
export const officialRole=index=>index===2?'service':index===5?'technical':'line';
export const getOfficialAttire=role=>OFFICIAL_ATTIRE[role]||COACH_ATTIRE[role]||OFFICIAL_ATTIRE.umpire;
// The original atlas has separate outer trouser panels above y=.43 and
// sleeves below that line, central jacket panels and white shirt/cuffs,
// bottom tie islands and outer hands. Re-map only textile diffuse color
// in linear light, retaining the original cloth luminance/seams/shadows.
// No geometry/skin/UV edits, no generated texture copies.
export function styleOfficialBody(material,role,skin=0xffffff){
 const style=getOfficialAttire(role);
 material.color.set(0xffffff);
 material.onBeforeCompile=shader=>{
  shader.uniforms.staffCoat={value:new THREE.Color(style.coat)};
  shader.uniforms.staffTrousers={value:new THREE.Color(style.trousers)};
  shader.uniforms.staffTie={value:new THREE.Color(style.tie)};
  shader.uniforms.staffSkin={value:new THREE.Color(skin)};
  shader.uniforms.staffSportCollar={value:(role==='line'||String(role).startsWith('coach'))?1:0};
  shader.fragmentShader=shader.fragmentShader.replace('void main() {',`uniform vec3 staffCoat;
uniform vec3 staffTrousers;
uniform vec3 staffTie;
uniform vec3 staffSkin;
uniform float staffSportCollar;
void main() {`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
#ifdef USE_MAP
  vec2 a = vMapUv;
  float lum = dot(diffuseColor.rgb, vec3(0.2126,0.7152,0.0722));
  float outer = 1.0 - step(.285,a.x) * (1.0-step(.715,a.x));
  float center = 1.0-outer;
  float handArea = outer * smoothstep(.821,.841,a.y);
  float trousers = outer * (1.0-smoothstep(.423,.448,a.y));
  float sleeves = outer * smoothstep(.423,.448,a.y) * (1.0-smoothstep(.817,.837,a.y));
  float jacket = center * (1.0-smoothstep(.845,.871,a.y));
  float tie = step(.355,a.x)*(1.0-step(.645,a.x))*smoothstep(.842,.872,a.y);
  // White shirt/cuffs and skin lie outside this dark-textile mask.
  float fabric = smoothstep(.002,.011,lum)*(1.0-smoothstep(.09,.20,lum));
  float shade = clamp(pow(max(lum,.001)/.040,.57),.32,1.66);
  vec3 target = mix(staffCoat,staffTrousers,trousers);
  float cloth = clamp(trousers+sleeves+jacket,0.0,1.0)*fabric;
  diffuseColor.rgb = mix(diffuseColor.rgb,target*shade,cloth);
  diffuseColor.rgb = mix(diffuseColor.rgb,staffTie*clamp(pow(max(lum,.001)/.044,.5),.38,1.5),tie*fabric);
  // Line officials wear a sports-style navy collar/inner placket with
  // the pale blue jacket rather than the ceremonial white shirt/tie.
  float collar = smoothstep(.432,.447,a.x)*(1.0-smoothstep(.558,.573,a.x))*smoothstep(.420,.438,a.y)*(1.0-smoothstep(.575,.596,a.y))*smoothstep(.085,.17,lum);
  vec3 inner = staffTie*clamp(pow(max(lum,.001)/.115,.32),.64,1.38);
  diffuseColor.rgb = mix(diffuseColor.rgb,inner,staffSportCollar*max(collar,tie*fabric));
  // Source hands retain their texture and match the independently tinted head.
  float skinWarm = smoothstep(.025,.10,diffuseColor.r-diffuseColor.b);
  diffuseColor.rgb *= mix(vec3(1.0),staffSkin,handArea*skinWarm);
#endif`);
 };
 material.customProgramCacheKey=()=> 'arena-official-attire-v123';
 material.userData.attire={role,coat:style.coat,trousers:style.trousers,cap:style.cap};
 return material;
}
function mergeGeometries(parts){
 const pos=[],nor=[];
 for(const [geom,scale,translate] of parts){
  const g=geom.index?geom.toNonIndexed():geom.clone();g.scale(...scale);g.translate(...translate);
  pos.push(...g.attributes.position.array);nor.push(...g.attributes.normal.array);g.dispose();geom.dispose();
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));g.computeBoundingSphere();return g;
}
function cap(head){
 // Low-profile dark cap with a curved projecting brim, fixed to the
 // existing rotating head pivot. Crown, band and visor are one draw.
 const g=mergeGeometries([
  [new THREE.SphereGeometry(1,20,9,0,Math.PI*2,0,Math.PI/2),[.089,.064,.109],[0,.200,-.041]],
  [new THREE.CylinderGeometry(1,1,1,20,1),[.089,.020,.108],[0,.199,-.041]],
  [new THREE.SphereGeometry(1,18,6),[.078,.009,.078],[0,.193,-.132]],
 ]);
 const m=new THREE.MeshLambertMaterial({color:0x263b55,fog:true});const o=new THREE.Mesh(g,m);o.name='ArenaLineOfficialCap';head.add(o);return o;
}
function badgeTexture(style){
 if(typeof document==='undefined')return null;
 const c=document.createElement('canvas');c.width=256;c.height=80;const g=c.getContext('2d');if(!g)return null;
 g.fillStyle='#102333';g.fillRect(0,0,c.width,c.height);g.fillStyle='#'+style.accent.toString(16).padStart(6,'0');g.fillRect(0,0,256,10);
 g.textAlign='center';g.textBaseline='middle';g.fillStyle='#f1f7f4';g.font='800 29px Arial, sans-serif';g.fillText(style.label,128,47,244);
 const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
}
export function decorateOfficial(asset,head,body,role){
 const style=getOfficialAttire(role),texture=badgeTexture(style),pieces=[];
 if(texture){
  // Locate the actual chest surface instead of leaving a badge hovering
  // off the jacket. The original figure's face points toward local -Z.
  asset.updateMatrixWorld(true);
  const x=.083,y=.555,ray=new THREE.Raycaster(new THREE.Vector3(x,y,-.65),new THREE.Vector3(0,0,1),0,.85);
  const hit=ray.intersectObject(body,false)[0],point=hit?asset.worldToLocal(hit.point.clone()):new THREE.Vector3(x,y,-.127);
  const badge=new THREE.Mesh(new THREE.PlaneGeometry(.095,.029),new THREE.MeshBasicMaterial({map:texture,fog:true}));badge.name='ArenaOfficialRoleBadge';badge.position.copy(point);badge.position.z-=.008;badge.rotation.y=Math.PI;asset.add(badge);pieces.push(badge);
 }
 if(style.cap)pieces.push(cap(head));
 asset.userData.attire={role,label:style.label,coat:style.coat,trousers:style.trousers,cap:style.cap,badge:!!texture};
 return pieces;
}
