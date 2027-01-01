// The HUD and stadium board use the same read-only snapshot of official
// points. The renderer never advances the match or awards a point.
export const LIVE_CAMERA_LABELS=Object.freeze({action:'Action',behind:'Rear',free:'Diagonal',tv:'Sideline',high:'Overhead'});
export const LIVE_CAMERA_ORDER=Object.freeze(['action','behind','free','tv','high']);
export function matchPressure({points,gamesWon,target,games,mode,isGameWon}){
 if(mode==='practice'||!Array.isArray(points)||!Array.isArray(gamesWon)||typeof isGameWon!=='function')return {label:'',side:null};
 const needed=Math.floor(games/2)+1;
 const champion=gamesWon.findIndex(x=>x>=needed);
 if(champion>=0)return {label:'MATCH COMPLETE',side:champion};
 if(points.some((_,side)=>isGameWon(points,side,target)))return {label:'GAME COMPLETE',side:points.findIndex((_,side)=>isGameWon(points,side,target))};
 const contenders=[0,1].filter(side=>{const next=points.slice();next[side]++;return isGameWon(next,side,target);});
 const matchContenders=contenders.filter(side=>gamesWon[side]+1>=needed);
 if(matchContenders.length)return {label:'MATCH POINT',side:matchContenders.length===1?matchContenders[0]:null};
 if(contenders.length)return {label:'GAME POINT',side:contenders.length===1?contenders[0]:null};
 if(points[0]===points[1]&&points[0]>=target-1)return {label:'DEUCE',side:null};
 return {label:'',side:null};
}
export function boardScoreModel({points,gamesWon,target,games,mode,isGameWon,labels,server,gameNumber,venue,rally=0,topSmash=0,practiceReturns=0,practiceFeeds=0}){
 const pressure=matchPressure({points,gamesWon,target,games,mode,isGameWon});
 return {
  venue:String(venue||'Centre Court').toUpperCase(),game:gameNumber,
  names:mode==='practice'?['RETURNS','FEEDS']:labels.map(x=>String(x).toUpperCase()),
  points:mode==='practice'?[practiceReturns,practiceFeeds]:points.slice(),
  gamesWon:gamesWon.slice(),games,target,server:mode==='practice'?null:server,
  rally,topSmash:Math.round(topSmash),...pressure
 };
}
export function paintBroadcastBoard(c,b,accent='#b8f677'){
 const g=c.createLinearGradient(0,0,768,216);g.addColorStop(0,'#142e42');g.addColorStop(.6,'#091b2a');g.addColorStop(1,'#132d40');c.fillStyle=g;c.fillRect(0,0,768,216);c.fillStyle=accent;c.fillRect(0,0,768,5);c.textBaseline='alphabetic';c.textAlign='center';
 c.fillStyle='#b8d8e5';c.font='800 20px Arial';c.fillText(b.venue+'  /  GAME '+b.game,384,28,730);
 c.fillStyle='#132c40';c.fillRect(18,42,358,122);c.fillRect(392,42,358,122);c.fillStyle='#345268';c.fillRect(382,42,4,122);
 for(let side=0;side<2;side++){
  const x=side?571:197,color=side?'#f6ad91':'#bff781';c.fillStyle=color;c.font='800 22px Arial';c.fillText((b.server===side?'● ':'')+b.names[side],x,69,342);
  c.fillStyle='#f7fbff';c.font='900 82px Arial';c.fillText(b.points[side],x,147);
  if(b.games>1){c.fillStyle=color;c.font='700 17px Arial';c.fillText('GAMES '+b.gamesWon[side],x+116,149);}
 }
 c.fillStyle=b.label&&b.label!=='DEUCE'?'#604019':'#17364a';c.fillRect(18,175,732,31);
 c.fillStyle=b.label?'#ffdf99':'#d6efe9';c.font='800 19px Arial';
 const message=b.label?b.label+(b.side!=null?' · '+b.names[b.side]:''):'TO '+b.target+'  ·  RALLY '+b.rally+(b.topSmash?'  ·  TOP SMASH '+b.topSmash+' KM/H':'');
 c.fillText(message,384,197,710);
}
const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
export function endReactionEnvelope(pointTimer,{reduced=false}={}){
 if(reduced||!Number.isFinite(pointTimer))return 0;
 const t=Math.max(0,Math.min(1.6,1.6-pointTimer));
 return smooth(t/.40)*(1-.18*smooth((t-1.0)/.6));
}
