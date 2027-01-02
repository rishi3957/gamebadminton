/* Original floor-projected athlete shadow. One small alpha texture per actor,
 * rendered from the actual skinned skeleton rather than a second WebGL pass.
 * Rendering only: never touches physics, shot reach, animation or scoring. */
export const SHADOW_SPAN=3.2,SHADOW_RESOLUTION=128;
export function projectGround(point,light={x:.10,z:.38}){const y=Math.max(0,point.y);return {x:point.x-y*light.x,z:point.z-y*light.z};}
const bones=['Head','Neck','Chest','Hips','LeftUpperArm','LeftLowerArm','LeftHand','RightUpperArm','RightLowerArm','RightHand','LeftUpperLeg','LeftLowerLeg','LeftFoot','RightUpperLeg','RightLowerLeg','RightFoot'];
const segments=[['Neck','Chest',.28],['Chest','Hips',.35],['LeftUpperArm','RightUpperArm',.24],['LeftUpperArm','LeftLowerArm',.13],['LeftLowerArm','LeftHand',.10],['RightUpperArm','RightLowerArm',.13],['RightLowerArm','RightHand',.10],['LeftUpperLeg','LeftLowerLeg',.16],['LeftLowerLeg','LeftFoot',.12],['RightUpperLeg','RightLowerLeg',.16],['RightLowerLeg','RightFoot',.12]];
export function createGroundShadow(THREE,scene,resolution=SHADOW_RESOLUTION){
 resolution=resolution===64?64:SHADOW_RESOLUTION;
 const canvas=document.createElement('canvas'),mask=document.createElement('canvas');canvas.width=canvas.height=mask.width=mask.height=resolution;
 const c=canvas.getContext('2d'),m=mask.getContext('2d');if(!c||!m)return null;
 const map=new THREE.CanvasTexture(canvas);map.generateMipmaps=false;map.minFilter=THREE.LinearFilter;map.magFilter=THREE.LinearFilter;
 const material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,depthTest:true,color:0xffffff,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-1});
 const plane=new THREE.Mesh(new THREE.PlaneGeometry(SHADOW_SPAN,SHADOW_SPAN),material);plane.rotation.x=-Math.PI/2;plane.visible=false;plane.renderOrder=1;scene.add(plane);
 return {plane,material,map,canvas,mask,c,m,positions:Object.fromEntries(bones.map(name=>[name,new THREE.Vector3()])),last:-1000,stats:null};
}
// Distribute dynamic canvas texture uploads across mobile render frames.
 // A phase-aligned slot maintains each shadow's usual refresh frequency
 // rather than repainting all players on the same callback every 125ms.
export function shadowRefreshDue(now,last,interval,stagger=null){
 if(stagger===null)return now-last>=interval;
 return Math.floor((now+stagger)/interval)!==Math.floor((last+stagger)/interval);
}
export function paintGroundShadow(shadow,actor,now,force=false,{light={x:.10,z:.38},interval=85,contactOnly=false,stagger=null}={}){
 if(!shadow)return false;const {plane,positions,c,m,canvas,mask}=shadow;
 if(!actor.root.visible||!actor.pro?.bones){plane.visible=false;return false;}
 if(!Number.isFinite(actor.root.position.x)||!Number.isFinite(actor.root.position.z)){plane.visible=false;return false;}
 plane.visible=true;plane.position.set(actor.root.position.x,.049,actor.root.position.z);
 if(!force&&shadow.contactOnly===contactOnly&&!shadowRefreshDue(now,shadow.last,interval,stagger))return true;shadow.last=now;shadow.contactOnly=contactOnly;
 const resolution=canvas.width,half=resolution/2,scale=resolution/SHADOW_SPAN,cx=plane.position.x,cz=plane.position.z,pixels={};
 for(const name of contactOnly?['Head','LeftFoot','RightFoot']:bones){const bone=actor.pro.bones[name];if(!bone){plane.visible=false;return false;}bone.getWorldPosition(positions[name]);if(!Number.isFinite(positions[name].x)||!Number.isFinite(positions[name].y)||!Number.isFinite(positions[name].z)){plane.visible=false;return false;}const p=projectGround(positions[name],light);pixels[name]=[(p.x-cx)*scale+half,(p.z-cz)*scale+half];}
 const footYs=['LeftFoot','RightFoot'].map(n=>positions[n].y),airborne=Math.max(0,Math.min(...footYs)-.085);
 c.clearRect(0,0,canvas.width,canvas.height);
 // High has an actual synchronized shadow map: just add shoe contact
 // occlusion, not a second stale blurred copy of the athlete silhouette.
 if(!contactOnly){
  m.clearRect(0,0,mask.width,mask.height);m.fillStyle='#000';m.strokeStyle='#000';m.lineCap='round';m.lineJoin='round';
  for(const [a,b,width]of segments){m.beginPath();m.moveTo(...pixels[a]);m.lineTo(...pixels[b]);m.lineWidth=width*scale;m.stroke();}
  const head=pixels.Head;m.beginPath();m.ellipse(head[0],head[1],.115*scale,.12*scale,0,0,Math.PI*2);m.fill();
  for(const name of ['LeftFoot','RightFoot']){const p=pixels[name];m.beginPath();m.ellipse(p[0],p[1],.09*scale,.14*scale,0,0,Math.PI*2);m.fill();}
  c.save();try{c.globalAlpha=.35-Math.min(.13,airborne*.12);c.filter=`blur(${(1.2+Math.min(1.7,airborne*3))*resolution/SHADOW_RESOLUTION}px)`;c.drawImage(mask,0,0);}finally{c.restore();}
 }
 // Dense small contacts sit directly under actual grounded shoes, fading
 // continuously when the athlete leaps; not a static floating ellipse.
 for(const name of ['LeftFoot','RightFoot']){const p=positions[name],height=Math.max(0,p.y-.07),opacity=.38*Math.max(0,1-height/.18);if(opacity<.01)continue;const x=(p.x-cx)*scale+half,z=(p.z-cz)*scale+half,r=scale*.145;const g=c.createRadialGradient(x,z,1,x,z,r);g.addColorStop(0,`rgba(0,0,0,${opacity})`);g.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=g;c.fillRect(x-r,z-r,2*r,2*r);}
 shadow.map.needsUpdate=true;shadow.stats={footYs,airborne,head:pixels.Head.slice(),feet:['LeftFoot','RightFoot'].map(n=>pixels[n].slice()),position:[cx,cz],light:{...light},interval,contactOnly};return true;
}
