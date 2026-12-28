/* Trusted network adapter; works in Node and Web-standard worker runtimes. */
export function createSupabaseRuntime({url,anonKey,serviceKey}){
 if(!url||!anonKey||!serviceKey||!url.startsWith('https://'))throw Error('Missing trusted Supabase runtime');
 return {
  async authenticate(token){const r=await fetch(url+'/auth/v1/user',{headers:{apikey:anonKey,authorization:'Bearer '+token},signal:AbortSignal.timeout(5000)});return r.ok?(await r.json()).id:null;},
  async rpc(name,args){const r=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:serviceKey,authorization:'Bearer '+serviceKey,'content-type':'application/json'},body:JSON.stringify(args),signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('Trusted storage operation failed');return r.json();}
 };
}
