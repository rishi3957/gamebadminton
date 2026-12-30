import fs from 'node:fs';
import assert from 'node:assert/strict';
import * as T from '../three.module.min.js';
import {buildPlayerNewPro,proJointNames} from '../assets/playernew-pro-rig.js';
import {proStrokeGuide,proMotionFlow,PLAYERNEW_PRO_READY,proReadyCarriage,proReadyPelvisCorrection} from '../assets/playernew-pro-motion.js';
import {badmintonStrokeNames,sampleKineticWhipStroke} from '../assets/badminton-kinetics.js';
import {normalizeProLook,buildProAccessories} from '../assets/playernew-pro-look.js';
const bytes=fs.readFileSync(new URL('../assets/playernew-source.glb',import.meta.url)),n=bytes.readUInt32LE(12),doc=JSON.parse(bytes.subarray(20,20+n)),bin=bytes.subarray(28+n);
assert.equal(doc.skins,undefined);assert.equal(doc.animations,undefined);
const read=i=>{const a=doc.accessors[i],v=doc.bufferViews[a.bufferView],components=({SCALAR:1,VEC2:2,VEC3:3})[a.type],stride=v.byteStride||components*(a.componentType===5126?4:2),offset=(v.byteOffset||0)+(a.byteOffset||0),out=a.componentType===5126?new Float32Array(a.count*components):new Uint16Array(a.count*components);for(let j=0;j<a.count;j++)for(let c=0;c<components;c++)out[j*components+c]=a.componentType===5126?bin.readFloatLE(offset+j*stride+c*4):bin.readUInt16LE(offset+j*stride+c*2);return new T.BufferAttribute(out,components);};
const pr=doc.meshes[0].primitives[0],g=new T.BufferGeometry();for(const [k,s] of [['POSITION','position'],['NORMAL','normal'],['TEXCOORD_0','uv']])g.setAttribute(s,read(pr.attributes[k]));g.setIndex(read(pr.indices));const model=new T.Group();model.add(new T.Mesh(g,new T.MeshStandardMaterial()));
const runtime=buildPlayerNewPro(model),scene=runtime.scene;assert.deepEqual(runtime.animations,[]);assert.equal(runtime.sportsMotion,null);let skin,bones={};scene.traverse(o=>{if(o.isSkinnedMesh)skin=o;if(o.isBone)bones[o.name]=o;});
assert.ok(skin&&Object.keys(bones).length===17);assert.deepEqual(skin.skeleton.bones.map(b=>b.name),proJointNames);assert.equal(skin.geometry.attributes.position.count,47310);assert.deepEqual(skin.geometry.index.array,g.index.array);assert.deepEqual(skin.geometry.attributes.uv.array,g.attributes.uv.array);assert.ok(Math.abs(scene.userData.runtimeRig.height-1.82)<1e-5);
const w=skin.geometry.attributes.skinWeight,i=skin.geometry.attributes.skinIndex,used=new Set();for(let a=0;a<w.count;a++){let sum=0;for(let j=0;j<4;j++){const f=w.getComponent(a,j),b=i.getComponent(a,j);assert.ok(Number.isFinite(f)&&f>=0&&b<17);sum+=f;if(f>.01)used.add(b);}assert.ok(Math.abs(sum-1)<1e-6);}
assert.equal(used.size,17);assert.ok(skin.geometry.morphAttributes.position.every(a=>a.array.some(n=>Math.abs(n)>1e-5)&&a.array.every(Number.isFinite)));
for(const side of ['Left','Right'])for(const [a,b] of [['UpperArm','LowerArm'],['LowerArm','Hand'],['UpperLeg','LowerLeg'],['LowerLeg','Foot']]){const parent=bones[side+a],child=bones[side+b],len=child.position.length();assert.ok(len>.15&&len<.5,side+b);parent.rotation.z+=.7;scene.updateMatrixWorld(true);assert.ok(Math.abs(parent.getWorldPosition(new T.Vector3()).distanceTo(child.getWorldPosition(new T.Vector3()))-len)<1e-7);}
const uniform={value:0},gear=buildProAccessories(scene,bones,[uniform]);assert.deepEqual(normalizeProLook({pattern:'not-valid',headwear:'visor',wristband:'on'}),{pattern:'solid',headwear:'visor',wristband:'on'});gear.apply({pattern:'diagonal',headwear:'headband',wristband:'on'});assert.equal(uniform.value,1);assert.ok(gear.band.visible&&gear.cuffs.visible&&!gear.visor.visible);gear.apply({});assert.ok(!gear.band.visible&&!gear.visor.visible&&!gear.cuffs.visible);
const base={hand:[.30,1.12,-.39],tip:[.43,1.69,-.58],off:[-.4,1.1,-.22],twist:0,lean:.23};
let samples=0,distinct=0;
for(const type of [...badmintonStrokeNames,"forehandLowDrop","backhandLowDrop","forehandLift","backhandLift","rearBackhand","rearBackhandSmash","rearBackhandDrop"]){
 for(let q=0;q<=100;q++){const t=q/100,a=proStrokeGuide({type,phase:'dry',t,base,duration:.5});assert.ok([...a.hand,...a.tip,...a.off,...a.hip,...a.elbow,a.twist,a.lean,a.roll].every(Number.isFinite),type);samples++;}
 const a=proStrokeGuide({type,phase:'prep',t:.63,base}),b=sampleKineticWhipStroke({type,phase:'prep',t:.63,base});if(a.hand.some((v,i)=>Math.abs(v-b.hand[i])>.001))distinct++;
 const impact=proStrokeGuide({type,phase:'prep',t:1,base});assert.deepEqual(impact, sampleKineticWhipStroke({type,phase:'prep',t:1,base}),'impact seed stays authoritative');
 const f=proMotionFlow(null,a,.016).state,g=proMotionFlow(f,impact,.016,{impact:true});assert.deepEqual(g.pose,impact);
}
assert.ok(distinct>=15);console.log('PLAYERNEW PRO RUNTIME RIG + SKIN + MORPHS + LOOK + ALL STROKES PASS',{samples,distinct,joints:used.size});

