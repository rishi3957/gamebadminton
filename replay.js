/* Original tactical replay: actual recorded flight frames, separate from the live simulation. */
(() => {
  let arena, current=[], saved=[], lastPhase='', matchId='', start=0, playing=false, index=0, raf=0, last=0;
  const maxFrames=1000;
  const modal=document.createElement('dialog'); modal.className='arena-replay';
  modal.innerHTML='<section><header><div><small>LAST RALLY</small><h2>Rally review</h2></div><button data-rp-close aria-label="Close replay">✕</button></header><p data-rp-score>Replay your last completed point.</p><canvas width="500" height="650" aria-label="Recorded court and shuttle movement"></canvas><div class="rp-infos"><span data-rp-time></span><span data-rp-height></span></div><label>Replay timeline<input type="range" min="0" value="0" aria-label="Replay timeline"></label><div class="rp-actions"><button data-rp-play>PLAY</button><button data-rp-restart>RESTART</button><label>Speed<select><option value="1">1×</option><option value=".5">0.5×</option><option value=".25">0.25×</option></select></label></div><p class="rp-note">Recorded positions from the last rally. This tactical view is separate from the live court.</p></section>';
  document.body.append(modal);
  const q=s=>modal.querySelector(s), canvas=q('canvas'), ctx=canvas.getContext('2d'), range=q('input'), play=q('[data-rp-play]');
  function capture(){
    if(!arena)return;
    const st=arena.getStats(), phase=st.phase;
    if(st.matchId!==matchId){matchId=st.matchId;current=[];saved=[];lastPhase='';start=performance.now();syncButtons();}
    if(phase==='flight'){
      if(lastPhase!=='flight'){current=[];start=performance.now();}
      const frame=arena.getSnapshot();current.push({t:performance.now()-start,frame});if(current.length>maxFrames)current.shift();
    } else if(lastPhase==='flight'&&current.length){
      current.push({t:performance.now()-start,frame:arena.getSnapshot()});
      if(['point','ending','nextgame','result','ready'].includes(phase)){saved=current.slice();syncButtons();}
      current=[];
    }
    lastPhase=phase;
  }
  function syncButtons(){document.querySelectorAll('[data-arena-replay]').forEach(b=>b.disabled=!saved.length);}
  function draw(i){
    if(!saved.length)return;const v=saved[Math.max(0,Math.min(saved.length-1,i))],f=v.frame,w=canvas.width,h=canvas.height;
    const x=p=>w/2+p*(w-70)/6.1,z=p=>h/2+p*(h-82)/13.4;
    ctx.fillStyle='#081a24';ctx.fillRect(0,0,w,h);ctx.fillStyle='#26615c';ctx.fillRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));
    ctx.strokeStyle='#e3f5e8';ctx.lineWidth=2;ctx.strokeRect(x(-3.05),z(-6.7),x(3.05)-x(-3.05),z(6.7)-z(-6.7));
    const line=(x1,z1,x2,z2)=>{ctx.beginPath();ctx.moveTo(x(x1),z(z1));ctx.lineTo(x(x2),z(z2));ctx.stroke()};
    [-2.59,2.59].forEach(a=>line(a,-6.7,a,6.7));[-4.72,-1.98,0,1.98,4.72].forEach(a=>line(-3.05,a,3.05,a));line(0,-6.7,0,-1.98);line(0,1.98,0,6.7);
    ctx.strokeStyle='#c4d1ce';ctx.lineWidth=3;line(-3.3,0,3.3,0);
    ctx.lineWidth=2;ctx.strokeStyle='#f9d385';ctx.setLineDash([5,6]);ctx.beginPath();for(let j=Math.max(0,i-25);j<=i;j++){const p=saved[j].frame.shuttle.position;ctx.lineTo(x(p[0]),z(p[2]));}ctx.stroke();ctx.setLineDash([]);
    for(let j=0;j<f.actors.length;j++){const a=f.actors[j];if(!a.visible)continue;ctx.beginPath();ctx.arc(x(a.x),z(a.z),12,0,Math.PI*2);ctx.fillStyle=j%2?'#f19775':'#c6f876';ctx.fill();ctx.lineWidth=2;ctx.strokeStyle='#07131d';ctx.stroke();ctx.font='700 11px system-ui';ctx.textAlign='center';ctx.fillStyle='#0c1921';ctx.fillText(j===0?'Y':j===2?'P':j===1?'1':'2',x(a.x),z(a.z)+4);}
    const p=f.shuttle.position;ctx.beginPath();ctx.arc(x(p[0]),z(p[2]),5+Math.min(5,p[1]),0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#f9d385';ctx.stroke();
    q('[data-rp-score]').textContent='Score '+f.points[0]+' – '+f.points[1]+' · '+f.mode.toUpperCase()+' · '+f.rally+' shots';
    q('[data-rp-time]').textContent=((v.t-saved[0].t)/1000).toFixed(2)+'s';q('[data-rp-height]').textContent='Shuttle height '+p[1].toFixed(2)+'m';range.value=i;
  }
  function stop(){playing=false;cancelAnimationFrame(raf);play.textContent='PLAY';}
  function loop(t){if(!playing)return;if(!last)last=t;const dt=(t-last)*Number(q('select').value);if(dt>=Math.max(12,saved[index+1]?.t-saved[index]?.t||80)){index++;last=t;if(index>=saved.length-1){index=saved.length-1;draw(index);stop();return;}draw(index);}raf=requestAnimationFrame(loop);}
  function open(){if(!saved.length)return false;stop();index=0;range.max=saved.length-1;draw(0);if(!modal.open)modal.showModal();return true;}
  play.onclick=()=>{if(playing){stop();return;}if(index>=saved.length-1)index=0;playing=true;last=0;play.textContent='PAUSE';raf=requestAnimationFrame(loop);};
  q('[data-rp-restart]').onclick=()=>{stop();index=0;draw(index);};range.oninput=()=>{stop();index=Number(range.value);draw(index);};q('[data-rp-close]').onclick=()=>modal.close();modal.addEventListener('close',stop);
  document.addEventListener('click',e=>{if(e.target.closest('[data-arena-replay]'))open();});
  function bind(){if(!window.Arena)return false;arena=window.Arena;window.ArenaReplay={open,getInfo:()=>({frames:saved.length,durationMs:saved.length?saved.at(-1).t-saved[0].t:0})};setInterval(capture,75);return true;}
  if(!bind())window.addEventListener('arena-ready',bind,{once:true});
})();
