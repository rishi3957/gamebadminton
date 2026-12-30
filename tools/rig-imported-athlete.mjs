// Usage: node tools/rig-imported-athlete.mjs source.glb PROFILE output.glb /path/to/meshoptimizer/index.js
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
import {Quaternion, Vector3} from '../three.module.min.js';

const [input, profile, output, optimizer] = process.argv.slice(2);
const fitting = {
 boxer: {
  arm:[[.226,1.397,-.053],[.356,1.190,-.047],[.503,1.018,.006],[.574,.870,.015]],
  leg:[[.117,.909,-.020],[.153,.526,-.040],[.197,.120,-.050]], armRoot:.195,
  heights:[[.12,.12],[.53,.517],[.91,.914],[1.10,1.09],[1.39,1.36],[1.53,1.51],[1.80,1.77]],
 },
 female: {
  arm:[[.167,1.326,-.032],[.262,1.179,-.015],[.373,.980,.026],[.454,.840,.039]],
  leg:[[.107,.872,.017],[.129,.520,.008],[.154,.118,-.006]], armRoot:.141,
  heights:[[.118,.118],[.52,.517],[.872,.913],[1.06,1.09],[1.326,1.36],[1.48,1.51],[1.72,1.745]],
 },
 'man-base': {
  arm:[[.200,1.399,-.048],[.318,1.190,-.055],[.456,1.003,.030],[.511,.855,.075]],
  leg:[[.102,.887,-.018],[.123,.511,-.025],[.159,.120,-.057]],armRoot:.167,
  heights:[[.12,.12],[.511,.517],[.887,.914],[1.09,1.10],[1.399,1.36],[1.53,1.51],[1.8,1.77]],
 },
 teen: {
  arm:[[.166,1.248,-.034],[.268,1.125,-.034],[.414,.943,.020],[.479,.800,.063]],
  leg:[[.103,.797,-.016],[.113,.454,-.034],[.160,.119,-.056]],armRoot:.134,
  heights:[[.119,.119],[.454,.517],[.797,.914],[.995,1.10],[1.248,1.36],[1.382,1.51],[1.65,1.71]],
 },
 'woman-base': {
  arm:[[.154,1.314,-.035],[.249,1.161,-.034],[.365,.934,.019],[.418,.807,.049]],
  leg:[[.101,.848,-.011],[.110,.499,-.019],[.138,.120,-.035]],armRoot:.125,
  heights:[[.12,.12],[.499,.517],[.848,.914],[1.047,1.09],[1.314,1.36],[1.44,1.51],[1.68,1.72]],
 },
 man: {
  arm:[[.192,1.390,-.072],[.280,1.257,-.077],[.427,.999,-.047],[.527,.851,-.019]],
  leg:[[.109,.916,-.023],[.136,.519,-.034],[.175,.120,-.039]],armRoot:.161,
  heights:[[.12,.12],[.519,.517],[.916,.914],[1.11,1.10],[1.390,1.36],[1.538,1.51],[1.8,1.77]],
 },
 woman: {
  arm:[[.158,1.294,-.049],[.256,1.147,-.039],[.357,.960,.021],[.423,.839,.045]],
  leg:[[.101,.849,-.013],[.135,.504,-.021],[.174,.120,-.029]],armRoot:.128,
  heights:[[.12,.12],[.504,.517],[.849,.914],[1.049,1.09],[1.294,1.36],[1.437,1.51],[1.70,1.73]],
 },
}[profile];
if(!input||!fitting||!output||!optimizer)throw Error('Source, recognized fitting profile, output and Meshoptimizer module are required');
const {MeshoptSimplifier}=await import(pathToFileURL(optimizer));
await MeshoptSimplifier.ready;

