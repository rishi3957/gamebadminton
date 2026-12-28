/* Original badminton-specific visual stroke choreography. All values are
 * authored, illustrative player-local targets, not a commercial game's
 * motion data or measured player/physics parameters. No Three.js required.
 * +X racket side, +Y up, -Z toward net. Only render poses are returned.
 * Court-space shuttle/contact, input timing, root motion and feet remain the
 * authoritative game's responsibility. The impact seed supports exact IK. */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const DEFAULT={hand:[.30,1.12,-.39],tip:[.43,1.69,-.58],off:[-.40,1.10,-.22],twist:0,lean:.23};
const FIELDS=['hand','tip','off','hip','elbow'];
const SCALARS=['twist','lean','roll','hipLead','tilt'];
const make=(hand,tip,off,twist,lean,roll=0,hip=[0,0,0],hipLead=0,tilt=0,elbow=[.65,.10,-.14])=>({hand,tip,off,twist,lean,roll,hip,hipLead,tilt,elbow});
const copy=p=>make(...FIELDS.slice(0,3).map(k=>[...(p?.[k]??DEFAULT[k])]),p?.twist??0,p?.lean??.23,p?.roll??0,[...(p?.hip??[0,0,0])],p?.hipLead??0,p?.tilt??0,[...(p?.elbow??[.65,.10,-.14])]);
// Key poses: loaded, arm-leading/racket-lagging, impact seed, accelerated
// follow-through, checked finish. Preparation is shared for overhead clear
// and drop until the late release so the drop is not prematurely telegraphed.
const ohLoad=make([.36,1.53,.15],[.49,2.04,.43],[-.28,1.53,-.33],.72,-.08,-.72,[.055,-.025,.035],.05,-.10,[.83,.55,.12]);
const ohLag=make([.40,1.76,-.02],[.45,1.55,.55],[-.27,1.53,-.30],.43,-.04,-.94,[.025,.016,.01],-.22,-.16,[.80,.55,.02]);
const ohImpact=make([.32,1.78,-.28],[.34,2.33,-.52],[-.36,1.11,-.22],-.10,.02,.35,[0,.042,-.042],-.16,.08,[.52,.30,.16]);
const bhLoad=make([-.10,1.50,.08],[-.48,1.95,.32],[-.43,1.16,.02],-.63,-.02,.78,[-.05,-.02,.035],-.04,.10,[-.50,.47,-.32]);
const bhLag=make([-.26,1.68,-.07],[-.52,1.46,.48],[-.39,1.14,.04],-.42,-.04,.95,[-.03,.01,.012],.20,.14,[-.36,.48,-.15]);
const netLoad=make([.29,1.07,-.30],[.43,1.32,-.80],[-.39,1.02,.04],.11,.24,-.12,[.015,-.025,-.025],-.015,-.07,[.57,-.55,-.10]);
const serveLoad=make([.24,.99,-.31],[.10,1.15,-.81],[-.10,1.24,-.31],.20,.08,-.20,[.019,-.015,.023],.015,.03,[.43,-.62,.16]);
const P=(window,load,lag,impact,carry,finish)=>({window,load,lag,impact,carry,finish});
const profiles={
 clear:P(.62,ohLoad,ohLag,ohImpact,
  make([.17,1.58,-.50],[-.13,1.94,-.92],[-.40,1.05,.04],-.38,.12,1.02,[-.02,.015,-.045],-.035,.12,[.45,.05,-.42]),
  make([-.18,1.18,-.37],[-.53,1.32,-.81],[-.37,.98,.06],-.41,.18,1.20,[-.03,-.012,-.04],.08,.13,[.22,-.35,-.51])),
 smash:P(.59,ohLoad,ohLag,
  make([.37,1.79,-.34],[.40,2.25,-.73],[-.38,1.09,-.15],-.18,.10,.49,[.015,.046,-.065],-.16,.13,[.56,.30,-.24]),
  make([.03,1.36,-.52],[-.30,1.16,-.97],[-.35,.94,.08],-.52,.31,1.25,[-.015,-.005,-.075],.02,.18,[.39,-.10,-.48]),
  make([-.31,.99,-.29],[-.53,.58,-.67],[-.36,.94,.04],-.52,.38,1.40,[-.035,-.042,-.05],.13,.21,[.05,-.48,-.35])),
 jumpSmash:P(.64,ohLoad,ohLag,
  make([.39,1.82,-.34],[.43,2.28,-.74],[-.39,1.10,-.12],-.22,.09,.52,[.015,.045,-.07],-.17,.14,[.54,.30,-.26]),
  make([-.01,1.38,-.52],[-.34,1.16,-.97],[-.34,.96,.08],-.55,.31,1.30,[-.02,-.01,-.08],.02,.19,[.35,-.09,-.48]),
  make([-.34,.98,-.30],[-.54,.57,-.68],[-.40,.94,.07],-.56,.39,1.46,[-.036,-.044,-.05],.14,.22,[.05,-.48,-.40])),
 drop:P(.62,ohLoad,ohLag,
  make([.31,1.77,-.27],[.34,2.31,-.52],[-.36,1.11,-.23],-.06,.03,.29,[.005,.038,-.038],-.14,.07,[.53,.29,.10]),
  make([.29,1.58,-.43],[.16,1.81,-.96],[-.39,1.09,.00],-.15,.15,.52,[.001,.01,-.047],.02,.06,[.57,.00,-.18]),
  make([.18,1.39,-.43],[.05,1.48,-1.00],[-.37,1.05,.01],-.20,.19,.55,[-.008,-.004,-.035],.04,.04,[.42,-.21,-.31])),
 backhandSmash:P(.58,bhLoad,bhLag,
  make([-.27,1.69,-.27],[-.57,2.12,-.53],[-.38,1.10,.05],.15,.04,-.52,[-.02,.035,-.035],.14,-.10,[-.31,.34,-.16]),
  make([.15,1.45,-.49],[.47,1.50,-.98],[-.42,1.02,.07],.39,.23,-1.04,[.017,.0,-.04],-.02,-.13,[.27,.01,-.35]),
  make([.43,1.19,-.27],[.72,.87,-.64],[-.40,.99,.03],.41,.28,-1.26,[.036,-.03,-.025],-.09,-.14,[.57,-.30,-.18])),
 backhandDrop:P(.56,bhLoad,bhLag,
  make([-.25,1.67,-.26],[-.54,2.13,-.51],[-.40,1.10,.04],.10,.05,-.32,[-.02,.03,-.03],.11,-.07,[-.33,.33,-.17]),
  make([-.09,1.52,-.44],[.06,1.69,-1.00],[-.41,1.05,.02],.15,.15,-.55,[-.008,.005,-.028],-.02,-.06,[.13,-.08,-.34]),
  make([.04,1.37,-.45],[.28,1.46,-.98],[-.40,1.03,.03],.21,.19,-.60,[.008,-.006,-.022],-.05,-.07,[.33,-.19,-.29])),
 forehand:P(.44,
  make([.42,1.31,.15],[.93,1.25,.44],[-.40,1.27,-.19],.52,.06,-.67,[.045,-.02,.015],.04,-.11,[.73,.03,.19]),
  make([.43,1.40,-.05],[.87,1.35,.35],[-.39,1.19,-.18],.27,.06,-.85,[.027,.006,-.012],-.16,-.06,[.73,.13,.14]),
  make([.40,1.50,-.31],[.48,1.63,-.88],[-.37,1.15,-.16],-.12,.12,.32,[.008,.023,-.048],-.10,.08,[.68,.15,-.15]),
  make([.20,1.56,-.46],[-.16,1.72,-.91],[-.40,1.05,.03],-.35,.17,.86,[-.01,.01,-.042],.04,.09,[.45,.05,-.38]),
  make([-.17,1.51,-.38],[-.55,1.63,-.80],[-.37,1.01,.05],-.42,.20,1.04,[-.029,-.015,-.03],.10,.11,[.18,-.02,-.39])),
 backhand:P(.41,
  make([-.09,1.33,.07],[-.62,1.37,.33],[-.41,1.10,.05],-.47,.10,.68,[-.039,-.022,.019],-.03,.08,[-.36,.0,-.31]),
  make([-.27,1.39,-.06],[-.72,1.32,.33],[-.39,1.13,.06],-.24,.12,.87,[-.024,.0,-.004],.13,.04,[-.44,.06,-.26]),
  make([-.42,1.43,-.31],[-.55,1.52,-.88],[-.41,1.09,.06],.10,.16,-.31,[-.021,.016,-.04],.085,-.06,[-.38,.0,-.18]),
  make([-.02,1.47,-.47],[.30,1.52,-.96],[-.42,1.02,.05],.28,.20,-.76,[.004,.004,-.032],-.03,-.08,[.28,-.05,-.31]),
  make([.34,1.40,-.35],[.73,1.49,-.80],[-.39,1.02,.02],.33,.20,-.94,[.028,-.013,-.02],-.08,-.08,[.58,-.08,-.10])),
 drive:P(.30,
  make([.36,1.36,-.03],[.80,1.51,.31],[-.37,1.20,-.20],.29,.11,-.43,[.027,-.015,.005],.04,-.05,[.64,.05,.08]),
  make([.40,1.42,-.16],[.68,1.41,.36],[-.37,1.17,-.17],.16,.11,-.57,[.015,0,-.014],-.08,-.04,[.68,.10,.04]),
  make([.37,1.43,-.36],[.40,1.48,-.94],[-.36,1.14,-.15],-.09,.17,.35,[.005,.008,-.04],-.06,.04,[.59,.08,-.18]),
  make([.22,1.40,-.50],[.02,1.48,-1.03],[-.39,1.08,.00],-.19,.18,.69,[0,0,-.035],.02,.05,[.45,-.03,-.27]),
  make([.02,1.36,-.37],[-.37,1.40,-.79],[-.37,1.04,.03],-.24,.20,.71,[-.012,-.008,-.02],.04,.06,[.30,-.08,-.25])),
 net:P(.28,netLoad,
  make([.32,1.10,-.40],[.39,1.35,-.92],[-.41,1.02,.02],.07,.26,-.17,[.012,-.032,-.035],-.05,-.07,[.58,-.53,-.13]),
  make([.34,1.13,-.49],[.43,1.33,-1.02],[-.44,1.02,.05],.02,.27,.15,[.008,-.036,-.06],-.03,-.07,[.54,-.49,-.18]),
  make([.32,1.16,-.51],[.36,1.42,-1.03],[-.43,1.01,.05],-.01,.28,.28,[0,-.031,-.06],0,-.06,[.48,-.48,-.19]),
  make([.30,1.13,-.45],[.36,1.43,-.94],[-.42,1.04,.05],-.01,.25,.22,[0,-.021,-.036],0,-.05,[.48,-.42,-.13])),
 lungeNet:P(.29,
  make([.31,1.00,-.37],[.41,1.22,-.89],[-.47,.99,.09],.15,.32,-.17,[.012,-.033,-.03],-.02,-.08,[.58,-.64,-.08]),
  make([.33,1.04,-.45],[.36,1.25,-.99],[-.47,.99,.10],.08,.35,-.20,[.008,-.041,-.045],-.04,-.10,[.55,-.60,-.15]),
  make([.36,1.05,-.54],[.42,1.24,-1.09],[-.47,.98,.12],.02,.36,.16,[.004,-.046,-.075],-.03,-.09,[.53,-.57,-.19]),
  make([.34,1.08,-.57],[.40,1.32,-1.10],[-.46,.98,.10],-.02,.37,.32,[0,-.042,-.065],0,-.07,[.45,-.55,-.20]),
  make([.32,1.04,-.48],[.39,1.32,-.99],[-.43,1.03,.07],-.01,.29,.24,[0,-.025,-.04],0,-.05,[.48,-.43,-.14])),
 diveNet:P(.31,
  make([.34,.79,-.45],[.41,1.02,-.95],[-.47,.80,.16],.18,.38,-.16,[.012,-.04,-.04],-.02,-.10,[.62,-.62,-.16]),
  make([.35,.83,-.51],[.42,1.06,-1.03],[-.47,.80,.16],.08,.41,-.15,[.008,-.046,-.05],-.03,-.10,[.61,-.58,-.20]),
  make([.37,.85,-.59],[.43,1.02,-1.14],[-.45,.82,.16],.03,.42,.18,[.005,-.05,-.08],-.02,-.10,[.55,-.55,-.23]),
  make([.36,.89,-.61],[.39,1.15,-1.13],[-.45,.86,.14],-.02,.43,.26,[0,-.04,-.069],0,-.08,[.49,-.52,-.23]),
  make([.31,.90,-.52],[.37,1.20,-1.01],[-.43,.90,.11],0,.36,.23,[0,-.027,-.043],0,-.07,[.48,-.46,-.16])),
 shortServe:P(.40,serveLoad,
  make([.24,.99,-.27],[.07,1.09,-.82],[-.09,1.24,-.31],.22,.08,-.37,[.023,-.016,.016],-.03,.03,[.42,-.66,.08]),
  make([.24,1.01,-.38],[.09,1.16,-.93],[-.12,1.24,-.28],.06,.09,.21,[.012,-.006,-.026],-.02,.03,[.38,-.64,-.05]),
  make([.23,1.11,-.42],[.10,1.28,-.97],[-.27,1.06,-.13],.02,.13,.36,[.007,-.008,-.03],0,.01,[.40,-.52,-.13]),
  make([.24,1.13,-.40],[.12,1.37,-.93],[-.38,1.05,-.08],0,.16,.34,[0,-.01,-.015],0,0,[.42,-.40,-.09])),
 flickServe:P(.42,serveLoad,
  make([.26,.99,-.24],[.11,1.02,-.80],[-.10,1.24,-.30],.29,.08,-.54,[.029,-.02,.023],-.05,.04,[.45,-.64,.13]),
  make([.26,1.01,-.38],[.10,1.17,-.93],[-.13,1.24,-.28],.03,.08,.55,[.017,.004,-.027],-.03,.035,[.42,-.60,-.11]),
  make([.26,1.28,-.43],[.12,1.71,-.79],[-.29,1.10,-.12],-.16,.12,.88,[.006,.013,-.041],0,.04,[.50,-.25,-.15]),
  make([.25,1.39,-.33],[.12,1.93,-.53],[-.37,1.06,-.06],-.17,.15,.73,[0,-.001,-.02],.02,.03,[.53,-.10,-.10]))
};
export const badmintonStrokeNames=Object.freeze(Object.keys(profiles));
export function strokePreparationWindow(type){return (profiles[type]??profiles.clear).window;}
export function strokeBasePose(p){return copy(p);}
export function blendStrokePose(a,b,t){a=copy(a);b=copy(b);t=clamp(Number.isFinite(t)?t:0,0,1);if(t===0)return a;if(t===1)return b;const da=racketDir(a),db=racketDir(b),dir=slerpDir(da,db,t),l=length(da)+(length(db)-length(da))*t;for(const k of FIELDS){if(k!=="tip")a[k]=a[k].map((n,i)=>n+(b[k][i]-n)*t);}a.tip=a.hand.map((n,i)=>n+dir[i]*l);for(const k of SCALARS)a[k]+=(b[k]-a[k])*t;return a;}
// Shape-preserving cubic interpolation. A local turning point zeroes its
// derivative; a directional run retains velocity across intermediate keys.
// This avoids a series of eased stops (and overshoot beyond authored bounds).
function slope(a,b){return a*b<=0?0:2*a*b/(a+b);}
function cubic(xs,ys,t){let i=0;while(i+1<xs.length-1&&t>xs[i+1])i++;const h=xs[i+1]-xs[i],u=clamp((t-xs[i])/h,0,1),u2=u*u,u3=u2*u,d=(ys[i+1]-ys[i])/h;const m0=i===0?0:slope((ys[i]-ys[i-1])/(xs[i]-xs[i-1]),d),m1=i+1===xs.length-1?0:slope(d,(ys[i+2]-ys[i+1])/(xs[i+2]-xs[i+1]));const v=(2*u3-3*u2+1)*ys[i]+(u3-2*u2+u)*h*m0+(-2*u3+3*u2)*ys[i+1]+(u3-u2)*h*m1;return clamp(v,Math.min(ys[i],ys[i+1]),Math.max(ys[i],ys[i+1]));}
const length=a=>Math.hypot(...a),unit=a=>{const n=length(a);return n>1e-6?a.map(x=>x/n):[0,1,0];},dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0);
const racketDir=p=>p.tip.map((x,i)=>x-p.hand[i]);
function slerpDir(a,b,t){const u=unit(a),v=unit(b),cos=clamp(dot(u,v),-1,1);if(cos>.9995)return unit(u.map((x,i)=>x+(v[i]-x)*t));
 if(cos<-.9995){let axis=Math.abs(u[1])<.9?[0,1,0]:[1,0,0];const n=unit(axis.map((x,i)=>x-dot(axis,u)*u[i]));return u.map((x,i)=>x*Math.cos(Math.PI*t)+n[i]*Math.sin(Math.PI*t));}
 const k=Math.acos(cos),den=Math.sin(k);return u.map((x,i)=>x*Math.sin((1-t)*k)/den+v[i]*Math.sin(t*k)/den);}
