// Original venue architecture. World-space seating, roofs, suites, entrances
// and lighting fixtures are independent of the regulation playing surface.
// Geometry is static, instanced by material and confined to the off-court shell.
export const STADIUMS=Object.freeze({
 delhi:{style:'timber-hall',label:'Timber exhibition hall',rows:3,sideStart:6.45,endStart:9.3,pitch:.88,rise:.43,occupancy:.71,roof:8.6,wall:0x958777,structure:0x6c4932,seat:0x765241,fascia:0x354c4f,light:0xffe6bc,background:0x473e39,sky:0xfff6e8,ambient:.82,key:.94,fill:1.13,rim:.83,signY:4.0,boardY:5.5,backZ:-13.22},
 jakarta:{style:'championship-bowl',label:'Packed championship cauldron',rows:7,sideStart:6.8,endStart:9.1,pitch:.84,rise:.62,occupancy:.98,roof:12.2,wall:0x25191f,structure:0x56313c,seat:0x6e293c,fascia:0x5a1c2a,light:0xffd5c7,background:0x23141f,sky:0xe7f4e6,ambient:.77,key:1.04,fill:.86,rim:1.18,signY:5.72,boardY:7.0,backZ:-15.32},
 seoul:{style:'skybox-arena',label:'Multi-tier broadcast arena',rows:4,sideStart:7.05,endStart:9.4,pitch:.97,rise:.55,occupancy:.87,roof:11.7,wall:0x25364d,structure:0x5b7189,seat:0x355575,fascia:0x1b263e,light:0x9cdefe,background:0x17314a,sky:0xe8f5ff,ambient:.92,key:1.02,fill:.96,rim:1.15,signY:4.95,boardY:6.5,backZ:-14.15},
 tokyo:{style:'daylight-pavilion',label:'Daylit glass and white-steel pavilion',rows:2,sideStart:6.8,endStart:9.6,pitch:1.03,rise:.44,occupancy:.67,roof:10.8,wall:0xb3c2c6,structure:0xd2dde1,seat:0x556879,fascia:0x493f53,light:0xe8f9ff,background:0x8eafc2,sky:0xe5f9ff,ambient:1.25,key:.89,fill:1.31,rim:.72,signY:3.55,boardY:5.08,backZ:-13.3},
 alpine:{style:'lakeside-open',label:'Alpine lakeside outdoor court',rows:2,sideStart:7.2,endStart:10.0,pitch:.85,rise:.30,occupancy:.49,roof:0,wall:0x667f78,structure:0x6c7164,seat:0x728a80,fascia:0x314e4d,light:0xd7f4e7,background:0x89b7cb,sky:0xe5f7ff,ambient:1.75,key:1.05,fill:1.32,rim:.52,signY:1.72,boardY:2.80,backZ:-10.1},
 coast:{style:'coastal-boardwalk',label:'Coastal boardwalk outdoor court',rows:1,sideStart:7.1,endStart:10.1,pitch:.9,rise:.22,occupancy:.43,roof:0,wall:0xe0c39d,structure:0xc6a47d,seat:0xcdb491,fascia:0x2c7882,light:0xffeccb,background:0x8ed0e4,sky:0xeaf9ff,ambient:1.65,key:.99,fill:1.28,rim:.62,signY:1.56,boardY:2.7,backZ:-10.3}
});
const rng=n=>{let s=n>>>0;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);};
export function buildStadium(THREE,id,{signTexture,boardTexture,atlasMaterial}={}){
 const p=STADIUMS[id];if(!p)throw Error('Unknown venue');
 const groups=Array.from({length:4},()=>new THREE.Group());groups.forEach((g,i)=>g.name=`Venue:${id}:${['west','east','end','roof'][i]}`);
 const [west,east,end,roof]=groups,ownedMaterials=new Set(),ownedGeometry=new Set(),batches=new Map(),portraits=[],figures=[];
 const makeMat=(color,basic=false)=>{const m=basic?new THREE.MeshBasicMaterial({color,toneMapped:false}):new THREE.MeshLambertMaterial({color});ownedMaterials.add(m);return m;};
 const wall=makeMat(p.wall),frame=makeMat(p.structure),seat=makeMat(p.seat),fascia=makeMat(p.fascia),dark=makeMat(0x101922),tread=makeMat(id==='tokyo'?0x82939e:0x52606b),lamp=makeMat(p.light,true),accent=makeMat(id==='delhi'?0xf4bc70:id==='jakarta'?0xf15a73:id==='seoul'?0x65c7ff:id==='alpine'?0xb8dba7:id==='coast'?0xffd3a3:0xe1a1ab,true),glass=makeMat(id==='tokyo'?0x9dc9df:0x4c7da4,true),white=makeMat(0xb9c5ca);
 const shapeBatches=new Map();const cube=new THREE.BoxGeometry(1,1,1);ownedGeometry.add(cube);const obj=new THREE.Object3D(),a=new THREE.Vector3(),b=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),col=new THREE.Color();
 const add=(g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0,tint)=>{let byMat=batches.get(g);if(!byMat)batches.set(g,byMat=new Map());let arr=byMat.get(m);if(!arr)byMat.set(m,arr=[]);obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix();arr.push({matrix:obj.matrix.clone(),tint});};
 const beam=(g,m,x1,y1,z1,x2,y2,z2,w,d=w)=>{let byMat=batches.get(g);if(!byMat)batches.set(g,byMat=new Map());let arr=byMat.get(m);if(!arr)byMat.set(m,arr=[]);a.set(x1,y1,z1);b.set(x2,y2,z2);obj.position.copy(a).add(b).multiplyScalar(.5);b.sub(a);obj.quaternion.setFromUnitVectors(up,b.clone().normalize());obj.scale.set(w,b.length(),d);obj.updateMatrix();arr.push({matrix:obj.matrix.clone()});};
 const random=rng(124+Object.keys(STADIUMS).indexOf(id)*99);let seats=0,people=0;
 // Each stand block has its own depth, inclination, capacity and sightline.
 // The portrait atlas is the game's existing original art, not an external asset.
 function stand(shell,x,z,yaw,width,rows,base=0,step=p.pitch,rise=p.rise){
  const g=new THREE.Group();g.position.set(x,base,z);g.rotation.y=yaw;shell.add(g);const pts=[],uv=[],colors=[],indices=[],peopleHere=[];
  const n=Math.max(3,Math.floor(width/.71));
  for(let r=0;r<rows;r++){
   const depth=(r+.5)*step,top=.30+r*rise;
   add(g,tread,0,top/2,-depth,width,top,step*.99);add(g,frame,0,top-.045,-depth+step*.48,width,.09,.05);
   for(let i=0;i<n;i++){
    if(n>8&&(i===Math.floor(n/2)||i===1&&r%3===0))continue;
    const u=(i-(n-1)/2)*.71;
    add(g,seat,u,top+.18,-depth,.57,.13,.50,0,0,0,random()>.7?0xc8d4d7:0xffffff);add(g,seat,u,top+.43,-depth-.21,.57,.43,.10,-.12);seats++;
    if(random()>p.occupancy)continue;people++;const h=.93+random()*.13,w=.70*h,cz=-depth+.19,k=Math.floor(random()*16),cx=u;
    const l=Math.floor(pts.length/3);for(const [xx,yy] of [[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]])pts.push(cx+xx,top+.035+yy,cz);
    const u0=k%4/4+.002,u1=u0+.246,v0=1-(Math.floor(k/4)+1)/4+.002,v1=v0+.246;uv.push(u0,v0,u1,v0,u1,v1,u0,v1);indices.push(l,l+1,l+2,l,l+2,l+3);
    const shade=(id==='jakarta'?.73:.94)-r*.025;for(let j=0;j<4;j++)colors.push(shade,shade,shade);
    peopleHere.push([cx,top,cz,k]);
   }
  }
  add(g,fascia,0,.19,.048,width,.38,.12);add(g,accent,0,.40,.105,width,.025,.025);
  for(let u=-width/2+.25;u<width/2;u+=1.8)add(g,frame,u,.65,.04,.045,.54,.046);add(g,frame,0,.92,.04,width,.045,.055);
  if(atlasMaterial&&pts.length){const geo=new THREE.BufferGeometry();ownedGeometry.add(geo);geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeBoundingSphere();const m=new THREE.Mesh(geo,atlasMaterial);g.add(m);portraits.push(m);}
  if(peopleHere.length){const torso=makeMat(0xffffff),skin=makeMat(0xffffff);const shirts=[0x47697d,0x954f52,0xa7a77b,0x568179,0xc1c6c5,0x576289];for(const [cx,top,z,k] of peopleHere){add(g,torso,cx,top+.62,z-.07,.30,.43,.22,0,0,0,shirts[k%shirts.length]);add(g,skin,cx,top+.95,z-.035,.16,.19,.16,0,0,0,[0xc29070,0xa97555,0xe1b99c,0x78513d][k%4]);}figures.push({g,materials:[torso,skin]});}
  return g;
 }
 function display(g,x,y,z,w,h,texture){add(g,dark,x,y,z-.07,w+.25,h+.19,.15);if(!texture)return;const mat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});ownedMaterials.add(mat);const geo=new THREE.PlaneGeometry(w,h);ownedGeometry.add(geo);const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z+.02);g.add(m);return m;}
 function opening(g,x,y,z,w,h){add(g,dark,x,y+h/2,z,w,h,.16);for(const s of [-1,1])add(g,frame,x+s*(w/2+.08),y+h/2,z+.13,.17,h+.22,.2);add(g,frame,x,y+h+.11,z+.13,w+.36,.22,.2);add(g,accent,x,y+h+.23,z+.23,w+.18,.035,.035);}
 // Side & rear stands differ physically: shallow hall, steep end-filled bowl,
 // twin terraces with suites, or scattered courtside pavilion blocks.
 for(const [s,g] of [[-1,west],[1,east]]){
  const x=s*p.sideStart,yaw=-s*Math.PI/2;
  if(id==='delhi'){for(const z of [-4.9,4.9])stand(g,x,z,yaw,8.2,p.rows);}
  if(id==='jakarta'){stand(g,x,0,yaw,18.8,p.rows);}
  if(id==='seoul'){stand(g,x,0,yaw,17.8,p.rows);stand(g,x+s*2.90,0,yaw,20.0,3,4.8,.85,.48);}
  if(id==='tokyo'){for(const z of [-6.0,0,6.0])stand(g,x,z,yaw,4.7,p.rows);}
 }
 if(id==='delhi'){
  for(const x of [-6.2,6.2])stand(end,x,-p.endStart,0,8,3);opening(end,0,0,p.backZ+.19,3.8,2.65);
  add(end,wall,0,4.2,p.backZ,25,8.4,.26);
  for(let x=-11.8;x<12;x+=.56)if(Math.abs(x)>5.3)add(end,frame,x,5.6,p.backZ+.21,.13,4.5,.14);
  for(const [s,g] of [[-1,west],[1,east]]){add(g,wall,s*10.2,4.25,0,.3,8.5,28);for(let z=-12;z<=12;z+=2.4){add(g,frame,s*9.99,4.1,z,.23,8.2,.22);add(g,glass,s*9.94,6.5,z+.9,.065,2.1,1.38);add(g,frame,s*9.86,6.5,z+.9,.08,.095,1.38);}}
  // Repeating laminated timber arches with shallow vaulted ceiling.
  for(let z=-12;z<=12;z+=3.1){for(let j=0;j<8;j++){const x=-10+j*2.5,xx=x+2.5,y=7.6+2.1*(1-(x/10)**2),yy=7.6+2.1*(1-(xx/10)**2);beam(roof,frame,x,y,z,xx,yy,z,.20,.34);}for(const s of [-1,1])add(roof,lamp,s*4.8,8.65,z,1.45,.055,.35);}
  add(roof,wall,0,10.0,0,22,.25,28);
 }else if(id==='jakarta'){
  for(const x of [-6.15,6.15])stand(end,x,-p.endStart,0,9.0,p.rows);opening(end,0,0,-10.4,3.0,2.6);add(end,fascia,0,3.02,-10.36,3.42,.55,.16);add(end,accent,0,3.29,-10.24,3.42,.055,.035);add(end,wall,0,6.0,p.backZ-.24,28,12,.32);
  for(const s of [-1,1]){const g=s<0?west:east;add(g,wall,s*13.1,6.1,0,.36,12.2,33);for(let z=-11.0;z<=11;z+=4.4){add(g,frame,s*12.85,7.7,z,.28,8.3,.31);add(g,accent,s*12.61,6.95,z,.07,.13,3.4);add(g,fascia,s*11.9,9.0,z,.10,2.1,1.65);add(g,lamp,s*11.78,9.1,z,.035,.18,1.24);}}
  // Arena rig: exposed deep triangular steel trusses and stacked floodlight banks.
  for(let z=-13;z<=13;z+=4.4){beam(roof,frame,-13,10,z,13,10,z,.22,.24);beam(roof,frame,-13,12,z,13,12,z,.22,.24);for(let j=0;j<8;j++)beam(roof,frame,-13+j*3.25,j%2?12:10,z,-13+(j+1)*3.25,j%2?10:12,z,.13,.16);for(const s of [-1,1])for(let k=0;k<4;k++)add(roof,lamp,s*(3.6+k*.42),9.85,z,.34,.12,.55);}
  for(let i=0;i<10;i++){const x=-10.8+i*2.4;add(end,fascia,x,8.75,p.backZ+.12,1.5,.88,.07);add(end,white,x,8.92,p.backZ+.17,1.5,.28,.035);add(end,accent,x,8.57,p.backZ+.17,1.5,.25,.035);}
  for(const s of [-1,1]){add(end,accent,s*10,5.9,p.backZ+.10,2.3,.095,.07);add(end,fascia,s*10,7.0,p.backZ+.10,2.35,2.1,.16);add(end,lamp,s*10,7.83,p.backZ+.21,1.95,.09,.035);}
 }else if(id==='seoul'){
  stand(end,0,-p.endStart,0,21,4);stand(end,0,-p.endStart-3.0,0,23,3,5.1,.78,.48);
  add(end,wall,0,5.8,p.backZ-.75,27,11.6,.3);
  for(const [s,g] of [[-1,west],[1,east]]){
   add(g,wall,s*13.3,5.8,0,.30,11.6,30);add(g,fascia,s*10.55,3.6,0,1.55,1.30,24);add(g,accent,s*9.75,4.26,0,.055,.11,24);
   for(let z=-10;z<=10;z+=2.55){add(g,glass,s*9.75,3.70,z,.045,.78,2.28);add(g,frame,s*9.71,3.72,z+1.22,.1,.94,.10);add(g,white,s*9.72,3.2,z,.15,.11,2.3);}
  }
  // Rear hospitality skyboxes and illuminated split-level broadcast fascia.
  add(end,fascia,0,3.55,-12.65,24,1.32,.40);add(end,accent,0,4.22,-12.40,24,.065,.045);
  for(let x=-10;x<=10;x+=2.4){add(end,glass,x,3.63,-12.40,2.05,.76,.04);add(end,frame,x+1.10,3.64,-12.37,.12,.98,.07);}
  for(const s of [-1,1]){add(end,dark,s*8.2,6.55,p.backZ+.3,4.4,1.0,.24);add(end,accent,s*8.2,6.99,p.backZ+.48,4.35,.055,.04);}
  // Suspended segmented LED light ring, above actual playable volume.
  for(let i=0;i<20;i++){const t=i*Math.PI/10,u=(i+1)*Math.PI/10;beam(roof,frame,9.5*Math.cos(t),9.4,12*Math.sin(t),9.5*Math.cos(u),9.4,12*Math.sin(u),.30,.45);beam(roof,lamp,9.5*Math.cos(t),9.16,12*Math.sin(t),9.5*Math.cos(u),9.16,12*Math.sin(u),.085,.21);}
  for(let z=-10;z<=10;z+=5)beam(roof,frame,-12.5,11,z,12.5,11,z,.17,.17);
 }else if(id==='tokyo'){
  // Open daylight clerestory: atrium panels, diagonal structural white-steel
  // braces and a deep central portal. Faux sky glass needs no reflection pass.
  for(const x of [-6.4,6.4])stand(end,x,-p.endStart,0,7.7,2);
  add(end,wall,0,4.5,p.backZ-.23,26,9,.25);opening(end,0,0,p.backZ+.05,5.0,2.75);
  for(let x=-10.8;x<=10.8;x+=2.4){add(end,glass,x,6.85,p.backZ+.02,2.24,3.3,.07);add(end,frame,x+1.12,6.85,p.backZ+.11,.15,3.5,.14);beam(end,frame,x-1.06,5.25,p.backZ+.16,x+1.06,8.45,p.backZ+.16,.12);}
  for(const [s,g] of [[-1,west],[1,east]]){
   add(g,wall,s*10.1,4.6,0,.3,9.2,29);for(let z=-12;z<=12;z+=2.8){add(g,glass,s*9.9,6.0,z,.06,5.3,2.55);add(g,frame,s*9.81,4.7,z+1.29,.14,8.95,.16);beam(g,frame,s*9.78,3.35,z-1.26,s*9.78,8.60,z+1.26,.12);}
  }
  for(let z=-12;z<=12;z+=3.0){beam(roof,frame,-10,8.8,z,0,11.1,z,.22,.26);beam(roof,frame,0,11.1,z,10,8.8,z,.22,.26);beam(roof,frame,-10,8.6,z,10,8.6,z,.12,.14);for(const s of [-1,1]){add(roof,lamp,s*3.3,8.49,z,.8,.065,1.05);add(roof,glass,s*5,9.96,z+1.45,10,.07,2.65,0,0,-s*.226);}}
 }

 if(id==='alpine'||id==='coast'){
  // No enclosed arena shell or roof. World-space deck rails, shore, water
  // and original scenery create a recognizably outdoor court.
  const alpine=id==='alpine',sand=makeMat(alpine?0x778b73:0xe0bd8b),water=makeMat(alpine?0x5b9fae:0x349fba,true),distantWater=makeMat(alpine?0x73aeb8:0x77c9d9,true),trunk=makeMat(0x6c5140),leaf=makeMat(alpine?0x355f53:0x397955),leafLight=makeMat(alpine?0x59806b:0x618f54);
  function shape(g,geometry,mat,x,y,z,sx=1,sy=1,sz=1,ry=0){ownedGeometry.add(geometry);let byGeo=shapeBatches.get(g);if(!byGeo)shapeBatches.set(g,byGeo=new Map());let byMat=byGeo.get(geometry);if(!byMat)byGeo.set(geometry,byMat=new Map());let list=byMat.get(mat);if(!list)byMat.set(mat,list=[]);obj.position.set(x,y,z);obj.scale.set(sx,sy,sz);obj.rotation.set(0,ry,0);obj.updateMatrix();list.push(obj.matrix.clone());}
  add(end,sand,0,-.26,-20,46,.20,12);add(end,water,0,-.40,-33,75,.13,29);add(end,distantWater,0,-.36,-48,92,.10,10);
  for(let i=0;i<20;i++){const z=-24-random()*22;add(end,distantWater,(random()-.5)*47,-.305,z,1.8+random()*4,.010,.04+random()*.09);}
  for(const [s,g] of [[-1,west],[1,east]]){
   add(g,sand,s*17.8,-.25,0,10,.18,39);
   for(const z of [-5.3,5.3])stand(g,s*p.sideStart,z,-s*Math.PI/2,6.1,p.rows);
   // Open railing is well past coaching chairs and serving bounds.
   for(let z=-13;z<=13;z+=2.0)add(g,frame,s*11.6,.52,z,.09,1.04,.09);
   add(g,frame,s*11.6,1.02,0,.08,.08,26);add(g,frame,s*11.6,.52,0,.06,.06,26);
  }
  for(const x of [-7.0,7.0])stand(end,x,-p.endStart,0,5.8,p.rows);
  for(let x=-12;x<=12;x+=2.0)add(end,frame,x,.55,-13.0,.075,1.1,.075);
  add(end,frame,0,1.07,-13.0,24,.08,.08);add(end,frame,0,.55,-13.0,24,.06,.06);
  if(alpine){
   // Layered asymmetric ridgelines, with faceted rock and pale high ridges.
   function ridge(seed,far){const rr=rng(seed),vertices=[],indices=[],colors=[],cols=35,rows=5;
    for(let z=0;z<=rows;z++)for(let x=0;x<=cols;x++){const u=x/cols,zz=z/rows,peak=3.4+Math.abs(Math.sin(x*.52+seed))*4.6+rr()*1.8+2.1*Math.sin(x*.28+1);
     const hy=Math.max(.1,peak*Math.sin(zz*Math.PI)*(.65+.35*rr()));vertices.push(-37+74*u,hy,-29-far*8-13*zz);
     const c=new THREE.Color(far?0x7595a0:hy>6.5?0xc0d4d7:hy>3.7?0x64858b:0x466c72);c.multiplyScalar(.86+rr()*.25);colors.push(c.r,c.g,c.b);}
    for(let z=0;z<rows;z++)for(let x=0;x<cols;x++){const n=z*(cols+1)+x;indices.push(n,n+cols+1,n+1,n+1,n+cols+1,n+cols+2);}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();const mat=makeMat(0xffffff,true);mat.vertexColors=true;mat.side=THREE.DoubleSide;shape(end,geo,mat,0,far?1.7:0,0);
   }ridge(137,1);ridge(31,0);

   // Trees along the shore and both landscaped sides. Geometry ownership
   // is local to the venue, so switching back releases all resources.
   const cone=new THREE.ConeGeometry(1,1,9),cylinder=new THREE.CylinderGeometry(1,1,1,6);ownedGeometry.add(cone);ownedGeometry.add(cylinder);
   function pine(g,x,z,h){shape(g,cylinder,trunk,x,h*.21,z,.045*h,h*.42,.042*h);for(let i=0;i<4;i++){const radius=h*(.24-i*.041);shape(g,cone,i===3?leafLight:leaf,x,h*(.38+i*.155),z,radius,h*.43,radius,i*.6);}}
   for(let i=0;i<18;i++)pine(end,-17+i*2.0,-18-random()*3,2.4+random()*2.3);
   for(const [side,g] of [[-1,west],[1,east]])for(let i=0;i<7;i++)pine(g,side*(13.0+random()*2),-12+i*4.2,2.8+random()*2.8);
  }else{
   const palmLeaf=new THREE.BufferGeometry(),leafPoints=[],leafIndices=[];for(let i=0;i<=8;i++){const u=i/8,z=u*2.40,y=.47*Math.sin(Math.PI*u)-.53*u*u,w=.24*Math.sin(Math.PI*u);leafPoints.push(-w,y-.14*Math.sin(Math.PI*u),z,0,y,z,w,y-.14*Math.sin(Math.PI*u),z);if(i){const j=(i-1)*3;leafIndices.push(j,j+3,j+1,j+1,j+3,j+4,j+1,j+4,j+2,j+2,j+4,j+5);}}palmLeaf.setAttribute('position',new THREE.Float32BufferAttribute(leafPoints,3));palmLeaf.setIndex(leafIndices);palmLeaf.computeVertexNormals();ownedGeometry.add(palmLeaf);leaf.side=THREE.DoubleSide;leafLight.side=THREE.DoubleSide;
   const canopy=new THREE.ConeGeometry(1,1,8);ownedGeometry.add(canopy);const umbrella=[0xe2f1e9,0xe89b70,0x4d94a8].map(c=>makeMat(c,true));
   function palm(g,x,z,h){beam(g,trunk,x,0,z,x+.32,h,z+.24,.15,.17);for(let j=0;j<7;j++)shape(g,palmLeaf,j%2?leaf:leafLight,x+.32,h,z+.24,1,1,1,j*Math.PI*2/7);}
   for(const [s,g] of [[-1,west],[1,east]]){for(const z of [-10,1,10])palm(g,s*12.9,z,3.6+random()*1.4);for(const z of [-6,6]){beam(g,frame,s*10,0,z,s*10,2.25,z,.06);shape(g,canopy,umbrella[Math.floor(random()*3)],s*10,2.32,z,1.5,.47,1.5);}}
   palm(end,-11.7,-15.5,4.7);palm(end,11.7,-15.5,4.2);
   for(const x of [-9.1,9.1]){beam(end,frame,x,0,-12.9,x,2.25,-12.9,.06);shape(end,canopy,umbrella[x<0?1:2],x,2.32,-12.9,1.45,.48,1.45);}
  }
 }
 const screenZ=id==='seoul'?-12.28:p.backZ+.24;
 if(id==='alpine'||id==='coast')for(const x of [-1.60,1.60])add(end,frame,x,1.58,screenZ-.07,.085,3.16,.10);
 display(end,0,id==='seoul'?3.65:p.signY,screenZ,id==='jakarta'?10.4:(id==='alpine'||id==='coast')?4.6:8.9,(id==='alpine'||id==='coast')?.48:1.04,signTexture);
 const scoreboard=display(end,0,id==='seoul'?6.85:p.boardY,screenZ+.02,id==='seoul'?7.6:(id==='alpine'||id==='coast')?3.5:6.1,(id==='alpine'||id==='coast')?.72:1.36,boardTexture);
 // GPU-efficient one draw per material per block (no new per-frame work).
 for(const [g,byGeo] of shapeBatches)for(const [geo,byMat] of byGeo)for(const [mat,list] of byMat){const o=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((m,i)=>o.setMatrixAt(i,m));o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();g.add(o);}
 const fallbackMeshes=[];for(const [g,materials] of batches)for(const [m,list] of materials){const o=new THREE.InstancedMesh(cube,m,list.length);let colored=false;list.forEach((e,i)=>{o.setMatrixAt(i,e.matrix);if(e.tint!==undefined){o.setColorAt(i,col.setHex(e.tint));colored=true;}});if(colored){for(let i=0;i<list.length;i++)if(list[i].tint===undefined)o.setColorAt(i,col.setHex(0xffffff));o.instanceColor.needsUpdate=true;}o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();g.add(o);if(figures.some(f=>f.g===g&&f.materials.includes(m)))fallbackMeshes.push(o);}
 function detail(photo){for(const m of portraits)m.visible=!!photo;for(const m of fallbackMeshes)m.visible=!photo;}
 detail(false);
 function dispose(){for(const g of groups)g.removeFromParent();for(const g of groups)g.traverse(o=>{if(o.isInstancedMesh)o.dispose();});for(const g of ownedGeometry)g.dispose();for(const m of ownedMaterials)m.dispose();}
 return {groups,detail,dispose,scoreboard,stats:{style:p.style,seats,people,roof:p.roof,rows:p.rows,architecture:groups.reduce((n,g)=>{g.traverse(o=>{if(o.isInstancedMesh)n+=o.count;});return n;},0)}};
}
