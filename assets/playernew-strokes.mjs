// Original PlayerNew badminton stroke choreography. No legacy bone curves,
// animation clips or model-specific Euler poses are used here. Coordinates
// are metres in the athlete's court-local frame (+X racket/right, +Y up from
// soles, +Z toward the net); all angles are radians. The rig's anatomical IK
// owns the final legal contact, joint limits and exact stringbed alignment.
const V=(x,y,z)=>[x,y,z];
const RAD=Math.PI/180;
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const ease=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const scale=(v,k)=>v.map(x=>x*k);
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const unit=(a,fallback=[0,1,0])=>{const n=Math.hypot(...a);return n>1e-7?scale(a,1/n):fallback.slice()};
const xyz=v=>Array.isArray(v)&&v.length>=3&&v.slice(0,3).every(Number.isFinite)?v.slice(0,3):v&&[v.x,v.y,v.z].every(Number.isFinite)?[v.x,v.y,v.z]:null;
const pose=(hand,dir,off,elbow,twist=0,lean=0,roll=0,hip=V(0,0,0),hipYaw=0,wrist=0,pitch=0,knee=0)=>({hand,dir,off,elbow,twist:twist*RAD,lean:lean*RAD,roll:roll*RAD,hip,hipYaw:hipYaw*RAD,wristRoll:wrist*RAD,gripPitch:pitch*RAD,kneeBend:knee*RAD});
const ready=pose(V(.34,1.08,.32),V(-.04,.94,.34),V(-.29,1.15,.24),V(.78,-.54,.28),0,4,0,V(0,-.018,0),0,0,0,12);
const split=pose(V(.34,1.12,.30),V(-.07,.94,.31),V(-.31,1.14,.23),V(.79,-.45,.27),0,6,0,V(0,-.035,0),0,0,0,17);
const record=(cock,lead,contact,follow,settle=split,prep=.35)=>({cock,lead,contact,follow,settle,prep});
const alter=(p,fields)=>({...p,...fields});

// Throwing-chain overhead: shoulder is wound away; high elbow leads with
// racket head hanging behind, then elbow/forearm/wrist accelerate. The
// non-racket arm reaches up for balance, drops as chest uncoils.
const overheadCock=pose(V(.48,1.46,-.11),V(.18,-.83,-.55),V(-.29,1.76,.35),V(.80,.48,-.24),-82,-10,10,V(.075,-.105,-.055),-48,-48,-27,37);
const overheadLead=pose(V(.40,1.73,.02),V(.24,-.56,-.79),V(-.35,1.50,.41),V(.65,.68,.18),-36,-7,5,V(.036,-.025,.028),-14,-36,-15,21);
const overheadHit=pose(V(.37,1.87,.30),V(.12,.98,.18),V(-.37,1.17,.25),V(.48,.83,.31),8,7,-4,V(-.02,.032,.105),12,25,-13,8);
const overheadSweep=pose(V(-.33,1.15,.46),V(-.50,-.74,.44),V(-.39,1.04,-.08),V(.18,-.18,.94),52,21,-10,V(-.055,-.038,.16),30,66,-38,23);
const overheadOut=pose(V(-.10,.96,.32),V(-.38,-.58,.72),V(-.32,1.10,.05),V(.56,-.49,.30),20,8,-3,V(-.024,-.034,.08),9,24,-12,16);
const smash=record(overheadCock,overheadLead,overheadHit,overheadSweep,overheadOut,.38);
const clear=record(
 alter(overheadCock,{hand:V(.43,1.48,-.11),off:V(-.25,1.77,.31),hip:V(.065,-.075,-.07)}),
 alter(overheadLead,{hand:V(.42,1.76,.06),lean:-10*RAD}),
 alter(overheadHit,{hand:V(.35,1.87,.24),dir:V(.07,.98,.08),lean:0,wristRoll:14*RAD,gripPitch:10*RAD}),
 pose(V(-.17,1.42,.58),V(-.55,.16,.82),V(-.38,1.18,-.03),V(.14,.02,.96),38,9,-7,V(-.04,.006,.13),25,48,18,18),
 pose(V(.05,1.14,.48),V(-.18,.67,.72),V(-.34,1.12,.09),V(.52,-.43,.51),12,5,-2,V(0,-.02,.07),8,18,8,14),.37);