function interpolate(keys,poses,t){const o={};for(const k of FIELDS){if(k==='tip')continue;o[k]=[0,1,2].map(i=>cubic(keys,poses.map(p=>p[k][i]),t));}for(const k of SCALARS)o[k]=cubic(keys,poses.map(p=>p[k]),t);
 // Interpolate racket orientation and length rather than the two absolute
 // endpoints. A head-lag-to-release arc cannot collapse through the wrist.
 let i=0;while(i+1<keys.length-1&&t>keys[i+1])i++;let u=clamp((t-keys[i])/(keys[i+1]-keys[i]),0,1);u=u*u*(3-2*u);
 const dirs=poses.map(racketDir),dir=slerpDir(dirs[i],dirs[i+1],u),l=cubic(keys,dirs.map(length),t);o.tip=o.hand.map((x,j)=>x+dir[j]*l);return o;}
const compact=new Set(['drive','net','lungeNet','diveNet','shortServe','flickServe']);
// phase='prep': motion from ready to plausible impact seed. The actual
// shuttle contact may be anywhere within the legal reach; contact solver wins.
// phase='post': starts at exact captured impact (when supplied) and recovers
// to ready stance. It never drags the wrist toward the old world contact.
// phase='dry': visual-only missed swing; same prep/release curve compressed.
export function sampleBadmintonStroke({type='clear',phase='prep',t=0,base=DEFAULT,impact=null}={}){
 const s=profiles[type]??profiles.clear,neutral=copy(base),hit=impact?copy(impact):copy(s.impact);t=clamp(Number.isFinite(t)?t:0,0,1);
 if(phase==='dry'){const split=compact.has(type)?.39:.43;return sampleBadmintonStroke({type,phase:t<split?'prep':'post',t:t<split?t/split:(t-split)/(1-split),base:neutral,impact});}
 if(phase==='prep'){
  if(t===0)return neutral;if(t===1)return copy(s.impact);
  const short=compact.has(type),keys=short?[0,.39,.69,1]:[0,.51,.79,1];
  return interpolate(keys,[neutral,s.load,s.lag,s.impact],t);
 }
 if(phase==='post'){
  if(t===0)return hit;if(t===1)return neutral;
  const short=compact.has(type),keys=short?[0,.15,.33,.69,1]:[0,.19,.41,.74,1];
  // Mid recovery still retains racket-forward readiness and torso balance.
  const recovery=blendStrokePose(s.finish,neutral,.72);
  return interpolate(keys,[hit,s.carry,s.finish,recovery,neutral],t);
 }
 return neutral;
}

