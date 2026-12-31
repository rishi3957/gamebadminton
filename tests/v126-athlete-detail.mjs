import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {ATHLETE_DETAIL_SIZE,makeAthleteDetailPixels,getAthleteDetailTexture,addAthleteDetailRegions,applyAthleteDetail} from '../assets/athlete-detail.mjs';
const N=ATHLETE_DETAIL_SIZE,a=makeAthleteDetailPixels(),b=makeAthleteDetailPixels();
assert.equal(a.length,N*N*4);assert.deepEqual(a,b);
for(let k=0;k<4;k++){const vals=new Set();for(let i=k;i<a.length;i+=4)vals.add(a[i]);assert.ok(vals.size>45,'nonuniform authored height '+k);}
const atlas=getAthleteDetailTexture();assert.equal(atlas,getAthleteDetailTexture());assert.equal(atlas.colorSpace,THREE.NoColorSpace);assert.ok(atlas.generateMipmaps);assert.equal(atlas.wrapS,THREE.RepeatWrapping);assert.equal(atlas.minFilter,THREE.LinearMipmapLinearFilter);
const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute([0,1,2,3,4,5,6,7,8],3)); const original=geo.attributes.position.array.slice();
addAthleteDetailRegions(geo,3,i=>[['shirt','shirt',0],['hair','skin',.25],['sole','shoe',0]][i]);
assert.deepEqual(geo.attributes.position.array,original);
assert.equal(geo.attributes.arenaDetailRegion.normalized,true); assert.deepEqual([...geo.attributes.arenaDetailRegion.array],[255,0,0,0,0,64,191,0,0,0,0,255]);
const m=new THREE.MeshStandardMaterial({color:'#217a94',roughness:.8}),color=m.color.clone();let called=0;m.onBeforeCompile=s=>{called++;s.uniforms.palette={value:'unchanged'};};
applyAthleteDetail(m,{attribute:true,kit:true});const combined=m.onBeforeCompile;applyAthleteDetail(m,{kind:'hair'});assert.equal(combined,m.onBeforeCompile,'idempotent material setup');
const shader={vertexShader:THREE.ShaderLib.standard.vertexShader,fragmentShader:THREE.ShaderLib.standard.fragmentShader,uniforms:{}};m.onBeforeCompile(shader,null);
assert.equal(called,1);assert.equal(shader.uniforms.palette.value,'unchanged');assert.equal(shader.uniforms.arenaDetailAtlas.value,atlas);
assert.match(shader.vertexShader,/arenaDetailRest=position/);assert.match(shader.fragmentShader,/texture2D\(arenaDetailAtlas/);assert.match(shader.fragmentShader,/normal=arenaDetailNormal/);assert.ok(color.equals(m.color));
console.log('V126 original shared linear/mipmapped athlete detail atlas, normalized region buffer and composable palette-preserving shader PASS');
