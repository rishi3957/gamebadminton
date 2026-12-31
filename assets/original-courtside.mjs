/* Original OnlyBadminton courtside dressing. All meshes are generated from
 * primitives; no downloaded geometry, textures, brand art, or scripts.
 * Decorative only. The footprint is wholly outside the marked doubles court. */
import * as THREE from '../three.module.min.js';
const Y=new THREE.Vector3(0,1,0), V=(...a)=>new THREE.Vector3(...a), clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const standard=(color,roughness=.78,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
// Shared layout for native meshes and the compatibility renderer.
export const ORIGINAL_COURTSIDE_LAYOUT=Object.freeze([
 // Side-line judges at opposite rear corners; baseline judges behind the
 // back service lines. Stadium depth is shorter than the placement reference.
 ['judge',-4.75,6.70,Math.PI/2,0],['judge',4.75,-6.70,-Math.PI/2,1],
 ['judge',-2.15,-8.10,0,3],['judge',2.15,8.10,Math.PI,4],
 // Service official across the net from the high umpire; technical station
 // behind the opposite sideline, seated technician facing the laptop/court.
 ['judge',4.48,0,-Math.PI/2,2],['serviceTable',3.84,0,Math.PI/2],
 ['desk',4.82,-2.85,Math.PI/2],['judge',5.42,-2.85,-Math.PI/2,5],
 // Both players' changeover supplies are on the umpire side, by the
 // service line rather than the baselines. Crates sit on equipment stands.
 ...[-1,1].flatMap(side=>[
  ['station',-4.48,side*3.00,0],['crate',-4.48,side*3.17,.24,.44],
  ['cooler',-4.50,side*3.80,Math.PI/2],
  ['kit',-5.13,side*2.78,Math.PI/2+side*.35]
 ])
].map(Object.freeze));
export function createOriginalCourtside(scene){
 const root=new THREE.Group();root.name='ArenaOriginalCourtside';scene.add(root);
 const props=[],judges=[],m={
  frame:standard(0x8798a1,.38,.65), dark:standard(0x152733), navy:standard(0x1e3449),
  rubber:standard(0x0e1922,.92), white:standard(0xecf4eb,.7), lime:standard(0xb9ea7e,.65),
  cyan:standard(0x66d6da,.55), blue:standard(0x3a789a,.57), lid:standard(0xd5e4e5,.53),
  bag:standard(0x314752,.95), zip:standard(0x9babb2,.43,.45), red:standard(0xda856e,.75),
  skin:standard(0xc99274,.89), skin2:standard(0x825b44,.90), hair:standard(0x382b28,.96),
  slate:standard(0x3f4d59,.75), screen:new THREE.MeshBasicMaterial({color:0x4b93ab}), glass:standard(0x99ccdc,.27,.08)
 };
 const mesh=(p,g,mat,x=0,y=0,z=0)=>{const o=new THREE.Mesh(g,mat);o.position.set(x,y,z);p.add(o);return o;};
 const box=(p,mat,x,y,z,w,h,d)=>mesh(p,new THREE.BoxGeometry(w,h,d),mat,x,y,z);
 const ell=(p,mat,x,y,z,w,h,d)=>{let o=mesh(p,new THREE.SphereGeometry(1,12,8),mat,x,y,z);o.scale.set(w,h,d);return o;};
 const cyl=(p,mat,x,y,z,rt,rb,h,n=12)=>mesh(p,new THREE.CylinderGeometry(rt,rb,h,n),mat,x,y,z);
 const rod=(p,mat,a,b,r1=.022,r2=r1)=>{const a1=V(...a),d=V(...b).sub(a1),o=mesh(p,new THREE.CylinderGeometry(r2,r1,d.length(),8),mat);o.position.copy(a1).addScaledVector(d,.5);o.quaternion.setFromUnitVectors(Y,d.normalize());return o;};
 const anchor=(name,x,z,yaw=0)=>{const g=new THREE.Group();g.name='ArenaOriginal'+name;g.position.set(x,.015,z);g.rotation.y=yaw;root.add(g);props.push(g);return g;};
 // Small graphic motifs instead of any third-party labels.
 const mark=(p,x,y,z,w=.16)=>{box(p,m.lime,x-w*.23,y,z,w*.30,.037,.004);box(p,m.cyan,x+w*.16,y,z,w*.35,.017,.004);};
 function bottle(p,x,z,y=.065){cyl(p,m.glass,x,y+.13,z,.046,.052,.25);cyl(p,m.blue,x,y+.265,z,.034,.046,.03);cyl(p,m.white,x,y+.29,z,.034,.034,.029);cyl(p,m.cyan,x,y+.126,z,.053,.053,.072);cyl(p,m.white,x,y+.136,z,.054,.054,.014);}
 function crate(x,z,yaw,height=0){const p=anchor('HydrationCrate',x,z,yaw);p.position.y+=height;box(p,m.dark,0,.035,0,.52,.07,.37);for(let k of [-1,1]){box(p,m.blue,k*.247,.15,0,.035,.23,.37);box(p,m.blue,0,.15,k*.17,.50,.23,.027);box(p,m.dark,0,.27,k*.17,.53,.045,.045);box(p,m.dark,k*.25,.27,0,.04,.045,.39);}
  // molded sidewall ribs and handle slots
  for(const k of [-1,1])for(let j=-2;j<=2;j++)box(p,m.dark,j*.092,.165,k*.187,.015,.15,.013);
  for(let i=-1;i<=1;i++)for(const j of [-1,1])bottle(p,i*.15,j*.077);
  mark(p,0,.125,.19,.21);
 }
 function cooler(x,z,yaw){const p=anchor('Cooler',x,z,yaw);box(p,m.blue,0,.21,0,.54,.39,.39);box(p,m.lid,0,.425,0,.57,.073,.42);box(p,m.rubber,0,.059,0,.55,.08,.41);for(const k of [-1,1]){box(p,m.navy,k*.284,.31,0,.025,.125,.17);rod(p,m.frame,[k*.295,.35,-.065],[k*.295,.35,.065],.015);}
  box(p,m.white,0,.43,.222,.24,.035,.021);box(p,m.dark,0,.39,.208,.075,.07,.024);mark(p,0,.23,.198,.24);
 }
 function chair(p,x,z,yaw=0){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=yaw;p.add(g);box(g,m.navy,0,.46,0,.445,.075,.41);box(g,m.navy,0,.75,-.19,.45,.36,.065);
  for(const k of [-1,1]){rod(g,m.frame,[k*.19,.015,.16],[k*.19,.43,.16]);rod(g,m.frame,[k*.19,.015,-.20],[k*.19,.94,-.20]);rod(g,m.frame,[k*.19,.34,-.20],[k*.19,.34,.16]);box(g,m.rubber,k*.19,.015,.16,.065,.03,.06);box(g,m.rubber,k*.19,.015,-.20,.065,.03,.06);}
  return g;
 }
 function seated(p,x,z,yaw,skin=m.skin,service=false){const c=chair(p,x,z,yaw),a=new THREE.Group();a.position.y=.46;c.add(a);
  ell(a,m.navy,0,.24,0,.20,.28,.121);box(a,m.slate,0,.025,.035,.30,.095,.24);
  box(a,m.white,-.09,.34,.108,.056,.067,.009);box(a,m.cyan,.07,.34,.11,.068,.04,.01);
  for(const k of [-1,1]){
   rod(a,m.dark,[k*.10,.055,.015],[k*.10,.01,.31],.083,.069);
   rod(a,m.dark,[k*.10,.01,.31],[k*.105,-.35,.315],.066,.042);
   ell(a,m.rubber,k*.105,-.406,.36,.06,.046,.106);
   rod(a,m.navy,[k*.16,.38,.005],[k*.205,.17,.12],.066,.049);
   rod(a,m.navy,[k*.205,.17,.12],[k*.125,.06,.29],.048,.037);
   ell(a,skin,k*.124,.065,.29,.037,.032,.057);
  }
  if(service)box(a,m.dark,0,.075,.28,.19,.025,.16);
  cyl(a,skin,0,.46,0,.052,.056,.08);
  const head=new THREE.Group();head.position.set(0,.56,0);head.name='ArenaOriginalOfficialHead';a.add(head);
  ell(head,skin,0,.015,0,.10,.137,.103);ell(head,m.hair,0,.079,-.014,.104,.078,.108);
  ell(head,skin,0,.015,.092,.022,.027,.022);
  for(const k of [-1,1]){ell(head,skin,k*.096,.004,0,.022,.035,.023);ell(head,m.hair,k*.034,.04,.092,.014,.007,.007);}
  judges.push({head,anchor:p,yaw,offset:judges.length*.82});
 }
 function judge(x,z,yaw,index){const p=anchor(index===2?'ServiceOfficial':index===5?'TechnicalOfficial':'LineJudge'+(index+1),x,z,yaw);seated(p,0,0,0,index===1||index===4?m.skin2:m.skin,index===2);}
 function table(x,z,yaw){const p=anchor('OfficialsDesk',x,z,yaw);
  box(p,m.dark,0,.69,0,.76,.060,.46);box(p,m.navy,0,.44,-.19,.69,.41,.032);for(let k of [-1,1])for(let j of [-1,1])rod(p,m.frame,[k*.32,.015,j*.17],[k*.32,.65,j*.17],.023);
  const laptop=new THREE.Group();laptop.position.set(-.09,.73,.015);p.add(laptop);box(laptop,m.slate,0,0,0,.30,.023,.23);box(laptop,m.rubber,0,.014,-.025,.253,.004,.125);
  const screen=new THREE.Group();screen.position.set(0,.012,-.104);screen.rotation.x=-.22;laptop.add(screen);box(screen,m.dark,0,.115,0,.30,.232,.018);box(screen,m.screen,0,.115,.012,.269,.195,.004);for(let i=0;i<4;i++)box(screen,m.white,-.045,.18-i*.038,.016,.13-(i%2)*.044,.008,.003);
  box(p,m.white,.235,.731,.03,.14,.018,.20);rod(p,m.cyan,[.195,.75,-.04],[.27,.75,.08],.009);
 }
 function station(x,z,yaw){const p=anchor('HydrationStand',x,z,yaw);box(p,m.navy,0,.21,0,.56,.42,.88);box(p,m.dark,0,.425,0,.59,.035,.90);box(p,m.rubber,0,.045,0,.58,.045,.89);mark(p,0,.24,.446,.20);}
 function serviceTable(x,z,yaw){const p=anchor('ServiceJudgeTable',x,z,yaw);box(p,m.dark,0,.73,0,.72,.035,.30);box(p,m.slate,0,.60,-.13,.68,.24,.035);for(const a of [-.32,.32]){rod(p,m.frame,[a,.02,0],[a,.71,0]);box(p,m.rubber,a,.025,0,.055,.035,.26);}box(p,m.white,0,.76,0,.24,.018,.16);}
 function kit(x,z,yaw){const p=anchor('EquipmentKit',x,z,yaw);
  const bag=mesh(p,new THREE.CapsuleGeometry(.157,.59,4,12),m.bag,0,.167,0);bag.rotation.z=Math.PI/2;bag.scale.set(1,1,.87);
  const pocket=mesh(p,new THREE.CapsuleGeometry(.080,.47,4,10),m.navy,0,.185,.111);pocket.rotation.z=Math.PI/2;pocket.scale.set(.9,1,.55);
  for(const k of [-1,1]){box(p,m.rubber,k*.225,.170,0,.044,.32,.28);rod(p,m.rubber,[k*.14,.31,0],[k*.075,.40,0],.016);}
  rod(p,m.rubber,[-.075,.40,0],[.075,.40,0],.023);rod(p,m.zip,[-.33,.315,.038],[.33,.315,.038],.009);
  for(let k of [-1,1]){rod(p,m.rubber,[.34,.16,k*.07],[.65,.19,k*.075],.019);for(let i=0;i<5;i++)rod(p,m.zip,[.49+i*.029,.20,k*.07-.009],[.5+i*.029,.20,k*.07+.009],.005);}
  mark(p,0,.186,.166,.19);
 }
 // End-court corners, outside the 6.1 x 13.4 m doubles rectangle. Do not
 // occupy the walkout portal, seated coaches, hydration actors' temporary
 // side stations, or the existing high umpire stand on +X at net centre.
 const builders={judge,desk:table,crate,cooler,kit,station,serviceTable};
 for(const [kind,...args] of ORIGINAL_COURTSIDE_LAYOUT)builders[kind](...args);
 // Combine static pieces by material into one compact mesh each, excluding
 // movable head groups. Preserve named anchor positions + tested footprints.
 root.updateMatrixWorld(true);
 // Each gaze pivot needs only its skin and hair draw calls, even with six
 // seated officials. Merge its little sculpted face components locally.
 for(const {head} of judges){
  const mats=new Map();for(const o of head.children){if(!o.isMesh)continue;const list=mats.get(o.material)||[];list.push(o);mats.set(o.material,list);}
  for(const [mat,list] of mats){if(list.length<2)continue;const p=[],n=[];
   for(const o of list){o.updateMatrix();const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrix);p.push(...g.attributes.position.array);n.push(...g.attributes.normal.array);g.dispose();o.geometry.dispose();head.remove(o);}
   const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.computeBoundingSphere();head.add(new THREE.Mesh(g,mat));
  }
 }
 root.updateMatrixWorld(true);
 const footprints=props.map(g=>{const b=new THREE.Box3().setFromObject(g);return {name:g.name,min:b.min.toArray(),max:b.max.toArray()};});
 const staticByMaterial=new Map(),parentInv=new THREE.Matrix4().copy(root.matrixWorld).invert(),transform=new THREE.Matrix4();
 root.traverse(o=>{if(!o.isMesh||o.parent?.name==='ArenaOriginalOfficialHead')return;let a=staticByMaterial.get(o.material);if(!a)staticByMaterial.set(o.material,a=[]);a.push(o);});
 for(const [material,objects] of staticByMaterial){
  const positions=[],normals=[];
  for(const o of objects){const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();transform.multiplyMatrices(parentInv,o.matrixWorld);g.applyMatrix4(transform);const p=g.getAttribute('position'),n=g.getAttribute('normal');
   positions.push(...p.array);normals.push(...n.array);g.dispose();o.geometry.dispose();o.removeFromParent();}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));g.computeBoundingSphere();const o=new THREE.Mesh(g,material);o.name='ArenaOriginalCourtsideStaticBatch';root.add(o);
 }
 function update(time=0,shuttle){if(!root.visible)return;const t=Number.isFinite(time)?time:0;for(const {head,anchor,yaw,offset} of judges){let look=0;if(shuttle&&Number.isFinite(shuttle.x)&&Number.isFinite(shuttle.z)){const dx=shuttle.x-anchor.position.x,dz=shuttle.z-anchor.position.z;const local=Math.atan2(dx,dz)-anchor.rotation.y-yaw;look=clamp(Math.atan2(Math.sin(local),Math.cos(local)),-.46,.46);}
  head.rotation.set(.045*Math.sin(t*.65+offset),look+.025*Math.sin(t*.82+offset),0);}
 }
 function dispose(){root.removeFromParent();root.traverse(o=>{o.geometry?.dispose();});for(const mat of Object.values(m))mat.dispose();}
 root.userData.footprints=footprints;
 return {root,update,dispose,footprints};
}
