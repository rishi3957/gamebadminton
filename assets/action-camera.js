// Original responsive broadcast framing. The automatic view leans towards the
// athlete's current side of court, with velocity/target anticipation kept small
// enough that the camera-relative joystick remains predictable. It never alters
// physical position, shuttle path, shot timing or user-controlled zoom.
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const smooth=(x)=>x*x*(3-2*x);
export function actionOrbitGoal({x=0,vx=0,z=3.65,targetX=null,enabled=true,narrow=false,wide=false,doubles=false}={}){
 if(!enabled)return 0;
 const lateral=clamp(x/2.6,-1,1),lean=Math.sign(lateral)*smooth(Math.abs(lateral));
 const target=Number.isFinite(targetX)?clamp((targetX-x)/3,-1,1):0;
 // Deep and wide corners benefit most from a slight diagonal view; network
 // and doubles get a reduced orbit to preserve teammate/court framing.
 const depth=.78+.22*clamp((z-.85)/5.7,0,1),max=doubles?.10:narrow?.15:wide?.19:.23;
 return clamp((lean*max+clamp(vx/5.6,-1,1)*.025+target*.023)*depth,-max,max);
}
export function advanceActionOrbit(previous,goal,dt,snap=false){
 if(snap)return goal;
 const elapsed=clamp(Number.isFinite(dt)?dt:0,0,.2),old=Number.isFinite(previous)?previous:0;
 // A critically restrained turn, at most ~30 degrees per second; no instant
 // heading inversion when a feed suddenly goes to the opposite corner.
 const delta=(goal-old)*(1-Math.exp(-elapsed*3.1));
 return old+clamp(delta,-.52*elapsed,.52*elapsed);
}
export function contactBeaconHeight({remaining=0,height=1.1,state='move'}={}){
 if(!['move','wait','reach','recover','hit'].includes(state))return 0;
 const lead=clamp(Number.isFinite(remaining)?remaining:0,0,1.25),h=clamp(Number.isFinite(height)?height:1.1,.45,2.75);
 // Keep the marker visibly grounded, while a taller arrival mast can signal
 // an approaching early/high feed. The ring radius and logical state are fixed.
 return clamp(.80+.27*h+.13*lead,.90,1.70);
}
