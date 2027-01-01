/* Original Arena material detail atlas; no external textures, asset downloads,
 * geometry edits or bone transforms. All four channels are linear, tileable
 * height fields. One shared mipmapped 256² texture serves every athlete. */
import * as THREE from '../three.module.min.js';
const TAU=2*Math.PI,clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
export const ATHLETE_DETAIL_SIZE=256;
const wave=x=>.5+.5*Math.cos(x*TAU);
const hash=(x,y)=>{let n=Math.imul(x+101,0x1f123bb5)^Math.imul(y+107,0x5f356495);n=Math.imul(n^(n>>>16),0x45d9f3b);return ((n^(n>>>16))>>>0)/4294967295;};
function seamlessNoise(u,v,cells){const x=u*cells,y=v*cells,ix=Math.floor(x),iy=Math.floor(y),smooth=t=>t*t*(3-2*t),a=smooth(x-ix),b=smooth(y-iy),h=(i,j)=>hash((i+cells)%cells,(j+cells)%cells);return (h(ix,iy)*(1-a)+h(ix+1,iy)*a)*(1-b)+(h(ix,iy+1)*(1-a)+h(ix+1,iy+1)*a)*b;}
export function makeAthleteDetailPixels(size=ATHLETE_DETAIL_SIZE){
 const pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=(x+.5)/size,v=(y+.5)/size,i=(y*size+x)*4;
  // Alternating interlocking warp and weft. Fine cotton/poly filaments follow
  // each strand; irregular low-frequency variation avoids a tiled checker.
  const warp=wave(u*8+.045*Math.sin(v*TAU*8)),weft=wave(v*8-.045*Math.sin(u*TAU*8)),over=wave(u*4+v*4);
  const cloth=.22+.55*(warp*(.35+.65*over)+weft*(1-.65*over))/1.35+.14*wave(u*24)*warp+.07*seamlessNoise(u,v,8);
  const pores=seamlessNoise(u,v,32),skin=.30+.43*seamlessNoise(u,v,16)+.20*pores-.12*Math.pow(1-pores,5);
  const hair=.35+.40*wave(u*22+.25*Math.sin(v*TAU*2)+.13*Math.sin(v*TAU*5))+.15*wave(u*10+.15*Math.sin(v*TAU*3))+.08*seamlessNoise(u,v,8);
  const perforation=Math.pow(wave((u+v)*7)*wave((u-v)*7),3),shoe=.30+.44*(1-perforation)+.14*wave(u*28)*wave(v*28);
  for(const [k,q] of [cloth,skin,hair,shoe].entries())pixels[i+k]=Math.round(255*clamp(q));
 }
 return pixels;
}
let shared=null;
export function getAthleteDetailTexture(){
 if(shared)return shared;
 shared=new THREE.DataTexture(makeAthleteDetailPixels(),ATHLETE_DETAIL_SIZE,ATHLETE_DETAIL_SIZE,THREE.RGBAFormat);
 shared.name='Arena original athlete weave, pores, strands and mesh';
 shared.colorSpace=THREE.NoColorSpace;shared.wrapS=shared.wrapT=THREE.RepeatWrapping;
 shared.magFilter=THREE.LinearFilter;shared.minFilter=THREE.LinearMipmapLinearFilter;shared.generateMipmaps=true;
 shared.anisotropy=2;shared.needsUpdate=true;return shared;
}
export const ATHLETE_DETAIL_REGION=Object.freeze({
 cloth:[1,0,0,0],shirt:[1,0,0,0],shorts:[1,0,0,0],trim:[1,0,0,0],stitch:[1,0,0,0],socks:[1,0,0,0],white:[1,0,0,0],
 skin:[0,1,0,0],hair:[0,0,1,0],shoes:[0,0,0,1],sole:[0,0,0,1]
});
/** For atlas-free scanned athletes, preserve the existing cosmetic-region
 * buffer and write only a four-byte/vertex precomputed region blend.
 * No color dependency and no recomputation when a cosmetic changes. */
