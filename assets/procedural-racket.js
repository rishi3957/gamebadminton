/** Original procedural tournament racket. No imported models, image maps or
 * DOM dependencies. Coordinates in metres: +Y shaft, XY stringbed, +Z normal.
 * Pivot is inside the grip; string-bed centre is the Arena contact datum .63. */
import * as THREE from '../three.module.min.js';
import {compactAthleteAssets} from './model-cache.mjs?v=167';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';

export const RACKET_DATUM=Object.freeze({contactY:.63,gripRadius:.021,gripStart:-.022,gripEnd:.190,headWidth:.266,headHeight:.334});
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const Y=V(0,1,0);
const standard=(color,roughness,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
function cylinder(a,b,r1,r2=r1,sides=12){
 const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r2,r1,d.length(),sides,1,false);
 g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y,d.normalize()));
 g.translate((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5);
 return g;
}
function pathTube(points,radius,segments=32,sides=6){return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),segments,radius,sides,false);}
function addBatch(root,name,parts,material){
 const combined=parts.length===1?parts[0]:mergeGeometries(parts);if(!combined)throw Error('Invalid procedural racket geometry');
 if(parts.length>1)for(const part of parts)part.dispose();
 const mesh=new THREE.Mesh(combined,material);mesh.name=name;mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);return mesh;
}

/** Build a separate, uniformly scaled group. Attach to the player's racketSocket.
 * Frame, grip tape and string materials are editable per racket instance. */
export function createBadmintonRacket({frameColor='#28bad1',gripColor='#1e252e',stringColor='#e8f1f1',accentColor='#f7f5ea',compact=compactAthleteAssets}={}){
 const root=new THREE.Group();root.name='ProceduralBadmintonRacket';
 const materials={frame:standard(frameColor,.31,.48),grip:standard(gripColor,.88),tape:standard('#485158',.82),shaft:standard('#303b48',.29,.68),accent:standard(accentColor,.42,.18),strings:standard(stringColor,.61),grommets:standard('#18232a',.7)};
 // Octagonal wrapped handle, flared butt and narrow conical cap.
 const profile=[[-.022,.024],[-.016,.026],[.002,.022],[.156,.021],[.182,.020],[.190,.015]];
 const grip=new THREE.LatheGeometry(profile.map(([y,r])=>new THREE.Vector2(r,y)),8);addBatch(root,'Grip', [grip],materials.grip);
 const tape=[];for(let lap=0;lap<8;lap++){
  const pts=[];for(let i=0;i<=32;i++){const a=i/32*Math.PI*2,ry=.0206+(.0014*(1-lap/8));pts.push(V(Math.cos(a)*ry,.002+lap*.021+i/32*.021,Math.sin(a)*ry));}tape.push(pathTube(pts,.00135,compact?18:48,compact?4:5));
 }
 addBatch(root,'HelicalGripTape',tape,materials.tape);
 addBatch(root,'ButtCapAndCollar',[cylinder(V(0,-.022,0),V(0,-.012,0),.025,.026,12),cylinder(V(0,.179,0),V(0,.195,0),.021,.014,12)],materials.accent);
 const shaftTop=.462;
 addBatch(root,'GraphiteShaft',[cylinder(V(0,.191,0),V(0,shaftTop,0),.0073,.0058,12),cylinder(V(0,.192,0),V(0,.228,0),.0095,.0073,12)],materials.shaft);
 // Badminton's compact T throat joins the shaft directly to the lower hoop.
 const cx=.133,cy=.167,y0=RACKET_DATUM.contactY;
 const throat=pathTube([V(-.033,.467,0),V(-.018,.456,0),V(0,.449,0),V(.018,.456,0),V(.033,.467,0)],.009,compact?12:20,compact?6:8);
 const ellipse=new THREE.EllipseCurve(0,y0,cx,cy,0,Math.PI*2,false,0);
 class Oval extends THREE.Curve {getPoint(t,out=new THREE.Vector3()){const p=ellipse.getPoint(t);return out.set(p.x,p.y,0);}}
 addBatch(root,'OvalHeadFrame',[new THREE.TubeGeometry(new Oval(),compact?40:64,.0095,compact?6:9,true),throat],materials.frame);
 const accents=[];for(const width of [-1,1])for(const center of [.12,.39]){
  const points=[];for(let i=0;i<=8;i++){const a=(center+i*.006)*Math.PI*2;points.push(V(width*cx*Math.sin(a),y0+cy*Math.cos(a),.009));}accents.push(pathTube(points,.0024,compact?6:14,compact?4:5));
 }
 addBatch(root,'FrameGraphicAccents',accents,materials.accent);
 // Individually woven over/under monofilament; endpoints remain inside hoop.
 const strings=[],grommets=[],rx=cx-.007,ry=cy-.007;
 for(let i=-7;i<=7;i++){
  const x=i*.0164,half=ry*Math.sqrt(1-(x/rx)**2),pts=[];
  const count=36;for(let j=0;j<=count;j++){const y=-half+2*half*j/count;pts.push(V(x,y0+y,.0007*Math.cos(Math.PI*y/.0178+i*Math.PI)));}
  strings.push(compact?cylinder(V(x,y0-half,0),V(x,y0+half,0),.00105,.00105,4):pathTube(pts,.00105,40,4));
  for(const sign of [-1,1])grommets.push(cylinder(V(x,y0+sign*half,-.003),V(x,y0+sign*half,.003),.0023,.0023,compact?4:7));
 }
 for(let i=-8;i<=8;i++){
  const y=i*.0178,half=rx*Math.sqrt(1-(y/ry)**2),pts=[];
  for(let j=0;j<=30;j++){const x=-half+2*half*j/30;pts.push(V(x,y0+y,-.0007*Math.cos(Math.PI*x/.0164+i*Math.PI)));}
  strings.push(compact?cylinder(V(-half,y0+y,0),V(half,y0+y,0),.00105,.00105,4):pathTube(pts,.00105,36,4));
  for(const sign of [-1,1])grommets.push(cylinder(V(sign*half,y0+y,-.003),V(sign*half,y0+y,.003),.0023,.0023,compact?4:7));
 }
 addBatch(root,'WovenStringBed',strings,materials.strings);addBatch(root,'StringGrommets',grommets,materials.grommets);
 root.userData.contactPoint=[0,RACKET_DATUM.contactY,0];root.userData.materials=materials;
 return root;
}
