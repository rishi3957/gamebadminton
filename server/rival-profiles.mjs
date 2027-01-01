// Fictional competitors, original visual identities and tactical coefficients.
// Difficulty still determines base skill. Profiles adjust relative decisions,
// not rules, reach, hit timing, score probabilities or guaranteed winners.
const profiles=[
 {id:'balanced',name:'Arena Rival',nation:'International',flag:'INT',style:'All-rounder',summary:'Adaptive mix of pace, placement and recovery.',accent:'#74c3a9',skin:'#b7825d',hair:'#232b37',jersey:'#167c7c',weights:{},pace:1,reaction:1,recovery:3.55},
 {id:'arjun',name:'Arjun Rao',nation:'India',flag:'IND',style:'Power attacker',summary:'Overhead pressure, steep smashes and quick follow-up drives.',accent:'#ffc47d',skin:'#a96c48',hair:'#252127',jersey:'#d06928',weights:{smash:2.1,drive:.75,drop:-.2,clear:-.5},pace:.93,reaction:.98,recovery:3.38},
 {id:'ren',name:'Ren Aoki',nation:'Japan',flag:'JPN',style:'Rally architect',summary:'Deceptive drops, deep clears and patient changes of pace.',accent:'#b6c9ff',skin:'#dfb28e',hair:'#181e28',jersey:'#4056b1',weights:{clear:1.45,drop:1.30,smash:-.7,drive:-.15},pace:1.09,reaction:.98,recovery:3.55},
 {id:'dimas',name:'Dimas Pratama',nation:'Indonesia',flag:'INA',style:'Net artist',summary:'Tight net returns, soft angles and sudden pushes into space.',accent:'#76f0d1',skin:'#b47a50',hair:'#30232b',jersey:'#16836b',weights:{net:2.0,drop:1.1,drive:.25,clear:-.5},pace:1.025,reaction:.9,recovery:3.05},
 {id:'minjun',name:'Min-jun Park',nation:'South Korea',flag:'KOR',style:'Fast counterattacker',summary:'Flat drives, fast counters and early defensive interception.',accent:'#eca3fb',skin:'#d3a481',hair:'#1b2333',jersey:'#83499d',weights:{drive:2.0,smash:.55,drop:-.25,clear:-.15},pace:.91,reaction:.86,recovery:3.42},
 {id:'mira',name:'Mira Hansen',nation:'Denmark',flag:'DEN',style:'Defensive specialist',summary:'Deep lifts, composed blocks and sharp counterattacks under pressure.',accent:'#f6a7a1',skin:'#e6b698',hair:'#795640',jersey:'#9b3747',weights:{clear:1.55,net:.75,drop:.2,smash:-.5},pace:1.05,reaction:.88,recovery:3.85},
];
export const RIVAL_PROFILES=Object.freeze(profiles.map(p=>Object.freeze({...p,weights:Object.freeze(p.weights)})));
export const rivalProfile=id=>RIVAL_PROFILES.find(p=>p.id===id)||RIVAL_PROFILES[0];
export function rivalShotBias(p,{shot,height,depth,pressure=false,nearest=0,repeat=0}={}){
 if(!p||p.id==='balanced')return 0;
 const w=p.weights[shot]||0;
 // Use available geometry and real incoming pressure, not a fixed sequence.
 const conditional=p.id==='arjun'&&shot==='smash'&&height>2.1?.3:p.id==='mira'&&pressure&&['clear','net'].includes(shot)?.50:p.id==='minjun'&&pressure&&shot==='drive'?.5:p.id==='dimas'&&depth<2.3&&shot==='net'?.35:0;
 return (w+conditional)*(nearest>.5?1:.8)-Math.min(4,repeat)*.27*Math.max(.50,w);
}
export function rivalShotTime(p,shot,duration){
 if(!p||p.id==='balanced'||shot==='net'||shot==='drop')return duration;
 if(shot==='smash'||shot==='drive')return duration*p.pace;
 return duration*(p.id==='ren'||p.id==='mira'?1.05:1);
}
export function rivalReaction(p,base,repeated=0){return p&&p.id!=='balanced'?base*p.reaction*(1-Math.min(3,repeated)*.035):base;}
