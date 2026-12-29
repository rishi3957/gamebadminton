import assert from 'node:assert/strict';
import fs from 'node:fs';
const file=fs.readFileSync(new URL('../assets/grab3d-racket/racket.glb',import.meta.url));
assert.equal(file.toString('ascii',0,4),'glTF');assert.equal(file.readUInt32LE(8),file.length);
const n=file.readUInt32LE(12),g=JSON.parse(file.toString('utf8',20,20+n)),bin=28+n;
const p=g.meshes[0].primitives;assert.equal(p.length,2);assert.equal(p.reduce((sum,q)=>sum+g.accessors[q.indices].count/3,0),4392);assert.equal(g.images.length,3);
assert.equal(g.materials[1].name,'Grab3DFrame');const bounds=p.map(q=>g.accessors[q.attributes.POSITION]);
assert.ok(Math.abs(Math.min(...bounds.map(q=>q.min[1])))<1e-5);assert.ok(Math.abs(Math.max(...bounds.map(q=>q.max[1]))-.827)<1e-5);
const frame=bounds[1];assert.ok(Math.abs((frame.min[1]+frame.max[1])/2-.63)<.001);assert.ok(Math.abs(frame.max[0]-.155)<.001&&Math.abs(frame.min[0]+.155)<.001);
for(const q of p){const a=g.accessors[q.attributes.POSITION],v=g.bufferViews[a.bufferView],b=bin+v.byteOffset;for(let k=0;k<a.count;k++){const x=file.readFloatLE(b+12*k),y=file.readFloatLE(b+12*k+4),z=file.readFloatLE(b+12*k+8);assert.ok(Math.abs(x)<.156&&y>=0&&y<.828&&Math.abs(z)<.025);}}
console.log('Grab3D exact racket geometry PASS 4392 triangles, contact datum and bounded handle retained');
