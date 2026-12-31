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
const copy=p=>Object.assign(make(...FIELDS.slice(0,3).map(k=>[...(p?.[k]??DEFAULT[k])]),p?.twist??0,p?.lean??.23,p?.roll??0,[...(p?.hip??[0,0,0])],p?.hipLead??0,p?.tilt??0,[...(p?.elbow??[.65,.10,-.14])]),Number.isFinite(p?.hipTwist)?{hipTwist:p.hipTwist}:{});
// Key poses: loaded, arm-leading/racket-lagging, impact seed, accelerated
// follow-through, checked finish. Preparation is shared for overhead clear
// and drop until the late release so the drop is not prematurely telegraphed.
// Racket is taken behind the shoulder before the true backscratch.
const ohLoad=make([.36,1.53,.15],[.49,1.57,.71],[-.23,1.83,-.29],.87,-.11,-.72,[.055,-.025,.035],.05,-.10,[.83,.55,.12]);
const ohScratch=make([.40,1.70,.075],[.46,1.17,.36],[-.22,1.85,-.31],.69,-.12,-.88,[.039,.002,.024],-.145,-.13,[.81,.68,.09]);
const ohLag=make([.40,1.76,-.02],[.45,1.55,.55],[-.22,1.77,-.33],.48,-.04,-.94,[.025,.016,.01],-.22,-.16,[.80,.55,.02]);
const ohImpact=make([.32,1.78,-.28],[.34,2.33,-.52],[-.44,1.08,.08],-.10,.02,.35,[0,.042,-.042],-.16,.08,[.52,.30,.16]);
const jumpLoad=make([.39,1.58,.18],[.54,1.61,.75],[-.23,1.91,-.33],.98,-.16,-.75,[.060,-.032,.041],.10,-.13,[.87,.59,.12]);
const jumpLag=make([.43,1.79,-.02],[.46,1.55,.55],[-.25,1.84,-.32],.55,-.08,-1.01,[.028,.020,.013],-.22,-.17,[.84,.61,.01]);
const bhLoad=make([-.10,1.50,.08],[-.48,1.95,.32],[-.43,1.16,.02],-.63,-.02,.78,[-.05,-.02,.035],-.04,.10,[-.50,.47,-.32]);
const bhLag=make([-.26,1.68,-.07],[-.52,1.46,.48],[-.39,1.14,.04],-.42,-.04,.95,[-.03,.01,.012],.20,.14,[-.36,.48,-.15]);
const netLoad=make([.29,1.07,-.30],[.43,1.32,-.80],[-.45,1.02,.17],.11,.24,-.12,[.015,-.025,-.025],-.015,-.07,[.57,-.55,-.10]);
const serveLoad=make([.25,.79,.055],[.12,1.09,-.41],[-.10,1.24,-.31],.20,.08,-.20,[.019,-.015,.023],.015,.03,[.43,-.62,.16]);
const P=(window,load,lag,impact,carry,finish)=>({window,load,lag,impact,carry,finish});
const profiles={
 behindBack:P(.34,
  make([.39,1.07,.21],[.72,.95,.68],[-.45,1.27,-.17],.45,.18,-.55,[.028,-.02,.027],.08,-.08,[.78,-.38,.45]),
  make([.24,.91,.30],[.02,.77,.82],[-.49,1.18,-.18],.60,.22,-.68,[.018,-.025,.032],.12,-.09,[.79,-.43,.54]),
  make([.18,.89,.30],[-.19,.78,.728],[-.50,1.10,-.20],.52,.23,-.24,[.012,-.025,.025],.08,-.07,[.72,-.39,.50]),
  make([.25,1.04,.34],[-.22,1.32,.56],[-.48,1.23,-.27],.43,.22,.49,[.01,-.018,.014],-.03,-.055,[.76,-.30,.51]),
  make([.45,1.13,.12],[.88,1.43,.37],[-.41,1.13,-.23],.12,.13,.15,[0,-.003,0],-.04,0,[.74,-.25,.24])),
 tweener:P(.34,
  make([.35,.94,.12],[.52,.57,.53],[-.48,1.27,-.13],.22,.32,-.22,[.018,-.043,.020],.02,-.06,[.78,-.64,.14]),
  make([.18,.72,-.13],[.05,.43,.36],[-.51,1.22,-.20],.14,.37,-.32,[.005,-.050,.012],-.04,-.04,[.64,-.78,.19]),
  make([.08,.61,-.12],[.00,.45,.44],[-.48,1.12,-.25],.09,.39,.12,[0,-.052,.012],-.02,-.03,[.51,-.82,.13]),
  make([.13,.70,-.06],[.04,.84,.50],[-.53,1.21,-.24],.10,.37,.43,[.004,-.038,.009],0,-.025,[.59,-.72,.17]),
  make([.40,.97,-.08],[.82,1.18,.28],[-.44,1.13,-.19],.03,.21,.16,[.008,-.018,0],-.03,0,[.70,-.44,.06])),

 clear:P(.35,ohLoad,ohLag,ohImpact,
  make([.19,1.66,-.48],[-.10,2.04,-.88],[-.40,1.05,.04],-.38,.12,1.02,[-.02,.015,-.045],-.035,.12,[.45,.05,-.42]),
  make([-.18,1.18,-.37],[-.53,1.32,-.81],[-.37,.98,.06],-.41,.18,1.20,[-.03,-.012,-.04],.08,.13,[.22,-.35,-.51])),
 smash:P(.35,ohLoad,ohLag,
  make([.41,1.78,-.34],[.40,2.22,-.75],[-.45,1.01,.16],-.25,.15,.49,[.015,.046,-.065],-.16,.13,[.56,.30,-.24]),
  make([.00,1.33,-.52],[-.32,1.10,-.97],[-.35,.94,.08],-.52,.31,1.25,[-.015,-.005,-.075],.02,.18,[.39,-.10,-.48]),
  make([-.31,.99,-.29],[-.53,.58,-.67],[-.36,.94,.04],-.52,.38,1.40,[-.035,-.042,-.05],.13,.21,[.05,-.48,-.35])),
 jumpSmash:P(.35,jumpLoad,jumpLag,
  make([.39,1.82,-.34],[.43,2.28,-.74],[-.47,1.03,.13],-.22,.09,.52,[.015,.045,-.07],-.17,.14,[.54,.30,-.26]),
  make([-.01,1.38,-.52],[-.34,1.16,-.97],[-.34,.96,.08],-.55,.31,1.30,[-.02,-.01,-.08],.02,.19,[.35,-.09,-.48]),
  make([-.34,.98,-.30],[-.54,.57,-.68],[-.40,.94,.07],-.56,.39,1.46,[-.036,-.044,-.05],.14,.22,[.05,-.48,-.40])),
 drop:P(.35,ohLoad,ohLag,
  make([.31,1.77,-.27],[.34,2.31,-.52],[-.46,1.17,.02],-.06,.03,.29,[.005,.038,-.038],-.14,.07,[.53,.29,.10]),
  make([.30,1.63,-.43],[.22,1.92,-.94],[-.39,1.09,.00],-.15,.15,.52,[.001,.01,-.047],.02,.06,[.57,.00,-.18]),
  make([.18,1.39,-.43],[.05,1.48,-1.00],[-.37,1.05,.01],-.20,.19,.55,[-.008,-.004,-.035],.04,.04,[.42,-.21,-.31])),
 // Reverse slice: load like a conventional overhead, then cut outward
 // across the shuttle with a supinating face and a high lateral exit.
 reverseSlice:P(.35,ohLoad,
  make([.43,1.75,-.055],[.76,1.62,.43],[-.22,1.78,-.32],.42,-.025,-.63,[.025,.016,.01],-.19,-.10,[.82,.55,.08]),
  make([.43,1.78,-.27],[.70,2.27,-.47],[-.47,1.13,.06],-.10,.06,-.82,[.018,.038,-.035],-.10,.05,[.76,.29,.08]),
  make([.52,1.60,-.36],[1.02,1.78,-.63],[-.46,1.11,.01],-.07,.12,-1.04,[.023,.012,-.036],.02,.04,[.80,.13,-.12]),
  make([.46,1.33,-.31],[.99,1.41,-.55],[-.40,1.08,.03],-.08,.17,-.58,[.006,-.006,-.024],.04,.05,[.72,-.18,-.08])),
 // Fake smash: retain the full smash loading and impact seed, brake the
 // shoulder and elbow after the deceptive contact instead of a full whip.
 fakeSmashDrop:P(.35,ohLoad,ohLag,
  make([.41,1.78,-.34],[.40,2.22,-.75],[-.45,1.01,.16],-.25,.15,.49,[.015,.046,-.065],-.16,.13,[.56,.30,-.24]),
  make([.37,1.64,-.43],[.28,1.94,-.92],[-.42,1.10,.01],-.28,.16,.72,[.008,.019,-.046],-.03,.11,[.61,.18,-.17]),
  make([.31,1.39,-.44],[.20,1.56,-.98],[-.39,1.08,.02],-.22,.18,.56,[.001,.003,-.033],.03,.07,[.49,-.12,-.24])),
 backhandSmash:P(.35,bhLoad,bhLag,
  make([-.27,1.69,-.27],[-.57,2.12,-.53],[-.38,1.10,.05],-.30,.04,-.52,[-.02,.035,-.035],.14,-.10,[-.31,.34,-.16]),
  make([.15,1.45,-.49],[.47,1.50,-.98],[-.42,1.02,.07],-.18,.23,-1.04,[.017,.0,-.04],-.02,-.13,[.27,.01,-.35]),
  make([.43,1.19,-.27],[.72,.87,-.64],[-.40,.99,.03],-.04,.28,-1.26,[.036,-.03,-.025],-.09,-.14,[.57,-.30,-.18])),
 backhandDrop:P(.35,bhLoad,bhLag,
  make([-.25,1.67,-.26],[-.54,2.13,-.51],[-.40,1.10,.04],-.24,.05,-.32,[-.02,.03,-.03],.11,-.07,[-.33,.33,-.17]),
  make([-.09,1.52,-.44],[.06,1.69,-1.00],[-.41,1.05,.02],-.13,.15,-.55,[-.008,.005,-.028],-.02,-.06,[.13,-.08,-.34]),
  make([.04,1.37,-.45],[.28,1.46,-.98],[-.40,1.03,.03],-.035,.19,-.60,[.008,-.006,-.022],-.05,-.07,[.33,-.19,-.29])),
 forehand:P(.32,
  make([.42,1.31,.15],[.93,1.25,.44],[-.46,1.32,-.25],.58,.06,-.67,[.045,-.02,.015],.04,-.11,[.73,.03,.19]),
  make([.43,1.40,-.05],[.87,1.35,.35],[-.48,1.24,-.08],.31,.06,-.85,[.027,.006,-.012],-.16,-.06,[.73,.13,.14]),
  make([.40,1.50,-.31],[.48,1.63,-.88],[-.49,1.14,.12],-.12,.12,.32,[.008,.023,-.048],-.10,.08,[.68,.15,-.15]),
  make([.08,1.56,-.46],[-.28,1.72,-.91],[-.40,1.05,.03],-.35,.17,.86,[-.01,.01,-.042],.04,.09,[.45,.05,-.38]),
  make([-.24,1.51,-.38],[-.62,1.63,-.80],[-.37,1.01,.05],-.42,.20,1.04,[-.029,-.015,-.03],.10,.11,[.18,-.02,-.39])),
 backhand:P(.32,
  make([-.09,1.33,.07],[-.62,1.37,.33],[-.49,1.19,.24],-.53,.10,.68,[-.039,-.022,.019],-.03,.08,[-.36,.0,-.31]),
  make([-.27,1.39,-.06],[-.72,1.32,.33],[-.48,1.14,.25],-.27,.12,.87,[-.024,.0,-.004],.13,.04,[-.44,.06,-.26]),
  make([-.42,1.43,-.31],[-.55,1.52,-.88],[-.51,1.12,.22],-.20,.16,-.31,[-.021,.016,-.04],.085,-.06,[-.38,.0,-.18]),
  make([-.02,1.47,-.47],[.30,1.52,-.96],[-.42,1.02,.05],-.12,.20,-.76,[.004,.004,-.032],-.03,-.08,[.28,-.05,-.31]),
  make([.34,1.40,-.35],[.73,1.49,-.80],[-.39,1.02,.02],-.035,.20,-.94,[.028,-.013,-.02],-.08,-.08,[.58,-.08,-.10])),
 drive:P(.27,
  make([.36,1.36,-.03],[.80,1.51,.31],[-.46,1.25,-.09],.29,.11,-.43,[.027,-.015,.005],.04,-.05,[.64,.05,.08]),
  make([.40,1.42,-.16],[.68,1.41,.36],[-.45,1.21,.02],.16,.11,-.57,[.015,0,-.014],-.08,-.04,[.68,.10,.04]),
  make([.37,1.43,-.36],[.40,1.48,-.94],[-.36,1.14,-.15],-.09,.17,.35,[.005,.008,-.04],-.06,.04,[.59,.08,-.18]),
  make([.26,1.40,-.50],[.00,1.43,-1.01],[-.39,1.08,.00],-.19,.18,.69,[0,0,-.035],.02,.05,[.45,-.03,-.27]),
  make([.02,1.36,-.37],[-.37,1.40,-.79],[-.37,1.04,.03],-.24,.20,.71,[-.012,-.008,-.02],.04,.06,[.30,-.08,-.25])),
 // Chest/shoulder-height backhand punch. The elbow leads a compact
 // across-body load and the face returns forward without a clear's arc.
 backhandDrive:P(.27,
  make([-.16,1.37,-.04],[-.59,1.43,.34],[-.47,1.22,.11],-.30,.12,.48,[-.024,-.011,.006],-.02,.07,[-.34,.06,-.23]),
  make([-.28,1.39,-.16],[-.68,1.39,.26],[-.47,1.18,.14],-.19,.13,.64,[-.019,0,-.013],.08,.04,[-.41,.10,-.20]),
  make([-.32,1.42,-.35],[-.43,1.48,-.92],[-.48,1.11,.16],-.13,.15,-.31,[-.013,.009,-.036],.06,-.04,[-.33,.06,-.22]),
  make([-.18,1.43,-.50],[.02,1.48,-1.05],[-.41,1.07,.08],-.08,.17,-.62,[.001,.005,-.035],-.02,-.06,[-.08,.02,-.27]),
  make([.03,1.36,-.37],[.27,1.43,-.88],[-.40,1.04,.03],-.02,.18,-.62,[.011,-.006,-.020],-.04,-.04,[.26,-.09,-.15])),
 net:P(.25,netLoad,
  make([.32,1.10,-.40],[.39,1.35,-.92],[-.53,1.12,.24],.07,.26,-.17,[.012,-.032,-.035],-.05,-.07,[.58,-.53,-.13]),
  make([.34,1.13,-.49],[.43,1.33,-1.02],[-.55,1.16,.22],.02,.27,.15,[.008,-.036,-.06],-.03,-.07,[.54,-.49,-.18]),
  make([.34,1.18,-.50],[.40,1.47,-1.01],[-.52,1.13,.20],-.01,.28,.28,[0,-.031,-.06],0,-.06,[.48,-.48,-.19]),
  make([.30,1.13,-.45],[.36,1.43,-.94],[-.48,1.12,.18],-.01,.25,.22,[0,-.021,-.036],0,-.05,[.48,-.42,-.13])),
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
  make([.24,.78,.09],[.08,1.01,-.42],[-.09,1.24,-.31],.22,.08,-.37,[.023,-.016,.016],-.03,.03,[.42,-.66,.08]),
  make([.25,.81,-.02],[.16,1.16,-.45],[-.12,1.24,-.28],.06,.09,.21,[.012,-.006,-.026],-.02,.03,[.38,-.64,-.05]),
  make([.26,.88,-.20],[.17,1.25,-.62],[-.27,1.06,-.13],.02,.13,.36,[.007,-.008,-.03],0,.01,[.40,-.52,-.13]),
  make([.27,1.03,-.31],[.15,1.35,-.78],[-.38,1.05,-.08],0,.16,.34,[0,-.01,-.015],0,0,[.42,-.40,-.09])),
 flickServe:P(.42,serveLoad,
  make([.26,.77,.12],[.10,.93,-.40],[-.10,1.24,-.30],.29,.08,-.54,[.029,-.02,.023],-.05,.04,[.45,-.64,.13]),
  make([.28,.82,-.02],[.17,1.17,-.44],[-.13,1.24,-.28],.03,.08,.55,[.017,.004,-.027],-.03,.035,[.42,-.60,-.11]),
  make([.30,1.13,-.18],[.18,1.64,-.39],[-.29,1.10,-.12],-.16,.12,.88,[.006,.013,-.041],0,.04,[.50,-.25,-.15]),
  make([.31,1.35,-.24],[.19,1.88,-.45],[-.37,1.06,-.06],-.17,.15,.73,[0,-.001,-.02],.02,.03,[.53,-.10,-.10]))
};
// Render-only technique variants. A low clear-family return is an underhand
// lift, not an overhead pose. A high deep-court backhand uses a turned trunk,
// an elbow-led high release, and an uncoil toward the ready orientation.
// These variants do NOT add shot inputs, rename authority strokes, or change
// the physical shuttle trajectory. All new poses are original authoring.
const rearLoad=make([-.24,1.58,.12],[-.64,1.94,.36],[-.50,1.28,.34],2.23,-.035,.75,[-.040,-.024,.030],.22,.10,[-.55,.49,-.12]);
const rearLag=make([-.35,1.67,-.035],[-.64,1.42,.385],[-.53,1.13,.36],1.91,.02,.91,[-.032,.012,.015],.18,.10,[-.53,.79,-.10]);
// Power backhand: elbow is raised and the wrist is cocked before the
// fast opening of the forearm. The racket head trails below the hand,
// unlike the clear/drop's gentler lag. Authored original visual motion.
const rearSmashLoad=make([-.24,1.58,.12],[-.64,1.94,.36],[-.50,1.28,.34],2.23,-.065,.82,[-.072,-.039,.055],.29,.14,[-.55,.49,-.12]);
const rearSmashLag=make([-.31,1.67,-.035],[-.58,1.22,.21],[-.53,1.13,.36],1.91,.02,1.10,[-.040,.004,.022],.07,.10,[-.53,.84,-.10]);
const rearImpact=make([-.33,1.71,-.25],[-.58,2.20,-.49],[-.5,1.02,.33],1.39,.08,-.53,[-.023,.031,-.030],.12,.02,[-.40,.38,-.18]);
const rearCarry=make([-.04,1.59,-.44],[.25,1.94,-.81],[-.47,.97,.25],.72,.13,-.89,[.012,.003,-.036],.03,-.08,[.24,.20,-.30]);
const rearFinish=make([.30,1.37,-.35],[.68,1.36,-.81],[-.44,1.04,.18],.08,.18,-.99,[.025,-.016,-.026],-.08,-.07,[.52,-.12,-.13]);
const liftRight=make([.28,.88,-.04],[.44,.78,.50],[-.54,1.19,.19],.36,.29,-.42,[.035,-.041,.005],-.05,-.12,[.57,-.64,.22]);
const liftLeft=make([-.25,.91,-.05],[-.42,.78,.49],[-.53,1.13,.20],-.32,.27,.52,[-.028,-.043,.007],.07,.10,[-.50,-.61,-.20]);
// A gentle underarm drop uses a low, checked swing. Unlike a lift, the
// wrist and racket finish in front just above contact, without a high arc.
const variants={
 forehandLowDrop:P(.34,liftRight,
  make([.34,.88,-.24],[.56,.74,-.76],[-.53,1.16,.21],.18,.30,-.40,[.022,-.038,-.021],-.05,-.09,[.55,-.61,-.10]),
  make([.35,1.00,-.41],[.43,1.24,-.94],[-.50,1.11,.20],.03,.25,.18,[.009,-.030,-.045],-.06,.01,[.51,-.49,-.15]),
  make([.34,1.10,-.53],[.42,1.34,-1.06],[-.48,1.06,.15],-.02,.25,.29,[.003,-.023,-.04],-.01,.02,[.47,-.43,-.23]),
  make([.29,1.12,-.41],[.35,1.36,-.94],[-.47,1.07,.08],-.04,.24,.23,[0,-.018,-.03],.02,.02,[.44,-.40,-.22])),
 backhandLowDrop:P(.34,liftLeft,
  make([-.32,.91,-.23],[-.52,.76,-.75],[-.54,1.10,.22],-.22,.29,.43,[-.023,-.038,-.021],.06,.09,[-.45,-.59,-.18]),
  make([-.33,1.01,-.39],[-.42,1.24,-.92],[-.50,1.10,.21],-.12,.25,-.19,[-.009,-.029,-.045],.05,-.01,[-.38,-.49,-.18]),
  make([-.29,1.10,-.51],[-.22,1.35,-1.04],[-.48,1.06,.15],-.07,.25,-.28,[.003,-.022,-.039],.01,-.02,[-.28,-.42,-.25]),
  make([-.20,1.11,-.42],[-.05,1.36,-.93],[-.46,1.07,.09],-.02,.23,-.23,[.007,-.018,-.029],-.02,-.02,[-.17,-.37,-.24])),

 rearBackhand:P(.42,rearLoad,rearLag,rearImpact,rearCarry,rearFinish),
 rearBackhandSmash:P(.42,rearSmashLoad,rearSmashLag,
  make([-.31,1.73,-.29],[-.61,2.18,-.53],[-.51,1.02,.29],1.77,.12,-.59,[-.020,.032,-.042],.14,.05,[-.43,.46,-.12]),
  make([-.18,1.53,-.43],[-.01,1.08,-.76],[-.44,1.03,.18],.62,.26,-1.20,[.030,-.025,-.065],-.02,-.13,[-.08,.15,-.32]),
  make([.31,1.21,-.29],[.65,.85,-.59],[-.44,.99,.16],.04,.32,-1.23,[.043,-.035,-.030],-.08,-.10,[.47,-.20,-.19])),
 rearBackhandDrop:P(.42,rearLoad,rearLag,
  make([-.30,1.69,-.24],[-.54,2.17,-.49],[-.48,1.13,.31],1.41,.08,-.31,[-.018,.026,-.034],.12,.02,[-.39,.37,-.18]),
  make([-.19,1.50,-.42],[-.20,1.65,-.98],[-.41,1.05,.04],.62,.17,-.50,[-.008,.004,-.031],.05,-.05,[-.16,.02,-.31]),
  make([.08,1.38,-.43],[.28,1.52,-.96],[-.46,1.08,.18],.10,.19,-.56,[.010,-.006,-.023],-.02,-.05,[.30,-.17,-.28])),
 forehandLift:P(.32,liftRight,
  make([.37,.91,-.24],[.60,.61,-.67],[-.55,1.16,.23],.25,.32,-.73,[.028,-.039,-.020],-.08,-.11,[.56,-.62,-.10]),
  make([.34,1.05,-.39],[.45,1.27,-.91],[-.50,1.12,.21],.02,.22,.41,[.016,-.016,-.050],-.12,.02,[.48,-.40,-.17]),
  make([.29,1.31,-.42],[.25,1.78,-.75],[-.36,1.05,.06],-.14,.16,.81,[.008,.015,-.048],-.03,.08,[.42,-.06,-.28]),
  make([.19,1.34,-.30],[.05,1.89,-.40],[-.46,1.12,.16],-.12,.17,.68,[.005,.003,-.024],.03,.04,[.40,-.10,-.19])),
 backhandLift:P(.32,liftLeft,
  make([-.32,.94,-.21],[-.52,.65,-.65],[-.55,1.12,.23],-.23,.30,.73,[-.023,-.040,-.018],.12,.11,[-.43,-.61,-.18]),
  make([-.34,1.06,-.37],[-.37,1.29,-.90],[-.51,1.11,.21],-.16,.22,-.40,[-.014,-.019,-.044],.11,.02,[-.35,-.42,-.20]),
  make([-.15,1.30,-.44],[.05,1.75,-.77],[-.39,1.05,.04],-.08,.16,-.83,[.003,.014,-.046],.02,-.07,[.16,-.10,-.34]),
  make([.13,1.32,-.36],[.27,1.87,-.47],[-.46,1.10,.15],-.02,.18,-.70,[.009,.002,-.023],-.04,-.03,[.36,-.12,-.20]))
};
// Actor-local +X is the dominant shoulder and -Z is the net. With
// Three.js +Y up, +yaw moves that shoulder toward -Z; -yaw moves it
// away. The native RBX rig's 180-degree model alignment does not change
// this signed world-facing invariant. Never infer the turn sign from the
// authored stroke's magnitude (rear backhands used positive magnitude).
export const isBackhandVisualStroke=type=>typeof type==='string'&&/^(?:rearBackhand|backhand)/.test(type);
export function strokeTorsoYaw(type,pose,weight=1,jumpTwist=0){
 const rear=typeof type==='string'&&type.startsWith('rearBackhand');
 const shares=rear?[.40,.24,.36]:[.18,.26,.56];
 if(isBackhandVisualStroke(type)){
  const magnitude=Math.abs(pose.twist??0)*weight,hipMagnitude=Math.abs(pose.hipTwist??pose.twist??0)*weight;
  // A positive hip lead starts the crossover before shoulders follow.
  // Limit the lead to the current coil so all three links unwind to zero
  // instead of opening onto the racket side in the last recovery frames.
  const lead=clamp(Math.abs(pose.hipLead??0),0,magnitude*.38);
  return {hip:hipMagnitude*shares[0]+lead,spine:Math.max(0,magnitude*shares[1]-lead*.30),chest:Math.max(0,magnitude*shares[2]-lead*.70)};
 }
 const t=-((pose.twist??0)+jumpTwist)*weight,lead=pose.hipLead??0;
 return {hip:-((pose.hipTwist??pose.twist??0)+jumpTwist)*weight*shares[0]-lead,spine:t*shares[1]+lead*.30,chest:t*shares[2]+lead*.70};
}
export const visualStrokeVariants=Object.freeze(Object.keys(variants));
export const badmintonStrokeNames=Object.freeze(Object.keys(profiles));
export function visualStrokeType(type,height,depth,localX=null){
 if(!Number.isFinite(height)||!Number.isFinite(depth))return type;
 if(height<1.75&&['drop','backhandDrop'].includes(type))return type==='backhandDrop'?'backhandLowDrop':'forehandLowDrop';
 if(height<1.52&&['clear','forehand','backhand'].includes(type))return type==='backhand'?'backhandLift':'forehandLift';
 // The public forehand control sends a clear trajectory. At true high
 // mid/rear-court contact that same input needs an overhead clear action,
 // not a waist/chest-height side release. Keep all physical shot labels.
 if(type==='forehand'&&height>=1.85&&(Math.abs(depth)>2.75||Number.isFinite(localX)&&localX>=-.20))return 'clear';
 if(type==='backhandSmash'&&Number.isFinite(localX)&&height>=1.65&&localX<-.20)return 'rearBackhandSmash';
 if(['backhand','backhandDrop'].includes(type)&&Number.isFinite(localX)&&height>=1.75&&localX<-.20)return 'rear'+type[0].toUpperCase()+type.slice(1);
 if(height>=1.70&&Math.abs(depth)>3.55&&['backhand','backhandSmash','backhandDrop'].includes(type))return 'rear'+type[0].toUpperCase()+type.slice(1);
 return type;
}
// Do not stand tall throughout a long chase merely because an overhead
// input is held. Raise the visual pelvis only in final preparation.
// Grounded backhand power comes from a brief load followed by rapid upward
// extension. This is a bounded visual pelvis/torso contribution, not a
// higher legal contact window or a fake airborne jump. The same profile is
// sampled by every right-handed athlete from the actual stroke clock.
export function sampleBackhandSmashDrive({remaining=null,swingAge=0,swinging=false,impact=false}={}){
 const ease=t=>{const x=clamp(t,0,1);return x*x*(3-2*x);};
 if(impact)return {height:.035,hipPitch:-.035,chestPitch:-.025};
 if(swinging){
  if(swingAge>=.36)return {height:0,hipPitch:0,chestPitch:0};
  const release=ease(swingAge/.14),recover=ease((swingAge-.14)/.22);
  return {height:(.035-.060*release)*(1-recover),hipPitch:(-.035+.105*release)*(1-recover),chestPitch:(-.025+.100*release)*(1-recover)};
 }
 if(!Number.isFinite(remaining)||remaining>=.42)return {height:0,hipPitch:0,chestPitch:0};
 const load=ease((.42-remaining)/.20),drive=ease((.22-remaining)/.22);
 return {height:-.035*load+.070*drive,hipPitch:.085*load-.120*drive,chestPitch:.045*load-.070*drive};
}
export function overheadPreparationRise(remaining){
 if(!Number.isFinite(remaining))return 0;
 const t=clamp((.35-remaining)/.26,0,1);return t*t*(3-2*t);
}
export function strokePreparationWindow(type){return (profiles[type]??variants[type]??profiles.clear).window;}
export function strokeBasePose(p){return copy(p);}
export function blendStrokePose(a,b,t){a=copy(a);b=copy(b);t=clamp(Number.isFinite(t)?t:0,0,1);if(t===0)return a;if(t===1)return b;const da=racketDir(a),db=racketDir(b),dir=slerpDir(da,db,t),l=length(da)+(length(db)-length(da))*t;for(const k of FIELDS){if(k!=="tip")a[k]=a[k].map((n,i)=>n+(b[k][i]-n)*t);}a.tip=a.hand.map((n,i)=>n+dir[i]*l);const hipA=a.hipTwist??a.twist,hipB=b.hipTwist??b.twist;if(Number.isFinite(a.hipTwist)||Number.isFinite(b.hipTwist))a.hipTwist=hipA+(hipB-hipA)*t;for(const k of SCALARS)a[k]+=(b[k]-a[k])*t;return a;}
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
// Spherical cubic Bézier controls preserve the incoming/outgoing tangent
// at a shared orientation knot. Unlike independent smoothsteps, a loaded
// racket accelerates continuously through the lag key instead of pausing at
// every authored waypoint. At a genuine reversal or endpoint, brake.
function sphereLog(origin,target){const c=clamp(dot(origin,target),-1,1),a=Math.acos(c),s=Math.sin(a);return a<1e-6||Math.abs(s)<1e-6?[0,0,0]:target.map((x,j)=>(x-c*origin[j])*a/s);}
function sphereExp(origin,tangent){const a=length(tangent);return a<1e-8?origin:unit(origin.map((x,j)=>x*Math.cos(a)+tangent[j]*Math.sin(a)/a));}
function directionTangent(dirs,keys,i){if(i===0||i===dirs.length-1)return [0,0,0];const p=dirs[i],back=sphereLog(p,dirs[i-1]).map(x=>-x/(keys[i]-keys[i-1])),next=sphereLog(p,dirs[i+1]).map(x=>x/(keys[i+1]-keys[i]));
 // True turnarounds are braked. Otherwise use a tangent along the angle
 // bisector with harmonic speed, bounded by both adjoining angular spans.
 if(dot(back,next)<=0)return [0,0,0];const a=length(back),b=length(next),speed=Math.min(2*a*b/(a+b),1.26*Math.min(a,b));return unit(unit(back).map((x,j)=>x+unit(next)[j])).map(x=>x*speed);
}
function directionCurve(dirs,keys,i,u){const h=keys[i+1]-keys[i],a=dirs[i],b=dirs[i+1],span=Math.acos(clamp(dot(a,b),-1,1));
 const control=(p,t,sign)=>{const v=t.map(x=>x*h*sign/3),n=length(v),limit=span*.42;return sphereExp(p,n>limit&&n>0?v.map(x=>x*limit/n):v)};
 const c=control(a,directionTangent(dirs,keys,i),1),d=control(b,directionTangent(dirs,keys,i+1),-1);
 const l=slerpDir(a,c,u),m=slerpDir(c,d,u),r=slerpDir(d,b,u);return slerpDir(slerpDir(l,m,u),slerpDir(m,r,u),u);
}
// A proximal joint begins each advancing segment slightly earlier than
// its distal successor. Preserve the authored knots and exact endpoints,
// and zero the phase derivative correction at each knot to avoid a pop.
// Compact service/net/drive keeps its existing timing; full-body power
// and rear strokes get the sequential hip -> trunk -> arm -> shaft whip.
function channelTime(keys,t,bias){let i=0;while(i+1<keys.length-1&&t>keys[i+1])i++;const h=keys[i+1]-keys[i],q=clamp((t-keys[i])/h,0,1);return keys[i]+h*(q+bias*Math.sin(Math.PI*q)**3);}
export function strokeKineticTimes(keys,t,phase='prep',full=true){
 const bias=full?(phase==='prep'?[.19,.115,.045,0,-.06]:[.13,.075,.025,0,-.05]):[0,0,0,0,0];
 return Object.fromEntries(['hip','trunk','elbow','hand','shaft'].map((k,i)=>[k,channelTime(keys,t,bias[i])]));
}
function interpolate(keys,poses,t,kinetic=null){const o={},times=kinetic?.times??(kinetic?strokeKineticTimes(keys,t,kinetic.phase,kinetic.full):null),at=k=>times?(k==='hip'||k==='hipLead'?times.hip:['twist','lean','tilt','off'].includes(k)?times.trunk:k==='elbow'?times.elbow:k==='roll'?times.shaft:times.hand):t;
 for(const k of FIELDS){if(k==='tip')continue;o[k]=[0,1,2].map(i=>cubic(keys,poses.map(p=>p[k][i]),at(k)));}for(const k of SCALARS)o[k]=cubic(keys,poses.map(p=>p[k]),at(k));
 const shaftT=times?.shaft??t;let i=0;while(i+1<keys.length-1&&shaftT>keys[i+1])i++;const u=clamp((shaftT-keys[i])/(keys[i+1]-keys[i]),0,1);
 const guides=poses.map(racketDir),dirs=guides.map(unit),dir=directionCurve(dirs,keys,i,u),l=cubic(keys,guides.map(length),shaftT);o.tip=o.hand.map((x,j)=>x+dir[j]*l);return o;}
