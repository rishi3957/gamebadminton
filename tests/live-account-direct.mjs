// Bounded, explicitly authorized dedicated-project QA only. Creates two synthetic
// accounts with reserved example.com addresses; requires confirmation disabled.
// No real mailbox, no reset email, no service-role key, no public ranking.
import fs from 'node:fs';import assert from 'node:assert/strict';import {randomBytes} from 'node:crypto';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),{createClient}=require('@supabase/supabase-js'),{CloudCareer}=require('../career-cloud.js');
if(process.env.ARENA_LIVE_DIRECT_ACCOUNT_QA!=='1')throw Error('Run only on explicitly authorized Arena direct-signup QA');
const cfg=fs.readFileSync(new URL('../arena-network-config.js',import.meta.url),'utf8'),url=cfg.match(/url:"([^"]+)"/)[1],key=cfg.match(/anonKey:"([^"]+)"/)[1];
assert.equal(url,'https://yskpavnautoyufrkfvql.supabase.co','dedicated Arena only');
const redirect='https://rishi3957.github.io/gamebadminton/auth-return.html',copy=x=>JSON.parse(JSON.stringify(x));
const career=(xp)=>{let local={xp,coins:0,claims:0,lastClaim:null,streak:0,wins:0,losses:0,practice:0,titles:0,history:[],owned:['shirt-lime'],cosmetics:{shirtColor:'#befa68',shoeColor:'#e4e8ec',racketColor:'#2c3742'},cup:null},prior=null;return {getState:()=>copy(local),replaceState:x=>{prior=copy(local);local=copy(x);return true},previousBackup:()=>copy(prior)};};
const make=(store)=>{const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});return {client,model:new CloudCareer(client,store,redirect),store};};
const batch=randomBytes(6).toString('hex'),emailA=`arena-qa-${batch}-a@example.com`,emailB=`arena-qa-${batch}-b@example.com`,passA=randomBytes(24).toString('base64url')+'A9!',passB=randomBytes(24).toString('base64url')+'B9!';
const a=make(career(220)),a2=make(career(555)),b=make(career(900));
try{
 assert.equal(await a.model.signup(emailA,passA),true,'signup must return actual session immediately');assert.ok((await a.model.session())?.id);const ownerA=a.model.user.id;assert.equal(await a.model.load(),null);assert.equal(await a.model.upload(a.model.summary().local,0),'saved');assert.equal(a.model.summary().remote.revision,1);assert.equal(a.model.summary().same,true);
 await a.model.logout();assert.equal(a.store.getState().xp,220);
 await a2.model.login(emailA,passA);assert.equal(a2.store.getState().xp,555,'sign-in does not overwrite local copy');await a2.model.load();assert.equal(a2.model.summary().remote.state.xp,220);assert.equal(a2.store.getState().xp,555);assert.equal(await a2.model.restore(a2.model.summary().local,1),'restored');assert.equal(a2.store.getState().xp,220);assert.equal(a2.store.previousBackup().xp,555);assert.equal(a2.store.replaceState(a2.store.previousBackup()),true);assert.equal(a2.store.getState().xp,555);await a2.model.logout();assert.equal(a2.store.getState().xp,555);
 assert.equal(await b.model.signup(emailB,passB),true,'second direct signup');assert.notEqual(b.model.user.id,ownerA);assert.equal(await b.model.load(),null,'RLS isolates other account');const forged=await b.client.rpc('arena_career_save',{p_state:b.store.getState(),p_expected_revision:1,p_expected_owner:ownerA});assert.ok(forged.error,'wrong expected owner rejected');assert.equal(await b.model.upload(b.model.summary().local,0),'saved');assert.equal(b.model.summary().remote.state.xp,900);
 console.log('LIVE DIRECT SIGNUP/CLOUD LOCKER PASS',JSON.stringify({directSignups:2,relogin:true,explicitUploadRestore:true,rollbackPreserved:true,crossAccountDenied:true,syntheticQaAccounts:[emailA,emailB]}));
}finally{for(const p of [a,a2,b]){await p.client.auth.signOut({scope:'local'}).catch(()=>{});p.client.realtime.disconnect();}}