const forehand=record(
 pose(V(.57,1.20,-.12),V(.45,.37,-.81),V(-.32,1.40,.38),V(.92,.12,-.38),-55,-4,5,V(.08,-.075,-.035),-32,-32,-12,28),
 pose(V(.56,1.38,.15),V(.43,.48,-.72),V(-.34,1.26,.35),V(.88,.32,.30),-22,2,4,V(.05,-.028,.05),-10,-20,-6,18),
 pose(V(.54,1.42,.39),V(.64,.68,.35),V(-.35,1.12,.17),V(.88,.27,.39),10,7,-3,V(-.01,-.002,.09),8,25,5,13),
 pose(V(-.21,1.11,.59),V(-.64,-.18,.75),V(-.38,1.05,-.08),V(.21,-.28,.90),40,15,-8,V(-.05,-.035,.10),22,51,-10,22),
 pose(V(.02,1.05,.43),V(-.20,.55,.81),V(-.31,1.11,.13),V(.63,-.43,.45),15,7,-3,V(0,-.026,.04),7,18,0,15),.28);
const drop=record(overheadCock,alter(overheadLead,{dir:V(.30,.09,-.95),wristRoll:-13*RAD}),
 alter(overheadHit,{hand:V(.37,1.83,.25),dir:V(.10,.99,.10),wristRoll:7*RAD,gripPitch:-5*RAD,lean:3*RAD}),
 pose(V(.12,1.53,.48),V(-.29,.46,.84),V(-.34,1.20,.13),V(.54,.17,.82),25,8,-5,V(-.025,-.012,.10),18,20,-12,14),
 pose(V(.25,1.24,.36),V(-.04,.82,.54),V(-.30,1.16,.20),V(.72,-.35,.46),8,4,-2,V(0,-.022,.05),5,8,-3,14),.38);
const jumpSmash=record(
 alter(overheadCock,{hand:V(.48,1.44,-.15),off:V(-.30,1.82,.32),hip:V(.075,-.18,-.085),kneeBend:55*RAD}),
 alter(overheadLead,{hand:V(.41,1.80,.03),hip:V(.034,.11,.030),kneeBend:8*RAD,lean:-9*RAD}),
 alter(overheadHit,{hand:V(.37,1.92,.31),hip:V(0,.22,.10),kneeBend:12*RAD}),
 alter(overheadSweep,{hand:V(-.34,1.13,.49),hip:V(-.062,.035,.17),kneeBend:22*RAD,lean:24*RAD}),
 alter(overheadOut,{hip:V(-.035,-.13,.12),kneeBend:47*RAD}),.42);

// Backhand: right shoulder travels across left side. Hips precede chest
// opening, high elbow drives forward while forearm supinates outward;
// the racket never needs to pass through the head to find a left contact.
const bhCock=pose(V(-.13,1.43,-.11),V(-.28,-.65,-.71),V(-.58,1.13,-.10),V(-.63,.74,.18),118,0,-13,V(-.11,-.095,.015),77,-58,-14,34);
const bhLead=pose(V(-.27,1.72,.06),V(-.54,-.47,-.70),V(-.48,1.14,-.29),V(-.68,.69,.26),83,0,-10,V(-.12,-.022,.067),43,-39,-10,20);
const bhHit=pose(V(-.37,1.79,.31),V(-.33,.89,.31),V(-.37,1.15,-.26),V(-.64,.61,.46),48,4,-9,V(-.115,.014,.11),24,44,-11,12);
const bhWide=pose(V(.16,1.36,.51),V(.79,-.16,.60),V(-.49,1.11,.13),V(.39,.12,.89),-6,10,6,V(-.065,-.012,.16),-10,83,-20,20);
const bhSettle=pose(V(.39,1.10,.37),V(.32,.56,.76),V(-.37,1.13,.23),V(.74,-.38,.42),-4,7,2,V(-.02,-.035,.05),-3,26,-4,18);
const backhand=record(bhCock,bhLead,
 alter(bhHit,{hand:V(-.38,1.76,.28),dir:V(-.35,.91,.20),wristRoll:31*RAD,gripPitch:13*RAD}),
 alter(bhWide,{hand:V(.11,1.49,.55),dir:V(.81,.27,.51),wristRoll:64*RAD}),bhSettle,.35);
