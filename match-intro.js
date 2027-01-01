/* Original TV walk-out, isolated from the instant replay controller. The
 * broadcast lock freezes the real ready-state; every staged pose is restored
 * inside game.js before returning from its renderer. */
(() => {
 const duration=10050;
 const broadcast=document.createElement('dialog');broadcast.className='arena-broadcast arena-walkout';broadcast.setAttribute('aria-label','Match walk-out');
 broadcast.innerHTML='<div class="bc-top"><span class="bc-live" data-bc-label>QUICK MATCH</span><span data-bc-meta></span><span class="bc-game">GAME 1 · WALK-OUT</span></div><div class="bc-intro bc-combined" data-bc-intro><div class="bc-stage"><canvas width="960" height="450" aria-label="Player and opponents entering the court"></canvas><div class="bc-scene" data-bc-scene>PLAYERS ENTER THE COURT</div></div><div class="bc-roster"><div class="bc-team bc-home"><div class="bc-name"><small>HOME</small><b data-bc-home></b></div></div><strong class="bc-vs">VS</strong><div class="bc-team bc-away"><div class="bc-name"><small>AWAY</small><b data-bc-away></b></div></div></div></div><div class="bc-bottom"><div><b data-bc-caption></b><span data-bc-detail>WALK-OUT · GAME 1</span></div><button type="button" data-bc-skip aria-label="Skip intro, start match">SKIP INTRO &gt;&gt;</button></div><div class="bc-progress"><i></i></div>';
 document.body.append(broadcast);
 const q=s=>broadcast.querySelector(s),canvas=q('.bc-stage canvas'),intro=q('[data-bc-intro]'),progress=q('.bc-progress i'),skip=q('[data-bc-skip]');
 let arena,presentation=null,raf=0,timeout=0,start=0,lastDraw=-Infinity,drawCost=0,draws=0,visual=null;
 function close(){const old=presentation;if(!old)return;presentation=null;cancelAnimationFrame(raf);clearTimeout(timeout);if(broadcast.open)broadcast.close();arena.setBroadcastLock?.('intro',false,old.id);}
 skip.onclick=close;
 broadcast.addEventListener('keydown',e=>{if(['Space','Enter'].includes(e.code)||e.key===' '){e.preventDefault();e.stopPropagation();close();}});
 broadcast.addEventListener('cancel',e=>{e.preventDefault();close();});broadcast.addEventListener('close',()=>{if(presentation&&!broadcast.open)close();});
 document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
 // Render at real viewport aspect, using a bounded physical pixel budget.
 function sizePicture(){const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),g=arena.getGraphics?.(),dpr=Math.max(1,Math.min(g?.mode==='low'?1:1.65,devicePixelRatio||1)),scale=Math.min(dpr,Math.sqrt(1500000/(w*h)),1920/Math.max(w,h));const bw=Math.max(1,Math.round(w*scale)),bh=Math.max(1,Math.round(h*scale));if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}}
 function draw(t){sizePicture();const result=arena.renderMatchIntro?.(canvas,t/1000);if(result){visual=result;draws++;return true;}if(arena.renderLiteIntro?.(canvas)){intro.classList.add('bc-lite');draws++;return true;}return false;}
 function loop(now){if(!presentation)return;if(arena.getBroadcastLock?.()?.id!==presentation.id){close();return;}
  const wall=performance.now(),elapsed=Math.max(0,wall-start);if(elapsed>=duration){close();return;}
  progress.style.transform='scaleX('+Math.max(0,1-elapsed/duration)+')';
  const phase=elapsed<2800?'p1':elapsed<5600?'p2':'vs';
  if(intro.dataset.phase!==phase)intro.dataset.phase=phase;
  const beat=phase==='p1'?'PLAYER WALKOUT  •  HOME':phase==='p2'?'OPPONENT SPOTLIGHT  •  AWAY':'MATCH SHOWDOWN  •  GAME 1';
  q('[data-bc-scene]').textContent=beat;
  // Up to 30 rendered poses/s at real time. If a device renders slowly the
  // timeline advances by wall time and Skip remains immediate (no queue).
  if(wall-lastDraw>=Math.max(32,Math.min(260,drawCost*1.45))){lastDraw=wall;if(!draw(elapsed)){close();return;}drawCost=performance.now()-wall;if(performance.now()-start>=duration){close();return;}}
  raf=requestAnimationFrame(loop);
 }
 function open(st){if(presentation||document.hidden||st.gameNumber!==1||!arena.getBroadcastOptions?.().intro||!arena.setBroadcastLock?.('intro',true,st.matchId))return false;
  try{
   presentation={kind:'intro',id:st.matchId};draws=0;drawCost=0;visual=null;intro.classList.remove('bc-lite');intro.dataset.phase='p1';
   const opts=arena.getBroadcastOptions?.(),venue=arena.getVenue?.(),doubles=st.mode==='doubles';
   q('[data-bc-label]').textContent=opts?.source==='cup'?'CIRCUIT MATCH':'QUICK MATCH';q('[data-bc-meta]').textContent=(venue?.name||'Centre Court')+' · '+st.mode.toUpperCase();q('[data-bc-home]').textContent=doubles?'YOU + PARTNER':'YOU';q('[data-bc-away]').textContent=doubles?'RIVAL 1 + RIVAL 2':opts?.opponent||'RIVAL';q('[data-bc-caption]').textContent='TO '+st.target+' POINTS · '+(st.games===3?'BEST OF THREE':'ONE GAME');
   progress.style.transform='scaleX(1)';q('[data-bc-scene]').textContent='STADIUM WALK-OUT · TEAM ENTRY';broadcast.showModal();skip.focus({preventScroll:true});
   if(!draw(0)){close();return false;}
   start=performance.now();lastDraw=start;timeout=setTimeout(close,duration);
   // Reduced-motion and compatibility players receive an accessible static
   // presentation with the same instant skip, rather than simulated movement.
   if(!visual||matchMedia('(prefers-reduced-motion: reduce)').matches){q('[data-bc-scene]').textContent='READY FOR GAME 1';clearTimeout(timeout);timeout=setTimeout(close,1800);return true;}
   raf=requestAnimationFrame(loop);return true;
  }catch{close();return false;}
 }
 function bind(){if(!window.Arena)return;arena=window.Arena;window.ArenaIntro={getInfo:()=>presentation?{...presentation,draws,visual}:null,skip:close};arena.on('matchStart',st=>{close();open(st);});arena.on('menu',close);arena.on('pause',r=>{if(r?.paused)close();});}
 if(window.Arena)bind();else window.addEventListener('arena-ready',bind,{once:true});
})();
