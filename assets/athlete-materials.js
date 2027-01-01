/* Original Arena V69 region-specific performance-kit and human PBR shading.
 * All rest positions, vertex weights, original CC0 skin/cloth textures and
 * skeletal clips stay intact. No external art, geometric changes, or pose
 * logic; shaders are shared per material class across both athletes. */
import * as THREE from '../three.module.min.js';
import {APPAREL_GLSL} from './athlete-apparel.mjs?v=86';
import {ORGANIC_CLOTH_GLSL} from './athlete-organic.mjs?v=86';
import {courtAppearance} from './court-athlete-style.js?v=126';
import {PREMIUM_ATHLETE_GLSL} from './athlete-premium.mjs?v=126';
import {applyAthleteDetail} from './athlete-detail.mjs?v=126';
let irisTexture=null;
function originalIris(){
 if(irisTexture)return irisTexture;
 const N=256,pixels=new Uint8Array(N*N*4);
 const sat=x=>Math.max(0,Math.min(1,x)),smooth=x=>{x=sat(x);return x*x*(3-2*x);};
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const x=(i+.5-N*.5)/(N*.5),y=(j+.5-N*.5)/(N*.5),r=Math.hypot(x,y),a=Math.atan2(y,x);
  const fibers=.5+.23*Math.sin(a*43+r*19+Math.sin(a*9)*1.4)+.14*Math.sin(a*79-r*11)+.08*Math.sin(a*131+r*43);
  const rings=.5+.5*Math.sin(r*41+Math.sin(a*13)*1.2),pupil=smooth((r-.255)/.065),limb=.32+.68*smooth((1-r)/.16),collarette=.7+.3*Math.sin((r-.28)*8.7);
  const f=sat(fibers)*.76+rings*.24,lum=(.35+.65*f)*limb*collarette,k=(j*N+i)*4;
  pixels[k]=Math.round((8+(142*lum-8)*pupil));pixels[k+1]=Math.round(5+(91*lum-5)*pupil);pixels[k+2]=Math.round(4+(46*lum-4)*pupil);pixels[k+3]=255;
 }
 irisTexture=new THREE.DataTexture(pixels,N,N,THREE.RGBAFormat);irisTexture.colorSpace=THREE.SRGBColorSpace;irisTexture.wrapS=irisTexture.wrapT=THREE.ClampToEdgeWrapping;irisTexture.magFilter=THREE.LinearFilter;irisTexture.minFilter=THREE.LinearMipmapLinearFilter;irisTexture.generateMipmaps=true;irisTexture.needsUpdate=true;return irisTexture;
}
function wordmark(number){
 const c=document.createElement('canvas');c.width=c.height=512;const x=c.getContext('2d');x.clearRect(0,0,512,512);
 x.textAlign='center';x.textBaseline='middle';
 // Subtle broadcast drop shadow for ultra-crisp legibility under arena lights
 x.shadowColor='rgba(0,0,0,0.65)';x.shadowBlur=12;x.shadowOffsetY=4;
 // Pro esports italic jersey number
 x.fillStyle='#ffffff';x.font='italic 900 264px Arial';x.fillText(number||'07',256,245);
 // Accent divider bar above number (matches Video-39334.mp4 CHENG X. / CHN style!)
 x.shadowBlur=0;x.shadowOffsetY=0;
 x.fillStyle='#38e5a7';x.fillRect(118,96,276,8);
 // Crisp top nameplate label
 x.shadowColor='rgba(0,0,0,0.6)';x.shadowBlur=6;
 x.fillStyle='#f4fbff';x.font='italic 900 54px Arial';x.fillText(number==='07'?'PRO • 07':'RIVAL • '+(number||'09'),256,60);
 x.fillStyle='#cfe8f2';x.font='800 42px Arial';x.fillText('WORLD TOUR',256,426);
 const mark=new THREE.CanvasTexture(c);mark.colorSpace=THREE.SRGBColorSpace;mark.anisotropy=4;return mark;
}
const skinKinds=new Set(['ArenaSkin','ArenaSkinHead','ArenaSkinPalm']);
const bodyFor=(kind)=>kind==='ArenaJersey'?`
  // Tailored, independently authored moisture-wicking kit. Preserve the
  // original normal map and seam shading but neutralize source chest mark.
  float lum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
  float front=smoothstep(.025,.065,arenaRest.z);
  float chest=front*(1.-smoothstep(.121,.159,abs(arenaRest.x)))*smoothstep(1.02,1.075,arenaRest.y)*(1.-smoothstep(1.39,1.44,arenaRest.y));
  lum=mix(lum,.58,chest);
  vec3 kit=arenaKit*(.58+.42*clamp(lum*1.45,0.,1.));
  float edge=abs(arenaRest.x),side=smoothstep(.125,.205,edge)*(1.-smoothstep(1.34,1.43,arenaRest.y));
  float yokeLine=1.42-edge*.35;
  float yoke=smoothstep(yokeLine-.005,yokeLine+.015,arenaRest.y)*smoothstep(.035,.11,edge);
  float seam=(1.-smoothstep(.002,.006,abs(arenaRest.y-yokeLine)))*smoothstep(.055,.11,edge);
  float sideLine=(1.-smoothstep(.0025,.007,abs(edge-(.145+.018*(arenaRest.y-1.10)))))*(1.-smoothstep(1.33,1.43,arenaRest.y));
  float ribDist=length(vec2(arenaRest.x,(arenaRest.y-1.488)*.60));
  float neckRib=(1.-smoothstep(.070,.085,ribDist))*smoothstep(1.39,1.47,arenaRest.y);
  float weave=arenaWeave(arenaRest.xy+arenaRest.zy*.23,780.);
  vec3 dark=kit*.57+vec3(.012,.018,.019);
  kit=mix(kit,dark,clamp(side*.72+yoke*.51+neckRib*.65,0.,.84));
  kit*=1.+weave*.050+arenaJerseyFold(arenaRest)*.045;
  // Crisp Video-39334.mp4 style mint-white athletic side piping & shoulder accents
  kit=mix(kit,vec3(.24,.90,.66),clamp(sideLine*.78,0.,.88));
  kit=mix(kit,vec3(.88,.96,1.),clamp(seam*.62,0.,.78));
  // Subtle diagonal chest/back speed chevron
  float speedStripe=(1.-smoothstep(.003,.007,abs((arenaRest.y-1.15)-abs(arenaRest.x)*.55)))*step(.05,edge)*(1.-smoothstep(.16,.21,edge))*front;
  kit=mix(kit,vec3(.92,.98,1.),speedStripe*.55);
  // Small original chest mark, plus full-size separate back number.
  float chestBar=(1.-smoothstep(.002,.004,abs(arenaRest.y-1.332)))*smoothstep(.055,.060,arenaRest.x)*(1.-smoothstep(.096,.101,arenaRest.x))*front;
  kit=mix(kit,vec3(.83,.91,.89),chestBar*.82);
  vec2 markUV=vec2(.5-arenaRest.x/.25,(arenaRest.y-1.06)/.32);
  if(arenaRest.z<-.035&&markUV.x>=0.&&markUV.x<=1.&&markUV.y>=0.&&markUV.y<=1.){vec4 logo=texture2D(arenaMark,markUV);kit=mix(kit,logo.rgb,logo.a*.93);}
  diffuseColor.rgb=kit;
 `:skinKinds.has(kind)?`
  vec3 base=diffuseColor.rgb*arenaOriginal;
  float shade=dot(base,vec3(.2126,.7152,.0722));
  // Rebalance atlas warmth, especially orange knee joints, while retaining
  // the licensed texture's native pigmentation and actual face vertex colors.
  float knee=smoothstep(.48,.59,arenaRest.y)*(1.-smoothstep(.75,.83,arenaRest.y));
  base=mix(base,vec3(shade),.085+knee*.205)*vec3(1.035,1.085,1.12)*(1.+knee*.045);
  // The native pore normal is already present. Avoid a regular checker
  // or noise overlay on human skin; use only licensed/anatomical color.
  float chin=smoothstep(.035,.080,arenaRest.z)*(1.-smoothstep(.024,.043,abs(arenaRest.x)))*smoothstep(1.505,1.520,arenaRest.y)*(1.-smoothstep(1.527,1.536,arenaRest.y));
  base=mix(base,vec3(dot(base,vec3(.2126,.7152,.0722))),chin*.20);
  vec3 selected=clamp(base*arenaAppearance.rgb/vec3(.59,.36,.27),0.,1.);
  diffuseColor.rgb=mix(base,selected,arenaAppearance.a);
  float arenaBand=arenaWrist(arenaRest),arenaSox=arenaSock(arenaRest);
  float arenaTrimMask=clamp(arenaBand+arenaSox,0.,1.);
  diffuseColor.rgb=mix(diffuseColor.rgb,arenaTrim(arenaRest,arenaKit,arenaBand,arenaSox),arenaTrimMask);
 `:kind==='ArenaHair'?`
  vec3 base=diffuseColor.rgb*arenaOriginal;
  float strand=arenaWeave(vec2(arenaRest.x+arenaRest.z*.61,arenaRest.y*.8),430.);
  base*=1.+strand*.105;
  vec3 selected=diffuseColor.rgb*arenaAppearance.rgb;
  diffuseColor.rgb=mix(base,selected,arenaAppearance.a);
 `:kind==='ArenaShorts'?`
  vec3 base=diffuseColor.rgb*arenaOriginal;
  float side=smoothstep(.11,.18,abs(arenaRest.x));
  float hem=(1.-smoothstep(.004,.011,abs(arenaRest.y-.645)));
  float seam=(1.-smoothstep(.003,.008,abs(abs(arenaRest.x)-.144)))*smoothstep(.65,.72,arenaRest.y)*(1.-smoothstep(.92,.98,arenaRest.y));
  float weave=arenaWeave(arenaRest.xy+arenaRest.zy*.17,730.);
  vec3 selected=diffuseColor.rgb*arenaAppearance.rgb;
  vec3 cloth=mix(base,selected,arenaAppearance.a);
  cloth*=1.+weave*.055+arenaShortFold(arenaRest)*.050;cloth=mix(cloth,cloth*.52+vec3(.008),clamp(side*.40+hem*.22+seam*.44,0.,.78));
  diffuseColor.rgb=cloth;
 `:kind==='ArenaShoes'?`
  vec3 base=diffuseColor.rgb*arenaOriginal,selected=diffuseColor.rgb*arenaAppearance.rgb;
  vec3 upper=mix(base,selected,arenaAppearance.a);
  float sole=arenaSole(arenaRest),mid=arenaMidsole(arenaRest);
  float toe=smoothstep(.045,.115,arenaRest.z),meshMask=(1.-sole)*(1.-mid)*(1.-toe*.45);
  upper*=1.+arenaTextile(arenaRest)*.08*meshMask;
  float laceSide=smoothstep(.105,.146,abs(arenaRest.x))*smoothstep(.061,.082,arenaRest.y)*(1.-smoothstep(.124,.144,arenaRest.y));
  float sideDetail=(1.-smoothstep(.003,.006,abs(arenaRest.y-.102-(arenaRest.z+.025)*.34)))*laceSide;
  upper=mix(upper,vec3(.68,.72,.73),sideDetail*.56);
  vec3 rubber=vec3(.27,.30,.31)*(1.+arenaRib(arenaRest,180.)*.10);
  vec3 foam=vec3(.67,.72,.73);
  diffuseColor.rgb=mix(mix(upper,foam,mid*.85),rubber,sole*.86);
 `:`
  vec3 base=diffuseColor.rgb*arenaOriginal,selected=diffuseColor.rgb*arenaAppearance.rgb;
  diffuseColor.rgb=mix(base,selected,arenaAppearance.a);
 `;
