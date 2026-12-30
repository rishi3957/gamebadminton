/* Generate a content-addressed inventory of public, self-contained game GLBs.
 * Run after changing or adding a model: node tools/model-manifest.mjs.
 * CI/release can use --check to catch stale hashes or unmanifested GLBs. */
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';

const assets=fileURLToPath(new URL('../assets/',import.meta.url));
const output=path.join(assets,'model-manifest.json');
function list(dir){
 return fs.readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const file=path.join(dir,entry.name);
  return entry.isDirectory()?list(file):entry.isFile()&&entry.name.endsWith('.glb')?[file]:[];
 });
}
function metadata(file){
 const data=fs.readFileSync(file);
 if(data.length<20||data.readUInt32LE(0)!==0x46546c67||data.readUInt32LE(4)!==2||data.readUInt32LE(8)!==data.length||data.readUInt32LE(16)!==0x4e4f534a)throw Error('Invalid GLB: '+file);
 const size=data.readUInt32LE(12);
 if(20+size>data.length)throw Error('Invalid GLB JSON size: '+file);
 const json=JSON.parse(data.subarray(20,20+size).toString('utf8'));
 for(const entry of [...(json.buffers??[]),...(json.images??[])]){
  if(entry.uri!=null&&!(typeof entry.uri==='string'&&entry.uri.startsWith('data:')))throw Error('Model has external resources; embed them before caching: '+file+' → '+entry.uri);
 }
 return {sha256:createHash('sha256').update(data).digest('hex'),bytes:data.length};
}
const files={};
for(const file of list(assets).sort())files[path.relative(assets,file).split(path.sep).join('/')]=metadata(file);
const content=JSON.stringify({version:1,files},null,2)+'\n';
if(process.argv.includes('--check')){
 if(!fs.existsSync(output)||fs.readFileSync(output,'utf8')!==content){console.error('Model manifest is out of date. Run node tools/model-manifest.mjs and commit the resulting manifest.');process.exitCode=1;}
 else console.log('MODEL MANIFEST PASS:',Object.keys(files).length,'content fingerprints match.');
}else{fs.writeFileSync(output,content);console.log('Model manifest generated:',Object.keys(files).length,'GLBs.');}
