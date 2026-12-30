import assert from 'node:assert/strict';
import {proCourtCameraTarget as target} from '../assets/pro-court-camera.mjs';
for(const aspect of [.38,.46,.85,1,1.6,2.2])for(const doubles of [false,true])for(const x of [-2.9,0,2.9])for(const z of [.55,3.5,6.6])for(const yaw of [-1.12,0,1.12]){
 const a=target({x,z,aspect,doubles,yaw,marker:{x:-x,z},shuttleY:3.4});
 assert.ok([...a.position,...a.target,a.fov].every(Number.isFinite));
 assert.ok(a.position[2]>z&&a.position[1]>.6&&a.fov>=45&&a.fov<=55);
 const b=target({x:-x,z,aspect,doubles,yaw:-yaw,marker:{x,z},shuttleY:3.4});
 assert.ok(Math.abs(a.position[0]+b.position[0])<1e-9&&Math.abs(a.target[0]+b.target[0])<1e-9);
 if(yaw===0)assert.ok(Math.abs(a.position[0]-x)<1e-9&&a.target[2]<z);
}
console.log('PRO COURT CAMERA PASS: player anchor, symmetric orbit, portrait/landscape and bounded targets');