const backhandSmash=record(bhCock,bhLead,bhHit,
 alter(bhWide,{hand:V(.31,1.15,.38),dir:V(.72,-.58,.36),lean:18*RAD,hip:V(-.064,-.05,.15),gripPitch:-36*RAD}),bhSettle,.38);
const backhandDrop=record(bhCock,alter(bhLead,{dir:V(-.62,.06,-.78),wristRoll:-15*RAD}),
 alter(bhHit,{hand:V(-.38,1.77,.28),dir:V(-.29,.95,.11),wristRoll:12*RAD,gripPitch:0}),
 pose(V(-.11,1.50,.46),V(.37,.52,.77),V(-.40,1.15,.02),V(-.25,.28,.92),22,7,-2,V(-.075,-.02,.12),10,27,-6,18),
 alter(bhSettle,{wristRoll:7*RAD}),.35);

// Compact chest-height punch and its left-side thumb-driven counterpart.
const drive=record(
 pose(V(.52,1.32,.02),V(.58,.12,-.81),V(-.41,1.31,.34),V(.90,.01,-.43),-43,5,4,V(.08,-.065,0),-23,-28,0,26),
 pose(V(.55,1.36,.19),V(.77,.12,-.61),V(-.39,1.21,.28),V(.90,.12,.32),-15,7,2,V(.045,-.035,.035),-8,-16,0,20),
 pose(V(.58,1.40,.37),V(.85,.16,.50),V(-.33,1.16,.08),V(.92,.08,.38),8,9,-2,V(.012,-.025,.07),9,29,-2,17),
 pose(V(.03,1.26,.62),V(-.40,.06,.91),V(-.34,1.08,-.06),V(.24,-.15,.95),28,12,-6,V(-.035,-.04,.09),17,47,-5,22),
 split,.21);
const backhandDrive=record(
 pose(V(-.18,1.26,.01),V(-.71,.12,-.70),V(-.47,1.15,-.17),V(-.74,.45,.47),90,5,-7,V(-.095,-.07,.025),58,-38,-4,27),
 pose(V(-.34,1.34,.15),V(-.88,.08,-.46),V(-.43,1.10,-.24),V(-.88,.26,.31),62,6,-6,V(-.10,-.035,.05),32,-22,-2,21),
 pose(V(-.42,1.35,.37),V(-.85,.13,.51),V(-.36,1.10,-.13),V(-.85,.10,.50),33,8,-5,V(-.085,-.025,.08),16,48,1,16),
 pose(V(.20,1.22,.54),V(.72,.09,.68),V(-.42,1.13,.08),V(.38,-.10,.91),-5,9,3,V(-.03,-.036,.10),-8,73,-6,22),
 split,.23);

