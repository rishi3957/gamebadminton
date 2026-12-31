import * as THREE from '../three.module.min.js';
import {makeProceduralSurface} from './athlete-premium.mjs?v=126';

// Rest-space panels travel with the skinned garment, including during replay.
export function courtAppearance(kind, style) {
 if(!style)return '';
 if(kind==='ArenaJersey')return `
  ${style==='female'?`
  float armhole=.135+max(0.,1.42-arenaRest.y)*.35;
  if(edge>armhole&&arenaRest.y>1.15)discard;
  `:''}
  float diagonal=arenaRest.y-arenaRest.x*.69+arenaRest.z*.18;
  float slash=smoothstep(1.03,1.05,diagonal)*(1.-smoothstep(1.10,1.12,diagonal));
  float second=smoothstep(1.145,1.16,diagonal)*(1.-smoothstep(1.20,1.213,diagonal));
  float pin=(1.-smoothstep(.002,.005,abs(diagonal-1.128)));
  float panel=smoothstep(.101,.145,edge)*(1.-smoothstep(1.27,1.38,arenaRest.y));
  float accent=smoothstep(.88,.95,abs(sin((diagonal+arenaRest.z*.11)*112.)))*slash;
  vec3 base=kit*${style==='female'?'.72':'.48'};
  vec3 blue=arenaKit*${style==='female'?'1.4':'1.1'}+vec3(.008,.028,.065);
  base=mix(base,blue,slash*.75+second*.42);
  base=mix(base,vec3(.55,.72,.92),pin*.63+accent*.11);
  base=mix(base,vec3(.74,.81,.88),panel*${style==='female'?'.93':'.76'});
  float neckTip=1.413+edge*.63;
  float vTrim=(1.-smoothstep(.003,.009,abs(arenaRest.y-neckTip)))*(1.-smoothstep(.057,.077,edge))*front;
  diffuseColor.rgb=mix(base,vec3(.77,.84,.91),vTrim*.96);
  if(arenaRest.z<-.035&&all(greaterThanEqual(markUV,vec2(0.)))&&all(lessThanEqual(markUV,vec2(1.)))){
   vec4 logo=texture2D(arenaMark,markUV);
   diffuseColor.rgb=mix(diffuseColor.rgb,logo.rgb,logo.a*.92);
  }
 `;
 if(kind==='ArenaShorts')return `
  vec3 defaultShorts=vec3(${style==='female'?'.012,.025,.060':'.017,.018,.024'});
  float hemTrim=(1.-smoothstep(.002,.005,abs(abs(arenaRest.x)-.165)))*smoothstep(.64,.72,arenaRest.y);
  diffuseColor.rgb=mix(defaultShorts*(1.+weave*.09+arenaShortFold(arenaRest)*.14),cloth,arenaAppearance.a);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.67,.73,.82),hemTrim*.62);
 `;
 if(kind==='ArenaShoes')return `
  float whiteKit=1.-smoothstep(.02,.14,distance(arenaAppearance.rgb,vec3(.776,.807,.839)));
  vec3 chalk=vec3(.74,.79,.84)*(1.+arenaTextile(arenaRest)*.06);
  upper=mix(upper,chalk,max(1.-arenaAppearance.a,whiteKit));
  float heel=smoothstep(.014,.023,.021-abs(arenaRest.y-(.085+arenaRest.z*.28)));
  heel*=1.-smoothstep(.035,.105,arenaRest.z);
  upper=mix(upper,vec3(.022,.040,.092),max(heel*.86,sideDetail*.73));
  diffuseColor.rgb=mix(mix(upper,vec3(.68,.73,.80),mid*.90),vec3(.33,.22,.105),sole*.86);
 `;
 if(kind==='ArenaHair')return `
  vec3 darkHair=vec3(.024,.017,.016)*(1.+strand*.18);
  diffuseColor.rgb=mix(darkHair,diffuseColor.rgb,arenaAppearance.a);
 `;
 if(style==='female'&&(kind==='ArenaSkin'||kind==='ArenaSkinHead'||kind==='ArenaSkinPalm'))return `
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.78,.81,.86)*(1.+arenaRib(arenaRest,450.)*.08),arenaBand*.95);
 `;
 return '';
}

export function shapeCourtHair(mesh, style) {
 const kind=mesh.material.name;
 if(!(style==='male'&&kind==='ArenaRocketHead'||style==='female'&&kind==='ArenaHair'))return;
 const geometry=mesh.geometry.clone(),positions=geometry.getAttribute('position');
 for(let i=0;i<positions.count;i++){
  const x=positions.getX(i),y=positions.getY(i),z=positions.getZ(i);
  if(style==='male'){
   // Lift and sweep the existing crown above the face.
   const crown=THREE.MathUtils.smoothstep(y,1.683,1.742);
   const locks=.009*Math.sin(x*128+z*55)+.006*Math.sin(z*137-x*38);
   positions.setXYZ(i,x+crown*.013,y+crown*(.029+locks),z+crown*.012);
  }else{
   // Broaden the tied hair below the crown and curve it away from the neck.
   const tail=(1-THREE.MathUtils.smoothstep(y,1.53,1.67))*THREE.MathUtils.smoothstep(-z,.048,.118);
   positions.setXYZ(i,x*(1+.54*tail)+.016*tail,y+.025*tail,z-.020*tail);
  }
 }
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
 mesh.geometry=geometry;
}

