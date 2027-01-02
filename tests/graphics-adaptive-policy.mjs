/* Actual match graphics policy extracted from game.js with mocked viewport
 * and renderer. No artificial match state is introduced into production. */
import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const src=fs.readFileSync(new URL('../game.js',import.meta.url),'utf8');
const funcs=src.slice(src.indexOf('function graphicsScaleFor('),src.indexOf('\nconst perfParams='));
assert.ok(!src.includes('function adaptGraphics('),'no FPS-driven graphics quality change');
assert.ok(!src.includes('showRuntimeFallback('),'3D matches never render the Lite recovery view');
for(const deviceScale of [1,1.5,2])for(const mode of ['auto','high','low']){
 const c=vm.createContext({deviceScale,fullAndroidGraphics:false,qualityMode:mode,renderScale:0,matchGraphicsLock:null,nextGraphicsMode:null,autoLowDetail:false,smoothed:60,crowdAtlasReady:true,crowdPhotoLocked:null,walkoutBacking:false,phase:'menu',broadcastLock:null,changes:[],webglContextLost:false,renderer:{getContext(){return {isContextLost:()=>false}},setPixelRatio(x){c.changes.push(x)}},autoInitialScale:()=>Math.min(deviceScale,1.35),highBackingScale:()=>deviceScale,setSceneDetail(){},localStorage:{setItem(){}}});
 vm.runInContext(funcs,c);vm.runInContext('lockMatchGraphics()',c);
 const locked={mode:c.qualityMode,scale:c.renderScale,detail:c.autoLowDetail,photo:c.crowdPhotoLocked},changes=c.changes.length;
 assert.equal(locked.scale,mode==='low'?.7:mode==='high'?deviceScale:Math.min(deviceScale,1.35));
 const next=mode==='low'?'high':'low';
 for(const phase of ['ready','flight','point','interval','nextgame','ending','recovery']){
  c.phase=phase;c.smoothed=8;c.crowdAtlasReady=false;
  vm.runInContext(`setGraphicsQuality("${next}")`,c);
  assert.deepEqual({mode:c.qualityMode,scale:c.renderScale,detail:c.autoLowDetail,photo:c.crowdPhotoLocked},locked);
  assert.equal(c.nextGraphicsMode,next);assert.equal(c.changes.length,changes);
 }
 c.phase='result';c.broadcastLock={kind:'replay'};vm.runInContext(`setGraphicsQuality("${next}")`,c);assert.equal(c.qualityMode,mode);
 c.broadcastLock=null;vm.runInContext('lockMatchGraphics()',c);assert.equal(c.qualityMode,next);assert.equal(c.nextGraphicsMode,null);assert.equal(c.matchGraphicsLock.mode,next);
 vm.runInContext('unlockMatchGraphics()',c);assert.equal(c.matchGraphicsLock,null);
 c.phase='menu';vm.runInContext('setGraphicsQuality("auto")',c);assert.equal(c.qualityMode,'auto');
}
console.log('V129 MATCH GRAPHICS LOCK PASS: every phase, replay, queued setting, next match, no FPS downgrade or Lite recovery');
