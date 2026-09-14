import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { localEnvironment } from './local-runtime.mjs';
import worker from '../server/worker.js';

const root=path.resolve(import.meta.dirname,'../dist'),env=await localEnvironment(path.resolve(import.meta.dirname,'../.local'));
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.json':'application/json','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
env.ASSETS={async fetch(request){const url=new URL(request.url);let pathname;try{pathname=decodeURIComponent(url.pathname);}catch{return new Response('Bad path',{status:400});}const file=path.resolve(root,'.'+pathname+(pathname.endsWith('/')?'index.html':''));if(!file.startsWith(root+path.sep)||['server','client','.openai'].includes(path.relative(root,file).split(path.sep)[0]))return new Response('Not found',{status:404});try{const info=await stat(file);if(!info.isFile())throw Error();return new Response(await readFile(file),{headers:{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-cache'}});}catch{return new Response('Not found',{status:404});}}};
const port=Number(process.env.PORT)||4173;
const server=http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,`http://127.0.0.1:${port}`);
    // This listener only binds loopback. Its fake identity never enters the Worker bundle.
    if(url.pathname==='/signin-with-chatgpt') {
      const user=url.searchParams.get('local_user');
      if(user&&/^[a-zA-Z0-9_-]{1,60}$/.test(user)){res.writeHead(302,{'Set-Cookie':`everwild_dev_user=${user}; HttpOnly; SameSite=Lax; Path=/`,'Location':'/?multiplayer=1'});res.end();return;}
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});res.end('<!doctype html><title>Local multiplayer sign-in</title><body style="background:#222;color:white;font:20px monospace;padding:4rem"><h1>Local test identity</h1><p>This development preview uses a local test account. Published play uses ChatGPT sign-in.</p><form><label>Test account <input name="local_user" required pattern="[a-zA-Z0-9_-]{1,60}" value="player_one"></label><button>Continue</button></form></body>');return;
    }
    const headers=new Headers();for(const[k,v]of Object.entries(req.headers))if(v&&!k.startsWith('oai-'))headers.set(k,Array.isArray(v)?v.join(','):v);
    const user=(req.headers.cookie||'').match(/(?:^|;\s*)everwild_dev_user=([a-zA-Z0-9_-]{1,60})(?:;|$)/)?.[1];
    if(user){headers.set('oai-authenticated-user-id','local:'+user);headers.set('oai-authenticated-user-email',user+'@localhost.invalid');}
    const controller=new AbortController();req.on('aborted',()=>controller.abort());
    const request=new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:req,duplex:'half'}:{}),signal:controller.signal});
    const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));res.end(Buffer.from(await response.arrayBuffer()));
  }catch(error){console.error(error);res.writeHead(500);res.end('Local preview error.');}
});
server.listen(port,'127.0.0.1',()=>console.log(`Everwild multiplayer preview http://127.0.0.1:${port}`));
process.on('SIGINT',()=>server.close(()=>{env.close();process.exit(0);}));
