/* Redesigned crisp 4.2s TV-broadcast VS Match Intro (zero spotlight cones).
 * Isolated from gameplay/replay; lock freezes ready-state until Play/Skip/auto-finish. */
(() => {
 const duration=4200;
 const broadcast=document.createElement('dialog');
 broadcast.className='arena-broadcast arena-walkout arena-intro-v2';
 broadcast.setAttribute('aria-label','Match introduction');
 broadcast.innerHTML=[
  '<div class="bc-intro-v2" data-bc-intro>',
  ' <div class="bc-stage"><canvas width="960" height="450" aria-label="Live arena preview"></canvas></div>',
  ' <div class="bc-top-v2"><span class="bc-live-v2">● LIVE</span><span class="bc-venue-v2" data-bc-meta></span><span class="bc-format-v2" data-bc-label>QUICK MATCH</span></div>',
  ' <div class="bc-beat-v2" data-bc-scene>MATCH DAY</div>',
  ' <div class="bc-vs-card" data-bc-card>',
  '  <div class="bc-side-v2 is-home"><small>HOME</small><b data-bc-home>YOU</b></div>',
  '  <div class="bc-vs-badge"><span>VS</span></div>',
  '  <div class="bc-side-v2 is-away"><small>AWAY</small><b data-bc-away>RIVAL</b></div>',
  ' </div>',
  ' <div class="bc-bottom-v2"><div class="bc-cap-v2"><b data-bc-caption></b><span>GAME 1 · READY TO SERVE</span></div><button type="button" data-bc-skip aria-label="Skip intro and play">PLAY NOW →</button></div>',
  ' <div class="bc-prog-v2"><i></i></div>',
  '</div>'
 ].join('');
 document.body.append(broadcast);

 const q=s=>broadcast.querySelector(s),canvas=q('.bc-stage canvas'),intro=q('[data-bc-intro]'),progress=q('.bc-prog-v2 i'),skip=q('[data-bc-skip]');
 let arena,presentation=null,raf=0,timeout=0,start=0,lastDraw=-Infinity,drawCost=0,draws=0,visual=null;

 function close(){
  const old=presentation;if(!old)return;
  presentation=null;cancelAnimationFrame(raf);clearTimeout(timeout);
  if(broadcast.open)broadcast.close();
  arena.setBroadcastLock?.('intro',false,old.id);
 }
 skip.onclick=close;
 broadcast.addEventListener('keydown',e=>{if(['Space','Enter'].includes(e.code)||e.key===' '){e.preventDefault();e.stopPropagation();close();}});
 broadcast.addEventListener('cancel',e=>{e.preventDefault();close();});
 broadcast.addEventListener('close',()=>{if(presentation&&!broadcast.open)close();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});

 function sizePicture(){
  const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),g=arena.getGraphics?.();
  const dpr=Math.max(1,Math.min(g?.mode==='low'?1:1.6,devicePixelRatio||1));
  const scale=Math.min(dpr,Math.sqrt(1500000/(w*h)),1920/Math.max(w,h));
  const bw=Math.max(1,Math.round(w*scale)),bh=Math.max(1,Math.round(h*scale));
  if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}
 }
 function draw(t){
  sizePicture();
  // Map 4.2s intro cleanly onto the arena wide establishing / showdown camera
  const result=arena.renderMatchIntro?.(canvas,t/1000);
  if(result){visual=result;draws++;return true;}
  if(arena.renderLiteIntro?.(canvas)){intro.classList.add('bc-lite');draws++;return true;}
  return false;
 }
 function loop(){
  if(!presentation)return;
  if(arena.getBroadcastLock?.()?.id!==presentation.id){close();return;}
  const wall=performance.now(),elapsed=Math.max(0,wall-start);
  if(elapsed>=duration){close();return;}
  progress.style.transform='scaleX('+Math.max(0,1-elapsed/duration)+')';
  const phase=elapsed<1400?'open':elapsed<2900?'vs':'ready';
  if(intro.dataset.phase!==phase)intro.dataset.phase=phase;
  const beat=phase==='open'?'ARENA PREVIEW':phase==='vs'?'HEAD TO HEAD':'GAME 1 · READY';
  q('[data-bc-scene]').textContent=beat;
  if(wall-lastDraw>=Math.max(32,Math.min(260,drawCost*1.45))){
   lastDraw=wall;
   if(!draw(elapsed+5800)){close();return;}
   drawCost=performance.now()-wall;
   if(performance.now()-start>=duration){close();return;}
  }
  raf=requestAnimationFrame(loop);
 }
 function open(st){
  if(presentation||document.hidden||st.gameNumber!==1||!arena.getBroadcastOptions?.().intro||!arena.setBroadcastLock?.('intro',true,st.matchId))return false;
  try{
   presentation={kind:'intro',id:st.matchId};draws=0;drawCost=0;visual=null;
   intro.classList.remove('bc-lite');intro.dataset.phase='open';
   const opts=arena.getBroadcastOptions?.(),venue=arena.getVenue?.(),doubles=st.mode==='doubles';
   q('[data-bc-label]').textContent=opts?.source==='cup'?'CIRCUIT':'QUICK PLAY';
   q('[data-bc-meta]').textContent=(venue?.name||'Centre Court')+' · '+st.mode.toUpperCase();
   q('[data-bc-home]').textContent=doubles?'YOU + PARTNER':'YOU';
   q('[data-bc-away]').textContent=doubles?'RIVAL 1 + RIVAL 2':(opts?.opponent||'RIVAL');
   q('[data-bc-caption]').textContent='TO '+st.target+' POINTS · '+(st.games===3?'BEST OF 3':'1 GAME');
   progress.style.transform='scaleX(1)';
   q('[data-bc-scene]').textContent='ARENA PREVIEW';
   broadcast.showModal();skip.focus({preventScroll:true});
   if(!draw(5800)){close();return false;}
   start=performance.now();lastDraw=start;timeout=setTimeout(close,duration);
   if(!visual||matchMedia('(prefers-reduced-motion: reduce)').matches){
    clearTimeout(timeout);timeout=setTimeout(close,1600);return true;
   }
   raf=requestAnimationFrame(loop);return true;
  }catch{close();return false;}
 }
 function bind(){
  if(!window.Arena)return;arena=window.Arena;
  window.ArenaIntro={getInfo:()=>presentation?{...presentation,draws,visual}:null,skip:close};
  arena.on('matchStart',st=>{close();open(st);});
  arena.on('menu',close);
  arena.on('pause',r=>{if(r?.paused)close();});
 }
 if(window.Arena)bind();else window.addEventListener('arena-ready',bind,{once:true});
})();