export function addAthleteDetailRegions(geometry,count,getRegions){
 const detail=new Uint8Array(count*4);
 for(let i=0;i<count;i++){const [one,two,t]=getRegions(i),a=ATHLETE_DETAIL_REGION[one]||ATHLETE_DETAIL_REGION.skin,b=ATHLETE_DETAIL_REGION[two]||a;
  for(let k=0;k<4;k++)detail[i*4+k]=Math.round(255*(a[k]+(b[k]-a[k])*clamp(t)));
 }
 geometry.setAttribute('arenaDetailRegion',new THREE.Uint8BufferAttribute(detail,4,true));return geometry;
}
const detailGLSL=`
 uniform sampler2D arenaDetailAtlas;
 varying vec3 arenaDetailRest;
 float arenaDetailEdge(float q,float width){return 1.-smoothstep(width,width+max(fwidth(q),.0005),abs(q));}
 vec3 arenaDetailNormal(vec3 n,float height,float amount,vec3 pos){
  vec3 dx=dFdx(pos),dy=dFdy(pos),r1=cross(dy,n),r2=cross(n,dx);
  float det=dot(dx,r1);vec3 grad=sign(det)*(dFdx(height)*r1+dFdy(height)*r2);
  return normalize(max(abs(det),1e-9)*n-amount*grad);
 }
`;
// Compose after the installed palette/atlas shader, but before the PBR stages.
// Constant material regions compile to the same inexpensive single-sample
// path; mixed-region meshes supply a 4-component interpolated mask.
export function applyAthleteDetail(material,{kind='cloth',rest='position',attribute=false,mask=null,offset=0,kit=false,skinTone=false,shoeDesign=false}={}){
 if(!material?.isMeshStandardMaterial||material.userData.arenaDetailV126)return material;
 const before=material.onBeforeCompile,key=material.customProgramCacheKey(),weights=ATHLETE_DETAIL_REGION[kind]||ATHLETE_DETAIL_REGION.cloth;
 const expression=mask||(attribute?'arenaDetailWeights':`vec4(${weights.map(v=>v+'.').join(',')})`);
 material.userData.arenaDetailV126={kind,attribute,kit,shoeDesign};
 material.onBeforeCompile=function(shader,renderer){
  before.call(this,shader,renderer);
  shader.uniforms.arenaDetailAtlas={value:getAthleteDetailTexture()};
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>\n${attribute?'attribute vec4 arenaDetailRegion; varying vec4 arenaDetailWeights;':''}\nvarying vec3 arenaDetailRest;`).replace('#include <begin_vertex>',`#include <begin_vertex>\narenaDetailRest=${rest}+vec3(0.,${offset.toFixed(5)},0.);\n${attribute?'arenaDetailWeights=arenaDetailRegion;':''}`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>\n${detailGLSL}\n${attribute?'varying vec4 arenaDetailWeights;':''}`)
   .replace('#include <alphatest_fragment>',`
    vec4 detailWeights=clamp(${expression},0.,1.);
    vec3 detailP=arenaDetailRest;
    // The rest coordinates are immutable during movement. The manufactured
    // weave, pores and directional strands move with the real skin/garment.
    vec2 detailUV=vec2(detailP.x+detailP.z*.57,detailP.y-detailP.z*.31)*vec2(26.,23.);
    vec4 detailSample=texture2D(arenaDetailAtlas,detailUV);
    float detailHeight=dot(detailSample-vec4(.5),detailWeights);
    float detailGrain=dot(detailSample-vec4(.5),detailWeights*vec4(.24,.060,.25,.21));
    diffuseColor.rgb*=1.+detailGrain;
    // Subtle larger athletic garment structure, also for existing canonical
    // kit: preserve native albedo, customization and lettering beneath it.
    float detailPanel=0.,detailStitch=0.;
    ${kit?`float detailTrunk=smoothstep(.945,1.025,detailP.y)*(1.-smoothstep(1.43,1.55,detailP.y))*(1.-smoothstep(.215,.29,abs(detailP.x)))*detailWeights.x;
    // Original ventilated athletic pattern: curved side panel,
    // shoulder seams, embossed staggered holes and a tonal chest slash.
    float detailFront=smoothstep(.010,.055,detailP.z);
    float v126PanelEdge=.135+.031*(detailP.y-1.12);
    detailPanel=detailTrunk*smoothstep(v126PanelEdge-.010,v126PanelEdge+.012,abs(detailP.x));
    float v126ShoulderLine=1.432-abs(detailP.x)*.40;
    float v126Yoke=smoothstep(v126ShoulderLine-.012,v126ShoulderLine+.010,detailP.y)*detailTrunk*smoothstep(.038,.095,abs(detailP.x));
    float v126Diagonal=detailP.y-detailP.x*.38+detailP.z*.15;
    float v126Sweep=smoothstep(1.12,1.132,v126Diagonal)*(1.-smoothstep(1.234,1.246,v126Diagonal))*detailTrunk*detailFront*(1.-detailPanel);
    float v126SweepBorder=(arenaDetailEdge(v126Diagonal-1.122,.0021)+arenaDetailEdge(v126Diagonal-1.242,.0027))*detailTrunk*detailFront;
    vec2 v126Vent=vec2(detailP.x+detailP.z*.62,detailP.y)*vec2(82.,68.);
    v126Vent.x+=.5*floor(v126Vent.y);
    float v126Punch=length(fract(v126Vent)-.5);
    float v126VentDot=(1.-smoothstep(.14,.31,v126Punch))*(1.-smoothstep(.34,.92,max(fwidth(detailP.x*82.),fwidth(detailP.y*68.))));
    float v126StitchA=arenaDetailEdge(abs(detailP.x)-v126PanelEdge,.0018)*detailTrunk;
    float v126StitchB=arenaDetailEdge(detailP.y-v126ShoulderLine,.0021)*detailTrunk*smoothstep(.045,.10,abs(detailP.x));
    float v126Hem=arenaDetailEdge(detailP.y-.990,.0035)*detailTrunk;
    detailStitch=clamp(v126StitchA*.74+v126StitchB*.65+v126Hem*.50+v126SweepBorder*.45,0.,1.);
    diffuseColor.rgb*=1.-.16*detailPanel-.08*v126Yoke-.12*v126Sweep-.10*v126VentDot*max(detailPanel,v126Sweep);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.24,.90,.66),clamp(v126StitchA*.72,0.,.82));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.96,1.),clamp((v126StitchB+v126SweepBorder)*.65,0.,.80));
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.56+vec3(.020,.025,.025),v126Hem*.60);` :''}
    ${skinTone?`// Tonal pigmentation over the original palette, not a replacement.
    float detailFace=smoothstep(1.50,1.59,detailP.y)*smoothstep(.035,.100,detailP.z);
    float detailCheek=exp(-pow((abs(detailP.x)-.045)/.027,2.)-pow((detailP.y-1.634)/.054,2.))*detailFace;
    float detailKnee=exp(-pow((detailP.y-.64)/.16,2.));
    float detailLum=dot(diffuseColor.rgb,vec3(.2126,.7152,.0722));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(detailLum),detailKnee*.16*detailWeights.y);
    diffuseColor.rgb*=mix(vec3(1.),vec3(1.045,.94,.925),clamp(detailWeights.y*detailCheek*.50,0.,1.));`:''}
    ${shoeDesign?`float shoeWear=detailWeights.w;
    float shoeOutsole=(1.-smoothstep(.028,.052,detailP.y))*shoeWear;
    float shoeGuard=smoothstep(.046,.060,detailP.y)*(1.-smoothstep(.080,.101,detailP.y))*shoeWear;
    float shoeRail=arenaDetailEdge(detailP.y-(.089+(detailP.z+.035)*.25),.0025)*smoothstep(.112,.151,abs(detailP.x))*shoeWear;
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.37+vec3(.041,.035,.026),shoeOutsole*.66);
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.78,shoeGuard*.34+shoeRail*.62);`:''}
    #include <alphatest_fragment>`)
   .replace('#include <metalnessmap_fragment>',`
    // Different microfacet response for moisture-wicking knit, skin,
    // directional hair fibers and ventilated court-shoe mesh.
    float detailTotal=clamp(dot(detailWeights,vec4(1.)),0.,1.);
    float detailRough=dot(detailWeights,vec4(.78,.64,.53,.72));
    detailRough=detailRough/max(.001,detailTotal);
    roughnessFactor=clamp(mix(roughnessFactor,detailRough+.11*detailHeight+detailPanel*.04,detailTotal*.48),.30,.98);
    #include <metalnessmap_fragment>`)
   .replace('#include <clearcoat_normal_fragment_begin>',`
    float detailAmount=dot(detailWeights,vec4(.00017,.000055,.00012,.00020));
    normal=arenaDetailNormal(normal,detailHeight+detailStitch*.28,detailAmount,-vViewPosition);
    #include <clearcoat_normal_fragment_begin>`);
 };
 material.customProgramCacheKey=()=>`arena-athlete-detail-v126:${key}:${rest}:${expression}:${offset}:${kit}:${skinTone}:${shoeDesign}`;
 material.needsUpdate=true;return material;
}
