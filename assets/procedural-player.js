/* Original rigid-mesh athlete. The canonical court joint positions are
 * authoring-time constants, not a runtime model, texture, or GLTF dependency.
 * +Z is forward in the rig, anatomical right is -X. All mesh dimensions
 * live in vertex geometry; every joint and mesh keeps unit scale. */
import * as THREE from '../three.module.min.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const Q=()=>new THREE.Quaternion(), Y=V(0,1,0), PI=Math.PI;
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)), smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const damp=(x,y,dt,k)=>x+(y-x)*(1-Math.exp(-dt*k));
export const CANONICAL_PLAYER_JOINTS=Object.freeze({
 Hips:[null,.0007051296532153972,.9494999748468399,-.02254688925430426],
 Spine:['Hips',0,.14934374604374157,0],
 Chest:['Spine',0,.17921249525249006,0],
 Neck:['Chest',0,.2508187433555722,.01914958965664354],
 Head:['Neck',0,.04837499871850004,0],
 LeftUpperArm:['Chest',.17812810473395285,.07499412114766257,-.03788399092203473],
 LeftLowerArm:['LeftUpperArm',.13924387481036793,-.3233365091471492,.010113401098747005],
 LeftHand:['LeftLowerArm',.022159261461172752,-.17963572566296482,.06231080407221895],
 RightUpperArm:['Chest',-.17819107457470262,.07549344513667045,-.03754850906163407],
 RightLowerArm:['RightUpperArm',-.14035437153217917,-.32362923401786214,.009789009051853231],
 RightHand:['RightLowerArm',-.020944340818077223,-.18008626610132805,.062138681099712656],
 LeftUpperLeg:['Hips',.1051132047626207,-.03599999904632567,.02102458960697301],
 LeftLowerLeg:['LeftUpperLeg',.01711136827072024,-.3973724894732237,-.030985168670698754],
 LeftFoot:['LeftLowerLeg',.026797162149365894,-.3973724894732237,-.013933308400237515],
 RightUpperLeg:['Hips',-.10535244081813588,-.03599999904632567,.02102458960697301],
 RightLowerLeg:['RightUpperLeg',-.017223642891228463,-.3973724894732237,-.030081520942242257],
 RightFoot:['RightLowerLeg',-.027691769452754006,-.3973724894732237,-.01604347783586252]
});
export const PROCEDURAL_GRIP_REST=Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(-.004664,-.941518,.33693),V(.356337,.313252,.880283),V(-.934346,.124166,.334036))).normalize();
const gripOrigin=.04/.98;
function mat(name,color,roughness=.78,metalness=0){const m=new THREE.MeshStandardMaterial({color,roughness,metalness});m.name=name;return m;}
function mesh(parent,name,geo,material,pos=V(),q=null){const m=new THREE.Mesh(geo,material);m.name=name;m.position.copy(pos);if(q)m.quaternion.copy(q);parent.add(m);m.castShadow=true;m.receiveShadow=false;return m;}
function oval(parent,name,radii,material,pos,quaternion=null,detail=24){const g=new THREE.SphereGeometry(1,detail,Math.max(12,detail/2));g.scale(...radii);return mesh(parent,name,g,material,V(...pos),quaternion);}
function group(parent,name,pos=V(),q=null){const p=new THREE.Group();p.name=name;p.position.copy(pos);if(q)p.quaternion.copy(q);parent.add(p);return p;}
// Elliptical cross-section surface with deliberately placed muscular/cloth
// landmarks. Coordinates are baked; smooth normals are computed per ring.
// Rows = y, side radius, depth radius, center z [,center x].
function profile(rows,segments=32,subdiv=3){
 const rings=[];for(let j=0;j<rows.length-1;j++){for(let k=0;k<subdiv;k++){
  const t=k/subdiv,a=rows[j],b=rows[j+1],prev=rows[Math.max(0,j-1)],next=rows[Math.min(rows.length-1,j+2)],d=b[0]-a[0],t2=t*t,t3=t2*t;
  rings.push(Array.from({length:5},(_,i)=>{if(i===0)return a[0]+d*t;const p=a[i]||0,q=b[i]||0,m0=(q-(prev[i]||0))*d/Math.max(1e-6,b[0]-prev[0]),m1=((next[i]||0)-p)*d/Math.max(1e-6,next[0]-a[0]);const value=(2*t3-3*t2+1)*p+(t3-2*t2+t)*m0+(-2*t3+3*t2)*q+(t3-t2)*m1;return i<3?Math.max(0,value):value;}));
 }}rings.push(rows.at(-1));
 const p=[],uv=[],ix=[];for(let j=0;j<rings.length;j++){const [y,rx,rz,z=0,x=0]=rings[j];for(let k=0;k<segments;k++){const a=2*PI*k/segments;p.push(x+Math.cos(a)*rx,y,z+Math.sin(a)*rz);uv.push(k/segments,j/(rings.length-1));}}
 for(let j=0;j<rings.length-1;j++)for(let k=0;k<segments;k++){const a=j*segments+k,b=(j+1)*segments+k,c=(j+1)*segments+(k+1)%segments,d=j*segments+(k+1)%segments;ix.push(a,b,c,a,c,d);}
 // Explicit end caps make rigid sections watertight even when the joint
 // overlap opens during deep knee/elbow flexion.
 for(const j of [0,rings.length-1]){const [y,, ,z=0,x=0]=rings[j];const c=p.length/3;p.push(x,y,z);uv.push(.5,.5);
  for(let k=0;k<segments;k++){const a=j*segments+k,b=j*segments+(k+1)%segments;if(j===0)ix.push(c,a,b);else ix.push(c,b,a);}
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(ix);g.computeVertexNormals();return g;
}
function surface(parent,name,rows,material){return mesh(parent,name,profile(rows),material);}
function limb(parent,name,vector,rows,material){const d=vector.clone().normalize(),len=vector.length();const g=profile(rows.map(([t,rx,rz,z,x])=>[t*len,rx,rz,z,x]));return mesh(parent,name,g,material,V(),Q().setFromUnitVectors(Y,d));}
function line(parent,name,points,radius,material){const curve=new THREE.CatmullRomCurve3(points.map(p=>Array.isArray(p)?V(...p):p));return mesh(parent,name,new THREE.TubeGeometry(curve,Math.max(12,points.length*5),radius,6,false),material);}
function ring(parent,name,radius,tube,material,pos,q=null){return mesh(parent,name,new THREE.TorusGeometry(radius,tube,8,36),material,V(...pos),q);}
function shapeSole(parent,name,rows,material){
 // horizontal elliptical slices, wide forefoot and a narrower heel; each
 // ring's y is the vertical datum, shoe toe stays +Z (no scale tricks).
 return surface(parent,name,rows,material);
}
const digits={
 '0':[[0,0],[1,0],[1,1],[0,1],[0,0]],'1':[[.24,.78],[.53,1],[.53,0]],'2':[[0,.8],[.18,1],[.8,1],[1,.8],[1,.57],[0,0],[1,0]],'3':[[0,1],[1,1],[.52,.52],[1,.45],[1,.08],[.78,0],[0,0]],'4':[[.82,0],[.82,1],[0,.3],[1,.3]],'5':[[1,1],[0,1],[0,.53],[.77,.53],[1,.35],[1,.12],[.8,0],[0,0]],'6':[[.9,1],[.35,1],[0,.63],[0,.12],[.2,0],[.8,0],[1,.2],[1,.43],[.8,.55],[0,.55]],'7':[[0,1],[1,1],[.33,0]],'8':[[.18,.5],[0,.68],[0,.85],[.18,1],[.82,1],[1,.85],[1,.68],[.82,.5],[.18,.5],[0,.32],[0,.15],[.18,0],[.82,0],[1,.15],[1,.32],[.82,.5]],'9':[[1,.45],[.2,.45],[0,.58],[0,.83],[.2,1],[.78,1],[1,.83],[1,.33],[.63,0],[.1,0]]
};
function numberDecal(parent,number,material){
 const n=(''+number).replace(/[^0-9]/g,'').slice(-2)||'07',w=.040,h=.079,spacing=.010,offset=-(w*n.length+spacing*(n.length-1))/2;
 n.split('').forEach((digit,i)=>{const pts=digits[digit].map(([x,y])=>[offset+i*(w+spacing)+x*w,-.004+y*h,-.1005+.12*(offset+i*(w+spacing)+x*w)**2]);line(parent,'Back number '+digit,pts,.0053,material);});
}
function addHead(head,materials,{visor=false}){
 const {skin,hair,iris,pupil,white,skinShade,lip,trim}=materials;
 // Adult proportions: jaw narrows below cheekbones; forehead and scalp
 // widen organically. Sculpted chin, nose bridge, nostrils, brow and ears.
 surface(head,'Anatomical head',[
  [-.031,.001,.004,.020],[-.021,.042,.041,.025],[.001,.055,.062,.015],[.028,.070,.071,.006],[.055,.078,.078,.002],[.085,.078,.078,-.003],[.116,.072,.073,-.006],[.144,.059,.060,-.008],[.163,.039,.043,-.008],[.174,.001,.001,-.008]
 ],skin);
 oval(head,'Nose bridge',[.010,.023,.008],skin,[0,.068,.076]);oval(head,'Nose tip',[.014,.010,.013],skin,[0,.047,.083]);
 for(const sign of [-1,1]){
  oval(head,'Ear',[.012,.026,.016],skin,[sign*.077,.053,-.005],Q().setFromAxisAngle(V(0,0,1),sign*.09));oval(head,'Ear concha',[.006,.014,.010],skinShade,[sign*.083,.051,.004]);
  oval(head,'Eye socket',[.020,.010,.008],skin,[sign*.035,.087,.069]);
  oval(head,'Eye',[.016,.0065,.007],white,[sign*.035,.088,.075]);oval(head,'Iris',[.0057,.006,.0028],iris,[sign*.035,.088,.0803]);oval(head,'Pupil',[.0028,.0034,.0017],pupil,[sign*.035,.088,.0824]);oval(head,'Catchlight',[.0012,.0012,.0009],white,[sign*.033,.090,.084]);
  line(head,'Upper eyelid',[[sign*.020,.089,.074],[sign*.034,.0935,.080],[sign*.050,.089,.071]],.0015,skinShade);
  line(head,'Athlete eyebrow',[[sign*.019,.102,.073],[sign*.034,.106,.071],[sign*.050,.102,.064]],.0024,hair);
  oval(head,'Nostril',[.006,.003,.004],skinShade,[sign*.009,.040,.089]);
 }
 line(head,'Upper lip',[[-.022,.018,.070],[-.011,.019,.077],[0,.017,.079],[.011,.019,.077],[.022,.018,.070]],.0019,lip);
 line(head,'Lower lip',[[-.019,.015,.072],[0,.011,.081],[.019,.015,.072]],.0015,skinShade);
 // Hair cap is a custom surface cropped above the brows with a lower
 // nape, not a helmet sphere. Curved strand ridges are baked geometry.
 const segments=48,ringCount=14,verts=[],idx=[];
 for(let j=0;j<=ringCount;j++)for(let k=0;k<segments;k++){
  const a=2*PI*k/segments,front=Math.max(0,Math.sin(a)),back=Math.max(0,-Math.sin(a)),t=j/ringCount,theta=(1.05+.57*back+.12*(1-front-back))*t,rx=.084,rz=.087,ruffle=1+.023*Math.sin(13*a+theta*8)*Math.sin(t*PI);
  verts.push(Math.cos(a)*Math.sin(theta)*rx*ruffle,.091+Math.cos(theta)*.091, -.010+Math.sin(a)*Math.sin(theta)*rz*ruffle);
 }
 for(let j=0;j<ringCount;j++)for(let k=0;k<segments;k++){const a=j*segments+k,b=a+segments,c=(j+1)*segments+(k+1)%segments,d=j*segments+(k+1)%segments;idx.push(a,c,b,a,d,c);}
 const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));hg.setIndex(idx);hg.computeVertexNormals();mesh(head,'Sculpted short brush hair',hg,hair);
 // Deliberately low-profile headband around upper forehead. Optional
 // visor peaks above eye line; never covers eyebrows/eyes.
 const band=[];
 for(let i=0;i<=40;i++){const a=2*PI*i/40;band.push([Math.cos(a)*.078,.130+.005*Math.sin(a),Math.sin(a)*.071-.006]);}
 line(head,'Performance headband',band,.0065,trim);
 if(visor){const pts=[];for(let i=0;i<=24;i++){const a=PI*i/24;pts.push([Math.cos(a)*.086,.127+Math.sin(a)*.003,.013+Math.sin(a)*.097]);}const vertices=[0,.128,.010,...pts.flat()],tri=[];for(let i=1;i<=24;i++)tri.push(0,i+1,i);const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.setIndex(tri);g.computeVertexNormals();mesh(head,'Curved visor brim',g,trim);}
}
function addShoe(foot,materials){
 const {shoes,sole,rubber,white,trim}=materials;
 // Canonical ankle height is about .119m; soles reach exactly -ankle.
 const rows=[[-.125,.047,.120,.048],[-.117,.056,.130,.049],[-.097,.057,.130,.049],[-.085,.052,.125,.051],[-.084,0,0,.049]];
 const outsole=shapeSole(foot,'Gum outsole',rows,rubber);outsole.userData.precisionSole=true;shapeSole(foot,'Cushion midsole',[[-.101,.057,.129,.049],[-.090,.059,.131,.050],[-.075,.056,.127,.051],[-.068,.051,.120,.051],[-.067,0,0,.051]],white);
 surface(foot,'Sculpted lateral support upper',[[-.090,.051,.125,.050],[-.065,.055,.123,.051],[-.036,.052,.115,.044],[-.013,.046,.082,.013],[.010,.037,.046,-.007],[.024,.032,.040,-.009],[.026,0,0,-.009]],shoes);
 for(const s of [-1,1]){
  line(foot,'Structural sidewall',[ [s*.044,-.068,-.053],[s*.052,-.053,-.012],[s*.049,-.043,.047],[s*.048,-.056,.115],[s*.035,-.071,.155]],.004,trim);
  for(let i=0;i<5;i++)line(foot,'Tread sipes',[[s*.050,-.112,-.036+i*.046],[s*.052,-.109,-.024+i*.046]],.003,sole);
 }
 for(let i=0;i<6;i++){const z=.022+i*.018,y=-.013-i*.0037,w=.028+i*.0015;line(foot,'Crossed laces',[[-w,y,z],[0,y+.004,z+.005],[w,y,z+.011]],.0028,white);}
 line(foot,'Heel tab',[[-.018,.015,-.044],[0,.025,-.046],[.018,.015,-.044]],.004,trim);return outsole;
}
function addHand(hand,materials,right){
 const skin=materials.skin,shade=materials.skinShade;
 if(right){
  // This is the same local grip basis and handle origin used by the
  // court's wrist solver. Fingers embrace the grip on its true +Y axis.
  const g=group(hand,'Right grasp frame',V(),PROCEDURAL_GRIP_REST);
  oval(g,'Right wrist', [.026,.023,.024],skin,[.008,.023,.005]);
  oval(g,'Palm thenar muscle',[.026,.044,.017],skin,[.033,.068,.001],Q().setFromAxisAngle(V(0,0,1),-.15));
  const flex=[];
  for(let i=0;i<4;i++){
   const y=.046+i*.018,r=.0093-i*.0005;const digit=group(g,'Right finger '+(i+1),V(.027,y,.012));flex.push(digit);
   line(digit,'Curved finger',[[0,0,0],[-.009,.001,.018],[-.027,.001,.018],[-.048,.001,.002],[-.044,.001,-.012]],r,skin);
   oval(digit,'Digit knuckle',[r*1.12,r*1.05,r*1.10],skin,[.001,0,.006],null,16);
  }
  line(g,'Opposed thumb',[[.036,.083,-.005],[.032,.102,-.017],[.012,.115,-.023],[-.005,.104,-.022]],.0105,skin);
  const socket=group(hand,'racketSocket');return {socket,flex,frame:g};
 }
 // Open non-racket hand and independent curved digits. Its natural axis
 // follows the canonical forearm; two fingers can form the service pinch.
 const q=Q().setFromUnitVectors(Y,V(-.010780,-.919853,.392115).normalize()),g=group(hand,'Left free palm',V(),q);
 oval(g,'Left wrist',[.024,.023,.024],skin,[0,.011,0]);oval(g,'Left palm',[.035,.046,.016],skin,[0,.047,0]);
 const flex=[];
 for(let i=0;i<4;i++){const x=-.024+i*.016,y=.074,length=[.059,.046,.044,.035][i];const digit=group(g,'Left finger '+(i+1),V(x,y,0));flex.push(digit);
  line(digit,'Relaxed finger',[[0,0,0],[0,length*.48,.004],[0,length*.81,.008],[0,length,.016]],.0075,skin);
  oval(digit,'Knuckle',[.008,.010,.008],skin,[0,.005,.002],null,14);
 }
 const thumb=group(g,'Left thumb base',V(-.027,.035,0));
  line(thumb,'Opposed thumb',[[0,0,0],[-.022,.018,.003],[-.033,.043,.014],[-.040,.057,.015]],.010,skin);
  const target=V(-.08161722545,.09347693327,-.01464589293),index=flex[0];
  const pinchIndex=Q().setFromUnitVectors(V(0,.059,.016).normalize(),target.clone().sub(index.position).normalize());
  const pinchThumb=Q().setFromUnitVectors(V(-.040,.057,.015).normalize(),target.clone().sub(thumb.position).normalize());
  return {flex,frame:g,thumb,pinchIndex,pinchThumb};
}
function batchRigidSurfaces(root){
 root.traverse(o=>{
  if(!o.isGroup)return;
  const buckets=new Map();
  for(const m of [...o.children])if(m.isMesh&&!m.userData.precisionSole){
   if(!buckets.has(m.material))buckets.set(m.material,[]);
   buckets.get(m.material).push(m);
  }
  for(const [material,list] of buckets){
   if(list.length<2)continue;
   const geos=list.map(m=>{m.updateMatrix();const g=m.geometry.clone().applyMatrix4(m.matrix);g.deleteAttribute('uv');return g;});
   const g=mergeGeometries(geos,false);geos.forEach(g=>g.dispose());if(!g)continue;
   const merged=mesh(o,list.map(m=>m.name).join(' / '),g,material);
   merged.userData.parts=list.map(m=>m.name);
   list.forEach(m=>{o.remove(m);m.geometry.dispose();});
  }
 });
}
export function setProceduralHandShape(player,pressure=.5,relax=1){
 pressure=clamp(pressure);relax=clamp(relax);
 player.rightFingers?.forEach((d,i)=>{d.rotation.y=-(pressure-.5)*.14;d.rotation.z=(pressure-.5)*.06*(i-1.5);});
 player.leftFingers?.forEach((d,i)=>{const relaxed=Q().setFromEuler(new THREE.Euler(.07+.30*relax,(i-1.5)*.02,(i-1.5)*(.03+.03*relax)));
  if(i===0&&player.pinchIndex)d.quaternion.copy(player.pinchIndex).slerp(relaxed,relax);else d.quaternion.copy(relaxed);
 });
 if(player.leftThumb)player.leftThumb.quaternion.copy(player.pinchThumb).slerp(Q(),relax);
 player.gripState[0]=.74+.26*pressure;player.gripState[1]=relax;
}
/** Builder, standalone faces -Z. The court requests arenaRig:true to
 * preserve exact canonical identities for its own world-space IK.
 * RightHand racketSocket is identity for arenaRig; standalone socket
 * matches the original grip axis and .0408m shaft origin. */