function apparelVertex(shader){
 shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 arenaRest;').replace('#include <begin_vertex>','#include <begin_vertex>\narenaRest=position;');
}
function apparelSurface(shader,roughness,normal){
 shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+roughness).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+normal);
}
export function makeArenaMaterial(mat,color,number,style){
 const tint=new THREE.Color(color),appearance=Object.fromEntries(['skinColor','hairColor','shoeColor','shortsColor'].map(k=>[k,new THREE.Vector4(0,0,0,0)]));
 // Exact CC0 Grab3D donor's original RGB atlas remains unchanged.
 // Alpha encodes original skin, hair, coral tank and leggings masks;
 // opaque shading and independent existing cosmetic slots are preserved.
 if(mat.name==='ArenaGrabBody'){
  mat=mat.clone();mat.color.setRGB(1,1,1);mat.roughness=.73;mat.metalness=0;mat.transparent=false;if(mat.normalScale)mat.normalScale.multiplyScalar(.81);
  const defaultKit=new THREE.Color('#b7ec55'),careerDefaultKit=new THREE.Color('#befa68');
  mat.onBeforeCompile=shader=>{
   apparelVertex(shader);
   shader.uniforms.arenaGrabSkin={value:appearance.skinColor};shader.uniforms.arenaGrabHair={value:appearance.hairColor};
   shader.uniforms.arenaGrabLeggings={value:appearance.shortsColor};shader.uniforms.arenaGrabKit={value:tint};shader.uniforms.arenaGrabDefault={value:defaultKit};shader.uniforms.arenaGrabCareerDefault={value:careerDefaultKit};
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 arenaGrabSkin,arenaGrabHair,arenaGrabLeggings;uniform vec3 arenaGrabKit,arenaGrabDefault,arenaGrabCareerDefault;\nvarying vec3 arenaRest;\n'+APPAREL_GLSL+ORGANIC_CLOTH_GLSL+PREMIUM_ATHLETE_GLSL).replace('#include <color_fragment>',`#include <color_fragment>
    float mask=diffuseColor.a;
    float leggings=1.-smoothstep(.035,.10,abs(mask-.1373));
    float skin=1.-smoothstep(.035,.10,abs(mask-.3725));
    float hair=1.-smoothstep(.035,.10,abs(mask-.6078));
    float top=1.-smoothstep(.035,.10,abs(mask-.8471));
    vec3 base=diffuseColor.rgb;float lum=dot(base,vec3(.2126,.7152,.0722));
    vec3 skinBase=mix(base,vec3(lum),.075)*vec3(1.04,1.095,1.12);
    vec3 skinTint=clamp(skinBase*arenaGrabSkin.rgb/vec3(.59,.36,.27),0.,1.);
    vec3 hairTint=arenaGrabHair.rgb*clamp(lum/.055,.15,1.55);
    vec3 leggingsTint=arenaGrabLeggings.rgb*clamp(lum/.055,.20,1.60);
    float customKit=smoothstep(.008,.055,min(distance(arenaGrabKit,arenaGrabDefault),distance(arenaGrabKit,arenaGrabCareerDefault)));
    vec3 topTint=arenaGrabKit*clamp(lum/.36,.26,1.35);
    base=mix(base,mix(skinBase,skinTint,arenaGrabSkin.a),skin);
    base=mix(base,hairTint,hair*arenaGrabHair.a);
    base=mix(base,leggingsTint,leggings*arenaGrabLeggings.a);
    base=mix(base,topTint,top*customKit);
    float arenaBand=arenaWrist(arenaRest)*skin,arenaSox=arenaSock(arenaRest)*leggings;
    // Donor remains original coral/black sportswear. Add only knit overlays
    // and physical surface separation, not substitute geometry or skin.
    float arenaCloth=clamp(top+leggings+arenaBand+arenaSox,0.,1.);
    vec3 trimKit=mix(vec3(.65,.10,.035),arenaGrabKit,customKit);
    base=mix(base,arenaTrim(arenaRest,trimKit,arenaBand,arenaSox),clamp(arenaBand+arenaSox,0.,1.));
    base=mix(base,arenaV88Skin(base,arenaRest),skin*(1.-arenaBand));
    base=mix(base,arenaV88Hair(base,arenaRest),hair);
    base=mix(base,arenaV88Kit(base,trimKit,arenaRest,.84),top);
    base=mix(base,arenaV88Shorts(base,arenaRest),leggings*(1.-arenaSox));
    diffuseColor.rgb=base*(1.+arenaTextile(arenaRest)*.043*arenaCloth+arenaJerseyFold(arenaRest)*.045*top+arenaShortFold(arenaRest)*.042*leggings);diffuseColor.a=1.;
   `);
   apparelSurface(shader,'roughnessFactor=mix(roughnessFactor,.68,arenaCloth);roughnessFactor=mix(roughnessFactor,.48+.05*abs(arenaV88Knit(arenaRest)),skin*(1.-arenaBand));roughnessFactor=mix(roughnessFactor,.38+.06*arenaV88HairStrands(arenaRest),hair);','normal=normalize(mix(normal,nonPerturbedNormal,max(arenaBand,arenaSox)*.78));normal=arenaFabricNormal(normal,arenaTextile(arenaRest),.000075*arenaCloth,-vViewPosition);normal=arenaFabricNormal(normal,arenaJerseyFold(arenaRest)*top+arenaShortFold(arenaRest)*leggings,.0018,-vViewPosition);');
  };mat.customProgramCacheKey=()=> 'arena-v88-grab-donor-pbr';
  applyAthleteDetail(mat,{kind:'cloth',mask:'vec4(arenaCloth,skin*(1.-arenaBand),hair,0.)',kit:true,skinTone:true});
  return {mat,tint,appearance};
 }
 // Native MIT-licensed Rocketbox head has independent hair and skin
 // masks in the original atlas alpha; actual eye/oral islands are untouched.
 // Opaque output, no transparent skin or hair. Existing kit cosmetics API.
 if(mat.name==='ArenaRocketHead'||mat.userData?.rocketNative===true){
  mat=mat.clone();mat.color.setRGB(1,1,1);mat.roughness=.66;mat.metalness=0;mat.transparent=false;
  if(mat.normalScale)mat.normalScale.multiplyScalar(.78);
  mat.onBeforeCompile=shader=>{
   apparelVertex(shader);shader.uniforms.arenaFaceSkin={value:appearance.skinColor};shader.uniforms.arenaFaceHair={value:appearance.hairColor};
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 arenaFaceSkin,arenaFaceHair;\nvarying vec3 arenaRest;\n'+PREMIUM_ATHLETE_GLSL).replace('#include <color_fragment>',`#include <color_fragment>
    float mask=diffuseColor.a;
    float hair=smoothstep(.55,.90,mask),skin=smoothstep(.08,.40,mask)*(1.-hair);
    vec3 base=diffuseColor.rgb,skinTint=clamp(base*arenaFaceSkin.rgb/vec3(.59,.36,.27),0.,1.);
    float lum=dot(base,vec3(.2126,.7152,.0722));
    vec3 hairTint=arenaFaceHair.rgb*clamp(lum/.083,.19,1.55);
    ${style?'base=mix(base,vec3(.028,.019,.017)*clamp(lum/.20,.34,1.6),hair);':''}
    diffuseColor.rgb=mix(mix(base,skinTint,skin*arenaFaceSkin.a),hairTint,hair*arenaFaceHair.a);
    diffuseColor.rgb=mix(diffuseColor.rgb,arenaV88Skin(diffuseColor.rgb,arenaRest),skin);
    diffuseColor.rgb=mix(diffuseColor.rgb,arenaV88Hair(diffuseColor.rgb,arenaRest),hair);
    // A knitted court headband follows the existing sculpt, not the bone.
    float band=${style?'0.*':''}smoothstep(1.673,1.677,arenaRest.y)*(1.-smoothstep(1.695,1.699,arenaRest.y));
    float bandEdge=(1.-smoothstep(.0015,.0035,abs(arenaRest.y-1.682)))*band;
    float knit=sin(arenaRest.x*440.+arenaRest.z*310.)*(1.-smoothstep(.6,2.4,fwidth(arenaRest.x*440.+arenaRest.z*310.)));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.055,.073,.076)*(1.+.07*knit),vec3(.44,.49,.48),bandEdge*.9),band*.93);
    diffuseColor.a=1.;
   `);
   shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.46+.055*abs(arenaV88Knit(arenaRest)),skin);roughnessFactor=mix(roughnessFactor,.36+.07*arenaV88HairStrands(arenaRest),hair);roughnessFactor=mix(roughnessFactor,.84,band);');
  };mat.customProgramCacheKey=()=> 'arena-v88-native-head-pbr-'+(style||'base');
  applyAthleteDetail(mat,{kind:'skin',mask:'vec4(band,skin*(1.-band),hair*(1.-band),0.)'});
  return {mat,tint,appearance};
 }
 const kind=mat.name,slot={ArenaSkin:'skinColor',ArenaSkinHead:'skinColor',ArenaSkinPalm:'skinColor',ArenaHair:'hairColor',ArenaShoes:'shoeColor',ArenaShorts:'shortsColor'}[kind];
 mat=mat.clone();const original=mat.color?.clone()||new THREE.Color(0xffffff);
 mat.metalness=0;
 if(skinKinds.has(kind)){
  mat.roughness=kind==='ArenaSkinHead'?.59:.64;
  if(mat.normalScale)mat.normalScale.multiplyScalar(kind==='ArenaSkinHead'?1.35:.74);
  if('specularIntensity' in mat)mat.specularIntensity=.31;
  // Tiny diffuse warm fill for human skin under overhead light, not a
  // painted glow. Physically shaded direct and ambient terms remain.
  mat.emissive?.setRGB(.008,.004,.002);mat.emissiveIntensity=.24;
 }else if(kind==='ArenaHair'){
  original.setRGB(.037,.025,.018);mat.roughness=.51;
  if('specularIntensity' in mat)mat.specularIntensity=.30;
  if('sheen' in mat){mat.sheen=.45;mat.sheenColor.setRGB(.18,.11,.065);mat.sheenRoughness=.70;}
 }else if(kind==='Eye'){
  mat.color.setRGB(.73,.76,.71);mat.roughness=.30;if('specularIntensity' in mat)mat.specularIntensity=.52;
 }else if(kind==='Iris'){
  mat.map=originalIris();mat.color.setRGB(1,1,1);mat.roughness=.34;if('specularIntensity' in mat)mat.specularIntensity=.58;
 }else if(kind==='Eyebrow'){
  mat.color.setRGB(.080,.049,.031);mat.roughness=.83;if('specularIntensity' in mat)mat.specularIntensity=.12;
 }else if(kind==='ArenaJersey'||kind==='ArenaShorts'){
  mat.roughness=kind==='ArenaJersey'?.76:.83;
  if(mat.normalScale)mat.normalScale.multiplyScalar(.90);
  if('sheen' in mat){mat.sheen=.25;mat.sheenColor.setRGB(.15,.15,.15);mat.sheenRoughness=.88;}
 }else if(kind==='ArenaShoes'){
  mat.roughness=.72;
 }else if(kind==='ArenaLaces'){mat.roughness=.92;
 }
 if(kind==='ArenaJersey'||slot){
  mat.color.setRGB(1,1,1);
  const uniform=slot?appearance[slot]:new THREE.Vector4(),mark=kind==='ArenaJersey'?wordmark(number):null;
  mat.onBeforeCompile=shader=>{
   shader.uniforms.arenaKit={value:tint};shader.uniforms.arenaOriginal={value:original};shader.uniforms.arenaAppearance={value:uniform};
   if(mark)shader.uniforms.arenaMark={value:mark};
   apparelVertex(shader);
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
 varying vec3 arenaRest;uniform vec3 arenaKit,arenaOriginal;uniform vec4 arenaAppearance;uniform sampler2D arenaMark;
 float arenaWeave(vec2 p,float f){
   vec2 t=p*f;float footprint=max(fwidth(t.x),fwidth(t.y));
   return sin(t.x)*sin(t.y)*(1.-smoothstep(.55,2.2,footprint));
 }
 `+APPAREL_GLSL+ORGANIC_CLOTH_GLSL+PREMIUM_ATHLETE_GLSL).replace('#include <color_fragment>','#include <color_fragment>\n'+bodyFor(kind)+courtAppearance(kind,style)+(
    kind==='ArenaJersey'?`\ndiffuseColor.rgb=arenaV88Kit(diffuseColor.rgb,arenaKit,arenaRest,${style?'.55':'1.'});`:
    kind==='ArenaShorts'?'\ndiffuseColor.rgb=arenaV88Shorts(diffuseColor.rgb,arenaRest);':
    skinKinds.has(kind)?'\ndiffuseColor.rgb=mix(diffuseColor.rgb,arenaV88Skin(diffuseColor.rgb,arenaRest),1.-arenaTrimMask);':
    kind==='ArenaHair'?'\ndiffuseColor.rgb=arenaV88Hair(diffuseColor.rgb,arenaRest);':
    kind==='ArenaShoes'?'\ndiffuseColor.rgb=arenaV88Shoe(diffuseColor.rgb,arenaRest,meshMask);':''
   ));
   if(kind==='ArenaJersey')apparelSurface(shader,'roughnessFactor=clamp(roughnessFactor+side*.07+abs(weave)*.035,.72,.91);','normal=normalize(mix(normal,nonPerturbedNormal,.78*chest));normal=arenaFabricNormal(normal,arenaTextile(arenaRest),.000065,-vViewPosition);normal=arenaFabricNormal(normal,arenaJerseyFold(arenaRest),.0026,-vViewPosition);');
   else if(kind==='ArenaShorts')apparelSurface(shader,'roughnessFactor=clamp(.83+side*.038+abs(weave)*.045,.78,.93);','normal=arenaFabricNormal(normal,arenaTextile(arenaRest),.000080,-vViewPosition);normal=arenaFabricNormal(normal,arenaShortFold(arenaRest),.0024,-vViewPosition);');
   else if(skinKinds.has(kind))apparelSurface(shader,'roughnessFactor=mix(roughnessFactor,.89,arenaTrimMask);','normal=normalize(mix(normal,nonPerturbedNormal,arenaTrimMask*.84));normal=arenaFabricNormal(normal,arenaRib(arenaRest,520.),.000055*arenaTrimMask,-vViewPosition);');
   else if(kind==='ArenaShoes')apparelSurface(shader,'roughnessFactor=mix(mix(.70,.83,mid),.94,sole);','normal=arenaFabricNormal(normal,arenaTextile(arenaRest),.000085*meshMask,-vViewPosition);');
  };
  mat.customProgramCacheKey=()=> 'arena-v88-athlete-material-'+kind+'-'+(style||'base');
 }
 const surfaceKind={ArenaJersey:'shirt',ArenaShorts:'shorts',ArenaHair:'hair',ArenaShoes:'shoes',ArenaLaces:'trim'}[kind]||(skinKinds.has(kind)?'skin':null);
 if(surfaceKind)applyAthleteDetail(mat,{kind:surfaceKind,kit:kind==='ArenaJersey',...(skinKinds.has(kind)?{mask:'vec4(arenaTrimMask,1.-arenaTrimMask,0.,0.)',skinTone:true}:{})});
 return {mat,tint,appearance};
}
