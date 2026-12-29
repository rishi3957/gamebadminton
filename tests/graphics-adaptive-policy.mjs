/* Execute the actual adaptive decision functions with mocked frame samples only.
 * Real entry-point quality-link and renderer gates remain separate. */
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8');
const defs=src.slice(src.indexOf('const autoPreferredFloor='),src.indexOf("let qualityMode="));
const adapt=src.slice(src.indexOf('function adaptGraphics(raw){'),src.indexOf('\nconst profileEnabled='));
assert.ok(defs.includes('autoInitialScale')&&adapt.includes('severeWindows'));
function test(device,mode='auto'){
 const ctx=vm.createContext({deviceScale:device,qualityMode:mode,Math,Number,document:{hidden:false},paused:false,phase:'flight',renderer:{setPixelRatio(x){ctx.changes.push(x)}},changes:[],setSceneDetail(){},qualityFrames:0,qualitySeconds:0,severeWindows:0,recoveryWindows:0,fastWindows:0,autoLowDetail:device>1.25});
 vm.runInContext(defs+'\n'+adapt+'\nvar renderScale=qualityMode==="high"?deviceScale:qualityMode==="low"?.7:autoInitialScale();',ctx);
 const feed=(dt,n)=>vm.runInContext(`for(let i=0;i<${n};i++)adaptGraphics(${dt})`,ctx);return {ctx,feed};
}
for(const device of [1,2,3]){
 const {ctx:c,feed}=test(Math.min(2,device));
 const floor=device>=1.5?.90:1;const start=c.renderScale;assert.equal(start,Math.min(1.35,device));
 feed(.075,34);assert.ok(c.renderScale>=Math.min(1.2,device)-1e-8,'one poor window preserves ordinary clarity');
 feed(.075,34);assert.equal(c.renderScale,floor,'sustained severe performance can reduce backing scale');
 feed(.2,40);assert.equal(c.renderScale,floor);assert.ok(c.changes.every(v=>v>=floor));
 feed(1/40,310);assert.ok(c.renderScale>=Math.min(1.2,device),'three good windows restore ordinary clarity');
 feed(1/60,600);assert.ok(c.renderScale<=Math.min(device,2)&&c.renderScale>=Math.min(1.2,device));
 const before=c.renderScale; c.document.hidden=true;feed(.5,30);assert.equal(c.renderScale,before,'hidden interval does not alter quality');
 for(const mode of ['high','low']){const q=test(Math.min(2,device),mode),start=q.ctx.renderScale;q.feed(.5,40);assert.equal(q.ctx.renderScale,start);assert.equal(q.ctx.changes.length,0);}
}
const stall=test(2);stall.feed(1.3,6);assert.equal(stall.ctx.renderScale,.9,'long visible stalls counted safely');stall.ctx.paused=true;stall.feed(1/60,500);assert.equal(stall.ctx.renderScale,.9);assert.equal(stall.ctx.fastWindows,0);
console.log('BALANCED ADAPTIVE POLICY PASS: sustained severe fallback, recovery, hidden/pause, explicit modes');
