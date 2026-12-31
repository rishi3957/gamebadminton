import assert from 'node:assert/strict';
import * as THREE from '../three.module.min.js';
import {OFFICIAL_ATTIRE,officialRole,getOfficialAttire,styleOfficialBody,decorateOfficial} from '../assets/official-attire.mjs';
assert.deepEqual([0,1,2,3,4,5].map(officialRole),['line','line','service','line','line','technical']);
assert.equal(new Set(Object.values(OFFICIAL_ATTIRE).map(v=>v.coat)).size,4);
assert.ok(OFFICIAL_ATTIRE.line.cap&&!OFFICIAL_ATTIRE.umpire.cap&&!OFFICIAL_ATTIRE.service.cap&&!OFFICIAL_ATTIRE.technical.cap);
assert.equal(getOfficialAttire('unknown'),OFFICIAL_ATTIRE.umpire);
for(const [role,look] of Object.entries(OFFICIAL_ATTIRE)){
 const mat=styleOfficialBody(new THREE.MeshLambertMaterial(),role,0xaaffcc);const shader={uniforms:{},fragmentShader:'void main() {\n#include <map_fragment>\n}'};mat.onBeforeCompile(shader);
 assert.equal(shader.uniforms.staffCoat.value.getHex(),look.coat);assert.equal(shader.uniforms.staffTrousers.value.getHex(),look.trousers);assert.equal(shader.uniforms.staffTie.value.getHex(),look.tie);
 assert.ok(shader.fragmentShader.includes('handArea')&&shader.fragmentShader.includes('fabric'));assert.equal(mat.userData.attire.role,role);
 const root=new THREE.Group(),head=new THREE.Group(),body=new THREE.Mesh(new THREE.BoxGeometry(1,1,1),mat);root.add(body,head);
 const parts=decorateOfficial(root,head,body,role);assert.equal(parts.length,look.cap?1:0);assert.equal(root.userData.attire.label,look.label);if(look.cap){assert.equal(parts[0].parent,head);assert.equal(parts[0].name,'ArenaLineOfficialCap');assert.ok(parts[0].geometry.boundingSphere.radius<.3);}
}
console.log('V123 distinct official attire roles and one-draw cap PASS');