// Net, forecourt reach and lunge: low open racket face, opposite arm back
// for balance, hip moves over front foot and rises with the flick.
const netCock=pose(V(.37,.88,.24),V(.42,-.70,.57),V(-.37,1.10,-.19),V(.71,-.44,.55),-14,15,2,V(.035,-.09,.09),-12,-24,25,33);
const netLead=pose(V(.42,.99,.43),V(.35,-.53,.77),V(-.43,1.10,-.33),V(.71,-.37,.61),-6,20,1,V(.04,-.12,.15),-4,-15,27,36);
const netHit=pose(V(.43,1.10,.58),V(.20,.24,.95),V(-.48,1.14,-.21),V(.62,-.23,.75),3,21,-2,V(.043,-.13,.19),3,18,31,35);
const netFollow=pose(V(.41,1.23,.56),V(.09,.61,.79),V(-.43,1.13,-.05),V(.63,.07,.76),5,15,0,V(.023,-.06,.17),5,24,20,25);
const net=record(netCock,netLead,netHit,netFollow,split,.22);
const lungeNet=record(
 alter(netCock,{hand:V(.38,.77,.28),hip:V(.065,-.17,.16),lean:25*RAD,kneeBend:44*RAD}),
 alter(netLead,{hand:V(.43,.81,.52),off:V(-.45,.91,-.41),hip:V(.102,-.23,.26),lean:34*RAD,kneeBend:58*RAD}),
 alter(netHit,{hand:V(.49,.93,.72),dir:V(.13,.16,.98),off:V(-.50,.96,-.43),hip:V(.13,-.27,.36),lean:39*RAD,kneeBend:62*RAD}),
 alter(netFollow,{hand:V(.45,1.09,.63),hip:V(.08,-.19,.27),lean:25*RAD,kneeBend:47*RAD}),
 alter(split,{hip:V(.025,-.08,.11),kneeBend:29*RAD}),.25);
const diveNet=record(
 alter(netCock,{hand:V(.40,.67,.35),hip:V(.07,-.20,.14),lean:34*RAD,kneeBend:48*RAD}),
 pose(V(.48,.57,.78),V(.18,-.23,.96),V(-.45,.61,.40),V(.62,-.45,.66),-3,58,10,V(.12,-.41,.48),2,-13,22,53),
 pose(V(.55,.47,1.00),V(.28,.13,.95),V(-.39,.48,.66),V(.52,-.23,.82),3,70,14,V(.16,-.55,.67),5,24,20,38),
 pose(V(.50,.54,.85),V(.10,.60,.79),V(-.34,.54,.56),V(.67,-.08,.72),8,55,10,V(.13,-.43,.57),8,35,19,52),
 pose(V(.33,.84,.45),V(.12,.76,.64),V(-.30,.90,.16),V(.76,-.37,.46),4,25,3,V(.04,-.26,.25),2,12,6,48),.32);
// Low-arm lifts are distinct from overhead clears. Lower the hips and
// racket hand, present an open face below the shuttle, then extend the
// knees and forearm with upward wrist acceleration. A low drop instead
// cushions with a much smaller forward follow-through.
const forehandLift=record(
 pose(V(.43,.79,.12),V(.30,-.82,-.49),V(-.42,1.06,-.18),V(.80,-.56,.22),-32,21,5,V(.064,-.13,.065),-19,-28,34,42),
 pose(V(.48,.88,.30),V(.34,-.70,.63),V(-.46,1.08,-.30),V(.79,-.47,.39),-16,24,3,V(.07,-.16,.14),-8,-17,39,45),
 pose(V(.49,.92,.52),V(.34,-.05,.94),V(-.46,1.16,-.26),V(.73,-.33,.60),1,19,-2,V(.045,-.10,.21),4,32,49,31),
 pose(V(.39,1.46,.54),V(.11,.95,.29),V(-.36,1.24,.01),V(.64,.39,.65),18,5,-4,V(.018,.025,.19),12,59,37,11),
 pose(V(.31,1.21,.39),V(.02,.82,.57),V(-.32,1.16,.17),V(.76,-.22,.52),6,5,-1,V(0,-.025,.07),3,14,13,16),.26);
