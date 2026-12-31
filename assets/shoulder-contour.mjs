/* Render-only canonical shoulder correction. The original jersey carries an
 * oversized upper-arm cap. As the arm swings beside the body that cap reads
 * as a raised hump. Taper the upper yoke and keep the collar-side part of the
 * shoulder on the chest, while preserving the sleeve cuff, skeleton and IK. */
const clamp=v=>Math.max(0,Math.min(1,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function shoulderMask(x,y){
 const a=Math.abs(x);
 return smooth(.083,.164,a)*(1-smooth(.236,.277,a))*smooth(1.325,1.405,y)*(1-smooth(1.47,1.525,y));
}
export function relaxedShoulderVertex(x,y,z){
 const m=shoulderMask(x,y),sign=x<0?-1:1;
 // Reduce the top of the sleeve rather than translating the bone or
 // pulling down the entire chest. Leave neckline, armpit, cuff and face.
 return [x-sign*.015*m,y-.036*m,z-(z+.043)*.15*m];
}
export function refineRelaxedShoulders(mesh){
 const g=mesh?.geometry,kind=mesh?.material?.name,p=g?.attributes?.position;
 if(!p||!['ArenaJersey','ArenaGrabBody'].includes(kind)||g.userData.relaxedShoulderV114)return false;
 const n=g.attributes.normal,indices=g.attributes.skinIndex,weights=g.attributes.skinWeight,bones=mesh.skeleton?.bones??[],chest=bones.findIndex(b=>b.name==='Chest'),upper=new Set(bones.map((b,i)=>/^(Left|Right)UpperArm$/.test(b.name)?i:-1).filter(i=>i>=0));
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 let changed=0;
 for(let i=0;i<p.count;i++){
  const base=[p.getX(i),p.getY(i),p.getZ(i)],mask=shoulderMask(base[0],base[1]);if(mask<1e-5)continue;
  const q=relaxedShoulderVertex(...base);p.setXYZ(i,...q);changed++;
  // Anchor just the upper cloth-yoke transition, not the swinging sleeve.
  // Preserve normalized weights and all unrelated joints. Only transfer
  // when Chest already has an influence, so no joint slot is discarded.
  if(chest>=0&&weights&&indices){const ids=[indices.getX(i),indices.getY(i),indices.getZ(i),indices.getW(i)],w=[weights.getX(i),weights.getY(i),weights.getZ(i),weights.getW(i)],slot=ids.indexOf(chest);
   if(slot>=0){for(let j=0;j<4;j++)if(upper.has(ids[j])){const amount=w[j]*.38*mask;w[j]-=amount;w[slot]+=amount;}weights.setXYZW(i,...w);}
  }
  // Transport the authored normal through the local surface deformation;
  // recomputing normals across UV seams would create new visible creases.
  if(n){const e=.0005,deriv=[];for(let j=0;j<3;j++){const a=base.slice(),b=base.slice();a[j]+=e;b[j]-=e;const up=relaxedShoulderVertex(...a),dn=relaxedShoulderVertex(...b);deriv.push(up.map((v,k)=>(v-dn[k])/(2*e)));}
   const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i),a=cross(deriv[1],deriv[2]),b=cross(deriv[2],deriv[0]),c=cross(deriv[0],deriv[1]),v=a.map((x,k)=>x*nx+b[k]*ny+c[k]*nz),len=Math.hypot(...v)||1;n.setXYZ(i,...v.map(x=>x/len));}
 }
 if(changed){p.needsUpdate=true;if(n)n.needsUpdate=true;if(weights)weights.needsUpdate=true;g.computeBoundingSphere();if(g.boundingBox)g.computeBoundingBox();}
 g.userData.relaxedShoulderV114=true;return !!changed;
}