const compact=new Set(['drive','backhandDrive','net','lungeNet','diveNet','shortServe','flickServe','forehandLift','backhandLift']);
// Distinct release tempo, not a single generic post-hit clip. Smash has a
// rapid downward sweep; clear extends upward longer; drop and net check
// quickly; lift/flick accelerate upward. Contact and recovery endpoints
// remain exact. The keys preserve the original shot-specific pose guides.
const RELEASE_KEYS={behindBack:[0,.25,.57,.82,1],tweener:[0,.26,.61,.84,1],clear:[0,.22,.43,.76,1],smash:[0,.13,.32,.72,1],jumpSmash:[0,.13,.32,.72,1],drop:[0,.26,.50,.78,1],reverseSlice:[0,.20,.46,.78,1],fakeSmashDrop:[0,.23,.51,.81,1],drive:[0,.11,.29,.61,1],backhandDrive:[0,.11,.29,.61,1],net:[0,.13,.33,.67,1],lungeNet:[0,.15,.33,.69,1],diveNet:[0,.15,.33,.69,1],forehandLift:[0,.18,.33,.75,1],backhandLift:[0,.18,.33,.75,1],shortServe:[0,.13,.32,.69,1],flickServe:[0,.12,.33,.68,1],forehand:[0,.17,.38,.72,1],backhand:[0,.16,.37,.71,1],backhandSmash:[0,.13,.32,.71,1],backhandDrop:[0,.25,.49,.77,1],rearBackhand:[0,.20,.42,.75,1],rearBackhandSmash:[0,.18,.38,.73,1],rearBackhandDrop:[0,.25,.49,.77,1]};
export function strokeReleaseKeys(type){return [...(RELEASE_KEYS[type]??RELEASE_KEYS.clear)];}
// Keep the distinctive first release vector attached to the exact captured
// contact rather than snapping immediately back to the generic authoring
// origin. Reach/body constraints remain authoritative in the renderer.
function anchoredRelease(p,authoredImpact,actualImpact,gain){const o=copy(p);for(let k=0;k<3;k++){const limit=k===1?.12:.16,delta=clamp((actualImpact.hand[k]-authoredImpact.hand[k])*gain,-limit,limit);o.hand[k]+=delta;o.tip[k]+=delta;}return o;}

