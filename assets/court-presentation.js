// Pure presentation helpers: no simulation, scoring, or control decisions.
export const RESULT_COLORS=Object.freeze({in:0x85dfff,out:0xff8d79,fault:0xffbb78});
export function landingPresentation(inBounds,reason,x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z))return null;
 const kind=inBounds?'in':reason==='OUT'?'out':'fault';
 return {kind,label:kind==='in'?'IN':kind==='out'?'OUT':reason==='SERVICE FAULT'?'SERVICE FAULT':'FAULT',x,z};
}
export function athleteState({phase,paused,connected=true,serving,jump=0,airborne=0,lunge=0,dive=0,lungeCooldown=0,diveCooldown=0,racketReady=true,stamina=100,speed=0}){
 if(paused||!connected||!['ready','flight'].includes(phase))return null;
 if(jump>0)return airborne>.025?'AIRBORNE':'JUMP';
 if(dive>0)return 'DIVE';
 if(lunge>0)return 'LUNGE';
 if(!racketReady)return 'RACKET RECOVERY';
 if(diveCooldown>0)return 'DIVE RECOVERY';
 if(lungeCooldown>0)return 'LUNGE RECOVERY';
 if(stamina<30)return 'LOW STAMINA';
 if(speed>.25)return 'MOVING';
 return serving?'SERVING':'READY';
}
export function releasePresentation(grade,power){
 if(!['PERFECT','GOOD','EARLY','LATE','STRETCH'].includes(grade)||!Number.isFinite(power))return null;
 return {grade,power:Math.round(Math.max(0,Math.min(1,power))*100),label:grade+' RELEASE · '+Math.round(Math.max(0,Math.min(1,power))*100)+'%'};
}
// Keep floating non-interactive chips outside every known live control/HUD
// rectangle. The true world ring is never relocated to make space.
export function chipPlacement({x,y,w,h,width,height,obstacles=[]}){
 if(![x,y,w,h,width,height].every(Number.isFinite)||x<0||y<0||x>width||y>height)return null;
 const candidates=[[x+12,y-h*.5],[x-w-12,y-h*.5],[x-w*.5,y-h-9],[x-w*.5,y+10],[x+12,y-h-9],[x-w-12,y-h-9]];
 for(const [left,top] of candidates){
  if(left<4||top<4||left+w>width-4||top+h>height-4)continue;
  if(!obstacles.some(o=>left+w+3>o.left&&left-3<o.right&&top+h+3>o.top&&top-3<o.bottom))return {left,top};
 }
 return null;
}

// Original lighting helpers are part of the render-only presentation layer.
export {ARENA_LIGHTING,lightGroundSlope,createCourtOcclusion} from './arena-lighting.mjs?v=219';
