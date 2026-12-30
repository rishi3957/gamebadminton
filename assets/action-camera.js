// Original broadcast framing: lead towards the athlete's court side, with
// deeper diagonal views in singles when the player chases a corner. All
// game physics and user-selected camera zoom remain authoritative.
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const smooth=(x)=>x*x*(3-2*x);
export function actionOrbitGoal({x=0,vx=0,z=3.65,targetX=null,enabled=true,narrow=false,wide=false,doubles=false}={}){
 if(!enabled)return 0;
 const lateral=clamp(x/2.6,-1,1),lean=Math.sign(lateral)*smooth(Math.abs(lateral));
 const target=Number.isFinite(targetX)?clamp((targetX-x)/3,-1,1):0;
 // The sideline view opens slightly further as a singles player closes the
 // net; keep doubles deliberately restrained to retain both teammates.
 const front=1-clamp((z-.85)/5.7,0,1),depth=.89+.11*front,max=doubles?.11:narrow?.32:wide?.29:.35;
 return clamp((lean*max+clamp(vx/5.6,-1,1)*.035+target*.028)*depth,-max,max);
}
export function advanceActionOrbit(previous,goal,dt,snap=false){
 if(snap)return goal;
 const elapsed=clamp(Number.isFinite(dt)?dt:0,0,.2),old=Number.isFinite(previous)?previous:0;
 // A predictable bounded slew (under 34°/s) protects camera-relative controls
 // against a sudden change of heading while the athlete changes channels.
 const delta=(goal-old)*(1-Math.exp(-elapsed*3.35));
 return old+clamp(delta,-.58*elapsed,.58*elapsed);
}
// Singles camera depth follows the athlete more closely across the court so
// the front-court player does not shrink to a tiny distant figure. Tight
// landscape framing is still wider than portrait; doubles retain old coverage.
export function actionDepthFollow(z,{portrait=false,desktop=false,landscape=false,doubles=false}={}){
 if(doubles)return clamp((z-3.65)*.36,desktop?-2:-1.1,desktop?2.4:1.2);
 if(portrait)return clamp((z-3.65)*.68,-1.9,1.95);
 if(landscape)return clamp((z-3.65)*.63,-1.7,1.82);
 return clamp((z-3.65)*(desktop?.72:.38),desktop?-2:-1.1,desktop?2.4:1.2);
}
export function contactBeaconHeight({remaining=0,height=1.1,state='move'}={}){
 if(!['move','wait','reach','recover','hit'].includes(state))return 0;
 const lead=clamp(Number.isFinite(remaining)?remaining:0,0,1.25),h=clamp(Number.isFinite(height)?height:1.1,.45,2.75);
 return clamp(.80+.27*h+.13*lead,.90,1.70);
}

// Closer default in wide thumb-controlled singles; reserve the central lane
// for the actual contact ring. Manual camera overrides are still respected.
export function landscapeSinglesFraming(){return {radius:10.05,height:2.96,look:.66,markerSafeX:.60,markerBias:.19,markerBiasMax:.78};}

export {proCourtCameraTarget} from './pro-court-camera.mjs?v=101';
