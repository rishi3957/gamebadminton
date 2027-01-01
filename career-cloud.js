/* Optional account/cloud backup. Isolated from anonymous multiplayer auth. */
(() => {
'use strict';
const clone=x=>JSON.parse(JSON.stringify(x));
const registered=user=>Boolean(user?.id&&!user.is_anonymous&&user.email);
function canonical(x){
 if(Array.isArray(x))return x.map(canonical);
 if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));
 return x;
}
const appearanceKeys=['skinColor','hairColor','shortsColor','racketGripColor','racketStringColor','racketShaftColor','racketAccentColor'];
// The new fields default to original texture; old backups omitted them.
function comparableState(state){
 if(!state||!state.cosmetics)return state;
 return {...state,cosmetics:{...Object.fromEntries(appearanceKeys.map(k=>[k,null])),...state.cosmetics}};
}
const same=(a,b)=>JSON.stringify(canonical(comparableState(a)))===JSON.stringify(canonical(comparableState(b)));
function validAppearance(key,value){
 const engine=typeof module!=='undefined'&&module.exports?require('./career.js'):globalThis.ArenaCareerEngine;
 return engine?.validAppearance?.(key,value)??(value===null);
}
function validState(x){
 if(!x||typeof x!=='object'||Array.isArray(x))return false;
 const nums=['xp','coins','claims','streak','wins','losses','practice','titles'];
 if(nums.some(k=>!Number.isSafeInteger(x[k])||x[k]<0))return false;
 if(!Array.isArray(x.history)||x.history.length>50||!x.history.every(r=>r&&typeof r==='object'&&!Array.isArray(r)))return false;
 if(!Array.isArray(x.owned)||x.owned.length>30||!x.owned.every(k=>typeof k==='string'))return false;
 if(!x.cosmetics||!['shirtColor','shoeColor','racketColor'].every(k=>typeof x.cosmetics[k]==='string'&&/^#[a-f0-9]{6}$/i.test(x.cosmetics[k])))return false;
 if(appearanceKeys.some(k=>Object.hasOwn(x.cosmetics,k)&&!validAppearance(k,x.cosmetics[k])))return false;
 if(x.cupHistory!==undefined&&(!Array.isArray(x.cupHistory)||x.cupHistory.length>12||!x.cupHistory.every(c=>c&&['won','out'].includes(c.status)&&[0,1,2].includes(c.round)&&Array.isArray(c.rounds)&&c.rounds.length===3&&c.rounds.every((r,i)=>Array.isArray(r)&&r.length===[4,2,1][i]&&r.every(m=>m&&typeof m==='object'&&['a','b','winner','score'].every(k=>m[k]===null||typeof m[k]==='string'))))))return false;
 if(x.cup!==null){
  if(!x.cup||!Array.isArray(x.cup.rounds)||x.cup.rounds.length!==3||!x.cup.rounds.every((r,i)=>Array.isArray(r)&&r.length===[4,2,1][i]&&r.every(m=>m&&typeof m==='object'&&['a','b','winner','score'].every(k=>m[k]===null||typeof m[k]==='string')))||![0,1,2].includes(x.cup.round)||!['active','won','out'].includes(x.cup.status))return false;
 }
 return new TextEncoder().encode(JSON.stringify(x)).length<=65536;
}
class CloudCareer {
 constructor(client,career,redirectTo){this.client=client;this.career=career;this.redirectTo=redirectTo;this.user=null;this.remote=null;this.loadedFor=null;}
 clear(){this.remote=null;this.loadedFor=null;}
 dropUser(){this.user=null;this.clear();}
 async session(){
  const {data,error}=await this.client.auth.getSession();if(error)throw Error('Session unavailable');
  const user=data.session?.user;
  if(!registered(user)){this.dropUser();return null;}
  if(this.user?.id!==user.id)this.clear();
  this.user=user;return user;
 }
 async login(email,password){this.dropUser();const {data,error}=await this.client.auth.signInWithPassword({email,password});if(error||!registered(data.user))throw Error('Sign-in failed');this.user=data.user;return this.user;}
 async signup(email,password){this.dropUser();const {data,error}=await this.client.auth.signUp({email,password,...(this.redirectTo?{options:{emailRedirectTo:this.redirectTo}}:{})});if(error)throw Error('Sign-up failed');if(data.session&&registered(data.user))this.user=data.user;return Boolean(this.user);}
 async requestReset(email){if(!this.redirectTo)throw Error('Recovery unavailable');const {error}=await this.client.auth.resetPasswordForEmail(email,{redirectTo:this.redirectTo});if(error)throw Error('Recovery request failed');}
 async logout(){const {error}=await this.client.auth.signOut({scope:'local'});if(error)throw Error('Could not sign out');this.dropUser();}
 async load(){
  const user=await this.session();if(!user)throw Error('Sign in to view backups');
  this.clear();
  const {data,error}=await this.client.from('arena_career_saves').select('state,revision,updated_at').maybeSingle();
  if(error)throw Error('Cloud save could not be loaded');
  if(data&&(!validState(data.state)||!Number.isSafeInteger(data.revision)||data.revision<1))throw Error('Cloud save has an unsupported format');
  if((await this.session())?.id!==user.id)throw Error('Account changed; refresh');
  this.remote=data?clone(data):null;this.loadedFor=user.id;return this.remote;
 }
 summary(){
  const local=this.career.getState();
  return {local,remote:this.remote?clone(this.remote):null,current:!!this.user&&this.loadedFor===this.user.id,same:!!this.remote&&same(local,this.remote.state)};
 }
 async upload(localSnapshot,revision){
  const user=await this.session();
  if(!user||this.loadedFor!==user.id||(this.remote?.revision??0)!==revision)throw Error('Check cloud save again');
  const local=this.career.getState();
  if(!validState(local)||!same(local,localSnapshot))throw Error('Local progress changed; check again');
  const {data,error}=await this.client.rpc('arena_career_save',{p_state:local,p_expected_revision:revision,p_expected_owner:user.id});
  if(error)throw Error('Cloud save failed');
  if(!data?.ok){this.clear();return 'conflict';}
  if((await this.session())?.id!==user.id)throw Error('Account changed; check backup');
  if(!validState(data.state)||!Number.isSafeInteger(data.revision))throw Error('Cloud response unavailable; refresh');
  this.remote={state:data.state,revision:data.revision,updated_at:data.updated_at};this.loadedFor=user.id;
  return 'saved';
 }
 async restore(localSnapshot,revision){
  const user=await this.session();
  if(!user||this.loadedFor!==user.id||!this.remote||this.remote.revision!==revision)throw Error('Check cloud save again');
  await this.load();
  if(this.loadedFor!==user.id||!this.remote||this.remote.revision!==revision)throw Error('Cloud changed; check again');
  if(!same(this.career.getState(),localSnapshot))throw Error('Local progress changed; check again');
  if(!this.career.replaceState(this.remote.state))throw Error('Could not preserve or restore local data');
  return 'restored';
 }
}
const engine={CloudCareer,validState,same,registered};
if(typeof module!=='undefined'&&module.exports)module.exports=engine;
if(typeof document==='undefined')return;
window.ArenaCloudEngine=engine;
const dialog=document.createElement('dialog');dialog.className='ac-cloud';dialog.setAttribute('aria-label','Cloud career backup');
const mailPublic=window.ARENA_SUPABASE_CONFIG?.accountMailPublic===true;
const directSignup=window.ARENA_SUPABASE_CONFIG?.accountConfirmEmail===false;
const mailNote=(directSignup?' Create an account and play immediately; email ownership is not verified.':'')+(mailPublic?'':' Password recovery email is not available yet. Keep your password safe.');
dialog.innerHTML='<div class="ac-cloud-body"><header><div><small>OPTIONAL ACCOUNT</small><h2>Cloud locker</h2></div><button type="button" data-do="close" aria-label="Close cloud locker">×</button></header><p>Play offline without signing in. Sign in only to back up or transfer your local progress.'+mailNote+'</p><p class="ac-cloud-status" role="status" aria-live="polite">Ready.</p><div class="ac-cloud-main"></div><small class="ac-cloud-note">Private backup only. Client-recorded stats are not verified rankings. Guest multiplayer remains separate.</small></div>';
document.body.append(dialog);
const main=dialog.querySelector('.ac-cloud-main');const status=dialog.querySelector('.ac-cloud-status');let model=null,busy=false,confirm=null,resetMode=false;
const E=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function say(text){status.textContent=text;}
function card(name,record){return '<div class="ac-cloud-card"><small>'+E(name)+'</small>'+(record?'<strong>Level '+(1+Math.floor(record.xp/200))+'</strong><span>'+record.xp+' XP · '+record.coins+' coins</span><span>'+record.wins+' wins · '+record.titles+' cups</span>':'<strong>No backup yet</strong>')+'</div>';}
function localUndo(){
 const prior=window.ArenaCareer?.previousBackup?.();
 return prior?'<button data-do="prepare-undo" class="ac-cloud-text">Recover previous device copy</button>':'';
}
function confirmPanel(){
 if(!confirm)return '';
 const title=confirm.action==='upload'?'Replace the cloud backup?':confirm.action==='restore'?'Replace progress on this device?':'Recover previous device progress?';
 const description=confirm.action==='upload'?'Your current local progress will become the private cloud backup. The previous cloud version will be replaced.':'Your current device progress will be replaced by the selected copy. The existing copy will be preserved locally.';
 return '<div class="ac-cloud-confirm"><strong>'+E(title)+'</strong><p>'+E(description)+'</p><button data-do="confirm">Confirm '+E(confirm.action)+'</button><button data-do="cancel" class="ac-cloud-text">Cancel</button></div>';
}
function render(){
 if(!model){main.innerHTML='<button data-do="retry">Connect account service</button>'+localUndo()+confirmPanel();return;}
 if(!model.user&&resetMode){main.innerHTML='<form class="ac-cloud-form"><label>Account email<input name="email" type="email" autocomplete="email" required maxlength="254"></label><button data-do="reset" type="submit">Send recovery link</button></form><button data-do="back-login" class="ac-cloud-text">Back to sign in</button>';return;}
 if(!model.user){main.innerHTML='<form class="ac-cloud-form"><label>Email<input name="email" type="email" autocomplete="email" required maxlength="254"></label><label>Password<input name="password" type="password" autocomplete="current-password" required minlength="8" maxlength="256"></label><div class="ac-cloud-actions"><button data-do="login" type="submit">Sign in</button><button data-do="signup" type="submit">Create account</button></div></form><button data-do="forgot" class="ac-cloud-text">Forgot password?</button><button data-do="guest" class="ac-cloud-text">Continue as guest</button>'+localUndo()+confirmPanel();return;}
 const x=model.summary();
 let actions='';
 if(x.current){
  if(x.same)actions='<p>Local progress matches the cloud backup.</p>';
  else actions='<div class="ac-cloud-actions"><button data-do="prepare-upload">'+(x.remote?'Replace cloud with local':'Back up local progress')+'</button>'+(x.remote?'<button data-do="prepare-restore">Restore cloud to device</button>':'')+'</div>';
 }else actions='<button data-do="read">Check cloud backup</button>';
 main.innerHTML='<div class="ac-cloud-user"><strong>'+E(model.user.email)+'</strong><button data-do="logout" class="ac-cloud-text">Sign out</button></div><div class="ac-cloud-grid">'+card('ON THIS DEVICE',x.local)+card(x.current?'CLOUD'+(x.remote?' · REV '+x.remote.revision:''):'CLOUD · NOT CHECKED',x.current?x.remote?.state:null)+'</div>'+(x.current&&x.remote?'<p class="ac-cloud-time">Backup updated: '+E(new Date(x.remote.updated_at).toLocaleString())+'</p>':'')+actions+'<button data-do="read" class="ac-cloud-text">Refresh backup status</button>'+localUndo()+confirmPanel();
}
async function connect(){
 if(model){await model.session();return;}
 const cfg=window.ARENA_SUPABASE_CONFIG;
 if(!cfg?.url||!cfg?.anonKey)throw Error('Account service not configured');
 if(!window.ArenaCareer?.replaceState)throw Error('Career integration unavailable');
 const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
 const client=createClient(cfg.url,cfg.anonKey,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true,storageKey:'arena-career-account-auth',storage:window.localStorage}});
 model=new CloudCareer(client,window.ArenaCareer,new URL('auth-return.html',location.href).href);await model.session();
}
async function run(task,failure='Account service unavailable. Try again.'){if(busy)return;busy=true;dialog.setAttribute('aria-busy','true');say('Working…');try{await task();}catch(e){say(failure);confirm=null;}finally{busy=false;dialog.removeAttribute('aria-busy');render();}}
async function inspect(){const r=await model.load();say(r?'Cloud backup checked. Choose an action.':'No cloud backup exists. Your local progress is unchanged.');}
function close(){if(!busy){confirm=null;resetMode=false;dialog.close();}}
dialog.addEventListener('cancel',e=>{e.preventDefault();close();});
dialog.addEventListener('submit',e=>{
 e.preventDefault();if(busy||!model)return;let action=e.submitter?.dataset.do||'login';const fields=new FormData(e.target);const email=String(fields.get('email')||'').trim();let password=String(fields.get('password')||'');e.target.reset();
 if(action==='reset'){run(async()=>{await model.requestReset(email);resetMode=false;say('If this account exists and email delivery is available, a recovery link will arrive. Check your inbox.');},'Could not request a recovery link. Try again later.');return;}
 run(async()=>{if(action==='signup'){const signed=await model.signup(email,password);say(signed?'Account created and signed in. Your local progress is unchanged.':'Check your email to confirm the account, then sign in.');}else{await model.login(email,password);say('Signed in. Your local progress is unchanged.');}password='';},action==='signup'?'Account could not be created. Check details or try again.':'Could not sign in. Check your email, password and confirmation status.');
});
dialog.addEventListener('click',e=>{const action=e.target.closest('button')?.dataset.do;if(!action||busy)return;if(action==='close'||action==='guest'){close();return;}
 if(action==='retry'){run(async()=>{await connect();say('Ready.');});return;}
 if(action==='prepare-undo'){confirm={action:'undo',local:window.ArenaCareer.getState(),prior:window.ArenaCareer.previousBackup()};say('Please confirm the recovery.');render();return;}
 if(action==='cancel'){confirm=null;say('Canceled. No changes made.');render();return;}
 if(action==='confirm'&&confirm?.action==='undo'){const chosen=confirm;confirm=null;if(!same(chosen.local,window.ArenaCareer.getState())||!same(chosen.prior,window.ArenaCareer.previousBackup())||!window.ArenaCareer.replaceState(chosen.prior)){say('Local copy changed or recovery failed. No recovery performed.');}else say('Previous device progress recovered.');render();return;}
 if(!model)return;
 if(action==='forgot'&&!model.user){if(!mailPublic){say('Password recovery email is not available yet. Guest play is still available.');return;}resetMode=true;confirm=null;say('Enter your account email to request a password reset.');render();return;}
 if(action==='back-login'){resetMode=false;say('Sign in or create an account.');render();return;}
 if(action==='read'){confirm=null;run(inspect,'Cloud backup could not be checked. Local progress is unchanged.');return;}
 if(action==='logout'){confirm=null;run(async()=>{await model.logout();say('Signed out. Local progress stays on this device.');},'Could not sign out. Try again.');return;}
 if(action==='prepare-upload'||action==='prepare-restore'){const x=model.summary();if(!x.current){say('Check backup status first.');return;}confirm={action:action==='prepare-upload'?'upload':'restore',local:x.local,revision:x.remote?.revision??0};say('Please confirm the selected action.');render();return;}
 if(action==='cancel'){confirm=null;say('Canceled. No changes made.');render();return;}
 if(action==='confirm'&&confirm){const chosen=confirm;confirm=null;run(async()=>{const r=await (chosen.action==='upload'?model.upload(chosen.local,chosen.revision):model.restore(chosen.local,chosen.revision));say(r==='conflict'?'Another device changed the backup. Refresh before choosing again.':r==='saved'?'Backup saved.':'Cloud progress restored on this device.');},'Action not completed. Refresh backup status and try again.');}
});
window.ArenaCloud={open(){if(!dialog.open)dialog.showModal();run(async()=>{await connect();say(model.user?'Signed in. Check your cloud backup.':'Sign in or create an account. Guest play is unchanged.');});}};
})();
