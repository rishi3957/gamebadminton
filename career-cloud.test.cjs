'use strict';
const assert=require('node:assert/strict');
const {CloudCareer,validState,same,registered}=require('./career-cloud.js');
const base=()=>({xp:0,coins:0,claims:0,lastClaim:null,streak:0,wins:0,losses:0,practice:0,titles:0,history:[],owned:['shirt-lime'],cosmetics:{shirtColor:'#befa68',shoeColor:'#e4e8ec',racketColor:'#2c3742'},cup:null});
(async()=>{
const user={id:'owner',email:'fixture@example.invalid'};
let session=null,remote=null,local=base(),calls=0,backup=null;
const copy=x=>JSON.parse(JSON.stringify(x));
const career={getState:()=>copy(local),replaceState:x=>{backup=copy(local);local=copy(x);return true;}};
const client={
 auth:{getSession:async()=>({data:{session}}),signInWithPassword:async()=>({data:{user}}),signUp:async()=>({data:{user,session:null}}),signOut:async()=>{session=null;return {};}},
 from:()=>({select:()=>({maybeSingle:async()=>({data:remote?copy(remote):null})})}),
 rpc:async(n,args)=>{calls++;assert.equal(n,'arena_career_save');if((remote?.revision??0)!==args.p_expected_revision)return {data:{ok:false,conflict:true}};remote={state:copy(args.p_state),revision:(remote?.revision??0)+1,updated_at:new Date().toISOString()};return {data:{ok:true,...copy(remote)}};}
};
const m=new CloudCareer(client,career);
assert.equal(registered({...user,is_anonymous:true}),false);
assert.equal(await m.session(),null);
await assert.rejects(()=>m.load(),/Sign in/);
assert.equal(await m.signup('fixture@example.invalid','not-a-real-password'),false);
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
await m.logout();assert.equal(m.summary().current,false);
session={user:{id:'another',email:'other@example.invalid'}};
await assert.rejects(()=>m.upload(local,2),/Check cloud save again/);
assert.equal(validState(base()),true);
const bad=base();bad.cup={rounds:[[],[],[]],round:0,status:'active'};assert.equal(validState(bad),false);
assert.equal(same({a:1,b:2},{b:2,a:1}),true);
console.log('cloud career: guest, confirmation pending, explicit create, local conflict, revision conflict, backup restore, signout isolation, format PASS');
})().catch(e=>{console.error(e);process.exit(1)});
