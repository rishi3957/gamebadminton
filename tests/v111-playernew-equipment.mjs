import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../three.module.min.js';
import {GLTFLoader} from '../assets/vendor/GLTFLoader.js';
import {createPlayerNewRacket,applyPlayerNewAppearance,setPlayerNewAppearance,setPlayerNewRacketColor,classifyPlayerNewVertex,PLAYERNEW_RACKET} from '../assets/playernew-equipment.mjs';

const racket=createPlayerNewRacket();
const bounds=new THREE.Box3().setFromObject(racket),size=bounds.getSize(new THREE.Vector3());
assert(Math.abs(racket.userData.sweetSpot.y-.63)<1e-6);
assert(size.x>=.23&&size.x<=.25);
assert(size.y*PLAYERNEW_RACKET.worldScale>=.66&&size.y*PLAYERNEW_RACKET.worldScale<=.69);
assert(size.z<.04);
assert(racket.getObjectByName('PlayerNew.StringBed').geometry.index.count>1000);
const frame=racket.getObjectByName('PlayerNew.OvalGraphiteFrame');
assert(frame.geometry.groups.length<=10);
setPlayerNewRacketColor(racket,'#fe7543');assert.equal(racket.userData.frameMaterial.color.getHexString(),'fe7543');
const expect=(x,h,z,arm,region)=>assert.equal(classifyPlayerNewVertex(x,h-.95164,z,arm)[2]>.5?classifyPlayerNewVertex(x,h-.95164,z,arm)[1]:classifyPlayerNewVertex(x,h-.95164,z,arm)[0],region);
expect(0,1.4,.1,0,'shirt');expect(.1,.9,.07,0,'shorts');expect(.32,1.29,0,1,'skin');expect(0,1.88,-.02,0,'hair');expect(.2,.07,.02,0,'shoes');
const file=process.env.PLAYERNEW_GLB||new URL('../assets/playernew-original.glb',import.meta.url).pathname;
if(fs.existsSync(file)){
 const bytes=fs.readFileSync(file);const gltf=await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');
 let mesh;gltf.scene.traverse(m=>{if(m.isSkinnedMesh)mesh=m});
 const original=mesh.geometry;const q=mesh.skeleton.bones.map(b=>b.quaternion.toArray());
 const state=applyPlayerNewAppearance(gltf.scene);assert.equal(state.meshes.length,1);
 for(const n of ['position','normal','skinIndex','skinWeight'])assert.deepEqual(mesh.geometry.attributes[n].array,original.attributes[n].array);
 assert.deepEqual(mesh.geometry.index.array,original.index.array);assert.deepEqual(mesh.skeleton.bones.map(b=>b.quaternion.toArray()),q);assert(!original.attributes.color);
 const attr=mesh.geometry.attributes.color;assert.equal(attr.count,141597);const data=attr.array.slice();const v=attr.version;
 setPlayerNewAppearance(gltf.scene,{});assert.equal(attr.version,v);setPlayerNewAppearance(gltf.scene,{shirt:0x775555});assert.notDeepEqual(attr.array,data);
 if(process.env.RENDER_COLORS)fs.writeFileSync(process.env.RENDER_COLORS,Buffer.from(data.buffer));
}
console.log('PLAYERNEW independent equipment/appearance passed',size.toArray());
