/* Original local career system, no network dependencies. */
(() => {
'use strict';
const KEY='onlybadminton.career.v1';
const PREF_KEY='onlybadminton.preferences.v1';
const MATCH_DEFAULTS_VERSION=60;
const androidFullDefault=()=>{try{return (/Android/i.test(globalThis.navigator?.userAgent||'')||globalThis.navigator?.userAgentData?.platform==='Android')&&new URLSearchParams(globalThis.location?.search||'').get('modelDetail')!=='compact';}catch{return false;}};
const ANDROID_GRAPHICS_MIGRATION='arena.android-full-graphics.v170';
const defaultPrefs=()=>({matchDefaultsVersion:MATCH_DEFAULTS_VERSION,mode:'singles',rivalProfile:'balanced',difficulty:1,target:21,games:1,camera:'action',footwork:'assist',reachAssist:'auto',graphics:androidFullDefault()?'high':'auto',stadium:'centre',cupVenue:'delhi',cupClass:'club',trainingFootwork:'assist',previewYaw:0,previewZoom:1,cueSound:'on',cueVolume:50,broadcastIntro:'on',broadcastReplay:'on',historyFilter:'all'});
const prefOptions={rivalProfile:['balanced','arjun','ren','dimas','minjun','mira'],mode:['singles','doubles'],difficulty:[0,1,2,3],target:[7,15,21],games:[1,3],camera:['behind','action','tv','high','free'],footwork:['manual','assist'],reachAssist:['auto','manual'],graphics:['auto','high','low'],stadium:['centre','delhi','jakarta','seoul','tokyo','malaysia','birmingham','copenhagen','hangzhou','alpine','coast'],cupVenue:['delhi','jakarta','seoul','tokyo','malaysia','birmingham','copenhagen','hangzhou'],cupClass:['club','national','world'],trainingFootwork:['manual','assist'],cueSound:['off','on'],cueVolume:[0,25,50,75,100],broadcastIntro:['on','off'],broadcastReplay:['on','off'],historyFilter:['all','singles','doubles','cup','practice']};
function restorePrefs(storage=globalThis.localStorage){
 const p=defaultPrefs();try{const graphics=storage.getItem('arena.graphics');if(prefOptions.graphics.includes(graphics))p.graphics=graphics;const x=JSON.parse(storage.getItem(PREF_KEY));for(const [k,values] of Object.entries(prefOptions))if(values.includes(x?.[k]))p[k]=x[k];if(Number.isFinite(x?.previewYaw)&&x.previewYaw>=-180&&x.previewYaw<=180)p.previewYaw=x.previewYaw;if(Number.isFinite(x?.previewZoom)&&x.previewZoom>=.8&&x.previewZoom<=3)p.previewZoom=x.previewZoom;if(Number.isFinite(x?.previewGrip)&&x.previewGrip>=0&&x.previewGrip<=1.5)p.previewGrip=x.previewGrip;if(Number.isFinite(x?.previewWrist)&&x.previewWrist>=-180&&x.previewWrist<=180)p.previewWrist=x.previewWrist;if(Number.isFinite(x?.previewWristX)&&x.previewWristX>=-180&&x.previewWristX<=180)p.previewWristX=x.previewWristX;if(Number.isFinite(x?.previewWristY)&&x.previewWristY>=-180&&x.previewWristY<=180)p.previewWristY=x.previewWristY;if(Number.isFinite(x?.previewWristZ)&&x.previewWristZ>=-180&&x.previewWristZ<=180)p.previewWristZ=x.previewWristZ;if(Number.isFinite(x?.previewThumbX)&&x.previewThumbX>=-180&&x.previewThumbX<=180)p.previewThumbX=x.previewThumbX;if(Number.isFinite(x?.previewThumbY)&&x.previewThumbY>=-180&&x.previewThumbY<=180)p.previewThumbY=x.previewThumbY;if(Number.isFinite(x?.previewThumbZ)&&x.previewThumbZ>=-180&&x.previewThumbZ<=180)p.previewThumbZ=x.previewThumbZ;if(Number.isFinite(x?.previewRacketX)&&x.previewRacketX>=-80&&x.previewRacketX<=80)p.previewRacketX=x.previewRacketX;if(Number.isFinite(x?.previewRacketY)&&x.previewRacketY>=-80&&x.previewRacketY<=80)p.previewRacketY=x.previewRacketY;if(Number.isFinite(x?.previewRacketZ)&&x.previewRacketZ>=-80&&x.previewRacketZ<=80)p.previewRacketZ=x.previewRacketZ;if(Number.isFinite(x?.previewRacketRX)&&x.previewRacketRX>=-180&&x.previewRacketRX<=180)p.previewRacketRX=x.previewRacketRX;if(Number.isFinite(x?.previewRacketRY)&&x.previewRacketRY>=-180&&x.previewRacketRY<=180)p.previewRacketRY=x.previewRacketRY;if(Number.isFinite(x?.previewRacketRZ)&&x.previewRacketRZ>=-180&&x.previewRacketRZ<=180)p.previewRacketRZ=x.previewRacketRZ;if(typeof x?.hideRacket==='boolean')p.hideRacket=x.hideRacket;if(Number.isFinite(x?.previewPanY)&&x.previewPanY>=-.9&&x.previewPanY<=.9)p.previewPanY=x.previewPanY;if(Number.isFinite(x?.previewPanX)&&x.previewPanX>=-.8&&x.previewPanX<=.8)p.previewPanX=x.previewPanX;
 // Apply the requested new normal-match defaults once to old device profiles.
 // Subsequent explicit manual or shorter-match choices persist normally.
 if(x&&x.matchDefaultsVersion!==MATCH_DEFAULTS_VERSION){p.footwork='assist';p.target=21;storage.setItem(PREF_KEY,JSON.stringify(p));}
 // Restore premium detail once for existing Android saves; preserve all
 // other controls, locker and match settings. Explicit choices afterward win.
 if(androidFullDefault()&&storage.getItem(ANDROID_GRAPHICS_MIGRATION)!=='1'){
  p.graphics='high';storage.setItem(PREF_KEY,JSON.stringify(p));storage.setItem('arena.graphics','high');storage.setItem(ANDROID_GRAPHICS_MIGRATION,'1');
 }}catch{}return p;
}
function savePrefs(p,storage=globalThis.localStorage){try{storage.setItem(PREF_KEY,JSON.stringify({...p,matchDefaultsVersion:MATCH_DEFAULTS_VERSION}));return true;}catch{return false;}}
function linkQuality(search){try{const q=new URLSearchParams(search).get('quality');return prefOptions.graphics.includes(q)?q:null;}catch{return null;}}
function effectivePrefs(saved,search){const q=linkQuality(search);return q?{...saved,graphics:q}:saved;}
function filterHistory(rows,filter='all'){
 if(!Array.isArray(rows))return [];
 return rows.filter(r=>r&&typeof r==='object'&&(filter==='all'||(filter==='cup'?r.source==='cup':filter==='practice'?r.mode==='practice':r.source!=='cup'&&r.mode===filter)));
}
const cueSpecs={start:{frequency:420,duration:.08},point:{frequency:640,duration:.065},fault:{frequency:220,duration:.09},end:{frequency:480,duration:.11}};
function cueSpec(kind,volume){const spec=cueSpecs[kind];return spec&&Number.isFinite(volume)&&volume>0?{...spec,gain:.12*Math.min(100,volume)/100}:null;}
function performanceText(raw){
 const match=String(raw||'').match(/^\s*(\d+)\s+FPS\b/i);return match?Number(match[1]):null;
}
// Use actual court pixels rather than renderer scale alone: on a 2x display,
// 100% CSS scale is only half the available screen density.
function clarityMetrics({width,height,cssWidth,cssHeight,dpr}={}){
 const values=[width,height,cssWidth,cssHeight,dpr];
 if(!values.every(v=>Number.isFinite(v)&&v>0))return null;
 const nativeWidth=Math.max(1,Math.round(cssWidth*dpr)),nativeHeight=Math.max(1,Math.round(cssHeight*dpr));
 const ratio=Math.min(width/nativeWidth,height/nativeHeight);
 // Allow one pixel of canvas rounding per axis, not a broad "native" claim.
 const native=width>=nativeWidth-1&&height>=nativeHeight-1;
 return {width,height,nativeWidth,nativeHeight,percent:Math.round(ratio*100),native};
}
const drills=[['tutorial','01','First Steps','Learn movement and genuine contact.'],['clear','02','Overhead Clear','Reach the ring and hit high with Forehand / ↑ swipe.'],['forehand','03','Forehand','Meet a mid-height shuttle on your racket side.'],['backhand','04','Backhand','Take a left-side feed with Backhand / ← swipe.'],['smash','05','Smash Lab','High contact, fast ↓ swipe or Smash button.'],['drop','06','Drop Shot','Soft overhead touch: Drop / ↗ swipe.'],['drive','07','Flat Drive','Meet chest-height feeds: Drive / → swipe.'],['lift','08','Defensive Lift','Lift low feeds with Forehand / ↑ swipe.'],['net','09','Net Craft','Control a gentle forecourt touch: Net / ↖ swipe.'],['jumpSmash','10','Jump Smash','Jump just before impact, then Smash.'],['lungeNet','11','Lunge Return','Tap Lunge (C) near HIT NOW.'],['diveNet','12','Dive Save','Tap Dive (Z) for a low reach save.'],['shortServe','13','Short Serve','Serve into the diagonal front service box.'],['flickServe','14','Flick Serve','Serve deep into the diagonal box without going out.'],['defense','15','Defense Drill','React, reposition, and return pressure shots.'],['behindBack','16','Behind the Back','3D only. Hold or double-tap, then ← swipe at TRICK NOW.'],['tweener','17','Tweener','3D only. Hold or double-tap, then ↑ swipe at TRICK NOW.'],['backhandDrive','18','Backhand Drive','Drive on a left-side chest-height feed.'],['backhandDrop','19','Backhand Drop','BH ON + Drop: overhead touch.'],['backhandSmash','20','Backhand Smash','BH ON + Smash: high contact and timing.'],['lowDrop','21','Low Drop','Soft low-arm forehand drop from the front court.'],['backhandLift','22','Backhand Lift','Low left-side lift: Backhand / ← swipe.'],['reverseSlice','23','Reverse Slice','3D only. Arm and → swipe for a deceptive cross-court sliced drop.'],['fakeSmashDrop','24','Fake Smash Drop','3D only. Arm and ↓ swipe for a smash wind-up with a soft drop.']];
const trickDrill=id=>['behindBack','tweener','reverseSlice','fakeSmashDrop'].includes(id);
function drillSummary(history,id){
 const rows=history.filter(r=>r?.mode==='practice'&&r.drill===id);
 return {sessions:rows.length,returns:rows.reduce((sum,r)=>sum+safeInt(r.returns),0),best:Math.max(0,...rows.map(r=>safeInt(r.bestStreak))),last:rows[0]||null};
}
const rivals=['Kai','Mira','Jin','Arjun','Sora','Tara','Leo'];
const venues=[
 {id:'delhi',city:'Delhi',name:'Riverfront Open',rivals:['Meera','Aarav','Kabir','Ishaan','Riya','Nikhil','Anaya']},
 {id:'jakarta',city:'Jakarta',name:'Equator Classic',rivals:['Dimas','Rina','Ayu','Bima','Nadia','Reza','Sari']},
 {id:'seoul',city:'Seoul',name:'Skyline Invitational',rivals:['Jiho','Sumin','Hana','Minjun','Jisoo','Yuna','Taemin']},
 {id:'tokyo',city:'Tokyo',name:'Pacific Rally Masters',rivals:['Haru','Aoi','Ren','Yui','Sora','Kaito','Mio']},
 {id:'malaysia',city:'Malaysia',name:'Tropical Masters',rivals:['Amir','Liyana','Jia','Wei','Aina','Hafiz','Yee']},
 {id:'birmingham',city:'Birmingham',name:'Heritage Open',rivals:['Alex','Ella','Morgan','Harry','Priya','Sam','Ivy']},
 {id:'copenhagen',city:'Copenhagen',name:'Nordic Indoor',rivals:['Freja','Mikkel','Sofie','Rasmus','Ida','Emil','Nora']},
 {id:'hangzhou',city:'Hangzhou',name:'Lotus Championship',rivals:['Chen','Lin','Mei','Yun','Tao','Lan','Qiao']}
];
const classes=[{id:'club',label:'Club',base:0},{id:'national',label:'National',base:1},{id:'world',label:'World Class',base:2}];
const venueFor=id=>venues.find(v=>v.id===id);
const classFor=id=>classes.find(v=>v.id===id);

const tiers=[{name:'Rookie',color:'#b4c4b9'},{name:'Contender',color:'#c4fa72'},{name:'Elite',color:'#68dde8'},{name:'Champion',color:'#ffc068'}];
const items=[
 {id:'shirt-court-blue',type:'shirtColor',name:'Court Blue',color:'#235cb8',price:0},
 {id:'shirt-lime',type:'shirtColor',name:'Baseline Lime',color:'#befa68',price:0},
 {id:'shirt-blue',type:'shirtColor',name:'Glacier',color:'#4599ff',price:100},
 {id:'shirt-coral',type:'shirtColor',name:'Coral Flash',color:'#f16f55',price:180},
 {id:'shirt-white',type:'shirtColor',name:'Centre Court',color:'#e4e8ec',price:250},
 {id:'shoe-white',type:'shoeColor',name:'Chalk',color:'#e4e8ec',price:0},
 {id:'shoe-lime',type:'shoeColor',name:'Match Point',color:'#befa68',price:90},
 {id:'shoe-blue',type:'shoeColor',name:'Ice Runner',color:'#67d9ff',price:140},
 {id:'shoe-coral',type:'shoeColor',name:'Court Pulse',color:'#f16f55',price:150},
 {id:'shoe-charcoal',type:'shoeColor',name:'Night Sprint',color:'#30353b',price:110},
 {id:'racket-dark',type:'racketColor',name:'Carbon',color:'#2c3742',price:0},
 {id:'racket-gold',type:'racketColor',name:'Gold Strike',color:'#ffbf5f',price:250},
 {id:'racket-pink',type:'racketColor',name:'Rush',color:'#f38aab',price:160},
 {id:'racket-blue',type:'racketColor',name:'Cobalt Edge',color:'#4599ff',price:180}
];
// Identity choices are free; only equipment retains the virtual coin economy.
const appearanceOptions={
 skinColor:{label:'Skin tone',choices:[['Original',null],['Porcelain','#f4d8bd'],['Sand','#ddb48d'],['Honey','#bc865e'],['Chestnut','#855436'],['Deep','#573522']]},
 hairColor:{label:'Hair color',choices:[['Original',null],['Black','#26201d'],['Brown','#65412b'],['Auburn','#a34c32'],['Blond','#d4af6a'],['Silver','#bfc4cb']]},
 shortsColor:{label:'Shorts / bottoms',choices:[['Original',null],['Navy','#20374c'],['Graphite','#30353b'],['Slate','#647785'],['White','#e6e7e5'],['Coral','#f16f55'],['Court Blue','#235cb8']]},
 racketGripColor:{label:'Racket grip',choices:[['Original',null],['Chalk','#f4f4ee'],['Black','#22252d'],['Lime','#befa68'],['Blue','#4599ff'],['Coral','#f16f55']]},
 racketStringColor:{label:'Racket strings',choices:[['Original',null],['Chalk','#e8f1f1'],['Black','#22252d'],['Lime','#befa68'],['Blue','#67d9ff'],['Pink','#f38aab']]},
 racketShaftColor:{label:'Racket shaft',choices:[['Original',null],['Carbon','#303b48'],['Silver','#bac7d3'],['Gold','#ffbf5f'],['Blue','#4599ff'],['Coral','#f16f55']]},
 racketAccentColor:{label:'Racket trim',choices:[['Original',null],['White','#f7f5ea'],['Lime','#befa68'],['Gold','#ffbf5f'],['Blue','#67d9ff'],['Pink','#f38aab']]}
};
const defaultCosmetics=()=>({shirtColor:'#befa68',shoeColor:'#e4e8ec',racketColor:'#2c3742',skinColor:null,hairColor:null,shortsColor:null,racketGripColor:null,racketStringColor:null,racketShaftColor:null,racketAccentColor:null});
const validAppearance=(key,value)=>Object.hasOwn(appearanceOptions,key)&&appearanceOptions[key].choices.some(([,color])=>color===value);
function chooseAppearance(d,key,value){if(!validAppearance(key,value))return false;d.cosmetics[key]=value;return true;}
function previewOptions(p){const w=n=>Number.isFinite(n)?Math.max(-180,Math.min(180,Math.round(n))):0;const r=n=>Number.isFinite(n)?Math.max(-80,Math.min(80,Math.round(n))):0;return {yawDegrees:Number.isFinite(p?.previewYaw)?Math.max(-180,Math.min(180,p.previewYaw)):0,zoom:Number.isFinite(p?.previewZoom)?Math.max(.8,Math.min(3,p.previewZoom)):1,grip:Number.isFinite(p?.previewGrip)?Math.max(0,Math.min(1.5,p.previewGrip)):1,wrist:w(p?.previewWrist),wristX:w(p?.previewWristX??p?.previewWrist),wristY:w(p?.previewWristY),wristZ:w(p?.previewWristZ),thumbX:w(p?.previewThumbX),thumbY:w(p?.previewThumbY),thumbZ:w(p?.previewThumbZ),racketX:r(p?.previewRacketX),racketY:r(p?.previewRacketY),racketZ:r(p?.previewRacketZ),racketRX:w(p?.previewRacketRX),racketRY:w(p?.previewRacketRY),racketRZ:w(p?.previewRacketRZ),panX:Number.isFinite(p?.previewPanX)?Math.max(-.8,Math.min(.8,p.previewPanX)):0,panY:Number.isFinite(p?.previewPanY)?Math.max(-.9,Math.min(.9,p.previewPanY)):0,showRacket:!p?.hideRacket};}

const fresh=()=>({xp:0,coins:0,claims:0,lastClaim:null,streak:0,wins:0,losses:0,practice:0,titles:0,history:[],owned:items.filter(i=>!i.price).map(i=>i.id),cosmetics:defaultCosmetics(),cup:null,cupHistory:[]});
const day=(date=new Date())=>[date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
const level=xp=>1+Math.floor(xp/200);
const safeInt=v=>Number.isFinite(Number(v))?Math.max(0,Math.floor(Number(v))):0;
function validCup(c){return !!c&&Array.isArray(c.rounds)&&c.rounds.length===3&&[0,1,2].includes(c.round)&&['active','won','out'].includes(c.status)&&c.rounds.every((r,i)=>Array.isArray(r)&&r.length===[4,2,1][i]&&r.every(m=>m&&typeof m==='object'&&['a','b','winner','score'].every(k=>m[k]===null||typeof m[k]==='string')));}
function restore(storage=globalThis.localStorage){
 try{let x=JSON.parse(storage.getItem(KEY));if(!x||typeof x!=='object')return fresh();let d=fresh();for(const k of ['xp','coins','claims','streak','wins','losses','practice','titles'])d[k]=safeInt(x[k]);d.lastClaim=typeof x.lastClaim==='string'?x.lastClaim:null;d.history=Array.isArray(x.history)?x.history.slice(0,50):[];d.owned=[...new Set([...d.owned,...(Array.isArray(x.owned)?x.owned.filter(id=>items.some(i=>i.id===id)):[])])];for(const k of Object.keys(d.cosmetics)){if(validAppearance(k,x.cosmetics?.[k]))d.cosmetics[k]=x.cosmetics[k];else if(items.some(i=>i.type===k&&i.color===x.cosmetics?.[k]&&d.owned.includes(i.id)))d.cosmetics[k]=x.cosmetics[k];}if(validCup(x.cup))d.cup=x.cup;d.cupHistory=Array.isArray(x.cupHistory)?x.cupHistory.filter(c=>validCup(c)&&c.status!=='active').slice(0,12):[];return d;}catch{return fresh();}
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
 return {mode,won:winner===true||winner===0||['you','human','player','win','victory','home','team0'].includes(String(winner).toLowerCase()),score,returns:safeInt(result.returns??result.practiceReturns??result.stats?.practiceReturns??result.stats?.returns??result.stats?.hits),difficulty:settings.difficulty??result.difficulty??1,source:settings.source||'quick',opponent:settings.opponent||'AI',...(mode==='practice'?{drill:drills.some(x=>x[0]===(settings.drill||result.drill))?settings.drill||result.drill:'tutorial',feeds:safeInt(result.practiceFeeds??result.feeds),faults:safeInt(result.drillFaults??result.faults),bestStreak:safeInt(result.drillBest??result.bestStreak)}:{})};}
function reward(d,result,settings,rng=Math.random){
 const r=normalize(result,settings);let xp=0,coins=0;
 const id=typeof result?.matchId==='string'&&result.matchId.length<=128?result.matchId:null;
 if(id){const existing=d.history.find(row=>row?.matchId===id);if(existing)return existing;r.matchId=id;}
 if(r.mode==='practice'){d.practice++;xp=r.returns?15+Math.min(30,r.returns*2):0;coins=Math.min(15,r.returns);}
 else{if(r.won){d.wins++;xp=70+r.difficulty*20;coins=30+r.difficulty*10;}else{d.losses++;xp=25;coins=5;}
 if(r.source==='cup'&&cupAdvance(d.cup,r.won,r.score,rng)){if(d.cup.status==='won'){d.titles++;xp+=200;coins+=150;}if(d.cup.status!=='active')archiveCup(d);}}
 d.xp+=xp;d.coins+=coins;const row={...r,xp,coins,at:new Date().toISOString()};d.history.unshift(row);d.history=d.history.slice(0,50);return row;
}
const engine={fresh,restore,save,day,claim,buy,level,newCup,cupAdvance,normalize,reward,items,venues,classes,archiveCup,validCup,KEY,PREF_KEY,restorePrefs,savePrefs,linkQuality,effectivePrefs,drillSummary,appearanceOptions,chooseAppearance,validAppearance,previewOptions,filterHistory,cueSpec,performanceText,clarityMetrics};
if(typeof module!=='undefined'&&module.exports)module.exports=engine;
if(typeof window==='undefined'||typeof document==='undefined')return;
window.ArenaCareerEngine=engine;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=id=>document.getElementById(id);
let savedGraphics=restorePrefs().graphics,graphicsOverride=linkQuality(location.search);
let trainingInputOverride=false;
function restoreTrainingInput(){window.ArenaTouchLayout?.setTrainingReach?.(null);if(trainingInputOverride){window.ArenaSwipeMode?.restorePreferred();trainingInputOverride=false;}}
let data=restore(), view='home', prefs=effectivePrefs(restorePrefs(),location.search), pending=null,pendingMatchId=null,drillProgress=0,last=null,lastCompletedSettings=null,confirmWithdraw=false,toast='', root, arena, bound=false;
function persistDevicePrefs(){return savePrefs({...prefs,graphics:savedGraphics});}
const activeReachAssist=()=>window.ArenaTouchLayout?.getReachAssist?.()||prefs.reachAssist;
try{if(sessionStorage.getItem(PREF_KEY+'.returnView')==='settings'){view='settings';sessionStorage.removeItem(PREF_KEY+'.returnView');}}catch{}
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
function field(label,key,options){return '<label class="ac-field">'+label+'<select data-pref="'+key+'">'+options.map(o=>{const [v,n]=Array.isArray(o)?o:[o,o];return '<option value="'+E(v)+'" '+(String(key==='reachAssist'?activeReachAssist():prefs[key])===String(v)?'selected':'')+'>'+E(n)+'</option>';}).join('')+'</select></label>';}
function graphicsNotice(){const g=arena?.getGraphics?.();if(g?.modelStatus==='loading')return '<div class="ac-graphics-notice" role="status"><b>Loading athlete models…</b><p>Preparing full 3D player rig and motion library.</p></div>';if(g?.modelStatus==='error')return '<div class="ac-graphics-notice" role="status"><b>Athlete model unavailable</b><p>Reload to retry full 3D graphics.</p><button class="ac-secondary" data-action="retry-3d">RETRY ↗</button></div>';if(!g||g.webgl!==false)return '';return '<div class="ac-graphics-notice" role="status"><b>Compatibility graphics</b><p>'+(g.fallbackReason==='selected'?'Lite mode is selected. The rules and controls are unchanged.':'Full 3D graphics are unavailable in this browser. You can still play using compatibility graphics.')+'</p><button class="ac-secondary" data-action="retry-3d">TRY FULL 3D ↗</button></div>';}
function dailyCard(){return '<div class="ac-card ac-daily"><span class="ac-eyebrow">DAILY BONUS</span><h2>Show up.</h2><p>'+data.streak+' day streak · 30 coins today</p><button class="ac-secondary" data-action="claim" '+(isCurrentDay()?'disabled':'')+'>'+(isCurrentDay()?'✓ CLAIMED':'CLAIM REWARD')+'</button></div>';}
function rivalSelector(){
 const rivals=arena?.getRivalProfiles?.()||[];
 if(!rivals.length)return '';
 const selected=rivals.find(p=>p.id===prefs.rivalProfile)||rivals[0];
 return '<section class="ac-rival-picker"><div class="ac-row"><div><span class="ac-eyebrow">WORLD COURT ROSTER</span><h3>Choose your rival</h3></div><span class="ac-tag">DISTINCT AI</span></div><div class="ac-rival-grid" role="group" aria-label="Select a fictional AI opponent">'+rivals.map(p=>'<button type="button" class="ac-rival-card" data-rival-profile="'+E(p.id)+'" aria-pressed="'+String(prefs.rivalProfile===p.id)+'" style="--rival-accent:'+E(p.accent)+'"><img src="assets/rivals/'+E(p.id)+'.svg" alt="" loading="lazy" width="180" height="150"><span class="ac-rival-nation">'+E(p.flag)+' · '+E(p.nation)+'</span><strong>'+E(p.name)+'</strong><span class="ac-rival-style">'+E(p.style)+'</span></button>').join('')+'</div><div class="ac-rival-feature" style="--rival-accent:'+E(selected.accent)+'"><div class="ac-rival-studio"><img src="assets/rivals/'+E(selected.id)+'.svg" alt="" width="180" height="150"><canvas data-rival-preview width="360" height="400" aria-label="Selected rival 3D athlete"></canvas><span>ARENA STUDIO</span></div><div><span class="ac-eyebrow">'+E(selected.flag)+' / '+E(selected.nation)+'</span><h3>'+E(selected.name)+'</h3><strong class="ac-rival-feature-style">'+E(selected.style)+'</strong><p class="ac-rival-description">'+E(selected.summary)+' <small>Difficulty remains independent.</small></p></div></div></section>';
}
function home(){
 const m=prefs.mode==='doubles'?'doubles':'singles';
 const dIdx=Number(prefs.difficulty)||0;
 const diffTiers=[['0','EASY','CLUB','#d97706'],['1','MEDIUM','REGIONAL','#10b981'],['2','HARD','PRO','#eab308'],['3','EXPERT','MASTER','#ef4444']];
 const modeCard=(id,tag,title,sub)=>'<button type="button" class="ac-mode-card'+(m===id?' is-active':'')+'" data-pick-mode="'+id+'" aria-pressed="'+(m===id)+'"><div class="ac-mode-top"><span class="ac-mode-badge">'+tag+'</span><span class="ac-mode-check">'+(m===id?'✓':'')+'</span></div><strong>'+title+'</strong><small>'+sub+'</small></button>';
 const diffRow='<div class="ac-diff-row" role="group" aria-label="Choose difficulty">'+diffTiers.map(([v,lbl,sub,clr])=>'<button type="button" class="ac-diff-pill'+(String(dIdx)===v?' is-active':'')+'" style="--diff-c:'+clr+'" data-pick-diff="'+v+'" aria-pressed="'+(String(dIdx)===v)+'"><b>'+lbl+'</b><small>'+sub+'</small></button>').join('')+'</div>';
 return '<section class="ac-hero ac-hero-gamified"><div class="ac-hero-art" aria-hidden="true"><i></i><b></b><em></em></div><canvas class="ac-avatar ac-hero-avatar" data-avatar-preview width="840" height="620" aria-hidden="true"></canvas><div class="ac-hero-copy"><div class="ac-eyebrow">⚡ ONLYBADMINTON / WORLD COURT</div><h1>Own the<br><em>rally.</em></h1><p>Fast hands. Smart movement. One more point.</p><span class="ac-hero-caption">'+(arena?.getGraphics?.().webgl===false?'LITE GRAPHICS':'REAL 3D')+' · SINGLES / DOUBLES · 60 FPS</span></div></section><section class="ac-card ac-play-hub"><div class="ac-row ac-hub-head"><div><span class="ac-eyebrow">CHOOSE YOUR MATCH</span><h2>Quick Play</h2></div><span class="ac-tag ac-tag-live">VS BOT</span></div><div class="ac-mode-grid" role="group" aria-label="Game format">'+modeCard('singles','1 V 1','SINGLES','You vs 1 rival')+modeCard('doubles','2 V 2','DOUBLES','You + partner vs 2 rivals')+'</div><span class="ac-mini-label">CHOOSE DIFFICULTY</span>'+diffRow+'<div class="ac-cta-row"><button class="ac-primary ac-cta-play" data-action="start" '+(['loading','error'].includes(arena?.getGraphics?.().modelStatus)?'disabled':'')+'>PLAY NOW <span>→</span></button><button class="ac-secondary ac-cta-prac" data-drill="tutorial">PRACTICE <span>→</span></button></div><div class="ac-stadium-bar">'+field('Arena Stadium','stadium',[['centre','Centre Court'],['delhi','Delhi · Grand Ring'],['jakarta','Jakarta · Championship Bowl'],['seoul','Seoul · Skybox Arena'],['tokyo','Tokyo · Championship Dome'],['malaysia','Malaysia · Fan Vault'],['birmingham','Birmingham · Heritage Hall'],['copenhagen','Copenhagen · Nordic Hall'],['hangzhou','Hangzhou · Lotus Arena'],['alpine','Alpine Lake · Outdoor'],['coast','Ocean Coast · Outdoor']])+'</div><details class="ac-more-opts"><summary>⚙ More match options (Points, Camera, Graphics, Audio)</summary><div class="ac-grid">'+field('Points','target',[7,15,21])+field('Match','games',[[1,'One game'],[3,'Best of 3']])+field('Camera','camera',[['behind','Rear'],['action','Action · court follow'],['tv','Sideline'],['high','Overhead'],['free','Elevated diagonal']])+field('Footwork','footwork',[['manual','Manual'],['assist','Assisted']])+field('Graphics','graphics',[['auto','Auto · fixed per match'],['high','High · premium visuals'],['low','Performance']])+field('Court audio','cueSound',[['on','On'],['off','Off']])+'</div></details></section>'+dailyCard()+'<div class="ac-row ac-tiles"><button class="ac-tile" data-view="practice"><b>TRAIN</b><small>Drills &amp; timing</small><span>◎</span></button><button class="ac-tile" data-view="cup"><b>CIRCUIT</b><small>8-player knockout</small><span>◇</span></button><button class="ac-tile" data-action="online"><b>ONLINE</b><small>Live 1v1 / 2v2</small><span>↗</span></button></div>';
}
function online(){return '<div class="ac-heading"><span class="ac-eyebrow">REAL NETWORK MATCHES</span><h1>Meet your rival.</h1><p>Create a private room for singles or doubles, or find a casual public match.</p></div><div class="ac-card ac-online-card"><span class="ac-tag">LIVE ROOMS</span><h2>Play with people</h2><p>Real guest accounts and synchronized scores. Private codes, readiness and reconnect built in.</p><button class="ac-primary" data-action="online">OPEN ONLINE LOBBY ↗</button></div><div class="ac-card"><span class="ac-eyebrow">COMPETITIVE</span><h2>Casual play only</h2><p>Competitive ratings are not enabled while match results are browser-hosted. No fabricated ranking points.</p></div>';}
function practice(){return '<div class="ac-heading"><span class="ac-eyebrow">TRAINING GROUND</span><h1>Make it instinct.</h1><p>Repetition builds timing. Every drill is a real court session. Start once, then switch drills from the selector on court.</p></div><div class="ac-card">'+field('Training footwork','trainingFootwork',[['assist','Assisted'],['manual','Manual']])+'<p>The guided lesson always uses manual movement. Shot drills count only legal matching returns; trick drills switch to Swipe until you exit. Arm with a hold or double-tap: ↑ Tweener, ← Behind Back, → Reverse Slice, ↓ Fake Smash Drop. Records cover your most recent 50 sessions.</p></div><div class="ac-grid ac-drills">'+drills.map(([id,num,title,desc])=>{const r=drillSummary(data.history,id);return '<button class="ac-drill" data-drill="'+id+'" '+(trickDrill(id)&&arena?.getGraphics?.().webgl===false?'disabled':'')+'><span>'+num+' / DRILL</span><h2>'+title+'</h2><p>'+desc+'</p><small class="ac-drill-record">'+(r.sessions?r.sessions+(r.sessions===1?' session · ':' sessions · ')+r.returns+' returns · best streak '+r.best:'No recorded sessions')+'</small><b>'+(id==='tutorial'?'GUIDED LESSON':'START ↗')+'</b></button>';}).join('')+'</div><div class="ac-card"><span class="ac-eyebrow">YOUR WORK</span>'+cards()+'</div>';}
function bracket(cup){return '<div class="ac-bracket">'+cup.rounds.map((r,i)=>'<div class="ac-round"><span class="ac-eyebrow">'+roundNames[i]+'</span>'+r.map(m=>'<div class="ac-match '+((m.a==='You'||m.b==='You')?'ac-your-match':'')+'"><span class="'+(m.winner===m.a&&m.a?'ac-winner':'')+'">'+E(m.a||'TBD')+'</span><span class="'+(m.winner===m.b&&m.b?'ac-winner':'')+'">'+E(m.b||'TBD')+'</span>'+(m.score?'<small>'+E(m.score)+'</small>':'')+'</div>').join('')+'</div>').join('')+'</div>';}
function cup(){const c=data.cup,active=c?.status==='active',venue=venueFor(c?.venue),cls=classFor(c?.class),player=active?c.rounds[c.round]?.find(m=>m.a==='You'||m.b==='You'):null,opponent=player?(player.a==='You'?player.b:player.a):null,history=data.cupHistory||[];return '<div class="ac-heading"><span class="ac-eyebrow">LOCAL AI TOURNAMENT</span><h1>Road to the crown.</h1><p>Eight athletes. Three rounds to the title. Other bracket results are simulated locally.</p></div><div class="ac-card"><div class="ac-row"><div><h2>'+E(venue?venue.city+' · '+venue.name:'Centre Court Cup')+'</h2><p>'+E(cls?.label||'Open')+' · 8 players · '+(c?.target|| (c?7:21))+' points · '+((c?.games||(c?1:3))===3?'Best of three':'One game')+'</p></div><span class="ac-tag">'+(active?'LIVE':c?.status==='won'?'CHAMPION':c?.status==='out'?(c.abandoned?'WITHDRAWN':'ELIMINATED'):'OPEN')+'</span></div>'+(c?bracket(c):'')+(active?'<div class="ac-row ac-next"><div><span class="ac-eyebrow">'+roundNames[c.round]+'</span><h2>You vs '+E(opponent)+'</h2><p>'+names[Math.min(3,c.base+c.round)]+' CPU · '+(c.games||1)+' game format</p></div><button class="ac-primary" data-action="cup-match">PLAY ↗</button></div>'+(confirmWithdraw?'<div class="ac-withdraw" role="group" aria-label="Confirm withdrawal"><b>Withdraw from this cup?</b><p>Your current draw will move to history. You cannot resume it.</p><div class="ac-row"><button class="ac-secondary" data-action="cup-cancel">KEEP PLAYING</button><button class="ac-quiet" data-action="cup-confirm">CONFIRM WITHDRAWAL</button></div></div>':'<button class="ac-quiet" data-action="cup-reset">Abandon cup</button>'):'<div class="ac-grid">'+field('Host city','cupVenue',venues.map(v=>[v.id,v.city+' / '+v.name]))+field('Competition class','cupClass',classes.map(v=>[v.id,v.label]))+'</div><button class="ac-primary" data-action="cup-new">ENTER A NEW CUP ↗</button>')+'</div><div class="ac-card ac-row"><div><b>Champion bonus</b><p>200 XP · 150 coins</p></div><strong class="ac-money">✦</strong></div><h2 class="ac-subtitle">Past tournaments</h2>'+(history.length?history.map((x,i)=>'<details class="ac-card ac-cup-history"><summary><strong>'+E(venueFor(x.venue)?.name||'Centre Court Cup')+'</strong><span class="ac-tag">'+(x.status==='won'?'CHAMPION':x.abandoned?'WITHDRAWN':roundNames[x.round]+' exit')+'</span><small>'+E(classFor(x.class)?.label||'Open')+' · '+E(x.completed?.slice(0,10)||'')+' · View draw</small></summary>'+bracket(x)+'</details>').join(''):'<div class="ac-card"><p>Completed cups and their full draws appear here.</p></div>')+'<div class="ac-card"><span class="ac-eyebrow">ONLINE COMMUNITY CUP</span><h2>Eight real players</h2><p>Private single-elimination bracket. Results advance only with both players agreeing on their completed match.</p><button class="ac-primary" data-action="online-cup">OPEN ONLINE CUP ↗</button></div>';}
function cosmeticCapabilities(){
 const caps=arena?.getCosmeticCapabilities?.();
 if(Array.isArray(caps))return new Set(caps.filter(x=>typeof x==='string'));
 // Keep the existing kit contract working until the new renderer is integrated.
 return new Set(['shirtColor','racketColor',...(arena?.getGraphics?.().webgl===false?['shoeColor']:[])]);
}
function appearanceSection(key,cap){
 const {label,choices}=appearanceOptions[key];
 if(!cap.has(key))return '';
 return '<h2 class="ac-subtitle">'+label+'</h2><div class="ac-item-grid ac-appearance-grid" role="group" aria-label="'+label+'">'+choices.map(([name,color])=>{const equipped=data.cosmetics[key]===color;return '<button class="ac-item '+(equipped?'ac-equipped':'')+'" data-appearance="'+key+'" data-color="'+(color||'original')+'" aria-pressed="'+equipped+'" aria-label="'+label+': '+name+'"><span class="ac-swatch '+(color?'':'ac-original-swatch')+'" '+(color?'style="background:'+color+'"':'')+'></span><strong>'+name+'</strong><small>'+(equipped?'✓ SELECTED':'FREE')+'</small></button>';}).join('')+'</div>';
}
let lockerTab='view',lockerSection='athlete',gearCategory='shirt',dragTarget='player';
function previewControls(cap){
 if(!cap.has('previewOrbit')||arena?.getGraphics?.().modelStatus!=='ready')return '';
 const {yawDegrees,zoom,grip,wristX,wristY,wristZ,thumbX,thumbY,thumbZ,racketX,racketY,racketZ,racketRX,racketRY,racketRZ,panX,panY,showRacket}=previewOptions(prefs);
 const dotX=50+(wristY/180)*44,dotY=50+(wristX/180)*44;
 const tDotX=50+(thumbY/180)*44,tDotY=50+(thumbX/180)*44;
 const rDotX=50+(racketRY/180)*44,rDotY=50+(racketRX/180)*44;
 const tab=(id,label)=>'<button type="button" class="ac-studio-tab'+(lockerTab===id?' is-active':'')+'" data-studio-tab="'+id+'">'+label+'</button>';
 const viewPane='<div class="ac-studio-pane" data-studio-pane="view"'+(lockerTab==='view'?'':' hidden')+'><div class="ac-studio-grid"><label>Rotate <output data-preview-value="previewYaw">'+yawDegrees+'°</output><input type="range" min="-180" max="180" step="5" data-preview="previewYaw" value="'+yawDegrees+'"></label><label>Zoom <output data-preview-value="previewZoom">'+Math.round(zoom*100)+'%</output><input type="range" min=".8" max="3" step=".05" data-preview="previewZoom" value="'+zoom+'"></label><label>Move X <output data-preview-value="previewPanX">'+(panX>=0?'+':'')+Math.round(panX*100)+'</output><input type="range" min="-.8" max=".8" step=".02" data-preview="previewPanX" value="'+panX+'"></label><label>Move Y <output data-preview-value="previewPanY">'+(panY>=0?'+':'')+Math.round(panY*100)+'</output><input type="range" min="-.9" max=".9" step=".02" data-preview="previewPanY" value="'+panY+'"></label></div><p class="ac-studio-tip">Tip: Player image par drag karke ghumao, Shift+drag se pan, scroll se zoom.</p></div>';
 const fs=n=>Number.isFinite(prefs['previewF_'+n])?prefs['previewF_'+n]:1;
 const palmSp=Number.isFinite(prefs.previewPalmSpread)?prefs.previewPalmSpread:0;
 const fSlider=(d,label)=>'<label>'+label+' <output data-preview-value="previewF_'+d+'">'+Math.round(fs(d)*100)+'%</output><input type="range" min="0" max="1.8" step=".02" data-preview="previewF_'+d+'" value="'+fs(d)+'"></label>';
 const kx=Number.isFinite(prefs.previewKX)?prefs.previewKX:0,ky=Number.isFinite(prefs.previewKY)?prefs.previewKY:0,kz=Number.isFinite(prefs.previewKZ)?prefs.previewKZ:0;
 const kSlider=(axis,label,val)=>'<label>'+label+' <output data-preview-value="previewK'+axis+'">'+(val>0?'+':'')+val+'°</output><input type="range" min="-90" max="90" step="2" data-preview="previewK'+axis+'" value="'+val+'"></label>';
 const tTip=Number.isFinite(prefs.previewThumbTip)?prefs.previewThumbTip:0;
 const tbv=k=>Number.isFinite(prefs['previewT_'+k])?prefs['previewT_'+k]:0;
 const tbSlider=(k,label)=>'<label>'+label+' <output data-preview-value="previewT_'+k+'">'+(tbv(k)>0?'+':'')+tbv(k)+'°</output><input type="range" min="-90" max="90" step="2" data-preview="previewT_'+k+'" value="'+tbv(k)+'"></label>';
 const kDotX=50+(ky/90)*44,kDotY=50+(kx/90)*44;
 const kp=Number.isFinite(prefs.previewKP)?prefs.previewKP:0;
 const gripPane='<div class="ac-studio-pane" data-studio-pane="grip"'+(lockerTab==='grip'?'':' hidden')+'><label>All 5 Fingers + Thumb <output data-preview-value="previewGrip">'+Math.round(grip*100)+'%</output><input type="range" min="0" max="1.5" step=".02" data-preview="previewGrip" value="'+grip+'"></label><div class="ac-wrist-box"><div class="ac-wrist-head"><span>Knuckle → Palm Curl (Base Joint)</span><output data-preview-value="previewKP">'+(kp>0?'+':'')+kp+'°</output></div><input type="range" min="-90" max="120" step="2" data-preview="previewKP" value="'+kp+'"></div><div class="ac-studio-grid">'+fSlider('Index','Index')+fSlider('Middle','Middle')+fSlider('Ring','Ring')+fSlider('Pinky','Pinky')+fSlider('Thumb','Thumb')+'<label>Thumb Tip (Upper) <output data-preview-value="previewThumbTip">'+(tTip>0?'+':'')+tTip+'°</output><input type="range" min="-90" max="90" step="2" data-preview="previewThumbTip" value="'+tTip+'"></label><label>Palm Spread <output data-preview-value="previewPalmSpread">'+(palmSp>0?'+':'')+Math.round(palmSp*100)+'%</output><input type="range" min="-1" max="1" step=".05" data-preview="previewPalmSpread" value="'+palmSp+'"></label></div><div class="ac-wrist-box"><div class="ac-wrist-head"><span>Thumb Bones (Base / Mid / Tip)</span></div><div class="ac-studio-grid">'+tbSlider('t1','Thumb1 (Base)')+tbSlider('t2','Thumb2 (Mid)')+tbSlider('t3','Thumb3 (Tip)')+'</div></div><div class="ac-wrist-box"><div class="ac-wrist-head"><span>Knuckle / Palm 360° (Hold &amp; Drag)</span><output data-preview-value="knuckleEuler">X:'+kx+'° Y:'+ky+'° Z:'+kz+'°</output></div><div class="ac-wrist-pad" data-knuckle-pad title="Drag to bend/fan knuckles & palm"><div class="ac-wrist-ring"></div><div class="ac-wrist-dot" data-knuckle-dot style="left:'+kDotX+'%;top:'+kDotY+'%"></div></div><div class="ac-studio-grid">'+kSlider('X','Bend (X)',kx)+kSlider('Y','Fan (Y)',ky)+kSlider('Z','Tilt (Z)',kz)+'</div><button class="ac-secondary ac-wrist-reset" data-action="preview-knuckles-reset">RESET KNUCKLES / PALM</button></div><div class="ac-studio-cols"><div class="ac-wrist-box"><div class="ac-wrist-head"><span>Wrist 360°</span><output data-preview-value="wristEuler">X:'+wristX+'° Y:'+wristY+'° Z:'+wristZ+'°</output></div><div class="ac-wrist-pad" data-wrist-pad title="Drag to rotate wrist 360°"><div class="ac-wrist-ring"></div><div class="ac-wrist-dot" data-wrist-dot style="left:'+dotX+'%;top:'+dotY+'%"></div></div><label>Twist (Z) <output data-preview-value="previewWristZ">'+(wristZ>0?'+':'')+wristZ+'°</output><input type="range" min="-180" max="180" step="2" data-preview="previewWristZ" value="'+wristZ+'"></label><button class="ac-secondary ac-wrist-reset" data-action="preview-wrist-reset">RESET WRIST</button></div><div class="ac-wrist-box"><div class="ac-wrist-head"><span>Thumb 360°</span><output data-preview-value="thumbEuler">X:'+thumbX+'° Y:'+thumbY+'° Z:'+thumbZ+'°</output></div><div class="ac-wrist-pad" data-thumb-pad title="Drag to rotate thumb 360°"><div class="ac-wrist-ring"></div><div class="ac-wrist-dot" data-thumb-dot style="left:'+tDotX+'%;top:'+tDotY+'%"></div></div><label>Twist (Z) <output data-preview-value="previewThumbZ">'+(thumbZ>0?'+':'')+thumbZ+'°</output><input type="range" min="-180" max="180" step="2" data-preview="previewThumbZ" value="'+thumbZ+'"></label><button class="ac-secondary ac-wrist-reset" data-action="preview-thumb-reset">RESET THUMB</button></div></div><button class="ac-secondary ac-wrist-reset" data-action="preview-fingers-reset">RESET FINGERS</button></div>';
 const racketPane='<div class="ac-studio-pane" data-studio-pane="racket"'+(lockerTab==='racket'?'':' hidden')+'><div class="ac-studio-cols"><div class="ac-wrist-box"><div class="ac-wrist-head"><span>Position (mm)</span><output data-preview-value="racketPos">X:'+racketX+' Y:'+racketY+' Z:'+racketZ+'</output></div><div class="ac-racket-dpad"><button class="ac-secondary" data-racket-nudge="0,3,0">↑ Up</button><button class="ac-secondary" data-racket-nudge="0,-3,0">↓ Down</button><button class="ac-secondary" data-racket-nudge="-3,0,0">← Left</button><button class="ac-secondary" data-racket-nudge="3,0,0">Right →</button><button class="ac-secondary" data-racket-nudge="0,0,-3">Z− Back</button><button class="ac-secondary" data-racket-nudge="0,0,3">Z+ Fwd</button></div><button class="ac-secondary ac-wrist-reset" data-action="preview-racket-reset">RESET RACKET</button></div><div class="ac-wrist-box"><div class="ac-wrist-head"><span>Racket 360°</span><output data-preview-value="racketEuler">X:'+racketRX+'° Y:'+racketRY+'° Z:'+racketRZ+'°</output></div><div class="ac-wrist-pad" data-racket-pad title="Drag to rotate racket 360°"><div class="ac-wrist-ring"></div><div class="ac-wrist-dot" data-racket-dot style="left:'+rDotX+'%;top:'+rDotY+'%"></div></div><label>Twist (Z) <output data-preview-value="previewRacketRZ">'+(racketRZ>0?'+':'')+racketRZ+'°</output><input type="range" min="-180" max="180" step="2" data-preview="previewRacketRZ" value="'+racketRZ+'"></label></div></div></div>';
 return '<div class="ac-preview-controls"><div class="ac-studio-top"><button class="ac-secondary'+(dragTarget==='racket'?' is-active':'')+'" data-action="toggle-drag-target">'+(dragTarget==='racket'?'✋ DRAG: RACKET':'🔄 DRAG: PLAYER')+'</button><button class="ac-secondary" data-action="preview-racket">'+(showRacket?'HIDE RACKET':'SHOW RACKET')+'</button><button class="ac-secondary" data-action="preview-reset">RESET VIEW</button></div><div class="ac-studio-tabs" role="tablist">'+tab('view','VIEW')+tab('grip','GRIP')+tab('racket','RACKET')+'</div>'+viewPane+gripPane+racketPane+'</div>';
}
const athleteModels=[['blender-male','Arjun · Male'],['blender-female','Kavya · Female'],['mixamo-pro-4k','Rohan · Pro'],['female-seg-mixamo-4k','Aanya · Pro'],['playermiii','Mii · Pro']];
function athleteModelSection(cap){
 if(!cap.has('athleteModel'))return '';
 const selected=arena.getAthleteModel?.()||'male';
 return '<h2 class="ac-subtitle">Athlete model</h2><div class="ac-item-grid" role="group" aria-label="Athlete model">'+athleteModels.map(([id,label])=>'<button class="ac-item '+(selected===id?'ac-equipped':'')+'" data-athlete-model="'+id+'" aria-pressed="'+(selected===id)+'"><strong>'+label+'</strong><small>'+(selected===id?'✓ SELECTED':'FREE')+'</small></button>').join('')+'</div>';
}
const gearCategories=[['shirt','Shirt'],['shorts','Bottoms'],['shoes','Shoes'],['racket','Racket']];
function gearShop(type,label,cap){
 const c=data.cosmetics;
 return '<h2 class="ac-subtitle">'+label+'</h2>'+(cap.has(type)?'':'<p class="ac-appearance-note">Not supported by this athlete or renderer. Your previous selection stays saved.</p>')+'<div class="ac-item-grid" role="group" aria-label="'+label+'">'+items.filter(i=>i.type===type).map(i=>{const owned=data.owned.includes(i.id),equipped=c[type]===i.color;return '<button class="ac-item '+(equipped?'ac-equipped':'')+'" data-item="'+i.id+'" aria-pressed="'+equipped+'" '+(cap.has(type)?'':'disabled')+'><span class="ac-swatch" style="background:'+i.color+'"></span><strong>'+i.name+'</strong><small>'+(equipped?'✓ EQUIPPED':owned?'EQUIP':'✦ '+i.price)+'</small></button>';}).join('')+'</div>';
}
function lockerTabs(){
 return '<div class="ac-locker-tabs" role="group" aria-label="Locker sections">'+[['athlete','Athlete'],['gear','Gear']].map(([id,label])=>'<button type="button" data-locker-section="'+id+'" aria-pressed="'+(lockerSection===id)+'" class="'+(lockerSection===id?'is-active':'')+'">'+label+'</button>').join('')+'</div>';
}
function gearPane(cap){
 const tabs='<div class="ac-gear-tabs" role="group" aria-label="Gear categories">'+gearCategories.map(([id,label])=>'<button type="button" data-gear-category="'+id+'" aria-pressed="'+(gearCategory===id)+'" class="'+(gearCategory===id?'is-active':'')+'">'+label+'</button>').join('')+'</div>';
 const part=(key)=>appearanceSection(key,cap);
 let content;
 if(gearCategory==='shirt')content=gearShop('shirtColor','Court shirts',cap);
 else if(gearCategory==='shorts')content=part('shortsColor')||'<p class="ac-appearance-note">This athlete does not support independent bottoms customization.</p>';
 else if(gearCategory==='shoes')content=gearShop('shoeColor','Court shoes',cap);
 else content=gearShop('racketColor','Racket frame',cap)+['racketGripColor','racketStringColor','racketShaftColor','racketAccentColor'].map(part).join('')+(!cap.has('racketGripColor')?'<p class="ac-appearance-note">Extra racket parts are available with compatible 3D athletes.</p>':'');
 return '<section class="ac-gear-panel" aria-label="Gear customization">'+tabs+'<div class="ac-card"><span class="ac-eyebrow">BUILD YOUR KIT</span><p>Mix and match each part separately. Equipment uses your earned coins; extra color choices are free. No gameplay boost.</p></div>'+content+'</section>';
}
function locker(){
 const cap=cosmeticCapabilities(),c=data.cosmetics,selectedModel=athleteModels.find(([id])=>id===arena.getAthleteModel?.())?.[1]||'Arena player';
 const originalKit='<div class="ac-locker-preview"><canvas class="ac-avatar ac-locker-avatar" data-avatar-preview width="480" height="660" aria-label="Current athlete kit"></canvas><i aria-hidden="true" style="--shirt:'+c.shirtColor+';--shoe:'+c.shoeColor+';--racket:'+c.racketColor+';--skin:'+(c.skinColor||'#d2a68b')+';--hair:'+(c.hairColor||'#26201d')+';--shorts:'+(c.shortsColor||'#192321')+'"><b></b><em></em><span></span></i><div class="ac-locker-detail"><span class="ac-eyebrow">'+(lockerSection==='gear'?'GEAR PREVIEW':'ATHLETE STUDIO')+'</span><h2>'+E(selectedModel)+'</h2><p>Inspect your kit in 360° · No gameplay boost</p>'+(lockerSection==='athlete'?previewControls(cap):'<p class="ac-gear-tip">'+(cap.has('previewOrbit')?'Drag to rotate your athlete. ':'')+'Gear choices update your preview and carry into your next match.</p>')+'</div></div>';
 const identity=['skinColor','hairColor'].map(key=>appearanceSection(key,cap)).join('');
 return '<div class="ac-heading"><span class="ac-eyebrow">ATHLETE CUSTOMIZATION</span><h1>Make your mark.</h1><p>Build your athlete and customize each piece of your gear.</p></div>'+lockerTabs()+originalKit+(lockerSection==='gear'?gearPane(cap):athleteModelSection(cap)+(identity?'<div class="ac-card"><span class="ac-eyebrow">FREE APPEARANCE</span><p>Identity colors change appearance only. Athlete proportions and gameplay remain the same.</p></div>'+identity:'<div class="ac-card"><p>Additional appearance controls become available when the renderer supports them.</p></div>'));
}
let previewFrame=0;
function scheduleAvatar(){if(!previewFrame)previewFrame=requestAnimationFrame(()=>{previewFrame=0;redrawAvatar();});}
function redrawAvatar(){
 const target=root?.querySelector('[data-avatar-preview]');
 if(target&&!root.hidden&&arena.drawAvatarPreview?.(target,view==='locker'?previewOptions(prefs):undefined))target.classList.add('ac-avatar-ready');
 const rival=root?.querySelector('[data-rival-preview]');if(rival&&!root.hidden&&arena.drawRivalPreview?.(rival,prefs.rivalProfile))rival.classList.add('ac-rival-preview-ready');
}

function sessionDate(at){const d=new Date(at);return typeof at==='string'&&Number.isFinite(d.getTime())?d.toLocaleDateString(undefined,{day:'numeric',month:'short',year:'numeric'}):'';}
function profile(){
 const h=filterHistory(data.history,prefs.historyFilter),winRate=data.wins+data.losses?Math.round(100*data.wins/(data.wins+data.losses)):0;
 const history=h.length?h.map(r=>'<div class="ac-history-row"><span class="ac-history-icon '+(r.won?'won':'')+'">'+(r.mode==='practice'?'◎':r.won?'W':'L')+'</span><div><strong>'+E(r.mode==='practice'?(drills.find(d=>d[0]===r.drill)?.[2]||'Training'):(r.source==='cup'?'Cup':'Quick')+' · '+r.mode)+'</strong><small>'+E(r.mode==='practice'?safeInt(r.returns)+' returns · best streak '+safeInt(r.bestStreak):r.opponent+' · '+(r.score||names[r.difficulty]||'Match'))+'</small>'+(sessionDate(r.at)?'<small class="ac-history-date">'+E(sessionDate(r.at))+'</small>':'')+'</div><div class="ac-earned">+'+safeInt(r.xp)+' XP<br><small>+'+safeInt(r.coins)+' ✦</small></div></div>').join(''):'<div class="ac-card"><p>No sessions in this filter. Choose All sessions or take the court.</p></div>';
 return '<div class="ac-heading"><span class="ac-eyebrow">LOCAL PLAYER RECORD</span><h1>Your rise.</h1><p>Your progress is saved on this browser unless you back it up.</p></div><div class="ac-card">'+statusCard()+cards()+'<div class="ac-profile-totals"><div><small>MATCHES</small><b>'+(data.wins+data.losses)+'</b></div><div><small>LOSSES</small><b>'+data.losses+'</b></div><div><small>WIN RATE</small><b>'+winRate+'%</b></div></div></div><div class="ac-card"><span class="ac-eyebrow">CLOUD LOCKER</span><h2>Save your progress</h2><p>Optional account · Keep playing as guest or transfer your local progress between devices.</p><button class="ac-secondary" data-action="cloud">MANAGE CLOUD BACKUP ↗</button><button class="ac-secondary" data-view="settings">DEVICE SETTINGS ↗</button></div><h2 class="ac-subtitle">Recent sessions</h2><div class="ac-card ac-history-filter">'+field('Filter sessions','historyFilter',[['all','All sessions'],['singles','Quick singles'],['doubles','Quick doubles'],['cup','Circuit cup'],['practice','Training']])+'<p>'+h.length+' of '+data.history.length+' stored sessions · up to 50 recent results</p></div><div class="ac-history">'+history+'</div>';
}
const audioCtor=()=>window.AudioContext||window.webkitAudioContext;
// Import only local original synthesis, with the same cache version as Career.
const careerScriptURL=document.currentScript?.src||location.href;
const impactURL=new URL('arena-impact-fx.mjs',careerScriptURL);
const careerVersion=new URL(careerScriptURL).searchParams.get('v');
const scoreSpeechURL=new URL('arena-score-speech.mjs',careerScriptURL);
const stadiumIntroURL=new URL('arena-intro-audio.mjs',careerScriptURL);
if(careerVersion){impactURL.searchParams.set('v',careerVersion);scoreSpeechURL.searchParams.set('v',careerVersion);stadiumIntroURL.searchParams.set('v',careerVersion);}
let impactFX=null,impactLoading=null;
function loadImpactFX(){
 if(!impactLoading)impactLoading=import(impactURL.href).then(m=>{impactFX=m;return m;}).catch(()=>null);
 return impactLoading;
}
let introAudioLoading=null,introSound=null,introSoundEpoch=0;
function loadIntroSound(){
 if(!introAudioLoading)introAudioLoading=import(stadiumIntroURL.href).then(m=>({m,announcer:m.loadIntroAnnouncer(careerVersion||'')})).catch(()=>null);
 return introAudioLoading;
}
function stopIntroSound(){introSoundEpoch++;introSound?.stop();introSound=null;}
function queueIntroSound(presentation){
 if(!soundEnabled()||presentation?.kind!=='intro'||!presentation.active)return;
 const matchId=presentation.matchId,epoch=introSoundEpoch,ctx=cueContext;
 if(!ctx)return; // Never create/resume an AudioContext from a presentation.
 Promise.all([audioReady||Promise.resolve(false),loadIntroSound()]).then(([,fx])=>{
  const lock=arena?.getBroadcastLock?.();
  if(!fx||epoch!==introSoundEpoch||ctx!==cueContext||ctx.state!=='running'||!soundEnabled()||lock?.kind!=='intro'||lock.id!==matchId)return;
  introSound=fx.m.startStadiumIntro(ctx,prefs.cueVolume,{output:courtBus?.output,announcer:fx.announcer,venue:arena?.getVenue?.()?.id});
 }).catch(()=>{});
}
let cueContext=null,courtBus=null,audioReady=null,audioEpoch=0,stopFootsteps=null,lastCue=0,lastDrillFaults=0,lastDrillReturns=0,lastPointScore=[0,0],lastPointGame=1;
const soundEnabled=()=>prefs.cueSound==='on'&&prefs.cueVolume>0&&!document.hidden;
const broadcastKind=()=>arena?.getBroadcastLock?.()?.kind??null;
const activeSound=()=>soundEnabled()&&!!pending&&!arena?.isPaused?.()&&!broadcastKind();
let speechFX=null,speechLoading=null,speaker=null,speakerContext=null,speakerLoading=null,scoreVoiceEpoch=0,scoreVoiceSequence=0,pointVoiceState={matchId:null,gameNumber:0,total:0},finalSpeechMatchId=null,finalSpeechRetained=false,finalSpeechPending=false;
function loadScoreSpeech(){
 if(!speechLoading)speechLoading=import(scoreSpeechURL.href).then(async m=>{speechFX=m;const bank=await m.loadScoreBank(careerVersion||'');return bank?{m,bank}:null;}).catch(()=>null);
 return speechLoading;
}
function prepareScoreSpeaker(ctx){
 if(!ctx||ctx.state!=='running')return Promise.resolve(null);
 if(speakerContext===ctx)return speakerLoading||Promise.resolve(speaker);
 speaker?.cancel();speaker=null;speakerContext=ctx;
 speakerLoading=loadScoreSpeech().then(async v=>{if(!v||ctx!==cueContext||ctx.state!=='running')return null;const next=await v.m.createScoreSpeaker(ctx,v.bank);if(ctx!==cueContext)return null;speaker=next;return next;}).catch(()=>null).then(ready=>{if(!ready&&speakerContext===ctx){speakerContext=null;speakerLoading=null;}return ready;});
 return speakerLoading;
}
function stopScoreSpeech(){scoreVoiceEpoch++;scoreVoiceSequence++;speaker?.cancel();finalSpeechMatchId=null;finalSpeechRetained=false;finalSpeechPending=false;}
function stopCourtAudio(preserveScore=false){
 audioEpoch++;stopIntroSound();courtBus?.stop();stopFootsteps?.();stopFootsteps=null;if(!preserveScore)stopScoreSpeech();
}
function noteScorePoint(r){
 if(speechFX)return speechFX.acceptScorePoint(pointVoiceState,r);
 // Module fetch may still be pending on a slow first load; maintain the
 // same monotonic match/game cursor even if that first call is silent.
 if(!r||typeof r.matchId!=='string'||r.matchId!==pointVoiceState.matchId||!Number.isInteger(r.gameNumber)||r.gameNumber<1||r.gameNumber>3||!Array.isArray(r.points)||r.points.length!==2||!r.points.every(p=>Number.isInteger(p)&&p>=0&&p<=30)||![0,1].includes(r.winner)||![0,1].includes(r.previousServer)||r.servingSide!==r.winner||r.points[r.winner]<1)return false;
 const total=r.points[0]+r.points[1];if(!total||r.gameNumber<pointVoiceState.gameNumber||r.gameNumber===pointVoiceState.gameNumber&&total<=pointVoiceState.total)return false;
 pointVoiceState.gameNumber=r.gameNumber;pointVoiceState.total=total;return true;
}
function queueScoreSpeech(r){
 const seq=++scoreVoiceSequence,epoch=scoreVoiceEpoch;speaker?.cancel();finalSpeechMatchId=null;finalSpeechPending=false;finalSpeechRetained=false;
 // A real point may start an automatic replay immediately. Keep this one
 // call through that presentation, but never initiate speech *from* replay.
 if(!soundEnabled()||!pending||(arena?.isPaused?.()&&broadcastKind()!=='replay'))return;
 if(r.matchComplete){finalSpeechMatchId=r.matchId;finalSpeechPending=true;}
 const ctx=cueContext,wait=audioReady||Promise.resolve(false);
 wait.then(()=>prepareScoreSpeaker(ctx)).then(ready=>{
  if(seq!==scoreVoiceSequence||epoch!==scoreVoiceEpoch||ctx!==cueContext)return;
  finalSpeechPending=false;
  if(!ready&&r.matchComplete&&finalSpeechRetained){playCue('end',false,true);return;}
  if(!ready||!soundEnabled()||(!pending&&!(r.matchComplete&&finalSpeechRetained))||(arena?.isPaused?.()&&broadcastKind()!=='replay'&&!finalSpeechRetained))return;
  const tokens=speechFX.scoreCallTokens(r);if(tokens.length)ready.speak(tokens,prefs.cueVolume,.13);
 }).catch(()=>{if(seq===scoreVoiceSequence&&epoch===scoreVoiceEpoch)finalSpeechPending=false;});
}
function syncCourtAudio(){
 if(!activeSound()||cueContext?.state!=='running'||!courtBus){stopFootsteps?.();stopFootsteps=null;courtBus?.ambience(false,0);return;}
 if(!stopFootsteps)stopFootsteps=arena.on('footstep',r=>playImpact('step',r))||null;
 courtBus.ambience(true,prefs.cueVolume,arena?.getVenue?.()?.id);
}
// Only real user gestures may instantiate or resume WebAudio. Match events
// merely schedule onto an already permitted context; background/tab switches
// never request playback or queue old effects.
function unlockAudio(event){
 if(!event?.isTrusted||!soundEnabled())return Promise.resolve(false);
 const Ctor=audioCtor();if(!Ctor)return Promise.resolve(false);
 try{
  if(!cueContext||cueContext.state==='closed'){cueContext=new Ctor();courtBus=null;}
  const ctx=cueContext,epoch=audioEpoch;
  const resume=ctx.state==='running'?Promise.resolve():ctx.resume();
  audioReady=Promise.all([resume,loadImpactFX()]).then(([,fx])=>{
   if(ctx!==cueContext||ctx.state!=='running'||!soundEnabled()||!fx)return false;
   courtBus??=fx.makeCourtAudioBus(ctx);prepareScoreSpeaker(ctx);
   if(epoch===audioEpoch)syncCourtAudio();return !!courtBus;
  }).catch(()=>false);
  return audioReady;
 }catch{return Promise.resolve(false);}
}
function playImpact(kind,r){
 if(!activeSound()||cueContext?.state!=='running'||!impactFX||!courtBus||(pendingMatchId&&r?.matchId&&r.matchId!==pendingMatchId))return false;
 const played=impactFX.scheduleImpact(cueContext,kind,r,prefs.cueVolume,courtBus);
 // Only a current, accepted local-player smash can invoke haptics. No
 // unsupported-browser errors, no opponent/partner/serve/replay vibration.
 if(played&&kind==='shot'&&r?.matchId===pendingMatchId&&navigator.userActivation?.hasBeenActive&&navigator.maxTouchPoints>0&&typeof navigator.vibrate==='function'){
  const duration=impactFX.smashHapticDuration(r);if(duration)try{navigator.vibrate(duration);}catch{}
 }
 return played;
}
async function playCue(kind,preview=false,result=false){
 const epoch=audioEpoch;if(!soundEnabled()||(!preview&&!result&&!activeSound())||!cueSpec(kind,prefs.cueVolume)||Date.now()-lastCue<40)return false;
 if(audioReady)await audioReady;
 if(epoch!==audioEpoch||!soundEnabled()||cueContext?.state!=='running'||!courtBus||(!preview&&!result&&!activeSound()))return false;
 try{
  const current=cueSpec(kind,prefs.cueVolume),osc=cueContext.createOscillator(),gain=cueContext.createGain(),t=cueContext.currentTime;
  osc.type='sine';osc.frequency.setValueAtTime(current.frequency,t);
  gain.gain.setValueAtTime(.0001,t);gain.gain.exponentialRampToValueAtTime(current.gain,t+.008);gain.gain.exponentialRampToValueAtTime(.0001,t+current.duration);
  osc.connect(gain);gain.connect(courtBus.output);let ended=false;
  const cleanup=()=>{if(ended)return;ended=true;try{osc.disconnect();gain.disconnect();}catch{}};
  osc.onended=cleanup;osc.start(t);osc.stop(t+current.duration+.01);lastCue=Date.now();
  courtBus.track({get ended(){return ended;},stop(){try{osc.stop(cueContext.currentTime);}catch{}cleanup();}});return true;
 }catch{return false;}
}
function gestureAudio(e){
 if(!e.isTrusted)return;
 const b=e.target?.closest?.('button'),startButton=b?.matches('[data-action="start"],[data-action="preview-cue"],[data-action="cup-match"],[data-drill],#start,#resume,#restart,#retry');
 if(startButton||pending&&!arena?.isPaused?.()&&(e.type==='keydown'||e.type==='pointerup'||e.type==='click')&&(!cueContext||cueContext.state!=='running'||!stopFootsteps))unlockAudio(e);
}
function syncAudioToggle(){const b=$('arena-audio-toggle');if(b){b.textContent='COURT AUDIO: '+(prefs.cueSound==='on'&&prefs.cueVolume?'ON':'OFF');b.setAttribute('aria-pressed',String(prefs.cueSound==='on'&&prefs.cueVolume>0));}}
function addAudioToggle(){const panel=$('pauseOverlay')?.querySelector('.panel');if(!panel||$('arena-audio-toggle')||!audioCtor())return;
 const b=document.createElement('button');b.id='arena-audio-toggle';b.className='secondary';b.type='button';b.setAttribute('aria-label','Toggle court audio');panel.append(b);syncAudioToggle();
 b.addEventListener('click',e=>{const on=prefs.cueSound==='on'&&prefs.cueVolume>0;prefs.cueSound=on?'off':'on';if(!on&&!prefs.cueVolume)prefs.cueVolume=50;persistDevicePrefs();syncAudioToggle();if(on)stopCourtAudio();else unlockAudio(e);});
}
function perfLabel(){
 const g=arena?.getGraphics?.(),fps=performanceText($('fps')?.textContent);
 return (fps===null?'Waiting for measured FPS':fps+' FPS')+(g&&typeof g.scale==='number'&&g.webgl?' · '+Math.round(g.scale*100)+'% CSS scale':'')+(g?.webgl===false?' · Compatibility graphics':g?.webgl===true?' · WebGL':'');
}
function clarityFeedback(){
 const g=arena?.getGraphics?.(),c=$('court'),rect=c?.getBoundingClientRect();
 const empty={buffer:'Waiting for renderer',target:'—',density:'—',limits:'—',scene:'—',detail:'Render clarity is not available yet.'};
 if(!g||!c||!rect)return empty;
 // Candidate renderer owns backing dimensions and native DPR; older builds fall
 // back to canvas/DOM measurements without inventing unsupported renderer limits.
 const positive=(v,fallback)=>Number.isFinite(v)&&v>0?v:fallback;
 const dpr=positive(g.nativeDpr,window.devicePixelRatio||1);
 const m=clarityMetrics({width:positive(g.backingWidth,c.width),height:positive(g.backingHeight,c.height),cssWidth:positive(g.cssWidth,rect.width),cssHeight:positive(g.cssHeight,rect.height),dpr});
 if(!m)return empty;
 const buffer=m.width+' × '+m.height+' px',target=m.nativeWidth+' × '+m.nativeHeight+' px';
 const scale=v=>Number.isFinite(v)&&v>0?Number(v.toFixed(2))+'×':null;
 const max=scale(g.maxScale),floor=scale(g.autoStartScale??g.clarityFloor),device=scale(dpr);
 const limits=g.webgl===false?'Not applicable (Lite)':[device+' display',max&&max+' High cap',floor&&floor+' Auto start'].filter(Boolean).join(' · ');
 const scene=g.webgl===false?'Lite / 2D':typeof g.detail==='string'&&g.detail?g.detail.replace(/[-_]/g,' '):'Not reported';
 return {buffer,target,density:m.percent+'% of display density',limits,scene,detail:g.webgl===false?'Lite uses simpler 2D graphics. 3D quality applies when full 3D is available.':m.native?'Court buffer meets display density (texture and motion quality may still differ).':'Court buffer is below display density, so fine details may appear softer. '+(g.mode==='high'?'High is active; the renderer may still limit resolution.':'Choose High / sharper for the renderer’s highest available detail.')};
}
function clarityPanel(){
 const c=clarityFeedback();
 return '<div class="ac-clarity"><dl><dt>Court render</dt><dd data-clarity="buffer">'+E(c.buffer)+'</dd><dt>Display target</dt><dd data-clarity="target">'+E(c.target)+'</dd><dt>Pixel density</dt><dd data-clarity="density">'+E(c.density)+'</dd><dt>CSS scale limits</dt><dd data-clarity="limits">'+E(c.limits)+'</dd><dt>Scene detail</dt><dd data-clarity="scene">'+E(c.scene)+'</dd></dl><p data-clarity="detail">'+E(c.detail)+'</p></div>';
}
let settingsTab='general';
function settings(){
 const g=arena?.getGraphics?.(),audioAvailable=!!audioCtor();
 const heading='<div class="ac-heading"><span class="ac-eyebrow">DEVICE PREFERENCES</span><h1>Settings.</h1><p>These choices stay on this device. Your match history and gear are unchanged.</p>'+(graphicsOverride?'<p>This link selects its 3D quality for this visit; other device preferences are unchanged.</p>':'')+'</div>';
 const tabs='<div class="ac-locker-tabs ac-settings-tabs" role="group" aria-label="Settings sections">'+[['general','General'],['sensitivity','Sensitivity']].map(([id,label])=>'<button type="button" data-settings-tab="'+id+'" aria-pressed="'+String(settingsTab===id)+'" class="'+(settingsTab===id?'is-active':'')+'">'+label+'</button>').join('')+'</div>';
 if(settingsTab==='sensitivity')return heading+tabs+'<div class="ac-card" data-arena-sensitivity-settings><h2>Swipe sensitivity</h2><p>Fine-tune distance, swipe speed, shot power and physical launch. Changes save automatically.</p></div>';
 return heading+tabs+'<div class="ac-card"><h2>Graphics &amp; performance</h2><div class="ac-perf"><output data-performance>'+E(perfLabel())+'</output><small>Current renderer sample, not a match or device benchmark.</small></div>'+clarityPanel()+'<div class="ac-grid">'+field('3D quality','graphics',[['auto','Auto / balanced · fixed per match'],['high','High / premium visuals'],['low','Low / performance']])+field('Default camera','camera',[['behind','Rear'],['action','Action · court follow'],['tv','Sideline'],['high','Overhead'],['free','Elevated diagonal']])+'</div><p>Graphics are selected before play and locked until the next match. Auto chooses a balanced starting quality; High prioritizes lighting, materials and clarity; Low reduces detail for performance. '+(g?.webgl===false?'Compatibility mode is active; your 3D preference is saved.':'Higher quality may reduce frame rate.')+'</p><button class="ac-secondary" data-action="'+(g?.webgl===false?'retry-3d':'use-lite')+'">'+(g?.webgl===false?'TRY FULL 3D':'USE COMPATIBILITY GRAPHICS')+' ↗</button></div><div class="ac-card"><h2>Controls</h2><div class="ac-grid">'+field('Quick Play footwork','footwork',[['manual','Manual'],['assist','Assisted']])+field('Training footwork','trainingFootwork',[['assist','Assisted'],['manual','Manual']])+field('Lunge &amp; Dive','reachAssist',[['auto','Automatic (with Auto Footwork)'],['manual','Manual Lunge & Dive']])+'</div><p>Assisted footwork helps reach the contact ring. On touch layouts, Lunge and Dive are hidden by default: automatic reach chooses a safe action with Auto Footwork enabled. Showing either control disables both automatic reach actions, but does not change Auto Footwork. This setting applies to your current Buttons/Swipe and screen orientation; choosing Manual shows both controls, choosing Automatic hides both. Desktop C/Z shortcuts remain available.</p><button class="ac-secondary" data-drill="tutorial">OPEN GUIDED LESSON ↗</button><details class="ac-help"><summary>Desktop keyboard &amp; mouse</summary><dl><dt>Move</dt><dd>W A S D or arrow keys</dd><dt>Shots</dt><dd>Hold/release K forehand, 6 backhand, Q drop, E net, F drive, 5 smash; J smart shot in Buttons mode only.</dd><dt>Mouse</dt><dd>Left/right click backhand/forehand; both buttons smash. Drag to look.</dd><dt>Footwork</dt><dd>Shift sprint, X split-step, C lunge, Z dive, Space jump or serve.</dd><dt>Camera / pause</dt><dd>G recenter, Esc pause.</dd></dl></details><details class="ac-help"><summary>Touch controls</summary><dl><dt>Move</dt><dd>Hold the left joystick; release to stop. Use the other thumb for shots.</dd><dt>Shots</dt><dd>Buttons: hold/release ATTACK, DEFEND or SMASH; the suitable stroke is chosen at contact. Swipe: use directional gestures to choose the shot manually.</dd><dt>Serve</dt><dd>Buttons: Short or Flick. Swipe: swipe freely; speed and length set serve depth, and angle steers within the diagonal service box.</dd><dt>Footwork</dt><dd>Sprint, split and jump; Lunge and Dive can be shown in Controls Customization for manual reach. The manual BH button is hidden by default; you can show it in Swipe controls. Customize the swipe trail’s color, opacity, width and visibility.</dd></dl></details></div><div class="ac-card"><h2>Court audio</h2><p>Original generated racket impacts, shoe plants and braking squeaks, shuttle landings, tired athlete breathing and heartbeat, recovery booster, stadium introduction applause and announcer, quiet arena ambience and local result cues. Sound starts only after you tap a control. No music.</p>'+(audioAvailable?'<div class="ac-grid">'+field('Sound','cueSound',[['on','On'],['off','Off']])+field('Volume','cueVolume',[0,25,50,75,100].map(v=>[v,v+'%']))+'</div><button class="ac-secondary" data-action="preview-cue" '+(prefs.cueSound==='on'&&prefs.cueVolume?'':'disabled')+'>TEST SOUND</button>':'<p>Sound cues are unavailable in this browser.</p>')+'</div><div class="ac-card"><h2>Match presentation</h2><div class="ac-grid">'+field('Player introduction','broadcastIntro',[['on','On · skippable'],['off','Off']])+field('Last-point replay button','broadcastReplay',[['on','Show between points'],['off','Hide on court']])+'</div><p>Replay is always manual. Show the last-point button only before the next serve; you can also review between points from Pause or after the match.</p></div><div class="ac-card"><h2>Language</h2><p>English is currently supported. Other languages are not available yet.</p></div><button class="ac-secondary" data-action="reset-prefs">RESET DEVICE PREFERENCES (KEEP PROGRESS)</button>';
}

function render(){
 if(!root)return;
 const focus=document.activeElement?.dataset;const scroll=root.querySelector('.ac-content')?.scrollTop||0;
 root.innerHTML='<div class="ac-shell" data-view-mode="'+E(view)+'"><header class="ac-header"><div class="ac-brand"><span class="ac-emblem" aria-hidden="true">◩</span><div>ONLYBADMINTON<small>ARENA / PLAY <span class="ac-release" aria-label="Game version '+E(arena?.releaseVersion||'')+'">V'+E(arena?.releaseVersion||document.documentElement?.dataset?.arenaRelease||'')+'</span></small></div></div><div class="ac-header-actions"><button class="ac-settings-button" data-view="settings" aria-label="Settings" '+(view==='settings'?'aria-current="page"':'')+'>⚙<span>Settings</span></button><div class="ac-wallet" aria-label="'+data.coins+' coins">✦ '+data.coins+'</div></div></header><nav class="ac-nav" aria-label="Arena menu">'+tabs.map(([id,name])=>'<button data-view="'+id+'" '+(view===id?'aria-current="page"':'')+'><span>'+glyphs[id]+'</span>'+name+'</button>').join('')+'</nav><main class="ac-content" aria-label="Arena '+E(view)+'">'+graphicsNotice()+(view==='home'?home():view==='online'?online():view==='practice'?practice():view==='cup'?cup():view==='locker'?locker():view==='settings'?settings():profile())+'</main><aside class="ac-side">'+statusCard()+(last?'<div class="ac-card"><span class="ac-eyebrow">LAST SESSION</span><h2>'+(last.mode==='practice'?'Training':last.won?'Victory':'Match complete')+'</h2><p>+'+last.xp+' XP · +'+last.coins+' coins</p></div>':'')+'<p class="ac-offline"><i></i> LOCAL PROGRESS<br>No online opponents in these modes.</p></aside><div class="ac-toast" role="status" aria-live="polite">'+E(toast)+'</div></div>';
 root.querySelector('.ac-content').scrollTop=scroll;
 const avatar=root.querySelector('[data-avatar-preview]');if(avatar&&!root.hidden)requestAnimationFrame(()=>{if(avatar.isConnected&&!root.hidden)redrawAvatar();});
 if(focus?.view)root.querySelector('[data-view="'+focus.view+'"]')?.focus({preventScroll:true});else if(focus?.action)root.querySelector('[data-action="'+focus.action+'"]')?.focus({preventScroll:true});else if(focus?.pref)root.querySelector('[data-pref="'+focus.pref+'"]')?.focus({preventScroll:true});else if(focus?.appearance)root.querySelector('[data-appearance="'+focus.appearance+'"][data-color="'+focus.color+'"]')?.focus({preventScroll:true});else if(focus?.item)root.querySelector('[data-item="'+focus.item+'"]')?.focus({preventScroll:true});
}
function settleStartup(){
 if(!document.body.classList.contains('arena-booting'))return;
 const status=arena?.getGraphics?.()?.modelStatus;
 if(status==='loading')return;
 if(status==='error'){window.ArenaBoot?.fail();return;}
 if(window.ArenaBoot)window.ArenaBoot.finish(status==='lite'?'lite':'ready');
 else document.body.classList.remove('arena-booting');
}
function show(){if(!root)return;root.hidden=false;render();$('setup')?.classList.add('hidden');settleStartup();}
function hide(){if(root)root.hidden=true;}
function start(settings){if(!arena||pending)return;
 const trainingReach=settings.mode==='practice'?({lungeNet:'lunge',diveNet:'dive'}[settings.drill]||null):null;
 window.ArenaTouchLayout?.setTrainingReach?.(trainingReach);
 settings={...settings,reachAssist:activeReachAssist(),graphicsTransient:!!graphicsOverride};pending=settings;pendingMatchId=null;drillProgress=0;setCosmetics();hide();try{const r=arena.startMatch(settings);if(r===false)throw new Error('Could not start');if(r?.catch)r.catch(()=>{pending=null;restoreTrainingInput();stopCourtAudio();show();notify('Could not start the match. Try again.');});}catch{pending=null;restoreTrainingInput();stopCourtAudio();show();notify('Could not start the match. Try again.');}}
function trainingSettings(id,{guided=id==='tutorial'}={}){return {...prefs,mode:'practice',footwork:guided?'manual':prefs.trainingFootwork,guided,drill:id,shotTraining:id!=='tutorial'&&id!=='defense',source:'training'};}
function configureTrainingInput(id){
 if(trickDrill(id)){if(arena?.getGraphics?.().webgl===false)return false;const m=window.ArenaSwipeMode;if(!m?.setTemporary('swipe'))return false;trainingInputOverride=true;}
 else if(trainingInputOverride){window.ArenaSwipeMode?.restorePreferred();trainingInputOverride=false;}
 return true;
}
function click(e){const b=e.target.closest('button');if(!b||b.disabled)return;toast='';
 if(b.dataset.pickMode&&['singles','doubles'].includes(b.dataset.pickMode)){prefs.mode=b.dataset.pickMode;persistDevicePrefs();render();root.querySelector('[data-pick-mode="'+b.dataset.pickMode+'"]')?.focus({preventScroll:true});return;}
 if(b.dataset.pickDiff!=null&&[0,1,2,3].includes(Number(b.dataset.pickDiff))){prefs.difficulty=Number(b.dataset.pickDiff);persistDevicePrefs();render();root.querySelector('[data-pick-diff="'+b.dataset.pickDiff+'"]')?.focus({preventScroll:true});return;}
 if(b.dataset.rivalProfile&&prefOptions.rivalProfile.includes(b.dataset.rivalProfile)){prefs.rivalProfile=b.dataset.rivalProfile;persistDevicePrefs();render();root.querySelector('[data-rival-profile="'+b.dataset.rivalProfile+'"]')?.focus({preventScroll:true});return;}
 if(b.dataset.settingsTab&&view==='settings'&&['general','sensitivity'].includes(b.dataset.settingsTab)){settingsTab=b.dataset.settingsTab;render();root.querySelector('[data-settings-tab='+settingsTab+']')?.focus({preventScroll:true});root.querySelector('.ac-content').scrollTop=0;root.scrollTop=0;return;}
 if(b.dataset.view){confirmWithdraw=false;view=b.dataset.view;if(view==='settings')settingsTab='general';render();root.querySelector('.ac-content').scrollTop=0;root.scrollTop=0;return;}
 if(b.dataset.lockerSection&&['athlete','gear'].includes(b.dataset.lockerSection)){lockerSection=b.dataset.lockerSection;if(lockerSection==='gear')dragTarget='player';render();root.querySelector('[data-locker-section="'+lockerSection+'"]')?.focus({preventScroll:true});return;}
 if(b.dataset.gearCategory&&gearCategories.some(([id])=>id===b.dataset.gearCategory)){gearCategory=b.dataset.gearCategory;render();root.querySelector('[data-gear-category="'+gearCategory+'"]')?.focus({preventScroll:true});return;}
 if(b.dataset.drill){const id=b.dataset.drill;if(!configureTrainingInput(id)){notify('Trick training requires full 3D.');return;}start(trainingSettings(id));return;}
 if(b.dataset.athleteModel){if(!cosmeticCapabilities().has('athleteModel'))return;Promise.resolve(arena.setAthleteModel?.(b.dataset.athleteModel)).then(ok=>notify(ok?'Athlete selected. No gameplay advantage.':'Athlete unavailable. Try again.'));return;}
 if(b.dataset.appearance){const key=b.dataset.appearance,value=b.dataset.color==='original'?null:b.dataset.color;if(!cosmeticCapabilities().has(key)||!chooseAppearance(data,key,value))return;persist();setCosmetics();notify('Appearance updated. No gameplay advantage.');return;}
 if(b.dataset.item){const item=items.find(i=>i.id===b.dataset.item);if(!item||!cosmeticCapabilities().has(item.type))return;const r=buy(data,b.dataset.item);if(r==='coins'){notify('Not enough coins. Play a match or claim your daily reward.');return;}persist();setCosmetics();notify('Gear equipped for your next match.');return;}
 if(b.dataset.studioTab){lockerTab=b.dataset.studioTab;for(const btn of root.querySelectorAll('[data-studio-tab]'))btn.classList.toggle('is-active',btn.dataset.studioTab===lockerTab);for(const pane of root.querySelectorAll('[data-studio-pane]'))pane.hidden=pane.dataset.studioPane!==lockerTab;return;}
 if(b.dataset.racketNudge){const [dx,dy,dz]=b.dataset.racketNudge.split(',').map(Number);const cl=n=>Math.max(-80,Math.min(80,Math.round(n)));prefs.previewRacketX=cl((prefs.previewRacketX||0)+dx);prefs.previewRacketY=cl((prefs.previewRacketY||0)+dy);prefs.previewRacketZ=cl((prefs.previewRacketZ||0)+dz);arena.setRacketOffset?.(prefs.previewRacketX,prefs.previewRacketY,prefs.previewRacketZ);const ro=root.querySelector('[data-preview-value="racketPos"]');if(ro)ro.textContent='X:'+prefs.previewRacketX+' Y:'+prefs.previewRacketY+' Z:'+prefs.previewRacketZ;persistDevicePrefs();scheduleAvatar();return;}
 switch(b.dataset.action){
 case 'use-lite':{if(view==='settings')try{sessionStorage.setItem(PREF_KEY+'.returnView','settings');}catch{}const u=new URL(location.href);u.searchParams.set('lite','1');location.href=u.toString();break;}
 case 'preview-cue':playCue('point',true).then(ok=>{if(root&&!root.hidden&&view==='settings')notify(ok?'Test cue played.':'Sound unavailable or blocked by the browser.');});break;
 case 'reset-prefs':stopCourtAudio();window.ArenaSwipeMode?.set('swipe');prefs=defaultPrefs();window.ArenaTouchLayout?.setReachAssist?.('auto',{all:true});arena.setAutoReach?.(true);savedGraphics=prefs.graphics;graphicsOverride=null;persistDevicePrefs();syncAudioToggle();arena.setGraphicsQuality?.(prefs.graphics);notify('Device preferences reset. Career progress kept.');break;
 case 'toggle-drag-target':dragTarget=dragTarget==='racket'?'player':'racket';{const av=root.querySelector('.ac-locker-avatar');if(av)av.classList.toggle('is-racket-mode',dragTarget==='racket');const btn=root.querySelector('[data-action="toggle-drag-target"]');if(btn){btn.classList.toggle('is-active',dragTarget==='racket');btn.textContent=dragTarget==='racket'?'✋ DRAG: RACKET':'🔄 DRAG: PLAYER';}}break;
 case 'preview-racket-reset':prefs.previewRacketX=0;prefs.previewRacketY=0;prefs.previewRacketZ=0;prefs.previewRacketRX=0;prefs.previewRacketRY=0;prefs.previewRacketRZ=0;arena.setRacketOffset?.(0,0,0);arena.setRacketEuler?.(0,0,0);persistDevicePrefs();render();break;
 case 'preview-knuckles-reset':prefs.previewKP=0;arena.setKnucklePalm?.(0);prefs.previewKX=0;prefs.previewKY=0;prefs.previewKZ=0;arena.setKnuckleEuler?.(0,0,0);persistDevicePrefs();render();break;
 case 'preview-fingers-reset':for(const d of ['Index','Middle','Ring','Pinky','Thumb']){prefs['previewF_'+d]=1;arena.setFingerScale?.(d,1);}prefs.previewPalmSpread=0;arena.setPalmSpread?.(0);prefs.previewThumbTip=0;arena.setThumbTipBend?.(0);persistDevicePrefs();render();break;
 case 'preview-wrist-reset':prefs.previewWrist=0;prefs.previewWristX=0;prefs.previewWristY=0;prefs.previewWristZ=0;arena.setWristEuler?.(0,0,0);persistDevicePrefs();render();break;
 case 'preview-thumb-reset':prefs.previewThumbX=0;prefs.previewThumbY=0;prefs.previewThumbZ=0;prefs.previewThumbTip=0;for(const tb of ['t1','t2','t3']){prefs['previewT_'+tb]=0;arena.setThumbBone?.(tb,0);}arena.setThumbTipBend?.(0);arena.setThumbEuler?.(0,0,0);persistDevicePrefs();render();break;
 case 'preview-racket':prefs.hideRacket=!prefs.hideRacket;persistDevicePrefs();render();break;
 case 'preview-reset':prefs.previewYaw=0;prefs.previewZoom=1;persistDevicePrefs();render();break;
 case 'retry-3d':{if(view==='settings')try{sessionStorage.setItem(PREF_KEY+'.returnView','settings');}catch{}const u=new URL(location.href);u.searchParams.delete('lite');location.href=u.toString();break;}
 case 'cloud':window.ArenaCloud?.open();break;
 case 'online-cup':window.ArenaCup?.open();break;
 case 'start':{const list=arena?.getRivalProfiles?.()||[];const rival=list.length?list[Math.floor(Math.random()*list.length)]:null;start({...prefs,source:'quick',rivalProfile:rival?.id||'balanced',...(rival&&rival.id!=='balanced'?{opponent:rival.name}:{})});break;}
 case 'online':window.ArenaMultiplayer?.open({...prefs});break;
 case 'claim':if(claim(data)){persist();notify('Daily reward: +30 coins and +10 XP!');}break;
 case 'cup-new':archiveCup(data);data.cup=newCup(prefs.difficulty,Math.random,{venue:prefs.cupVenue,class:prefs.cupClass});persist();render();break;
 case 'cup-reset':confirmWithdraw=true;render();root.querySelector('[data-action="cup-cancel"]')?.focus();break;
 case 'cup-cancel':confirmWithdraw=false;render();root.querySelector('[data-action="cup-reset"]')?.focus();break;
 case 'cup-confirm':if(confirmWithdraw&&data.cup?.status==='active'){confirmWithdraw=false;data.cup.status='out';data.cup.abandoned=true;archiveCup(data);persist();notify('Cup abandoned. You can enter a new one.');}break;
 case 'cup-match':if(data.cup?.status==='active'&&!confirmWithdraw){const c=data.cup,m=c.rounds[c.round].find(m=>m.a==='You'||m.b==='You');start({...prefs,mode:'singles',target:c.target||7,games:c.games||1,difficulty:Math.min(3,c.base+c.round),source:'cup',venue:c.venue,opponent:m.a==='You'?m.b:m.a});}break;
 }
}
function attach(){
 if(bound)return true;arena=window.Arena;if(!arena||typeof arena.startMatch!=='function'||typeof arena.on!=='function')return false;bound=true;arena.setAutoReach?.(activeReachAssist()==='auto');arena.setGraphicsQuality?.(prefs.graphics,{persist:!graphicsOverride});
 const css=document.createElement('link');css.rel='stylesheet';css.href=new URL('career.css?v=217',document.currentScript?.src||location.href).href;if(!document.querySelector('link[href*="career.css"]'))document.head.append(css);
 root=document.createElement('div');root.id='arena-career';root.hidden=true;root.setAttribute('aria-label','Arena career menu');document.body.append(root);root.addEventListener('click',click);root.addEventListener('input',e=>{const k=e.target.dataset.preview;if(!k||!cosmeticCapabilities().has('previewOrbit'))return;const isF=k.startsWith('previewF_'),isT=k.startsWith('previewT_');if(!isF&&!isT&&!['previewYaw','previewZoom','previewPanX','previewPanY','previewGrip','previewKP','previewThumbTip','previewPalmSpread','previewKX','previewKY','previewKZ','previewWristZ','previewThumbZ','previewRacketRZ'].includes(k))return;const v=Number(e.target.value);if(!Number.isFinite(v))return;if(k==='previewKP'){prefs[k]=Math.max(-90,Math.min(120,Math.round(v)));const o=root.querySelector('[data-preview-value="previewKP"]');if(o)o.textContent=(prefs[k]>0?'+':'')+prefs[k]+'°';arena.setKnucklePalm?.(prefs[k]);persistDevicePrefs();scheduleAvatar();return;}if(isT){const tk=k.slice(9);prefs[k]=Math.max(-90,Math.min(90,Math.round(v)));const o=root.querySelector('[data-preview-value="'+k+'"]');if(o)o.textContent=(prefs[k]>0?'+':'')+prefs[k]+'°';arena.setThumbBone?.(tk,prefs[k]);persistDevicePrefs();scheduleAvatar();return;}if(k==='previewThumbTip'){prefs[k]=Math.max(-90,Math.min(90,Math.round(v)));const o=root.querySelector('[data-preview-value="'+k+'"]');if(o)o.textContent=(prefs[k]>0?'+':'')+prefs[k]+'°';arena.setThumbTipBend?.(prefs[k]);persistDevicePrefs();scheduleAvatar();return;}if(k==='previewKX'||k==='previewKY'||k==='previewKZ'){prefs[k]=Math.max(-90,Math.min(90,Math.round(v)));const o=root.querySelector('[data-preview-value="'+k+'"]');if(o)o.textContent=(prefs[k]>0?'+':'')+prefs[k]+'°';arena.setKnuckleEuler?.(prefs.previewKX||0,prefs.previewKY||0,prefs.previewKZ||0);const ke=root.querySelector('[data-preview-value="knuckleEuler"]');if(ke)ke.textContent='X:'+(prefs.previewKX||0)+'° Y:'+(prefs.previewKY||0)+'° Z:'+(prefs.previewKZ||0)+'°';persistDevicePrefs();scheduleAvatar();return;}if(isF){const d=k.slice(9);prefs[k]=Math.max(0,Math.min(1.8,v));const o=root.querySelector('[data-preview-value="'+k+'"]');if(o)o.textContent=Math.round(prefs[k]*100)+'%';arena.setFingerScale?.(d,prefs[k]);persistDevicePrefs();scheduleAvatar();return;}if(k==='previewPalmSpread'){prefs[k]=Math.max(-1,Math.min(1,v));const o=root.querySelector('[data-preview-value="'+k+'"]');if(o)o.textContent=(prefs[k]>0?'+':'')+Math.round(prefs[k]*100)+'%';arena.setPalmSpread?.(prefs[k]);persistDevicePrefs();scheduleAvatar();return;}prefs[k]=k==='previewYaw'||k==='previewWristZ'||k==='previewThumbZ'||k==='previewRacketRZ'?Math.max(-180,Math.min(180,v)):k==='previewPanX'?Math.max(-.8,Math.min(.8,v)):k==='previewPanY'?Math.max(-.9,Math.min(.9,v)):k==='previewGrip'?Math.max(0,Math.min(1.5,v)):Math.max(.8,Math.min(3,v));const output=root.querySelector('[data-preview-value="'+k+'"]');if(output)output.textContent=k==='previewYaw'?prefs[k]+'°':k==='previewWristZ'||k==='previewThumbZ'||k==='previewRacketRZ'?(prefs[k]>0?'+':'')+prefs[k]+'°':(k==='previewPanX'||k==='previewPanY')?(prefs[k]>=0?'+':'')+Math.round(prefs[k]*100):Math.round(prefs[k]*100)+'%';if(k==='previewGrip')arena.setFingerCurl?.(prefs[k]);if(k==='previewWristZ'){arena.setWristEuler?.(prefs.previewWristX||0,prefs.previewWristY||0,prefs.previewWristZ||0);const eo=root.querySelector('[data-preview-value="wristEuler"]');if(eo)eo.textContent='X:'+Math.round(prefs.previewWristX||0)+'° Y:'+Math.round(prefs.previewWristY||0)+'° Z:'+Math.round(prefs.previewWristZ||0)+'°';}if(k==='previewThumbZ'){arena.setThumbEuler?.(prefs.previewThumbX||0,prefs.previewThumbY||0,prefs.previewThumbZ||0);const to=root.querySelector('[data-preview-value="thumbEuler"]');if(to)to.textContent='X:'+Math.round(prefs.previewThumbX||0)+'° Y:'+Math.round(prefs.previewThumbY||0)+'° Z:'+Math.round(prefs.previewThumbZ||0)+'°';}if(k==='previewRacketRZ'){arena.setRacketEuler?.(prefs.previewRacketRX||0,prefs.previewRacketRY||0,prefs.previewRacketRZ||0);const ro=root.querySelector('[data-preview-value="racketEuler"]');if(ro)ro.textContent='X:'+Math.round(prefs.previewRacketRX||0)+'° Y:'+Math.round(prefs.previewRacketRY||0)+'° Z:'+Math.round(prefs.previewRacketRZ||0)+'°';}persistDevicePrefs();scheduleAvatar();});
 {let drag=null;const applyPad=e=>{if(!drag)return;const dx=e.clientX-drag.sx,dy=e.clientY-drag.sy;if(drag.kind==='knuckle'){const ky=Math.max(-90,Math.min(90,Math.round(drag.oy+dx*0.9))),kx=Math.max(-90,Math.min(90,Math.round(drag.ox+dy*0.9)));prefs.previewKX=kx;prefs.previewKY=ky;arena.setKnuckleEuler?.(kx,ky,prefs.previewKZ||0);const dot=root.querySelector('[data-knuckle-dot]');if(dot){dot.style.left=(50+(ky/90)*44)+'%';dot.style.top=(50+(kx/90)*44)+'%';}const ix=root.querySelector('[data-preview="previewKX"]'),ox=root.querySelector('[data-preview-value="previewKX"]');if(ix)ix.value=kx;if(ox)ox.textContent=(kx>0?'+':'')+kx+'°';const iy=root.querySelector('[data-preview="previewKY"]'),oy=root.querySelector('[data-preview-value="previewKY"]');if(iy)iy.value=ky;if(oy)oy.textContent=(ky>0?'+':'')+ky+'°';const ke=root.querySelector('[data-preview-value="knuckleEuler"]');if(ke)ke.textContent='X:'+kx+'° Y:'+ky+'° Z:'+Math.round(prefs.previewKZ||0)+'°';scheduleAvatar();return;}if(drag.kind==='racketMove'){const cl=n=>Math.max(-80,Math.min(80,Math.round(n)));const rx=cl(drag.ox+dx*0.6),ry=cl(drag.oy-dy*0.6);prefs.previewRacketX=rx;prefs.previewRacketY=ry;arena.setRacketOffset?.(rx,ry,prefs.previewRacketZ||0);const rp=root.querySelector('[data-preview-value="racketPos"]');if(rp)rp.textContent='X:'+rx+' Y:'+ry+' Z:'+Math.round(prefs.previewRacketZ||0);scheduleAvatar();return;}if(drag.kind==='avatar'){if(drag.pan){const px=Math.max(-.8,Math.min(.8,+(drag.ox-dx*0.004).toFixed(2)));const py=Math.max(-.9,Math.min(.9,+(drag.oy+dy*0.004).toFixed(2)));prefs.previewPanX=px;prefs.previewPanY=py;const ix=root.querySelector('[data-preview="previewPanX"]'),ox=root.querySelector('[data-preview-value="previewPanX"]');if(ix)ix.value=px;if(ox)ox.textContent=(px>=0?'+':'')+Math.round(px*100);const iy=root.querySelector('[data-preview="previewPanY"]'),oy=root.querySelector('[data-preview-value="previewPanY"]');if(iy)iy.value=py;if(oy)oy.textContent=(py>=0?'+':'')+Math.round(py*100);}else{const yaw=Math.max(-180,Math.min(180,Math.round(drag.oy+dx*0.9)));const py=Math.max(-.9,Math.min(.9,+(drag.ox+dy*0.003).toFixed(2)));prefs.previewYaw=yaw;prefs.previewPanY=py;const iw=root.querySelector('[data-preview="previewYaw"]'),ow=root.querySelector('[data-preview-value="previewYaw"]');if(iw)iw.value=yaw;if(ow)ow.textContent=yaw+'°';const iy=root.querySelector('[data-preview="previewPanY"]'),oy=root.querySelector('[data-preview-value="previewPanY"]');if(iy)iy.value=py;if(oy)oy.textContent=(py>=0?'+':'')+Math.round(py*100);}scheduleAvatar();return;}const y=Math.max(-180,Math.min(180,Math.round(drag.oy+dx*1.4)));const x=Math.max(-180,Math.min(180,Math.round(drag.ox+dy*1.4)));if(drag.kind==='wrist'){prefs.previewWristX=x;prefs.previewWristY=y;prefs.previewWrist=x;arena.setWristEuler?.(x,y,prefs.previewWristZ||0);const dot=root.querySelector('[data-wrist-dot]');if(dot){dot.style.left=(50+(y/180)*44)+'%';dot.style.top=(50+(x/180)*44)+'%';}const eo=root.querySelector('[data-preview-value="wristEuler"]');if(eo)eo.textContent='X:'+x+'° Y:'+y+'° Z:'+Math.round(prefs.previewWristZ||0)+'°';}else if(drag.kind==='racket'){prefs.previewRacketRX=x;prefs.previewRacketRY=y;arena.setRacketEuler?.(x,y,prefs.previewRacketRZ||0);const dot=root.querySelector('[data-racket-dot]');if(dot){dot.style.left=(50+(y/180)*44)+'%';dot.style.top=(50+(x/180)*44)+'%';}const ro=root.querySelector('[data-preview-value="racketEuler"]');if(ro)ro.textContent='X:'+x+'° Y:'+y+'° Z:'+Math.round(prefs.previewRacketRZ||0)+'°';}else{prefs.previewThumbX=x;prefs.previewThumbY=y;arena.setThumbEuler?.(x,y,prefs.previewThumbZ||0);const dot=root.querySelector('[data-thumb-dot]');if(dot){dot.style.left=(50+(y/180)*44)+'%';dot.style.top=(50+(x/180)*44)+'%';}const to=root.querySelector('[data-preview-value="thumbEuler"]');if(to)to.textContent='X:'+x+'° Y:'+y+'° Z:'+Math.round(prefs.previewThumbZ||0)+'°';}scheduleAvatar();};root.addEventListener('pointerdown',e=>{const kpad=e.target.closest?.('[data-knuckle-pad]'),wpad=e.target.closest?.('[data-wrist-pad]'),tpad=e.target.closest?.('[data-thumb-pad]'),rpad=e.target.closest?.('[data-racket-pad]'),apad=e.target.closest?.('.ac-locker-avatar'),pad=kpad||wpad||tpad||rpad||apad;if(!pad||!cosmeticCapabilities().has('previewOrbit'))return;e.preventDefault();pad.setPointerCapture?.(e.pointerId);pad.classList.add('is-dragging');const wantRacket=Boolean(apad)&&(dragTarget==='racket'||e.altKey);const kind=kpad?'knuckle':wpad?'wrist':tpad?'thumb':rpad?'racket':wantRacket?(e.button===2||e.shiftKey?'racket':'racketMove'):'avatar';if(kind==='racketMove'||kind==='racket')window.__arenaFreeRacketDrag=true;const pan=kind==='avatar'&&(e.button===2||e.shiftKey);drag={pad,kind,pan,id:e.pointerId,sx:e.clientX,sy:e.clientY,ox:kind==='knuckle'?(prefs.previewKX||0):kind==='wrist'?(prefs.previewWristX||0):kind==='thumb'?(prefs.previewThumbX||0):kind==='racket'?(prefs.previewRacketRX||0):kind==='racketMove'?(prefs.previewRacketX||0):pan?(prefs.previewPanX||0):(prefs.previewPanY||0),oy:kind==='knuckle'?(prefs.previewKY||0):kind==='wrist'?(prefs.previewWristY||0):kind==='thumb'?(prefs.previewThumbY||0):kind==='racket'?(prefs.previewRacketRY||0):kind==='racketMove'?(prefs.previewRacketY||0):pan?(prefs.previewPanY||0):(prefs.previewYaw||0)};});root.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id)applyPad(e);});const endDrag=e=>{if(!drag||e.pointerId!==drag.id)return;window.__arenaFreeRacketDrag=false;drag.pad.classList.remove('is-dragging');drag=null;persistDevicePrefs();scheduleAvatar();};root.addEventListener('pointerup',endDrag);root.addEventListener('pointercancel',endDrag);root.addEventListener('contextmenu',e=>{if(e.target.closest?.('.ac-locker-avatar'))e.preventDefault();});root.addEventListener('wheel',e=>{if(!e.target.closest?.('.ac-locker-avatar')||!cosmeticCapabilities().has('previewOrbit'))return;e.preventDefault();const z=Math.max(.8,Math.min(3,+((prefs.previewZoom||1)-e.deltaY*0.0015).toFixed(2)));prefs.previewZoom=z;const iz=root.querySelector('[data-preview="previewZoom"]'),oz=root.querySelector('[data-preview-value="previewZoom"]');if(iz)iz.value=z;if(oz)oz.textContent=Math.round(z*100)+'%';persistDevicePrefs();scheduleAvatar();},{passive:false});}
 window.addEventListener('arena-reach-layout-change',()=>{const value=activeReachAssist();if(arena.getAutoReach?.()!==(value==='auto'))arena.setAutoReach?.(value==='auto');const select=root.querySelector('[data-pref=reachAssist]');if(select)select.value=value;});
 root.addEventListener('change',e=>{const key=e.target.dataset.pref;if(key in prefs){const value=['difficulty','target','games','cueVolume'].includes(key)?Number(e.target.value):e.target.value;if(!prefOptions[key]?.includes(value))return;if(key==='reachAssist'&&window.ArenaTouchLayout?.getReachAssist?.()!=null){window.ArenaTouchLayout.setReachAssist(value);}else{prefs[key]=value;if(key==='reachAssist')arena.setAutoReach?.(value==='auto');}if(key==='graphics'){savedGraphics=value;graphicsOverride=null;}persistDevicePrefs();if(key==='cueSound'||key==='cueVolume'){stopCourtAudio();syncAudioToggle();if(soundEnabled()){loadImpactFX();loadScoreSpeech();loadIntroSound();}}if(key==='graphics')arena.setGraphicsQuality?.(prefs.graphics);if(key==='historyFilter'||view==='settings')render();}});setCosmetics();
 function finish(r){if(!pending)return;const result={...(r||arena.getStats?.()||{})};if(pendingMatchId&&result.matchId&&pendingMatchId!==result.matchId)return;const settings=pending;pending=null;pendingMatchId=null;lastCompletedSettings=settings.mode==='practice'?null:settings;if(settings.source==='cup'&&$('retry'))$('retry').textContent='RETURN TO CIRCUIT';if(settings.mode==='practice'){result.returns=Math.max(drillProgress,normalize(result,settings).returns);}last=reward(data,result,settings);persist();view=settings.source==='cup'?'cup':settings.source==='training'?'practice':'home';toast='Session saved · +'+last.xp+' XP · +'+last.coins+' coins';render();}
 const trainingHeader=$('trainingCoach')?.firstElementChild,trainingPicker=document.createElement('select');trainingPicker.id='trainingDrillSelect';trainingPicker.setAttribute('aria-label','Training drill');trainingPicker.setAttribute('title','Switch training drill');trainingPicker.className='training-drill-select';
 if(trainingHeader){const coach=$('trainingCoach'),score=document.querySelector('.scoreboard'),stage=$('stage');const placeTrainingCoach=()=>{if(coach.hidden||!score||!stage)return;coach.style.removeProperty('top');const c=coach.getBoundingClientRect(),s=score.getBoundingClientRect(),r=stage.getBoundingClientRect();if(s.width&&s.height&&getComputedStyle(score).visibility!=='hidden'&&c.left<s.right+5&&c.right>s.left-5&&c.top<s.bottom+5&&c.bottom>s.top-5)coach.style.top=Math.min(r.height-c.height-5,s.bottom-r.top+6)+'px';};if(typeof ResizeObserver==='function'){const ro=new ResizeObserver(placeTrainingCoach);for(const e of [coach,score,stage])if(e)ro.observe(e);}if(score&&typeof MutationObserver==='function')new MutationObserver(placeTrainingCoach).observe(score,{attributes:true,attributeFilter:['style','class','hidden']});for(const [id,,title] of drills){const option=document.createElement('option');option.value=id;option.textContent=id==='tutorial'?'Free return practice':title;trainingPicker.append(option);}trainingHeader.prepend(trainingPicker);const syncTrainingPicker=()=>{const current=arena.getStats?.(),graphics=arena.getGraphics?.();if(current?.mode==='practice')trainingPicker.value=current.drill||'tutorial';for(const opt of trainingPicker.options)opt.disabled=trickDrill(opt.value)&&graphics?.webgl===false;placeTrainingCoach();};for(const event of ['matchStart','modelReady','menu'])arena.on(event,syncTrainingPicker);syncTrainingPicker();
 trainingPicker.addEventListener('change',()=>{const id=trainingPicker.value,current=arena.getStats?.(),graphics=arena.getGraphics?.();
  if(!current||current.mode!=='practice'||!['ready','flight','point'].includes(current.phase)||current.drill===id||!drills.some(d=>d[0]===id)||arena.getTutorial?.()||arena.isPaused?.()||arena.getBroadcastLock?.()||arena.getRuntimeStatus?.().webglContextLost||['loading','error'].includes(graphics?.modelStatus)||!configureTrainingInput(id)){syncTrainingPicker();return;}
  // Save earned returns/faults under the old drill's match ID exactly once.
  // Empty sessions are discarded, just as leaving the practice menu.
  if(pending?.mode==='practice'&&(drillProgress>0||safeInt(current.drillFaults)>0||safeInt(current.practiceReturns)>0))finish({...current,returns:Math.max(drillProgress,safeInt(current.practiceReturns))});
  pending=null;pendingMatchId=null;stopCourtAudio();
  start(trainingSettings(id,{guided:false}));syncTrainingPicker();
 });
 }
 if(prefs.cueSound==='on'){loadImpactFX();loadScoreSpeech();loadIntroSound();}
 for(const type of ['click','pointerup','keydown'])document.addEventListener(type,gestureAudio,true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCourtAudio();});addAudioToggle();
 arena.on('modelReady',()=>{setCosmetics();render();settleStartup();});arena.on('mixamoGrip',()=>scheduleAvatar());
 arena.on('matchStart',r=>{drillProgress=0;lastDrillFaults=lastDrillReturns=0;lastPointScore=[0,0];lastPointGame=1;pendingMatchId=pending?r?.matchId??null:null;stopScoreSpeech();pointVoiceState={matchId:pendingMatchId,gameNumber:0,total:0};if(pending){syncCourtAudio();playCue('start');}if($('retry'))$('retry').textContent='PLAY AGAIN';hide();});
 arena.on('venuePreference',r=>{if(prefOptions.stadium.includes(r?.id)){prefs.stadium=r.id;if(pending&&['quick','training'].includes(pending.source))pending.stadium=r.id;persistDevicePrefs();}});
 arena.on('venueChanged',()=>syncCourtAudio());
 arena.on('shot',r=>playImpact('shot',r));
 arena.on('shuttleLand',r=>playImpact('land',r));
 arena.on('breath',r=>playImpact('breath',r));
 arena.on('booster',r=>playImpact('booster',r));
 arena.on('pause',r=>{if(r?.paused)stopCourtAudio();else syncCourtAudio();});
 arena.on('presentation',r=>{if(r?.active){stopCourtAudio(r.kind==='replay');if(r.kind==='intro')queueIntroSound(r);}else{stopIntroSound();syncCourtAudio();}});
 arena.on('point',r=>{if(!pending||pending.mode==='practice'||(pendingMatchId&&r?.matchId&&r.matchId!==pendingMatchId)||!noteScorePoint(r))return;
  if(r?.gameNumber!==lastPointGame){lastPointGame=r?.gameNumber;lastPointScore=[0,0];}
  const score=Array.isArray(r?.points)?r.points:null;playCue(score&&score[1]>lastPointScore[1]?'fault':'point');if(score)lastPointScore=score.slice();queueScoreSpeech(r);});
 arena.on('matchEnd',r=>{if(pending&&(!pendingMatchId||!r?.matchId||r.matchId===pendingMatchId)){const keep=finalSpeechMatchId===r?.matchId&&(finalSpeechPending||!!speaker?.active());finalSpeechRetained=keep;stopCourtAudio(keep);if(!keep)playCue('end',false,true);}finish(r);});
 arena.on('drillUpdate',r=>{if(pending?.mode!=='practice'||(pendingMatchId&&r?.matchId&&pendingMatchId!==r.matchId))return;const returns=typeof r==='number'?safeInt(r):normalize(r||{},pending).returns,faults=safeInt(r?.drillFaults);if(returns>lastDrillReturns)playCue('point');else if(faults>lastDrillFaults)playCue('fault');lastDrillReturns=Math.max(lastDrillReturns,returns);lastDrillFaults=Math.max(lastDrillFaults,faults);drillProgress=Math.max(drillProgress,returns);});
 // Capture the actual result/pause buttons before the core's generic begin() handler.
 // The Cup must return to the bracket instead of replaying an already credited round.
 document.addEventListener('click',e=>{
  const id=e.target.closest('button')?.id;
  if(id==='retry'&&lastCompletedSettings&&!pending){
   e.preventDefault();e.stopImmediatePropagation();const settings=lastCompletedSettings;lastCompletedSettings=null;
   if(settings.source==='cup')arena.openMenu();else start({...settings,broadcastIntro:'off'});
  }else if(id==='restart'&&pending){
   e.preventDefault();e.stopImmediatePropagation();const settings=pending;pending=null;start({...settings,broadcastIntro:'off'});
  }
 },true);
 arena.on('menu',r=>{restoreTrainingInput();stopCourtAudio();if(pending?.mode==='practice'&&(drillProgress>0||safeInt(r?.drillFaults)>0))finish({...r,returns:Math.max(drillProgress,safeInt(r?.practiceReturns))});pending=null;pendingMatchId=null;lastCompletedSettings=null;confirmWithdraw=false;show();});setInterval(()=>{if(view==='settings'&&!root.hidden){const o=root.querySelector('[data-performance]');if(o){const label=perfLabel();if(o.textContent!==label)o.textContent=label;}const c=clarityFeedback();for(const [key,value] of Object.entries(c)){const el=root.querySelector('[data-clarity='+key+']');if(el&&el.textContent!==value)el.textContent=value;}}},1000);window.ArenaCareer={show,hide,getState:()=>JSON.parse(JSON.stringify(data)),replaceState,previousBackup,version:1};if(!arena.getStats||arena.getStats()?.phase==='menu')show();else{hide();settleStartup();}return true;
}
function init(){if(attach())return;const wait=setInterval(()=>{if(attach())clearInterval(wait);},100);setTimeout(()=>clearInterval(wait),30000);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
