'use strict';
const assert=require('node:assert/strict');
const {CloudCareer,validState,same,registered}=require('./career-cloud.js');
const base=()=>({xp:0,coins:0,claims:0,lastClaim:null,streak:0,wins:0,losses:0,practice:0,titles:0,history:[],owned:['shirt-lime'],cosmetics:{shirtColor:'#befa68',shoeColor:'#e4e8ec',racketColor:'#2c3742'},cup:null});
(async()=>{
const user={id:'owner',email:'fixture@example.invalid'};
let session=null,remote=null,local=base(),calls=0,backup=null,redirect=null,resetArgs=null;
const copy=x=>JSON.parse(JSON.stringify(x));
const career={getState:()=>copy(local),replaceState:x=>{backup=copy(local);local=copy(x);return true;}};
const client={
 auth:{getSession:async()=>({data:{session}}),signInWithPassword:async()=>({data:{user}}),signUp:async(args)=>{redirect=args.options.emailRedirectTo;return {data:{user,session:null}};},resetPasswordForEmail:async(email,opts)=>{resetArgs={email,...opts};return {data:{}};},signOut:async()=>{session=null;return {};}},
 from:()=>({select:()=>({maybeSingle:async()=>({data:remote?copy(remote):null})})}),
 rpc:async(n,args)=>{calls++;assert.equal(n,'arena_career_save');if((remote?.revision??0)!==args.p_expected_revision)return {data:{ok:false,conflict:true}};remote={state:copy(args.p_state),revision:(remote?.revision??0)+1,updated_at:new Date().toISOString()};return {data:{ok:true,...copy(remote)}};}
};
const callback='https://rishi3957.github.io/gamebadminton/auth-return.html';
const m=new CloudCareer(client,career,callback);
assert.equal(registered({...user,is_anonymous:true}),false);
assert.equal(await m.session(),null);
await assert.rejects(()=>m.load(),/Sign in/);
assert.equal(await m.signup('fixture@example.invalid','not-a-real-password'),false);assert.equal(redirect,callback);await m.requestReset('fixture@example.invalid');assert.deepEqual(resetArgs,{email:'fixture@example.invalid',redirectTo:callback});assert.equal(local.xp,0);assert.equal(calls,0);
session={user};
await m.login('fixture@example.invalid','not-a-real-password');
assert.equal(await m.load(),null);
assert.equal(await m.upload(m.summary().local,0),'saved');
assert.equal(calls,1);
assert.equal(m.summary().same,true);
local.xp=210;
const chosen=m.summary().local;local.xp=220;
await assert.rejects(()=>m.upload(chosen,1),/Local progress changed/);
assert.equal(calls,1);
let now=m.summary();remote.revision=2;
assert.equal(await m.upload(now.local,1),'conflict');
assert.equal(m.summary().current,false);
await m.load();
assert.equal(await m.restore(m.summary().local,2),'restored');
assert.equal(local.xp,0);assert.equal(backup.xp,220);
// Same account, separate local device B: signin does not alter B; explicit restore only.
const beforeB=calls;const deviceA=copy(local);let deviceB=base();deviceB.xp=555;let bBackup=null;
const b=new CloudCareer(client,{getState:()=>copy(deviceB),replaceState:x=>{bBackup=copy(deviceB);deviceB=copy(x);return true;}},callback);
await b.login('fixture@example.invalid','not-a-real-password');assert.equal(deviceB.xp,555);await b.load();assert.equal(deviceB.xp,555);await b.restore(b.summary().local,2);assert.deepEqual(deviceB,deviceA);assert.equal(bBackup.xp,555);assert.equal(calls,beforeB);
await b.logout();assert.deepEqual(deviceB,deviceA);await m.logout();assert.equal(m.summary().current,false);
session={user:{id:'another',email:'other@example.invalid'}};
await assert.rejects(()=>m.upload(local,2),/Check cloud save again/);
assert.equal(validState(base()),true);
const bad=base();bad.cup={rounds:[[],[],[]],round:0,status:'active'};assert.equal(validState(bad),false);
assert.equal(same({a:1,b:2},{b:2,a:1}),true);
console.log('cloud career: guest, confirmation pending, explicit create, local conflict, revision conflict, backup restore, signout isolation, format PASS');
})().catch(e=>{console.error(e);process.exit(1)});
const cosmeticEngine=require('./career.js');
const old=base(),newDefaults={...old,cosmetics:{...old.cosmetics,skinColor:null,hairColor:null,shortsColor:null}};
assert.equal(validState(old),true);
assert.equal(validState(newDefaults),true);
assert.equal(same(old,newDefaults),true,'legacy omitted fields equal new original settings');
const updated=cosmeticEngine.fresh();cosmeticEngine.chooseAppearance(updated,'skinColor','#855436');cosmeticEngine.chooseAppearance(updated,'hairColor','#65412b');cosmeticEngine.chooseAppearance(updated,'shortsColor','#20374c');
assert.equal(cosmeticEngine.chooseAppearance(updated,'racketGripColor','#22252d'),true);
assert.equal(cosmeticEngine.chooseAppearance(updated,'racketStringColor','#f38aab'),true);
assert.equal(cosmeticEngine.chooseAppearance(updated,'racketShaftColor','#ffbf5f'),true);
assert.equal(cosmeticEngine.chooseAppearance(updated,'racketAccentColor','#67d9ff'),true);
assert.equal(validState(updated),true);
const invalidGear={...updated,cosmetics:{...updated.cosmetics,racketGripColor:'<script>'}};assert.equal(validState(invalidGear),false);
assert.equal(same(updated,cosmeticEngine.fresh()),false);
updated.cosmetics.skinColor='#ffffff';assert.equal(validState(updated),false);
updated.cosmetics.skinColor='<script>';assert.equal(validState(updated),false);
console.log('CLOUD APPEARANCE PASS: legacy original normalization, validated optional palette fields');