export function fitCourtSkort(shorts) {
 const skeleton=shorts.skeleton;
 const joint=name=>skeleton.bones.findIndex(bone=>bone.name===name);
 const joints=['Hips','LeftUpperLeg','RightUpperLeg'].map(joint);
 if(joints.some(index=>index<0))return;

 // The built-in shorts are the liner. Give the outer shell room over each
 // thigh and blend it into both legs so the hem follows wide lunges.
 const liner=shorts.geometry.clone(),linerPositions=liner.getAttribute('position');
 for(let i=0;i<linerPositions.count;i++){
  const y=linerPositions.getY(i);
  const hem=1-THREE.MathUtils.smoothstep(y,.61,.88);
  linerPositions.setY(i,y+.09*hem);
 }
 liner.computeVertexNormals();
 liner.computeBoundingSphere();
 shorts.geometry=liner;

 const columns=48,positions=[],skinIndices=[],skinWeights=[],indices=[];
 const rings=[[.983,.153,.124],[.952,.161,.130],[.918,.176,.137],[.877,.187,.145],[.834,.202,.152],[.792,.215,.160],[.754,.226,.166],[.729,.231,.169]];
 for(let row=0;row<rings.length;row++){
  const [y,width,depth]=rings[row],hem=(.983-y)/(.983-.729),leg=hem*.93;
  for(let i=0;i<columns;i++){
   const theta=i*2*Math.PI/columns,x=Math.sin(theta),z=Math.cos(theta);
   const pleat=hem*(.006*Math.cos(theta*12)+.002*Math.cos(theta*24));
   const slit=hem*.041*Math.pow(Math.max(0,x),24);
   const left=THREE.MathUtils.smoothstep(x,-.48,.48);
   positions.push(x*(width+pleat),y+slit,z*(depth+pleat)-.009);
   skinIndices.push(...joints,0);
   skinWeights.push(1-leg,leg*left,leg*(1-left),0);
   if(row===0)continue;
   const a=(row-1)*columns+i,b=(row-1)*columns+(i+1)%columns;
   indices.push(a,a+columns,b,b,a+columns,b+columns);
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(skinIndices,4));
 geometry.setAttribute('skinWeight',new THREE.Float32BufferAttribute(skinWeights,4));
 geometry.setIndex(indices);
 geometry.computeVertexNormals();
 const fabric=new THREE.MeshStandardMaterial({name:'ArenaCourtSkort',color:'#142640',roughness:.85,side:THREE.DoubleSide});
 geometry.setAttribute('arenaHumanRest',geometry.getAttribute('position').clone());
 makeProceduralSurface(fabric,'shorts');
 const skirt=new THREE.SkinnedMesh(geometry,fabric);
 skirt.name='ArenaCourtSkort';
 skirt.frustumCulled=false;
 skirt.bindMode=shorts.bindMode;
 skirt.bind(skeleton,shorts.bindMatrix);
 skirt.position.copy(shorts.position);
 skirt.quaternion.copy(shorts.quaternion);
 skirt.scale.copy(shorts.scale);
 shorts.parent.add(skirt);
 return skirt;
}

export function addCourtPonytail(head) {
 const points=[[.008,.104,-.067],[.016,.119,-.101],[.031,.083,-.147],[.045,.022,-.163],[.057,-.029,-.167]];
 const curve=new THREE.CatmullRomCurve3(points.map(point=>new THREE.Vector3(...point)));
 const segments=28,sides=16;
 const geometry=new THREE.TubeGeometry(curve,segments,.030,sides);
 const vertices=geometry.getAttribute('position'),vertex=new THREE.Vector3();
 for(let row=0;row<=segments;row++){
  const t=row/segments,center=curve.getPointAt(t);
  const thickness=(.70+.48*Math.sin(t*Math.PI))*(1-.97*Math.pow(t,4));
  for(let side=0;side<=sides;side++){
   const i=row*(sides+1)+side,ridged=thickness*(1+.10*Math.cos(side*Math.PI/2+t*3.));
   vertex.fromBufferAttribute(vertices,i).sub(center).multiplyScalar(ridged).add(center);
   vertices.setXYZ(i,vertex.x,vertex.y,vertex.z);
  }
 }
 geometry.computeVertexNormals();
 const material=new THREE.MeshStandardMaterial({color:'#231c1b',roughness:.52});
 // Head-relative rest coordinates translated to the canonical scalp so
 // the ponytail receives the same moving strand detail as other hair.
 const rest=new Float32Array(vertices.count*3);
 for(let i=0;i<vertices.count;i++){rest[i*3]=vertices.getX(i);rest[i*3+1]=vertices.getY(i)+1.577;rest[i*3+2]=vertices.getZ(i)-.004;}
 geometry.setAttribute('arenaHumanRest',new THREE.BufferAttribute(rest,3));makeProceduralSurface(material,'hair');
 const tail=new THREE.Mesh(geometry,material);
 tail.name='ArenaCourtPonytail';
 head.add(tail);
 return tail;
}