export function createBadmintonPlayer({shirtColor=0x28a4c8,skinColor=0xbc865f,hairColor=0x262021,shoeColor=0xf4f4eb,shortsColor=0x1b2839,number='07',arenaRig=false,visor=false}={}){
 const root=new THREE.Group();root.name='ProceduralBadmintonPlayer';if(!arenaRig)root.rotation.y=PI;
 const bones={};for(const [name,[p,x,y,z]] of Object.entries(CANONICAL_PLAYER_JOINTS))bones[name]=group(p?bones[p]:root,name,V(x,y,z));
 const materials={
  shirt:mat('ArenaProceduralShirt',shirtColor,.86),skin:mat('ArenaProceduralSkin',skinColor,.67),
  hair:mat('ArenaProceduralHair',hairColor,.88),shoes:mat('ArenaProceduralShoes',shoeColor,.66),
  shorts:mat('ArenaProceduralShorts',shortsColor,.91),trim:mat('Performance trim',0x142735,.83),
  white:mat('Lace and number',0xe7ece9,.78),sole:mat('Sole grooves',0x293239,.9),rubber:mat('Gum rubber',0x424039,.84),
  skinShade:mat('Anatomy shadow',new THREE.Color(skinColor).multiplyScalar(.66),.83),lip:mat('Lip',new THREE.Color(skinColor).lerp(new THREE.Color(0x994c42),.32),.76),
  iris:mat('Iris',0x63533c,.43),pupil:mat('Pupil',0x16191a,.5)
 };
 const b=bones,{shirt,shorts,skin,trim,white}=materials;
 // Tapered hips, lower jersey and chest overlap at their actual pivots.
 surface(b.Hips,'Athletic pelvis/waist',[[-.126,.095,.076,-.012],[-.095,.174,.100,-.007],[-.044,.184,.106,-.001],[.045,.173,.100,.005],[.086,.158,.088,.006],[.094,.001,.001,.004]],shorts);
 surface(b.Hips,'Jersey lower hem',[[.033,.150,.079,.004],[.045,.165,.089,.004],[.078,.160,.088,.004],[.153,.139,.083,.004],[.197,.137,.085,.003]],shirt);
 surface(b.Spine,'Flexible inner jersey overlap',[[ -.040,.116,.064,.006],[.020,.128,.076,.008],[.095,.136,.082,.012],[.188,.161,.094,.010],[.220,.166,.094,.009]],shirt);
 surface(b.Chest,'Continuous tapered jersey and shoulder yoke',[[-.245,.134,.076,.004],[-.213,.154,.086,.004],[-.160,.148,.091,.005],[-.100,.152,.095,.007],[-.070,.159,.099,.008],[-.034,.169,.103,.010],[.042,.198,.118,.010],[.089,.207,.113,.007],[.136,.190,.099,.002],[.173,.145,.081,.000],[.214,.084,.057,.013],[.228,.063,.053,.018],[.230,.001,.001,.018]],shirt);
 // Rib-knit neckline and subtle piping contrast, garment geometry follows
 // chest/spine pivot and retains natural folds in front and shoulder seams.
 const collar=[];for(let i=0;i<=40;i++){const a=2*PI*i/40;collar.push([Math.cos(a)*.059,.220-.013*Math.max(0,Math.sin(a)),.018+Math.sin(a)*.053]);}line(b.Chest,'Rib-knit collar',collar,.006,trim);
 for(const s of [-1,1]){
  line(b.Chest,'Angular shoulder piping',[[s*.061,.180,.071],[s*.13,.150,.084],[s*.176,.119,.081],[s*.199,.080,.067]],.0033,trim);
  line(b.Chest,'Ventilated side seam',[[s*.142,-.205,.040],[s*.137,-.155,.045],[s*.143,-.100,.047],[s*.156,-.050,.049]],.0035,trim);
  line(b.Hips,'Shorts piping',[[s*.165,.043,.039],[s*.175,-.017,.034],[s*.165,-.065,.023]],.004,trim);
 }
 numberDecal(b.Chest,number,white);
 line(b.Chest,'Chest insignia',[[.055,.112,.101],[.076,.121,.105],[.088,.112,.104]],.004,white);
 // Neck is a tapered athletic column, connecting into the real head pivot.
 surface(b.Neck,'Anatomical neck',[[-.058,.053,.046,0],[-.029,.045,.038,.001],[.011,.044,.040,.002],[.065,.049,.042,.006]],skin);
 addHead(b.Head,materials,{visor});
 const soleMeshes={};
 for(const side of ['Left','Right']){
  const s=side==='Right'?-1:1,upper=b[side+'UpperArm'],lower=b[side+'LowerArm'],hand=b[side+'Hand'],thigh=b[side+'UpperLeg'],shin=b[side+'LowerLeg'],foot=b[side+'Foot'];
  // Rounded deltoid and jersey sleeve taper into athletic biceps.
  limb(upper,side+' deltoid and fitted sleeve',lower.position,[[-.18,0,0],[ -.10,.055,.052],[.04,.074,.065],[.15,.077,.060],[.32,.064,.056],[.43,.061,.054],[.46,.058,.052]],shirt);
  limb(upper,side+' sleeve binding',lower.position,[[.373,.064,.057],[.415,.064,.057],[.444,.060,.054]],trim);
  limb(upper,side+' biceps and triceps',lower.position,[[.29,.052,.049],[.43,.060,.052],[.56,.057,.049],[.78,.044,.039],[.99,.034,.032],[1.06,.028,.029]],skin);
  oval(lower,side+' elbow contour',[.031,.034,.031],skin,[0,0,0]);
  limb(lower,side+' tapered forearm',hand.position,[[-.08,.027,.028],[.05,.034,.034],[.21,.048,.043],[.38,.046,.040],[.61,.036,.032],[.83,.026,.026],[1.04,.023,.025]],skin);
  limb(lower,side+' wrist sweatband',hand.position,[[.69,.031,.029],[.73,.035,.033],[.86,.032,.030],[.91,.027,.026]],trim);
  limb(lower,side+' sweatband accent',hand.position,[[.78,.035,.033],[.82,.034,.032]],white);
  // The tailored shorts wrap each upper leg, allowing a genuine pivot
  // at the hip and knee. Skin geometry overlaps organic joint contours.
  limb(thigh,side+' shorts leg',shin.position,[[-.15,.064,.061],[-.05,.094,.088],[.2,.104,.099],[.38,.093,.086],[.48,.086,.083],[.53,.083,.077]],shorts);
  limb(thigh,side+' vent trim',shin.position,[[.46,.089,.084],[.49,.088,.084],[.53,.084,.079]],trim);
  limb(thigh,side+' quadriceps',shin.position,[[.24,.088,.084],[.45,.084,.081],[.60,.073,.076],[.82,.054,.058],[1,.045,.050],[1.08,.039,.041]],skin);
  oval(shin,side+' knee contour',[.044,.049,.045],skin,[0,0,0]);
  limb(shin,side+' calf and tapered shin',foot.position,[[-.08,.037,.040],[.08,.048,.052],[.26,.065,.067],[.40,.061,.064],[.58,.044,.047],[.82,.031,.037],[1.06,.029,.034]],skin);
  limb(shin,side+' court sock',foot.position,[[.70,.031,.039],[.74,.035,.042],[.89,.035,.037],[1.09,.031,.034]],white);
  limb(shin,side+' sock stripe',foot.position,[[.76,.036,.043],[.79,.036,.042]],trim);
  soleMeshes[side]=addShoe(foot,materials);
 }
 const right=addHand(b.RightHand,materials,true),left=addHand(b.LeftHand,materials,false);
 const racketSocket=right.socket;
 if(!arenaRig){racketSocket.quaternion.copy(PROCEDURAL_GRIP_REST);racketSocket.position.copy(Y.clone().multiplyScalar(gripOrigin).applyQuaternion(PROCEDURAL_GRIP_REST));}
 // Anatomically coincident pivots share aliases rather than nested zero-length
 // pseudo-limbs: elbow is the forearm joint, wrist the hand, knee the shin.
 const player={root,bones,materials,racketSocket,pelvis:b.Hips,torso:b.Chest,spine:b.Spine,chest:b.Chest,neck:b.Neck,head:b.Head,rightFingers:right.flex,leftFingers:left.flex,arenaRig,soleMeshes,leftThumb:left.thumb,pinchIndex:left.pinchIndex,pinchThumb:left.pinchThumb,gripState:[1,1],anim:{clock:0,gait:0,speed:0,stroke:null,time:0},rest:Object.fromEntries(Object.entries(b).map(([k,g])=>[k,{position:g.position.clone(),quaternion:g.quaternion.clone()}]))};
 for(const side of ['left','right']){const S=side[0].toUpperCase()+side.slice(1),assign=(names,g)=>names.forEach(n=>player[side+n]=g);
  assign(['Shoulder','UpperArm'],b[S+'UpperArm']);assign(['Elbow','Forearm','LowerArm'],b[S+'LowerArm']);assign(['Wrist','Hand'],b[S+'Hand']);assign(['Hip','Thigh','UpperLeg'],b[S+'UpperLeg']);assign(['Knee','Shin','LowerLeg'],b[S+'LowerLeg']);assign(['Ankle','Foot','Shoe'],b[S+'Foot']);
 }
 player.setHandShape=(rightPressure,leftRelax)=>setProceduralHandShape(player,rightPressure,leftRelax);
 // Batch only rigid meshes sharing an immediate joint + material. Never
 // combine across a movable hinge; keep real outsole mesh for court floor.
 batchRigidSurfaces(root);
 setProceduralHandShape(player,.48,1);
 return player;
}
// Standalone dt-driven animation helpers. They deliberately never run in
// the authoritative arena: its contact, foot-lock and replay system writes
// the same Group transforms independently.
function applyAngles(player,angles,dt,speed=14){
 for(const [name,e] of Object.entries(angles)){const bone=player.bones[name];if(!bone)continue;bone.quaternion.slerp(Q().setFromEuler(new THREE.Euler(...e,'YXZ')),1-Math.exp(-dt*speed));}
}
function groundStandalone(player){
 if(player.arenaRig)return;
 const {root,pelvis,soleMeshes}=player;root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),point=V();let min=Infinity;
 for(const sole of Object.values(soleMeshes)){const transform=inv.clone().multiply(sole.matrixWorld),pos=sole.geometry.attributes.position;
  for(let i=0;i<pos.count;i++)min=Math.min(min,point.fromBufferAttribute(pos,i).applyMatrix4(transform).y);
 }
 if(Number.isFinite(min)){pelvis.position.y-=min;root.updateMatrixWorld(true);}
}
function animationDt(dt){return Math.max(0,Math.min(.10,Number.isFinite(dt)?dt:1/60));}
function readyAngles(t=0,weight=0){
 const breath=Math.sin(t*2.3),shift=Math.sin(t*1.45)*.035;
 return {Hips:[.07,0,shift],Spine:[.085+breath*.008,0,-shift*.35],Chest:[-.035+breath*.012,0,-shift*.65],Neck:[-.055,0,0],Head:[.01,Math.sin(t*.82)*.075,Math.sin(t*1.03)*.014],
  RightUpperArm:[-.51,.18,-.34],RightLowerArm:[-.90,.04,.02],RightHand:[-.18,-.72,-.04],LeftUpperArm:[-.24,-.10,.08],LeftLowerArm:[-.57,-.06,0],LeftHand:[0,.06,0],
  RightUpperLeg:[-.20,0,-.06],LeftUpperLeg:[-.20,0,.06],RightLowerLeg:[.37,0,0],LeftLowerLeg:[.37,0,0],RightFoot:[-.17,0,0],LeftFoot:[-.17,0,0]};
}
export function updateIdle(player,dt=1/60,{lookYaw=0}={}){
 dt=animationDt(dt);const a=player.anim;a.clock+=dt;a.speed=damp(a.speed,0,dt,9);const pose=readyAngles(a.clock);
 pose.Head[1]+=clamp(lookYaw,-.65,.65)*.72;pose.Chest[1]=clamp(lookYaw,-.65,.65)*.15;pose.Hips[1]=clamp(lookYaw,-.65,.65)*.07;
 applyAngles(player,pose,dt);groundStandalone(player);setProceduralHandShape(player,.43+.04*Math.sin(a.clock*2.7),.83+.10*Math.sin(a.clock*1.9));return player;
}
export function updateFootwork(player,dt=1/60,{vx=0,vz=0,speed=Math.hypot(vx,vz),sprint=false}={}){
 dt=animationDt(dt);const a=player.anim;a.speed=damp(a.speed,clamp(speed/3.2),dt,9);
 if(a.speed<.012)return updateIdle(player,dt);a.clock+=dt;
 a.gait+=dt*(6+6*a.speed+(sprint?2:0));const phase=a.gait,w=a.speed,pose=readyAngles(a.clock,w),stride=Math.sin(phase)*w;
 // Opposite shoulder and hip drive, knee swing peaks after stride,
 // dorsiflexion on swing and plantar extension during push-off.
 pose.Hips=[.11*w,Math.sin(phase)*.08*w,Math.sin(phase)*.04*w];pose.Chest=[.04, -Math.sin(phase-.17)*.15*w,-Math.sin(phase)*.045*w];
 for(const [side,sign] of [['Right',1],['Left',-1]]){
  const f=phase+(sign===1?0:PI),s=Math.sin(f)*w;
  pose[side+'UpperLeg']=[.08+.63*s,0,sign*.035];pose[side+'LowerLeg']=[.19+.68*Math.max(0,Math.sin(f-.55))*w,0,0];
  pose[side+'Foot']=[-.13-.27*Math.sin(f-.75)*w,0,0];pose[side+'UpperArm'][0]=-.38-.45*s;pose[side+'LowerArm'][0]=-.68-.18*Math.sin(f-.34)*w;
 }
 // Root translation can be owned by caller; dt motion stays explicit.
 applyAngles(player,pose,dt,18);groundStandalone(player);setProceduralHandShape(player,.53,.9);return player;
}
const swings={
 forehand:{turn:-.66,wind:[-.56,-.65,-.88],elbow:[-1.45,.10,.06],wrist:[.25,.35,-.38],strike:[-2.22,.24,-.07],end:[-.55,.65,.56],duration:.68},
 backhand:{turn:1.22,wind:[-.90,.84,.68],elbow:[-1.62,-.24,.25],wrist:[-.32,-.50,.42],strike:[-2.06,-.65,-.38],end:[-.66,-.64,-.82],duration:.72},
 smash:{turn:-.88,wind:[-.67,-.79,-1.06],elbow:[-1.60,.10,.08],wrist:[.38,.40,-.52],strike:[-2.48,.20,.15],end:[-.38,.76,.79],duration:.59}
};
function phaseBlend(t,wind,strike,end,base,delay,duration){
 const lag=delay/duration,windEnd=.30+lag*.22,peak=.42+lag*.60,followEnd=.72+lag*.35;
 const u=clamp(t),lerp=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k);
 if(u<windEnd)return lerp(base,wind,1-(1-u/windEnd)**2);
 if(u<peak){const k=(u-windEnd)/(peak-windEnd);return lerp(wind,strike,k*k*k);}
 if(u<followEnd){const k=1-(1-(u-peak)/(followEnd-peak))**3;return lerp(strike,end,k);}
 return lerp(end,base,smooth((u-followEnd)/(1-followEnd)));
}
function playSwing(player,type,dt=1/60,{restart=false}={}){
 dt=animationDt(dt);const a=player.anim,s=swings[type];
 if(a.stroke!==type||restart){a.stroke=type;a.time=0;}
 a.clock+=dt;a.time=Math.min(s.duration,a.time+dt);const t=a.time/s.duration,pose=readyAngles(a.clock);
 // Latent joint kicks follow the pelvis -> chest -> shoulder -> elbow ->
 // wrist order; each joint has a different peak and delayed follow-through.
 pose.Hips=phaseBlend(t,[.06,s.turn*.43,0],[.03,-s.turn*.12,0],[.17,-s.turn*.18,0],pose.Hips,0,s.duration);
 pose.Chest=phaseBlend(t,[-.16,s.turn*.65,0],[.13,-s.turn*.21,0],[.21,-s.turn*.25,0],pose.Chest,.035,s.duration);
 pose.RightUpperArm=phaseBlend(t,s.wind,s.strike,s.end,pose.RightUpperArm,.065,s.duration);
 pose.RightLowerArm=phaseBlend(t,s.elbow,[-.16,0,-.03],[-.85,.06,.15],pose.RightLowerArm,.095,s.duration);
 pose.RightHand=phaseBlend(t,s.wrist,[type==='backhand'?-.50:-.70,type==='backhand'?.60:-.45,.19],[.10,.17,.13],pose.RightHand,.125,s.duration);
 pose.LeftUpperArm=phaseBlend(t,[-.98,0,.26],[-.32,-.2,.3],[-.19,0,.14],pose.LeftUpperArm,.025,s.duration);
 applyAngles(player,pose,dt,32);groundStandalone(player);setProceduralHandShape(player,.47+.52*Math.exp(-(((t-.55)/.085)**2)),.85);
 if(t>=1){a.stroke=null;a.time=0;}return t;
}
export const playForehandSwing=(player,dt,options)=>playSwing(player,'forehand',dt,options);
export const playBackhandSwing=(player,dt,options)=>playSwing(player,'backhand',dt,options);
export const playSmash=(player,dt,options)=>playSwing(player,'smash',dt,options);
