/* Original instant replay recorder: fixed-step match frames, time-based
   playback and isolated renderer lock. The game remains authoritative. */
(async () => {
 const {ReplayRing,REPLAY_MAX_FRAMES,replayTimeSample}=await import('./assets/replay-buffer.mjs?v=86');
 let arena,current=new ReplayRing(),saved=[],matchId='',playing=false,index=0,raf=0,last=0,playTime=0,view='cinematic',speed=1,replayLock=null,recording=false,lastDraw=0;
 const modal=document.createElement('dialog');modal.className='arena-replay';modal.setAttribute('aria-label','Last point instant replay');modal.dataset.replayMode='REPLAY';
 modal.innerHTML='<section><header><div><small class="rp-badge"><i aria-hidden="true"></i> REPLAY</small><h2>Last point replay</h2></div><button type="button" data-rp-close aria-label="Exit replay">EXIT REPLAY ✕</button></header><p data-rp-score>Replay your last completed point.</p><div class="rp-view" role="group" aria-label="Replay camera angles"><span class="rp-camera-hint" aria-hidden="true">14 CAMERAS · SCROLL FOR MORE ↓</span><button type="button" data-rp-view="behind">BROADCAST COURT</button><button type="button" data-rp-view="cinematic">SIDELINE NET CAM</button><button type="button" data-rp-view="follow">FOLLOW SHUTTLE</button><button type="button" data-rp-view="overhead">OVERHEAD 3D</button><button type="button" data-rp-view="baseline">PLAYER BASELINE</button><button type="button" data-rp-view="impact">IMPACT CLOSE-UP</button><button type="button" data-rp-view="reverse">REVERSE COURT</button><button type="button" data-rp-view="umpire">UMPIRE CAM</button><button type="button" data-rp-view="tape">NET TAPE CAM</button><button type="button" data-rp-view="player-pov">PLAYER POV</button><button type="button" data-rp-view="opponent-pov">OPPONENT POV</button><button type="button" data-rp-view="corner">CORNER DIAGONAL</button><button type="button" data-rp-view="cable">CABLE CAM</button><button type="button" data-rp-view="tactical">TACTICAL</button></div><canvas data-rp-cinema width="960" height="540" aria-label="Recorded cinematic three-dimensional rally"></canvas><canvas data-rp-tactical width="500" height="650" aria-label="Recorded court and shuttle movement" hidden></canvas><div class="rp-infos"><span data-rp-time></span><span data-rp-state role="status"></span><span data-rp-height></span></div><label class="rp-timebar">Timeline<input type="range" min="0" step="1" value="0" aria-label="Replay timeline"></label><div class="rp-actions"><button type="button" data-rp-play aria-label="Play replay">▶︎ PLAY</button><button type="button" data-rp-restart aria-label="Restart replay">↺ RESTART</button><label>Speed<select aria-label="Playback speed"><option value=".25">0.25×</option><option value=".4">0.4×</option><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label></div><p class="rp-note">Recorded at 60 Hz · up to 30 seconds · simulation paused</p></section>';
 document.body.append(modal);
 const q=s=>modal.querySelector(s),canvas=q('[data-rp-tactical]'),cinema=q('[data-rp-cinema]'),range=q('input'),play=q('[data-rp-play]'),selector=q('select');
 const duration=()=>saved.length?saved.at(-1).t-saved[0].t:0;
 const ended=()=>saved.length>0&&playTime>=saved.at(-1).t;
 const angleNames={behind:'broadcast',cinematic:'net',follow:'follow',overhead:'overhead',baseline:'behind',impact:'impact',reverse:'reverse',umpire:'umpire',tape:'tape','player-pov':'player-pov','opponent-pov':'opponent-pov',corner:'corner',cable:'cable'};
 function paintTransport(){
  const complete=ended(),status=playing?'PLAYING':complete?'POINT COMPLETE • PAUSED':'PAUSED';
  const text=playing?'Ⅱ PAUSE':complete?'↻ PLAY AGAIN':'▶︎ PLAY',label=playing?'Pause replay':complete?'Play replay again':'Play replay';
  if(play.textContent!==text)play.textContent=text;play.setAttribute('aria-label',label);
  const state=q('[data-rp-state]');if(state.textContent!==status)state.textContent=status;
  modal.dataset.replayState=playing?'playing':complete?'complete':'paused';
 }
 function reset(id=''){matchId=id;current.clear();saved=[];recording=false;syncButtons();}
 function capture(item){
  if(!arena||!item)return;
  if(item.matchId!==matchId)reset(item.matchId);
  if(!recording){
   if(item.final)return;
   current.clear();recording=true;
   if(item.frame.mode!=='practice')saved=[];
   syncButtons();
  }
  current.push(item);
  if(item.final){saved=current.toArray();current.clear();recording=false;syncButtons();}
 }
 function available(){
  if(!arena||saved.length<2||arena.getStats().matchId!==matchId)return false;
  return !!arena.canReviewLastPoint?.();
 }
 function syncButtons(){
  if(!arena)return;
  const ok=available(),options=arena.getBroadcastOptions?.(),paused=arena.isPaused?.(),phase=arena.getStats().phase;
  for(const b of document.querySelectorAll('[data-arena-replay]')){
   const show=ok&&(!b.hasAttribute('data-last-point-replay')||!!options?.replay&&!paused&&phase!=='result');
   if(b.hidden===show)b.hidden=!show;if(b.disabled===show)b.disabled=!show;
  }
 }
 function syncView(){
  const native=saved.some(f=>f.visual);modal.dataset.replayNative=String(native);
  for(const b of modal.querySelectorAll('[data-rp-view]')){b.setAttribute('aria-pressed',String(b.dataset.rpView===view));b.disabled=b.dataset.rpView!=='tactical'&&!native;}
  cinema.hidden=view==='tactical';canvas.hidden=view!=='tactical';
 }
  function tactical(f,i,target=canvas,source=saved){const ctx=target.getContext('2d'),w=target.width,h=target.height,scale=Math.min((w-70)/6.1,(h-82)/13.4),x=p=>w/2+p*scale,z=p=>h/2+p*scale;
    ctx.fillStyle='#081a24';ctx.fillRect(0,0,w,h);ctx.fillStyle='#26615c';ctx.fillRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));ctx.strokeStyle='#e3f5e8';ctx.lineWidth=2;ctx.strokeRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));
    const line=(x1,z1,x2,z2)=>{ctx.beginPath();ctx.moveTo(x(x1),z(z1));ctx.lineTo(x(x2),z(z2));ctx.stroke();};[-2.59,2.59].forEach(a=>line(a,-6.7,a,6.7));[-4.72,-1.98,0,1.98,4.72].forEach(a=>line(-3.05,a,3.05,a));line(0,-6.7,0,-1.98);line(0,1.98,0,6.7);ctx.lineWidth=3;ctx.strokeStyle='#c4d1ce';line(-3.3,0,3.3,0);
    ctx.lineWidth=2;ctx.strokeStyle='#f9d385';ctx.setLineDash([5,6]);ctx.beginPath();for(let j=Math.max(0,i-90);j<=i;j++){const p=source[j].frame.shuttle.position;ctx.lineTo(x(p[0]),z(p[2]));}ctx.stroke();ctx.setLineDash([]);
    for(let j=0;j<f.actors.length;j++){const a=f.actors[j];if(!a.visible)continue;ctx.beginPath();ctx.arc(x(a.x),z(a.z),12,0,Math.PI*2);ctx.fillStyle=j%2?'#f19775':'#c6f876';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#07131d';ctx.stroke();ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#0c1921';ctx.fillText(j===0?'Y':j===2?'P':j===1?'1':'2',x(a.x),z(a.z)+4);}
    const p=f.shuttle.position;ctx.beginPath();ctx.arc(x(p[0]),z(p[2]),5+Math.min(5,p[1]),0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#f9d385';ctx.stroke();
  }

 function draw(ms=playTime){
  const at=replayTimeSample(saved,ms);if(!at)return false;
  const {index:i,a,b,alpha}=at;index=i;
  const f=a.frame,next=b.frame,lerp=(x,y)=>x+(y-x)*alpha;
  if(view!=='tactical'){
   const angle=angleNames[view]||'broadcast';
   if(!a.visual||!arena.renderReplayVisual?.(cinema,a.visual,b.visual,alpha,angle)){view='tactical';syncView();}
  }
  if(view==='tactical'){
   const shuttle={position:f.shuttle.position.map((n,j)=>lerp(n,next.shuttle.position[j]))},actors=f.actors.map((p,j)=>({...p,x:lerp(p.x,next.actors[j]?.x??p.x),z:lerp(p.z,next.actors[j]?.z??p.z)}));
   tactical({...f,shuttle,actors},i);
  }
  const end=saved.at(-1).frame,qscore=end.points||[0,0];
  q('[data-rp-score]').textContent='COMPLETED POINT  ·  '+qscore[0]+' – '+qscore[1]+'  ·  '+end.mode.toUpperCase()+'  ·  '+end.rally+' SHOTS';
  const time=at.at-saved[0].t,y=lerp(f.shuttle.position[1],next.shuttle.position[1]);
  q('[data-rp-time]').textContent=(time/1000).toFixed(2)+' / '+(duration()/1000).toFixed(2)+' s';
  q('[data-rp-height]').textContent='SHUTTLE '+y.toFixed(2)+' m';
  range.value=ended()?range.max:Math.round(time);range.setAttribute('aria-valuetext',(time/1000).toFixed(2)+' seconds');
  range.style.setProperty('--rp-progress',(duration()?100*time/duration():100)+'%');
  return true;
 }
 function stop(){
  playing=false;cancelAnimationFrame(raf);raf=0;paintTransport();
 }
 function advanceTime(now){
  // A blocked GPU/framebuffer copy is not viewed play time. On weak
  // devices avoid jumping through an entire short rally between two
  // rendered frames; normal 60/30Hz and tactical playback remain real-time.
  const elapsed=Math.max(0,now-last),visibleElapsed=view==='tactical'?elapsed:Math.min(100,elapsed);
  playTime=Math.min(saved.at(-1).t,playTime+visibleElapsed*speed);last=now;
 }
 function loop(now){
  if(!playing||!modal.open)return;
  try{
   advanceTime(now);
   if(ended()){draw();stop();return;}
   // Reserve event-loop space after expensive framebuffer copies. Playback
   // time remains wall-clock interpolated; mobile targets 30 visual fps.
   if(now-lastDraw>=(matchMedia('(pointer:coarse)').matches?25:12)){draw();lastDraw=performance.now();}
   raf=requestAnimationFrame(loop);
  }catch{stop();view='tactical';syncView();draw();}
 }
 function seek(ms){
  if(!saved.length||!modal.open)return;stop();playTime=Math.min(saved.at(-1).t,saved[0].t+Math.max(0,Number(ms)||0));draw();paintTransport();
 }
 function startPlaying(){
  if(!saved.length||!modal.open||playing)return;
  if(ended()){playTime=saved[0].t;draw();}
  playing=true;last=performance.now();lastDraw=0;paintTransport();raf=requestAnimationFrame(loop);
 }
 function releaseReplay(){
  stop();const old=replayLock;replayLock=null;document.body.classList.remove('arena-replaying');
  if(old)arena?.setBroadcastLock?.('replay',false,old.id);
  syncButtons();
 }
 function closeReplay(){if(modal.open)modal.close();releaseReplay();}
 function open(){
  if(modal.open||!available()||document.hidden||arena.getBroadcastLock?.())return false;
  const st=arena.getStats();
  if(!arena.setBroadcastLock?.('replay',true,st.matchId))return false;
  replayLock={id:st.matchId};document.body.classList.add('arena-replaying');
  try{
   stop();index=0;playTime=saved[0].t;speed=1;selector.value='1';range.max=Math.ceil(duration());
   view=saved.some(f=>f.visual)?(st.mode==='practice'?'cinematic':'behind'):'tactical';syncView();
   modal.showModal();syncButtons();startPlaying();return true;
  }catch{closeReplay();return false;}
 }
 play.onclick=()=>{if(playing){advanceTime(performance.now());stop();draw();}else startPlaying();};
 selector.onchange=()=>{if(playing)advanceTime(performance.now());speed=Number(selector.value)||1;};
 q('[data-rp-restart]').onclick=()=>seek(0);range.oninput=()=>seek(range.value);q('[data-rp-close]').onclick=closeReplay;
 modal.addEventListener('cancel',e=>{e.preventDefault();closeReplay();});modal.addEventListener('close',()=>{if(!modal.open)releaseReplay();});
 modal.addEventListener('keydown',e=>{if(e.target===range||e.target===selector||e.target.tagName==='BUTTON')return;if(e.code==='Space'){e.preventDefault();e.stopPropagation();play.click();}});
 for(const b of modal.querySelectorAll('[data-rp-view]'))b.onclick=()=>{view=b.dataset.rpView;syncView();draw();};
 document.addEventListener('click',e=>{if(e.target.closest('[data-arena-replay]'))open();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){stop();}});
 function bind(){
  if(!window.Arena)return false;
  arena=window.Arena;
  window.ArenaReplay={open,close:closeReplay,getInfo:()=>({
   mode:modal.open?'REPLAY':'LIVE',frames:saved.length,durationMs:duration(),view,visualFrames:saved.filter(f=>f.visual).length,
   ribbonFrames:saved.filter(f=>f.visual?.actors.some(a=>a.ribbon)).length,captureHz:60,maxFrames:REPLAY_MAX_FRAMES,
   anchors:saved.filter(f=>f.anchor).length,terminal:!!saved.at(-1)?.final,recording,bufferFrames:current.length,available:available(),
   maxFrameGapMs:saved.length>1?Math.max(...saved.slice(1).map((f,i)=>f.t-saved[i].t)):0,
   playback:modal.open?{playing,ended:ended(),speed,timeMs:playTime-(saved[0]?.t||0),sampledAtMs:last,index}:null,
   broadcast:window.ArenaIntro?.getInfo?.()??null
  })};
  arena.on('matchStart',st=>{closeReplay();reset(st.matchId);});
  arena.on('replayFrame',capture);
  arena.on('menu',()=>{closeReplay();reset();});
  arena.on('pause',r=>{if(r?.paused&&modal.open)closeReplay();syncButtons();});
  arena.on('presentation',syncButtons);arena.on('matchEnd',syncButtons);arena.on('point',syncButtons);arena.on('drillUpdate',syncButtons);
  setInterval(syncButtons,100);
  return true;
 }
 if(!bind())window.addEventListener('arena-ready',bind,{once:true});
})().catch(e=>console.warn('Replay unavailable',e));