function releasePoses(type,s,neutral,hit,impact){
  let carry=impact?anchoredRelease(s.carry,s.impact,hit,.28):s.carry;
  // Genuine special returns keep the racket in the real rear/leg corridor
  // during the release. Move the actual stringbed up, rather than immediately
  // lerping to an unrelated authored wrist position. The collision solver
  // still decides whether each visual frame is anatomically possible.
  const actualTrick=impact&&hit.tip[2]>.16&&hit.hand[1]<1.35&&['behindBack','tweener'].includes(type);
  if(actualTrick){
   carry=copy(hit);const rear=type==='behindBack',dh=rear?[.035,.075,.035]:[.015,.035,-.02],dt=rear?[-.03,.26,.055]:[.018,.17,.04];
   carry.hand=hit.hand.map((n,i)=>n+dh[i]);
   const shaft=unit(hit.tip.map((n,i)=>n+dt[i]-carry.hand[i])),len=length(racketDir(hit));carry.tip=carry.hand.map((n,i)=>n+shaft[i]*len);
   carry.twist=rear?hit.twist-.07:hit.twist+.025;carry.lean=hit.lean;carry.roll=hit.roll+.32;
   carry.off=rear?[-.47,1.22,-.24]:[-.51,1.18,-.25];
  }
  const finish=impact?anchoredRelease(s.finish,s.impact,hit,.08):s.finish;
  const recovery=blendStrokePose(finish,neutral,.72);
 return [carry,finish,recovery];
}

