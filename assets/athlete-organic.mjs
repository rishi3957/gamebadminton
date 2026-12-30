/* V84 original visual refinements of the licensed canonical skinned meshes.
 * Keep skeleton, bind matrices, topology, skin weights, shoe datum and all
 * calibrated grip/face vertices. Millimetre-scale soft-tissue and garment
 * adjustments are evaluated in rest space only, never in collision geometry. */
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const band=(a,b,c,d,x)=>smooth(a,b,x)*(1-smooth(c,d,x));
export function organicVertex(kind,x,y,z){
 const side=x<0?-1:1,ax=Math.abs(x);
 let dx=0,dy=0,dz=0;
 if(kind==='ArenaSkin'){
  // Broad gastrocnemius belly narrowing into the ankle and knee. Leave
  // both sock cuffs and all shoes/palms unmodified.
  const calf=band(.295,.368,.445,.515,y)*band(.065,.085,.185,.224,ax);
  dx+=(x-side*.140)*(.085*calf);dz+=(z+.057)*(.11*calf);
  // Subtle forearm extensor taper; fade into wristband and elbow seam.
  const fore=band(.992,1.045,1.105,1.165,y)*smooth(.24,.28,ax);
  dx+=(x-side*.310)*(.09*fore);dz+=(z+.045)*(.10*fore);
 }else if(kind==='ArenaJersey'){
  // Rounded fabric-covered deltoid caps, not separate shoulder balls.
  const cap=band(1.245,1.33,1.40,1.462,y)*band(.135,.181,.237,.269,ax);
  dx+=side*.006*cap;dz+=(z+.045)*.065*cap;
  // An articulated athletic jersey with restrained drape at the waist,
  // oblique fold towards armpit, and softly rounded chest topography.
  const panel=band(.948,.985,1.395,1.447,y)*(1-smooth(.161,.215,ax));
  const low=band(.962,1.026,1.115,1.24,y),oblique=band(1.10,1.17,1.27,1.34,y);
  const cloth=.0027*Math.sin((y-1.04)*65+ax*24+z*8)*low+.0021*Math.sin((y+ax*.61)*39+z*10)*oblique;
  const r=Math.hypot(x,z)||1;dx+=panel*cloth*x/r;dz+=panel*cloth*z/r;
 }else if(kind==='ArenaShorts'){
  // Distinct folds on each leg, smoothly fading at leg opening and waist.
  const thigh=band(.632,.677,.905,1.008,y),fold=.003*Math.sin(y*46+ax*47+z*17)*thigh;
  const a=x-side*.101,b=z+.012,r=Math.hypot(a,b)||1;
  dx+=fold*a/r;dz+=fold*b/r;
 }
 return [x+dx,y+dy,z+dz];
}
export function refineOrganicGeometry(mesh){
 const geo=mesh?.geometry,kind=mesh?.material?.name,p=geo?.attributes?.position;
 if(!p||!['ArenaSkin','ArenaJersey','ArenaShorts'].includes(kind)||geo.userData.arenaOrganicV84)return false;
 // SkeletonUtils clones meshes but deliberately shares original Geometry.
 // Mark each geometry once, after native grip morph installation. Source
 // assets and donor contracts remain checked in unchanged.
 const changed=[];
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=organicVertex(kind,x,y,z);
  if(Math.hypot(a[0]-x,a[1]-y,a[2]-z)>1e-7){p.setXYZ(i,...a);changed.push(i);}
 }
 if(changed.length){
  p.needsUpdate=true;
  // Do NOT computeVertexNormals across atlas UV seams on the entire
  // sculpt (that loses authored hard/soft normal partitions). Update only
  // changed normals by transporting the small deformation's differential.
  // Existing authored normals elsewhere, including every finger, stay exact.
  const n=geo.attributes.normal,e=.001;
  if(n){for(const i of changed){
   const x=p.getX(i),y=p.getY(i),z=p.getZ(i),base=[x,y,z],nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
   const deriv=[];
   for(let j=0;j<3;j++){const a=base.slice(),b=base.slice();a[j]+=e;b[j]-=e;const up=organicVertex(kind,...a),dn=organicVertex(kind,...b);deriv.push(up.map((v,k)=>(v-dn[k])/(2*e)));}
   const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
   const a=cross(deriv[1],deriv[2]),b=cross(deriv[2],deriv[0]),c=cross(deriv[0],deriv[1]),v=a.map((q,k)=>q*nx+b[k]*ny+c[k]*nz),len=Math.hypot(...v)||1;
   n.setXYZ(i,...v.map(q=>q/len));
  }n.needsUpdate=true;}
  geo.computeBoundingSphere();if(geo.boundingBox)geo.computeBoundingBox();
 }
 geo.userData.arenaOrganicV84=true;return !!changed.length;
}
// Low frequency garment folds survive the camera's viewing distance.
// Woven microtexture remains a separate shader term at closer distances.
export const ORGANIC_CLOTH_GLSL=`
 float arenaFoldMask(vec3 p){return smoothstep(.96,1.025,p.y)*(1.-smoothstep(1.365,1.45,p.y));}
 float arenaJerseyFold(vec3 p){
  float waist=smoothstep(.94,.99,p.y)*(1.-smoothstep(1.10,1.22,p.y));
  float ribs=smoothstep(1.11,1.24,p.y)*(1.-smoothstep(1.36,1.45,p.y))*smoothstep(.05,.15,abs(p.x));
  float a=(p.y+abs(p.x)*.35)*67.+p.z*13.,b=(p.y-abs(p.x)*.48)*49.-p.z*25.;
  return .69*waist*sin(a)*(1.-smoothstep(.55,2.45,fwidth(a)))+.46*ribs*sin(b)*(1.-smoothstep(.55,2.45,fwidth(b)));
 }
 float arenaShortFold(vec3 p){
  float edge=smoothstep(.635,.685,p.y)*(1.-smoothstep(.915,1.00,p.y));
  float a=(p.y+abs(p.x)*.78+p.z*.28)*62.;
  return edge*sin(a+sin(p.z*34.)*.7)*(1.-smoothstep(.55,2.45,fwidth(a)));
 }
`;
// Independent first-order stages follow the same intent with different
// time constants. Head leads, shoulders overlap, pelvis trails; planted
// shoes are never generated here. All amplitudes taper before a stroke.
export function sampleLivingMotion(previous,{dt=0,seed=0,speed=0,active=false,weight=1,yawIntent=0}={}){
 dt=clamp(Number.isFinite(dt)?dt:0,0,.10);speed=Math.max(0,Number.isFinite(speed)?speed:0);
 const p=previous??{phase:seed*1.37,gate:0,head:0,shoulder:0,hip:0};
 const t=p.phase+dt,expo=(a,b,k)=>a+(b-a)*(1-Math.exp(-dt*k));
 const gate=active?Math.min(clamp(weight),expo(p.gate,1,8)):0; // instant authority handover, eased re-entry
 const intent=clamp(yawIntent,-.65,.65)*gate;
 const head=active?expo(p.head,intent,19):0,shoulder=active?expo(p.shoulder,head,8.5):0,hip=active?expo(p.hip,shoulder,4.4):0;
 const still=1-smooth(.30,1.55,speed),quiet=gate*still;
 // Asymmetrical in/out breath and slow irregular postural recovery;
 // locomotion has a faster but smaller breath through the upper torso.
 const a=t*2.48+seed*2.1,b=t*1.27+seed*.74,breath=(Math.sin(a)+.19*Math.sin(a*2-.65))/1.19,shift=(Math.sin(b)+.24*Math.sin(b*.61+1.8))/1.24;
 const state={phase:t,gate,head,shoulder,hip};
 return {state,gate,breath:breath*gate,sway:shift*quiet,hipYaw:hip*.070,chestYaw:shoulder*.115,spineYaw:shoulder*.032,
  hipSide:.010*shift*quiet,hipHeight:.0035*breath*quiet,chestPitch:-.017*breath*gate*(.45+.55*still),spinePitch:.008*breath*quiet,
  chestRoll:-.009*shift*quiet,neckRoll:.009*Math.sin(t*1.11+seed)*quiet,headRoll:-.012*Math.sin(t*1.11+seed+.7)*quiet,
  glanceYaw:.018*Math.sin(t*.87+seed)*quiet,glancePitch:.011*Math.sin(t*1.19+seed+.4)*quiet,
  hand:[.007*Math.sin(b+.6)*quiet,.006*breath*quiet,.008*Math.sin(b+.9)*quiet],
  tip:[.013*Math.sin(b+.2)*quiet,.013*Math.sin(a-.7)*quiet,.012*Math.sin(b+1.2)*quiet],
  off:[-.010*Math.sin(b+.8)*quiet,.010*Math.sin(a-.35)*quiet,.008*Math.cos(b)*quiet],
  pressure:.035*(.4+.6*Math.sin(t*1.74+seed))*quiet,leftRelax:-.18*(.5+.5*Math.sin(t*1.16+seed+.8))*quiet};
}
