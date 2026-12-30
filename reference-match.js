/* This route uses the user-authorized original simulation AND original
 * character renderer. Only the controls, resource URLs and host UI are an
 * Arena adapter. No original reference backend/account code or audio runs. */
import {ac as Match,M as RULES,ah as LandingPredictor} from './assets/reference-engine/rules-B5RZs2I4.js';
import {C as Character,b as setLowDetail,exactModelCache,exactLiteCache} from './assets/reference-engine/characters-BhVrNo1b.js';
import {A as ReferenceArena} from './assets/reference-engine/arena-DxaLzt0N.js';
import {G as GLTFLoader} from './assets/reference-engine/three-addons-DxBpXyda.js';
import {b5 as Renderer,aj as Camera,V as Vector,G as Group,d as Mesh,l as Sphere,r as Cone,g as Cylinder,M as Material,C as Color,aH as Tone,exactLoadingManager as manager} from './assets/reference-engine/three-core-D-VvOV-g.js';
import {loadCachedModel} from './assets/model-cache.mjs';
const $=id=>document.getElementById(id),clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),v=(x=0,y=0,z=0)=>new Vector(x,y,z),source='/models/characters/athlete-pro-5.glb';
const refs=['camp_cooler','hoarding','kit_bag','laptop','meeting_chair','official_judge_f','official_service','water_crate'],map=new Map(),blobURLs=[];
let renderer,arena,camera,bird,engine,snapshot,active=false,paused=true,previous=0,acc=0,frameId=0,mode='swipe',cameraMode='behind',assist=true,autoReach=true,autoReachStamp=null;
let keys=new Set(),stick={x:0,y:0,id:null},swipe=null,charge=null,queued=null,seq=0,actions={},lastEvent=0,lastPhase='',lastScore='',notificationUntil=0;
let rigs=new Map(),archive=[],pointStart=0,lastPoint=[],winningPoint=[],recordEvery=4,recordTick=-100,replay=null,markerVisible=true,follow=null;
const predictor=new LandingPredictor();
const TOUCH=matchMedia('(pointer: coarse)').matches||navigator.maxTouchPoints>0;
function status(text){$('loading').textContent=text;}
function neutralTexture(){const c=document.createElement('canvas');c.width=512;c.height=128;const x=c.getContext('2d');x.fillStyle='#102b35';x.fillRect(0,0,512,128);x.fillStyle='#7ce7cc';x.fillRect(0,3,512,4);x.fillStyle='#e9f7f3';x.font='900 36px system-ui';x.textAlign='center';x.fillText('ONLYBADMINTON',256,72);x.font='700 15px system-ui';x.fillText('ARENA · CENTRE COURT',256,99);return c.toDataURL();}
async function cachedBlob(path){const bytes=await loadCachedModel({parseAsync:async b=>b,loadAsync:async url=>{const r=await fetch(url);if(!r.ok)throw Error('Model '+r.status);return r.arrayBuffer();}},new URL(path,location.origin));const url=URL.createObjectURL(new Blob([bytes],{type:'model/gltf-binary'}));blobURLs.push(url);return url;}
async function initialize(){
 try{
  status('Preparing original character and stadium assets…');
  const texture=neutralTexture();
  const [asset,...props]=await Promise.all([cachedBlob('/assets/playernew-source.glb'),...refs.map(n=>cachedBlob('/assets/stadium-reference/'+n+'.glb'))]);
  refs.forEach((n,i)=>map.set(n,props[i]));
  // URL rebinding only. Every GLB was already authorized and cached by
  // the Arena manifest. The original renderer cannot reach external sites.
  manager.setURLModifier(url=>{
   if(/^blob:|^data:/i.test(url))return url;
   const p=new URL(url,location.href);
   if(p.pathname.startsWith('/models/characters/'))return asset;
   if(p.pathname.startsWith('/models/stadium/')){
    const name=p.pathname.split('/').pop().replace(/\.glb$/,'');return map.get(name==='umpire_suit'?'official_service':name)||asset;
   }
   if(p.pathname.startsWith('/assets/sponsors/')||p.pathname.startsWith('/assets/banners/'))return texture;
   if(p.origin!==location.origin)return texture;
   return p.href;
  });
  // The original model loader receives its own native, unchanged T-pose
  // scene. Cache the template under source keys in its normal cache map.
  const gltf=await new GLTFLoader().loadAsync(asset);
  for(const name of ['default-athlete',...Array.from({length:7},(_,i)=>'athlete-pro-'+(i+2))]){
   const url='/models/characters/'+name+'.glb';exactModelCache.set(url,Promise.resolve(gltf.scene));exactModelCache.set(url+'?v=4',Promise.resolve(gltf.scene));exactLiteCache.set(url.replace(/\.glb$/,'.lite')+'?v=4',Promise.resolve(null));
  }
  renderer=new Renderer({canvas:$('court'),antialias:true,alpha:false,powerPreference:TOUCH?'default':'high-performance'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,TOUCH?1.15:1.35));renderer.shadowMap.enabled=!TOUCH;renderer.toneMapping=Tone;renderer.toneMappingExposure=1.10;
  arena=new ReferenceArena('medium');
  // Preserve the original visual system but use the owner's arena brand.
  try{const t=arena.tournament;arena.setTournament({...t,shortName:'ONLYBADMINTON',city:'ONLYBADMINTON ARENA',presentedBy:'ONLYBADMINTON',netSponsor:'ONLYBADMINTON',backdropBannerUrl:null,bannerPalette:[{title:'ONLYBADMINTON',year:'ARENA',bg:'#162b36',acc:'#75eac8'},{title:'WORLD COURT',year:'PRO',bg:'#14202b',acc:'#94d9cd'}]});}catch{}
  // The user's established preference: no vertical contact marker beam.
  if(arena.landingMarker.children[2])arena.landingMarker.children[2].visible=false;
  setLowDetail(TOUCH);camera=new Camera(51,1,.08,100);bird=makeBird();arena.scene.add(bird);
  new ResizeObserver(resize).observe($('stage'));resize();createNewMatch(false);
  $('start').disabled=false;$('start').textContent='START EXACT MATCH';status('Ready · original rules and motion loaded');frameId=requestAnimationFrame(frame);
 }catch(e){console.error(e);$('start').textContent='RELOAD REQUIRED';status('Exact mode could not start: '+(e?.message||'graphics unavailable'));}
}
function makeBird(){const g=new Group();g.name='ReferenceRulesShuttle';const white=new Material({color:0xf9f7e9,roughness:.9,side:2}),cork=new Material({color:0xf4e0b4,roughness:.85}),tape=new Material({color:0xeae9e3,roughness:.8});
 const mesh=(geo,mat,x,y,z)=>{const m=new Mesh(geo,mat);m.position.set(x,y,z);g.add(m);return m;};
 mesh(new Sphere(.10,12,8),cork,0,.105,0);mesh(new Cylinder(.085,.10,.055,16),tape,0,.135,0);
 // Compact feather cone points away from the cork. Simulation position
 // and orientation always come from the exact original shuttle state.
 mesh(new Cone(.185,.34,16,1,true),white,0,-.064,0).rotation.x=Math.PI;
 for(let i=0;i<16;i++){const a=i/16*Math.PI*2;const f=mesh(new Cylinder(.008,.010,.29,5),white,.096*Math.cos(a),-.055,.096*Math.sin(a));f.rotation.z=.34*Math.cos(a);f.rotation.x=-.34*Math.sin(a);}
 return g;
}
const kit=(name,color)=>({displayName:name,countryCode:'INT',modelUrl:source,skinTone:'#c68b59',faceId:'classic-pro',eyeColor:'#2e1d13',facialHair:'clean',hairColor:'#17181c',hairStyle:'crop',jerseyColor:color,shortsColor:'#171b23',shoeColor:'#f8fafc',racketId:'aero-club',gripId:'basic-black',stringId:'stock-default'});
function playerConfigs(format,level){const difficulty={easy:'club',normal:'national',hard:'world_tour'}[level]||'national';const a=[{id:'you',name:'YOU',side:'A',slotIndex:0,isAI:false,difficulty,loadout:kit('PLAYER 1','#1646b8')},{id:'rival',name:'RIVAL',side:'B',slotIndex:0,isAI:true,difficulty,loadout:kit('RIVAL','#dc2626')}];if(format==='2v2')a.push({id:'partner',name:'PARTNER',side:'A',slotIndex:1,isAI:true,difficulty,loadout:kit('PARTNER','#1646b8')},{id:'rival2',name:'RIVAL 2',side:'B',slotIndex:1,isAI:true,difficulty,loadout:kit('RIVAL 2','#dc2626')});return a;}
function resetControls(){keys.clear();stick={x:0,y:0,id:null};swipe=charge=queued=null;actions={};$('knob').style.transform='';}
function createNewMatch(play=true){const format=$('format').value,level=$('difficulty').value;
 engine=new Match(format,playerConfigs(format,level),Number($('gamesMax').value));snapshot=engine.getSnapshot();predictor.reset();
 for(const p of snapshot.players){let rig=rigs.get(p.id);if(!rig){rig=new Character(arena.scene,p.loadout,{expressiveHands:!TOUCH});rigs.set(p.id,rig);}rig.teleport(p);rig.root.visible=true;}
 for(const [id,rig] of rigs)if(!snapshot.players.some(p=>p.id===id))rig.root.visible=false;
 mode=$('mode').value;assist=$('assist').value==='on';autoReach=$('reach').value==='auto';autoReachStamp=null;cameraMode=$('camera').value;active=play;paused=!play;follow=null;acc=0;lastEvent=0;lastPhase='';lastScore='';archive=[];pointStart=0;lastPoint=[];winningPoint=[];recordTick=-100;recordEvery=4;replay=null;resetControls();
 $('setup').hidden=play;$('paused').hidden=true;$('result').hidden=true;$('lastReplay').hidden=true;$('replayHud').hidden=true;
 syncHUD(snapshot);render(snapshot,.016,true);
}
function ownsServe(s){return s.phase==='pre_serve'&&s.score.servingPlayerId==='you';}
function hit(type,amount=.45){if(!active||paused||replay)return;const s=engine.getSnapshot();if(s.phase==='pre_serve'&&!ownsServe(s))return;if(ownsServe(s))type=['smash','forehand','serve_flick'].includes(type)?'serve_flick':'serve_low';queued={type,amount:clamp(amount,.12,1)};charge=null;}
function beginCharge(type,id){if(!active||paused||replay)return;charge={type,id,t:performance.now()};}
function releaseCharge(type,id,cancel=false){if(!charge||charge.id!==id)return;const a=charge;charge=null;if(!cancel)hit(type||a.type,clamp(.38+(performance.now()-a.t)/1100,.38,1));}
function buildInput(s){const p=s.players.find(x=>x.id==='you'),turn=p.side==='A'?1:-1;let x=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0),z=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);if(Math.hypot(stick.x,stick.y)>.06){x=stick.x;z=stick.y;}const len=Math.hypot(x,z);if(len>1){x/=len;z/=len;}
 let moveX=-x*turn,moveZ=z*turn;
 // Assistance is only a player input. The original engine owns speed,
 // acceleration, fatigue, contacts, serving faults and court constraints.
 if(assist&&Math.hypot(moveX,moveZ)<.02&&s.shuttle.active&&s.shuttle.inPlay&&s.shuttle.lastHitSide!==p.side&&['rally','serve_flight'].includes(s.phase)){
  const prediction=predictor.predict(s.shuttle,1.45,4.5),t=prediction.interceptPos,dx=t.x-p.pos.x,dz=t.z-p.pos.z,d=Math.hypot(dx,dz);
  if(turn*t.z<-.10&&d>.78){moveX=dx/d*Math.min(1,d*.85);moveZ=dz/d*Math.min(1,d*.85);}
 }
 // Automatic reach is an input suggestion, not a physics override. The
 // original engine still decides whether the lunge/dive action is legal.
 if(autoReach&&assist&&s.shuttle.active&&s.shuttle.inPlay&&s.shuttle.lastHitSide!==p.side&&p.grounded&&!(p.swingTimer>0||p.lungeTimer>0||p.diveTimer>0)){
  const key=s.shuttle.lastHitBy+'|'+Math.round((s.time-s.shuttle.timeSinceHit)*2);
  const pred=predictor.predict(s.shuttle,.6,4.5),target=pred.interceptPos,dx=target.x-p.pos.x,dz=target.z-p.pos.z,d=Math.hypot(dx,dz);
  if(key!==autoReachStamp&&turn*target.z<-.15&&pred.interceptTime<.24&&pred.interceptTime>=0&&target.y<1.10&&d>1.10&&d<2.15&&s.shuttle.vel.y<0){
   moveX=dx/d;moveZ=dz/d;if(d>1.78&&Math.abs(p.pos.z)<4.2&&!(p.diveCooldown>0))actions.dive=true;else actions.lunge=true;autoReachStamp=key;
  }
 }
 const req=queued;queued=null;const out={moveX,moveZ,aimX:clamp(-x*2.3*turn,-2.55,2.55),aimZ:turn*(z<-.5?2.8:4.8),lookYaw:p.side==='A'?0:Math.PI,lookPitch:-.31,sprint:keys.has('ShiftLeft')||keys.has('ShiftRight')||assist,splitStep:!!actions.split,lunge:!!actions.lunge,dive:!!actions.dive,jump:!!actions.jump,shotRequest:req?.type??null,shotCharge:req?.amount??.45,chargingShot:charge?.type??null,cancelCharge:false,autoSide:mode==='buttons',seq:++seq};actions={};return out;
}
function record(s,force=false){if(!force&&s.tick-recordTick<recordEvery)return;recordTick=s.tick;archive.push(s);if(archive.length>15000){archive=archive.filter((_,i)=>i%2===0);recordEvery*=2;} }
function advance(){const prev=engine.phase;engine.setPlayerInput('you',buildInput(snapshot));engine.step(1/60);snapshot=engine.getSnapshot();const s=snapshot;
 record(s,prev!==s.phase||s.lastEvent?.id!==lastEvent);
 if(prev!==s.phase&&['point_over','match_over','interval'].includes(s.phase)&&!['point_over','match_over','interval'].includes(prev)){lastPoint=archive.filter(x=>x.time>=pointStart);if(s.phase==='match_over')winningPoint=lastPoint.slice();}
 if(prev!==s.phase&&s.phase==='pre_serve')pointStart=s.time;
 if(s.lastEvent&&s.lastEvent.id!==lastEvent){lastEvent=s.lastEvent.id;notificationUntil=performance.now()+1250;$('hint').textContent=s.lastEvent.message||'';if(s.lastEvent.type==='net_clip')arena.triggerNetShake?.(.7);}
 if(s.phase==='match_over'){active=false;paused=true;$('resultTitle').textContent=s.score.gamesA>s.score.gamesB?'Victory!':'Match complete';$('resultScore').textContent='Games '+s.score.gamesA+' – '+s.score.gamesB+' · '+s.score.gameHistory.map(g=>g.a+'–'+g.b).join(' / ');$('fullReplay').disabled=archive.length<2;$('winningReplay').disabled=winningPoint.length<2;$('result').hidden=false;}
}
function resize(){if(!renderer||!camera)return;const r=$('stage').getBoundingClientRect(),w=Math.max(1,Math.round(r.width)),h=Math.max(1,Math.round(r.height));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
function render(s,dt,snap=false){if(!s||!renderer)return;const p=s.players.find(q=>q.id==='you')||s.players[0],side=p.side==='A'?1:-1;
 for(const q of s.players){const rig=rigs.get(q.id);if(!rig)continue;const serving=s.phase==='pre_serve'&&s.score.servingPlayerId===q.id;rig.update(q,Math.max(.001,dt),s.shuttle.pos,serving,s.shuttle,s.phase==='pre_serve'&&!serving);}
 bird.visible=s.shuttle.active||s.shuttle.waitingForServe;bird.position.set(s.shuttle.pos.x,s.shuttle.pos.y,s.shuttle.pos.z);const dir=v(s.shuttle.dir.x,s.shuttle.dir.y,s.shuttle.dir.z);if(dir.lengthSq()>.01)bird.quaternion.setFromUnitVectors(v(0,1,0),dir.normalize());bird.scale.setScalar(.52);
 if(markerVisible&&s.shuttle.active&&s.shuttle.inPlay){const pred=predictor.predict(s.shuttle,.2,4.5),pos=pred.landingPos;arena.landingMarker.visible=true;arena.landingMarker.position.set(pos.x,.032,pos.z);const incoming=s.shuttle.lastHitSide!==p.side,dist=Math.hypot(p.pos.x-s.shuttle.pos.x,p.pos.z-s.shuttle.pos.z);arena.setLandingMarkerStyle(incoming&&dist<1.47?'in_range':'flying');if(arena.landingMarker.children[2])arena.landingMarker.children[2].visible=false;}else arena.landingMarker.visible=false;
 arena.updateJumbotronScore(s);arena.updateServeReceiveIndicator(s,'you',performance.now());arena.aimReticle.visible=false;arena.update(Math.min(.05,dt),s.shuttle.pos);
 const narrow=camera.aspect<.8,extra=s.format==='2v2'?.65:0;let goal,look;
 if(cameraMode==='broadcast'){goal=v(p.pos.x*.25,7.8,-side*12.8);look=v(p.pos.x*.22,.9,s.shuttle.pos.z*.15);}
 else if(cameraMode==='high'){goal=v(0,12,-side*9.4);look=v(0,.35,0);}
 else {const distance=(narrow?6.7:5.8)+extra+Math.max(0,Math.abs(p.pos.z)-3.6)*.24;goal=v(p.pos.x,3.5+p.pos.y*.45,p.pos.z-side*distance);look=v(p.pos.x,.55,p.pos.z+side*5.9);}
 if(!follow||snap){camera.position.copy(goal);follow=look.clone();}else{const k=1-Math.exp(-Math.max(dt,.001)*9);camera.position.lerp(goal,k);follow.lerp(look,k);}
 camera.fov=narrow?54:s.format==='2v2'?50:46;camera.lookAt(follow);camera.updateProjectionMatrix();renderer.render(arena.scene,camera);
}
function syncHUD(s){const p=s.players.find(x=>x.id==='you')||s.players[0],score=s.score;$('a').textContent=score.pointsA;$('b').textContent=score.pointsB;$('games').textContent=score.gamesA+' – '+score.gamesB;$('game').textContent='GAME '+score.currentGame;$('formatLabel').textContent=s.format==='2v2'?'DOUBLES':'SINGLES';$('aserve').textContent=score.servingSide==='A'?'● SERVE':'';$('bserve').textContent=score.servingSide==='B'?'● SERVE':'';$('energy').style.width=clamp(p.stamina,0,100)+'%';$('stamina').textContent=Math.round(p.stamina)+'%';$('speed').textContent=s.fastestSmashKmh>0?Math.round(s.fastestSmashKmh)+' km/h':'—';$('rally').textContent=s.rallyShots;$('power').style.height=clamp(p.chargeLevel||0,0,1)*100+'%';$('powerText').textContent=p.chargeActive?Math.round((p.chargeLevel||0)*100)+'%':'—';
 const live=active&&!paused&&!replay,serve=live&&ownsServe(s);$('serveButtons').hidden=!serve;$('swipe').hidden=!live||mode!=='swipe'||serve;$('buttons').hidden=!live||mode!=='buttons'||serve;$('move').hidden=!live;document.querySelector('.foot').hidden=!live;$('split').hidden=autoReach;$('lunge').hidden=autoReach;$('dive').hidden=autoReach;$('lastReplay').hidden=!(live&&lastPoint.length>1&&['pre_serve','point_over','interval'].includes(s.phase));$('timer').textContent=serve&&s.serveClock<=RULES.SERVE_CLOCK_WARN_SECONDS?'SERVE · '+Math.ceil(s.serveClock)+'s':'';if(performance.now()>notificationUntil)$('hint').textContent=s.phase==='pre_serve'?(serve?'Your serve · diagonal box':score.servingSide==='A'?'Partner serves':'Receive the serve'):s.phase==='interval'?'INTERVAL':s.phase==='match_over'?'MATCH COMPLETE':'';
}
function frame(now){frameId=requestAnimationFrame(frame);if(!engine||document.hidden){previous=now;return;}const dt=Math.min(.05,Math.max(.001,(now-(previous||now))/1000));previous=now;
 if(replay){if(replay.playing){replay.time+=dt*replay.speed;while(replay.i+1<replay.frames.length&&replay.frames[replay.i+1].time<=replay.time)replay.i++;if(replay.i===replay.frames.length-1){replay.playing=false;replay.dirty=true;$('playReplay').textContent='PLAY';}}const s=replay.frames[replay.i];if(replay.playing||replay.dirty){render(s,replay.playing?dt*replay.speed:.001,replay.dirty);replay.dirty=false;}syncReplay(s);return;}
 if(active&&!paused){acc=Math.min(acc+dt,4/60);while(acc>=1/60&&active){advance();acc-=1/60;} }
 if(!paused||!active)render(snapshot,dt,false);syncHUD(snapshot);
}
function syncReplay(s){$('timeline').value=replay.i;$('replayScore').textContent=s.score.pointsA+' – '+s.score.pointsB+' · G'+s.score.currentGame;}
function startReplay(frames){if(!frames?.length||frames.length<2)return;resetControls();replay={frames,playing:true,i:0,time:frames[0].time,speed:Number($('replaySpeed').value),wasActive:active,wasPaused:paused};paused=true;$('result').hidden=true;$('paused').hidden=true;$('replayHud').hidden=false;$('timeline').max=frames.length-1;$('playReplay').textContent='PAUSE';$('lastReplay').hidden=true;$('swipe').hidden=$('buttons').hidden=$('move').hidden=$('serveButtons').hidden=true;document.querySelector('.foot').hidden=true;for(const p of frames[0].players)rigs.get(p.id)?.teleport(p);predictor.reset();render(frames[0],.016,true);}
function stopReplay(){if(!replay)return;const old=replay;replay=null;paused=old.wasPaused;active=old.wasActive;$('replayHud').hidden=true;if(snapshot.phase==='match_over')$('result').hidden=false;for(const p of snapshot.players)rigs.get(p.id)?.teleport(p);predictor.reset();render(snapshot,.016,true);syncHUD(snapshot);}
$('start').onclick=()=>createNewMatch();$('again').onclick=()=>createNewMatch();$('restart').onclick=()=>createNewMatch();
function menu(){stopReplay();resetControls();active=false;paused=true;$('setup').hidden=false;$('paused').hidden=true;$('result').hidden=true;syncHUD(snapshot);}
$('menu').onclick=$('resultMenu').onclick=menu;$('pause').onclick=()=>{if(replay){stopReplay();return;}if(!active)return;paused=!paused;resetControls();$('paused').hidden=!paused;};$('resume').onclick=()=>{paused=false;$('paused').hidden=true;resetControls();};
$('cam').onclick=()=>{const modes=['behind','broadcast','high'];cameraMode=modes[(modes.indexOf(cameraMode)+1)%3];$('cam').textContent=cameraMode==='behind'?'CAM':cameraMode==='high'?'HIGH':'TV';follow=null;if(replay)replay.dirty=true;};
$('lastReplay').onclick=()=>startReplay(lastPoint);$('fullReplay').onclick=()=>startReplay(archive);$('winningReplay').onclick=()=>startReplay(winningPoint);$('exitReplay').onclick=stopReplay;$('playReplay').onclick=()=>{if(!replay)return;if(replay.i===replay.frames.length-1){replay.i=0;replay.time=replay.frames[0].time;for(const p of replay.frames[0].players)rigs.get(p.id)?.teleport(p);}replay.playing=!replay.playing;$('playReplay').textContent=replay.playing?'PAUSE':'PLAY';};$('replaySpeed').onchange=()=>{if(replay)replay.speed=Number($('replaySpeed').value);};$('timeline').oninput=()=>{if(!replay)return;replay.i=Number($('timeline').value);replay.time=replay.frames[replay.i].time;replay.dirty=true;for(const p of replay.frames[replay.i].players)rigs.get(p.id)?.teleport(p);predictor.reset();};
for(const k of ['split','jump','lunge','dive'])$(k).onclick=()=>{if(active&&!paused)actions[k]=true;};
for(const button of document.querySelectorAll('[data-shot]')){const type=button.dataset.shot;button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);beginCharge(type,e.pointerId);});button.addEventListener('pointerup',e=>releaseCharge(type,e.pointerId));button.addEventListener('pointercancel',e=>releaseCharge(type,e.pointerId,true));button.addEventListener('click',e=>{if(e.detail===0)hit(type);});}
const shots={KeyK:'forehand',Digit6:'backhand',KeyQ:'drop',KeyE:'net',KeyF:'drive',Digit5:'smash',KeyJ:'auto'};
window.addEventListener('keydown',e=>{if(!active||paused||replay||e.target.matches?.('input,select,button'))return;keys.add(e.code);if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space'].includes(e.code))e.preventDefault();if(e.repeat)return;if(shots[e.code])beginCharge(shots[e.code],e.code);if(e.code==='Space'){if(ownsServe(snapshot))hit('serve_flick');else actions.jump=true;}if(e.code==='KeyX')actions.split=true;if(e.code==='KeyC')actions.lunge=true;if(e.code==='KeyZ')actions.dive=true;if(e.code==='Escape')$('pause').click();});
window.addEventListener('keyup',e=>{keys.delete(e.code);if(shots[e.code])releaseCharge(shots[e.code],e.code);});window.addEventListener('blur',resetControls);document.addEventListener('visibilitychange',()=>{if(document.hidden){resetControls();if(active&&!paused&&!replay)$('pause').click();}});
const move=$('move');function joystick(e){const r=move.getBoundingClientRect(),dx=(e.clientX-r.left-r.width/2)/(r.width*.38),dy=(e.clientY-r.top-r.height/2)/(r.height*.38),d=Math.max(1,Math.hypot(dx,dy));stick.x=dx/d;stick.y=-dy/d;$('knob').style.transform='translate('+stick.x*r.width*.32+'px,'+(-stick.y*r.height*.32)+'px)';}move.onpointerdown=e=>{move.setPointerCapture(e.pointerId);stick.id=e.pointerId;joystick(e);};move.onpointermove=e=>{if(stick.id===e.pointerId)joystick(e);};move.onpointerup=move.onpointercancel=e=>{if(stick.id===e.pointerId){stick={x:0,y:0,id:null};$('knob').style.transform='';}};
function startSwipe(e){if(mode!=='swipe'||!active||paused||replay||swipe)return;swipe={id:e.pointerId,x:e.clientX,y:e.clientY,t:performance.now()};e.currentTarget.setPointerCapture(e.pointerId);}
function endSwipe(e){if(swipe?.id!==e.pointerId)return;const a=swipe;swipe=null;const dx=e.clientX-a.x,dy=e.clientY-a.y,d=Math.hypot(dx,dy),speed=d/Math.max(40,performance.now()-a.t);if(d<12){hit('forehand',.4);return;}let type=Math.abs(dx)>Math.abs(dy)*1.25?(dx<0?'backhand':'drive'):dy>0?(speed>.25?'smash':'drop'):Math.abs(dx)>Math.abs(dy)*.40?'drop':'forehand';if(ownsServe(snapshot))type=dy<0?'serve_flick':'serve_low';hit(type,clamp(.30+speed*.60,.30,.96));}
for(const el of [$('swipe'),$('court')]){el.onpointerdown=startSwipe;el.onpointerup=endSwipe;el.onpointercancel=()=>swipe=null;}
window.addEventListener('pagehide',()=>{cancelAnimationFrame(frameId);for(const u of blobURLs)URL.revokeObjectURL(u);});
window.ReferenceMatch={getSnapshot:()=>engine?.getSnapshot(),getRigStatus:()=>[...rigs.entries()].map(([id,r])=>({id,ready:r.isModelReady(),pose:{...r.animController.pose}})),getRuleSettings:()=>RULES,begin:()=>createNewMatch(),...(new URLSearchParams(location.search).has('profile')?{stepForTest:n=>{for(let i=0;i<n;i++)advance();render(snapshot,.016,true);syncHUD(snapshot);return engine.getSnapshot();},shotForTest:hit,setReplay:startReplay}:{})};
initialize();
