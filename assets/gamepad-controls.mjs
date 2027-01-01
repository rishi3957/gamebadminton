/* W3C standard gamepad controls. Poll actual navigator.getGamepads(); no
 * simulated key events and no independent shot/physics authority. */
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const GAMEPAD_MAPPING=Object.freeze({shots:{0:'attack',2:'defend',1:'smash'},actions:{3:'jump',4:'split',5:'sprint',6:'lunge',7:'dive'},pause:9});
export function radialStick(x,z,deadZone=.18){
 x=Number.isFinite(x)?clamp(x,-1,1):0;z=Number.isFinite(z)?clamp(z,-1,1):0;
 const radius=Math.hypot(x,z);if(radius<=deadZone)return {x:0,z:0};
 const length=clamp((radius-deadZone)/(1-deadZone),0,1);
 return {x:x/radius*length,z:z/radius*length};
}
export function sanitizeStickAim(value){
 if(!value||typeof value!=='object'||!Number.isFinite(value.x)||!Number.isFinite(value.depth))return null;
 return {x:clamp(value.x,-1,1),depth:clamp(value.depth,-1,1)};
}
const pressed=b=>typeof b==='number'?b>.55:!!b&&(b.pressed||b.value>.55);
const supported=p=>p&&p.connected!==false&&p.mapping==='standard'&&p.axes?.length>=4&&p.buttons?.length>=16;
const zero=()=>({x:0,z:0});
export function createGamepadInput({getGamepads=()=>navigator.getGamepads?.()||[],canControl,canPause,token,onShot,onAction,onPause,onMove=()=>{},onStatus=()=>{},canCharge=()=>true}){
 let identity=null,armed=false,pauseArmed=false,prior=[],charge=null,move=zero(),aim=zero(),status='';
 function publish(next){status=next;onStatus(next);}
 function reset(){armed=false;pauseArmed=false;charge=null;move=zero();aim=zero();onMove(move);}
 function poll(now){
  let pads=[];try{pads=Array.from(getGamepads()||[])}catch{}
  const pad=pads.find(p=>supported(p)&&String(p.index)+':'+p.id===identity)||pads.find(supported);
  if(!pad){if(identity!==null){reset();identity=null;prior=[];}publish('');return;}
  const key=String(pad.index)+':'+pad.id,down=Array.from(pad.buttons,pressed);
  let movement=radialStick(pad.axes[0],pad.axes[1]),direction=radialStick(pad.axes[2],pad.axes[3]);
  const dx=Number(!!down[15])-Number(!!down[14]),dz=Number(!!down[13])-Number(!!down[12]);if(dx||dz)movement=radialStick(dx,dz,0);
  if(key!==identity){reset();identity=key;prior=down;}
  const edge=i=>down[i]&&!prior[i];
  const neutral=!down.some(Boolean)&&!Math.hypot(movement.x,movement.z)&&!Math.hypot(direction.x,direction.z);
  // Start is independently edge-triggered when a match/pause screen owns
  // input, but never carries a held button across connect or a reset.
  if(pauseArmed&&edge(GAMEPAD_MAPPING.pause)&&canPause()){prior=down;reset();onPause();publish('CONTROLLER · START / OPTIONS: RESUME');return;}
  if(!canControl()){const pauseReady=!down[GAMEPAD_MAPPING.pause];reset();pauseArmed=pauseReady;prior=down;publish('CONTROLLER CONNECTED');return;}
  if(!down[GAMEPAD_MAPPING.pause])pauseArmed=true;
  if(!armed){prior=down;if(neutral)armed=true;publish(armed?'CONTROLLER READY':'CONTROLLER · RELEASE CONTROLS');return;}
  move=movement;aim=direction;onMove(move);
  const turn=token();
  if(charge&&charge.token!==turn)charge=null;
  if(charge&&!down[charge.index]){
   const completed=charge;charge=null;
   if(canCharge()&&!Object.keys(GAMEPAD_MAPPING.shots).some(i=>down[i]))onShot(completed.action,Math.max(0,now-completed.started),{...aim});
  }else if(!charge&&canCharge()){
   const edges=Object.entries(GAMEPAD_MAPPING.shots).filter(([i])=>edge(Number(i)));
   if(edges.length===1&&Object.keys(GAMEPAD_MAPPING.shots).filter(i=>down[i]).length===1){
    const [i,action]=edges[0];charge={index:Number(i),action,type:action==='defend'?'drop':action==='smash'?'smash':'forehand',started:now,token:turn};
   }
  }
  for(const [i,action] of Object.entries(GAMEPAD_MAPPING.actions))if(edge(Number(i)))onAction(action);
  prior=down;publish(charge?'CONTROLLER · '+charge.action.toUpperCase()+' HELD':'CONTROLLER READY');
 }
 return {poll,reset,get charge(){return charge},get move(){return {...move}},get aim(){return {...aim}},get connected(){return identity!==null}};
}
