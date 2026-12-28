/* Short-lived room routing capability. Does not authenticate a player; the
 * socket must still present an actual Supabase access token and admitted roster.
 * The signing secret stays in the trusted operator/worker environment. */
const enc=new TextEncoder();
const base64url=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const from64=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/').padEnd(Math.ceil(s.length/4)*4,'=')),c=>c.charCodeAt(0));
const keyFor=secret=>crypto.subtle.importKey('raw',enc.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['sign','verify']);
const validCode=code=>typeof code==='string'&&/^\d{6}$/.test(code);
const readySecret=s=>typeof s==='string'&&s.length>=32;
const content=(code,expiry,nonce)=>enc.encode('arena-push-v1:'+code+':'+expiry+':'+nonce);
export async function mintPilotTicket(code,secret,{seconds=900,now=Date.now()}={}){
 if(!validCode(code)||!readySecret(secret)||!Number.isInteger(seconds)||seconds<1||seconds>1800)throw Error('Invalid pilot ticket configuration');
 const expiry=Math.floor(now/1000)+seconds,nonce=base64url(crypto.getRandomValues(new Uint8Array(12)));
 const key=await keyFor(secret),sig=base64url(await crypto.subtle.sign('HMAC',key,content(code,expiry,nonce)));
 return expiry+'.'+nonce+'.'+sig;
}
export async function verifyPilotTicket(code,ticket,secret,{now=Date.now()}={}){
 if(!validCode(code)||!readySecret(secret)||typeof ticket!=='string'||ticket.length>110)return false;
 const match=/^(\d{10})\.([A-Za-z0-9_-]{16})\.([A-Za-z0-9_-]{43})$/.exec(ticket);if(!match)return false;
 const expiry=Number(match[1]),current=Math.floor(now/1000);if(expiry<=current||expiry>current+1800)return false;
 try{return await crypto.subtle.verify('HMAC',await keyFor(secret),from64(match[3]),content(code,expiry,match[2]));}catch{return false;}
}
