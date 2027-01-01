import assert from 'node:assert/strict';
import {createGamepadInput,radialStick,sanitizeStickAim} from '../assets/gamepad-controls.mjs';
import {sanitizeArenaInput} from '../multiplayer.js';
import {planShot} from '../server/match-rules.js';
const button=()=>({pressed:false,value:0});
const state={index:0,id:'QA Standard',mapping:'standard',connected:true,axes:[0,0,0,0],buttons:Array.from({length:17},button)};
let enabled=true,token=1,pause=false,connected=true,moves=[],hits=[],actions=[];
const input=createGamepadInput({getGamepads:()=>connected?[state]:[],canControl:()=>enabled&&!pause,canPause:()=>enabled,token:()=>token,onShot:(...a)=>hits.push(a),onMove:a=>moves.push(a),onAction:a=>actions.push(a),onPause:()=>{pause=!pause}});
const push=(i,down)=>{state.buttons[i]={pressed:down,value:+down}};
assert.deepEqual(radialStick(.12,-.08),{x:0,z:0});assert.ok(Math.abs(Math.hypot(...Object.values(radialStick(1,1)))-1)<1e-8);
input.poll(0);state.axes=[.68,0,1,-.8];input.poll(10);assert.ok(input.move.x>.5&&input.aim.x>.6);
push(0,true);input.poll(20);assert.equal(input.charge.action,'attack');input.poll(120);assert.equal(hits.length,0);
push(0,false);input.poll(220);assert.equal(hits.length,1);assert.equal(hits[0][1],200);assert.ok(hits[0][2].z<-.5);
push(1,true);input.poll(230);token++;input.poll(270);push(1,false);input.poll(290);assert.equal(hits.length,1);
push(2,true);input.poll(300);connected=false;input.poll(320);assert.deepEqual(input.move,{x:0,z:0});connected=true;input.poll(330);push(2,false);state.axes=[0,0,0,0];input.poll(340);assert.equal(hits.length,1);
push(3,true);input.poll(350);input.poll(355);assert.deepEqual(actions,['jump']);push(3,false);input.poll(360);
push(9,true);input.poll(370);assert.equal(pause,true);input.poll(380);assert.equal(pause,true);push(9,false);input.poll(390);push(9,true);input.poll(400);assert.equal(pause,false);push(9,false);input.poll(410);
push(0,true);push(1,true);input.poll(420);assert.equal(input.charge,null);push(0,false);push(1,false);input.poll(430);assert.equal(hits.length,1);
assert.deepEqual(sanitizeStickAim({x:2,depth:-5}),{x:1,depth:-1});assert.equal(sanitizeStickAim({x:NaN,depth:0}),null);
assert.deepEqual(sanitizeArenaInput({action:'shot',shot:'clear',power:.58,stickAim:{x:2,depth:-2}}).stickAim,{x:1,depth:-1});
assert.equal(sanitizeArenaInput({action:'shot',shot:'clear',power:.58,stickAim:{x:2,depth:-2},swipe:{type:'forehand',velocity:2,aim:0}}).stickAim,undefined);
const calc=(stickAim,shoot='clear',side=1,serve=false)=>planShot({start:{x:1*side,y:serve?1.15:2.2,z:2.4*side},side,shot:shoot,stroke:shoot,serve,quality:.95,power:.58,tactical:null,aim:1,controlled:true,jumping:false,energy:100,difficulty:1,mode:'singles',from:0,stickAim,random:()=>.5});
for(const side of [-1,1]){
 const left=calc({x:-1,depth:0},'clear',side),right=calc({x:1,depth:0},'clear',side);
 assert.ok(right.intended.x-left.intended.x>1.5);
 const short=calc({x:0,depth:-1},'clear',side),deep=calc({x:0,depth:1},'clear',side);assert.ok(Math.abs(deep.intended.z)>Math.abs(short.intended.z)+1);
 for(const shot of ['drop','clear'])for(const x of [-1,1]){
  const f=calc({x,depth:0},shot,side,true);assert.equal(Math.sign(f.intended.x),-side);assert.ok(Math.abs(f.intended.x)<2.59);
 }
}
console.log('V158 standard controller deadzones, one-shot edge/release, disconnect and pause neutral gates, analog lane/depth and bounded network aim PASS');
