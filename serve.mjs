import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname,dirname,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'dist');
const types={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json','.png':'image/png','.ogg':'audio/ogg','.md':'text/plain'};
const port=Number(process.env.PORT||4174);
http.createServer(async(req,res)=>{
  if(req.url==='/__revision'){res.writeHead(200,{'Content-Type':'application/json'});res.end('{"revision":0}');return;}
  if(req.url==='/__capture'){req.resume();res.writeHead(204);res.end();return;}
  try{
    const url=new URL(req.url,'http://localhost'),path=resolve(root,'.'+decodeURIComponent(url.pathname==='/'?'/index.html':url.pathname));
    if(!path.startsWith(root+sep)){res.writeHead(403);res.end();return;}
    const data=await readFile(path);res.writeHead(200,{'Content-Type':types[extname(path)]||'application/octet-stream','Cache-Control':'no-store'});res.end(data);
  }catch{res.writeHead(404);res.end('Not found');}
}).listen(port,'127.0.0.1',()=>console.log(`Everwild: http://127.0.0.1:${port}`));