// phase='prep': motion from ready to plausible impact seed. The actual
// shuttle contact may be anywhere within the legal reach; contact solver wins.
// phase='post': starts at exact captured impact (when supplied) and recovers
// to ready stance. It never drags the wrist toward the old world contact.
// phase='dry': visual-only missed swing; same prep/release curve compressed.
export function sampleBadmintonStroke({type='clear',phase='prep',t=0,base=DEFAULT,impact=null}={}){
 const s=profiles[type]??variants[type]??profiles.clear,neutral=copy(base),hit=impact?copy(impact):copy(s.impact);t=clamp(Number.isFinite(t)?t:0,0,1);
 if(phase==='dry'){const split=compact.has(type)?.39:.43;return sampleBadmintonStroke({type,phase:t<split?'prep':'post',t:t<split?t/split:(t-split)/(1-split),base:neutral,impact});}
 if(phase==='prep'){
  if(t===0)return neutral;if(t===1)return copy(s.impact);
  const short=compact.has(type),overhead=isForehandOverhead(type),keys=short?[0,.39,.69,1]:overhead?[0,.40,.57,.79,1]:[0,.51,.79,1];
  return interpolate(keys,overhead?[neutral,s.load,ohScratch,s.lag,s.impact]:[neutral,s.load,s.lag,s.impact],t,{phase:'prep',full:!short});
 }
 if(phase==='post'){
  if(t===0)return hit;if(t===1)return neutral;
  const keys=strokeReleaseKeys(type);
  // Carry is partially anchored to the live IK result, so the deliberate
  // upward/checked/downward follow-through survives varying contact height.
  // Preserve authored recovery as the athlete comes back to ready.
  const [carry,finish,recovery]=releasePoses(type,s,neutral,hit,impact);
  return interpolate(keys,[hit,carry,finish,recovery,neutral],t,{phase:'post',full:!compact.has(type)});
 }
 return neutral;
}

