/* Optional result presentation. No autoplay, no score/room/replay mutation. */
(() => {
 const duration=6000,dialog=document.createElement('dialog');
 dialog.className='arena-victory-ceremony';dialog.setAttribute('aria-label','Match award ceremony');
 dialog.innerHTML='<header><div><small>ARENA · AWARD PRESENTATION</small><h2 data-vc-title>Match award ceremony</h2></div><button type="button" data-vc-close aria-label="Exit award ceremony">SKIP CEREMONY</button></header><div class="vc-picture"><canvas width="960" height="540" aria-label="Champions and finalists award podium"></canvas><span data-vc-caption>AWARDS PRESENTATION</span></div><div class="vc-roster"><div><small>CHAMPIONS</small><b data-vc-winners></b></div><span data-vc-score></span><div><small>FINALISTS</small><b data-vc-finalists></b></div></div><div class="vc-progress" aria-hidden="true"><i></i></div>';
 document.body.append(dialog);
 const q=s=>dialog.querySelector(s),canvas=q('canvas'),closeButton=q('[data-vc-close]');
 let arena,button,active=null,opening=false,raf=0,started=0,lastDraw=-Infinity,cost=0,draws=0,visual=null;
 function sync(){if(!button||!arena)return;const info=arena.getVictoryCeremonyInfo?.();button.hidden=!info;button.disabled=!info?.available||opening;}
 function sizeCanvas(){const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight),scale=Math.min(1.3,devicePixelRatio||1,Math.sqrt(900000/(w*h)),1350/Math.max(w,h));const bw=Math.max(1,Math.round(w*scale)),bh=Math.max(1,Math.round(h*scale));if(canvas.width!==bw||canvas.height!==bh){canvas.width=bw;canvas.height=bh;}}
 function staticPicture(info){
  const c=canvas.getContext('2d'),w=canvas.width,h=canvas.height;if(!c)return;
  const bg=c.createLinearGradient(0,0,w,h);bg.addColorStop(0,'#0b1a2b');bg.addColorStop(.55,'#233f50');bg.addColorStop(1,'#0a1b2a');c.fillStyle=bg;c.fillRect(0,0,w,h);
  c.strokeStyle='#75b4bf55';c.lineWidth=2;for(let i=0;i<10;i++){c.beginPath();c.moveTo(w*.05+i*w*.1,0);c.lineTo(w*.05+i*w*.1,h*.75);c.stroke();}
  c.fillStyle='#cce8ee';c.font='800 '+Math.max(11,h*.06)+'px system-ui';c.textAlign='center';c.fillText('ONLYBADMINTON ARENA',w*.5,h*.15);
  const podium=(x,y,width,height,caption,color)=>{c.fillStyle='#20384b';c.fillRect(x,y,width,height);c.fillStyle=color;c.fillRect(x,y,width,Math.max(3,h*.018));c.fillStyle='#ebf3f5';c.font='900 '+Math.max(16,h*.13)+'px system-ui';c.fillText(caption,x+width*.5,y+height*.70);};
  podium(w*.15,h*.67,w*.34,h*.21,'1','#f2ca76');podium(w*.51,h*.74,w*.34,h*.14,'2','#9dbbd6');
  // Original vector trophy, not an image of a real event award.
  const x=w*.32,y=h*.44,r=h*.14;const gold=c.createLinearGradient(x-r,y,x+r,y);gold.addColorStop(0,'#b47b2b');gold.addColorStop(.42,'#ffe4a1');gold.addColorStop(1,'#dca94b');
  c.strokeStyle='#e8bb6a';c.lineWidth=Math.max(3,h*.019);c.beginPath();c.ellipse(x,y-r*.35,r*1.18,r*.58,0,0,Math.PI*2);c.stroke();
  c.fillStyle=gold;c.beginPath();c.moveTo(x-r*.69,y-r*.72);c.lineTo(x+r*.69,y-r*.72);c.bezierCurveTo(x+r*.62,y+r*.33,x+r*.19,y+r*.51,x,y+r*.55);c.bezierCurveTo(x-r*.19,y+r*.51,x-r*.62,y+r*.33,x-r*.69,y-r*.72);c.fill();c.fillRect(x-r*.085,y+r*.48,r*.17,r*.44);c.fillRect(x-r*.45,y+r*.89,r*.9,r*.15);
  c.fillStyle='#f9e1a5';c.font='800 '+Math.max(10,h*.055)+'px system-ui';c.fillText(info.winners.map(a=>a.name).join(' + '),w*.32,h*.645,w*.36);
  c.fillStyle='#c8dce9';c.fillText(info.finalists.map(a=>a.name).join(' + '),w*.68,h*.68,w*.36);
 }
 function draw(t,still=false){sizeCanvas();const result=active?.native?arena.renderVictoryCeremony?.(canvas,t/1000,still):false;if(result){visual=result;draws++;return true;}active.native=false;dialog.dataset.vcStatic='true';staticPicture(active.info);draws++;return false;}
 function finish(){cancelAnimationFrame(raf);raf=0;if(!active)return;active.complete=true;q('[data-vc-caption]').textContent='MATCH AWARDS · COMPLETE';closeButton.textContent='BACK TO RESULT';q('.vc-progress i').style.transform='scaleX(1)';}
 function loop(now){if(!active||arena.getBroadcastLock?.()?.kind!=='ceremony'||arena.getBroadcastLock()?.id!==active.id){close();return;}const t=Math.min(duration,Math.max(0,now-started));
  if(t>=duration){draw(duration);finish();return;}
  q('.vc-progress i').style.transform='scaleX('+t/duration+')';q('[data-vc-caption]').textContent=t<1200?'THE FINALISTS TAKE THE PODIUM':t<3650?'THE CHAMPIONS LIFT THE TROPHY':'CHAMPIONSHIP CELEBRATION';
  if(now-lastDraw>=Math.max(40,Math.min(250,cost*1.55))){lastDraw=now;const before=performance.now();if(!draw(t)){finish();return;}cost=performance.now()-before;}
  raf=requestAnimationFrame(loop);
 }
 function close(){const old=active;active=null;cancelAnimationFrame(raf);raf=0;if(dialog.open)dialog.close();if(old)arena?.setBroadcastLock?.('ceremony',false,old.id);sync();}
 async function open(){
  if(opening||active||document.hidden)return false;const info=arena?.getVictoryCeremonyInfo?.();if(!info?.available)return false;
  opening=true;sync();let native=false;try{native=!!await arena.prepareVictoryCeremony?.();}catch{}finally{opening=false;}
  const now=arena.getVictoryCeremonyInfo?.();if(!now?.available||now.matchId!==info.matchId||document.hidden){sync();return false;}
  if(!arena.setBroadcastLock?.('ceremony',true,info.matchId)){sync();return false;}
  try{
   active={id:info.matchId,info,native,complete:false};draws=0;visual=null;cost=0;dialog.dataset.vcStatic=String(!native);
   q('[data-vc-title]').textContent=info.winner===0?'Victory ceremony':'Match award ceremony';q('[data-vc-winners]').textContent=info.winners.map(a=>a.name).join(' + ');q('[data-vc-finalists]').textContent=info.finalists.map(a=>a.name).join(' + ');const podiumScore=info.winner===0?info.score:info.score.slice().reverse();q('[data-vc-score]').textContent=podiumScore.join(' – ');q('[data-vc-score]').setAttribute('aria-label','Champions '+podiumScore[0]+', finalists '+podiumScore[1]);
   q('[data-vc-caption]').textContent='AWARDS PRESENTATION';closeButton.textContent='SKIP CEREMONY';q('.vc-progress i').style.transform='scaleX(0)';
   dialog.showModal();closeButton.focus({preventScroll:true});
   const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
   if(reduced||!native){draw(duration,true);finish();return true;}
   if(!draw(0)){finish();return true;}
   started=performance.now();lastDraw=started;raf=requestAnimationFrame(loop);return true;
  }catch(error){close();return false;}
 }
 closeButton.onclick=close;dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',()=>{if(active&&!dialog.open)close();});document.addEventListener('visibilitychange',()=>{if(document.hidden)close();});
 function bind(){if(!window.Arena)return false;arena=window.Arena;
  button=document.createElement('button');button.type='button';button.className='secondary vc-result-button';button.dataset.vcOpen='true';button.textContent='★ AWARD CEREMONY';button.hidden=true;button.onclick=open;
  const menu=document.querySelector('#result #menu');menu?.insertAdjacentElement('beforebegin',button);
  window.ArenaVictoryCeremony={open,close,getInfo:()=>active?{id:active.id,winner:active.info.winner,complete:active.complete,native:active.native,draws,visual}:null};
  arena.on('matchEnd',sync);arena.on('presentation',sync);arena.on('matchStart',()=>{close();sync();});arena.on('menu',()=>{close();sync();});sync();return true;
 }
 if(!bind())window.addEventListener('arena-ready',bind,{once:true});
})();
