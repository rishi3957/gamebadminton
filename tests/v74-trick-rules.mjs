import assert from 'node:assert/strict';
import {isTrickStroke,isRescueTrick,isDeceptiveTrick,deceptiveTrickEligible,localStrokeCost,planShot} from '../server/match-rules.js';
import {netCrossingPosition} from '../server/shuttle-physics.js';
const high={localX:.22,localZ:-.20,height:2.26,energy:80,remaining:.04};
assert.ok(deceptiveTrickEligible(high));
for(const change of [{localX:-.25},{localX:.86},{localZ:.19},{localZ:-.86},{height:1.84},{energy:15},{remaining:.121},{remaining:-.241}])assert.equal(deceptiveTrickEligible({...high,...change}),false,JSON.stringify(change));
for(const s of ['behindBack','tweener','reverseSlice','fakeSmashDrop']) assert.ok(isTrickStroke(s));
for(const s of ['reverseSlice','fakeSmashDrop']){assert.ok(isDeceptiveTrick(s)&&!isRescueTrick(s));assert.ok(localStrokeCost('drop',.58,s)>localStrokeCost('drop',.58,'drop'));assert.ok(localStrokeCost('drop',.58,s)<localStrokeCost('smash',.58,'jumpSmash'));}
for(const side of [-1,1])for(const mode of ['singles','doubles']){
 const start={x:side*.9,y:2.22,z:side*3.75};
 const shot=(stroke,power,swipeAim)=>planShot({start,side,shot:'drop',stroke,serve:false,quality:.95,power,aim:side,controlled:true,jumping:false,energy:90,difficulty:2,mode,from:side===1?0:1,swipeAim,poweredSwipe:true,localFatigue:true,random:()=>.5});
 const cross=r=>netCrossingPosition({a:start,b:r.velocity.landing,...r.velocity,duration:r.duration}).p.y;
 const r=shot('reverseSlice',.58,1),f=shot('fakeSmashDrop',.58,-1);
 assert.ok(r.intended.x*side<-.9,'slice goes crosscourt even though right selects it');
 assert.ok(Math.abs(f.intended.x-start.x)<.001,'fake smash goes straight');
 assert.ok(Math.abs(r.intended.z)>Math.abs(f.intended.z)+.25,'distinct court depth');
 for(const s of ['reverseSlice','fakeSmashDrop']){
  const low=shot(s,.12,0),normal=shot(s,.58,0),high=shot(s,.95,0);
  assert.ok(cross(low)<1.55&&cross(normal)>1.55);
  assert.ok(Math.abs(high.intended.z)>Math.abs(normal.intended.z));assert.ok(Math.abs(normal.intended.x)<(mode==='doubles'?3.05:2.59));
 }
}
console.log('V74 directional trick classification, reach envelope, power, mirrored drop trajectory PASS');
