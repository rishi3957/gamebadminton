/* Original model-specific runtime armature for the optional PlayerNew Pro.
 * The input is the user-supplied static T-pose. No third-party script,
 * skeleton, motion data or shader source is executed or redistributed.
 * +Z is the mesh's forward direction. Arena provides world targets and
 * contact constraints, so this armature is independent of match physics. */
import * as T from '../three.module.min.js';
const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Q=()=>new T.Quaternion();
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n)),smooth=(a,b,x)=>{let u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u);};
export const proJointNames=Object.freeze(['Hips','Spine','Chest','Neck','Head','LeftUpperArm','LeftLowerArm','LeftHand','RightUpperArm','RightLowerArm','RightHand','LeftUpperLeg','LeftLowerLeg','LeftFoot','RightUpperLeg','RightLowerLeg','RightFoot']);
const rightPalm=V(.139,0,.990).normalize(),leftPalm=V(-.01078,-.919853,.392115).normalize();
const shaft=V(.356337,.313252,.880283).normalize();
function quantile(a,p){a.sort((a,b)=>a-b);return a[Math.round((a.length-1)*p)];}
function centreSlice(pos,axis,center,width,accept){const c=[[],[],[]];for(let i=0;i<pos.count;i++){const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i),p=[x,y,z];if(Math.abs(p[axis]-center)<width&&accept(x,y,z))for(let k=0;k<3;k++)c[k].push(p[k]);}if(c[0].length<12)throw Error('PlayerNew Pro T-pose landmark not found');return V(...c.map(a=>(quantile(a,.10)+quantile(a,.90))/2));}
export function measurePlayerNewJoints(geometry){geometry.computeBoundingBox();const box=geometry.boundingBox,h=box.max.y-box.min.y,mx=(box.max.x+box.min.x)/2,w=(box.max.x-box.min.x)*.5,y=f=>box.min.y+f*h;
 const j={Hips:V(mx,y(.526),-.026*h),Spine:V(mx,y(.604),-.026*h),Chest:V(mx,y(.707),-.023*h),Neck:V(mx,y(.842),-.007*h),Head:V(mx,y(.891),.002*h)},p=geometry.attributes.position;
 for(const [side,sign] of [['Right',-1],['Left',1]]){
  const sx=mx+sign*.215*w,ex=mx+sign*.535*w,wx=mx+sign*.787*w;
  const high=(x,Y)=>Y>y(.735)&&Y<y(.85),onSide=x=>sign*(x-mx)>0;
  j[side+'UpperArm']=V(sx,y(.791),-.022*h);
  j[side+'LowerArm']=centreSlice(p,0,ex,.023*w,high);j[side+'LowerArm'].x=ex;
  j[side+'Hand']=centreSlice(p,0,wx,.021*w,high);j[side+'Hand'].x=wx;
  j[side+'UpperLeg']=V(mx+sign*.058*h,y(.511),-.019*h);
  j[side+'LowerLeg']=centreSlice(p,1,y(.279),.021*h,onSide);j[side+'LowerLeg'].y=y(.279);
  j[side+'Foot']=centreSlice(p,1,y(.075),.018*h,onSide);j[side+'Foot'].y=y(.075);
 }
 return {j,h,mx,w,minY:box.min.y};
}
export function proWeights(x,y,z,fit){const {j,h,mx,w,minY}=fit,ny=(y-minY)/h,side=x<mx?'Right':'Left',ax=Math.abs(x-mx)/w,weights=new Float32Array(17);
 const add=(k,n)=>{weights[proJointNames.indexOf(k)]+=Math.max(0,n);};
 const arm=smooth(.15,.33,ax)*smooth(.717,.771,ny)*(1-smooth(.848,.876,ny));
 const leg=1-smooth(.405,.522,ny),body=(1-arm)*(1-leg),spine=smooth(.51,.60,ny),chest=smooth(.59,.71,ny),neck=smooth(.80,.85,ny)*(1-smooth(.045,.09,Math.abs(x-mx)/h)),head=smooth(.84,.887,ny);
 add('Hips',body*(1-spine)*(1-head));add('Spine',body*spine*(1-chest)*(1-head));add('Chest',body*spine*chest*(1-neck)*(1-head));add('Neck',body*spine*chest*neck*(1-head));add('Head',body*head);
 const e=Math.abs(j[side+'LowerArm'].x-mx)/w,k=Math.abs(j[side+'Hand'].x-mx)/w,elbow=smooth(e-.065,e+.065,ax),wrist=smooth(k-.045,k+.055,ax);
 add(side+'UpperArm',arm*(1-elbow));add(side+'LowerArm',arm*elbow*(1-wrist));add(side+'Hand',arm*elbow*wrist);
 const knee=1-smooth(.244,.314,ny),ankle=1-smooth(.063,.108,ny),left=smooth(-.022*h,.022*h,x-mx);
 for(const [s,m] of [['Left',left],['Right',1-left]]){
  const share=(1-arm)*leg*m;add(s+'UpperLeg',share*(1-knee));add(s+'LowerLeg',share*knee*(1-ankle));add(s+'Foot',share*knee*ankle);
 }
 const ids=Array.from(weights.keys()).sort((a,b)=>weights[b]-weights[a]).slice(0,4),sum=ids.reduce((n,i)=>n+weights[i],0);
 return {ids,weights:ids.map(i=>weights[i]/Math.max(sum,1e-8))};
}
function handTargets(geometry,mesh,bones){const pos=geometry.attributes.position,norm=geometry.attributes.normal,idx=geometry.attributes.skinIndex,wt=geometry.attributes.skinWeight;
 const dp=[new Float32Array(pos.count*3),new Float32Array(pos.count*3)],dn=[new Float32Array(pos.count*3),new Float32Array(pos.count*3)];
 for(const [side,slot,palm] of [['Right',0,rightPalm],['Left',1,leftPalm]]){
  const bone=bones[side+'Hand'],bi=proJointNames.indexOf(side+'Hand'),q=bone.getWorldQuaternion(Q()),inv=q.clone().invert(),hinge=bone.getWorldPosition(V());
  const bend=side==='Right'?shaft.clone().addScaledVector(palm,-shaft.dot(palm)).normalize():V(.3,.1,.95).addScaledVector(palm,-V(.3,.1,.95).dot(palm)).normalize();
  const rotAxis=V().crossVectors(palm,bend).normalize(),radius=side==='Right'?.040:.064,knuckle=side==='Right'?.069:.065;
  for(let i=0;i<pos.count;i++){
   let influence=0;for(let k=0;k<4;k++)if(idx.getComponent(i,k)===bi)influence+=wt.getComponent(i,k);if(influence<.88)continue;
   const src=V().fromBufferAttribute(pos,i),p=src.clone().sub(hinge).applyQuaternion(inv),n=norm?V().fromBufferAttribute(norm,i).applyQuaternion(inv):null;
   const along=p.dot(palm),dist=Math.max(0,along-knuckle),gate=smooth(.88,1,influence);
   if(dist<1e-6)continue;
   const off=p.clone().addScaledVector(palm,-along),angle=dist/radius*(side==='Right'?1:.42)*gate;
   const arc=a=>palm.clone().multiplyScalar(knuckle+radius*Math.sin(a)).addScaledVector(bend,radius*(1-Math.cos(a))).add(off.clone().applyAxisAngle(rotAxis,a));
   if(side==='Right'){
    // Base grip and tiny additional closure; no digit scaling.
    const base=arc(angle*.87),full=arc(angle),worldBase=base.clone().applyQuaternion(q).add(hinge);
    pos.setXYZ(i,worldBase.x,worldBase.y,worldBase.z);
    full.sub(base).applyQuaternion(q).toArray(dp[slot],i*3);
    if(n){const nn=n.clone().applyAxisAngle(rotAxis,angle*.87).applyQuaternion(q),nf=n.clone().applyAxisAngle(rotAxis,angle).applyQuaternion(q);norm.setXYZ(i,nn.x,nn.y,nn.z);nf.sub(nn).toArray(dn[slot],i*3);}
   }else{
    // Free hand stays open for service, relaxes smoothly between strokes.
    const a=angle,delta=palm.clone().multiplyScalar(radius*Math.sin(a)-dist*.42).addScaledVector(bend,radius*(1-Math.cos(a))).add(off.clone().applyAxisAngle(rotAxis,a).sub(off));delta.applyQuaternion(q).toArray(dp[slot],i*3);
    if(n)n.clone().applyAxisAngle(rotAxis,a).sub(n).applyQuaternion(q).toArray(dn[slot],i*3);
   }
  }
 }
 pos.needsUpdate=true;if(norm)norm.needsUpdate=true;
 geometry.morphTargetsRelative=true;geometry.morphAttributes.position=dp.map(a=>new T.BufferAttribute(a,3));geometry.morphAttributes.normal=dn.map(a=>new T.BufferAttribute(a,3));geometry.computeBoundingBox();geometry.computeBoundingSphere();mesh.updateMorphTargets();
}
export function buildPlayerNewPro(source){
 let original=null;source.updateMatrixWorld(true);source.traverse(o=>{if(o.isMesh&&!original)original=o;});
 if(!original||original.isSkinnedMesh)throw Error('Expected the original static T-pose');
 const geometry=original.geometry.clone();geometry.applyMatrix4(original.matrixWorld);geometry.computeBoundingBox();const b=geometry.boundingBox,mid=(b.min.x+b.max.x)/2,scale=1.82/(b.max.y-b.min.y);
 geometry.translate(-mid,-b.min.y,0);geometry.scale(scale,scale,scale);
 const fit=measurePlayerNewJoints(geometry),j=fit.j,root=new T.Group(),bones={};root.name='PlayerNewProRuntimeRig';
 function add(name,parent){const bone=new T.Bone();bone.name=name;bone.position.copy(j[name]);if(parent)bone.position.sub(j[parent]);(parent?bones[parent]:root).add(bone);bones[name]=bone;return bone;}
 add('Hips');add('Spine','Hips');add('Chest','Spine');add('Neck','Chest');add('Head','Neck');
 for(const side of ['Left','Right']){add(side+'UpperArm','Chest');add(side+'LowerArm',side+'UpperArm');const hand=add(side+'Hand',side+'LowerArm');const axis=j[side+'Hand'].clone().sub(j[side+'LowerArm']).normalize();hand.quaternion.copy(Q().setFromUnitVectors(side==='Right'?rightPalm:leftPalm,axis));add(side+'UpperLeg','Hips');add(side+'LowerLeg',side+'UpperLeg');add(side+'Foot',side+'LowerLeg');}
 const pos=geometry.attributes.position,ids=new Uint16Array(pos.count*4),weights=new Float32Array(pos.count*4);
 for(let i=0;i<pos.count;i++){const a=proWeights(pos.getX(i),pos.getY(i),pos.getZ(i),fit);ids.set(a.ids,i*4);weights.set(a.weights,i*4);}
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
 const mat=original.material.clone();mat.name='PlayerNewProOriginal';mat.roughness=.76;mat.metalness=0;
 const mesh=new T.SkinnedMesh(geometry,mat);mesh.name='PlayerNewProBody';mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;root.add(mesh);
 root.updateMatrixWorld(true);mesh.bind(new T.Skeleton(proJointNames.map(n=>bones[n])));handTargets(geometry,mesh,bones);
 root.userData.runtimeRig={source:'static T-pose',joints:17,height:fit.h,unitScale:true};
 return {scene:root,animations:[],sportsMotion:null,racketAsset:null};
}
