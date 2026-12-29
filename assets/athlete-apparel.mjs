// Original athletic kit surface regions, calibrated on the existing canonical
// male and female rest meshes. These are shader-only: no rig/skin edits.
export const APPAREL={wristLow:.916,wristHigh:.980,wristSide:.273,wristZ:.043,sockTop:.290,sockStripeLow:.267,sockStripeHigh:.275,shoeGround:.032,shoeMidsole:.057};
const smooth=(a,b,x)=>{const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function apparelRegions({x,y,z}){
 const w=smooth(.910,.918,y)*(1-smooth(.976,.984,y))*smooth(.255,.281,Math.abs(x))*(1-smooth(.033,.049,z));
 const sock=(1-smooth(.284,.292,y))*smooth(.085,.12,Math.abs(x));
 const sole=1-smooth(.027,.035,y),midsole=smooth(.028,.036,y)*(1-smooth(.052,.060,y));
 return {wrist:w,sock,sole,midsole};
}
export const APPAREL_GLSL=`
 float arenaWrist(vec3 p){return smoothstep(.910,.918,p.y)*(1.-smoothstep(.976,.984,p.y))*smoothstep(.255,.281,abs(p.x))*(1.-smoothstep(.033,.049,p.z));}
 float arenaSock(vec3 p){return (1.-smoothstep(.284,.292,p.y))*smoothstep(.085,.12,abs(p.x));}
 float arenaSole(vec3 p){return 1.-smoothstep(.027,.035,p.y);}
 float arenaMidsole(vec3 p){return smoothstep(.028,.036,p.y)*(1.-smoothstep(.052,.060,p.y));}
 float arenaRib(vec3 p,float scale){float wave=scale*(p.x+p.z*.68);return sin(wave)*(1.-smoothstep(.60,2.35,fwidth(wave)));}
 float arenaTextile(vec3 p){
  vec2 uv=vec2(p.x+p.z*.67,p.y+p.z*.18)*620.;
  float f=max(fwidth(uv.x),fwidth(uv.y));return sin(uv.x)*sin(uv.y)*(1.-smoothstep(.55,2.2,f));
 }
 vec3 arenaTrim(vec3 p,vec3 kit,float band,float sock){
  float wristRib=arenaRib(p,450.);
  float stripe=smoothstep(.928,.932,p.y)*(1.-smoothstep(.940,.944,p.y));
  float sockStripe=smoothstep(.267,.270,p.y)*(1.-smoothstep(.274,.277,p.y));
  vec3 bandColor=mix(vec3(.018,.025,.035),vec3(.35,.40,.41),stripe*.95)*(1.+wristRib*.085);
  vec3 sockColor=mix(vec3(.69,.73,.72),vec3(.20,.25,.27),sockStripe*.85)*(1.+arenaRib(p,690.)*.055);
  return p.y>.5?bandColor:sockColor;
 }
 // View-space derivative surface gradient; derivative attenuation in the
 // textile height itself avoids moire at distance/low quality.
 vec3 arenaFabricNormal(vec3 n,float height,float amount,vec3 pos){
  vec3 sx=dFdx(pos),sy=dFdy(pos),r1=cross(sy,n),r2=cross(n,sx);
  float det=dot(sx,r1);vec3 grad=sign(det)*(dFdx(height)*r1+dFdy(height)*r2);
  return normalize(max(abs(det),1e-9)*n-amount*grad);
 }
`;