const backhandLift=record(
 pose(V(-.13,.82,.06),V(-.43,-.80,-.41),V(-.48,1.05,-.22),V(-.69,-.45,.56),70,19,-7,V(-.095,-.13,.07),46,-44,28,40),
 pose(V(-.23,.86,.27),V(-.62,-.60,.50),V(-.41,1.06,-.35),V(-.75,-.34,.56),54,22,-6,V(-.11,-.16,.15),30,-29,34,44),
 pose(V(-.33,.96,.49),V(-.47,.04,.88),V(-.40,1.13,-.32),V(-.71,-.22,.67),31,18,-4,V(-.105,-.10,.20),16,45,49,30),
 pose(V(.04,1.44,.50),V(.21,.95,.23),V(-.42,1.18,-.05),V(-.21,.43,.88),8,6,1,V(-.04,.022,.19),-2,74,32,12),
 pose(V(.30,1.20,.37),V(.15,.83,.54),V(-.33,1.16,.18),V(.69,-.25,.60),2,5,0,V(-.015,-.025,.07),0,19,10,16),.27);
const lowDrop=record(
 pose(V(.37,.78,.23),V(.24,-.72,.65),V(-.39,1.08,-.17),V(.76,-.47,.44),-22,22,2,V(.04,-.13,.09),-13,-17,27,42),
 pose(V(.39,.87,.35),V(.22,-.48,.85),V(-.43,1.07,-.28),V(.72,-.39,.58),-11,24,2,V(.047,-.16,.14),-6,-8,30,45),
 pose(V(.40,.94,.52),V(.15,.08,.98),V(-.42,1.12,-.19),V(.69,-.28,.67),2,21,-1,V(.025,-.13,.20),2,13,26,38),
 pose(V(.35,1.02,.55),V(.06,.40,.91),V(-.36,1.12,.04),V(.70,-.18,.69),8,15,-2,V(.02,-.08,.16),6,20,18,28),
 pose(V(.32,1.11,.37),V(.03,.79,.61),V(-.31,1.15,.16),V(.76,-.40,.45),3,6,0,V(0,-.028,.06),2,6,6,17),.24);

const backhandLowDrop=record(
 pose(V(-.12,.80,.12),V(-.48,-.70,.52),V(-.46,1.05,-.19),V(-.66,-.42,.62),61,22,-6,V(-.086,-.135,.10),38,-30,25,43),
 pose(V(-.23,.87,.30),V(-.48,-.42,.77),V(-.40,1.06,-.30),V(-.73,-.32,.61),45,24,-5,V(-.10,-.16,.15),24,-19,28,44),
 pose(V(-.33,.95,.50),V(-.40,.06,.91),V(-.40,1.11,-.20),V(-.70,-.23,.67),24,21,-4,V(-.09,-.13,.20),12,19,25,37),
 pose(V(-.23,1.05,.53),V(-.12,.44,.89),V(-.39,1.13,.01),V(-.53,-.10,.84),13,14,-2,V(-.06,-.075,.15),5,29,16,27),
 pose(V(.25,1.11,.37),V(.10,.80,.59),V(-.32,1.15,.17),V(.70,-.37,.53),4,6,0,V(-.018,-.03,.06),1,8,6,17),.25);

// Short and flick serves share compact low setup, deliberate release of
// shuttle by opposite hand, then differentiated wrist/follow-through.
const serveCock=pose(V(.12,.96,.28),V(-.35,-.35,.87),V(-.13,1.13,.57),V(.88,-.35,.30),23,10,0,V(-.025,-.048,0),12,-27,14,23);
const serveLead=pose(V(.13,1.00,.36),V(-.25,-.24,.94),V(-.15,1.12,.54),V(.82,-.28,.51),15,10,0,V(-.015,-.04,.022),8,-15,15,20);
const serveHit=pose(V(.13,1.01,.43),V(-.12,.10,.99),V(-.26,1.08,.31),V(.73,-.25,.62),6,9,-1,V(0,-.024,.04),3,17,20,17);
const shortServe=record(serveCock,serveLead,serveHit,
 pose(V(.20,1.08,.49),V(.02,.36,.93),V(-.29,1.12,.19),V(.74,-.17,.64),2,6,0,V(0,-.022,.06),1,23,14,15),split,.25);
