/* Loopback Node adapter for platform-neutral trusted push referee.
 * Staged; deployment requires a TLS-terminating reverse proxy. */
import http from 'node:http';
import {WebSocketServer} from 'ws';
import {createTrustedPushSession} from './trusted-push-session.mjs';
export {createSupabaseRuntime} from './supabase-referee-runtime.mjs';
export async function createTrustedPushGateway({port=0,...options}){
 const session=await createTrustedPushSession(options);
 const server=http.createServer((_req,res)=>{res.writeHead(404);res.end('Referee WebSocket only');});
 const sockets=new WebSocketServer({noServer:true,maxPayload:8192,perMessageDeflate:false});
 server.on('upgrade',(req,socket,head)=>{if(req.url!=='/referee'){socket.destroy();return;}sockets.handleUpgrade(req,socket,head,ws=>sockets.emit('connection',ws));});
 sockets.on('connection',ws=>session.attachSocket(ws));
 try{await new Promise((ok,bad)=>{server.once('error',bad);server.listen(port,'127.0.0.1',ok);});}
 catch(e){await session.close();throw e;}
 return {url:'ws://127.0.0.1:'+server.address().port+'/referee',result:session.result,async close(){
  await session.close();for(const ws of sockets.clients)ws.terminate();
  await new Promise(r=>sockets.close(()=>r()));await new Promise(r=>server.close(()=>r()));
 }};
}
