import http from 'node:http';
import {readFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {WebSocketServer,WebSocket} from 'ws';
import {portableStorage} from './portable-storage.mjs';
import {portableAuth} from './portable-auth.mjs';
import worker from '../server/worker.js';
import {readJson} from '../server/http.js';
import {profileFor} from '../server/profiles.js';
import {actRoom,pulseRoom,socketSnapshot} from '../server/rooms.js';

const root=path.resolve(import.meta.dirname,'../dist'),production=process.env.NODE_ENV==='production'||process.env.REPLIT_DEPLOYMENT==='1';
const env=await portableStorage({directory:path.resolve(process.env.DATA_DIR||'.local/portable'),databaseUrl:process.env.DATABASE_URL,production});
const auth=portableAuth(env,{secure:production,adminAccountId:process.env.ADMIN_ACCOUNT_ID||''});env.REALTIME_ENDPOINT='/realtime';
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
env.ASSETS={async fetch(request){const url=new URL(request.url);let pathname;try{pathname=decodeURIComponent(url.pathname);}catch{return new Response('Bad path',{status:400});}const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));if(!file.startsWith(root+path.sep)||['server','client','.openai'].includes(path.relative(root,file).split(path.sep)[0]))return new Response('Not found',{status:404});try{if(!(await stat(file)).isFile())throw Error();return new Response(await readFile(file),{headers:{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':file.endsWith('.html')?'no-cache':'public, max-age=3600','X-Content-Type-Options':'nosniff'}});}catch{return new Response('Not found',{status:404});}}};
function origin(req){return process.env.PUBLIC_ORIGIN||`${production?'https':'http'}://${req.headers.host}`;}
function requestFor(req){const headers=new Headers();for(const[k,v]of Object.entries(req.headers))if(v&&!k.startsWith('oai-')&&k!=='x-everwild-account-name')headers.set(k,Array.isArray(v)?v.join(','):v);headers.set('x-real-ip',req.socket.remoteAddress||'unknown');const request=new Request(new URL(req.url,origin(req)),{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:req,duplex:'half'}:{})});const account=auth.identity(request);if(account){request.headers.set('oai-authenticated-user-id',account.id);request.headers.set('oai-authenticated-user-email',account.id+'@account.invalid');}return request;}
let activeRequests=0;const server=http.createServer(async(req,res)=>{activeRequests++;try{if(!env.storageHealthy()){res.writeHead(503);res.end('Saving is unavailable. Reconnecting…');return;}const request=requestFor(req),url=new URL(request.url);let response;
 if(url.pathname==='/healthz')response=Response.json({ok:true,realtime:true,persistence:env.durable?'postgres':'local'});
 else if(url.pathname.startsWith('/api/auth/'))response=await auth.handle(request);
 else {const tick=req.method==='POST'&&url.pathname.endsWith('/tick')?await readJson(request):null;const input=tick?new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(tick)}):request;response=await worker.fetch(input,env);if(req.method==='POST'&&response.ok&&(!tick||tick.actions?.some(a=>!['spectate','mineStart','mineStop'].includes(a.type))))await env.flush();}
 res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
 }catch(error){console.error('Request failed:',error.message);res.writeHead(error.status||503,{'Content-Type':'application/json'});res.end(JSON.stringify({error:error.status?error.message:'The server is reconnecting. Please retry.'}));}finally{activeRequests--;}});
const wss=new WebSocketServer({noServer:true,maxPayload:32768,perMessageDeflate:false}),connections=new Set();
server.on('upgrade',(req,socket,head)=>{if(req.url!=='/realtime'||req.headers.origin!==origin(req)||!env.storageHealthy()){socket.write('HTTP/1.1 403 Forbidden\r\n\r\n');socket.destroy();return;}const request=requestFor(req);if(!auth.identity(request)){socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n');socket.destroy();return;}wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,request));});
const send=(c,data)=>{if(c.ws.readyState===WebSocket.OPEN){if(c.ws.bufferedAmount>1000000)c.ws.close(1013,'Connection is too slow');else c.ws.send(JSON.stringify(data));}};
wss.on('connection',(ws,request)=>{const c={ws,request,room:null,profile:null,session:null,query:{},actions:[],chain:Promise.resolve(),pending:0,lastInput:0,rateAt:Date.now(),rate:0};connections.add(c);
 ws.on('message',bytes=>{if(Date.now()-c.rateAt>1000){c.rate=0;c.rateAt=Date.now();}if(++c.rate>45||++c.pending>12){ws.close(1008,'Too many updates');return;}
 c.chain=c.chain.then(async()=>{if(!auth.identity(request)){send(c,{type:'error',error:'Sign in again to play.',rejoin:true});ws.close(1008,'Signed out');return;}const msg=JSON.parse(bytes);if(msg.type==='ping'){send(c,{type:'pong',at:msg.at});return;}
 if(msg.type==='hello'){if(c.room)throw Error('Already connected');if(!['smp','skywars','spleef'].includes(msg.room))throw Error('Unknown room');c.profile=await profileFor(request,env);await socketSnapshot(env,msg.room,c.profile.id,msg.session,{});c.room=msg.room;c.session=msg.session;c.query=msg.sync||{};send(c,{type:'ready'});return;}
 if(msg.type!=='input'||!c.room)throw Error('Join a room first');const packet=msg.packet;if(!packet||packet.session!==c.session)throw Error('Invalid session');c.lastInput=Date.now();c.query=packet.sync||{};const critical=packet.actions?.some(a=>!['spectate','mineStart','mineStop'].includes(a.type));if(critical)c.checkpointPending=true;let result;try{result=await actRoom(env,c.room,c.profile,packet);if(critical)await env.flush();}finally{c.checkpointPending=false;}c.actions.push(...(result.result?.actions||[]));
 }).catch(error=>send(c,{type:'error',error:error.message,rejoin:!!error.details?.rejoin})).finally(()=>c.pending--);});
 ws.on('close',()=>connections.delete(c));ws.on('error',()=>connections.delete(c));
});
let stepping=false;const clock=setInterval(async()=>{if(stepping||!connections.size||!env.storageHealthy())return;stepping=true;try{
 for(const id of new Set([...connections].map(c=>c.room).filter(Boolean)))await pulseRoom(env,id);
 for(const c of connections){if(!c.room||c.checkpointPending||c.ws.readyState!==WebSocket.OPEN)continue;try{if(Date.now()-(c.authAt||0)>1000){if(!auth.identity(c.request)){send(c,{type:'error',error:'Sign in again to play.',rejoin:true});c.ws.close(1008,'Signed out');continue;}c.profile=await profileFor(c.request,env);c.authAt=Date.now();}const data=await socketSnapshot(env,c.room,c.profile.id,c.session,c.query);data.actions=c.actions.splice(0);send(c,{type:'state',data});}catch(error){send(c,{type:'error',error:error.message,rejoin:!!error.details?.rejoin});if(error.details?.rejoin)c.ws.close(1008,'Session ended');}}
 }catch(error){console.error('Room clock:',error.message);}finally{stepping=false;}},50);
const port=Number(process.env.PORT)||3000;server.listen(port,'0.0.0.0',()=>console.log(`Everwild listening on port ${port}; ${env.durable?'durable PostgreSQL':'local SQLite'}; WebSocket rooms at 20 Hz`));
let stopping=false;async function shutdown(){if(stopping)return;stopping=true;clearInterval(clock);const draining=[...connections].map(c=>c.chain);for(const c of connections)c.ws.close(1012,'Server restarting');server.close();while(stepping||activeRequests)await new Promise(resolve=>setTimeout(resolve,10));await Promise.all(draining);try{await env.close();}finally{process.exit(0);}}
process.on('SIGTERM',shutdown);process.on('SIGINT',shutdown);
