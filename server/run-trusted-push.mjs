/* Experimental single-room deployment launcher. Requires a trusted host with
 * TLS reverse proxy and a dedicated Supabase project. Not exposed by Pages.
 * Environment variables only; don't pass secrets on the command line. */
import {createSupabaseRuntime,createTrustedPushGateway} from './trusted-push-gateway.mjs';
const env=process.env;
const runtime=createSupabaseRuntime({url:env.SUPABASE_URL,anonKey:env.SUPABASE_ANON_KEY,serviceKey:env.SUPABASE_SERVICE_ROLE_KEY});
const port=Number(env.ARENA_PUSH_PORT||8080);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid loopback port');
const service=await createTrustedPushGateway({...runtime,code:env.ARENA_EXPERIMENTAL_ROOM,bootstrapToken:env.ARENA_HOST_JWT,port});
// No token, JWT, service key, or room code in logs.
console.log('Trusted referee listening on loopback; TLS reverse proxy required.');
const stop=()=>void service.close().then(()=>process.exit(0));
process.once('SIGINT',stop);process.once('SIGTERM',stop);
const result=await service.result;console.log('Referee ended:',result.status,'ranked:',false);
await service.close();
