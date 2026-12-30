/* Original instant replay recorder: fixed-step match frames, time-based
   playback and isolated renderer lock. The game remains authoritative. */
(async () => {
 const {ReplayRing,REPLAY_MAX_FRAMES,replayTimeSample}=await import('./assets/replay-buffer.mjs?v=86');
 const {MatchReplayArchive,replayTimeline,timelineSample,continuousReplayTimeline,continuousGapAt,continuousGapBetween,MATCH_REPLAY_FRAME_BUDGET,MATCH_REPLAY_BYTE_BUDGET}=await import('./assets/match-replay.mjs?v=96');
 const replayMobile=matchMedia('(pointer:coarse)').matches,archive=new MatchReplayArchive(replayMobile?MATCH_REPLAY_FRAME_BUDGET/2:MATCH_REPLAY_FRAME_BUDGET,replayMobile?MATCH_REPLAY_BYTE_BUDGET/2:MATCH_REPLAY_BYTE_BUDGET);
 let arena,current=new ReplayRing(),saved=[],matchId='',playing=false,index=0,raf=0,last=0,playTime=0,view='cinematic',preferredView='cinematic',speed=1,replayLock=null,recording=false,lastDraw=0,kind='last',active=null,chapterIndex=-1,resultPointCount=0;
 const modal=document.createElement('dialog');modal.className='arena-replay';modal.setAttribute('aria-label','Last point instant replay');modal.dataset.replayMode='REPLAY';
 modal.innerHTML='<section><header><div><small class="rp-badge"><i aria-hidden="true"></i> REPLAY</small><h2 data-rp-title>Last point replay</h2></div><button type="button" data-rp-close aria-label="Exit replay">EXIT REPLAY ✕</button></header><p data-rp-score>Replay your last completed point.</p><div class="rp-view" role="group" aria-label="Replay camera angles"><span class="rp-camera-hint" aria-hidden="true">14 CAMERAS · SCROLL FOR MORE ↓</span><button type="button" data-rp-view="behind">BROADCAST COURT</button><button type="button" data-rp-view="cinematic">SIDELINE NET CAM</button><button type="button" data-rp-view="follow">FOLLOW SHUTTLE</button><button type="button" data-rp-view="overhead">OVERHEAD 3D</button><button type="button" data-rp-view="baseline">PLAYER BASELINE</button><button type="button" data-rp-view="impact">IMPACT CLOSE-UP</button><button type="button" data-rp-view="reverse">REVERSE COURT</button><button type="button" data-rp-view="umpire">UMPIRE CAM</button><button type="button" data-rp-view="tape">NET TAPE CAM</button><button type="button" data-rp-view="player-pov">PLAYER POV</button><button type="button" data-rp-view="opponent-pov">OPPONENT POV</button><button type="button" data-rp-view="corner">CORNER DIAGONAL</button><button type="button" data-rp-view="cable">CABLE CAM</button><button type="button" data-rp-view="tactical">TACTICAL</button></div><canvas data-rp-cinema width="960" height="540" aria-label="Recorded cinematic three-dimensional rally"></canvas><canvas data-rp-tactical width="500" height="650" aria-label="Recorded court and shuttle movement" hidden></canvas><div class="rp-infos"><span data-rp-time></span><span data-rp-state role="status"></span><span data-rp-height></span></div><label class="rp-timebar">Timeline<input type="range" min="0" step="1" value="0" aria-label="Replay timeline"></label><div class="rp-chapters" hidden><div class="rp-chapter-top"><b data-rp-chapter-label>POINTS</b><button type="button" data-rp-all>PLAY ALL</button></div><div class="rp-point-strip" role="group" aria-label="Point clips"></div><div class="rp-point-nav"><button type="button" data-rp-prev>‹ PREV POINT</button><button type="button" data-rp-next>NEXT POINT ›</button></div></div><div class="rp-actions"><button type="button" data-rp-play aria-label="Play replay">▶︎ PLAY</button><button type="button" data-rp-restart aria-label="Restart replay">↺ RESTART</button><label>Speed<select aria-label="Playback speed"><option value=".25">0.25×</option><option value=".4">0.4×</option><option value=".5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></label></div><p class="rp-note">Recorded at 60 Hz · up to 30 seconds · simulation paused</p></section>';
 document.body.append(modal);
 const q=s=>modal.querySelector(s),canvas=q('[data-rp-tactical]'),cinema=q('[data-rp-cinema]'),range=q('input'),play=q('[data-rp-play]'),selector=q('select');
 const lastDuration=()=>saved.length?saved.at(-1).t-saved[0].t:0;
 const duration=()=>active?.duration??lastDuration();
 const ended=()=>!!active&&playTime>=active.duration;
 const sourceAt=()=>timelineSample(active,playTime);
 const lastClip=()=>({...archive.clips.at(-1),frames:saved,number:archive.clips.at(-1)?.number??1,game:saved.at(-1)?.frame.gameNumber??1,points:saved.at(-1)?.frame.points??[0,0],mode:saved.at(-1)?.frame.mode,rally:saved.at(-1)?.frame.rally});
 const currentFrames=()=>sourceAt()?.segment.clip.frames??saved;
 function clockText(ms){const seconds=Math.max(0,ms)/1000,mins=Math.floor(seconds/60);return mins?mins+':'+(seconds%60).toFixed(2).padStart(5,'0'):seconds.toFixed(2)+' s';}

 const angleNames={behind:'broadcast',cinematic:'net',follow:'follow',overhead:'overhead',baseline:'behind',impact:'impact',reverse:'reverse',umpire:'umpire',tape:'tape','player-pov':'player-pov','opponent-pov':'opponent-pov',corner:'corner',cable:'cable'};
 function paintTransport(){
  const complete=ended(),status=playing?'PLAYING':complete?(kind==='full'?'MATCH COMPLETE':'POINT COMPLETE • PAUSED'):'PAUSED';
  const text=playing?'Ⅱ PAUSE':complete?'↻ PLAY AGAIN':'▶︎ PLAY',label=playing?'Pause replay':complete?'Play replay again':'Play replay';
  if(play.textContent!==text)play.textContent=text;play.setAttribute('aria-label',label);
  const state=q('[data-rp-state]');if(state.textContent!==status)state.textContent=status;
  modal.dataset.replayState=playing?'playing':complete?'complete':'paused';
 }
 function reset(id=''){matchId=id;current.clear();saved=[];archive.reset();recording=false;resultPointCount=0;active=null;kind='last';syncButtons();}
 function capture(item){
  if(!arena||!item)return;
  if(item.matchId!==matchId)reset(item.matchId);
  if(item.frame.mode!=='practice')archive.push(item);
  if(item.timelineOnly)return; // inter-point recording never touches the 60Hz last-point ring
  if(!recording){
   if(item.final&&item.frame.mode==='practice')return;
   current.clear();recording=true;
   if(item.frame.mode!=='practice')saved=[];
   syncButtons();
  }
  current.push(item);
  if(item.final){saved=current.toArray();current.clear();recording=false;syncButtons();}
 }
 function available(which='last'){
  if(!arena||arena.getStats().matchId!==matchId||!arena.canReviewLastPoint?.())return false;
  if(which==='last')return saved.length>0;
  if(arena.getStats().phase!=='result')return false;
  return which==='full'?archive.clips.length>0:which==='winning'?!!archive.winning:false;
 }
 function syncButtons(){
  if(!arena)return;
  const options=arena.getBroadcastOptions?.(),paused=arena.isPaused?.(),phase=arena.getStats().phase;
  for(const b of document.querySelectorAll('[data-arena-replay],[data-match-replay]')){
   const show=available(b.dataset.replayKind||'last')&&(!b.hasAttribute('data-last-point-replay')||!!options?.replay&&!paused&&phase!=='result');
   if(b.hidden===show)b.hidden=!show;if(b.disabled===show)b.disabled=!show;if(b.inert===show)b.inert=!show;
  }
 }
 function currentVisualSample(){
  const pick=sourceAt();if(!pick)return null;
  const source=active.continuous?active.frames:pick.segment.clip.frames;
  return replayTimeSample(source,active.continuous?active.origin+pick.at:source[0].t+pick.local);
 }
 function syncView(native=null){
  if(native===null)native=!!currentVisualSample()?.a.visual&&!arena.getRuntimeStatus?.()?.webglContextLost;
  modal.dataset.replayNative=String(native);view=native?preferredView:'tactical';
  for(const b of modal.querySelectorAll('[data-rp-view]')){b.setAttribute('aria-pressed',String(b.dataset.rpView===view));b.disabled=b.dataset.rpView!=='tactical'&&!native;}
  cinema.hidden=view==='tactical';canvas.hidden=view!=='tactical';
 }
  function tactical(f,i,target=canvas,source=currentFrames()){const ctx=target.getContext('2d'),w=target.width,h=target.height,scale=Math.min((w-70)/6.1,(h-82)/13.4),x=p=>w/2+p*scale,z=p=>h/2+p*scale;
    ctx.fillStyle='#081a24';ctx.fillRect(0,0,w,h);ctx.fillStyle='#26615c';ctx.fillRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));ctx.strokeStyle='#e3f5e8';ctx.lineWidth=2;ctx.strokeRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));
    const line=(x1,z1,x2,z2)=>{ctx.beginPath();ctx.moveTo(x(x1),z(z1));ctx.lineTo(x(x2),z(z2));ctx.stroke();};[-2.59,2.59].forEach(a=>line(a,-6.7,a,6.7));[-4.72,-1.98,0,1.98,4.72].forEach(a=>line(-3.05,a,3.05,a));line(0,-6.7,0,-1.98);line(0,1.98,0,6.7);ctx.lineWidth=3;ctx.strokeStyle='#c4d1ce';line(-3.3,0,3.3,0);
    if(f.phase==='flight'){let start=i;while(start>Math.max(0,i-90)&&source[start-1].frame.phase==='flight'&&!source[start-1].final)start--;ctx.lineWidth=2;ctx.strokeStyle='#f9d385';ctx.setLineDash([5,6]);ctx.beginPath();for(let j=start;j<=i;j++){const p=source[j].frame.shuttle.position;ctx.lineTo(x(p[0]),z(p[2]));}ctx.stroke();ctx.setLineDash([]);}
    for(let j=0;j<f.actors.length;j++){const a=f.actors[j];if(!a.visible)continue;ctx.beginPath();ctx.arc(x(a.x),z(a.z),12,0,Math.PI*2);ctx.fillStyle=j%2?'#f19775':'#c6f876';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#07131d';ctx.stroke();ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#0c1921';ctx.fillText(j===0?'Y':j===2?'P':j===1?'1':'2',x(a.x),z(a.z)+4);}
    const p=f.shuttle.position;ctx.beginPath();ctx.arc(x(p[0]),z(p[2]),5+Math.min(5,p[1]),0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#f9d385';ctx.stroke();
  }

 function draw(ms=playTime,forceTactical=false){
  const pick=timelineSample(active,ms);if(!pick)return false;
  const {clip}=pick.segment,continuous=!!active.continuous,source=continuous?active.frames:clip.frames;
  const absolute=continuous?active.origin+pick.at:source[0].t+pick.local;
  const at=replayTimeSample(source,absolute);if(!at)return false;
  const {index:i,a,b}=at,gap=continuousGapAt(active,absolute),hold=gap||continuousGapBetween(active,a.t,b.t),alpha=hold?0:at.alpha;index=i;
  const native=!forceTactical&&!!a.visual&&!arena.getRuntimeStatus?.()?.webglContextLost;
  const chapter=archive.clips.findIndex(c=>c.number===clip.number);
  if(chapter!==chapterIndex){chapterIndex=chapter;paintChapterSelection();}
  if(modal.dataset.replayNative!==String(native))syncView(native);

  const f=a.frame,next=b.frame,lerp=(x,y)=>x+(y-x)*alpha;
  if(view!=='tactical'){
   const angle=angleNames[view]||'broadcast';
   if(!a.visual||!arena.renderReplayVisual?.(cinema,a.visual,hold?a.visual:b.visual,alpha,angle)){syncView(false);}
  }
  if(view==='tactical'){
   const shuttle={position:f.shuttle.position.map((n,j)=>lerp(n,next.shuttle.position[j]))},actors=f.actors.map((p,j)=>({...p,x:lerp(p.x,next.actors[j]?.x??p.x),z:lerp(p.z,next.actors[j]?.z??p.z)}));
   tactical({...f,shuttle,actors},i,canvas,source);
  }
  const end=source.at(-1).frame,qscore=continuous?(f.points||[0,0]):(clip.points||end.points||[0,0]);
  const phases={ready:'SERVE READY',flight:'RALLY IN PLAY',point:'BETWEEN POINTS',interval:'INTERVAL',nextgame:'GAME BREAK',recovery:'HYDRATION',ending:'MATCH COMPLETE'};
  const tag=continuous?(gap?'RECORDING GAP':a.final&&a.point?.matchComplete?'MATCH-WINNING POINT':'GAME '+f.gameNumber+' • '+(phases[f.phase]||'MATCH PLAY')):clip.winning?'MATCH-WINNING POINT':kind==='last'?'COMPLETED POINT':'GAME '+clip.game+' • POINT '+clip.number;
  const point=continuous?(a.final?a.point:null):clip,winner=point?.winner===0?'YOU':point?.winner===1?'RIVAL':'';
  q('[data-rp-score]').textContent=tag+'  ·  '+qscore[0]+' – '+qscore[1]+'  ·  '+(winner?winner+' WON  ·  ':'')+(continuous?f.rally:end.rally)+' SHOTS'+(point?.reason==='SERVICE TIMEOUT'?'  ·  SERVICE TIMEOUT':'');
  const time=pick.at,y=lerp(f.shuttle.position[1],next.shuttle.position[1]);
  q('[data-rp-time]').textContent=clockText(time)+' / '+clockText(duration());
  q('[data-rp-height]').textContent='SHUTTLE '+y.toFixed(2)+' m';
  range.value=ended()?range.max:Math.round(time);range.setAttribute('aria-valuetext',(time/1000).toFixed(2)+' seconds');
  range.style.setProperty('--rp-progress',(duration()?100*time/duration():100)+'%');
  return true;
 }
 function drawTransport(ms=playTime){
  try{return draw(ms);}
  catch(error){
   // A recoverable native view failure is not a user pause. Keep the
   // same recorded timestamp, render it tactically and continue.
   try{const drawn=draw(ms,true);if(playing)last=performance.now();return drawn;}
   catch(fallbackError){console.warn('Replay render interrupted',error,fallbackError);if(playing)stop();return false;}
  }
 }
 function stop({paint=true}={}){
  playing=false;cancelAnimationFrame(raf);raf=0;if(paint)paintTransport();
 }
 function schedulePlayback(){
  cancelAnimationFrame(raf);raf=0;
  if(!playing||!modal.open)return;
  // Time spent synchronously seeking/drawing a frame is not an extra
  // serve or between-point pause in the recording.
  last=performance.now();lastDraw=0;raf=requestAnimationFrame(loop);
 }
 function advanceTime(now){
  // A blocked GPU/framebuffer copy is not viewed play time. On weak
  // devices avoid jumping through an entire short rally between two
  // rendered frames; normal 60/30Hz and tactical playback remain real-time.
  const elapsed=Math.max(0,now-last),visibleElapsed=view==='tactical'?elapsed:Math.min(100,elapsed);
  playTime=Math.min(duration(),playTime+visibleElapsed*speed);last=now;
 }
 function loop(now){
  if(!playing||!modal.open)return;
  try{
   advanceTime(now);
   if(ended()){drawTransport();stop();return;}
   // Reserve event-loop space after expensive framebuffer copies. Playback
   // time remains wall-clock interpolated; mobile targets 30 visual fps.
   if(now-lastDraw>=(matchMedia('(pointer:coarse)').matches?25:12)){drawTransport();lastDraw=performance.now();}
   if(playing&&modal.open)raf=requestAnimationFrame(loop);
  }catch(error){console.warn('Replay transport interrupted',error);stop();}
 }
 function seek(ms,continuePlaying=false){
  if(!active||!modal.open)return;
  const resume=continuePlaying&&playing;
  cancelAnimationFrame(raf);raf=0;playTime=Math.min(duration(),Math.max(0,Number(ms)||0));
  playing=resume&&!ended();paintTransport();
  drawTransport();
  if(playing)schedulePlayback();
 }
 function startPlaying(){
  if(!active||!modal.open||playing||duration()<=0)return;
  const restart=ended();if(restart)playTime=0;
  // Paint PLAYING before any potentially expensive native first frame.
  // This is one transport transition, not a PAUSED → PLAYING flash.
  playing=true;paintTransport();if(restart)drawTransport();schedulePlayback();
 }
 function releaseReplay(){
  stop();const old=replayLock;replayLock=null;active=null;kind='last';document.body.classList.remove('arena-replaying');
  if(old)arena?.setBroadcastLock?.('replay',false,old.id);
  syncButtons();
 }
 function closeReplay(){if(modal.open)modal.close();releaseReplay();}
 function paintChapterSelection(){
  const strip=q('.rp-point-strip'),selected=archive.clips[chapterIndex];
  for(const b of strip.querySelectorAll('button'))b.setAttribute('aria-pressed',String(Number(b.dataset.rpPoint)===chapterIndex));
  const button=strip.querySelector('[data-rp-point="'+chapterIndex+'"]');
  if(button&&strip.clientWidth){const left=button.offsetLeft-strip.offsetLeft;if(left<strip.scrollLeft||left+button.offsetWidth>strip.scrollLeft+strip.clientWidth)strip.scrollLeft=Math.max(0,left-strip.clientWidth/3);}
  q('[data-rp-prev]').disabled=chapterIndex<=0;q('[data-rp-next]').disabled=chapterIndex>=archive.clips.length-1;
  q('[data-rp-chapter-label]').textContent=selected?'POINT '+selected.number+' / '+Math.max(resultPointCount,archive.clips.length)+' • GAME '+selected.game:'POINTS';
 }
 function buildChapterStrip(){
  const strip=q('.rp-point-strip');strip.replaceChildren();
  archive.clips.forEach((clip,i)=>{
   const b=document.createElement('button');b.type='button';b.dataset.rpPoint=i;
   b.className='rp-point-chip';b.dataset.winner=clip.winner===0?'you':clip.winner===1?'rival':'';
   const label=document.createElement('b');label.textContent='G'+clip.game+' · P'+clip.number;
   const score=document.createElement('small');score.textContent=clip.points.join('–')+(clip.winning?' ★':'');
   b.append(label,score);b.setAttribute('aria-label','Game '+clip.game+', point '+clip.number+', score '+clip.points.join(' to ')+(clip.winning?', match-winning point':''));
   b.onclick=()=>selectPlayback('point',i,true);strip.append(b);
  });
 }
 function selectPlayback(which,point=-1,autoplay=false){
  const clips=which==='full'?archive.clips:which==='winning'?[archive.winning]:which==='point'?[archive.clips[point]]:[lastClip()];
  if(!clips.length||clips.some(c=>!c?.frames?.length))return false;
  stop({paint:false});kind=which;chapterIndex=-1;
  active=which==='full'?continuousReplayTimeline(clips,archive.gaps):replayTimeline(clips);
  // Full playback uses real time, while isolated points keep their original
  // rally-only duration (a timeout may have one static frame).
  if(which==='last'&&lastDuration()>0){active.duration=lastDuration();active.segments[0].end=lastDuration();}
  playTime=0;index=0;modal.dataset.replayKind=which;range.max=Math.ceil(duration());range.value=0;
  const titles={last:'Last point replay',winning:'Winning point replay',full:'Full match replay',point:'Point '+clips[0].number+' replay'};
  q('[data-rp-title]').textContent=titles[which];modal.setAttribute('aria-label',titles[which]);
  q('.rp-chapters').hidden=arena.getStats().phase!=='result'||!archive.clips.length;
  q('[data-rp-all]').disabled=which==='full';
  q('.rp-note').textContent=which==='last'?'Recorded point · up to 30 seconds · simulation paused':which==='full'?'Continuous timeline · serves, rallies & between-point action · '+(archive.partial||archive.clips.length<resultPointCount?'Partial recording ('+archive.clips.length+'/'+resultPointCount+' points; gaps marked)':'every scored point included'):'Recorded point clip · select any camera or seek to contact';
  // Switching into Play All or another autoplay clip must never emit
  // an intermediate paused transport state or stop at a point boundary.
  playing=autoplay&&!ended();paintTransport();syncView();drawTransport();
  if(playing)schedulePlayback();return true;
 }
 q('[data-rp-all]').onclick=()=>selectPlayback('full',-1,true);
 q('[data-rp-prev]').onclick=()=>{if(chapterIndex>0)selectPlayback('point',chapterIndex-1,true);};
 q('[data-rp-next]').onclick=()=>{if(chapterIndex<archive.clips.length-1)selectPlayback('point',chapterIndex+1,true);};
 function open(which='last'){
  if(modal.open||!available(which)||document.hidden||arena.getBroadcastLock?.())return false;
  const st=arena.getStats();
  if(!arena.setBroadcastLock?.('replay',true,st.matchId))return false;
  replayLock={id:st.matchId};document.body.classList.add('arena-replaying');
  try{
   speed=1;selector.value='1';resultPointCount=Math.max(resultPointCount,st.completedPoints||0,archive.clips.at(-1)?.number||0);
   buildChapterStrip();preferredView=(which==='last'?saved:archive.clips[0]?.frames||[]).some(f=>f.visual)?(st.mode==='practice'?'cinematic':'behind'):'tactical';view=preferredView;
   modal.showModal();selectPlayback(which,-1,true);syncButtons();return true;
  }catch{closeReplay();return false;}
 }
 play.onclick=()=>{if(playing){advanceTime(performance.now());stop();drawTransport();}else startPlaying();};
 selector.onchange=()=>{if(playing)advanceTime(performance.now());speed=Number(selector.value)||1;};
 q('[data-rp-restart]').onclick=()=>seek(0);range.oninput=()=>seek(range.value,kind==='full');q('[data-rp-close]').onclick=closeReplay;
 modal.addEventListener('cancel',e=>{e.preventDefault();closeReplay();});modal.addEventListener('close',()=>{if(!modal.open)releaseReplay();});
 modal.addEventListener('keydown',e=>{if(e.target===range||e.target===selector||e.target.tagName==='BUTTON')return;if(e.code==='Space'){e.preventDefault();e.stopPropagation();play.click();}});
 for(const b of modal.querySelectorAll('[data-rp-view]'))b.onclick=()=>{preferredView=b.dataset.rpView;syncView();drawTransport();};
 document.addEventListener('click',e=>{const button=e.target.closest('[data-arena-replay],[data-match-replay]');if(button)open(button.dataset.replayKind||'last');});
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing){stop();}});
 function bind(){
  if(!window.Arena)return false;
  arena=window.Arena;
  window.ArenaReplay={open,close:closeReplay,getInfo:()=>{
   const frames=modal.open?currentFrames():saved;
   return {
   mode:modal.open?'REPLAY':'LIVE',kind:modal.open?kind:'last',frames:frames.length,durationMs:duration(),view,visualFrames:frames.filter(f=>f.visual).length,
   ribbonFrames:frames.filter(f=>f.visual?.actors.some(a=>a.ribbon)).length,captureHz:60,maxFrames:REPLAY_MAX_FRAMES,
   anchors:frames.filter(f=>f.anchor).length,terminal:!!frames.at(-1)?.final,recording,bufferFrames:current.length,available:available(),
   maxFrameGapMs:frames.length>1?Math.max(...frames.slice(1).map((f,i)=>f.t-frames[i].t)):0,
   archive:{points:archive.clips.length,frames:archive.frameCount,maxFrames:archive.budget,estimatedBytes:archive.estimatedBytes,maxBytes:archive.byteBudget,sampleMs:archive.sampleMs,partial:archive.partial,gaps:archive.gaps.map(g=>({...g})),interPointFrames:archive.clips.reduce((n,c)=>n+(c.leadIn?.length||0),0),winningPoint:archive.winning?.number??null,clips:archive.clips.map(c=>({number:c.number,game:c.game,points:c.points,winner:c.winner,winning:c.winning,reason:c.reason,frames:c.frames.length,durationMs:c.frames.at(-1).t-c.frames[0].t,leadInFrames:c.leadIn?.length||0,firstTimeMs:(c.leadIn?.[0]??c.frames[0]).t,rallyStartMs:c.frames[0].t,endTimeMs:c.frames.at(-1).t}))},
   playback:modal.open?{playing,ended:ended(),speed,timeMs:playTime,sampledAtMs:last,index,point:sourceAt()?.segment.clip.number??null,chapterIndex,continuous:!!active?.continuous,sourceTimeMs:active?.continuous?active.origin+playTime:null,recordedPhase:currentVisualSample()?.a.frame.phase??null,recordedPoints:currentVisualSample()?.a.frame.points??null,gap:continuousGapAt(active,(active?.origin||0)+playTime)}:null,
   broadcast:window.ArenaIntro?.getInfo?.()??null
  };}};
  arena.on('matchStart',st=>{closeReplay();reset(st.matchId);});
  arena.on('replayFrame',capture);
  arena.on('replayCoverage',r=>{resultPointCount=Math.max(resultPointCount,r.number||0);});
  arena.on('replayGap',r=>{if(r?.continuityOnly){archive.markGap(r.from,r.to);return;}archive.discardPending();current.clear();saved=[];recording=false;syncButtons();});
  arena.on('menu',()=>{closeReplay();reset();});
  arena.on('pause',r=>{if(r?.paused&&modal.open)closeReplay();syncButtons();});
  arena.on('presentation',syncButtons);arena.on('matchEnd',st=>{resultPointCount=Math.max(resultPointCount,st.completedPoints||0,archive.clips.at(-1)?.number||0);syncButtons();});arena.on('point',syncButtons);arena.on('drillUpdate',syncButtons);
  setInterval(syncButtons,100);
  return true;
 }
 if(!bind())window.addEventListener('arena-ready',bind,{once:true});
})().catch(e=>console.warn('Replay unavailable',e));
