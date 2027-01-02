// Offline asset builder. npm install meshoptimizer@1.3.0 in a build directory,
// then set MESHOPT_MODULE to its absolute index.js. Python pillow is needed for textures.
// Keep original GLB nodes, skins, animations, materials and retained vertex weights.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
const {MeshoptSimplifier:S}=await import(process.env.MESHOPT_MODULE?pathToFileURL(process.env.MESHOPT_MODULE).href:'meshoptimizer');
await S.ready;
const dir=fileURLToPath(new URL('../assets/',import.meta.url));
const mobile=path.join(dir,'mobile-models');fs.mkdirSync(mobile,{recursive:true});
const sources=(process.env.MOBILE_SOURCES?process.env.MOBILE_SOURCES.split(','):['court-umpire','blender-untitled-male','blender-female','mixamo-player','uploaded-female','court-athlete','court-athlete-female','court-athlete-female-original']);
const types={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array,5120:Int8Array,5122:Int16Array};
const widths={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const texScript=`from PIL import Image
import io,sys
i=Image.open(io.BytesIO(sys.stdin.buffer.read()))
i.thumbnail((512,512),Image.Resampling.LANCZOS)
out=io.BytesIO()
if sys.argv[1]=='jpeg':i.convert('RGB').save(out,'JPEG',quality=88,subsampling=0,optimize=True)
else:i.save(out,'PNG',optimize=True)
sys.stdout.buffer.write(out.getvalue())`;
for(const name of sources){
 const file=fs.readFileSync(path.join(dir,name+'.glb')),jsonLen=file.readUInt32LE(12),j=JSON.parse(file.subarray(20,20+jsonLen)),bin=file.subarray(28+jsonLen);
 const oldViews=j.bufferViews;
 const viewData=oldViews.map(v=>bin.subarray(v.byteOffset||0,(v.byteOffset||0)+v.byteLength));
 const read=i=>{const a=j.accessors[i],v=j.bufferViews[a.bufferView],T=types[a.componentType],n=widths[a.type],size=T.BYTES_PER_ELEMENT;
  if(v.byteStride&&v.byteStride!==n*size||a.sparse)throw Error('Unsupported strided/sparse source');
  const buf=viewData[a.bufferView].subarray(a.byteOffset||0,(a.byteOffset||0)+a.count*n*size);
  return new T(Uint8Array.from(buf).buffer);
 };
 const put=(array,meta,target)=>{const d=Buffer.from(array.buffer,array.byteOffset,array.byteLength),vi=j.bufferViews.length;
  j.bufferViews.push({buffer:0,byteLength:d.length,target});viewData.push(d);let a={...meta,bufferView:vi,count:array.length/widths[meta.type],byteOffset:0};delete a.min;delete a.max;
  if(meta.min||meta.max){const n=widths[meta.type];a.min=Array(n).fill(Infinity);a.max=Array(n).fill(-Infinity);for(let i=0;i<array.length;i++){let k=i%n;a.min[k]=Math.min(a.min[k],array[i]);a.max[k]=Math.max(a.max[k],array[i]);}}
  j.accessors.push(a);return j.accessors.length-1;
 };
 let tris0=0,tris1=0,verts0=0,verts1=0;
 const staticOfficial=name==='court-umpire';
 const joints=(j.skins?.[0]?.joints||[]).map(n=>j.nodes[n].name||'');
 const groups=new Map();const groupFor=joints.map(n=>{const k=n.replace(/Hand(Index|Middle|Ring|Pinky|Thumb)\d+/i,'Hand');if(!groups.has(k))groups.set(k,groups.size);return groups.get(k)});
 for(const m of j.meshes)for(const p of m.primitives){
  const attrib=Object.fromEntries(Object.entries(p.attributes).map(([k,i])=>[k,read(i)]));
  const count=attrib.POSITION.length/3,indices=Uint32Array.from(read(p.indices));tris0+=indices.length/3;verts0+=count;
  // Preserve canonical arena rigs with authored skin/shoe vertex contracts; only shrink textures.
  if(name.startsWith('court-')&&!staticOfficial||indices.length<900||p.targets?.length){tris1+=indices.length/3;verts1+=count;continue;}
  // Weld bit-identical duplicates first (especially triangle-soup Mixamo exports).
  const keys=Object.keys(attrib);const strides=keys.map(k=>attrib[k].length/count);
  const dedup=new Map(),remap=new Uint32Array(count),orig=[];
  for(let i=0;i<count;i++){const key=keys.map((k,s)=>Array.from(attrib[k].subarray(i*strides[s],(i+1)*strides[s])).join(',')).join('|');let n=dedup.get(key);if(n===undefined){n=orig.length;dedup.set(key,n);orig.push(i);}remap[i]=n;}
  const n=orig.length,positions=new Float32Array(n*3),normal=attrib.NORMAL,uv=attrib.TEXCOORD_0,w=attrib.WEIGHTS_0,js=attrib.JOINTS_0;
  const gcount=groups.size,base=normal?3:0,uvbase=base+(uv?2:0),stride=uvbase+gcount;
  if(stride>32)throw Error('Too many joint groups');
  const attributes=new Float32Array(n*stride),weights=[...(normal?[.20,.20,.20]:[]),...(uv?[.65,.65]:[]),...Array(gcount).fill(.45)],lock=new Uint8Array(n);
  const extrema=Array(6).fill(0);
  for(let i=0;i<n;i++){const k=orig[i];positions.set(attrib.POSITION.subarray(k*3,k*3+3),i*3);if(normal)attributes.set(normal.subarray(k*3,k*3+3),i*stride);if(uv)attributes.set(uv.subarray(k*2,k*2+2),i*stride+base);
   for(let s=0;js&&w&&s<4;s++){const joint=js[k*4+s],weight=w[k*4+s];attributes[i*stride+uvbase+groupFor[joint]]+=weight;
    // Exact original fingers and palm skin, not an approximate rig.
    if(weight>.12&&/Hand(?:Index|Middle|Ring|Pinky|Thumb|$)/i.test(joints[joint]))lock[i]=1;
   }
   for(let a=0;a<3;a++){if(positions[3*i+a]<positions[3*extrema[2*a]+a])extrema[2*a]=i;if(positions[3*i+a]>positions[3*extrema[2*a+1]+a])extrema[2*a+1]=i;}
  }
  for(const i of extrema)lock[i]=1;
  // Preserve sole profile around each shoe. Lock the lowest vertices so IK
  // uses the original floor height; normals and skin influences guide other collapses.
  const minY=positions[3*extrema[2]+1],span=positions[3*extrema[3]+1]-minY;
  if(/shoe|base\.003|^mesh$/i.test(m.name||''))for(let i=0;i<n;i++)if(positions[3*i+1]<minY+Math.min(.012,span*.09))lock[i]=1;
  const ix=Uint32Array.from(indices,i=>remap[i]);
  const ratio=staticOfficial?.35:/teeth|tongue|high-poly/i.test(m.name||'')?.18:/shoe/i.test(m.name||'')?.5:.42;
  const target=Math.max(180,Math.floor(ix.length*ratio/3)*3);
  const [result,error]=S.simplifyWithAttributes(ix,positions,3,attributes,stride,weights,lock,target,.018,['RegularizeLight',...(uv?[]:['Permissive'])]);
  // Remap only the surviving vertices; every skin weight and UV still comes
  // verbatim from the source, with no re-rig, interpolation or quantization.
  const order=[],map=new Map();for(const i of result)if(!map.has(i)){map.set(i,order.length);order.push(orig[i]);}
  for(let s=0;s<keys.length;s++){const k=keys[s],a=attrib[k],ns=strides[s],out=new a.constructor(order.length*ns);for(let i=0;i<order.length;i++)out.set(a.subarray(order[i]*ns,(order[i]+1)*ns),i*ns);p.attributes[k]=put(out,j.accessors[p.attributes[k]],34962);}
  const index=order.length<=65535?Uint16Array.from(result,i=>map.get(i)):Uint32Array.from(result,i=>map.get(i));p.indices=put(index,{...j.accessors[p.indices],componentType:order.length<=65535?5123:5125},34963);
  tris1+=result.length/3;verts1+=order.length;console.log(name,m.name,indices.length/3,'->',result.length/3,'vertices',count,'->',order.length,'error',error.toFixed(5));
 }
 // Downsample GPU textures. Use PNG for alpha-bearing images and normal maps;
 // high-quality JPEG for opaque diffuse textures. No runtime decoder required.
 for(const im of j.images||[]){if(im.bufferView===undefined)continue;const data=viewData[im.bufferView];const jpeg=im.mimeType==='image/jpeg'||(!/eyebrow|eyelash|hair|ponytail|short02|normal|_nrm|opacity/i.test(im.name||'')&&im.name&&/diffuse|albedo|teeth|brown_eye|tongue/i.test(im.name));
  const result=spawnSync('python',['-c',texScript,jpeg?'jpeg':'png'],{input:data,maxBuffer:20*1024*1024});
  if(result.status!==0)throw Error(result.stderr.toString());
  if(result.stdout.length<data.length){const vi=j.bufferViews.length;j.bufferViews.push({buffer:0,byteLength:result.stdout.length});viewData.push(result.stdout);im.bufferView=vi;im.mimeType=jpeg?'image/jpeg':'image/png';}
 }
 // Drop unreachable accessors and views; preserve all animation sampler and skin references.
 const used=new Set();for(const m of j.meshes)for(const p of m.primitives){used.add(p.indices);for(const i of Object.values(p.attributes))used.add(i);for(const target of p.targets||[])for(const i of Object.values(target))used.add(i);}
 for(const s of j.skins||[])if(s.inverseBindMatrices!==undefined)used.add(s.inverseBindMatrices);
 for(const a of j.animations||[])for(const s of a.samplers){used.add(s.input);used.add(s.output);}
 const amap=new Map([...used].sort((a,b)=>a-b).map((i,k)=>[i,k]));j.accessors=[...amap.keys()].map(i=>j.accessors[i]);
 for(const m of j.meshes)for(const p of m.primitives){p.indices=amap.get(p.indices);for(const k of Object.keys(p.attributes))p.attributes[k]=amap.get(p.attributes[k]);for(const t of p.targets||[])for(const k of Object.keys(t))t[k]=amap.get(t[k]);}
 for(const s of j.skins||[])if(s.inverseBindMatrices!==undefined)s.inverseBindMatrices=amap.get(s.inverseBindMatrices);
 for(const a of j.animations||[])for(const s of a.samplers){s.input=amap.get(s.input);s.output=amap.get(s.output);}
 const vs=new Set([...j.accessors.map(a=>a.bufferView),...(j.images||[]).map(im=>im.bufferView)].filter(i=>i!==undefined));const vmap=new Map([...vs].sort((a,b)=>a-b).map((i,k)=>[i,k]));let offset=0;const chunks=[];
 j.bufferViews=[...vmap.keys()].map(i=>{const pad=(4-offset%4)%4;if(pad){chunks.push(Buffer.alloc(pad));offset+=pad;}const data=viewData[i],v={...j.bufferViews[i],buffer:0,byteOffset:offset,byteLength:data.length};chunks.push(data);offset+=data.length;return v;});
 for(const a of j.accessors)a.bufferView=vmap.get(a.bufferView);for(const im of j.images||[])if(im.bufferView!==undefined)im.bufferView=vmap.get(im.bufferView);
 const padding=(4-offset%4)%4;if(padding)chunks.push(Buffer.alloc(padding));const payload=Buffer.concat(chunks);j.buffers=[{byteLength:payload.length}];
 const jsbuf=Buffer.from(JSON.stringify(j)),jpad=Buffer.alloc((4-jsbuf.length%4)%4,32),out=Buffer.alloc(28);
 out.writeUInt32LE(0x46546c67,0);out.writeUInt32LE(2,4);out.writeUInt32LE(28+jsbuf.length+jpad.length+payload.length,8);out.writeUInt32LE(jsbuf.length+jpad.length,12);out.writeUInt32LE(0x4e4f534a,16);const bh=Buffer.alloc(8);bh.writeUInt32LE(payload.length);bh.writeUInt32LE(0x004e4942,4);
 const output=Buffer.concat([out.subarray(0,20),jsbuf,jpad,bh,payload]);fs.writeFileSync(path.join(mobile,name+'.glb'),output);
 console.log('TOTAL',name, file.length,'->',output.length,'triangles',tris0,'->',tris1,'vertices',verts0,'->',verts1);
}