// V82: every authored shot and visual variant shares one physical-time
// five-link kinetic clock. No clock is allowed to move actual shuttle contact.
// The preparation and release clocks join at normalized t=.52.
export const isOverheadWhipStroke=type=>[
 'clear','drop','smash','jumpSmash','backhandSmash','backhandDrop',
 'rearBackhand','rearBackhandSmash','rearBackhandDrop'
].includes(type);
export const isKineticWhipStroke=type=>Object.hasOwn(profiles,type)||Object.hasOwn(variants,type);
const easeOutQuad=x=>1-(1-x)**2,easeInCubic=x=>x*x*x,easeOutCubic=x=>1-(1-x)**3;
const easeInExpo=x=>x<=0?0:x>=1?1:(2**(7*x)-1)/127;
const smoothstep=x=>x*x*(3-2*x);
const DECEPTION={drop:'smash',backhandDrop:'backhandSmash',rearBackhandDrop:'rearBackhandSmash',fakeSmashDrop:'smash'};
const softStroke=type=>/drop|net|shortServe|reverseSlice/i.test(type);
export function kineticWhipClock(type,phase,t,duration=strokePreparationWindow(type)){
 const u=clamp(Number.isFinite(t)?t:0,0,1),prep=phase==='prep';
 const progress=prep?.52*u:phase==='post'?.52+.48*u:u;
 const seconds=Math.max(.20,Number.isFinite(duration)?duration:strokePreparationWindow(type));
 const prepDuration=phase==='dry'?.52*seconds:phase==='prep'?seconds:strokePreparationWindow(type),delay=.04;
 // Even compact drives have at least .20 seconds of prep. Each successive
 // joint peaks 40 ms later; the wrist always peaks at the physical contact.
 const peaks={hips:Math.max(0,prepDuration-4*delay),trunk:Math.max(0,prepDuration-3*delay),shoulder:Math.max(0,prepDuration-2*delay),elbow:Math.max(0,prepDuration-delay),wrist:prepDuration};
 const map=(peak,joint)=>{
  const p=peak/prepDuration*.52,start=Math.max(.055,.35-(.52-p)*.76);
  // Preserve a true load key for the trunk and hips. The distal links
  // cock with a late racket-head lag, then accelerate exponentially.
  if(progress<=start){
   const w=clamp(progress/start,0,1);
   if(joint==='trunk'||joint==='hips'){
    const key=/backhand/i.test(type)?.51:.40;
    if(w<=.70)return key*easeOutQuad(w/.70);
    return key+(.79-key)*easeInCubic((w-.70)/.30);
   }
   return .79*easeOutQuad(w);
  }
  const v=clamp((progress-start)/Math.max(.018,p-start),0,1);
  return .79+.21*(.55*easeInExpo(v)+.45*easeInCubic(v));
 };
 const postMap=(offset=0)=>{
  const x=clamp((progress-.52)/.48,0,1),z=clamp(x+offset*Math.sin(Math.PI*x)**2,0,1),k=.0625;
  if(z<=k)return .072*(.78*z/k+.22*(z/k)**3);
  const v=(z-k)/(1-k);return .072+.928*(.72*v+.28*easeOutCubic(v));
 };
 const before=phase!=='post'&&progress<=.52;
 const joints=before?Object.fromEntries(Object.entries(peaks).map(([k,p])=>[k,map(p,k)])):
 {hips:postMap(.09),trunk:postMap(.065),shoulder:postMap(.035),elbow:postMap(.012),wrist:postMap(-.018)};
 // Deceptive overheads preserve the power clock to .42, then ease into
 // a slower, checked wrist at impact. A smooth ramp avoids a visible tell.
 if(before&&DECEPTION[type]&&progress>.42&&progress<.52){
  const v=clamp((progress-.42)/.10,0,1),start=.35,p=.52,at42=(.42-start)/(p-start),from=.79+.21*(.55*easeInExpo(at42)+.45*easeInCubic(at42));
  const checked=from+(1-from)*easeOutQuad(v);
  joints.wrist+=(checked-joints.wrist)*smoothstep(v);
 }
 if(before&&['behindBack','tweener'].includes(type)){
  // Compact rescue motion must not hold a static elbow until the final
  // frame. A continuous load→lag→snap clock staggers proximal links while
  // preserving the corridor and exact impact knot. No ordinary shot changes.
  const x=clamp(progress/.52,0,1),bias={hips:.15,trunk:.115,shoulder:.065,elbow:.018,wrist:-.075};
  for(const k in joints){const q=clamp(x+bias[k]*Math.sin(Math.PI*x)**2,0,1);joints[k]=cubic([0,.27,.62,.83,1],[0,.37,.70,.86,1],q);}
 }
 if(progress===.52&&(prep||phase==='dry'))for(const k in joints)joints[k]=1;
 return {progress,phase:progress<.35?'windup':progress<.55?'whip':'follow-through',joints,peaks,delaySeconds:delay,type,soft:softStroke(type)};
}
export const overheadWhipClock=kineticWhipClock;
function prepPose(type,neutral,t,times){
 const s=profiles[type]??variants[type]??profiles.clear,overhead=isForehandOverhead(type),keys=overhead?[0,.40,.57,.79,1]:[0,.51,.79,1];
 const poses=overhead?[neutral,s.load,ohScratch,s.lag,s.impact]:[neutral,s.load,s.lag,s.impact];
 const p=interpolate(keys,poses,t,{times});
 p.hipTwist=cubic(keys,poses.map(p=>p.twist),times.hip);
 return p;
}
export function sampleKineticWhipStroke({type='smash',phase='prep',t=0,base=DEFAULT,impact=null,duration}={}){
 if(!isKineticWhipStroke(type))return copy(base);
 t=clamp(Number.isFinite(t)?t:0,0,1);
 if(phase==='dry')return sampleKineticWhipStroke({type,phase:t<.52?'prep':'post',t:t<.52?t/.52:(t-.52)/.48,base,impact,duration:(t<.52?.52:.48)*(duration??(strokePreparationWindow(type)+.40))});
 const s=profiles[type]??variants[type],neutral=copy(base),hit=impact?copy(impact):copy(s.impact);
 if(phase==='prep'&&t===0||phase==='post'&&t===1)return neutral;
 if(phase==='prep'&&t===1)return copy(s.impact);
 if(phase==='post'&&t===0)return hit;
 const {joints,progress}=kineticWhipClock(type,phase,t,duration);
 const times={hip:joints.hips,trunk:joints.trunk,elbow:joints.shoulder,hand:joints.elbow,shaft:joints.wrist};
 if(phase==='prep'){
  const power=DECEPTION[type];
  if(power){
   // Use the exact smash poses and timing through .42, including rear
   // backhand's more tightly cocked elbow. Late blending only changes
   // the visual guide, not the actual shot or its physical reach.
   const c=kineticWhipClock(power,phase,t,duration).joints;
   const source=prepPose(power,neutral,t,{hip:c.hips,trunk:c.trunk,elbow:c.shoulder,hand:c.elbow,shaft:c.wrist});
   if(progress<=.42)return source;
   return blendStrokePose(source,prepPose(type,neutral,t,times),smoothstep(clamp((progress-.42)/.10,0,1)));
  }
  return prepPose(type,neutral,t,times);
 }
 if(phase==='post'){
  const [carry,finish,recovery]=releasePoses(type,s,neutral,hit,impact),keys=strokeReleaseKeys(type),poses=[hit,carry,finish,recovery,neutral];
  const p=interpolate(keys,poses,t,{times});
  p.hipTwist=cubic(keys,poses.map(p=>p.hipTwist??p.twist),times.hip);
  return p;
 }
 return neutral;
}
// Compatibility for existing callers; now all shot types use the system.
export const sampleOverheadWhipStroke=sampleKineticWhipStroke;