// The new low guard defines the SAME preparation start and recovery end
// across the stroke family. Preparation's exact contact key is unchanged.
const readyGuide=proReadyCarriage([.2,1.3,-.1]);assert.ok(readyGuide.hand[1]<1.1&&readyGuide.tip[0]<0&&readyGuide.tip[2]<-.6);
const legs=[{hip:{x:-.10,y:.90,z:0},ankle:{x:-.238,y:.13,z:.065},upper:.414,lower:.366},{hip:{x:.10,y:.90,z:0},ankle:{x:.238,y:.13,z:-.065},upper:.414,lower:.366}];
const correction=proReadyPelvisCorrection(legs);assert.ok(correction<-.07&&correction>-.13);
for(const type of [...badmintonStrokeNames,'forehandLowDrop','backhandLowDrop','forehandLift','backhandLift','rearBackhand','rearBackhandSmash','rearBackhandDrop']){
 const ready=proStrokeGuide({type,phase:'prep',t:0,base:PLAYERNEW_PRO_READY}),recovered=proStrokeGuide({type,phase:'post',t:1,base:PLAYERNEW_PRO_READY});
 for(const k of ['hand','tip','off','elbow']){assert.deepEqual(ready[k],PLAYERNEW_PRO_READY[k],type+' ready '+k);assert.deepEqual(recovered[k],PLAYERNEW_PRO_READY[k],type+' recovery '+k);}
 assert.deepEqual(proStrokeGuide({type,phase:'prep',t:1,base:PLAYERNEW_PRO_READY}),proStrokeGuide({type,phase:'prep',t:1,base}),type+' exact impact unchanged');
}
console.log('PLAYERNEW PRO LOW READY + ALL STROKE ENDPOINTS PASS');
