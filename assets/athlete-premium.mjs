/* Original premium athlete surface design. All coordinates are the immutable
 * canonical rest pose; detail follows the rigid or skinned athlete. The
 * derivative-filtered weave fades automatically when too small to resolve. */
import {APPAREL_GLSL} from './athlete-apparel.mjs?v=86';
import {applyAthleteDetail} from './athlete-detail.mjs?v=126';
export const PREMIUM_ATHLETE_GLSL=`
 float arenaV88Wave(float q){return sin(q)*(1.-smoothstep(.70,2.40,fwidth(q)));}
 float arenaV88Band(float q,float w){return (1.-smoothstep(w,w+max(fwidth(q),.001),abs(q)));}
 float arenaV88Knit(vec3 p){
  float a=(p.x+p.z*.43)*735.,b=(p.y-p.z*.18)*890.;
  return arenaV88Wave(a)*arenaV88Wave(b)*.72+arenaV88Wave(a*.47+b*.51)*.28;
 }
 float arenaV88Diamond(vec3 p){
  vec2 q=vec2(p.x+p.z*.23,p.y)*190.;
  float a=abs(fract(q.x+q.y)-.5),b=abs(fract(q.x-q.y)-.5);
  return (1.-smoothstep(.22,.45,max(a,b)))*(1.-smoothstep(.27,.85,max(fwidth(q.x+q.y),fwidth(q.x-q.y))));
 }
 vec3 arenaV88Kit(vec3 base,vec3 tint,vec3 p,float amount){
  float front=smoothstep(.009,.064,p.z),edge=abs(p.x);
  float body=smoothstep(.990,1.045,p.y)*(1.-smoothstep(1.410,1.475,p.y))*(1.-smoothstep(.19,.265,edge));
  // A layered asymmetrical diagonal court jersey print, not a painted
  // character. Tonal ventilated panels follow side and shoulder contour.
  float diag=p.y-p.x*.47+p.z*.17;
  float sweep=front*body*smoothstep(1.096,1.118,diag)*(1.-smoothstep(1.205,1.228,diag));
  float rim=front*body*arenaV88Band(diag-1.236,.0037);
  float rim2=front*body*arenaV88Band(diag-1.091,.0027);
  float wing=smoothstep(.108,.161,edge)*body*(1.-smoothstep(1.29,1.40,p.y));
  float shoulder=smoothstep(1.34,1.42,p.y)*smoothstep(.085,.145,edge);
  vec3 contrast=tint*.29+vec3(.016,.027,.040);
  vec3 high=tint*.75+vec3(.065,.085,.092);
  vec3 kit=mix(base,base*.65+contrast*.35,clamp(amount*(wing*.68+shoulder*.40),0.,1.));
  kit=mix(kit,mix(contrast,high,.26),sweep*.74*amount);
  kit=mix(kit,vec3(.68,.78,.78),rim*.76*amount);
  kit=mix(kit,contrast,rim2*.66*amount);
  kit*=1.+arenaV88Knit(p)*.040+arenaV88Diamond(p)*(.040+.103*max(wing,sweep))*amount;
  return kit;
 }
 vec3 arenaV88Shorts(vec3 base,vec3 p){
  float side=smoothstep(.12,.18,abs(p.x));
  float band=arenaV88Band(abs(p.x)-(.165+.032*(p.y-.77)),.0033)*smoothstep(.61,.66,p.y)*(1.-smoothstep(.90,.96,p.y));
  vec3 c=base*(1.+arenaV88Knit(p)*.034+arenaV88Diamond(p)*side*.075);
  return mix(c,c*.44+vec3(.044,.053,.061),band*.60);
 }
 vec3 arenaV88Skin(vec3 base,vec3 p){
  // Subtle vascular warmth and directional pigment, never an emissive
  // orange tint. Preserve native atlas landmarks and palette choices.
  float face=smoothstep(1.49,1.58,p.y)*smoothstep(.027,.075,p.z);
  float cheek=exp(-pow(abs(abs(p.x)-.043)/.026,2.)-pow(abs(p.y-1.632)/.044,2.))*face;
  float ear=smoothstep(.060,.093,abs(p.x))*smoothstep(1.55,1.61,p.y)*(1.-smoothstep(1.65,1.70,p.y));
  float elbow=exp(-pow(abs(p.y-1.026)/.050,2.))*smoothstep(.21,.29,abs(p.x));
  float warmth=clamp(cheek*.57+ear*.40+elbow*.26,0.,1.);
  float grain=arenaV88Wave((p.x+p.z*.59)*1210.)*arenaV88Wave((p.y-p.z*.32)*1420.);
  return base*mix(vec3(1.),vec3(1.065,.94,.93),warmth)*(1.+grain*.016);
 }
 float arenaV88HairStrands(vec3 p){
  float q=(p.x+p.z*.31)*920.+sin((p.y-p.z*.64)*48.)*1.7;
  return arenaV88Wave(q)*.72+arenaV88Wave(q*.44+2.)*.28;
 }
 vec3 arenaV88Hair(vec3 base,vec3 p){
  float strand=arenaV88HairStrands(p);
  return base*(1.+strand*.14)+vec3(.006,.004,.003)*max(0.,strand);
 }
 vec3 arenaV88Shoe(vec3 base,vec3 p,float mask){
  float side=smoothstep(.10,.145,abs(p.x));
  float rail=arenaV88Band(p.y-(.084+(p.z+.012)*.24),.0037)*side*mask;
  vec3 c=base*(1.+arenaV88Knit(p)*.065*mask);
  return mix(c,c*.68+vec3(.07,.10,.11),rail*.52);
 }
`;
// Aero has no atlas/loader. Baking an explicit global rest-position
// attribute per vertex lets all immediate-joint batches share materials.
export function makeProceduralSurface(material,kind){
 material.onBeforeCompile=shader=>{
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute vec3 arenaHumanRest;varying vec3 arenaRest;').replace('#include <begin_vertex>','#include <begin_vertex>\narenaRest=arenaHumanRest;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 arenaRest;\n'+APPAREL_GLSL+PREMIUM_ATHLETE_GLSL);
  let c='',rough='',normal='';
  if(kind==='shirt'){c='diffuseColor.rgb=arenaV88Kit(diffuseColor.rgb,diffuseColor.rgb,arenaRest,1.);';rough='roughnessFactor=clamp(.79+arenaV88Knit(arenaRest)*.038,.71,.89);';normal='normal=arenaFabricNormal(normal,arenaV88Knit(arenaRest),.00008,-vViewPosition);';}
  else if(kind==='shorts'){c='diffuseColor.rgb=arenaV88Shorts(diffuseColor.rgb,arenaRest);';rough='roughnessFactor=.85;';normal='normal=arenaFabricNormal(normal,arenaV88Knit(arenaRest),.00009,-vViewPosition);';}
  else if(kind==='skin'){c=`diffuseColor.rgb=arenaV88Skin(diffuseColor.rgb,arenaRest);
   float lipMask=exp(-pow(abs(arenaRest.x)/.025,4.)-pow(abs(arenaRest.y-1.594)/.006,2.))*smoothstep(.062,.078,arenaRest.z);
   float beard=smoothstep(.008,.058,abs(arenaRest.x))*(1.-smoothstep(1.606,1.632,arenaRest.y))*smoothstep(1.541,1.568,arenaRest.y)*smoothstep(.028,.070,arenaRest.z);
   float nostrilMask=exp(-pow(abs(abs(arenaRest.x)-.010)/.005,2.)-pow(abs(arenaRest.y-1.617)/.0038,2.))*smoothstep(.072,.087,arenaRest.z);
   diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.88,.72,.69),lipMask*.42);
   diffuseColor.rgb*=1.-nostrilMask*.14;
   diffuseColor.rgb*=1.-beard*.09;`;rough='roughnessFactor=.60+.09*abs(arenaV88Knit(arenaRest));';}
  else if(kind==='hair'){c='diffuseColor.rgb=arenaV88Hair(diffuseColor.rgb,arenaRest);';rough='roughnessFactor=.52+arenaV88HairStrands(arenaRest)*.08;';normal='normal=arenaFabricNormal(normal,arenaV88HairStrands(arenaRest),.000045,-vViewPosition);';}
  else if(kind==='shoes'){c='diffuseColor.rgb=arenaV88Shoe(diffuseColor.rgb,arenaRest,1.);';rough='roughnessFactor=.65+arenaV88Knit(arenaRest)*.065;';normal='normal=arenaFabricNormal(normal,arenaV88Knit(arenaRest),.00008,-vViewPosition);';}
  else {c='diffuseColor.rgb*=1.+arenaV88Knit(arenaRest)*.045;';rough='roughnessFactor=.84;';}
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+c).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+rough).replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+normal);
 };
 material.customProgramCacheKey=()=> 'arena-v88-procedural-'+kind;
 return applyAthleteDetail(material,{kind,rest:'arenaHumanRest',kit:kind==='shirt',skinTone:kind==='skin'});
}