// Only the forehand overhead family can use NTHU's markerless overhead
// estimates; the researchers did not label smash/clear/drop individually.
// Preserve authored stroke differences, exact contact endpoints and all
// planted foot/authoritative physics constraints. Transfer only bounded
// curvature in wrists, counterbalance and torso from a selected real clip.
export const isForehandOverhead=type=>['clear','drop','smash','jumpSmash'].includes(type);
export const recordedOverheadNames=Object.freeze(['overheadControl','overheadFast','overheadLongPrep','overheadHighReach','overheadCompact']);
const bounded=(v,limit)=>limit*Math.tanh(v/limit);
function frameAt(clip,index){const f=clip?.frames;if(!Array.isArray(f)||f.length<3)return null;const s=clamp(index,0,f.length-1),i=Math.floor(s),j=Math.min(i+1,f.length-1),k=s-i;if(!f[i]?.slice(0,15).every(Number.isFinite)||f[i].length<15||!f[j]?.slice(0,15).every(Number.isFinite)||f[j].length<15)return null;return f[i].map((n,c)=>n+(f[j][c]-n)*k);}
export function blendRecordedOverhead(pose,clip,phase,t,gain=1){
 const o=copy(pose);if(!clip?.phaseLabels?.ready||!clip.phaseLabels.backswing||!clip.phaseLabels.hit||!clip.frames?.length||!Number.isFinite(t)||t<=0||t>=1||!['prep','post'].includes(phase))return o;
 if(!Number.isFinite(gain))return o;gain=clamp(gain,0,1);
 const ready=clip.phaseLabels.ready.clipFrame,back=clip.phaseLabels.backswing.clipFrame,contact=clip.phaseLabels.hit.clipFrame,last=clip.frames.length-1;
 if(![ready,back,contact,last].every(Number.isFinite)||!(ready>=0&&back>ready&&contact>back&&last>contact))return o;
 const start=phase==='prep'?ready:contact,end=phase==='prep'?contact:last;
 // Align source labels, rather than treating source frame zero as ready.
 // The accelerated release maps from source backswing (.51 authored) to hit.
 const src=phase==='prep'?cubic([0,.51,1],[ready,back,contact],t):start+(end-start)*t;
 const a=frameAt(clip,start),b=frameAt(clip,end),p=frameAt(clip,src);if(!a||!b||!p)return o;
 const s=(src-start)/(end-start),d=p.map((x,i)=>x-(a[i]+(b[i]-a[i])*s));
 const wrist=[.10,.075,.095],off=[.10,.065,.10];
 for(let i=0;i<3;i++){
  const shift=bounded(d[6+i]*.56*gain,wrist[i]);o.hand[i]+=shift;o.tip[i]+=shift;
  o.off[i]+=bounded(d[9+i]*.45*gain,off[i]);
 }
 o.twist+=bounded(d[13]*.52*gain,.12);o.lean+=bounded(d[14]*.40*gain,.065);
 o.hip[1]=clamp(o.hip[1]+bounded(d[12]*.46*gain,.012),-.060,.060);
 return o;
}