function readGLB(path){
 const file=fs.readFileSync(path),length=file.readUInt32LE(12);
 return {doc:JSON.parse(file.subarray(20,20+length)),data:file.subarray(28+length)};
}
function bytes(file,index){
 const {byteOffset=0,byteLength}=file.doc.bufferViews[index];
 return file.data.subarray(byteOffset,byteOffset+byteLength);
}
function values(file,index){
 const a=file.doc.accessors[index],data=bytes(file,a.bufferView),offset=a.byteOffset||0;
 const width={SCALAR:1,VEC2:2,VEC3:3}[a.type];
 const [ArrayType,read]={
  5126:[Float32Array,'readFloatLE'],5125:[Uint32Array,'readUInt32LE'],5123:[Uint16Array,'readUInt16LE'],
 }[a.componentType];
 const stride=file.doc.bufferViews[a.bufferView].byteStride||width*ArrayType.BYTES_PER_ELEMENT;
 const result=new ArrayType(a.count*width);
 for(let i=0;i<a.count;i++)for(let j=0;j<width;j++)result[i*width+j]=data[read](offset+i*stride+j*ArrayType.BYTES_PER_ELEMENT);
 return result;
}
const source=readGLB(input),base=readGLB(new URL('../assets/court-athlete.glb',import.meta.url));
const primitive=source.doc.meshes[0].primitives[0];
const positions=values(source,primitive.attributes.POSITION),normals=values(source,primitive.attributes.NORMAL),uvs=values(source,primitive.attributes.TEXCOORD_0);
const attributes=new Float32Array(positions.length/3*5);
for(let i=0;i<positions.length/3;i++)attributes.set([...normals.subarray(i*3,i*3+3),...uvs.subarray(i*2,i*2+2)],i*5);
const [triangles,error]=MeshoptSimplifier.simplifyWithAttributes(Uint32Array.from(values(source,primitive.indices)),positions,3,attributes,5,[.12,.12,.12,.85,.85],null,42000*3,.008,['Regularize']);
const remap=new Map(),sourceVertices=[];
const indices=Array.from(triangles,i=>{
 if(!remap.has(i)){remap.set(i,sourceVertices.length);sourceVertices.push(i);}
 return remap.get(i);
});
const count=sourceVertices.length;
const skin=structuredClone(base.doc.skins[0]),nodes=structuredClone(base.doc.nodes);
const jointNames=skin.joints.map(i=>nodes[i].name),dest={};
function walk(index,parent){
 const node=nodes[index],point=new Vector3(...(node.translation||[0,0,0])).add(parent);
 dest[node.name]=point;
 for(const child of node.children||[])walk(child,point);
}
for(const index of base.doc.scenes[0].nodes)walk(index,new Vector3());
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
function height(y){
 const knots=fitting.heights;
 if(y<knots[0][0])return y;
 for(let i=1;i<knots.length;i++){
  const [a,u]=knots[i-1],[b,v]=knots[i];
  if(y<=b)return u+(v-u)*(y-a)/(b-a);
 }
 return knots.at(-1)[1];
}
function segment(a,b,A,B,radialScale=1){
 const d=b.clone().sub(a),D=B.clone().sub(A),lengthSq=d.lengthSq();
 const rotation=new Quaternion().setFromUnitVectors(d.clone().normalize(),D.clone().normalize());
 return p=>{
  const t=p.clone().sub(a).dot(d)/lengthSq;
  const radial=p.clone().sub(a).addScaledVector(d,-t).applyQuaternion(rotation).multiplyScalar(radialScale);
  const distance=p.distanceTo(a.clone().addScaledVector(d,clamp(t)));
  return {point:radial.add(A).addScaledVector(D,t),t,distance};
 };
}
const sides=['Right','Left'].map((name,i)=>{
 const sign=i===0?-1:1;
 const sourcePoints=points=>points.map(([x,y,z])=>new Vector3(x*sign,y,z));
 const [shoulder,elbow,wrist,tip]=sourcePoints(fitting.arm);
 const [hip,knee,ankle]=sourcePoints(fitting.leg);
 const A=dest[name+'UpperArm'],E=dest[name+'LowerArm'],W=dest[name+'Hand'];
 const H=dest[name+'UpperLeg'],K=dest[name+'LowerLeg'],F=dest[name+'Foot'];
 const end=W.clone().add(new Vector3(sign*.010,-.070,.035));
 return {
  name,arm:[segment(shoulder,elbow,A,E,.89),segment(elbow,wrist,E,W,.85),segment(wrist,tip,W,end,profile==='boxer'?.74:.88)],
  leg:[segment(hip,knee,H,K,.94),segment(knee,ankle,K,F,.94)],
  shoe:new Vector3(F.x-ankle.x,0,F.z-ankle.z),ankle,elbow,
 };
});

