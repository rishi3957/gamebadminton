import {resolveGameStaticImports} from './game-imports.mjs';
import {localMovementCost,localFormatMultiplier,localActionCost,localFatigueSeverity,localFatigueSpeed,localFatigueAcceleration,localFatigueRecovery,localFatigueReach,localStrokeCost,localExhaustedShot,localBoosterAllocation,localBoosterCooldown,localBoosterAvailable,localBoosterEnergy,localShouldUseBooster,planShot} from '../server/match-rules.js';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
class E {
 constructor(id=''){this.listeners={};this.tagName='DIV';this.id=id;this.style={};this.textContent='';this.value=id==='target'?'7':id==='difficulty'?'0':id==='games'?'1':id==='cameraMode'?'behind':'';const classes=new Set();this.classList={add(...x){x.forEach(v=>classes.add(v))},remove(...x){x.forEach(v=>classes.delete(v))},toggle(x,force){const on=force??!classes.has(x);on?classes.add(x):classes.delete(x);return on;},contains(x){return classes.has(x)}};this.attrs={};this.dataset={};this.clientWidth=390;this.clientHeight=450;this.width=390;this.height=450;}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)} emit(n,e){for(const fn of this.listeners[n]||[])fn(e)} setAttribute(k,v){this.attrs[k]=v} setPointerCapture(){} querySelector(){return new E()} cloneNode(){return new E(this.id)} replaceWith(){} getContext(){return {fillRect(){},fillText(){}}} getBoundingClientRect(){return {left:0,top:0,width:116,height:116}}
}
const ids={};const get=id=>ids[id]??=new E(id);
const modes=['singles','doubles','practice'].map(x=>{let b=new E();b.dataset.mode=x;return b});
const shots=['backhand','forehand','drop','smash'].map(x=>{let b=new E();b.dataset.mobileShot=x;return b});
const moveButtons=['up','down','left','right'].map(move=>{const b=new E();b.dataset.move=move;return b});
globalThis.document={...new E(),activeElement:new E(),body:new E(),getElementById:get,createElement:()=>new E(),querySelector:()=>new E(),querySelectorAll:s=>s==='[data-mode]'?modes:s==='[data-move]'?moveButtons:s.includes('mobile')?shots:[],addEventListener:E.prototype.addEventListener,emit:E.prototype.emit};
globalThis.window={addEventListener(){},devicePixelRatio:1};globalThis.location={search:'?lite=1'};globalThis.ResizeObserver=class{observe(){}};globalThis.requestAnimationFrame=()=>1;globalThis.setInterval=()=>1;
let src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8').replace(/'\.\/assets\/cinematic-camera\.mjs(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/cinematic-camera.mjs',import.meta.url).href)).replace("'./three.module.min.js'",JSON.stringify(new URL('../three.module.min.js',import.meta.url).href)).replace("'./assets/athlete-head.js'",JSON.stringify(new URL('../assets/athlete-head.js',import.meta.url).href)).replace("'./assets/athlete-hand.js'",JSON.stringify(new URL('../assets/athlete-hand.js',import.meta.url).href)).replace("'./assets/athlete-limbs.js'",JSON.stringify(new URL('../assets/athlete-limbs.js',import.meta.url).href)).replace(/'\.\/assets\/action-camera\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/action-camera.js',import.meta.url).href)).replace(/'\.\/assets\/equipment-detail\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/equipment-detail.js',import.meta.url).href)).replace(/'\.\/assets\/court-presentation\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../assets/court-presentation.js',import.meta.url).href)).replace(/'\.\/server\/shuttle-physics\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/shuttle-physics.js',import.meta.url).href)).replace(/'\.\/server\/match-rules\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/match-rules.js',import.meta.url).href)).replace(/'\.\/server\/footwork-visual\.js(?:\?v=\d+)?'/,JSON.stringify(new URL('../server/footwork-visual.js',import.meta.url).href));
src += '\nexport {jump,lunge,dive,splitStep,togglePause,begin,update,hit,launch,setMode,finishPoint,menu,score,players,shuttle,trajectory,sample,netCollision,legalLanding,serverActor,skillFor,formation,interceptPlan,atMarker,inContactWindow,tryHumanHit,clearMovement,arenaSnapshot,arenaStats,launchDrillFeed,alignRacketAtContact,beginStroke,guestTick,refreshContactMarker,tacticalShot,netCrossing,setStamina,changeLocalEnergy,energyOf,exhausted,drive};export const liveFlight=()=>flight;export function state(){return {jumpLeft,lungeLeft,diveLeft,lungeCooldown,diveCooldown,moveKeys:[...moveKeys],joyX,joyZ,joystickTouch,joystickPointer,queued,mode,phase,points:[...points],gamesWon:[...gamesWon],server,gameNumber,partnerHits,practiceReturns,practiceFeeds,totalHits,serverActor:serverActor().label,formation,flightFrom:flight?.from,flight:flight?{...flight,receiver:flight.receiver?.label}:null,receiver:flight?.receiver?.label,stamina}}';
const m=await import('data:text/javascript;base64,'+Buffer.from(resolveGameStaticImports(src)).toString('base64'));
function assert(c,msg){if(!c)throw Error(msg)}



const A=window.Arena,dt=1/60,events=[];A.on('breath',e=>events.push({kind:'breath',...e,tick:A.getSnapshot().tick}));A.on('fatigue',e=>events.push({kind:'state',...e,tick:A.getSnapshot().tick}));A.on('shot',e=>events.push({kind:'shot',...e,tick:A.getSnapshot().tick}));
const read=()=>A.getSnapshot(),tick=n=>{for(let i=0;i<n;i++)m.update(dt)};
const press=(key)=>document.emit('keydown',{key,repeat:false,preventDefault(){}}),release=(key)=>document.emit('keyup',{key,preventDefault(){}});
const start=(games=1,mode='singles',footwork='manual',seed=42)=>{events.length=0;A.startMatch({mode,games,target:21,difficulty:1,footwork,seed,camera:'behind'});};
assert(localFormatMultiplier(1)===1.8&&localFormatMultiplier(3)===.75,'exact format multipliers');
assert(localStrokeCost('smash',.58,'jumpSmash')>localStrokeCost('smash')&&localStrokeCost('net',.58,'lungeNet')>localStrokeCost('clear')&&localStrokeCost('clear')===localStrokeCost('drive')&&localStrokeCost('drive')>localStrokeCost('drop'),'shot effort ordering');
assert(localFatigueSpeed(30)===1&&localFatigueSpeed(15)<1&&localFatigueSpeed(0,true)===.30&&localFatigueAcceleration(10)<1&&localFatigueRecovery(10)<1,'below 30 progressive penalties and 70% exhaustion');
assert(localMovementCost(1,'normal',{previousVX:-5,previousVZ:0,vx:5,vz:0})>localMovementCost(1,'normal',{previousVX:5,previousVZ:0,vx:5,vz:0}),'rapid true direction change costs effort');
for(const games of [1,3]){
 start(games,'doubles');
 for(const p of m.players)m.changeLocalEnergy(p,-10);
 const e=100-10*localFormatMultiplier(games);
 assert(read().actors.every(q=>Math.abs(q.energy-e)<1e-8),'all four actor debits identical');
 console.log('FORMAT PARITY',games,e);
}
// True movement reaches zero, not a scripted point count. Both sides use
// exactly the same transition and rate-limited breath contract.
start(1,'doubles');const [human,cpu]=m.players;for(const p of [human,cpu])m.changeLocalEnergy(p,-56);
assert(read().actors[0].exhausted&&read().actors[1].exhausted,'both actors exhausted at exact zero');assert(read().actors[0].energy===0&&read().actors[1].energy===0,'zero stays observable');
const lockTick=read().tick;press('d');tick(30);release('d');const q=read();assert(q.actors[0].exhausted&&q.actors[1].exhausted,'minimum lock does not disappear after recharge');assert(Math.hypot(q.actors[0].vx,q.actors[0].vz)<=5.6*.3+1e-8,'exhausted manual speed cap');
const afterJump=q.stamina;m.jump();assert(read().stamina===afterJump,'jump disabled during exhaustion');
tick(120);assert(read().actors[0].exhausted&&read().actors[1].exhausted,'lock remains before 3 seconds');tick(60);
assert(!read().actors[0].exhausted&&!read().actors[1].exhausted&&read().actors[0].energy>18&&read().actors[1].energy>18,'both recover after >=3s and above18%');
const transitions=events.filter(e=>e.kind==='state'),breaths=events.filter(e=>e.kind==='breath');
assert(transitions.filter(e=>e.exhausted).length===2&&transitions.filter(e=>!e.exhausted).length===2,'state events per athlete');
for(const slot of [0,1]){const r=breaths.filter(e=>e.slot===slot);assert(r.length>=2&&r.every((e,i)=>!i||e.tick-r[i-1].tick>=68),'rate limited panting for both sides');const exit=transitions.find(e=>e.slot===slot&&!e.exhausted);assert(exit.tick-lockTick>=179&&exit.tick-lockTick<=210,'typical exact 3–3.5s lock');}
console.log('EXHAUSTION PARITY',JSON.stringify({transitions,breaths:breaths.map(e=>({slot:e.slot,tick:e.tick,exhausted:e.exhausted})),energy:read().actors.map(a=>a.energy)}));
assert(localExhaustedShot('smash','smash',2.2,5,true).shot==='clear'&&localExhaustedShot('smash','smash',2.2,2,true).shot==='drop'&&!localExhaustedShot('smash','smash',2.2,5,false),'power shots resolve to weak defense while exhausted');
for(const controlled of [true,false]){
 const opts={start:{x:0,y:2.4,z:3.6},side:1,shot:'smash',stroke:'smash',serve:false,quality:1,power:.58,tactical:controlled?null:{x:1,z:-4.2,duration:.67},aim:1,controlled,jumping:false,difficulty:1,mode:'singles',from:0,random:()=>.5,localFatigue:true};
 const full=planShot({...opts,energy:100}),tired=planShot({...opts,energy:8});
 const speed=r=>Math.hypot(r.velocity.vx,r.velocity.vy,r.velocity.vz);
 assert(speed(tired)<speed(full),'smash slows for both human and tactical AI');
 const l=planShot({...opts,energy:8,random:()=>.15}),r=planShot({...opts,energy:8,random:()=>.85});
 assert(Math.abs(l.intended.x-r.intended.x)>.15,'fatigue adds seeded slight placement spread');
 console.log('SHOT FATIGUE',controlled,speed(full),speed(tired));
}
// Real normal-mode contact, then exhaust via test-only energy seed;
// actual swipe-like high-power input must launch a weak defensive return.
let converted=null;
for(const seed of [3,4,5,42,321,442]){
 start(1,'singles','auto',seed);m.hit('clear',.58);
 for(let i=0;i<450;i++){
  const f=m.liveFlight(),p=m.players[0],b=m.shuttle.position;
  if(f?.from===1&&b.y<2.18&&m.inContactWindow(p,f,b,f.t/f.duration)){
   m.changeLocalEnergy(p,-(m.energyOf(p)+.1)/1.8);
   if(m.inContactWindow(p,f,b,f.t/f.duration)){m.hit('smash',1,null,0);const out=m.liveFlight();if(out&&out!==f&&out.from===0){converted={seed,stroke:p.stroke,shot:out.shot,power:out.swipePower};break;}}
  }
  if(read().phase==='point')break;m.update(dt);
 }
 if(converted)break;
}
assert(converted&&!/smash/i.test(converted.stroke)&&['clear','drop'].includes(converted.shot)&&converted.power===.42,'actual exhausted high-power return converted to defensive action');
console.log('ACTUAL EXHAUSTED SMASH CONVERSION',converted);
let attacksFresh=0,attacksTired=0;
for(let seed=1;seed<=40;seed++)for(const tired of [false,true]){
 start(3,'singles','auto',seed);const cpu=m.players[1];cpu.x=.4;cpu.z=-3.85;if(tired)m.changeLocalEnergy(cpu,-80/.75);
 const c=m.tacticalShot(cpu,1,m.shuttle.position.set(.3,2.35,-4.2));
 if(['smash','drive'].includes(c.shot)){if(tired)attacksTired++;else attacksFresh++;}
}
assert(attacksTired<attacksFresh,'3 game AI biases toward conserving clear/drop choices below40 stamina');
console.log('AI SMART PACING',attacksFresh,attacksTired);

// Actual engine games: choose ordinary strokes and limited returns per point,
// then verify both stamina persists through five points and actual game intervals.
for(const games of [1,3]){
 start(games,'singles','auto',321);let served='',token='',five=null,gameEnds=[],last=null,firstMin=100,maxRally=0,ordinaryPoints=0,carry=[],pointEnd=null,intervalEnd=null,seededCarry=false;
 for(let t=0;t<140000;t++){
  const q=read(),sum=q.points[0]+q.points[1],pointKey=q.gameNumber+':'+sum;
  if(q.phase==='result')break;
  if(q.gameNumber===1&&sum<=5)firstMin=Math.min(firstMin,...q.actors.filter(a=>a.visible).map(a=>a.energy));
  if(q.gameNumber===1&&sum>=5&&five===null){five=q.actors.map(a=>a.energy);console.log('FIRST FIVE',games,five);}
  if(last?.phase==='flight'&&q.phase==='point'){ordinaryPoints++;maxRally=Math.max(maxRally,last.rally);pointEnd=q.actors.map(a=>({energy:a.energy,exhausted:a.exhausted}));}
  if(last?.phase==='point'&&q.phase==='ready'&&pointEnd){for(let i=0;i<2;i++)if(!pointEnd[i].exhausted&&!q.actors[i].exhausted)assert(q.actors[i].energy<=Math.min(100,pointEnd[i].energy+4.51)+.03,'ordinary point recovery capped at 4.5');pointEnd=null;}
  if(last?.phase==='flight'&&q.phase==='interval')intervalEnd=q.actors.map(a=>a.energy);
  if(last?.phase==='interval'&&q.phase==='ready'&&intervalEnd){for(let i=0;i<2;i++)assert(q.actors[i].energy<=Math.min(100,intervalEnd[i]+18.1)+.03,'midgame interval recovery capped');intervalEnd=null;}
  // Test-only fatigue seed near actual game point, not a point/position/shot
  // injection. It proves the real game boundary carries sub-82% energy.
  if(games===3&&q.gameNumber===1&&!seededCarry&&Math.max(...q.points)>=20&&q.phase==='flight'){for(const p of m.players.slice(0,2)){const current=m.energyOf(p);if(current>47)m.changeLocalEnergy(p,-(current-47)/.75);}seededCarry=true;}
  if(last?.phase==='flight'&&q.phase==='nextgame')gameEnds.push({game:q.gameNumber,energy:q.actors.map(a=>a.energy)});
  if(last?.phase==='nextgame'&&q.phase==='ready'){const prev=gameEnds.at(-1);carry.push({game:q.gameNumber,before:prev.energy,after:q.actors.map(a=>a.energy)});for(let i=0;i<2;i++)assert(q.actors[i].energy<=Math.min(100,prev.energy[i]+18.1)+.01,'between games no full reset, interval recovery <=18%');}
  if(q.phase==='ready'&&q.serverSlot===0&&served!==pointKey){served=pointKey;m.hit('clear',.58);}
  if(q.phase==='flight'&&q.flightFrom===1&&q.receiverSlot===0&&q.rally<6&&!['out','late'].includes(q.marker.state)&&Math.hypot(q.actors[0].x-q.marker.x,q.actors[0].z-q.marker.z)<.53){const k=pointKey+':'+q.rally;if(k!==token){token=k;m.hit(['clear','drop','drive'][sum%3],.58);}}
  last=q;m.update(dt);
 }
 const end=read();assert(five&&five[0]>=75&&five[1]>=75&&firstMin>65,'ordinary first five points preserve realistic energy');if(games===1)assert(five[0]<=90&&five[1]<=95,'ordinary singles match still spends meaningful energy');assert(end.phase==='result','full actual match completed');if(games===3)assert(carry.length>=1&&carry.some(c=>c.after[0]<85||c.after[1]<85),'actual low-energy carry through game boundary observed');console.log('FORMAT MATCH',JSON.stringify({games,firstMin,five,final:end.points,gamesWon:end.gamesWon,carry,maxRally,ordinaryPoints}));
}
console.log('V66 FATIGUE SYSTEM PASS');

// Calibrated effort remains significant under extreme repeated attacks.
let energy=100,min=100;for(let point=0;point<6;point++){for(let stroke=0;stroke<4;stroke++){energy=Math.max(0,energy-1.8*(localMovementCost(5,'sprint')+localActionCost('jump')+localStrokeCost('smash',1,'jumpSmash')));min=Math.min(min,energy);}energy=Math.min(100,energy+4.5)}
assert(min===0,'repeated explosive effort can still exhaust despite point recovery');
assert(localBoosterAllocation(1)===2&&localBoosterAllocation(3)===5&&localBoosterCooldown(1)===0&&localBoosterCooldown(3)===6,'single and Bo3 allocation/cooldown');
const boost={totalGames:3,energy:20,used:0,completedPoints:0,lastUsedPoint:null};
assert(localBoosterAvailable(boost)&&localBoosterEnergy(20)===57.5&&localBoosterEnergy(85)===100,'booster exact +37.5 and cap');
assert(!localBoosterAvailable({...boost,energy:100})&&!localBoosterAvailable({...boost,used:5}),'no max-stamina or depleted quota usage');
assert(!localBoosterAvailable({...boost,used:1,lastUsedPoint:20,completedPoints:25})&&localBoosterAvailable({...boost,used:1,lastUsedPoint:20,completedPoints:26}),'Bo3 cooldown counts total completed points');
assert(localBoosterAvailable({...boost,totalGames:1,used:1,lastUsedPoint:0})&&!localBoosterAvailable({...boost,totalGames:1,used:2}),'single game is quota-only');
assert(localShouldUseBooster(boost)&&!localShouldUseBooster({...boost,energy:30}),'AI waits until below 30% ordinarily');
assert(localShouldUseBooster({...boost,energy:62.5,gameNumber:2,points:[20,17]})&&!localShouldUseBooster({...boost,energy:63,gameNumber:2,points:[20,17]}),'AI considers critical points only when full dose useful');
assert(!localShouldUseBooster({...boost,energy:60,gameNumber:1,points:[20,17]})&&!localShouldUseBooster({...boost,energy:60,gameNumber:2,points:[20,20]})&&localShouldUseBooster({...boost,energy:60,gameNumber:3,points:[29,29]}),'late-game critical point/deuce awareness');
assert(!localShouldUseBooster({...boost,energy:60,gameNumber:2,points:[21,17]})&&localShouldUseBooster({...boost,energy:22,gameNumber:2,points:[21,17]}),'completed game is not a critical game point, ordinary low energy still qualifies');
console.log('V67 CALIBRATION AND BOOSTER PURE PASS', {extremeMin:min});
