/* Small original procedural accessories for the native T-pose rig. They
 * follow existing head and wrist bones and are automatically replayed. */
import * as T from '../three.module.min.js';
const choices={pattern:['solid','diagonal','vented'],headwear:['none','headband','visor'],wristband:['off','on']};
export const defaultProLook=()=>({pattern:'solid',headwear:'none',wristband:'off'});
export function normalizeProLook(value={}){return Object.fromEntries(Object.entries(choices).map(([k,list])=>[k,list.includes(value[k])?value[k]:list[0]]));}
export function buildProAccessories(rig,bones,tints){
 const cloth=new T.MeshStandardMaterial({color:0x142b39,roughness:.88,metalness:0}),trim=new T.MeshStandardMaterial({color:0xc8eaff,roughness:.58});
 const attach=(bone,name)=>{const g=new T.Group();g.name=name;g.visible=false;bone.add(g);return g;};
 const mesh=(parent,geometry,material,x=0,y=0,z=0)=>{const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;};
 // Source head centre is a stable pivot. Fit oval bands around brow
 // rather than scaling or replacing any hair/head vertices.
 const band=attach(bones.Head,'ProHeadband'),visor=attach(bones.Head,'ProVisor');
 for(const parent of [band,visor]){
  const strip=mesh(parent,new T.CylinderGeometry(1,1,.026,48,1,true),cloth,0,.102,-.023);strip.scale.set(.094,1,.111);cloth.side=T.DoubleSide;
  const edge=mesh(parent,new T.TorusGeometry(1,.013,6,48),trim,0,.113,-.023);edge.rotation.x=Math.PI/2;edge.scale.set(.094,.111,.11);
 }
 const brim=mesh(visor,new T.SphereGeometry(1,32,12,0,Math.PI*2,0,Math.PI/2),cloth,0,.089,.081);brim.scale.set(.098,.012,.105);brim.rotation.x=-.06;
 const cuffs=attach(bones.RightLowerArm,'ProWristband'),delta=bones.RightHand.position.clone(),dir=delta.clone().normalize();
 cuffs.position.copy(delta).addScaledVector(dir,-.035);cuffs.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
 mesh(cuffs,new T.CylinderGeometry(.035,.035,.038,24,1,true),cloth);
 for(const y of [-.018,.018]){const ring=mesh(cuffs,new T.TorusGeometry(.035,.0025,8,24),trim,0,y,0);ring.rotation.x=Math.PI/2;}
 return {apply(value){const look=normalizeProLook(value);band.visible=look.headwear==='headband';visor.visible=look.headwear==='visor';cuffs.visible=look.wristband==='on';const p=choices.pattern.indexOf(look.pattern);for(const v of tints)v.value=p;return look;},band,visor,cuffs};
}
