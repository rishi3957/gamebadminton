/* Original local career system, no network dependencies. */
(() => {
'use strict';
const KEY='onlybadminton.career.v1';
const rivals=['Kai','Mira','Jin','Arjun','Sora','Tara','Leo'];
const venues=[
 {id:'delhi',city:'Delhi',name:'Riverfront Open',rivals:['Meera','Aarav','Kabir','Ishaan','Riya','Nikhil','Anaya']},
 {id:'jakarta',city:'Jakarta',name:'Equator Classic',rivals:['Dimas','Rina','Ayu','Bima','Nadia','Reza','Sari']},
 {id:'seoul',city:'Seoul',name:'Skyline Invitational',rivals:['Jiho','Sumin','Hana','Minjun','Jisoo','Yuna','Taemin']},
 {id:'tokyo',city:'Tokyo',name:'Pacific Rally Masters',rivals:['Haru','Aoi','Ren','Yui','Sora','Kaito','Mio']}
];
const classes=[{id:'club',label:'Club',base:0},{id:'national',label:'National',base:1},{id:'world',label:'World Class',base:2}];
const venueFor=id=>venues.find(v=>v.id===id);
const classFor=id=>classes.find(v=>v.id===id);

const tiers=[{name:'Rookie',color:'#b4c4b9'},{name:'Contender',color:'#c4fa72'},{name:'Elite',color:'#68dde8'},{name:'Champion',color:'#ffc068'}];
const items=[
 {id:'shirt-lime',type:'shirtColor',name:'Baseline Lime',color:'#befa68',price:0},
 {id:'shirt-blue',type:'shirtColor',name:'Glacier',color:'#4599ff',price:100},
 {id:'shirt-coral',type:'shirtColor',name:'Coral Flash',color:'#f16f55',price:180},
 {id:'shirt-white',type:'shirtColor',name:'Centre Court',color:'#e4e8ec',price:250},
 {id:'shoe-white',type:'shoeColor',name:'Chalk',color:'#e4e8ec',price:0},
 {id:'shoe-lime',type:'shoeColor',name:'Match Point',color:'#befa68',price:90},
 {id:'shoe-blue',type:'shoeColor',name:'Ice Runner',color:'#67d9ff',price:140},
 {id:'racket-dark',type:'racketColor',name:'Carbon',color:'#2c3742',price:0},
 {id:'racket-gold',type:'racketColor',name:'Gold Strike',color:'#ffbf5f',price:250},
 {id:'racket-pink',type:'racketColor',name:'Rush',color:'#f38aab',price:160}
];
const defaultCosmetics=()=>({shirtColor:'#befa68',shoeColor:'#e4e8ec',racketColor:'#2c3742'});
const fresh=()=>({xp:0,coins:0,claims:0,lastClaim:null,streak:0,wins:0,losses:0,practice:0,titles:0,history:[],owned:items.filter(i=>!i.price).map(i=>i.id),cosmetics:defaultCosmetics(),cup:null,cupHistory:[]});
const day=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const level=xp=>1+Math.floor(xp/200);
const safeInt=v=>Number.isFinite(Number(v))?Math.max(0,Math.floor(Number(v))):0;
function validCup(c){return !!c&&Array.isArray(c.rounds)&&c.rounds.length===3&&[0,1,2].includes(c.round)&&['active','won','out'].includes(c.status)&&c.rounds.every((r,i)=>Array.isArray(r)&&r.length===[4,2,1][i]&&r.every(m=>m&&typeof m==='object'&&['a','b','winner','score'].every(k=>m[k]===null||typeof m[k]==='string')));}
function restore(storage=globalThis.localStorage){
 try{let x=JSON.parse(storage.getItem(KEY));if(!x||typeof x!=='object')return fresh();let d=fresh();for(const k of ['xp','coins','claims','streak','wins','losses','practice','titles'])d[k]=safeInt(x[k]);d.lastClaim=typeof x.lastClaim==='string'?x.lastClaim:null;d.history=Array.isArray(x.history)?x.history.slice(0,50):[];d.owned=[...new Set([...d.owned,...(Array.isArray(x.owned)?x.owned.filter(id=>items.some(i=>i.id===id)):[])])];for(const k of Object.keys(d.cosmetics))if(items.some(i=>i.type===k&&i.color===x.cosmetics?.[k]&&d.owned.includes(i.id)))d.cosmetics[k]=x.cosmetics[k];if(validCup(x.cup))d.cup=x.cup;d.cupHistory=Array.isArray(x.cupHistory)?x.cupHistory.filter(c=>validCup(c)&&c.status!=='active').slice(0,12):[];return d;}catch{return fresh();}
}
function save(d,storage=globalThis.localStorage){try{storage.setItem(KEY,JSON.stringify(d));return true;}catch{return false;}}
function claim(d,date=new Date()){const today=day(date);if(d.lastClaim===today)return false;const y=new Date(date);y.setDate(y.getDate()-1);d.streak=d.lastClaim===day(y)?d.streak+1:1;d.lastClaim=today;d.claims++;d.coins+=30;d.xp+=10;return true;}
function buy(d,id){const item=items.find(i=>i.id===id);if(!item)return 'invalid';if(!d.owned.includes(id)){if(d.coins<item.price)return 'coins';d.coins-=item.price;d.owned.push(id);}d.cosmetics[item.type]=item.color;return 'equipped';}
function newCup(base=1,rng=Math.random,options={}){
 const venue=venueFor(options.venue),cls=classFor(options.class);
 const order=[...(venue?.rivals||rivals)];for(let i=order.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 const seeds=['You',...order];return {round:0,status:'active',base:Math.max(0,Math.min(3,cls?.base??base)),...(venue&&cls?{venue:venue.id,class:cls.id,target:21,games:3,created:new Date().toISOString()}:{}),rounds:[[0,2,4,6].map(i=>({a:seeds[i],b:seeds[i+1],winner:null,score:null})),[{a:null,b:null,winner:null,score:null},{a:null,b:null,winner:null,score:null}],[{a:null,b:null,winner:null,score:null}]]};
}
function cupAdvance(cup,won,score,rng=Math.random){if(!cup||cup.status!=='active')return false;const round=cup.round;const matches=cup.rounds[round];let player=matches.find(m=>m.a==='You'||m.b==='You');if(!player||player.winner)return false;player.winner=won?'You':player.a==='You'?player.b:player.a;player.score=score||null;for(const m of matches){if(!m.winner&&m.a&&m.b){const aWins=rng()<0.5;m.winner=aWins?m.a:m.b;m.score='AI simulation';}}
 if(round===2){cup.status=won?'won':'out';return true;}
 const next=cup.rounds[round+1];for(let i=0;i<next.length;i++){next[i].a=matches[i*2].winner;next[i].b=matches[i*2+1].winner;}
 if(!won){cup.status='out';for(let r=round+1;r<3;r++){for(const m of cup.rounds[r])if(m.a&&m.b&&!m.winner){m.winner=rng()<.5?m.a:m.b;m.score='AI simulation';}if(r<2){for(let i=0;i<cup.rounds[r+1].length;i++){cup.rounds[r+1][i].a=cup.rounds[r][i*2].winner;cup.rounds[r+1][i].b=cup.rounds[r][i*2+1].winner;}}}return true;}cup.round++;return true;}
function archiveCup(d){const c=d.cup;if(!c||c.status==='active'||c.archived)return false;c.archived=true;c.completed=new Date().toISOString();d.cupHistory=[JSON.parse(JSON.stringify(c)),...(d.cupHistory||[])].slice(0,12);return true;}
function normalize(result={},settings={}){let winner=result.winner??result.won??result.victory??result.playerWon;
 if(winner===undefined&&Array.isArray(result.gamesWon)&&result.gamesWon[0]!==result.gamesWon[1])winner=result.gamesWon[0]>result.gamesWon[1];
 if(winner===undefined&&Array.isArray(result.points)&&result.points[0]!==result.points[1])winner=result.points[0]>result.points[1];
 let score=Array.isArray(result.gameScores)&&result.gameScores.length?result.gameScores.map(g=>g.join('–')).join(' / '):result.score??result.points??result.finalScore;
 if(Array.isArray(score))score=score.join(' – ');
 else if(typeof score!=='string')score='';
 const mode=settings.mode||result.mode||'singles';
 return {mode,won:winner===true||winner===0||['you','human','player','win','victory','home','team0'].includes(String(winner).toLowerCase()),score,returns:safeInt(result.returns??result.practiceReturns??result.stats?.practiceReturns??result.stats?.returns??result.stats?.hits),difficulty:settings.difficulty??result.difficulty??1,source:settings.source||'quick',opponent:settings.opponent||'AI'};}
function reward(d,result,settings,rng=Math.random){
 const r=normalize(result,settings);let xp=0,coins=0;
 if(r.mode==='practice'){d.practice++;xp=15+Math.min(30,r.returns*2);coins=Math.min(15,r.returns);}
 else{if(r.won){d.wins++;xp=70+r.difficulty*20;coins=30+r.difficulty*10;}else{d.losses++;xp=25;coins=5;}
 if(r.source==='cup'&&cupAdvance(d.cup,r.won,r.score,rng)){if(d.cup.status==='won'){d.titles++;xp+=200;coins+=150;}if(d.cup.status!=='active')archiveCup(d);}}
 d.xp+=xp;d.coins+=coins;const row={...r,xp,coins,at:new Date().toISOString()};d.history.unshift(row);d.history=d.history.slice(0,50);return row;
}
const engine={fresh,restore,save,day,claim,buy,level,newCup,cupAdvance,normalize,reward,items,venues,classes,archiveCup,validCup,KEY};
if(typeof module!=='undefined'&&module.exports)module.exports=engine;
if(typeof window==='undefined'||typeof document==='undefined')return;
window.ArenaCareerEngine=engine;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
let data=restore(), view='home', prefs={mode:'singles',difficulty:1,target:21,games:1,camera:'action',footwork:'manual',graphics:'auto',cupVenue:'delhi',cupClass:'club'}, pending=null,drillProgress=0,last=null, toast='', root, arena, bound=false;
const tabs=[['home','Quick Play'],['online','Online'],['practice','Training'],['cup','Circuit'],['locker','Locker'],['profile','Profile']];
const names=['Easy','Normal','Hard','Expert'];
const roundNames=['Quarterfinal','Semifinal','Final'];
const glyphs={home:'▷',online:'↗',practice:'◎',cup:'◇',locker:'◈',profile:'◉'};
const isCurrentDay=()=>data.lastClaim===day();
function notify(s){toast=s;render();}
function persist(){return save(data);}
function previousBackup(){
 try{const x=JSON.parse(localStorage.getItem(KEY+'.before-cloud-restore'));return window.ArenaCloudEngine?.validState(x)?x:null;}catch{return null;}
}
function replaceState(state){
 if(pending||!state||typeof state!=='object')return false;
 try{
  const before=JSON.stringify(data),raw=JSON.stringify(state);
  const next=restore({getItem:()=>raw});
  if(window.ArenaCloudEngine&&!window.ArenaCloudEngine.validState(state))return false;
  localStorage.setItem(KEY+'.before-cloud-restore',before);
  if(!save(next))return false;
  data=next;last=null;setCosmetics();render();return true;
 }catch{return false;}
}

function setCosmetics(){try{arena.setCosmetics(data.cosmetics);}catch{}}
function statusCard(){let l=level(data.xp), pct=data.xp%200/2,tier=tiers[Math.min(3,Math.floor((l-1)/4))];return '<div class="ac-status"><span class="ac-tier" style="color:'+tier.color+'">LEVEL '+l+' · '+tier.name.toUpperCase()+'</span><div class="ac-progress" aria-label="'+(data.xp%200)+' of 200 XP"><i style="width:'+pct+'%"></i></div><small>'+data.xp+' XP TOTAL</small></div>';}
function cards(){return '<div class="ac-kpis"><div><strong>'+data.wins+'</strong><span>WINS</span></div><div><strong>'+data.titles+'</strong><span>CUPS</span></div><div><strong>'+data.practice+'</strong><span>DRILLS</span></div></div>';}
function field(label,key,options){return '<label class="ac-field">'+label+'<select data-pref="'+key+'">'+options.map(o=>{const [v,n]=Array.isArray(o)?o:[o,o];return '<option value="'+E(v)+'" '+(String(prefs[key])===String(v)?'selected':'')+'>'+E(n)+'</option>';}).join('')+'</select></label>';}
function graphicsNotice(){const g=arena?.getGraphics?.();if(g?.modelStatus==='loading')return '<div class="ac-graphics-notice" role="status"><b>Loading athlete models…</b><p>Preparing full 3D player rig and motion library.</p></div>';if(g?.modelStatus==='error')return '<div class="ac-graphics-notice" role="status"><b>Athlete model unavailable</b><p>Reload to retry full 3D graphics.</p><button class="ac-secondary" data-action="retry-3d">RETRY ↗</button></div>';if(!g||g.webgl!==false)return '';return '<div class="ac-graphics-notice" role="status"><b>Compatibility graphics</b><p>'+(g.fallbackReason==='selected'?'Lite mode is selected. The rules and controls are unchanged.':'Full 3D graphics are unavailable in this browser. You can still play using compatibility graphics.')+'</p><button class="ac-secondary" data-action="retry-3d">TRY FULL 3D ↗</button></div>';}
function home(){return '<section class="ac-hero"><div class="ac-hero-art" aria-hidden="true"><i></i><b></b><em></em></div><canvas class="ac-avatar ac-hero-avatar" data-avatar-preview width="420" height="310" aria-hidden="true"></canvas><div class="ac-hero-copy"><div class="ac-eyebrow">ONLYBADMINTON / WORLD COURT</div><h1>Own the<br><em>rally.</em></h1><p>Fast hands. Smart movement. One more point.</p><span class="ac-hero-caption">'+(arena?.getGraphics?.().webgl===false?'LITE GRAPHICS':'REAL 3D')+' · SINGLES / DOUBLES</span></div></section><section class="ac-card"><div class="ac-row"><div><span class="ac-eyebrow">QUICK MATCH</span><h2>The court is yours</h2></div><span class="ac-tag">VS CPU</span></div><div class="ac-grid">'+field('Format','mode',[['singles','Singles 1v1'],['doubles','Doubles 2v2']])+field('Difficulty','difficulty',names.map((n,i)=>[i,n]))+field('Points','target',[7,15,21])+field('Match','games',[[1,'One game'],[3,'Best of 3']])+field('Camera','camera',[['behind','Behind'],['action','Action · court follow'],['tv','Broadcast'],['high','High'],['free','Free']])+field('Footwork','footwork',[['manual','Manual'],['assist','Assisted']])+field('Graphics','graphics',[['auto','Adaptive'],['high','High detail'],['low','Performance']])+'</div><button class="ac-primary" data-action="start" '+(['loading','error'].includes(arena?.getGraphics?.().modelStatus)?'disabled':'')+'>START MATCH <span>↗</span></button><button class="ac-secondary" data-action="online" style="margin-top:10px">PLAY ONLINE · PRIVATE &amp; PUBLIC <span>↗</span></button><button class="ac-secondary" data-drill="tutorial" style="margin-top:10px">LEARN TO PLAY · GUIDED LESSON <span>↗</span></button></section><div class="ac-row ac-tiles"><button class="ac-tile" data-view="practice"><b>TRAIN</b><small>Refine your game</small><span>◎</span></button><button class="ac-tile" data-view="cup"><b>CIRCUIT</b><small>8-player knockout</small><span>◇</span></button></div>';}
function online(){return '<div class="ac-heading"><span class="ac-eyebrow">REAL NETWORK MATCHES</span><h1>Meet your rival.</h1><p>Create a private room for singles or doubles, or find a casual public match.</p></div><div class="ac-card ac-online-card"><span class="ac-tag">LIVE ROOMS</span><h2>Play with people</h2><p>Real guest accounts and synchronized scores. Private codes, readiness and reconnect built in.</p><button class="ac-primary" data-action="online">OPEN ONLINE LOBBY ↗</button></div><div class="ac-card"><span class="ac-eyebrow">COMPETITIVE</span><h2>Casual play only</h2><p>Competitive ratings are not enabled while match results are browser-hosted. No fabricated ranking points.</p></div>';}
function practice(){return '<div class="ac-heading"><span class="ac-eyebrow">TRAINING GROUND</span><h1>Make it instinct.</h1><p>Repetition builds timing. Every drill is a real court session.</p></div><div class="ac-grid ac-drills">'+[['smash','01','Smash Lab','Build overhead timing and finishing power.'],['net','02','Net Craft','Practice controlled touches and short court movement.'],['defense','03','Defense Drill','React, reposition, and return pressure shots.'],['tutorial','04','First Steps','Learn court movement and contact.']].map(([id,num,title,desc])=>'<button class="ac-drill" data-drill="'+id+'"><span>'+num+' / DRILL</span><h2>'+title+'</h2><p>'+desc+'</p><b>'+ (id==='tutorial'?'GUIDED LESSON':'START ↗') +'</b></button>').join('')+'</div><div class="ac-card"><span class="ac-eyebrow">YOUR WORK</span>'+cards()+'</div>';}
function bracket(cup){return '<div class="ac-bracket">'+cup.rounds.map((r,i)=>'<div class="ac-round"><span class="ac-eyebrow">'+roundNames[i]+'</span>'+r.map(m=>'<div class="ac-match '+((m.a==='You'||m.b==='You')?'ac-your-match':'')+'"><span class="'+(m.winner===m.a&&m.a?'ac-winner':'')+'">'+E(m.a||'TBD')+'</span><span class="'+(m.winner===m.b&&m.b?'ac-winner':'')+'">'+E(m.b||'TBD')+'</span>'+(m.score?'<small>'+E(m.score)+'</small>':'')+'</div>').join('')+'</div>').join('')+'</div>';}
function cup(){const c=data.cup,active=c?.status==='active',venue=venueFor(c?.venue),cls=classFor(c?.class),player=active?c.rounds[c.round]?.find(m=>m.a==='You'||m.b==='You'):null,opponent=player?(player.a==='You'?player.b:player.a):null,history=data.cupHistory||[];return '<div class="ac-heading"><span class="ac-eyebrow">LOCAL AI TOURNAMENT</span><h1>Road to the crown.</h1><p>Eight athletes. Three rounds to the title. Other bracket results are simulated locally.</p></div><div class="ac-card"><div class="ac-row"><div><h2>'+E(venue?venue.city+' · '+venue.name:'Centre Court Cup')+'</h2><p>'+E(cls?.label||'Open')+' · 8 players · '+(c?.target|| (c?7:21))+' points · '+((c?.games||(c?1:3))===3?'Best of three':'One game')+'</p></div><span class="ac-tag">'+(active?'LIVE':c?.status==='won'?'CHAMPION':c?.status==='out'?'ELIMINATED':'OPEN')+'</span></div>'+(c?bracket(c):'')+(active?'<div class="ac-row ac-next"><div><span class="ac-eyebrow">'+roundNames[c.round]+'</span><h2>You vs '+E(opponent)+'</h2><p>'+names[Math.min(3,c.base+c.round)]+' CPU · '+(c.games||1)+' game format</p></div><button class="ac-primary" data-action="cup-match">PLAY ↗</button></div><button class="ac-quiet" data-action="cup-reset">Abandon cup</button>':'<div class="ac-grid">'+field('Host city','cupVenue',venues.map(v=>[v.id,v.city+' / '+v.name]))+field('Competition class','cupClass',classes.map(v=>[v.id,v.label]))+'</div><button class="ac-primary" data-action="cup-new">ENTER A NEW CUP ↗</button>')+'</div><div class="ac-card ac-row"><div><b>Champion bonus</b><p>200 XP · 150 coins</p></div><strong class="ac-money">✦</strong></div><h2 class="ac-subtitle">Past tournaments</h2>'+(history.length?history.map((x,i)=>'<details class="ac-card ac-cup-history"><summary><strong>'+E(venueFor(x.venue)?.name||'Centre Court Cup')+'</strong><span class="ac-tag">'+(x.status==='won'?'CHAMPION':x.abandoned?'WITHDRAWN':roundNames[x.round]+' exit')+'</span><small>'+E(classFor(x.class)?.label||'Open')+' · '+E(x.completed?.slice(0,10)||'')+' · View draw</small></summary>'+bracket(x)+'</details>').join(''):'<div class="ac-card"><p>Completed cups and their full draws appear here.</p></div>')+'<div class="ac-card"><span class="ac-eyebrow">ONLINE COMMUNITY CUP</span><h2>Eight real players</h2><p>Private single-elimination bracket. Results advance only with both players agreeing on their completed match.</p><button class="ac-primary" data-action="online-cup">OPEN ONLINE CUP ↗</button></div>';}
function locker(){return '<div class="ac-heading"><span class="ac-eyebrow">ATHLETE CUSTOMIZATION</span><h1>Make your mark.</h1><p>Earn coins by playing. Equip gear for your next match.</p></div><div class="ac-locker-preview"><canvas class="ac-avatar ac-locker-avatar" data-avatar-preview width="240" height="330" aria-label="Current athlete kit"></canvas><i style="--shirt:'+data.cosmetics.shirtColor+';--shoe:'+data.cosmetics.shoeColor+';--racket:'+data.cosmetics.racketColor+'"><b></b><em></em><span></span></i><div><span class="ac-eyebrow">CURRENT KIT</span><h2>Arena player</h2><p>Cosmetics only · No gameplay boost</p></div></div>'+[['shirtColor','Court shirts'],['shoeColor','Shoes'],['racketColor','Rackets']].map(([t,label])=>'<h2 class="ac-subtitle">'+label+'</h2><div class="ac-item-grid">'+items.filter(i=>i.type===t).map(i=>{const owned=data.owned.includes(i.id), equipped=data.cosmetics[t]===i.color;return '<button class="ac-item '+(equipped?'ac-equipped':'')+'" data-item="'+i.id+'" '+(equipped?'aria-pressed="true"':'aria-pressed="false"')+'><span class="ac-swatch" style="background:'+i.color+'"></span><strong>'+i.name+'</strong><small>'+(equipped?'✓ EQUIPPED':owned?'EQUIP':'✦ '+i.price)+'</small></button>';}).join('')+'</div>').join('');}
function profile(){let h=data.history;return '<div class="ac-heading"><span class="ac-eyebrow">LOCAL PLAYER RECORD</span><h1>Your rise.</h1><p>Your progress is saved on this browser only.</p></div><div class="ac-card">'+statusCard()+cards()+'<div class="ac-row"><span>Win rate</span><b>'+((data.wins+data.losses)?Math.round(100*data.wins/(data.wins+data.losses)):0)+'%</b></div></div><div class="ac-card"><span class="ac-eyebrow">CLOUD LOCKER</span><h2>Save your progress</h2><p>Optional account · Keep playing as guest or transfer your local progress between devices.</p><button class="ac-secondary" data-action="cloud">MANAGE CLOUD BACKUP ↗</button></div><h2 class="ac-subtitle">Recent sessions</h2><div class="ac-history">'+(h.length?h.map(r=>'<div class="ac-history-row"><span class="ac-history-icon '+(r.won?'won':'')+'">'+(r.mode==='practice'?'◎':r.won?'W':'L')+'</span><div><strong>'+E(r.mode==='practice'?'Training':(r.source==='cup'?'Cup':'Quick')+' · '+r.mode)+'</strong><small>'+E(r.opponent)+' · '+E(r.score||names[r.difficulty]||'Practice')+'</small></div><div class="ac-earned">+'+safeInt(r.xp)+' XP<br><small>+'+safeInt(r.coins)+' ✦</small></div></div>').join(''):'<div class="ac-card"><p>No sessions yet. Take the court to build your record.</p></div>')+'</div>';}
function render(){
 if(!root)return;
 const focus=document.activeElement?.dataset;const scroll=root.querySelector('.ac-content')?.scrollTop||0;
 root.innerHTML='<div class="ac-shell"><header class="ac-header"><div class="ac-brand"><span class="ac-emblem" aria-hidden="true">◩</span><div>ONLYBADMINTON<small>ARENA / PLAY</small></div></div><div class="ac-wallet" aria-label="'+data.coins+' coins">✦ '+data.coins+'</div></header><main class="ac-content" aria-label="Arena '+E(view)+'">'+graphicsNotice()+(view==='home'?home():view==='online'?online():view==='practice'?practice():view==='cup'?cup():view==='locker'?locker():profile())+'</main><aside class="ac-side">'+statusCard()+'<div class="ac-card ac-daily"><span class="ac-eyebrow">DAILY BONUS</span><h2>Show up.</h2><p>'+data.streak+' day streak · 30 coins today</p><button class="ac-secondary" data-action="claim" '+(isCurrentDay()?'disabled':'')+'>'+(isCurrentDay()?'✓ CLAIMED':'CLAIM REWARD')+'</button></div>'+(last?'<div class="ac-card"><span class="ac-eyebrow">LAST SESSION</span><h2>'+(last.mode==='practice'?'Training':last.won?'Victory':'Match complete')+'</h2><p>+'+last.xp+' XP · +'+last.coins+' coins</p></div>':'')+'<p class="ac-offline"><i></i> LOCAL PROGRESS<br>No online opponents in these modes.</p></aside><nav class="ac-nav" aria-label="Arena menu">'+tabs.map(([id,name])=>'<button data-view="'+id+'" '+(view===id?'aria-current="page"':'')+'><span>'+glyphs[id]+'</span>'+name+'</button>').join('')+'</nav><div class="ac-toast" role="status" aria-live="polite">'+E(toast)+'</div></div>';
 root.querySelector('.ac-content').scrollTop=scroll;
 const avatar=root.querySelector('[data-avatar-preview]');if(avatar&&!root.hidden)requestAnimationFrame(()=>{if(avatar.isConnected&&!root.hidden&&arena.drawAvatarPreview?.(avatar))avatar.classList.add('ac-avatar-ready');});
 if(focus?.view)root.querySelector('[data-view="'+focus.view+'"]')?.focus({preventScroll:true});else if(focus?.action)root.querySelector('[data-action="'+focus.action+'"]')?.focus({preventScroll:true});else if(focus?.pref)root.querySelector('[data-pref="'+focus.pref+'"]')?.focus({preventScroll:true});
}
function show(){if(!root)return;root.hidden=false;render();}
function hide(){if(root)root.hidden=true;}
function start(settings){if(!arena||pending)return;pending=settings;drillProgress=0;setCosmetics();hide();try{const r=arena.startMatch(settings);if(r===false)throw new Error('Could not start');if(r?.catch)r.catch(()=>{pending=null;show();notify('Could not start the match. Try again.');});}catch{pending=null;show();notify('Could not start the match. Try again.');}}
function click(e){const b=e.target.closest('button');if(!b||b.disabled)return;toast='';
 if(b.dataset.view){view=b.dataset.view;render();root.querySelector('.ac-content').scrollTop=0;return;}
 if(b.dataset.drill){const guided=b.dataset.drill==='tutorial';start({...prefs,mode:'practice',footwork:guided?'manual':'assist',guided,drill:b.dataset.drill,source:'training'});return;}
 if(b.dataset.item){const r=buy(data,b.dataset.item);if(r==='coins'){notify('Not enough coins. Play a match or claim your daily reward.');return;}persist();setCosmetics();notify('Gear equipped for your next match.');return;}
 switch(b.dataset.action){
 case 'retry-3d':{const u=new URL(location.href);u.searchParams.delete('lite');location.href=u.toString();break;}
 case 'cloud':window.ArenaCloud?.open();break;
 case 'online-cup':window.ArenaCup?.open();break;
 case 'start':start({...prefs,source:'quick'});break;
 case 'online':window.ArenaMultiplayer?.open({...prefs});break;
 case 'claim':if(claim(data)){persist();notify('Daily reward: +30 coins and +10 XP!');}break;
 case 'cup-new':archiveCup(data);data.cup=newCup(prefs.difficulty,Math.random,{venue:prefs.cupVenue,class:prefs.cupClass});persist();render();break;
 case 'cup-reset':if(data.cup){data.cup.status='out';data.cup.abandoned=true;archiveCup(data);persist();notify('Cup abandoned. You can enter a new one.');}break;
 case 'cup-match':if(data.cup?.status==='active'){const c=data.cup,m=c.rounds[c.round].find(m=>m.a==='You'||m.b==='You');start({...prefs,mode:'singles',target:c.target||7,games:c.games||1,difficulty:Math.min(3,c.base+c.round),source:'cup',opponent:m.a==='You'?m.b:m.a});}break;
 }
}
function attach(){
 if(bound)return true;arena=window.Arena;if(!arena||typeof arena.startMatch!=='function'||typeof arena.on!=='function')return false;bound=true;prefs.graphics=arena.getGraphics?.().mode||'auto';
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('career.css',document.currentScript?.src||location.href).href;if(!document.querySelector('link[href*="career.css"]'))document.head.append(css);
 root=document.createElement('div');root.id='arena-career';root.hidden=true;root.setAttribute('aria-label','Arena career menu');document.body.append(root);root.addEventListener('click',click);root.addEventListener('change',e=>{const key=e.target.dataset.pref;if(key in prefs){prefs[key]=['difficulty','target','games'].includes(key)?Number(e.target.value):e.target.value;if(key==='graphics')arena.setGraphicsQuality?.(prefs.graphics);}});setCosmetics();
 function finish(r){if(!pending)return;const settings=pending;pending=null;const result={...(r||arena.getStats?.()||{})};if(settings.mode==='practice'){result.returns=Math.max(drillProgress,normalize(result,settings).returns);}last=reward(data,result,settings);persist();view=settings.source==='cup'?'cup':settings.source==='training'?'practice':'home';toast='Session saved · +'+last.xp+' XP · +'+last.coins+' coins';render();}
 arena.on('modelReady',()=>render());
 arena.on('matchStart',()=>hide());
 arena.on('matchEnd',finish);
 arena.on('drillUpdate',r=>{if(pending?.mode!=='practice')return;drillProgress=Math.max(drillProgress,typeof r==='number'?safeInt(r):normalize(r||{},pending).returns);});
 arena.on('menu',()=>{if(pending?.mode==='practice'&&drillProgress>0)finish({returns:drillProgress});pending=null;show();});window.ArenaCareer={show,hide,getState:()=>JSON.parse(JSON.stringify(data)),replaceState,previousBackup,version:1};show();return true;
}
function init(){if(attach())return;const wait=setInterval(()=>{if(attach())clearInterval(wait);},100);setTimeout(()=>clearInterval(wait),30000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
