import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const file=fs.readFileSync(new URL('../assets/grab3d-racket/racket.glb',import.meta.url));
assert.equal(file.toString('ascii',0,4),'glTF');assert.equal(file.readUInt32LE(8),file.length);
const n=file.readUInt32LE(12),g=JSON.parse(file.toString('utf8',20,20+n)),bin=28+n;
const p=g.meshes[0].primitives;assert.equal(p.length,3);assert.equal(p.slice(0,2).reduce((sum,q)=>sum+g.accessors[q.indices].count/3,0),4392);assert.equal(g.accessors[p[2].indices].count/3,864);assert.equal(g.materials[p[2].material].name,'ArenaStringGrommets');assert.equal(g.extras.arenaDetail.actualStringEndpoints,72);assert.equal(g.images.length,3);
assert.equal(g.materials[1].name,'Grab3DFrame');const bounds=p.map(q=>g.accessors[q.attributes.POSITION]);
assert.ok(Math.abs(Math.min(...bounds.map(q=>q.min[1])))<1e-5);assert.ok(Math.abs(Math.max(...bounds.map(q=>q.max[1]))-.827)<1e-5);
const hash=createHash('sha256');for(const q of p.slice(0,2)){for(const [,i] of [...Object.entries(q.attributes).sort(([a],[b])=>a.localeCompare(b)),['indices',q.indices]]){const a=g.accessors[i],v=g.bufferViews[a.bufferView];hash.update(file.subarray(bin+v.byteOffset,bin+v.byteOffset+v.byteLength));}}assert.equal(hash.digest('hex'),'d39972c063378f22d96ac324b7153071cc82030b44f606b4377f8389fa0250a0','all original position, normal, UV and index bytes unchanged');
const detail=bounds[2];assert.ok(detail.min[1]>.43&&detail.max[1]<.828,'added grommets never enter the grip or shaft region');
const frame=bounds[1];assert.ok(Math.abs((frame.min[1]+frame.max[1])/2-.63)<.001);assert.ok(Math.abs(frame.max[0]-.155)<.001&&Math.abs(frame.min[0]+.155)<.001);
for(const q of p){const a=g.accessors[q.attributes.POSITION],v=g.bufferViews[a.bufferView],b=bin+v.byteOffset;for(let k=0;k<a.count;k++){const x=file.readFloatLE(b+12*k),y=file.readFloatLE(b+12*k+4),z=file.readFloatLE(b+12*k+8);assert.ok(Math.abs(x)<.156&&y>=0&&y<.828&&Math.abs(z)<.025);}}
console.log('Grab3D exact original racket geometry PASS 4392 original triangles + 864 endpoint grommet triangles; contact datum, handle and grip geometry unchanged');
