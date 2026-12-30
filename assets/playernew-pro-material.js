/* Rest-space appearance controls for the unified textured scan.
 * Unlike material replacement, this retains baked shirt folds, facial
 * texture, skin detail, hair strands and sole shading. */
import * as T from '../three.module.min.js';
export function makePlayerNewProMaterial(source,color){
 const mat=source.clone(),tint=new T.Color(color),pattern={value:0},appearance=Object.fromEntries(['skinColor','hairColor','shoeColor','shortsColor'].map(k=>[k,new T.Vector4(0,0,0,0)]));
 mat.roughness=.74;mat.metalness=0;mat.name='PlayerNewProOriginal';
 mat.onBeforeCompile=shader=>{
  shader.uniforms.proKit={value:tint};shader.uniforms.proPattern=pattern;
  for(const [k,v] of Object.entries(appearance))shader.uniforms[k]={value:v};
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 proRest;').replace('#include <begin_vertex>','#include <begin_vertex>\nproRest=position;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 proRest;uniform vec3 proKit;uniform float proPattern;uniform vec4 skinColor,hairColor,shoeColor,shortsColor;').replace('#include <color_fragment>',`#include <color_fragment>
   vec3 baked=diffuseColor.rgb;float lum=dot(baked,vec3(.2126,.7152,.0722));
   float saturation=max(max(baked.r,baked.g),baked.b)-min(min(baked.r,baked.g),baked.b);
   float y=proRest.y/1.82,ax=abs(proRest.x),neutral=1.-smoothstep(.09,.22,saturation);
   float white=smoothstep(.21,.55,lum)*neutral;
   float shirt=smoothstep(.51,.55,y)*(1.-smoothstep(.826,.854,y))*(1.-smoothstep(.29,.34,ax))*white;
   float shorts=smoothstep(.325,.366,y)*(1.-smoothstep(.56,.595,y))*(1.-smoothstep(.22,.25,ax))*(1.-smoothstep(.10,.28,lum))*neutral;
   float shoes=(1.-smoothstep(.098,.13,y))*white, hair=smoothstep(.91,.94,y)*(1.-smoothstep(.10,.26,lum));
   float skin=smoothstep(.018,.085,baked.r-baked.g)*smoothstep(.008,.045,baked.g-baked.b)*(1.-shirt)*(1.-shorts)*(1.-shoes)*(1.-hair);
   float panel=smoothstep(.14,.20,ax)*(1.-smoothstep(.73,.81,y)),line=(1.-smoothstep(.003,.009,abs(y-(.76-ax*.20))))*shirt;
   float textureWeave=1.+.012*sin(proRest.y*350.)*sin(proRest.x*320.);
   vec3 cloth=proKit*(.40+.60*lum)*textureWeave;cloth=mix(cloth,cloth*.58,panel*.85);cloth=mix(cloth,proKit*.91,line*.4);
   float diagonal=smoothstep(.02,.05,abs(fract(y*5.5+proRest.x*2.8+proRest.z*1.8)-.5));
   float vented=.84+.16*sin(proRest.x*135.)*sin(proRest.y*145.);
   if(proPattern>.5&&proPattern<1.5)cloth=mix(cloth,cloth*.55,diagonal*.50);if(proPattern>1.5)cloth*=vented;
   diffuseColor.rgb=mix(baked,cloth,shirt);
   diffuseColor.rgb=mix(diffuseColor.rgb,shortsColor.rgb*clamp(.35+lum*2.,.35,1.),shorts*shortsColor.a);
   diffuseColor.rgb=mix(diffuseColor.rgb,shoeColor.rgb*(.38+.62*lum),shoes*shoeColor.a);
   diffuseColor.rgb=mix(diffuseColor.rgb,hairColor.rgb*clamp(lum/.08,.16,1.8),hair*hairColor.a);
   diffuseColor.rgb=mix(diffuseColor.rgb,clamp(baked*skinColor.rgb/vec3(.55,.34,.25),0.,1.),skin*skinColor.a);
  `);
 };
 mat.customProgramCacheKey=()=> 'playernew-pro-appearance-v1';
 return {mat,tint,appearance,pattern};
}
