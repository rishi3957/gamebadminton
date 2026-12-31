/* The actual adaptive decision function with mocked frame samples only. */
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8');
const defs=src.slice(src.indexOf('const autoPreferredFloor='),src.indexOf("let qualityMode="));
const adapt=src.slice(src.indexOf('function adaptGraphics(raw){'),src.indexOf('\nconst profileEnabled='));
assert.ok(defs.includes('autoInitialScale')&&adapt.includes('severeWindows'));
function test(device,mode='auto'){
 const ctx=vm.createContext({deviceScale:device,qualityMode:mode,Math,Number,document:{hidden:false},paused:false,phase:'flight',renderer:{setPixelRatio(x){ctx.changes.push(x)}},changes:[],setSceneDetail(){throw Error('detail changed autonomously')},qualityFrames:0,qualitySeconds:0,severeWindows:0,recoveryWindows:0,fastWindows:0,autoLowDetail:device>1.25,pendingRenderScale:null});
 vm.runInContext(defs+'\n'+adapt+'\nvar renderScale=qualityMode==="high"?deviceScale:qualityMode==="low"?.7:autoInitialScale();',ctx);
 const feed=(dt,n)=>vm.runInContext(`for(let i=0;i<${n};i++)adaptGraphics(${dt})`,ctx);return {ctx,feed};
}
for(const device of [1,2,3]){
 const {ctx:c,feed}=test(Math.min(2,device));
 const floor=device>=1.5?.90:1,start=c.renderScale,detail=c.autoLowDetail;assert.equal(start,Math.min(1.35,device));
 feed(.075,34);assert.equal(c.renderScale,start,'no backing change during flight');assert.equal(c.changes.length,0);
 feed(.075,34);assert.equal(c.renderScale,start);assert.equal(c.autoLowDetail,detail);assert.equal(c.changes.length,0);
 c.phase='point';feed(1/60,1);assert.equal(c.renderScale,floor,'apply sustained degradation after point');assert.equal(c.pendingRenderScale,null);
 c.phase='flight';feed(1/40,310);assert.equal(c.renderScale,floor);assert.equal(c.autoLowDetail,detail);
 c.phase='ready';feed(1/60,1);assert.ok(c.renderScale>=Math.min(1.2,device),'good windows restore between rallies');
 c.phase='flight';const before=c.renderScale;feed(1/60,600);assert.equal(c.renderScale,before);
 c.phase='point';feed(1/60,1);assert.ok(c.renderScale<=Math.min(device,2)&&c.renderScale>=Math.min(1.2,device));assert.ok(c.changes.every(v=>v>=floor));
 const end=c.renderScale;c.document.hidden=true;feed(.5,30);assert.equal(c.renderScale,end);
 for(const mode of ['high','low']){const q=test(Math.min(2,device),mode),start=q.ctx.renderScale;q.feed(.5,40);assert.equal(q.ctx.renderScale,start);assert.equal(q.ctx.changes.length,0);}
}
const stall=test(2);stall.feed(1.3,6);assert.equal(stall.ctx.renderScale,1.35);assert.equal(stall.ctx.pendingRenderScale,.9);stall.ctx.paused=true;stall.ctx.phase='point';stall.feed(1/60,500);assert.equal(stall.ctx.renderScale,1.35);assert.equal(stall.ctx.fastWindows,0);stall.ctx.paused=false;stall.feed(1/60,1);assert.equal(stall.ctx.renderScale,.9);
console.log('STABLE ADAPTIVE POLICY PASS: fixed look, deferred resolution, standstill/hidden safety, manual modes');
