import assert from 'node:assert/strict';
import {servicePartnerObstructs,servicePartnerClearPosition,servicePositionLegal} from '../server/match-rules.js';
import {AuthoritativeMatch} from '../server/authoritative-match.mjs';
for(const side of [-1,1])for(const parity of [0,1]){
 const sign=side*(parity%2===0?1:-1),server={x:sign*1.35,z:side*2.7,side},receiver={x:-sign*1.35,z:-side*3.05,side:-side},held={x:server.x+.12,z:server.z-side*.37};
 for(const t of [.22,.78]){
  const partner={x:held.x+(receiver.x-held.x)*t,z:held.z+(receiver.z-held.z)*t,side:t<.5?side:-side};
  assert(servicePartnerObstructs(partner,server,receiver,held));
  const q=servicePartnerClearPosition(partner,server,receiver,held);
  assert(!servicePartnerObstructs({...partner,...q},server,receiver,held));assert(q.z*partner.side>=.85&&q.z*partner.side<=6.55&&Math.abs(q.x)<=3);
  assert(Math.hypot(q.x-partner.x,q.z-partner.z)<.95,'narrow sidestep only');
  for(const off of [{x:partner.side*2.8,z:partner.side*.85},{x:-partner.side*2.8,z:partner.side*6.5}])assert.deepEqual(servicePartnerClearPosition({...partner,...off},server,receiver,held),off);
 }
}
const m=new AuthoritativeMatch({seed:42,mode:'doubles',target:21}),server=m.actors[m.serverSlot()],receiver=m.actors[m.designatedServiceReceiver(m.server)],held={x:server.x+.12,z:server.z-server.side*.37};
for(const [i,t] of [[2,.22],[3,.78]]){const p=m.actors[i];p.x=held.x+(receiver.x-held.x)*t;p.z=held.z+(receiver.z-held.z)*t;p.jumpUntil=1;p.boostUntil=1;}
const before=m.actors.slice(2).map(p=>[p.x,p.z]);m.step();assert.deepEqual(m.actors.slice(2).map(p=>[p.x,p.z]),before,'partners free before delivery');
m.accept(server.slot,{seq:1,action:'shot',shot:'clear',power:.58});m.step();assert.equal(m.phase,'flight');for(const mate of m.actors.slice(2)){assert(!servicePartnerObstructs(mate,server,receiver,held));assert.equal(mate.jumpUntil,0);assert.equal(mate.boostUntil,0);}
assert(servicePositionLegal(server,0,'doubles'));assert(servicePositionLegal(receiver,0,'doubles'));assert.equal(m.flight.serviceReceiverSlot,receiver.slot);
m.accept(2,{seq:1,action:'jump'});m.step();assert(m.actors[2].jumpUntil>m.clock,'ordinary rally jump not disabled');
console.log('V95 doubles service sightline and delivery-only distraction PASS');