const fitted=new Float32Array(count*3),fittedUV=new Float32Array(count*2);
const jointIndices=new Uint8Array(count*4),jointWeights=new Float32Array(count*4);
const shoeVertices=new Uint8Array(count),nativeWristBlend=new Float32Array(count);
for(let i=0;i<count;i++){
 const original=sourceVertices[i],p=new Vector3().fromArray(positions,original*3),{x,y,z}=p,ax=Math.abs(x);
 const side=sides[x<0?0:1],n=side.name;
 const body=new Vector3(x*(profile==='boxer'?.89:1),height(y),z-(profile==='female'?.028:.016));
 const spine=smooth(.95,1.15,body.y),chest=smooth(1.12,1.35,body.y),head=smooth(1.465,1.57,body.y);
 const weights={Hips:(1-spine)*(1-head),Spine:spine*(1-chest)*(1-head),Chest:spine*chest*(1-head),Head:head};

 const [upper,lower,hand]=side.arm.map(fit=>fit(p));
 const shoulderY=fitting.arm[0][1];
 const armGate=fitting.armRoot+.095*(1-smooth(1.04,shoulderY-.045,y));
 const distanceToArm=Math.min(upper.distance,lower.distance,hand.distance);
 // Radial gating stops loose shirts, hair and hips from being driven by a
 // distant arm joint. The arm itself keeps the source cross-section shape.
 const sleeve=1-smooth(.096,.151,distanceToArm);
 const arm=smooth(armGate,armGate+.075,ax)*sleeve*smooth(.72,.79,y)*(1-smooth(shoulderY+.045,shoulderY+.13,y));
 const elbow=smooth(.72,1.22,upper.t),wrist=smooth(.79,1.20,lower.t);
 nativeWristBlend[i]=arm>.80?lower.t:0;
 const armPoint=upper.point.lerp(lower.point,elbow).lerp(hand.point,wrist);
 const [thigh,shin]=side.leg.map(fit=>fit(p));
 const leg=(1-smooth(.79,.985,y))*smooth(.008,.088,ax)*(1-arm);
 const knee=smooth(.70,1.22,thigh.t),foot=1-smooth(.10,.22,y);
 const legPoint=thigh.point.lerp(shin.point,knee).lerp(p.clone().add(side.shoe),foot);

 body.lerp(armPoint,arm).addScaledVector(legPoint.clone().sub(body),leg);
 fitted.set(body.toArray(),i*3);
 fittedUV.set(uvs.subarray(original*2,original*2+2),i*2);
 for(const key of Object.keys(weights))weights[key]*=1-arm-leg;
 weights[n+'UpperArm']=arm*(1-elbow)*(1-wrist);
 weights[n+'LowerArm']=arm*elbow*(1-wrist);
 weights[n+'Hand']=arm*wrist;
 weights[n+'UpperLeg']=leg*(1-knee)*(1-foot);
 weights[n+'LowerLeg']=leg*knee*(1-foot);
 weights[n+'Foot']=leg*foot;
 const strongest=Object.entries(weights).filter(([,w])=>w>0).sort((a,b)=>b[1]-a[1]).slice(0,4);
 const total=strongest.reduce((sum,[,w])=>sum+w,0);
 strongest.forEach(([key,w],j)=>{jointIndices[i*4+j]=jointNames.indexOf(key);jointWeights[i*4+j]=w/total;});
 shoeVertices[i]=y<.105?1:0;
}

// Weld position-only normal accumulation across texture seams.
const fittedNormals=new Float32Array(fitted.length),weld=MeshoptSimplifier.generatePositionRemap(fitted,3);
const a=new Vector3(),b=new Vector3(),c=new Vector3(),face=new Vector3();
const shell=[],shoes=[];
for(let i=0;i<indices.length;i+=3){
 const [ia,ib,ic]=indices.slice(i,i+3);
 if((nativeWristBlend[ia]+nativeWristBlend[ib]+nativeWristBlend[ic])/3>.83)continue;
 a.fromArray(fitted,ia*3);b.fromArray(fitted,ib*3).sub(a);c.fromArray(fitted,ic*3).sub(a);
 face.crossVectors(b,c);
 for(const k of [ia,ib,ic]){
  const v=weld[k]*3;
  fittedNormals[v]+=face.x;fittedNormals[v+1]+=face.y;fittedNormals[v+2]+=face.z;
 }
 (shoeVertices[ia]&&shoeVertices[ib]&&shoeVertices[ic]?shoes:shell).push(ia,ib,ic);
}
const smoothNormals=new Float32Array(fitted.length);
for(let i=0;i<count;i++)a.fromArray(fittedNormals,weld[i]*3).normalize().toArray(smoothNormals,i*3);

