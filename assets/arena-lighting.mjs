/* Original broadcast lighting and single-batch contact occlusion.
 * All coordinates are decorative, not simulation geometry. The shadow
 * quad shader costs one draw, rather than another light or full-screen pass. */
export const ARENA_LIGHTING=Object.freeze({
 // A brighter broadcast court with neutral white line/shuttle highlights.
 // Same light directions, physical shadows and material maps: no mid-match
 // exposure adaptation or quality-tier changes. Preserve the directional
 // key/fill ratio so muscle form and textured PVC remain visibly grounded.
 sky:0xdff0ff,ground:0x2b3942,ambient:.54,
 keyColor:0xfff9f0,keyIntensity:2.78,keyPosition:Object.freeze([-4.7,13,5.25]),
 fillColor:0xd0e6ff,fillIntensity:.55,fillPosition:Object.freeze([8,6,-3.6]),
 rimColor:0xbceeff,rimIntensity:1.04,rimPosition:Object.freeze([3.8,8.5,-10]),
 exposure:1.0
});
export const lightGroundSlope=position=>({x:position[0]/position[1],z:position[2]/position[1]});
const profiles=Object.freeze({
 judge:[.88,1.10,.52],serviceTable:[.98,.65,.44],desk:[1.06,.72,.49],
 station:[.94,1.15,.57],cooler:[.80,.70,.52],kit:[1.22,.67,.50]
});
// Footprints are positioned at the actual original layout. Elevated crates
// intentionally use the stand's shadow, not a second dark patch below it.
export function courtOcclusionFootprints(layout=[]){
 const rows=[
  {x:-3.17,z:0,w:.80,d:.91,yaw:0,alpha:.58},
  {x:3.17,z:0,w:.80,d:.91,yaw:0,alpha:.58},
  {x:-4.35,z:0,w:1.16,d:1.40,yaw:0,alpha:.53}
 ];
 for(const [kind,x,z,yaw=0] of layout){
  const sizes=profiles[kind];if(!sizes)continue;
  const [w,d,alpha]=sizes;rows.push({x,z,w,d,yaw,alpha});
 }
 // The advertising slabs sit on the apron, unlike floating overlays.
 for(const side of [-1,1])rows.push({x:side*5.67,z:0,w:.54,d:14.1,yaw:0,alpha:.21});
 rows.push({x:0,z:-8.65,w:11.4,d:.48,yaw:0,alpha:.17});
 return rows;
}
export function radialOcclusionBytes(size=64){
 const pixels=new Uint8Array(size*size*4);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const r=Math.hypot((x+.5-size/2)/(size/2),(y+.5-size/2)/(size/2));
  const t=Math.max(0,Math.min(1,(1-r)/.76)),a=t*t*(3-2*t);
  const i=(y*size+x)*4;pixels[i]=9;pixels[i+1]=17;pixels[i+2]=22;pixels[i+3]=Math.round(255*a);
 }
 return pixels;
}
export function createCourtOcclusion(THREE,scene,layout){
 const footprints=courtOcclusionFootprints(layout);
 const position=[],uv=[],color=[],index=[];
 for(const {x,z,w,d,yaw,alpha} of footprints){
  const c=Math.cos(yaw),s=Math.sin(yaw),offset=position.length/3;
  for(const [a,b,u,v] of [[-.5,-.5,0,0],[-.5,.5,0,1],[.5,.5,1,1],[.5,-.5,1,0]]){
   position.push(x+c*a*w+s*b*d,.030,z-s*a*w+c*b*d);
   uv.push(u,v);color.push(1,1,1,alpha);
  }
  index.push(offset,offset+1,offset+2,offset,offset+2,offset+3);
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(position,3));geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geometry.setAttribute('color',new THREE.Float32BufferAttribute(color,4));geometry.setIndex(index);geometry.computeBoundingSphere();
 const map=new THREE.DataTexture(radialOcclusionBytes(),64,64,THREE.RGBAFormat);map.needsUpdate=true;map.generateMipmaps=true;map.minFilter=THREE.LinearMipmapLinearFilter;map.magFilter=THREE.LinearFilter;map.colorSpace=THREE.SRGBColorSpace;
 const material=new THREE.MeshBasicMaterial({map,transparent:true,depthWrite:false,vertexColors:true,toneMapped:false});
 const mesh=new THREE.Mesh(geometry,material);mesh.name='ArenaBakedContactOcclusion';mesh.renderOrder=0;scene.add(mesh);return {mesh,footprints};
}
