// Staged deployment entry point. Bundle shared modules with tools/build-referee-edge.mjs.
// Never publish service-role credentials or use a browser-provided user ID.
import {createRefereeHttp} from './referee-http.mjs';
const url=Deno.env.get('SUPABASE_URL');
const anon=Deno.env.get('SUPABASE_ANON_KEY');
const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
if(!url||!anon||!service)throw Error('Missing trusted runtime configuration');
const authenticate=async(token:string)=>{
 const res=await fetch(url+'/auth/v1/user',{headers:{apikey:anon,authorization:'Bearer '+token}});
 if(!res.ok)return null;
 return (await res.json()).id;
};
const rpc=async(name:string,params:Record<string,unknown>)=>{
 const res=await fetch(url+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:service,authorization:'Bearer '+service,'content-type':'application/json'},body:JSON.stringify(params)});
 if(!res.ok)throw Error('Trusted RPC failed');
 return res.json();
};
Deno.serve(createRefereeHttp({authenticate,rpc}));
