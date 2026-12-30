/* Renderer-free authoritative simulator prototype, sharing the browser's
 * numeric movement, shot, contact, scoring and shuttle functions.
 * Not deployed; a trusted authenticated gateway must own tick/slot/seed. */
import {planShot,moveActor,planInterception,contactEligible,contactHeight,GROUND_CONTACT_HEIGHT,timingQuality,servicePositionLegal,serviceSign,constrainServiceStance,servicePartnerClearPosition,serviceCountdown,SERVICE_LIMIT_SECONDS,doublesServiceCourtActor,isGameWon,atContactMarker} from './match-rules.js';
import {samplePosition,netCrossingPosition,legalLandingPure,landingFaultReason} from './shuttle-physics.js';
import {makeReplayHeader,TrustedInputLedger,toEngineInput,replayDigest} from './match-ledger.mjs';
const DT=1/60,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const vec=(x=0,y=0,z=0)=>({x,y,z});
const teamOf=slot=>slot%2;
const partnerOf=slot=>slot<2?slot+2:slot-2;
const strokeNames={shortServe:'SHORT SERVE',flickServe:'FLICK SERVE',clear:'CLEAR',backhand:'BACKHAND',forehand:'FOREHAND',drive:'DRIVE',drop:'DROP',net:'NET',smash:'SMASH',jumpSmash:'JUMP SMASH',backhandSmash:'BACKHAND SMASH',backhandDrop:'BACKHAND DROP',lungeNet:'LUNGE',diveNet:'DIVE'};
const strokeLen={shortServe:.38,flickServe:.49,clear:.51,backhand:.42,forehand:.46,drive:.32,drop:.40,net:.35,smash:.47,jumpSmash:.57,backhandSmash:.47,backhandDrop:.38,lungeNet:.46,diveNet:.67};
function quatFromVelocity(a,b){
 const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,n=Math.hypot(dx,dy,dz);
 if(n<1e-9)return [0,0,0,1];const x=dx/n,y=dy/n,z=dz/n,r=1+y;
 if(r<1e-6)return [1,0,0,0];const mag=Math.hypot(z,-x,r);return [z/mag,0,-x/mag,r/mag];
}
export class AuthoritativeMatch{
 constructor({seed,mode='singles',target=21,games=1,matchId='server-fixture'}){
  this.header=makeReplayHeader({seed,mode,target,games});this.ledger=new TrustedInputLedger(this.header);
  this.rng=seed||0x9e3779b9;this.mode=mode;this.target=target;this.gamesMax=games;this.matchId=matchId;
  this.tick=0;this.seq=0;this.points=[0,0];this.gamesWon=[0,0];this.gameScores=[];this.gameNumber=1;this.courtEnd=0;this.server=0;this.rightServer=[0,1];this.interval=false;
  this.actors=Array.from({length:4},(_,slot)=>({slot,side:slot%2===0?1:-1,visible:mode==='doubles'||slot<2,x:0,z:0,vx:0,vz:0,energy:100,hits:0,topSmash:0,moveX:0,moveZ:0,lastMove:-10000,boostUntil:0,boostCooldown:0,jumpUntil:0,lungeUntil:0,lungeCooldown:0,diveUntil:0,queued:null,stroke:'ready',swingMode:'dry',swingAge:0,strokeDuration:0,contact:null}));
  this.pending=[];this.flight=null;this.lastQuat=[0,0,0,1];this.shuttle=vec();this.rally=0;this.longest=0;this.best=0;this.ready();
 }
 random(){let x=this.rng|0;x^=x<<13;x^=x>>>17;x^=x<<5;this.rng=x>>>0;return this.rng/4294967296;}
 get clock(){return this.tick*DT;}
 team(side){return this.actors.filter(p=>p.visible&&teamOf(p.slot)===side);}
 serverSlot(){return this.mode==='singles'?this.server:(this.points[this.server]%2===0?this.rightServer[this.server]:partnerOf(this.rightServer[this.server]));}
 designatedServiceReceiver(from){if(this.mode!=='doubles')return 1-from;const right=this.rightServer[1-from];return doublesServiceCourtActor(right,partnerOf(right),this.points[from]);}
 ready(){
  this.phase='ready';this.flight=null;this.rally=0;this.readyAt=this.tick;this.timer=0;
  const [a,b]=this.actors;a.x=this.server===0?(this.points[0]%2===0?.85:-.85):-.4;a.z=this.server===0?3.5:3.85;
  b.x=this.server===1?(this.points[1]%2===0?-.85:.85):.4;b.z=this.server===1?-3.5:-3.85;
  if(this.mode!=='doubles'){
   const p=this.actors[this.serverSlot()],r=this.actors[this.designatedServiceReceiver(this.server)];
   p.x=.85*serviceSign(p.side,this.points[this.server]);r.x=1.15*serviceSign(r.side,this.points[this.server]);
  }
  if(this.mode==='doubles'){
   for(let side=0;side<2;side++){const right=this.actors[this.rightServer[side]],left=this.actors[partnerOf(right.slot)],sign=right.side;right.x=sign*1.35;left.x=-right.x;right.z=left.z=sign*3.65;}
   const p=this.actors[this.serverSlot()],mate=this.actors[partnerOf(p.slot)];p.z=p.side*2.7;mate.z=p.side*4.55;
   const receiving=this.actors[this.designatedServiceReceiver(this.server)];if(receiving){receiving.z=receiving.side*3.05;this.actors[partnerOf(receiving.slot)].z=receiving.side*4.45;}
  }
  for(const p of this.actors){p.vx=p.vz=p.moveX=p.moveZ=0;p.queued=null;p.lastMove=-10000;p.boostUntil=p.jumpUntil=p.lungeUntil=p.diveUntil=0;p.stroke='ready';p.swingAge=p.strokeDuration=0;p.contact=null;}
  this.positionBird();this.message='Ready to serve';
 }
 positionBird(){const p=this.actors[this.serverSlot()];this.shuttle=vec(p.x+.15,1.25,p.z-p.side*.33);this.lastQuat=[0,0,0,1];}
 // Only gateway supplies authenticated slot and current trusted tick.
 accept(slot,payload){if(this.phase==='result')throw Error('Match finished');if(payload?.assist===true)throw Error('Assisted movement is disabled for the referee');const e=this.ledger.accept(payload,this.tick,slot);this.pending.push(e);return e;}
 // Independent deterministic replay uses the exact same canonical event shape.
 applyEvent(e){
  const p=this.actors[e.slot],input=toEngineInput(e),now=this.clock;
  if(input.moveX!==undefined){p.moveX=input.moveX;p.moveZ=input.moveZ;p.lastMove=this.tick;}
  if(!['ready','flight'].includes(this.phase))return;
  const action=input.action;if(!action)return;
  if(action==='sprint'&&now>=p.boostCooldown&&p.energy>=7){p.boostUntil=now+.78;p.boostCooldown=now+1.05;p.energy-=4;}
  if(action==='split'&&now>=p.boostCooldown&&p.energy>=3){p.boostUntil=now+.36;p.boostCooldown=now+.72;p.energy-=2;}
  if(action==='jump'&&now>=p.jumpUntil&&p.energy>=8){p.jumpUntil=now+.62;p.energy-=8;}
  if(['lunge','dive'].includes(action)&&this.flight&&this.flight.from!==teamOf(p.slot)&&now>=p.lungeCooldown&&p.energy>=(action==='dive'?12:6)){
   const dive=action==='dive';p.energy-=dive?12:6;p.lungeUntil=now+(dive?.62:.52);p.lungeCooldown=now+(dive?2.2:1.15);if(dive)p.diveUntil=now+.72;
   p.queued={shot:'net',technique:dive?'diveNet':'lungeNet',power:.58,time:this.flight.t/this.flight.duration,flight:this.flight};return;
  }
  if(action!=='shot')return;
  if(this.phase==='ready'){
   if(p.slot!==this.serverSlot())return;
   this.launch(p,input.shot==='drop'||input.shot==='net'?'drop':'clear',true,1,.58);return;
  }
  if(!this.flight||this.flight.from===teamOf(p.slot))return;
  const shot=['forehand','backhand'].includes(input.shot)?'clear':input.shot;
  // Techniques with extra reach must be entailed by an actual action.
  const allowed=input.technique==='backhandSmash'&&shot==='smash'||input.technique==='backhandDrop'&&shot==='drop'||['forehand','backhand'].includes(input.technique)&&shot==='clear';
  const technique=allowed?input.technique:['forehand','backhand'].includes(input.shot)?input.shot:shot;
  p.queued={shot,technique,power:input.power,time:this.flight.t/this.flight.duration,flight:this.flight};
 }
 cfg(p){return {speed:5.6,reaction:.10,contact:GROUND_CONTACT_HEIGHT,reach:1.04};}
 makePlan(p,f){const cfg=this.cfg(p);return planInterception(p,f,{mode:this.mode,cfg,manual:true,reaction:cfg.reaction});}
 launch(p,shot,serve,quality,power,technique=null){
  const from=teamOf(p.slot),side=p.side,opponent=this.team(1-from)[0],jumping=p.jumpUntil>this.clock;
  // launch is reached only after a real eligible contact for returns.
  if(!serve&&this.flight&&this.flight.from!==from&&this.flight.serviceReceiverSlot!=null&&this.flight.serviceReceiverSlot!==p.slot){this.finishPoint(this.flight.from,'WRONG SERVICE RECEIVER');return;}
  const start=serve?vec(p.x+.12,1.15,p.z-side*.37):{...this.shuttle};start.y=Math.max(start.y,.45);
  if(serve&&!servicePositionLegal(p,this.points[from],this.mode)){this.finishPoint(1-from,'SERVICE FOOT FAULT');return;}
  if(serve&&this.mode==='doubles'){
   const receiver=this.actors[this.designatedServiceReceiver(from)];
   for(const mate of this.actors.filter(a=>a.visible&&a!==p&&a!==receiver)){
    const q=servicePartnerClearPosition(mate,p,receiver,start);mate.x=q.x;mate.z=q.z;mate.vx=mate.vz=0;mate.jumpUntil=mate.boostUntil=mate.lungeUntil=mate.diveUntil=0;
   }
  }
  const stroke=serve?(shot==='drop'?'shortServe':'flickServe'):shot==='smash'&&jumping?'jumpSmash':technique||(shot==='drop'&&Math.abs(start.z)<2.5?'net':shot);
  let aim=this.random()>.5?1:-1;const dx=p.moveX*side;
  aim=dx<-.24?-1:dx>.24?1:stroke==='backhand'?-side:stroke==='forehand'?side:opponent.x>0?-1:1;
  const q=planShot({start,side,shot,stroke,serve,quality,power,aim,controlled:true,jumping,energy:p.energy,difficulty:1,mode:this.mode,from,viewTilt:0,random:()=>this.random()});
  p.energy=q.nextEnergy;if(!serve){p.hits++;this.rally++;}
  if(shot==='smash'&&!serve){p.topSmash=Math.max(p.topSmash,Math.round(3.6*Math.hypot(q.velocity.vx,q.velocity.vz,q.velocity.vy)));this.best=Math.max(this.best,p.topSmash);}
  p.stroke=stroke;p.swingMode='contact';p.swingAge=0;p.strokeDuration=strokeLen[stroke]||.5;p.contact=[start.x,start.y,start.z];
  const f={a:start,b:q.velocity.landing,...q.velocity,duration:q.duration,t:0,from,shot,serve,serviceLegal:true,serviceReceiverSlot:serve&&this.mode==='doubles'?this.designatedServiceReceiver(from):null,crossedNet:false,sender:p.slot,receiver:null,plan:null};
  const available=f.serviceReceiverSlot!=null?[this.actors[f.serviceReceiverSlot]]:this.team(1-from);
  const ranked=available.map(actor=>({actor,plan:this.makePlan(actor,f)})).sort((a,b)=>a.plan.cost-b.plan.cost||a.actor.slot-b.actor.slot);
  f.receiver=ranked[0].actor.slot;f.plan=ranked[0].plan;this.flight=f;this.phase='flight';this.shuttle={...start};this.message=strokeNames[stroke]||stroke;
  for(const a of this.actors)a.queued=null;
 }
 finishPoint(winner,reason){
  this.longest=Math.max(this.longest,this.rally);this.flight=null;for(const p of this.actors){p.queued=null;p.moveX=p.moveZ=0;}
  this.phase='point';this.timer=75;
  if(this.mode==='doubles'&&winner===this.server)this.rightServer[winner]=partnerOf(this.rightServer[winner]);
  this.points[winner]++;this.server=winner;this.message=(winner===0?'YOUR POINT':'RIVAL POINT')+' • '+reason;
  if(isGameWon(this.points,winner,this.target)){
   this.gameScores.push([...this.points]);this.gamesWon[winner]++;
   if(this.gamesWon[winner]>=Math.floor(this.gamesMax/2)+1){this.phase='ending';this.timer=96;}
   else{this.phase='nextgame';this.timer=138;}
  }else if(this.target===21&&!this.interval&&this.points[winner]===11){
   this.interval=true;this.phase='interval';this.timer=180;for(const p of this.actors)p.energy=clamp(p.energy+15,0,100);
   if(this.gamesMax===3&&this.gameNumber===3)this.courtEnd=1-this.courtEnd;
  }
 }
 step(){
  if(this.phase==='result')return;
  const events=this.pending.splice(0).sort((a,b)=>a.slot-b.slot||a.seq-b.seq);for(const e of events)this.applyEvent(e);
  this.tick++;
  const now=this.clock;
  for(const p of this.actors)if(p.visible){
   p.vx=p.vz=0;p.energy=clamp(p.energy+DT*(this.phase==='flight'?2:8),0,100);
   p.swingAge+=DT;if(p.swingAge>=p.strokeDuration){p.stroke='ready';p.contact=null;}
   if(!['ready','flight'].includes(this.phase))continue;
   const beforeX=p.x,beforeZ=p.z;const fresh=this.tick-p.lastMove<30,dx=fresh?p.moveX*p.side:0,dz=fresh?p.moveZ*p.side:0,len=Math.hypot(dx,dz);
   if(len>.06){p.energy=clamp(p.energy-DT*(p.boostUntil>now?10:3),0,100);moveActor(p,p.x+dx*10,p.z+dz*10,DT,(p.boostUntil>now?8.2:5.6)*(.65+.35*p.energy/100)*Math.min(1,len),this.mode);}
   else if(p.lungeUntil>now&&this.flight?.receiver===p.slot&&legalLandingPure(this.flight,this.mode)){const z=this.flight.plan.zone;moveActor(p,z.x,z.z,DT,10,this.mode);}
   if(this.phase==='ready'&&(p.slot===this.serverSlot()||p.slot===this.designatedServiceReceiver(this.server)))constrainServiceStance(p,this.points[this.server],this.mode,false,beforeX,beforeZ,DT);
  }
  if(this.phase==='ready'){
   this.positionBird();if(this.tick-this.readyAt>=SERVICE_LIMIT_SECONDS/DT)this.finishPoint(1-this.server,'SERVICE TIMEOUT');return;
  }
  if(['point','ending','interval','nextgame'].includes(this.phase)){
   if(--this.timer<=0){
    if(this.phase==='ending'){this.phase='result';this.message='MATCH COMPLETE';}
    else{if(this.phase==='nextgame'){this.gameNumber++;this.points=[0,0];this.interval=false;this.courtEnd=1-this.courtEnd;this.rightServer=[0,1];for(const p of this.actors)p.energy=100;}this.ready();}
   }return;
  }
  const f=this.flight;if(this.phase!=='flight'||!f)return;
  const prev=this.shuttle;f.t+=DT;const t=clamp(f.t/f.duration,0,1);this.shuttle=samplePosition(f,t);this.lastQuat=quatFromVelocity(prev,this.shuttle);
  if(!f.crossedNet){const cross=f.netCross||(f.netCross=netCrossingPosition(f));if(cross&&t>=cross.t){f.crossedNet=true;if(cross.p.y<=1.55&&Math.abs(cross.p.x)<=3.19){this.shuttle=cross.p;this.finishPoint(1-f.from,'NET FAULT');return;}}}
  const legal=legalLandingPure(f,this.mode);
  if(legal){
   for(const p of this.team(1-f.from)){
    if(!p.queued||p.queued.flight!==f)continue;
    // In doubles, a partner may claim a reachable late interception.
    let plan=f.plan;if(f.serviceReceiverSlot==null&&p.slot!==f.receiver){plan=this.makePlan(p,f);if(plan.slack<-.18)continue;}
    const test={...f,plan};
    if(contactEligible(p,test,this.shuttle,t,{manual:true,maxY:contactHeight(Math.max(0,p.jumpUntil-now))})){
     const q=p.queued;p.queued=null;this.launch(p,q.shot,false,timingQuality(q.time,Math.hypot(p.x-this.shuttle.x,p.z-this.shuttle.z)),q.power,q.technique);return;
    }
   }
  }
  if(t>=1)this.finishPoint(legal?f.from:1-f.from,legal?'Shuttle lands in':landingFaultReason(f));
 }
 snapshot(){
  const f=this.flight,p=f?this.actors[f.receiver]:null,mark=f?(legalLandingPure(f,this.mode)?f.plan.zone:f.b):{x:0,z:0};
  return {seq:++this.seq,tick:this.tick,mode:this.mode,phase:this.phase,points:[...this.points],gamesWon:[...this.gamesWon],gameNumber:this.gameNumber,target:this.target,difficulty:1,matchId:this.matchId,gamesMax:this.gamesMax,gameScores:this.gameScores.map(x=>[...x]),courtEnd:this.courtEnd,longest:this.longest,elapsedGame:this.clock,flightFrom:f?.from??null,receiverSlot:f?.receiver??null,serviceReceiverSlot:f?.serviceReceiverSlot??null,contactWindow:f?{remaining:Math.round((f.plan.t*f.duration-f.t)*1000)/1000,early:.16,late:.24}:null,server:this.server,serverSlot:this.serverSlot(),readyReceiverSlot:this.phase==='ready'?this.designatedServiceReceiver(this.server):null,serviceCountdown:this.phase==='ready'?serviceCountdown((this.tick-this.readyAt)*DT):null,stamina:this.actors[0].energy,rally:this.rally,best:this.best,formation:this.mode==='doubles'?'DOUBLES COVER':'READY',shuttle:{position:[this.shuttle.x,this.shuttle.y,this.shuttle.z],quaternion:[...this.lastQuat]},marker:{visible:!!f,x:mark.x,z:mark.z,color:!f?'#bffd64':legalLandingPure(f,this.mode)?(atContactMarker(p,f)?'#bffd64':'#f9d05d'):'#ff8167'},actors:this.actors.map(a=>({x:a.x,z:a.z,vx:a.vx,vz:a.vz,energy:a.energy,hits:a.hits,topSmash:a.topSmash,stroke:a.stroke,swing:Math.max(0,a.strokeDuration-a.swingAge),swingAge:a.swingAge,strokeDuration:a.strokeDuration,swingMode:a.swingMode,contact:a.contact,preview:this.phase==='ready'&&a.slot===this.serverSlot()?{stroke:'shortServe',remaining:0}:f&&a.queued?{stroke:a.queued.technique,remaining:Math.max(0,f.plan.t*f.duration-f.t)}:null,visible:a.visible,motion:{jump:Math.max(0,a.jumpUntil-this.clock),lunge:Math.max(0,a.lungeUntil-this.clock),dive:Math.max(0,a.diveUntil-this.clock),split:0,yaw:0}})),message:this.message};
 }
 checkpoint(){
  const actors=this.actors.map(a=>{const {queued,...rest}=a;return {...rest,queued:queued?{...queued,flight:undefined,activeFlight:queued.flight===this.flight}:null};});
  const flight=this.flight?{...this.flight,path:Array.from(this.flight.path)}:null;
  return {version:1,header:this.header,matchId:this.matchId,rng:this.rng,tick:this.tick,seq:this.seq,points:[...this.points],gamesWon:[...this.gamesWon],gameScores:this.gameScores.map(x=>[...x]),gameNumber:this.gameNumber,courtEnd:this.courtEnd,server:this.server,rightServer:[...this.rightServer],interval:this.interval,actors,pending:[...this.pending],flight,lastQuat:[...this.lastQuat],shuttle:{...this.shuttle},rally:this.rally,longest:this.longest,best:this.best,phase:this.phase,readyAt:this.readyAt,timer:this.timer,message:this.message,ledger:this.ledger.checkpoint()};
 }
 static restore(record){
  if(record?.version!==1||!Array.isArray(record.actors)||record.actors.length!==4||!Number.isSafeInteger(record.tick)||record.tick<0)throw Error('Invalid trusted match checkpoint');
  const sim=new AuthoritativeMatch({...record.header,matchId:record.matchId});
  for(const k of ['rng','tick','seq','gameNumber','courtEnd','server','interval','rally','longest','best','phase','readyAt','timer','message'])sim[k]=record[k];
  sim.points=[...record.points];sim.gamesWon=[...record.gamesWon];sim.gameScores=record.gameScores.map(x=>[...x]);sim.rightServer=[...record.rightServer];sim.shuttle={...record.shuttle};sim.lastQuat=[...record.lastQuat];sim.pending=record.pending.map(x=>({...x}));
  sim.flight=record.flight?{...record.flight,path:new Float32Array(record.flight.path)}:null;
  sim.actors=record.actors.map(a=>({...a,queued:a.queued?.activeFlight&&sim.flight?{...a.queued,flight:sim.flight}:null}));
  sim.ledger=TrustedInputLedger.restore(record.ledger);return sim;
 }
 async finalize(eventPrefix=[]){if(this.phase!=='result')throw Error('Incomplete match');const replay=this.ledger.finalize(this.tick,eventPrefix);return {replay,digest:await replayDigest(replay),gameScores:this.gameScores.map(x=>[...x]),winningSide:this.gamesWon[0]>this.gamesWon[1]?0:1};}
}
export async function replayAuthoritativeMatch(replay){
 const sim=new AuthoritativeMatch({...replay.header});let i=0;
 for(let tick=0;tick<replay.endTick;tick++){
  while(i<replay.events.length&&replay.events[i].tick===tick){const e=replay.events[i++];sim.accept(e.slot,toEngineInput(e));}
  sim.step();
 }
 if(i!==replay.events.length||sim.phase!=='result'||sim.tick!==replay.endTick)throw Error('Incomplete or inconsistent replay');
 return sim.finalize();
}
