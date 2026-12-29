/* Browser chrome changes the visible viewport independently of the layout
 * viewport on some Android browsers. Anchor the whole arena to the actually
 * visible CSS-pixel rectangle, without resizing because of pinch zoom. */
(() => {
  const root=document.documentElement,body=document.body;
  if(!body.classList.contains('mobile-ui')||body.classList.contains('mobile-preview')||body.classList.contains('mobile-preview-landscape'))return;
  body.classList.add('arena-vv-mobile');
  let pending=0,last='';
  function read(){
    const vv=window.visualViewport,baseW=root.clientWidth||innerWidth,baseH=root.clientHeight||innerHeight;
    const usable=vv&&Math.abs((vv.scale||1)-1)<.025&&Number.isFinite(vv.width)&&Number.isFinite(vv.height)&&vv.width>0&&vv.height>0;
    const width=Math.max(1,Math.min(baseW,Math.floor(usable?vv.width:baseW))),height=Math.max(1,Math.min(baseH,Math.floor(usable?vv.height:baseH)));
    return {width,height,left:Math.max(0,Math.min(baseW-width,Math.round(usable?vv.offsetLeft||0:0))),top:Math.max(0,Math.min(baseH-height,Math.round(usable?vv.offsetTop||0:0)))};
  }
  function sync(){
    pending=0;const r=read(),signature=[r.width,r.height,r.left,r.top].join(':');if(signature===last)return;last=signature;
    for(const [name,n] of Object.entries(r))root.style.setProperty('--arena-vv-'+name,n+'px');
    body.classList.toggle('arena-vv-short',body.classList.contains('mobile-landscape')&&r.height<310);
    // The renderer's ResizeObserver follows #stage. The touch layout editor
    // must also remeasure if only the visual viewport changed.
    window.dispatchEvent(new CustomEvent('arena-viewport-resize',{detail:r}));
  }
  function schedule(){if(!pending)pending=requestAnimationFrame(sync);}
  sync();
  window.addEventListener('resize',schedule,{passive:true});
  window.visualViewport?.addEventListener('resize',schedule,{passive:true});
  window.visualViewport?.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('orientationchange',()=>{schedule();setTimeout(schedule,160);setTimeout(schedule,420);},{passive:true});
  window.addEventListener('pageshow',schedule,{passive:true});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule();});
})();
