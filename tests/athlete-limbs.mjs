import * as THREE from '../three.module.min.js';import {athleteLimbGeometry} from '../assets/athlete-limbs.js';import assert from 'node:assert/strict';
for(const kind of ['arm','leg']){
 const g=athleteLimbGeometry(THREE,kind,1),mir=athleteLimbGeometry(THREE,kind,-1),p=g.attributes.position,q=mir.attributes.position,w=g.attributes.skinWeight,ix=g.index.array;
 assert(p.count>350&&ix.length>1500&&p.count===q.count&&w.count===p.count);
 let outward=0,minY=Infinity,maxY=-Infinity;
 for(let i=0;i<p.count;i++){assert(Math.abs(p.getX(i)+q.getX(i))<1e-6);assert.equal(p.getY(i),q.getY(i));assert.equal(p.getZ(i),q.getZ(i));assert(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6);assert(w.getX(i)>=0&&w.getY(i)>=0);minY=Math.min(minY,p.getY(i));maxY=Math.max(maxY,p.getY(i));}
 for(let i=0;i<ix.length;i+=3){const a=new THREE.Vector3().fromBufferAttribute(p,ix[i]),b=new THREE.Vector3().fromBufferAttribute(p,ix[i+1]),c=new THREE.Vector3().fromBufferAttribute(p,ix[i+2]),n=b.clone().sub(a).cross(c.clone().sub(a)),rad=a.clone().add(b).add(c);rad.y=0;if(n.dot(rad)>0)outward++;}
 assert(outward/(ix.length/3)>.98);assert(minY>(kind==='arm'?-.58:-.85)&&maxY<(kind==='arm'?-.14:-.25));
 console.log('ANATOMICAL LIMB PASS',{kind,vertices:p.count,triangles:ix.length/3,outward,minY,maxY});
}