const flickServe=record(serveCock,serveLead,
 alter(serveHit,{hand:V(.18,1.09,.43),dir:V(-.08,.34,.94),wristRoll:37*RAD,gripPitch:36*RAD}),
 pose(V(.27,1.43,.53),V(.04,.89,.45),V(-.33,1.11,.12),V(.68,.36,.63),-7,4,-2,V(.015,-.002,.07),-3,62,28,12),
 pose(V(.35,1.24,.38),V(.18,.79,.59),V(-.31,1.13,.18),V(.75,-.18,.51),-3,5,0,V(0,-.017,.04),0,16,10,15),.27);

// Named trick routes are authored separately; no ordinary substitute.
// Behind back travels behind the hips (not through spine), tweener
// lowers the pelvis while passing low between split knees. The deceptive
// overheads have the exact smash load before their late slicing/check.
const behindBack=record(
 pose(V(.47,.99,-.26),V(.37,-.05,-.93),V(-.46,1.17,.26),V(.70,-.36,-.61),-53,16,8,V(.06,-.12,-.01),-31,-38,-8,35),
 pose(V(.22,.93,-.39),V(-.13,-.39,-.91),V(-.49,1.14,.38),V(.65,-.49,-.58),-31,20,5,V(.04,-.15,.04),-15,-21,4,40),
 pose(V(-.13,.95,-.31),V(-.90,.20,.40),V(-.54,1.20,.41),V(.51,-.35,-.78),9,21,-6,V(-.03,-.135,.06),12,52,12,39),
 pose(V(-.30,1.06,-.20),V(-.68,.55,.48),V(-.46,1.13,.29),V(.37,-.16,-.88),38,13,-8,V(-.08,-.075,.065),23,72,14,29),
 pose(V(.26,.98,.16),V(.35,.64,.68),V(-.33,1.13,.15),V(.72,-.39,-.15),11,8,-2,V(-.018,-.037,.034),8,22,3,18),.40);
const tweener=record(
 pose(V(.31,.85,-.13),V(.22,-.76,-.60),V(-.48,.95,.21),V(.56,-.72,-.38),-23,34,6,V(.03,-.27,-.08),-13,-48,19,61),
 pose(V(.12,.70,-.22),V(.10,-.93,-.35),V(-.48,.86,.30),V(.45,-.74,-.50),-10,48,2,V(.01,-.37,-.04),-6,-34,22,73),
 pose(V(.015,.63,-.12),V(.03,-.62,.78),V(-.51,.88,.33),V(.53,-.70,-.48),0,47,0,V(0,-.37,.05),2,35,28,73),
 pose(V(.09,.79,.10),V(.18,.36,.92),V(-.48,.98,.23),V(.58,-.68,.43),8,32,4,V(.02,-.26,.10),6,63,20,55),
 pose(V(.28,.98,.28),V(.14,.72,.68),V(-.35,1.09,.15),V(.74,-.58,.34),5,13,2,V(.01,-.10,.07),3,20,6,30),.39);
const reverseSlice=record(overheadCock,overheadLead,
 alter(overheadHit,{hand:V(.40,1.83,.26),dir:V(.24,.94,.25),wristRoll:-38*RAD,gripPitch:-22*RAD,roll:4*RAD}),
 pose(V(.35,1.37,.57),V(.80,-.21,.56),V(-.35,1.12,.07),V(.82,.09,.56),23,11,7,V(.025,-.01,.11),14,-71,-29,19),
 pose(V(.32,1.14,.40),V(.40,.70,.59),V(-.32,1.14,.19),V(.78,-.37,.44),9,6,2,V(.006,-.03,.04),5,-20,-7,16),.38);
