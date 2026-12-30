import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../three.module.min.js';
import {ExactMotionController,exactRigGeometry} from '../assets/reference-engine/characters-BhVrNo1b.js';
import {buildPlayerNewExact,exactSimState} from '../assets/playernew-exact-rig.js';
const bytes=fs.readFileSync(new URL('../assets/playernew-source.glb',import.meta.url)),n=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+n)),bin=bytes.subarray(28+n);
const read=i=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],components=({SCALAR:1,VEC2:2,VEC3:3})[a.type],stride=v.byteStride||components*(a.componentType===5126?4:2),offset=(v.byteOffset||0)+(a.byteOffset||0),out=a.componentType===5126?new Float32Array(a.count*components):new Uint16Array(a.count*components);for(let j=0;j<a.count;j++)for(let c=0;c<components;c++)out[j*components+c]=a.componentType===5126?bin.readFloatLE(offset+j*stride+c*4):bin.readUInt16LE(offset+j*stride+c*2);return new T.BufferAttribute(out,components);};
const pr=doc.meshes[0].primitives[0],g=new T.BufferGeometry();for(const [k,s] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv']])g.setAttribute(s,read(pr.attributes[k]));g.setIndex(read(pr.indices));const source=new T.Group();source.add(new T.Mesh(g,new T.MeshStandardMaterial()));
const original=exactRigGeometry(source),template=buildPlayerNewExact(source);const bones={},meshes=[];template.scene.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isSkinnedMesh)meshes.push(o);});assert.equal(Object.keys(bones).length,17);assert.equal(meshes[0].geometry.attributes.position.count,47310);
assert.deepEqual(meshes[0].geometry.attributes.skinIndex.array,original.meshes[0].geometry.attributes.skinIndex.array);
assert.deepEqual(meshes[0].geometry.attributes.skinWeight.array,original.meshes[0].geometry.attributes.skinWeight.array);
const parent=new T.Group(),group=new T.Group();parent.add(group);group.add(template.scene);const racket=new T.Group();bones.RightHand.add(racket);parent.position.set(.85,0,3.5);
const exact=template.exact.create(),viz={bones,group,racket,scale:template.exact.meta.scale},actor={root:parent,side:1,vx:0,vz:0,stroke:'ready',swing:0,swingAge:0,motion:{},contactPos:null};
const independent=new ExactMotionController;independent.reset();
for(let i=0;i<70;i++){
 actor.motion.breathPhase=i/60;let serving=false;const phase=i<20?'ready':'flight';
 if(i>=45){actor.stroke='backhandSmash';actor.swingMode='contact';actor.swingAge=(i-45)/60;actor.swing=Math.max(0,.42-actor.swingAge);actor.contactPos=new T.Vector3(.38,2.35,3.4);actor.visualOutgoing=new T.Vector3(-3,-12,-25);}
 const input={matchId:'test',id:'arena-0',energy:92,charging:i>20&&i<45,power:.68,shuttle:{active:phase==='flight',inPlay:phase==='flight',lastHitSide:'A',lastHitBy:'arena-1',lastShotType:'clear',vel:new T.Vector3(0,-2,12)}};
 const info={phase,serving,preview:i>20?'backhandSmash':null,shuttle:new T.Vector3(.38,2.35,3.4),exactInput:input};
 const actual=exact.apply(viz,actor,info,1/60),{sim,bird}=exact.lastInput;
 const direct=independent.update(sim,1/60,sim.facingYaw,template.exact.meta.metrics,info.shuttle,serving,bird,phase==='ready'&&!serving,sim.pos).pose;
 assert.deepEqual({...actual},{...direct},'adapter pose is directly original wf at frame '+i);
 if(i===45){assert.equal(bird.lastShotType,'smash');assert.equal(sim.swingKind,'swing_backhand');assert.equal(exact.motion.backhandSmash,1,'actual reference power branch');}
}
console.log('V102 EXACT VENDOR Bf SKIN + wf POSE PARITY PASS (70 FRAMES)');