const chunks=[],bufferViews=[],accessors=[];
let byteLength=0;
function addView(data,target){
 const pad=(4-byteLength%4)%4;
 if(pad)chunks.push(Buffer.alloc(pad));
 byteLength+=pad;
 const info={buffer:0,byteOffset:byteLength,byteLength:data.length};
 if(target)info.target=target;
 bufferViews.push(info);chunks.push(data);byteLength+=data.length;
 return bufferViews.length-1;
}
function addAccessor(array,componentType,type,size,{target=34962,bounds=false}={}){
 const info={bufferView:addView(Buffer.from(array.buffer,array.byteOffset,array.byteLength),target),componentType,type,count:array.length/size};
 if(bounds){
  info.min=Array(size).fill(Infinity);info.max=Array(size).fill(-Infinity);
  for(let i=0;i<array.length;i++){
   const k=i%size;
   info.min[k]=Math.min(info.min[k],array[i]);info.max[k]=Math.max(info.max[k],array[i]);
  }
 }
 accessors.push(info);return accessors.length-1;
}
const streams={
 POSITION:addAccessor(fitted,5126,'VEC3',3,{bounds:true}),NORMAL:addAccessor(smoothNormals,5126,'VEC3',3),
 TEXCOORD_0:addAccessor(fittedUV,5126,'VEC2',2),JOINTS_0:addAccessor(jointIndices,5121,'VEC4',4),
 WEIGHTS_0:addAccessor(jointWeights,5126,'VEC4',4),
};
const originalBind=base.doc.accessors[skin.inverseBindMatrices];
skin.inverseBindMatrices=accessors.length;
accessors.push({...originalBind,bufferView:addView(bytes(base,originalBind.bufferView))});
const textureDir=fs.mkdtempSync(path.join(os.tmpdir(),'arena-player-maps-'));
let images;
try{
 images=source.doc.images.map(image=>{
  const data=bytes(source,image.bufferView);
  const filename=path.join(textureDir,image.bufferView+'.jpg'),resized=filename+'.resized.jpg';
  fs.writeFileSync(filename,data);
  execFileSync('/usr/bin/sips',['-Z','1024','-s','format','jpeg','-s','formatOptions','89',filename,'--out',resized],{stdio:'ignore'});
  return {...image,mimeType:'image/jpeg',bufferView:addView(fs.readFileSync(resized))};
 });
}finally{fs.rmSync(textureDir,{recursive:true,force:true});}
const mat=structuredClone(source.doc.materials[primitive.material]);
mat.name='ArenaImportedBody';mat.pbrMetallicRoughness.metallicFactor=.06;
const makePrimitive=(list,material)=>{
 const indexArray=count<65536?Uint16Array.from(list):Uint32Array.from(list);
 return {attributes:streams,indices:addAccessor(indexArray,indexArray.BYTES_PER_ELEMENT===2?5123:5125,'SCALAR',1,{target:34963}),material};
};
const meshes=[{name:'Imported athlete',primitives:[makePrimitive(shell,0),makePrimitive(shoes,1)]}];
nodes[0].name='Imported athlete';
const doc={asset:{version:'2.0',generator:'OnlyBadminton canonical rig fitting',extras:{source:source.doc.nodes[0].extras?.source,license:source.doc.nodes[0].extras?.license,sourceName:source.doc.nodes[0].name}},scene:0,scenes:base.doc.scenes,nodes,skins:[skin],meshes,
 materials:[mat,{...mat,name:'ArenaImportedShoes'}],images,textures:source.doc.textures,samplers:source.doc.samplers,accessors,bufferViews,buffers:[{byteLength}]};
const json=Buffer.from(JSON.stringify(doc)),jsonPad=(4-json.length%4)%4,binPad=(4-byteLength%4)%4;
const header=Buffer.alloc(20),bin=Buffer.alloc(8);
header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+json.length+jsonPad+byteLength+binPad,8);
header.writeUInt32LE(json.length+jsonPad,12);header.write('JSON',16);
bin.writeUInt32LE(byteLength+binPad);bin.write('BIN\0',4);
fs.writeFileSync(output,Buffer.concat([header,json,Buffer.alloc(jsonPad,32),bin,...chunks,Buffer.alloc(binPad)]));
console.log(profile,{vertices:count,triangles:indices.length/3,relativeError:error,bytes:fs.statSync(output).size});
