/* Isolated email callback. Never loads the game or its guest multiplayer session. */
(() => {
'use strict';
const registered=user=>Boolean(user?.id&&!user.is_anonymous&&user.email);
const readLink=hash=>{
 const p=new URLSearchParams(String(hash||'').replace(/^#/,''));
 const type=p.get('type');
 if(p.has('error')||p.has('error_code')||!['signup','recovery','email'].includes(type)||!p.get('access_token')||!p.get('refresh_token'))return null;
 return {type,access_token:p.get('access_token'),refresh_token:p.get('refresh_token')};
};
class ArenaAuthReturn {
 constructor(client){this.client=client;this.mode=null;this.user=null;}
 async begin(link){
  this.mode=null;this.user=null;
  if(!link||!['signup','recovery','email'].includes(link.type)||!link.access_token||!link.refresh_token)throw Error('Invalid link');
  const {data,error}=await this.client.auth.setSession({access_token:link.access_token,refresh_token:link.refresh_token});
  if(error||!data.session||!registered(data.user))throw Error('Invalid link');
  const verified=await this.client.auth.getUser();
  if(verified.error||!registered(verified.data?.user)||verified.data.user.id!==data.user.id)throw Error('Invalid link');
  this.user=verified.data.user;this.mode=link.type==='recovery'?'recovery':'signup';return this.mode;
 }
 async change(password,again){
  if(this.mode!=='recovery'||!this.user)throw Error('Open a valid recovery link');
  if(typeof password!=='string'||password.length<8||password.length>256||password!==again)throw Error('Use matching passwords of 8–256 characters');
  const verified=await this.client.auth.getUser();
  if(verified.error||verified.data?.user?.id!==this.user.id)throw Error('Recovery expired');
  const {data,error}=await this.client.auth.updateUser({password});
  if(error||data.user?.id!==this.user.id)throw Error('Password was not changed');
  this.mode='done';this.user=null;
  // The client uses memory-only storage. Never persist or import this recovery session into the game.
  try{await this.client.auth.signOut({scope:'local'});}catch{}
  return true;
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={readLink,ArenaAuthReturn};
if(typeof document==='undefined')return;
const initialLink=readLink(location.hash);
// Remove sensitive tokens before network imports, even when the link is invalid.
if(location.hash||location.search)history.replaceState(null,'',location.pathname);
const status=document.querySelector('#auth-status'),form=document.querySelector('#auth-reset-form'),title=document.querySelector('#auth-title'),back=document.querySelector('#auth-back');
let model=null,busy=false;
// Another email link may open the same callback document with a new fragment.
// Reload to initialize a fresh memory-only client instead of reusing the previous identity.
window.addEventListener('hashchange',()=>{if(location.hash){if(!busy)location.reload();else history.replaceState(null,'',location.pathname);}});
const say=t=>{status.textContent=t;};
async function start(){
 if(!initialLink){say('This link is invalid or expired. Return to the game and request a new email.');return;}
 try{
  const cfg=window.ARENA_SUPABASE_CONFIG;if(!cfg?.url||!cfg?.anonKey)throw Error('Unavailable');
  const {createClient}=await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/+esm');
  model=new ArenaAuthReturn(createClient(cfg.url,cfg.anonKey,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false,storageKey:'arena-email-callback-memory'}}));
  const mode=await model.begin(initialLink);
  if(mode==='recovery'){title.textContent='Set a new password';say('Your recovery link is verified. Choose a new password.');form.hidden=false;form.querySelector('input').focus();}
  else{title.textContent='Email confirmed';say('Your account email has been confirmed. Return to Cloud Locker and sign in. Your device progress is unchanged.');}
 }catch{say('This email link could not be verified. Return to the game and request a new email.');}
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(busy||!model)return;
 const data=new FormData(form);let pass=String(data.get('password')||''),again=String(data.get('again')||'');
 if(pass!==again){say('Passwords do not match.');return;}
 busy=true;form.querySelector('button').disabled=true;say('Updating password…');
 try{await model.change(pass,again);form.reset();form.hidden=true;title.textContent='Password updated';say('Return to Cloud Locker and sign in with your new password. Device progress was not changed.');back.focus();}
 catch{say('Password was not changed. Try a strong new password, or request a fresh recovery link.');}
 finally{pass='';again='';busy=false;form.querySelector('button').disabled=false;}
});
start();
})();