const fakeSmashDrop=record(overheadCock,alter(overheadLead,{dir:V(.24,-.08,-.96),wristRoll:-16*RAD}),
 alter(overheadHit,{hand:V(.37,1.84,.28),dir:V(.09,.98,.19),wristRoll:3*RAD,gripPitch:-7*RAD,lean:4*RAD}),
 pose(V(.14,1.58,.47),V(-.24,.57,.79),V(-.33,1.20,.15),V(.53,.24,.80),24,8,-4,V(-.025,-.01,.10),15,17,-10,16),
 pose(V(.29,1.21,.37),V(-.02,.81,.58),V(-.31,1.16,.21),V(.75,-.35,.43),8,5,-1,V(0,-.023,.04),4,7,-2,15),.38);

const profiles=Object.freeze({clear,forehand,smash,jumpSmash,drop,backhand,backhandSmash,backhandDrop,drive,backhandDrive,net,lungeNet,diveNet,forehandLift,backhandLift,lowDrop,backhandLowDrop,shortServe,flickServe,behindBack,tweener,reverseSlice,fakeSmashDrop});
export const PLAYERNEW_STROKES=Object.freeze(Object.keys(profiles));
export const playerNewPrepDuration=type=>profiles[type]?.prep??.30;
// Normalized 3-phase timeline; separate landmarks give a proximal-to-
// distal whip: hips peak ~.32, torso ~.37, shoulder/hand ~.42, wrist
// stays loaded until .46, then reaches maximum snap through contact .52.
const TRACKS={
 hip:[0,.27,.36,.52,.66,.82,1],hipYaw:[0,.23,.34,.47,.61,.81,1],kneeBend:[0,.29,.40,.52,.66,.83,1],
 twist:[0,.25,.38,.49,.64,.81,1],lean:[0,.28,.40,.52,.68,.83,1],roll:[0,.28,.40,.52,.68,.83,1],
 off:[0,.26,.40,.52,.66,.84,1],elbow:[0,.30,.42,.52,.65,.83,1],hand:[0,.35,.43,.52,.65,.83,1],
 dir:[0,.35,.468,.52,.645,.83,1],wristRoll:[0,.35,.466,.52,.65,.83,1],gripPitch:[0,.35,.46,.52,.65,.83,1]
};
// Monotone cubic Hermite interpolation with harmonic secants. Internal
// tangents are shared across adjacent segments (C1 continuity), zero at
// a genuine reversal, and zero at ready/recovery ends. No linear bone
// Euler tween or snap at a phase boundary.
function scalarTrack(xs,ys,t){
 let i=xs.findIndex(x=>x>t)-1;if(i<0)i=t<=xs[0]?0:xs.length-2;
 const slopes=xs.slice(1).map((x,j)=>(ys[j+1]-ys[j])/(x-xs[j]));
 const tangent=j=>{if(j===0||j===ys.length-1)return 0;const a=slopes[j-1],b=slopes[j];return a*b<=0?0:2*a*b/(a+b);};
 const h=xs[i+1]-xs[i],q=clamp((t-xs[i])/h,0,1),q2=q*q,q3=q2*q;
 return (2*q3-3*q2+1)*ys[i]+(q3-2*q2+q)*h*tangent(i)+(-2*q3+3*q2)*ys[i+1]+(q3-q2)*h*tangent(i+1);
}
function track(key,points,t){
 const xs=TRACKS[key],ys=points.map(p=>p[key]);
 if(key==='dir'){
  // A normalized Cartesian blend can collapse when the racket changes
  // direction by nearly 180 degrees, creating a huge spurious tip spike.
  // Interpolate unwrapped azimuth and elevation on the unit sphere;
  // shared Hermite tangents keep angular velocity continuous.
  const azimuth=[],elevation=[];
  for(const vector of ys){const n=unit(vector);let a=Math.atan2(n[0],n[2]);if(azimuth.length){const prior=azimuth.at(-1);while(a-prior>Math.PI)a-=2*Math.PI;while(a-prior< -Math.PI)a+=2*Math.PI;}azimuth.push(a);elevation.push(Math.asin(clamp(n[1],-1,1)));}
  const a=scalarTrack(xs,azimuth,t),e=scalarTrack(xs,elevation,t),h=Math.cos(e);
  return V(Math.sin(a)*h,Math.sin(e),Math.cos(a)*h);
 }
 return Array.isArray(ys[0])?ys[0].map((_,axis)=>scalarTrack(xs,ys.map(v=>v[axis]),t)):scalarTrack(xs,ys,t);
}
function sampleProfile(p,base,t){
 const points=[base,p.cock,p.lead,p.contact,p.follow,p.settle,base],result={};
 for(const key of Object.keys(TRACKS))result[key]=track(key,points,t);
 return result;
}
const deceptiveFrom={drop:'smash',backhandDrop:'backhandSmash',reverseSlice:'smash',fakeSmashDrop:'smash'};
function authored(type,base,t){
 const p=profiles[type]||forehand,own=sampleProfile(p,base,t),source=deceptiveFrom[type];
 // Identical preparation through .42: a player cannot see the soft or
 // sliced release before the last ~10% of the kinetic whip.
 if(source&&t<.52){const original=sampleProfile(profiles[source],base,t),w=ease((t-.42)/.10);for(const key of Object.keys(own))own[key]=Array.isArray(own[key])?mix(original[key],own[key],w):original[key]+(own[key]-original[key])*w;}
 return own;
}
/**
 * @param {string} type game stroke name
 * @param {'swing'|'dry'|'prep'|'contact'|'post'|'recovery'} phase
 * @param {number} t normalized phase progress; swing/dry use full timeline
 * @param {object} options optional base ready guides and actual local impact
 */
