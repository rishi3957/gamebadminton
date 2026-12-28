import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from '../three.module.min.js';
import {anatomicalGripChain} from '../assets/contact-chain.js';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/native-grip-chain-v48.json',import.meta.url),'utf8'));
const V=a=>new THREE.Vector3(...a),angle=j=>j[2].clone().sub(j[1]).angleTo(j[3].clone().sub(j[2]))*180/Math.PI;
for(const row of fixture.cases){const j=row.points.map(V),fixed=anatomicalGripChain(j,row.lengths),before=angle(j),after=angle(fixed);assert.ok(fixed[0].distanceTo(j[0])<1e-10&&fixed[3].distanceTo(j[3])<1e-10,'same exact shoulder and tip');for(let i=0;i<3;i++)assert.ok(Math.abs(fixed[i].distanceTo(fixed[i+1])-row.lengths[i])<1e-7,'exact link lengths');if(before<=95)assert.equal(fixed,j,'ordinary poses unaffected');else assert.ok(after<before&&after<=Math.max(95,before-1),'actual reverse wrist reduced within geometry');if(before>=108)assert.ok(after<=85.001,'severe real edge brought to bounded shaft angle');console.log('NATIVE GRIP',row.label,before.toFixed(3),after.toFixed(3));}
// A close shoulder-to-tip configuration can legitimately require a large wrist bend.
// The solver still preserves its available anatomical links/endpoints, never fabricating reach.
const impossible=[V([0,0,0]),V([.345,0,0]),V([.345+.188,0,0]),V([.345+.188-.582,0,0])],r=anatomicalGripChain(impossible,[.345,.188,.582]);assert.ok(r[0].equals(impossible[0])&&r[3].equals(impossible[3]));for(let i=0;i<3;i++)assert.ok(Math.abs(r[i].distanceTo(r[i+1])-[.345,.188,.582][i])<1e-7);console.log('NATIVE GRIP GEOMETRY PASS');
// Sweep exact generated three-link chains over wrist/shoulder configurations.
// Verify endpoint invariance, exact segment lengths and monotone correction.
let changed=0,maxResidual=0;for(let shoulder=-155;shoulder<=155;shoulder+=5)for(let shaft=0;shaft<=180;shaft+=3){const l=[.345831788,.187820124,.582],a=V([0,0,0]),e=V([l[0],0,0]),u=shoulder*Math.PI/180,b=shaft*Math.PI/180,w=e.clone().add(V([Math.cos(u)*l[1],Math.sin(u)*l[1],0])),t=w.clone().add(V([Math.cos(u+b)*l[2],Math.sin(u+b)*l[2],0])),j=[a,e,w,t],fixed=anatomicalGripChain(j,l);if(fixed!==j)changed++;assert.ok(fixed[0].equals(a)&&fixed[3].equals(t));for(let i=0;i<3;i++){const err=Math.abs(fixed[i].distanceTo(fixed[i+1])-l[i]);maxResidual=Math.max(maxResidual,err);assert.ok(err<1e-7);}assert.ok(angle(fixed)<=angle(j)+.001,`no increased reverse shaft angle ${shoulder}/${shaft} ${angle(j)} -> ${angle(fixed)}`);}assert.ok(changed>500);console.log('NATIVE GRIP SWEEP PASS',{changed,maxResidual});
