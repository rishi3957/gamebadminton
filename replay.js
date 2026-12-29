/* Original rally replay: recorded visual poses, not simulated or predicted
   trajectories. Tactical review remains available without WebGL. */
(() => {
  let arena,current=[],saved=[],lastPhase='',matchId='',start=0,playing=false,index=0,raf=0,last=0,playTime=0,view='cinematic',lastDraw=0;
  const maxFrames=120; // roughly twelve seconds, bounded even in long rallies
  const modal=document.createElement('dialog');modal.className='arena-replay';
  modal.innerHTML='<section><header><div><small>LAST RALLY</small><h2>Rally review</h2></div><button data-rp-close aria-label="Close replay">✕</button></header><p data-rp-score>Replay your last completed point.</p><div class="rp-view"><button data-rp-view="cinematic">COURTSIDE 3D</button><button data-rp-view="behind">BEHIND 3D</button><button data-rp-view="tactical">TACTICAL</button></div><canvas data-rp-cinema width="720" height="450" aria-label="Recorded cinematic three-dimensional rally"></canvas><canvas data-rp-tactical width="500" height="650" aria-label="Recorded court and shuttle movement" hidden></canvas><div class="rp-infos"><span data-rp-time></span><span data-rp-height></span></div><label>Replay timeline<input type="range" min="0" value="0" aria-label="Replay timeline"></label><div class="rp-actions"><button data-rp-play>PLAY</button><button data-rp-restart>RESTART</button><label>Speed<select><option value="1">1×</option><option value=".5" selected>0.5×</option><option value=".25">0.25×</option></select></label></div><p class="rp-note">Recorded final portion of the rally (up to 12 seconds); review without changing match state.</p></section>';
  document.body.append(modal);
  const q=s=>modal.querySelector(s),canvas=q('[data-rp-tactical]'),cinema=q('[data-rp-cinema]'),ctx=canvas.getContext('2d'),range=q('input'),play=q('[data-rp-play]');
  function sample(){const frame=arena.getSnapshot(),visual=arena.getReplayVisual?.(true)||null;return {t:Math.max(0,(frame.elapsedGame-start)*1000),frame,visual};}
  function capture(){if(!arena)return;const st=arena.getStats(),phase=st.phase;
    if(st.matchId!==matchId){matchId=st.matchId;current=[];saved=[];lastPhase='';syncButtons();}
    if(arena.isPaused?.())return;
    if(phase==='flight'){if(lastPhase!=='flight'){current=[];start=arena.getSnapshot().elapsedGame;}const item=sample();if(!current.length||item.t>current.at(-1).t)current.push(item);if(current.length>maxFrames)current.shift();}
    else if(lastPhase==='flight'&&current.length){const item=sample();if(item.t>current.at(-1).t)current.push(item);if(['point','ending','nextgame','result','ready','interval'].includes(phase)){saved=current.slice();syncButtons();}current=[];}
    lastPhase=phase;
  }
  function syncButtons(){document.querySelectorAll('[data-arena-replay]').forEach(b=>b.disabled=!saved.length);}
  function syncView(){for(const b of modal.querySelectorAll('[data-rp-view]')){b.setAttribute('aria-pressed',String(b.dataset.rpView===view));b.disabled=b.dataset.rpView!=='tactical'&&!saved.some(f=>f.visual);}cinema.hidden=view==='tactical';canvas.hidden=view!=='tactical';}
  function tactical(f,i,target=canvas,source=saved){const ctx=target.getContext('2d'),w=target.width,h=target.height,scale=Math.min((w-70)/6.1,(h-82)/13.4),x=p=>w/2+p*scale,z=p=>h/2+p*scale;
    ctx.fillStyle='#081a24';ctx.fillRect(0,0,w,h);ctx.fillStyle='#26615c';ctx.fillRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));ctx.strokeStyle='#e3f5e8';ctx.lineWidth=2;ctx.strokeRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));
    const line=(x1,z1,x2,z2)=>{ctx.beginPath();ctx.moveTo(x(x1),z(z1));ctx.lineTo(x(x2),z(z2));ctx.stroke();};[-2.59,2.59].forEach(a=>line(a,-6.7,a,6.7));[-4.72,-1.98,0,1.98,4.72].forEach(a=>line(-3.05,a,3.05,a));line(0,-6.7,0,-1.98);line(0,1.98,0,6.7);ctx.lineWidth=3;ctx.strokeStyle='#c4d1ce';line(-3.3,0,3.3,0);
    ctx.lineWidth=2;ctx.strokeStyle='#f9d385';ctx.setLineDash([5,6]);ctx.beginPath();for(let j=Math.max(0,i-25);j<=i;j++){const p=source[j].frame.shuttle.position;ctx.lineTo(x(p[0]),z(p[2]));}ctx.stroke();ctx.setLineDash([]);
    for(let j=0;j<f.actors.length;j++){const a=f.actors[j];if(!a.visible)continue;ctx.beginPath();ctx.arc(x(a.x),z(a.z),12,0,Math.PI*2);ctx.fillStyle=j%2?'#f19775':'#c6f876';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#07131d';ctx.stroke();ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#0c1921';ctx.fillText(j===0?'Y':j===2?'P':j===1?'1':'2',x(a.x),z(a.z)+4);}
    const p=f.shuttle.position;ctx.beginPath();ctx.arc(x(p[0]),z(p[2]),5+Math.min(5,p[1]),0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#f9d385';ctx.stroke();
  }
  function draw(i,alpha=0){if(!saved.length)return;const v=saved[Math.max(0,Math.min(saved.length-1,i))],next=saved[Math.min(saved.length-1,i+1)],f=v.frame;
    if(view!=='tactical'){const ok=v.visual&&arena.renderReplayVisual?.(cinema,v.visual,next.visual,alpha,view==='behind'?'behind':'courtside');if(!ok){view='tactical';syncView();}}
    if(view==='tactical')tactical(f,i);
    q('[data-rp-score]').textContent='Score '+f.points[0]+' – '+f.points[1]+' · '+f.mode.toUpperCase()+' · '+f.rally+' shots';
    const t=v.t+(next.t-v.t)*alpha,y=f.shuttle.position[1]+(next.frame.shuttle.position[1]-f.shuttle.position[1])*alpha;
    q('[data-rp-time]').textContent=((t-saved[0].t)/1000).toFixed(2)+'s';q('[data-rp-height]').textContent='Shuttle height '+y.toFixed(2)+'m';range.value=i;
  }
  function stop(){playing=false;cancelAnimationFrame(raf);play.textContent='PLAY';}
  function loop(t){if(!playing)return;if(!last)last=t;playTime+=(t-last)*Number(q('select').value);last=t;while(index<saved.length-1&&saved[index+1].t<=playTime)index++;if(index>=saved.length-1){index=saved.length-1;draw(index);stop();return;}
    if(t-lastDraw>=30){lastDraw=t;const a=saved[index],b=saved[index+1],alpha=Math.max(0,Math.min(1,(playTime-a.t)/Math.max(1,b.t-a.t)));draw(index,alpha);}raf=requestAnimationFrame(loop);}
  function seek(i){stop();index=i;playTime=saved[index]?.t||0;draw(index);}
  function open(){if(presentation||!saved.length)return false;stop();index=0;playTime=saved[0].t;range.max=saved.length-1;view=saved.some(f=>f.visual)?'cinematic':'tactical';syncView();if(!modal.open)modal.showModal();draw(0);return true;}
  play.onclick=()=>{if(playing){stop();return;}if(index>=saved.length-1){index=0;playTime=saved[0].t;}playing=true;last=0;lastDraw=0;play.textContent='PAUSE';raf=requestAnimationFrame(loop);};
  q('[data-rp-restart]').onclick=()=>seek(0);range.oninput=()=>seek(Number(range.value));q('[data-rp-close]').onclick=()=>modal.close();modal.addEventListener('close',stop);
  for(const b of modal.querySelectorAll('[data-rp-view]'))b.onclick=()=>{view=b.dataset.rpView;syncView();draw(index);};
  document.addEventListener('click',e=>{if(e.target.closest('[data-arena-replay]'))open();});
  // The same recorded visual poses power manual review and the short live
  // broadcast intermission. No replay calls into simulation or scoring.
  const broadcast=document.createElement('dialog');broadcast.className='arena-broadcast';
  broadcast.setAttribute('aria-label','Match presentation');
  broadcast.innerHTML='<div class="bc-top"><span class="bc-live" data-bc-label></span><span data-bc-meta></span><button type="button" data-bc-skip></button></div><div class="bc-intro" data-bc-intro hidden><div class="bc-team bc-home"><canvas width="480" height="360" aria-label="Your actual court athlete"></canvas><div class="bc-name"><small>HOME</small><b data-bc-home></b></div></div><strong class="bc-vs">VS</strong><div class="bc-team bc-away"><canvas width="480" height="360" aria-label="Rival court athlete"></canvas><div class="bc-name"><small>AWAY</small><b data-bc-away></b></div></div></div><canvas width="800" height="450" class="bc-highlight" data-bc-highlight hidden aria-label="Recorded rally footage"></canvas><div class="bc-bottom"><b data-bc-caption></b><span data-bc-detail></span></div><div class="bc-progress"><i></i></div>';
  document.body.append(broadcast);
  const bq=s=>broadcast.querySelector(s),intro=bq('[data-bc-intro]'),highlight=bq('[data-bc-highlight]'),homeCanvas=intro.querySelector('.bc-home canvas'),awayCanvas=intro.querySelector('.bc-away canvas');
  const progress=bq('.bc-progress i'),skip=bq('[data-bc-skip]');
  let presentation=null,broadcastRaf=0,broadcastDraws=0,broadcastTimeout=0;
  function closeBroadcast(){const old=presentation;if(!old)return;presentation=null;cancelAnimationFrame(broadcastRaf);clearTimeout(broadcastTimeout);if(broadcast.open)broadcast.close();arena.setBroadcastLock?.(old.kind,false,old.id);}
  skip.onclick=closeBroadcast;
  highlight.onclick=closeBroadcast;intro.onclick=closeBroadcast;
  broadcast.addEventListener('cancel',e=>{e.preventDefault();closeBroadcast();});
  broadcast.addEventListener('close',()=>{if(presentation&&!broadcast.open)closeBroadcast();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)closeBroadcast();});
  function startBroadcast(kind,st){
    if(presentation||modal.open||document.hidden||!arena.getBroadcastOptions?.()[kind]||!arena.setBroadcastLock?.(kind,true,st.matchId))return false;
    presentation={kind,id:st.matchId};broadcastDraws=0;intro.hidden=kind!=='intro';highlight.hidden=kind!=='replay';intro.classList.remove('bc-lite');
    bq('[data-bc-label]').textContent=kind==='intro'?'MATCH INTRO':'REPLAY';
    bq('[data-bc-meta]').textContent=st.mode.toUpperCase()+' · GAME '+st.gameNumber;
    skip.textContent=kind==='intro'?'SKIP INTRO ›':'SKIP REPLAY ›';progress.style.transform='scaleX(1)';
    try{broadcast.showModal();skip.focus({preventScroll:true});broadcastTimeout=setTimeout(closeBroadcast,4400);}catch{closeBroadcast();return false;}
    return true;
  }
  function broadcastIntro(st){
    if(!startBroadcast('intro',st))return;
    const doubles=st.mode==='doubles',visual=arena.getReplayVisual?.();
    bq('[data-bc-home]').textContent=doubles?'YOU + PARTNER':'YOU';bq('[data-bc-away]').textContent=doubles?'RIVAL 1 + RIVAL 2':'RIVAL';
    bq('[data-bc-caption]').textContent='FIRST TO '+st.target+' POINTS';bq('[data-bc-detail]').textContent=st.games===3?'BEST OF THREE':'ONE GAME';
    if(visual&&arena.renderReplayVisual?.(homeCanvas,visual,null,0,'intro-home')&&arena.renderReplayVisual?.(awayCanvas,visual,null,0,'intro-away'))broadcastDraws=2;
    else if(arena.renderLiteIntro?.(homeCanvas)){intro.classList.add('bc-lite');bq('[data-bc-detail]').textContent='COMPATIBILITY COURT';broadcastDraws=1;}
    else {closeBroadcast();return;}
    const start=performance.now(),duration=2800;
    function loop(now){if(!presentation||presentation.kind!=='intro')return;const elapsed=now-start;progress.style.transform='scaleX('+Math.max(0,1-elapsed/duration)+')';if(elapsed>=duration)closeBroadcast();else broadcastRaf=requestAnimationFrame(loop);}
    broadcastRaf=requestAnimationFrame(loop);
  }
  function broadcastReplay(st){
    if(saved.length<2||!startBroadcast('replay',st))return;
    const end=saved.at(-1).t,first=Math.max(saved[0].t,end-2400),duration=Math.min(2800,Math.max(1250,(end-first)/.9+260));
    const frames=saved.slice();let cursor=Math.max(0,frames.findIndex(f=>f.t>=first)-1);let start=0,drawnAt=-Infinity,kinematic=!!frames[cursor]?.visual;
    bq('[data-bc-caption]').textContent='LAST POINT · '+st.points.join(' – ');bq('[data-bc-detail]').textContent=kinematic?'RECORDED COURTSIDE':'RECORDED TACTICAL';
    presentation.frames=frames.length;presentation.fromMs=first;presentation.toMs=end;
    function draw(targetTime){while(cursor<frames.length-1&&frames[cursor+1].t<=targetTime)cursor++;const a=frames[cursor],b=frames[Math.min(frames.length-1,cursor+1)],alpha=Math.max(0,Math.min(1,(targetTime-a.t)/Math.max(1,b.t-a.t)));
      if(kinematic&&!arena.renderReplayVisual?.(highlight,a.visual,b.visual,alpha,'behind')){kinematic=false;bq('[data-bc-detail]').textContent='RECORDED TACTICAL';}
      if(!kinematic)tactical(a.frame,cursor,highlight,frames);broadcastDraws++;
    }
    draw(first);start=performance.now();
    function loop(now){if(!presentation||presentation.kind!=='replay')return;const elapsed=now-start,ratio=Math.min(1,elapsed/(duration-260));progress.style.transform='scaleX('+Math.max(0,1-elapsed/duration)+')';
      if(elapsed>=duration){closeBroadcast();return;}
      if(now-drawnAt>=95&&cursor<frames.length-1){drawnAt=now;draw(first+(end-first)*ratio);}broadcastRaf=requestAnimationFrame(loop);
    }
    broadcastRaf=requestAnimationFrame(loop);
  }
  function runBroadcast(kind,st){try{(kind==='intro'?broadcastIntro:broadcastReplay)(st);}catch{closeBroadcast();}}
  function bind(){if(!window.Arena)return false;arena=window.Arena;window.ArenaReplay={open,getInfo:()=>({frames:saved.length,durationMs:saved.length?saved.at(-1).t-saved[0].t:0,view,visualFrames:saved.filter(f=>f.visual).length,broadcast:presentation?{...presentation,draws:broadcastDraws}:null})};
   arena.on('matchStart',st=>{closeBroadcast();matchId=st.matchId;current=[];saved=[];lastPhase='';syncButtons();runBroadcast('intro',st);});
   arena.on('shot',()=>{if(lastPhase!=='flight')capture();});
   arena.on('point',st=>{capture();runBroadcast('replay',st);});
   arena.on('menu',closeBroadcast);arena.on('pause',r=>{if(r?.paused)closeBroadcast();});
   setInterval(capture,100);return true;}
  if(!bind())window.addEventListener('arena-ready',bind,{once:true});
})();
