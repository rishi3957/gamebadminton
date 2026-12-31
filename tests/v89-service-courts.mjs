import assert from 'node:assert/strict';
import {AuthoritativeMatch} from '../server/authoritative-match.mjs';
import {serviceSign,servicePositionLegal,serviceStancePosition,serviceCountdown} from '../server/match-rules.js';
const check=(m,initial=false)=>{
 const serving=m.serverSlot(),receiving=m.designatedServiceReceiver(m.server),parity=m.points[m.server];
 for(const a of m.actors.filter(a=>a.visible)){
  const mate=a.slot!==serving&&a.slot!==receiving;
  if(!mate||initial){
   assert(servicePositionLegal(a,parity+(mate?1:0),m.mode));
   assert.equal(Math.sign(a.x),serviceSign(a.side,parity)*(mate?-1:1));
  }else{
   assert(Math.abs(a.x)<=3&&a.z*a.side>=.85&&a.z*a.side<=6.55,'partner remains on own half');
  }
 }
 assert(Math.sign(m.actors[serving].x)!==Math.sign(m.actors[receiving].x));
};
for(const mode of ['singles','doubles']){
 const m=new AuthoritativeMatch({seed:419,mode,target:21}),seq=[0,0,0,0];
 check(m,true);
 // Hold input into every boundary. Only the server and receiver are
 // confined to the service boxes; their partners may cross the centre line
 // and move in front/behind the service strip, but not across the net.
 let partnerFreed=false;
 for(const [x,z] of [[-1,-1],[1,1],[-1,1],[1,-1]])for(let t=0;t<100;t++){
  if(t%6===0)for(const a of m.actors.filter(a=>a.visible))m.accept(a.slot,{seq:++seq[a.slot],moveX:x,moveZ:z});
  m.step();check(m);if(mode==='doubles'&&m.actors.some(a=>a.slot!==m.serverSlot()&&a.slot!==m.designatedServiceReceiver(m.server)&&a.x*serviceSign(a.side,m.points[m.server])>.1&&a.z*a.side<1.98))partnerFreed=true;
 }
 if(mode==='doubles')assert(partnerFreed,'doubles partners can move outside service box on own half');
 assert.equal(m.snapshot().serviceCountdown,null);
 for(let i=0;i<20;i++)m.step();
 assert.equal(m.snapshot().serviceCountdown,5);
 // Wait for the opponent's one point and reset timer; service changes side.
 while(m.phase==='ready')m.step();
 assert.deepEqual(m.points,[0,1]);assert.match(m.message,/SERVICE TIMEOUT/);
 while(m.phase!=='ready')m.step();
 check(m,true);assert.equal(m.snapshot().serviceCountdown,null);assert.equal(m.server,1);
 // Fixture point awards exercise standard doubles rotation on service retain vs swap.
 const before=m.serverSlot();
 m.finishPoint(1,'fixture');m.ready();check(m,true);assert.equal(m.serverSlot(),before);
 m.finishPoint(0,'fixture');m.ready();check(m,true);
 if(mode==='doubles')assert.equal(m.serverSlot(),2);
 // Ordinary serve cancels countdown and movement no longer constrained.
 for(let i=0;i<421;i++)m.step();
 assert.equal(m.snapshot().serviceCountdown,5);
 const slot=m.serverSlot();m.accept(slot,{seq:++seq[slot],action:'shot',shot:'clear',power:.58});m.step();
 assert.equal(m.phase,'flight');assert.equal(m.snapshot().serviceCountdown,null);
 console.log('SERVICE COURTS + CLOCK REFEREE PASS',mode,m.points);
}
for(const mode of ['singles','doubles'])for(const side of [-1,1])for(const score of [0,1]){
 const p={side};const max=mode==='doubles'?5.94:6.7,w=mode==='doubles'?3.05:2.59;
 for(const [x,z] of [[0,3],[w,3],[1,1.98],[1,max]])assert(!servicePositionLegal({...p,x:x*serviceSign(side,score),z:z*side},score,mode));
 for(const [x,z] of [[-10,-10],[10,10]])assert(servicePositionLegal({...p,...serviceStancePosition(p,x,z,score,mode)},score,mode));
}
assert.deepEqual([0,6.99,7,7.01,8,11.99,12].map(serviceCountdown),[null,null,5,5,4,1,0]);
