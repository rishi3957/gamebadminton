/* Only public, same-origin self-contained GLBs listed in the model manifest
 * are eligible. Origin-wide CacheStorage is isolated from user/account data.
 * The network URL and disk key are content-addressed, not release-versioned.
 * The small manifest is revalidated on each document load. */
const base=new URL('./',import.meta.url);
const namespace='onlybadminton-public-models-v1';
const pending=new Map();
let manifestPromise,cachePromise;
const hashPattern=/^[a-f0-9]{64}$/;
const modelURL=path=>new URL(path,base);
// This is a device-level asset tier, fixed for the document lifetime, not
// an adaptive mid-rally graphics change. Desktop keeps original assets.
const mobileAthleteNames=new Set(['blender-untitled-male.glb','blender-female.glb','mixamo-player.glb','uploaded-female.glb','court-athlete.glb','court-athlete-female.glb','court-athlete-female-original.glb']);
export const androidAssetDevice=(()=>{try{return /Android/i.test(globalThis.navigator?.userAgent||'')||globalThis.navigator?.userAgentData?.platform==='Android';}catch{return false;}})();
export const compactAthleteAssets=(()=>{try{return androidAssetDevice&&new URLSearchParams(globalThis.location?.search||'').get('modelDetail')==='compact';}catch{return false;}})();

const withinAssets=url=>url.origin===base.origin&&url.pathname.startsWith(base.pathname)&&url.pathname.endsWith('.glb');

async function readManifest(){
 try{
  const response=await fetch(new URL('model-manifest.json',base),{cache:'no-cache',credentials:'omit',mode:'same-origin',redirect:'error'});
  if(!response.ok)return null;
  const manifest=await response.json();
  return manifest?.version===1&&manifest.files&&typeof manifest.files==='object'?manifest.files:null;
 }catch{return null;}
}
function manifest(){return manifestPromise??=readManifest();}
function cache(){
 return cachePromise??=(async()=>{try{return await globalThis.caches?.open(namespace)??null;}catch{return null;}})();
}
function fingerprint(url,entry){
 const key=new URL(url.href);key.search='';key.hash='';key.searchParams.set('model-sha',entry.sha256);return key.href;
}
function validGLB(bytes,entry){
 if(bytes.byteLength!==entry.bytes||bytes.byteLength<20)return false;
 const header=new DataView(bytes,0,12);
 return header.getUint32(0,true)===0x46546c67&&header.getUint32(4,true)===2&&header.getUint32(8,true)===bytes.byteLength;
}
async function sameDigest(bytes,entry){
 if(!validGLB(bytes,entry))return false;
 try{
  const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')===entry.sha256;
 }catch{return false;} // If hashing is unavailable, load normally, never persist unknown bytes.
}
async function removeOlder(disk,key,url){
 try{
  for(const request of await disk.keys()){
   const old=new URL(request.url);
   if(old.origin===url.origin&&old.pathname===url.pathname&&old.searchParams.has('model-sha')&&request.url!==key)await disk.delete(request);
  }
 }catch{/* Storage cleanup is best-effort. */}
}
async function getModelBytes(key,url,entry){
 const disk=await cache();
 if(disk)try{
  const hit=await disk.match(key);
  if(hit){
   const bytes=await hit.arrayBuffer();
   if(validGLB(bytes,entry))return bytes;
   await disk.delete(key);
  }
 }catch{/* Missing/evicted/blocked storage must not block model loading. */}
 const response=await fetch(key,{cache:'no-store',credentials:'omit',mode:'same-origin',redirect:'error'});
 if(!response.ok)throw Error('Model request failed ('+response.status+'): '+url.pathname);
 const bytes=await response.arrayBuffer();
 // A CDN may briefly serve old bytes during deployment. Never keep that
 // response under a new fingerprint; let the loader attempt this one render.
 if(disk&&await sameDigest(bytes,entry))try{
  await disk.put(key,new Response(bytes,{headers:{'Content-Type':'model/gltf-binary'}}));
  await removeOlder(disk,key,url);
 }catch{/* Quota/private mode are not fatal. */}
 return bytes;
}
/**
 * Resolve a manifest-declared model to a content-addressed cache entry. If the
 * manifest is missing or blocked (e.g. offline test fixtures), keep the normal
 * GLTF loader path; never persist an arbitrary/non-model network response.
 * The parse base stays the real model directory, not the synthetic cache key.
 */
export async function loadCachedModel(loader,source){
 const original=new URL(source,base),relative=original.pathname.slice(base.pathname.length);
 if(compactAthleteAssets&&withinAssets(original)&&mobileAthleteNames.has(relative)){
  const compact=new URL('mobile-models/'+relative,base),files=await manifest();
  if(files?.['mobile-models/'+relative])try{return await loadSingleModel(loader,compact);}catch(error){console.warn('Compact athlete unavailable; using full model',relative,error);}
 }
 return loadSingleModel(loader,original);
}
async function loadSingleModel(loader,source){
 const url=new URL(source,base);
 if(!withinAssets(url))return loader.loadAsync(url.href);
 const files=await manifest(),relative=url.pathname.slice(base.pathname.length),entry=files?.[relative];
 if(!entry||!hashPattern.test(entry.sha256)||!Number.isSafeInteger(entry.bytes)||entry.bytes<20)return loader.loadAsync(url.href);
 const key=fingerprint(url,entry);
 let bytesPromise=pending.get(key);
 if(!bytesPromise){
  bytesPromise=getModelBytes(key,url,entry);
  pending.set(key,bytesPromise);
  // Keep bytes in-flight only. The persistent cache (or HTTP fallback) owns
  // the model data; each parse creates its own scene/material hierarchy.
  bytesPromise.then(()=>{if(pending.get(key)===bytesPromise)pending.delete(key);},()=>{if(pending.get(key)===bytesPromise)pending.delete(key);});
 }
 const bytes=await bytesPromise;
 return loader.parseAsync(bytes,new URL('./',url).href);
}

// Remove retired public model keys (for example, a deleted optional athlete).
// A successfully revalidated nonempty manifest is required, never guess in
// offline/private mode. Unchanged current models and other caches survive.
export async function pruneRetiredModels(){
 const files=await manifest();if(!files||!Object.keys(files).length)return;
 const disk=await cache();if(!disk)return;
 try{for(const request of await disk.keys()){
  const url=new URL(request.url),relative=url.pathname.slice(base.pathname.length);
  if(withinAssets(url)&&url.searchParams.has('model-sha')&&!Object.hasOwn(files,relative))await disk.delete(request);
 }}catch{/* best-effort only */}
}