export function samplePlayerNewStroke(type,phase='swing',t=0,{base,impact,duration}={}){
 t=clamp(Number.isFinite(t)?t:0,0,1);
 const global=phase==='prep'?.35*t:phase==='contact'?.52:phase==='post'||phase==='recovery'?.52+.48*t:t;
 const rest={...ready};for(const k of ['hand','off','elbow']){const supplied=xyz(base?.[k]);if(supplied)rest[k]=supplied;}
 const baseTip=xyz(base?.tip),length=clamp(Number.isFinite(base?.racketLength)?base.racketLength:baseTip?Math.hypot(...sub(baseTip,rest.hand)):.62,.45,.85);
 if(baseTip)rest.dir=unit(sub(baseTip,rest.hand));
 const out=type==='ready'||!profiles[type]?{...rest}:authored(type,rest,global);
 const direction=unit(out.dir,rest.dir);
 let hand=out.hand.slice(),tip=add(hand,scale(direction,length));
 // Continuous exact impact anchor only when it genuinely exists. The rig
 // still constrains actual wrist/arm reach and aligns the stringbed.
 const target=xyz(impact)||xyz(impact?.point)||xyz(impact?.contact),outgoing=xyz(impact?.outgoing);
 if(target&&phase!=='dry'&&phase!=='prep'&&type!=='ready'){
  const weight=global<=.52?ease((global-.425)/.095):1-ease((global-.52)/.17);
  const authoredHit=authored(type,rest,.52),contactTip=add(authoredHit.hand,scale(unit(authoredHit.dir),length));
  const delta=scale(sub(target,contactTip),weight);
  hand=add(hand,delta);tip=add(tip,delta);
  if(outgoing){const d=unit(outgoing);out.gripPitch+=weight*clamp(Math.atan2(d[1],Math.hypot(d[0],d[2])),-.6,.6)*.30;out.wristRoll+=weight*clamp(d[0],-1,1)*.16;}
 }
 return {hand,tip,off:out.off.slice(),elbow:unit(out.elbow),twist:out.twist,yaw:out.twist,lean:out.lean,pitch:out.lean,roll:out.roll,hip:out.hip.slice(),hipYaw:out.hipYaw,hipLoad:Math.max(0,-out.hip[1]),tilt:out.lean,kneeBend:out.kneeBend,wristRoll:out.wristRoll,gripPitch:out.gripPitch};
}