// Only the forehand overhead family can use NTHU's markerless overhead
// estimates; the researchers did not label smash/clear/drop individually.
// Preserve authored stroke differences, exact contact endpoints and all
// planted foot/authoritative physics constraints. Transfer only bounded
// curvature in wrists, counterbalance and torso from a selected real clip.
export const isForehandOverhead=type=>['clear','drop','smash','jumpSmash','reverseSlice','fakeSmashDrop'].includes(type);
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

// A genuine airborne overhead stroke uses asymmetric scissor legs, not the
// ordinary walking pose suspended in the air. Only the visual ankles are
// authored here; the engine still owns the actual jump height, reach and clock.
// Coordinates are relative to the physical airborne actor, with the same
// uncalibrated .077 visual ankle datum used by the rig's existing correction.
// Both heels first fold behind the pelvis on eccentric takeoff. The
// opposite leg then reaches forward and the racket-side heel trails,
// followed by the original scissor reversal and controlled flat landing.
const scissorKeys=[0,.10,.19,.29,.39,.62,.82,.94,1];
const scissorFeet=[
 [[-.19,.077,-.07],[.19,.077,.07]],
 [[-.19,.19,.16],[.20,.23,.24]],
 [[-.19,.30,.29],[.21,.34,.36]],
 [[-.19,.28,-.04],[.21,.34,.40]],
 [[-.19,.22,-.30],[.21,.33,.43]],
 [[-.19,.27,.27],[.22,.18,-.35]],
 [[-.21,.14,.22],[.22,.10,-.21]],
 [[-.235,.105,.09],[.235,.082,-.085]],
 [[-.238,.077,.065],[.238,.077,-.065]]
];
const scissorPitch=[[0,0],[.25,.36],[.52,.58],[.32,.50],[.15,.42],[.32,.12],[.13,.025],[.055,.012],[0,0]];
export function sampleJumpSmashFeet(remaining){
 if(!Number.isFinite(remaining)||remaining<=0)return null;const t=clamp(1-remaining/.62,0,1);
 // Keep the final authored stance through touchdown instead of blending
 // back to arbitrary suspended running feet. The end matches the fresh
 // calibrated grounded stance; only the real jump root determines flight.
 const weight=clamp(t/.11,0,1),blend=weight*weight*(3-2*weight);
 return {progress:t,weight:blend,feet:[0,1].map(side=>[0,1,2].map(axis=>cubic(scissorKeys,scissorFeet.map(p=>p[side][axis]),t))),pitch:[0,1].map(side=>cubic(scissorKeys,scissorPitch.map(p=>p[side]),t))};
}

