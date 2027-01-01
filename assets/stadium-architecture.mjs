// Original venue architecture. World-space seating, roofs, suites, entrances
// and lighting fixtures are independent of the regulation playing surface.
// Geometry is static, instanced by material and confined to the off-court shell.
export const STADIUMS=Object.freeze({
 delhi:{style:'grand-ring-arena',label:'Grand ring tournament arena',rows:5,sideStart:6.75,endStart:9.25,pitch:.83,rise:.47,occupancy:.96,roof:12.8,wall:0x252323,structure:0x49525a,seat:0x343637,fascia:0x182a3b,light:0xffe7bb,background:0x18222c,sky:0xffefde,ambient:.91,key:1.04,fill:.91,rim:1.14,signY:3.4,boardY:5.10,backZ:-16.45},
 jakarta:{style:'championship-bowl',label:'Packed championship cauldron',rows:7,sideStart:6.8,endStart:9.1,pitch:.84,rise:.62,occupancy:.98,roof:12.2,wall:0x25191f,structure:0x56313c,seat:0x6e293c,fascia:0x5a1c2a,light:0xffd5c7,background:0x23141f,sky:0xe7f4e6,ambient:.77,key:1.04,fill:.86,rim:1.18,signY:5.72,boardY:7.0,backZ:-15.32},
 seoul:{style:'skybox-arena',label:'Multi-tier broadcast arena',rows:4,sideStart:7.05,endStart:9.4,pitch:.97,rise:.55,occupancy:.87,roof:11.7,wall:0x25364d,structure:0x5b7189,seat:0x355575,fascia:0x1b263e,light:0x9cdefe,background:0x17314a,sky:0xe8f5ff,ambient:.92,key:1.02,fill:.96,rim:1.15,signY:4.95,boardY:6.5,backZ:-14.15},
 tokyo:{style:'japan-championship-dome',label:'Japanese championship dome',rows:6,sideStart:6.8,endStart:9.35,pitch:.82,rise:.56,occupancy:.97,roof:13.2,wall:0x222a37,structure:0x596779,seat:0x27364e,fascia:0x381d32,light:0xeaf6ff,background:0x182334,sky:0xe5f2ff,ambient:.86,key:1.04,fill:.94,rim:1.20,signY:3.16,boardY:5.65,backZ:-16.05},
 malaysia:{style:'tropical-fan-vault',label:'Kuala Lumpur vaulted championship hall',rows:6,sideStart:6.8,endStart:9.3,pitch:.83,rise:.56,occupancy:.96,roof:13.8,wall:0x183c3d,structure:0x78978e,seat:0x376c5d,fascia:0x15504a,light:0xffe4aa,background:0x193a38,sky:0xf2f9e8,ambient:.94,key:1.04,fill:1.02,rim:1.12,signY:4.5,boardY:6.0,backZ:-15.8},
 birmingham:{style:'brick-barrel-hall',label:'British brick and steel barrel arena',rows:5,sideStart:6.9,endStart:9.4,pitch:.93,rise:.56,occupancy:.9,roof:12.6,wall:0x51423e,structure:0x9babae,seat:0x55334b,fascia:0x253247,light:0xe1edfb,background:0x292e38,sky:0xf2f0ff,ambient:.98,key:1.05,fill:.99,rim:1.10,signY:4.2,boardY:5.7,backZ:-15.7},
 copenhagen:{style:'nordic-timber-hall',label:'Nordic timber and clerestory hall',rows:4,sideStart:7.05,endStart:9.45,pitch:.95,rise:.50,occupancy:.86,roof:11.8,wall:0x45565b,structure:0xb89b75,seat:0x4d6374,fascia:0x273d46,light:0xf8efe0,background:0x40545d,sky:0xe7f4ff,ambient:1.04,key:1.04,fill:1.12,rim:.98,signY:3.5,boardY:5.0,backZ:-13.7},
 hangzhou:{style:'lotus-petal-arena',label:'Lotus-inspired championship pavilion',rows:6,sideStart:6.9,endStart:9.35,pitch:.83,rise:.55,occupancy:.96,roof:13.5,wall:0x352b42,structure:0xc1b7c9,seat:0x584765,fascia:0x4a305b,light:0xf1e9ff,background:0x282338,sky:0xf2e6ff,ambient:.95,key:1.05,fill:.97,rim:1.18,signY:4.3,boardY:5.8,backZ:-15.7},
 alpine:{style:'lakeside-open',label:'Alpine lakeside outdoor court',rows:2,sideStart:7.2,endStart:10.0,pitch:.85,rise:.30,occupancy:.49,roof:0,wall:0x667f78,structure:0x6c7164,seat:0x728a80,fascia:0x314e4d,light:0xd7f4e7,background:0x89b7cb,sky:0xe5f7ff,ambient:1.75,key:1.05,fill:1.32,rim:.52,signY:1.72,boardY:2.80,backZ:-10.1},
 coast:{style:'coastal-boardwalk',label:'Coastal boardwalk outdoor court',rows:1,sideStart:7.1,endStart:10.1,pitch:.9,rise:.22,occupancy:.43,roof:0,wall:0xe0c39d,structure:0xc6a47d,seat:0xcdb491,fascia:0x2c7882,light:0xffeccb,background:0x8ed0e4,sky:0xeaf9ff,ambient:1.65,key:.99,fill:1.28,rim:.62,signY:1.56,boardY:2.7,backZ:-10.3}
});
const rng=n=>{let s=n>>>0;return()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296);};
export function buildStadium(THREE,id,{signTexture,boardTexture,atlasMaterial}={}){
 const p=STADIUMS[id];if(!p)throw Error('Unknown venue');
 const groups=Array.from({length:4},()=>new THREE.Group());groups.forEach((g,i)=>g.name=`Venue:${id}:${['west','east','end','roof'][i]}`);
 const [west,east,end,roof]=groups,ownedMaterials=new Set(),ownedGeometry=new Set(),ownedTextures=new Set(),batches=new Map(),portraits=[],crowdFull=[],crowdLow=[];
 const newVenue=['malaysia','birmingham','copenhagen','hangzhou'].includes(id),premiumVenue=id==='delhi'||id==='tokyo'||newVenue;
 const makeMat=(color,basic=false)=>{const m=basic?new THREE.MeshBasicMaterial({color,toneMapped:false}):new THREE.MeshLambertMaterial({color});ownedMaterials.add(m);return m;};
 const wall=makeMat(p.wall),frame=makeMat(p.structure),seat=makeMat(p.seat),fascia=makeMat(p.fascia),dark=makeMat(0x101922),tread=makeMat(id==='tokyo'?0x485361:id==='delhi'?0x514f4d:0x52606b),lamp=makeMat(p.light,true),accent=makeMat(id==='delhi'?0xf1b75d:id==='jakarta'?0xf15a73:id==='seoul'?0x65c7ff:id==='alpine'?0xb8dba7:id==='coast'?0xffd3a3:id==='malaysia'?0xffd271:id==='birmingham'?0x87b9ef:id==='copenhagen'?0xe7b98b:id==='hangzhou'?0xdda2ff:0xf15b66,true),glass=makeMat(id==='tokyo'?0x9dc9df:0x4c7da4,true),white=makeMat(0xb9c5ca);
 const shapeBatches=new Map();const cube=new THREE.BoxGeometry(1,1,1);ownedGeometry.add(cube);const obj=new THREE.Object3D(),a=new THREE.Vector3(),b=new THREE.Vector3(),up=new THREE.Vector3(0,1,0),col=new THREE.Color();
 const add=(g,m,x,y,z,w,h,d,rx=0,ry=0,rz=0,tint)=>{let byMat=batches.get(g);if(!byMat)batches.set(g,byMat=new Map());let arr=byMat.get(m);if(!arr)byMat.set(m,arr=[]);obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);obj.scale.set(w,h,d);obj.updateMatrix();arr.push({matrix:obj.matrix.clone(),tint});};
 const beam=(g,m,x1,y1,z1,x2,y2,z2,w,d=w)=>{let byMat=batches.get(g);if(!byMat)batches.set(g,byMat=new Map());let arr=byMat.get(m);if(!arr)byMat.set(m,arr=[]);a.set(x1,y1,z1);b.set(x2,y2,z2);obj.position.copy(a).add(b).multiplyScalar(.5);b.sub(a);obj.quaternion.setFromUnitVectors(up,b.clone().normalize());obj.scale.set(w,b.length(),d);obj.updateMatrix();arr.push({matrix:obj.matrix.clone()});};
 const random=rng(124+(['delhi','jakarta','seoul','tokyo','alpine','coast','malaysia','birmingham','copenhagen','hangzhou'].indexOf(id))*99);let seats=0,people=0,portraitPeople=0;
 // Identical spectator sprite atlas, skin/clothing palette, dimensions and
 // angular facing convention to the original Centre Court crowd. Each quad
 // belongs to one physical chair; no opaque strip across multiple people.
 const shirts=[0x526c80,0x9e4b48,0x52796e,0xc0a06e,0x54657e,0x796d89,0xd1d4d1,0x3a505e,0x7b934f,0x884f55,0x40566f,0x8d765c];
 const skins=[0xc99372,0xa47757,0xe0b89a,0x84583f,0xb58d70,0x694938],hairs=[0x2c2727,0x4b352b,0x352c23,0x66605a,0x191b22];
 const crowdMat=makeMat(0xffffff);crowdMat.vertexColors=true;crowdMat.name='ArenaSeatedSpectatorFallback';
 function portraitBatch(g,peopleHere,x,z,yaw,seed){
  if(!atlasMaterial||!peopleHere.length)return;
  const pts=[],uv=[],colors=[],indices=[],a=Math.cos(yaw),b=Math.sin(yaw),cx=a*(-x)-b*(11-z),cz=b*(-x)+a*(11-z);
  for(const e of peopleHere){
   const h=1.11*(.94+(e.q%11)*.011),w=h*.75,base=e.top-.025,centerZ=-e.depth+.18;
   const turn=Math.max(-.50,Math.min(.50,Math.atan2(cx-e.u,cz-centerZ))),c=Math.cos(turn),s=Math.sin(turn),n=pts.length/3;
   let hash=Math.imul(e.id+1,0x9e3779b1)^Math.imul(seed,0x85ebca6b);hash=Math.imul(hash^(hash>>>16),0x7feb352d);hash=Math.imul(hash^(hash>>>15),0x846ca68b);hash^=hash>>>16;
   const k=hash&15,col=k%4,row=Math.floor(k/4),u0=col/4+.002,u1=(col+1)/4-.002,v0=1-(row+1)/4+.002,v1=1-row/4-.002;
   for(const [xx,yy] of [[-w/2,0],[w/2,0],[w/2,h],[-w/2,h]])pts.push(e.u+xx*c,base+yy,centerZ-xx*s);
   if(hash&16)uv.push(u1,v0,u0,v0,u0,v1,u1,v1);else uv.push(u0,v0,u1,v0,u1,v1,u0,v1);
   const shade=Math.max(.55,.94-e.r*.061)*(.92+.08*(e.q%5)/4);for(let j=0;j<4;j++){const lower=j<2?.82:1;colors.push(shade*lower,shade*lower,Math.min(1,shade*lower*1.04));}
   indices.push(n,n+1,n+2,n,n+2,n+3);
  }
  const geo=new THREE.BufferGeometry();ownedGeometry.add(geo);geo.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeBoundingSphere();const m=new THREE.Mesh(geo,atlasMaterial);m.name='ArenaIndividualSpectatorPortraits';g.add(m);portraits.push(m);portraitPeople+=peopleHere.length;
 }
 // Static geometry fallback, with genuine seated bodies, knees and forearms
 // rather than blocks. Per-vertex colors bake all spectators in each stand
 // into a single visible draw per LOD; no animation or shadows added.
 function seatedBatch(g,peopleHere,seed,low){
  if(!peopleHere.length)return;
  const people=peopleHere.map(e=>({...e,slant:(e.q%9-4)*.018,ht:.94+(e.q%11)*.011,turn:(e.q%13-6)*.028,shirt:shirts[(e.id*7+seed)%shirts.length],skin:skins[(e.id*3+e.q)%skins.length],hair:hairs[(e.id+e.q)%hairs.length]}));
  const legs=people.flatMap(e=>[-1,1].map(k=>({...e,k}))),arms=legs;
  const poses={
   head:(e,o)=>{o.position.set(e.u+e.slant,e.top+e.ht+.05,-e.depth+.015);o.rotation.y=e.turn;o.scale.set(.91,1.16,.91);},
   torso:(e,o)=>{o.position.set(e.u+e.slant*.4,e.top+e.ht-.23,-e.depth-.035);o.rotation.set(-.10,e.turn,e.slant);o.scale.set(1,.98+(e.q%5)*.02,.88);},
   hair:(e,o)=>{o.position.set(e.u+e.slant,e.top+e.ht+.115,-e.depth-.017);o.rotation.y=e.turn;o.scale.set(.95,.68,.96);},
   arm:(e,o)=>{o.position.set(e.u+e.k*.175+e.slant*.2,e.top+e.ht-.29,-e.depth+.06);o.rotation.set(-.80,e.turn,e.k*.24);},
   forearm:(e,o)=>{o.position.set(e.u+e.k*.145,e.top+e.ht-.365,-e.depth+.19);o.rotation.set(-1.32,e.turn,-e.k*.15);},
   thigh:(e,o)=>{o.position.set(e.u+e.k*.082,e.top+.36,-e.depth+.17);o.rotation.x=Math.PI/2;},
   shin:(e,o)=>{o.position.set(e.u+e.k*.087,e.top+.17,-e.depth+.32);o.rotation.x=-.18;},
   shoe:(e,o)=>o.position.set(e.u+e.k*.087,e.top+.045,-e.depth+.37)
  };
  const parts=[
   [new THREE.SphereGeometry(.103,low?5:8,low?3:5),people,'head','skin'],
   [new THREE.CylinderGeometry(.15,.12,.32,low?5:7),people,'torso','shirt'],
   [new THREE.SphereGeometry(.104,low?5:7,low?3:4),people,'hair','hair'],
   [low?new THREE.BoxGeometry(.13,.13,.37):new THREE.CylinderGeometry(.072,.071,.30,6),legs,'thigh',0x29343f],
   [low?new THREE.BoxGeometry(.085,.22,.085):new THREE.CylinderGeometry(.046,.055,.23,6),low?arms.filter(e=>e.r<2):arms,'arm','shirt']
  ];
  if(!low)parts.push([new THREE.CylinderGeometry(.035,.045,.19,5),arms,'forearm','skin'],[new THREE.CylinderGeometry(.053,.061,.29,6),legs,'shin',0x29343f],[new THREE.BoxGeometry(.12,.085,.22),legs,'shoe',0x9ba5a5]);
  let count=0,indexCount=0;for(const [geo,entries] of parts){count+=geo.attributes.position.count*entries.length;indexCount+=(geo.index?.count??geo.attributes.position.count)*entries.length;}
  const pts=new Float32Array(count*3),normals=new Float32Array(count*3),colors=new Float32Array(count*3),indices=new Uint32Array(indexCount),temp=new THREE.Vector3(),normalMatrix=new THREE.Matrix3(),color=new THREE.Color();let offset=0,ix=0;
  for(const [geo,entries,pose,tint] of parts){
   const ps=geo.attributes.position,ns=geo.attributes.normal,ids=geo.index;
   for(const e of entries){
    obj.position.set(0,0,0);obj.rotation.set(0,0,0);obj.scale.set(1,1,1);poses[pose](e,obj);obj.updateMatrix();normalMatrix.getNormalMatrix(obj.matrix);color.setHex(typeof tint==='string'?e[tint]:tint);
    for(let j=0;j<ps.count;j++){const dst=(offset+j)*3;temp.fromBufferAttribute(ps,j).applyMatrix4(obj.matrix).toArray(pts,dst);temp.fromBufferAttribute(ns,j).applyNormalMatrix(normalMatrix).toArray(normals,dst);color.toArray(colors,dst);}
    for(let j=0;j<(ids?.count??ps.count);j++)indices[ix++]=offset+(ids?ids.getX(j):j);offset+=ps.count;
   }
   geo.dispose();
  }
  const geo=new THREE.BufferGeometry();ownedGeometry.add(geo);geo.setAttribute('position',new THREE.BufferAttribute(pts,3));geo.setAttribute('normal',new THREE.BufferAttribute(normals,3));geo.setAttribute('color',new THREE.BufferAttribute(colors,3));geo.setIndex(new THREE.BufferAttribute(count<65536?new Uint16Array(indices):indices,1));geo.computeBoundingSphere();const m=new THREE.Mesh(geo,crowdMat);m.name=low?'ArenaSeatedSpectatorsLow':'ArenaSeatedSpectatorsFull';g.add(m);(low?crowdLow:crowdFull).push(m);
 }
 // Each stand block retains its own layout, tier, capacity and occupancy.
 function stand(shell,x,z,yaw,width,rows,base=0,step=p.pitch,rise=p.rise){
  const g=new THREE.Group();g.position.set(x,base,z);g.rotation.y=yaw;shell.add(g);const peopleHere=[];
  const n=Math.max(3,Math.floor(width/.71)),seed=(Math.round(x*37)^Math.round(z*73)^Math.round(base*101))|0;
  for(let r=0;r<rows;r++){
   const depth=(r+.5)*step,top=.30+r*rise;
   add(g,tread,0,top/2,-depth,width,top,step*.99);add(g,frame,0,top-.045,-depth+step*.48,width,.09,.05);
   if(premiumVenue){
    // Real stair nosings, stainless rails and illuminated steps are separate
    // geometry. Ranks remain separated by the physical pitch/rise of the stand.
    add(g,fascia,0,top-.085,-depth+step*.49,width,.12,.022);
    for(const u of [-width/2+.12,width/2-.12]){add(g,frame,u,top+.41,-depth,.035,.82,.04);if(r%2===0)add(g,accent,u,top+.018,-depth+step*.40,.06,.025,.19);}
   }
   for(let i=0;i<n;i++){
    if(n>8&&(i===Math.floor(n/2)||i===1&&r%3===0))continue;
    const u=(i-(n-1)/2)*.71,tint=random()>.7?0xc8d4d7:0xffffff;
    // Centre Court's thick cushion, tilted sculpted back and armrests.
    add(g,seat,u,top+.24,-depth+.04,.59,.12,.47,0,0,0,tint);add(g,seat,u,top+.315,-depth+.04,.54,.035,.41,0,0,0,tint);add(g,seat,u,top+.47,-depth-.25,.58,.44,.115,-.13);add(g,seat,u,top+.47,-depth-.18,.51,.39,.04,-.13);
    for(const k of [-1,1])add(g,frame,u+k*.315,top+.29,-depth+.025,.08,.21,.34);seats++;
    if(random()>p.occupancy)continue;people++;const q=Math.floor(random()*101);random(); // Preserve original venue RNG sequence for outdoor scenery and seating.
    peopleHere.push({u,depth,top,r,q,id:i+r*n});
   }
  }
  add(g,fascia,0,.19,.048,width,.38,.12);add(g,accent,0,.40,.105,width,.025,.025);
  for(let u=-width/2+.25;u<width/2;u+=1.8)add(g,frame,u,.65,.04,.045,.54,.046);add(g,frame,0,.92,.04,width,.045,.055);
  portraitBatch(g,peopleHere,x,z,yaw,seed);seatedBatch(g,peopleHere,seed,false);seatedBatch(g,peopleHere,seed,true);
  return g;
 }
 function display(g,x,y,z,w,h,texture){add(g,dark,x,y,z-.07,w+.25,h+.19,.15);if(!texture)return;const mat=new THREE.MeshBasicMaterial({map:texture,toneMapped:false});ownedMaterials.add(mat);const geo=new THREE.PlaneGeometry(w,h);ownedGeometry.add(geo);const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z+.02);g.add(m);return m;}
 function opening(g,x,y,z,w,h){add(g,dark,x,y+h/2,z,w,h,.16);for(const s of [-1,1])add(g,frame,x+s*(w/2+.08),y+h/2,z+.13,.17,h+.22,.2);add(g,frame,x,y+h+.11,z+.13,w+.36,.22,.2);add(g,accent,x,y+h+.23,z+.23,w+.18,.035,.035);}
 // Original event LED art: one shared repeating raster for all arena ribbons,
 // separate from the live scoreboard and the photo crowd material.
 let ribbonMaterial=null,portalMaterial=null;
 if(premiumVenue&&typeof document!=='undefined'){
  function canvasMaterial(w,h,draw){const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;draw(canvas.getContext('2d'),w,h);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;ownedTextures.add(map);const material=new THREE.MeshBasicMaterial({map,toneMapped:false,side:THREE.DoubleSide});ownedMaterials.add(material);return material;}
  const gold=id==='delhi',event={delhi:['DELHI','RIVERFRONT OPEN','#e8b96a'],tokyo:['TOKYO','PACIFIC RALLY MASTERS','#ee6471'],malaysia:['MALAYSIA','TROPICAL MASTERS','#ffd271'],birmingham:['BIRMINGHAM','HERITAGE OPEN','#87b9ef'],copenhagen:['COPENHAGEN','NORDIC INDOOR','#e7b98b'],hangzhou:['HANGZHOU','LOTUS CHAMPIONSHIP','#dda2ff']}[id],[city,title,glow]=event;
  ribbonMaterial=canvasMaterial(1024,128,(c,w,h)=>{const g=c.createLinearGradient(0,0,0,h);g.addColorStop(0,gold?'#182c3d':'#3e1429');g.addColorStop(.48,gold?'#111e2c':'#2b1425');g.addColorStop(1,'#101b26');c.fillStyle=g;c.fillRect(0,0,w,h);c.fillStyle=glow;c.fillRect(0,1,w,4);c.fillRect(0,h-6,w,3);c.textBaseline='middle';c.textAlign='center';c.font='900 47px Arial';c.fillStyle='#f4f5f4';c.fillText(city+'  •  '+title,w/2,52,w-42);c.font='700 23px Arial';c.fillStyle=glow;c.fillText('ONLYBADMINTON ARENA  /  WORLD COURT',w/2,100,w-30);for(let y=8;y<h-9;y+=4){c.fillStyle='rgba(255,255,255,.026)';c.fillRect(0,y,w,1);}});
  portalMaterial=canvasMaterial(1024,160,(c,w,h)=>{const g=c.createLinearGradient(0,0,w,h);g.addColorStop(0,gold?'#15293b':'#851c39');g.addColorStop(.5,gold?'#364b5c':'#4a182d');g.addColorStop(1,gold?'#142538':'#851c39');c.fillStyle=g;c.fillRect(0,0,w,h);c.strokeStyle=glow;c.lineWidth=7;c.strokeRect(6,6,w-12,h-12);c.fillStyle='#ffffff';c.textAlign='center';c.textBaseline='middle';c.font='900 68px Arial';c.fillText(city+'  ·  '+title,w/2,68,w-42);c.font='700 23px Arial';c.fillStyle=glow;c.fillText('PLAYER ENTRY  /  COURT 01',w/2,122);});
 }
 function ribbon(g,x,y,z,w,h,yaw=0,portal=false){const m=portal?portalMaterial:ribbonMaterial;if(!m)return;const geo=new THREE.PlaneGeometry(w,h);ownedGeometry.add(geo);const o=new THREE.Mesh(geo,m);o.position.set(x,y,z);o.rotation.y=yaw;g.add(o);}
 function portal(g,z,w,h){opening(g,0,0,z,w,h);const bronze=makeMat(id==='delhi'?0xb38b52:0xd7dbe3);for(const s of [-1,1]){add(g,fascia,s*(w/2+.28),h*.49,z+.18,.38,h+.28,.28);add(g,accent,s*(w/2+.43),h*.49,z+.34,.04,h+.19,.055);add(g,bronze,s*(w/2+.07),h*.49,z+.33,.08,h+.12,.065);}add(g,fascia,0,h+.47,z+.18,w+1.04,.50,.3);ribbon(g,0,h+.47,z+.35,w+.82,.39,0,true);}
 function fasciaBand(g,x,y,z,w,yaw=0){const depth=.24,hh=.66;add(g,fascia,x,y,z,w,hh,depth,0,yaw);const frontX=x+Math.sin(yaw)*.14,frontZ=z+Math.cos(yaw)*.14;ribbon(g,frontX,y,frontZ,w-.08,.53,yaw);add(g,accent,frontX,y+.34,frontZ,w,.035,.055,0,yaw);add(g,frame,x,y+.50,z,w,.055,.08,0,yaw);}
 // Side & rear stands differ physically: shallow hall, steep end-filled bowl,
 // twin terraces with suites, or scattered courtside pavilion blocks.
 for(const [s,g] of [[-1,west],[1,east]]){
  const x=s*p.sideStart,yaw=-s*Math.PI/2;
  if(id==='delhi'){for(const z of [-4.9,4.9])stand(g,x,z,yaw,8.6,p.rows);stand(g,s*10.65,0,yaw,19.6,4,3.6,.83,.46);}
  if(id==='jakarta'){stand(g,x,0,yaw,18.8,p.rows);}
  if(id==='seoul'){stand(g,x,0,yaw,17.8,p.rows);stand(g,x+s*2.90,0,yaw,20.0,3,4.8,.85,.48);}
  if(id==='tokyo'){stand(g,x,0,yaw,19.0,p.rows);for(const z of [-5.6,5.6])stand(g,s*12.1,z,yaw,9.8,3,4.6,.84,.52);}
  if(newVenue){for(const z of [-5.3,5.3])stand(g,x,z,yaw,9.4,p.rows);}

 }
 if(id==='delhi'){
  // A compact premium two-deck arena, noticeably different from Tokyo's
  // steep single bowl: bronze fascia, curved roof ring, split lower blocks.
  stand(end,0,-p.endStart,0,6.5,p.rows);for(const x of [-8.05,8.05])stand(end,x,-p.endStart,0,4.8,p.rows);
  stand(end,0,-13.6,0,23.0,4,3.65,.83,.46);
  add(end,wall,0,6.2,-17.25,29,12.4,.35);
  // Two side concourse entrances frame a continuous central fan bank.
  for(const x of [-4.53,4.53]){const entry=new THREE.Group();entry.position.x=x;end.add(entry);portal(entry,-10.46,1.63,1.98);}
  for(const s of [-1,1]){
   // Concrete aisle portals and illuminated stairways in the lower gap.
   for(let k=0;k<5;k++){add(end,tread,s*4.52,.17+k*.47,-9.43-k*.83,.48,.34,.76);add(end,accent,s*4.52,.35+k*.47,-9.12-k*.83,.46,.025,.035);}
   fasciaBand(end,s*7.0,3.27,-13.20,9.7);
   const g=s<0?west:east,yaw=-s*Math.PI/2;
   add(g,wall,s*14.35,6.2,0,.35,12.4,32);
   for(const z of [-5.0,5.0])fasciaBand(g,s*10.48,3.25,z,9.55,yaw);
   // Narrow pilasters and dark glazed sponsor boxes behind the upper balcony.
   for(let z=-12;z<=12;z+=3){add(g,frame,s*14.08,7.3,z,.18,7.7,.23);add(g,fascia,s*13.76,6.55,z+.8,.18,1.12,1.94);add(g,lamp,s*13.60,7.07,z+.8,.045,.07,1.69);}
  }
  // Large event centre LED, supported by the cross-venue ring, not a floating
  // screen. Scoreboard stays in the actual active match state.
  add(end,fascia,0,4.45,-13.36,7.4,2.35,.28);
  add(end,accent,0,3.28,-13.17,7.4,.055,.07);
  for(let x=-10.8;x<=10.8;x+=3.6){add(end,frame,x,8.4,-16.98,.19,6.9,.25);add(end,fascia,x,7.35,-16.76,2.9,1.2,.14);add(end,lamp,x,7.91,-16.63,2.6,.065,.055);}
  // Suspended elliptical bronze architectural ring and real light arrays.
  for(let j=0;j<28;j++){const t=j*Math.PI/14,u=(j+1)*Math.PI/14;beam(roof,frame,11.5*Math.cos(t),9.6,13.6*Math.sin(t),11.5*Math.cos(u),9.6,13.6*Math.sin(u),.24,.39);beam(roof,accent,11.45*Math.cos(t),9.36,13.55*Math.sin(t),11.45*Math.cos(u),9.36,13.55*Math.sin(u),.055,.11);}
  for(let z=-12;z<=12;z+=3.5){for(const s of [-1,1]){beam(roof,frame,s*13.9,11.6,z,s*4.0,9.6,z,.18,.23);for(let i=0;i<4;i++)add(roof,lamp,s*(4.7+i*.50),9.24,z,.39,.08,.42);}}
  add(roof,wall,0,12.7,0,30,.22,33);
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
  // Steeper bowl with red entry blades, dark blue spectator decks and
  // white steel roof trusses. The centre portal sits in a real seating gap.
  for(const x of [-6.45,6.45])stand(end,x,-p.endStart,0,9.0,p.rows);
  stand(end,0,-14.25,0,24,3,4.65,.80,.48);
  add(end,wall,0,6.5,-17.35,29,13,.32);portal(end,-10.50,3.45,2.54);
  const vermilion=makeMat(0x8e293f),ivory=makeMat(0xd8e0e8);
  for(const s of [-1,1]){
   const g=s<0?west:east,yaw=-s*Math.PI/2;
   add(g,wall,s*15.0,6.6,0,.35,13.2,33);
   // Strong vertical lighting ribs and upper hospitality face create a
   // recognizable Japanese tournament broadcast atmosphere.
   for(const z of [-8.8,-2.9,2.9,8.8]){add(g,vermilion,s*11.75,3.8,z,.18,1.85,.25);add(g,accent,s*11.58,3.8,z,.035,1.80,.055);add(g,ivory,s*11.52,3.75,z+.19,.065,1.64,.075);}
   for(const z of [-5.4,5.4])fasciaBand(g,s*12.0,4.22,z,9.9,yaw);
   for(let z=-11;z<=11;z+=3.1){add(g,frame,s*14.77,7.6,z,.20,8.4,.24);add(g,fascia,s*14.57,6.9,z+.8,.15,1.06,2.30);add(g,glass,s*14.49,6.93,z+.8,.04,.76,2.10);}
   fasciaBand(end,s*7.4,4.16,-13.94,9.8);
   // White/crimson light pylons frame the centre without obstructing play.
   for(let i=0;i<3;i++){const x=s*(2.2+i*.37);add(end,vermilion,x,2.08,-10.48,.23,4.06,.27);add(end,accent,x,2.08,-10.29,.048,3.96,.046);}
  }
  add(end,fascia,0,4.75,-13.97,7.8,2.10,.31);add(end,accent,0,5.84,-13.78,7.8,.055,.055);
  // Original white banners with a crimson disk motif, integrated as textile
  // standards above stands, no external logos or copyrighted art.
  if(typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=192;c.height=256;const ctx=c.getContext('2d');ctx.fillStyle='#e8eef2';ctx.fillRect(0,0,192,256);ctx.fillStyle='#ba344c';ctx.beginPath();ctx.arc(96,106,48,0,Math.PI*2);ctx.fill();ctx.fillStyle='#7a243b';ctx.fillRect(0,216,192,12);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;ownedTextures.add(tex);const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});ownedMaterials.add(mat);
   for(const x of [-10,-7,7,10]){const geo=new THREE.PlaneGeometry(1.1,1.55);ownedGeometry.add(geo);const banner=new THREE.Mesh(geo,mat);banner.position.set(x,7.35,-16.92);end.add(banner);}
  }
  for(let z=-12.5;z<=12.5;z+=3.55){beam(roof,ivory,-14.4,11.6,z,0,13.05,z,.15,.21);beam(roof,ivory,0,13.05,z,14.4,11.6,z,.15,.21);beam(roof,frame,-14.4,10.8,z,14.4,10.8,z,.17,.22);for(const s of [-1,1])for(let k=0;k<5;k++)add(roof,lamp,s*(3.8+k*.47),10.58,z,.37,.075,.45);}
  add(roof,wall,0,13.15,0,31,.22,34);

 }

 // Four original tournament typologies, designed as an off-court shell.
 // All structural members are instanced by material; no extra lights or passes.
 if(newVenue){
  const nordic=id==='copenhagen',british=id==='birmingham',lotus=id==='hangzhou',span=nordic?12.8:14.0,back=p.backZ;
  for(const x of [-6.65,6.65])stand(end,x,-p.endStart,0,8.9,p.rows);
  add(end,wall,0,p.roof*.5,back-.65,2*span,p.roof,.30);
  portal(end,-10.48,3.55,2.62);
  // Entrance frame remains readable in the normal low gameplay camera:
  // radial blades, brick pilasters, paired timbers or petal-shaped light blades.
  for(const side of [-1,1]){
   if(nordic){for(let k=0;k<3;k++)add(end,frame,side*(2.28+k*.21),1.45,-10.36,.13,2.9,.25);}
   else if(british){add(end,wall,side*2.40,1.50,-10.35,.68,3.0,.31);for(let k=1;k<8;k++)add(end,frame,side*2.40,k*.37,-10.16,.68,.022,.018);}
   else if(lotus){for(let k=0;k<2;k++){beam(end,frame,side*(2.30+k*.35),0,-10.35,side*(2.70+k*.35),1.62,-10.35,.16,.20);beam(end,accent,side*(2.70+k*.35),1.62,-10.20,side*(2.22+k*.35),3.05,-10.20,.060,.075);}}
   else {for(let k=0;k<3;k++)beam(end,frame,side*(2.20+k*.19),0,-10.35,side*(2.25+k*.46),3.0,-10.35,.12,.17);}
  }
  add(end,fascia,0,p.signY+.60,back-.08,7.8,2.66,.30);
  for(const [side,g] of [[-1,west],[1,east]]){
   add(g,wall,side*span,p.roof*.5,0,.32,p.roof,32);
   for(const z of [-5.0,5.0])fasciaBand(g,side*(span-2.45),p.rows*p.rise+.84,z,9.6,-side*Math.PI/2);
   for(let z=-12;z<=12;z+=3.0){
    if(nordic){add(g,glass,side*(span-.21),7.3,z,.055,2.70,2.75);add(g,frame,side*(span-.30),7.3,z+.13,.14,3.2,.19);add(g,white,side*(span-.33),6.0,z,.09,.12,2.75);}
    else if(british){add(g,frame,side*(span-.25),6.0,z,.24,10.8,.24);add(g,dark,side*(span-.24),7.4,z+1.5,.07,2.75,2.55);for(let n=0;n<4;n++)add(g,frame,side*(span-.30),6.3+n*.65,z+1.5,.06,.045,2.45);}
    else if(lotus){for(const k of [-1,1]){beam(g,frame,side*(span-.2),4.4,z,side*(span-1.3),8.5,z+k*1.32,.14,.22);beam(g,accent,side*(span-1.3),8.5,z+k*1.32,side*(span-.13),11.3,z,.047,.075);}}
    else {for(const k of [-1,1])beam(g,frame,side*(span-.2),4.7,z,side*(span-1.4),9.35,z+k*1.4,.15,.18);add(g,glass,side*(span-.17),7.5,z,.06,2.3,1.2);}
   }
  }
  // Vaulted tropical fan ribs, Britain's segmented barrel, Nordic sawtooth
  // clerestories and the sweeping Lotus ribs form four different silhouettes.
  for(let z=-12;z<=12;z+=nordic?4:3){
   const profile=nordic?[[-span,9.1],[-6,11.6],[0,9.5],[0,11.6],[6,10.2],[span,9.1]]:british?[[-span,9],[-10,11.1],[-6,12.25],[0,12.55],[6,12.25],[10,11.1],[span,9]]:lotus?[[-span,8.9],[-9,10.4],[-5,12.8],[0,13.4],[5,12.8],[9,10.4],[span,8.9]]:[[-span,9.0],[-8.8,11.9],[0,13.7],[8.8,11.9],[span,9.0]];
   for(let k=1;k<profile.length;k++){const [a,b]=[profile[k-1],profile[k]];beam(roof,frame,a[0],a[1],z,b[0],b[1],z,nordic?.25:.18,nordic?.38:.23);}
   for(const side of [-1,1]){
    if(lotus){beam(roof,accent,side*span,8.9,z,side*5,12.8,z+.9,.055,.11);beam(roof,frame,side*5,12.8,z+.9,0,13.4,z,.09,.14);}
    if(!nordic)beam(roof,frame,side*span,9,z,side*3.5,10.45,z,.12,.16);
    for(let k=0;k<4;k++)add(roof,lamp,side*(3.7+k*.46),9.40,z,.36,.075,.40);
   }
  }
  add(roof,wall,0,p.roof+.05,0,2*span+.5,.18,33);
  for(let x=-10.2;x<=10.2;x+=3.4){
   add(end,frame,x,p.roof*.69,back-.39,.16,4.2,.18);
   if(nordic)add(end,glass,x,7.0,back-.30,2.85,1.65,.045);
   else if(british){add(end,dark,x,8.35,back-.31,2.6,2.25,.08);for(let k=0;k<4;k++)add(end,frame,x,7.55+k*.48,back-.22,2.5,.045,.045);}
   else if(lotus){beam(end,frame,x-1.35,7.2,back-.18,x,9.1,back-.18,.10);beam(end,frame,x,9.1,back-.18,x+1.35,7.2,back-.18,.10);}
   else {beam(end,frame,x-1.40,7.1,back-.18,x,9.15,back-.18,.10);beam(end,frame,x,9.15,back-.18,x+1.40,7.1,back-.18,.10);add(end,accent,x,7.1,back-.12,2.8,.045,.042);}
  }
  // Original flag raster, one texture and four planes, no network dependency.
  if(typeof document!=='undefined'){
   const c=document.createElement('canvas');c.width=300;c.height=180;const ctx=c.getContext('2d');
   const rect=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
   const star=(x,y,r,color,points=5,angle=-Math.PI/2)=>{ctx.fillStyle=color;ctx.beginPath();for(let k=0;k<2*points;k++){const a=angle+k*Math.PI/points,l=k%2?r*.42:r;ctx.lineTo(x+Math.cos(a)*l,y+Math.sin(a)*l);}ctx.closePath();ctx.fill();};
   if(id==='malaysia'){for(let i=0;i<14;i++)rect(0,i*180/14,300,180/14+1,i%2?'#fff':'#cc263c');rect(0,0,150,104,'#183c82');ctx.fillStyle='#ffdc55';ctx.beginPath();ctx.arc(53,52,34,0,Math.PI*2);ctx.fill();ctx.fillStyle='#183c82';ctx.beginPath();ctx.arc(65,47,29,0,Math.PI*2);ctx.fill();star(106,52,29,'#ffdc55',14);}
   if(british){rect(0,0,300,180,'#183663');for(const [a,b] of [[[0,0],[300,180]],[[300,0],[0,180]]]){ctx.strokeStyle='#fff';ctx.lineWidth=32;ctx.beginPath();ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();ctx.strokeStyle='#bd263c';ctx.lineWidth=9;ctx.stroke();}rect(125,0,50,180,'#fff');rect(0,65,300,50,'#fff');rect(134,0,32,180,'#bd263c');rect(0,74,300,32,'#bd263c');}
   if(nordic){rect(0,0,300,180,'#c82842');rect(94,0,25,180,'#fff');rect(0,77,300,25,'#fff');}
   if(lotus){rect(0,0,300,180,'#d32f38');star(53,50,28,'#ffdf54');for(const [x,y] of [[92,19],[111,38],[111,65],[92,84]])star(x,y,9,'#ffdf54',5,Math.atan2(50-y,53-x));}
   const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;ownedTextures.add(tex);const mat=new THREE.MeshBasicMaterial({map:tex,toneMapped:false});ownedMaterials.add(mat);const geo=new THREE.PlaneGeometry(1.75,1.05);ownedGeometry.add(geo);
   for(const x of [-10.1,-7.2,7.2,10.1]){const flag=new THREE.Mesh(geo,mat);flag.name='VenueHostFlag';flag.position.set(x,6.64,back+.30);end.add(flag);}
   for(const side of [-1,1]){add(end,fascia,side*2.88,3.50,-10.33,1.46,.94,.10);const flag=new THREE.Mesh(geo,mat);flag.name='VenueHostFlagEntrance';flag.scale.setScalar(.76);flag.position.set(side*2.88,3.50,-10.26);end.add(flag);}
  }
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
  // Low-profile viewing deck, timber walkway and shore lanterns; never in play.
  for(const [s,g] of [[-1,west],[1,east]]){const deck=makeMat(alpine?0x826c54:0xb59470);add(g,deck,s*12.0,-.12,0,2.0,.14,27.5);for(let i=0;i<18;i++)add(g,frame,s*12.0,-.038,-13+i*1.52,1.92,.014,.035);for(const z of [-11.5,11.5]){add(g,frame,s*12.65,.66,z,.11,1.32,.11);add(g,lamp,s*12.65,1.36,z,.23,.20,.23);}}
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
 const screenZ=id==='delhi'?-13.18:id==='tokyo'?-13.78:id==='seoul'?-12.28:p.backZ+.24;
 if(id==='alpine'||id==='coast')for(const x of [-1.60,1.60])add(end,frame,x,1.58,screenZ-.07,.085,3.16,.10);
 display(end,0,id==='seoul'?3.65:id==='delhi'?3.90:id==='tokyo'?4.46:p.signY,screenZ,id==='jakarta'?10.4:premiumVenue?7.0:(id==='alpine'||id==='coast')?4.6:8.9,(id==='alpine'||id==='coast')?.48:1.04,signTexture);
 const scoreboard=display(end,0,id==='seoul'?6.85:id==='delhi'?5.12:id==='tokyo'?5.55:p.boardY,screenZ+.02,id==='seoul'?7.6:(id==='alpine'||id==='coast')?3.5:6.1,(id==='alpine'||id==='coast')?.72:1.36,boardTexture);
 // GPU-efficient one draw per material per block (no new per-frame work).
 for(const [g,byGeo] of shapeBatches)for(const [geo,byMat] of byGeo)for(const [mat,list] of byMat){const o=new THREE.InstancedMesh(geo,mat,list.length);list.forEach((m,i)=>o.setMatrixAt(i,m));o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();g.add(o);}
 for(const [g,materials] of batches)for(const [m,list] of materials){const o=new THREE.InstancedMesh(cube,m,list.length);let colored=false;list.forEach((e,i)=>{o.setMatrixAt(i,e.matrix);if(e.tint!==undefined){o.setColorAt(i,col.setHex(e.tint));colored=true;}});if(colored){for(let i=0;i<list.length;i++)if(list[i].tint===undefined)o.setColorAt(i,col.setHex(0xffffff));o.instanceColor.needsUpdate=true;}o.instanceMatrix.needsUpdate=true;o.computeBoundingSphere();g.add(o);}
 function detail(photo,low=false){const showPortraits=!!photo&&!!atlasMaterial;for(const m of portraits)m.visible=showPortraits;for(const m of crowdFull)m.visible=!showPortraits&&!low;for(const m of crowdLow)m.visible=!showPortraits&&low;}
 detail(false);
 function dispose(){for(const g of groups)g.removeFromParent();for(const g of groups)g.traverse(o=>{if(o.isInstancedMesh)o.dispose();});for(const g of ownedGeometry)g.dispose();for(const m of ownedMaterials)m.dispose();for(const t of ownedTextures)t.dispose();}
 return {groups,detail,dispose,scoreboard,stats:{style:p.style,seats,people,portraitPeople,roof:p.roof,rows:p.rows,architecture:groups.reduce((n,g)=>{g.traverse(o=>{if(o.isInstancedMesh)n+=o.count;});return n;},0)}};
}