// The takeoff itself starts the high non-racket-arm pointing gesture, even
// if a player has not yet charged the aerial smash button. A real impact
// still immediately owns the release pose; the runtime's normal pose filter
// supplies continuity from the grounded setup into this reach.
export function jumpSmashCounterbalance(remaining){
 if(!Number.isFinite(remaining)||remaining<=0)return null;const t=clamp(1-remaining/.62,0,1),release=clamp((t-.40)/.25,0,1);
 return {off:[-.22,1.87,-.30],weight:1-release*release*(3-2*release)};
}

// Landing preparation removes the overhead extension gradually *before*
// ground re-entry; holding the blend through the short swing tail prevents
// the abrupt 12.5cm hip-extension reset when the stroke finishes.
export function sampleJumpLandingBlend(remaining,seen,followThrough){
 if(!seen||!followThrough)return 0;if(remaining<=0)return 1;const t=clamp(1-remaining/.62,0,1),k=clamp((t-.72)/.25,0,1);return k*k*(3-2*k);
}
// Full-body visual phase accents around the existing ballistic jump.
// The jump clock, contact height and actual player root remain untouched.
// Pre-impact reach is tapered near the real shuttle; landing compression
// is a separate spring-like crouch with zero displacement at both ends.
export function sampleJumpSmashBody(remaining,{landingAge=null,armed=false,remainingToContact=null,struck=false}={}){
 const neutral={height:0,hipPitch:0,chestPitch:0,twist:0,roll:0,ready:0};
 if(Number.isFinite(landingAge)&&landingAge>=0&&landingAge<.24){
  const t=clamp(landingAge/.24,0,1),c=Math.pow(Math.sin(Math.PI*t),1.25);
  return {...neutral,height:-.085*c,hipPitch:.15*c,chestPitch:.13*c};
 }
 if(!(remaining>0)||struck)return neutral;
 const t=clamp(1-remaining/.62,0,1),keys=[0,.10,.21,.38,.55,.78,1];
 const a=armed&&Number.isFinite(remainingToContact)?clamp(remainingToContact/.095,0,1):1,g=a*a*(3-2*a),at=values=>cubic(keys,values,t)*g;
 return {
  height:at([0,-.055,.014,.032,.008,0,0]),
  hipPitch:at([0,.16,.025,-.055,-.01,0,0]),
  chestPitch:at([0,.06,-.14,-.19,-.05,0,0]),
  twist:at([0,.09,.24,.20,.06,0,0]),
  roll:at([0,-.03,-.105,-.09,-.025,0,0]),
  ready:clamp(cubic(keys,[0,.30,.64,.74,.59,.22,0],t),0,1)
 };
}
// Both service shoes remain locked. The right-handed athlete loads the
// forward racket foot gently, then returns to neutral after the strike.
export function sampleServiceLoad(previous=0,{serving=false,following=false,dt=1/60}={}){
 const target=serving||following?1:0,k=1-Math.exp(-clamp(dt,0,.05)*(target?9:11)),load=previous+(target-previous)*k;return {load,side:.018*load,forward:.035*load};
}
