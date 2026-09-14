import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import net from 'node:net';
import {createHash,randomUUID} from 'node:crypto';
import {Client} from 'pg';
import {WebSocket} from 'ws';
import {portableStorage} from '../scripts/portable-storage.mjs';
import {portableAuth} from '../scripts/portable-auth.mjs';
import worker from '../server/worker.js';

const wait=ms=>new Promise(r=>setTimeout(r,ms));
const digest=s=>createHash('sha256').update(s).digest('hex');
const origin='http://game.test';
const password='a-real-test-password-42';
function authRequest(action,data,headers={}){return new Request(origin+'/api/auth/'+action,{method:'POST',headers:{'Content-Type':'application/json','X-Everwild-Client':'1',Origin:origin,...headers},body:JSON.stringify(data)});}
async function localFixture(){const dir=await mkdtemp(path.join(os.tmpdir(),'everwild-portable-'));const env=await portableStorage({directory:dir});return{env,dir,async close(){await env.close();await rm(dir,{recursive:true,force:true});}};}
async function freePort(){const s=net.createServer();s.listen(0,'127.0.0.1');await once(s,'listening');const port=s.address().port;await new Promise(r=>s.close(r));return port;}

test('portable production refuses an ephemeral-only database',async()=>{await assert.rejects(portableStorage({directory:os.tmpdir(),production:true}),/DATABASE_URL/);});

test('portable auth hashes passwords and sessions; case-insensitive login, expiry, logout and header spoofing',async()=>{
 const f=await localFixture();try{const auth=portableAuth(f.env,{secure:true});
 const registered=await auth.handle(authRequest('register',{name:'Tester',password}));assert.equal(registered.status,200);const cookie=registered.headers.get('set-cookie');assert.match(cookie,/HttpOnly/);assert.match(cookie,/SameSite=Lax/);assert.match(cookie,/Secure/);const token=cookie.match(/everwild_session=([^;]+)/)[1];
 const account=f.env.sqlite.prepare('SELECT * FROM accounts').get();assert.notEqual(account.password_hash,password);assert.match(account.password_hash,/^[a-f0-9]{32}:[a-f0-9]{128}$/);assert.equal(f.env.sqlite.prepare('SELECT token FROM sessions').get().token,digest(token));
 assert.equal(auth.identity(new Request(origin,{headers:{Cookie:cookie}})).id,account.id);assert.equal(auth.identity(new Request(origin,{headers:{'oai-authenticated-user-id':account.id,'oai-authenticated-user-email':'x@y.invalid','x-everwild-account-name':'tester'}})),null);
 assert.equal((await auth.handle(authRequest('register',{name:'TESTER',password}))).status,409);
 assert.equal((await auth.handle(authRequest('login',{name:'TESTER',password:'wrong-password-42'}))).status,401);
 assert.equal((await auth.handle(authRequest('login',{name:'TESTER',password}))).status,200);
 f.env.sqlite.prepare('UPDATE sessions SET expires_at=0 WHERE token=?').run(digest(token));assert.equal(auth.identity(new Request(origin,{headers:{Cookie:cookie}})),null);
 const login=await auth.handle(authRequest('login',{name:'tester',password}));const activeCookie=login.headers.get('set-cookie');assert.ok(auth.identity(new Request(origin,{headers:{Cookie:activeCookie}})));
 const logout=await auth.handle(authRequest('logout',{}, {Cookie:activeCookie}));assert.equal(logout.status,200);assert.match(logout.headers.get('set-cookie'),/Max-Age=0/);assert.equal(auth.identity(new Request(origin,{headers:{Cookie:activeCookie}})),null);
 }finally{await f.close();}
});

test('portable auth rejects cross-origin, cross-site, absent client marker, and excessive attempts',async()=>{const f=await localFixture();try{const auth=portableAuth(f.env,{});
 for(const headers of [{Origin:'https://evil.test'},{'Sec-Fetch-Site':'cross-site'},{'X-Everwild-Client':''}])assert.equal((await auth.handle(authRequest('register',{name:'Blocked',password},headers))).status,403);
 assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM accounts').get().n,0);
 for(let i=0;i<10;i++)assert.equal((await auth.handle(authRequest('login',{name:'Unknown',password}))).status,401);assert.equal((await auth.handle(authRequest('login',{name:'Unknown',password}))).status,429);
 }finally{await f.close();}});

test('portable auth treats JSON null as a bad request',async()=>{const f=await localFixture();try{const auth=portableAuth(f.env,{});assert.equal((await auth.handle(authRequest('login',null))).status,400);}finally{await f.close();}});

test('local portable accounts, sessions and binary skins survive close/reopen',async()=>{const f=await localFixture();let current=f.env;try{
 const auth=portableAuth(current,{});const r=await auth.handle(authRequest('register',{name:'Stored',password}));const cookie=r.headers.get('set-cookie');const bytes=Buffer.from([0,1,127,128,255]);await current.BUCKET.put('skins/custom.png',bytes);await current.close();
 current=await portableStorage({directory:f.dir});assert.ok(portableAuth(current,{}).identity(new Request(origin,{headers:{Cookie:cookie}})));assert.deepEqual(Buffer.from((await current.BUCKET.get('skins/custom.png')).body),bytes);await current.BUCKET.delete('skins/custom.png');assert.equal(await current.BUCKET.get('skins/custom.png'),null);
 }finally{await current.close();await rm(f.dir,{recursive:true,force:true});}});

test('portable admin privilege follows immutable account ID, including concurrent profile claims',async()=>{const f=await localFixture();try{
 const auth=portableAuth(f.env,{});const owner=await auth.handle(authRequest('register',{name:'OwnerLogin',password})),impostor=await auth.handle(authRequest('register',{name:'jenwin',password}));const ownerId=auth.identity(new Request(origin,{headers:{Cookie:owner.headers.get('set-cookie')}})).id,impostorId=auth.identity(new Request(origin,{headers:{Cookie:impostor.headers.get('set-cookie')}})).id;
 portableAuth(f.env,{adminAccountId:ownerId});const profile=async(id,name)=>{const r=await worker.fetch(new Request(origin+'/api/profile',{method:'POST',headers:{'Content-Type':'application/json','X-Everwild-Client':'1',Origin:origin,'oai-authenticated-user-id':id,'oai-authenticated-user-email':id+'@test.invalid'},body:JSON.stringify({name})}),f.env);assert.equal(r.status,201);return(await r.json()).profile;};
 const claims=await Promise.all([profile(impostorId,'jenwin'),profile(impostorId,'jenwin')]);assert.ok(claims.every(p=>p.admin===false));assert.equal((await profile(ownerId,'Captain')).admin,true);assert.notEqual(ownerId,impostorId);
 }finally{await f.close();}});

async function serverFixture(databaseUrl=''){const port=await freePort(),dir=await mkdtemp(path.join(os.tmpdir(),'everwild-production-test-')),base='http://127.0.0.1:'+port;const child=spawn(process.execPath,['scripts/serve-production.mjs'],{cwd:path.resolve(import.meta.dirname,'..'),env:{...process.env,NODE_ENV:'test',REPLIT_DEPLOYMENT:'',DATABASE_URL:databaseUrl,DATA_DIR:dir,PORT:String(port),PUBLIC_ORIGIN:base,ADMIN_USERNAME:'owner'},stdio:['ignore','pipe','pipe'],windowsHide:true});let output='';child.stdout.on('data',s=>output+=s);child.stderr.on('data',s=>output+=s);const deadline=Date.now()+15000;while(Date.now()<deadline){if(child.exitCode!==null)throw Error(output);try{if((await fetch(base+'/healthz')).ok)break;}catch{}await wait(50);}assert.equal((await fetch(base+'/healthz')).status,200,output);
 const sockets=new Set();const call=async(route,data,cookie='',extra={})=>{const res=await fetch(base+route,{method:data===undefined?'GET':'POST',headers:{'Content-Type':'application/json','X-Everwild-Client':'1',Origin:base,...(cookie?{Cookie:cookie}:{}),...extra},body:data===undefined?undefined:JSON.stringify(data)});const text=await res.text();let body;try{body=JSON.parse(text);}catch{body=text;}return{status:res.status,body,cookie:res.headers.get('set-cookie')?.split(';')[0]};};
 async function player(name,display=name){const a=await call('/api/auth/register',{name,password});assert.equal(a.status,200,JSON.stringify(a));const p=await call('/api/profile',{name:display},a.cookie);assert.equal(p.status,201,JSON.stringify(p));return{cookie:a.cookie,profile:p.body.profile};}
 async function socket(cookie,customOrigin=base){const ws=new WebSocket(base.replace('http:','ws:')+'/realtime',{headers:{Origin:customOrigin,...(cookie?{Cookie:cookie}:{})}});sockets.add(ws);const messages=[];ws.on('message',s=>{try{messages.push(JSON.parse(s));}catch{}});ws.on('error',()=>{});const opened=await new Promise(resolve=>{ws.once('open',()=>resolve(101));ws.once('unexpected-response',(req,res)=>{res.resume();resolve(res.statusCode);});ws.once('error',()=>resolve(0));});const next=async(predicate,timeout=2500)=>{const end=Date.now()+timeout;while(Date.now()<end){const i=messages.findIndex(predicate);if(i>=0)return messages.splice(i,1)[0];if(ws.readyState===WebSocket.CLOSED)return null;await wait(10);}return null;};return{ws,opened,messages,next,send:data=>ws.send(JSON.stringify(data))};}
 return{base,call,player,socket,async close(){for(const s of sockets)s.terminate();child.kill();await Promise.race([once(child,'exit'),wait(2000)]);await rm(dir,{recursive:true,force:true}).catch(()=>{});},output:()=>output};}

test('production HTTP and WebSocket reject forged identity and cross-origin callers',async()=>{const f=await serverFixture();try{
 const spoof={'oai-authenticated-user-id':'owner','oai-authenticated-user-email':'owner@account.invalid','x-everwild-account-name':'owner'};
 assert.equal((await f.call('/api/profile',undefined,'',spoof)).body.signedIn,false);assert.equal((await f.call('/api/profile',{name:'Forger'},'',spoof)).status,401);
 assert.equal((await f.call('/api/auth/register',{name:'Blocked',password},'',{Origin:'https://evil.test'})).status,403);
 assert.equal((await f.socket('')).opened,401);const p=await f.player('tester');assert.equal((await f.socket(p.cookie,'https://evil.test')).opened,403);
 const ws=await f.socket(p.cookie);assert.equal(ws.opened,101);ws.send({type:'ping',at:123});assert.deepEqual(await ws.next(m=>m.type==='pong'),{type:'pong',at:123});
 }finally{await f.close();}});

test('oversized streaming HTTP tick returns 413 promptly without hanging the server',async()=>{const f=await serverFixture();try{
 const a=await f.player('oversized'),j=(await f.call('/api/servers/smp/join',{},a.cookie)).body;
 const bytes=Buffer.from(JSON.stringify({session:j.session,seq:1,epoch:j.self.epoch,actions:[],padding:'x'.repeat(20000)}));let offset=0;
 // A stream deliberately omits Content-Length, exercising the bounded reader
 // rather than its early header-size check or a buffered request body.
 const body=new ReadableStream({async pull(controller){if(offset>=bytes.length){controller.close();return;}await wait(10);const end=Math.min(offset+6000,bytes.length);controller.enqueue(bytes.subarray(offset,end));offset=end;}});
 const response=await fetch(f.base+'/api/servers/smp/tick',{method:'POST',headers:{'Content-Type':'application/json','X-Everwild-Client':'1',Origin:f.base,Cookie:a.cookie},body,duplex:'half',signal:AbortSignal.timeout(2500)});
 assert.equal(response.status,413);assert.match((await response.json()).error,/too large/i);assert.equal((await fetch(f.base+'/healthz',{signal:AbortSignal.timeout(1000)})).status,200);
 }finally{await f.close();}});

test('WebSocket session ownership, server position, inventory and admin actions remain authoritative',async()=>{const f=await serverFixture();try{
 const a=await f.player('alpha'),b=await f.player('bravo');const ja=(await f.call('/api/servers/skywars/join',{},a.cookie)).body,jb=(await f.call('/api/servers/skywars/join',{},b.cookie)).body;
 const c=await f.socket(a.cookie);c.send({type:'hello',room:'skywars',session:jb.session});assert.ok(await c.next(m=>m.type==='error'));
 c.send({type:'hello',room:'skywars',session:ja.session});assert.ok(await c.next(m=>m.type==='ready'));
 c.send({type:'input',packet:{session:ja.session,seq:1,epoch:ja.self.epoch,position:{x:9999,y:9999,z:9999},inventory:{slots:[{id:'diamond',count:64}]},actions:[{type:'start',id:1}],sync:{}}});
 const state=await c.next(m=>m.type==='state'&&m.data.actions?.length);assert.ok(state,'state/action response');assert.equal(state.data.self.id,a.profile.id);assert.equal(state.data.server.phase,'lobby');assert.equal(state.data.actions[0].ok,false);assert.ok(Math.abs(state.data.self.x)<100);assert.ok(!state.data.self.inventory.slots.some(s=>s?.id==='diamond'));
 c.send({type:'input',packet:{session:jb.session,seq:2,epoch:ja.self.epoch,actions:[],sync:{}}});assert.match((await c.next(m=>m.type==='error')).error,/session/i);
 }finally{await f.close();}});

test('logout revokes an already-open WebSocket session before further input',async()=>{const f=await serverFixture();try{
 const a=await f.player('logoutuser'),j=(await f.call('/api/servers/skywars/join',{},a.cookie)).body,c=await f.socket(a.cookie);c.send({type:'hello',room:'skywars',session:j.session});assert.ok(await c.next(m=>m.type==='ready'));
 assert.equal((await f.call('/api/auth/logout',{},a.cookie)).status,200);c.messages.length=0;c.send({type:'input',packet:{session:j.session,seq:1,epoch:j.self.epoch,input:{KeyW:true},actions:[],sync:{}}});const result=await c.next(m=>m.type==='error'||m.type==='state');assert.ok(result===null||result.type==='error','logged-out socket must close or reject input, not continue returning live state');
 }finally{await f.close();}});

const pgURL=process.env.PORTABLE_TEST_DATABASE_URL;
async function remoteFixture(){const root=new Client({connectionString:pgURL});await root.connect();const name='everwild_'+randomUUID().replaceAll('-','');await root.query('CREATE DATABASE "'+name+'"');const url=new URL(pgURL);url.pathname='/'+name;const dir=await mkdtemp(path.join(os.tmpdir(),'everwild-pg-test-'));const env=await portableStorage({directory:dir,databaseUrl:url.href,production:true});const client=new Client({connectionString:url.href});await client.connect();return{env,dir,url:url.href,client,async close(){await env.close();await client.end();await root.query('DROP DATABASE "'+name+'" WITH (FORCE)');await root.end();await rm(dir,{recursive:true,force:true});}};}

test('PostgreSQL checkpoint restores profiles, sessions, binary skins, world edits and deletes',{skip:!pgURL},async()=>{const f=await remoteFixture();let reopened;try{
 const auth=portableAuth(f.env,{}),r=await auth.handle(authRequest('register',{name:'Durable',password})),cookie=r.headers.get('set-cookie');const account=auth.identity(new Request(origin,{headers:{Cookie:cookie}}));
 f.env.sqlite.prepare('INSERT INTO profiles(id,user_id,name,name_key,skin,created_at,updated_at) VALUES(?,?,?,?,?,?,?)').run('p1',account.id,'Durable','durable','classic',Date.now(),Date.now());
 f.env.sqlite.prepare('INSERT INTO world_blocks(room_id,dimension,x,y,z,block,state,revision) VALUES(?,?,?,?,?,?,?,?)').run('smp','overworld',10,20,30,1,null,9);await f.env.BUCKET.put('skin.png',Buffer.from([0,255,19]));await f.env.flush();
 assert.equal((await f.client.query('SELECT updated_at FROM profiles')).rows.length,1);assert.ok(Number((await f.client.query('SELECT updated_at FROM profiles')).rows[0].updated_at)>2147483647);
 await f.env.close();reopened=await portableStorage({directory:f.dir,databaseUrl:f.url,production:true});assert.ok(portableAuth(reopened,{}).identity(new Request(origin,{headers:{Cookie:cookie}})));assert.equal(reopened.sqlite.prepare('SELECT revision FROM world_blocks').get().revision,9);assert.deepEqual(Buffer.from((await reopened.BUCKET.get('skin.png')).body),Buffer.from([0,255,19]));await reopened.BUCKET.delete('skin.png');await reopened.flush();assert.equal((await f.client.query('SELECT * FROM skin_objects')).rows.length,0);
 }finally{if(reopened)await reopened.close();f.env.close=async()=>{};await f.close();}});

test('PostgreSQL writer takeover prevents an older server overwriting new state',{skip:!pgURL},async()=>{const f=await remoteFixture();let newer;try{
 await f.env.BUCKET.put('one',Buffer.from('first'));await f.env.flush();const prior=(await f.client.query('SELECT owner FROM everwild_writer WHERE id=1')).rows[0].owner;
 newer=await portableStorage({directory:f.dir,databaseUrl:f.url,production:true});await newer.BUCKET.put('one',Buffer.from('new-owner'));await newer.flush();await f.env.BUCKET.put('one',Buffer.from('stale-owner'));await assert.rejects(f.env.flush(),/owns this database/);assert.equal(f.env.storageHealthy(),false);assert.equal((await f.client.query('SELECT data FROM skin_objects WHERE key=$1',['one'])).rows[0].data.toString(),'new-owner');
 await newer.close();newer=null;f.env.sqlite.prepare('DELETE FROM _pending_store').run();await f.client.query('UPDATE everwild_writer SET owner=$1 WHERE id=1',[prior]);
 }finally{await newer?.close();await f.close();}});

test('flush waits for writes added while an earlier checkpoint is in flight',{skip:!pgURL},async()=>{const f=await remoteFixture();const locker=new Client({connectionString:f.url});await locker.connect();let locked=false;try{
 await locker.query('BEGIN');await locker.query('SELECT owner FROM everwild_writer WHERE id=1 FOR UPDATE');locked=true;
 await f.env.BUCKET.put('first',Buffer.from('a'));const first=f.env.flush();await wait(30);await f.env.BUCKET.put('second',Buffer.from('b'));const second=f.env.flush();await locker.query('COMMIT');locked=false;await Promise.all([first,second]);
 const stored=await f.client.query('SELECT key FROM skin_objects ORDER BY key');assert.deepEqual(stored.rows.map(r=>r.key),['first','second'],'flush caller must observe durability through its own pre-call mutations');
 }finally{if(locked)await locker.query('ROLLBACK');await locker.end();await f.close();}});

test('close drains over 2000 pending rows and restores the last update/delete',{skip:!pgURL},async()=>{const f=await remoteFixture();let reopened;try{
 f.env.sqlite.exec('BEGIN');for(let i=0;i<2005;i++)await f.env.BUCKET.put('many/'+i,Buffer.from('initial'));await f.env.BUCKET.put('many/0',Buffer.from('latest'));await f.env.BUCKET.delete('many/1');f.env.sqlite.exec('COMMIT');await f.env.close();f.env.close=async()=>{};
 assert.equal(Number((await f.client.query('SELECT count(*) n FROM skin_objects')).rows[0].n),2004);reopened=await portableStorage({directory:f.dir,databaseUrl:f.url,production:true});assert.equal(Buffer.from((await reopened.BUCKET.get('many/0')).body).toString(),'latest');assert.equal(await reopened.BUCKET.get('many/1'),null);assert.ok(await reopened.BUCKET.get('many/2004'));
 }finally{await reopened?.close();await f.close();}});

test('HTTP fallback critical action waits for PostgreSQL durability before responding',{skip:!pgURL},async()=>{const f=await remoteFixture(),server=await serverFixture(f.url),locker=new Client({connectionString:f.url});await locker.connect();let locked=false;try{
 const a=await server.player('httpdurable'),j=(await server.call('/api/servers/smp/join',{},a.cookie)).body;assert.ok(j.self.inventory.slots[0]);await locker.query('BEGIN');await locker.query('SELECT owner FROM everwild_writer WHERE id=1 FOR UPDATE');locked=true;
 let finished=false;const request=server.call('/api/servers/smp/tick',{session:j.session,seq:1,epoch:j.self.epoch,actions:[{id:1,type:'drop'}]},a.cookie).then(r=>{finished=true;return r;});await wait(150);const premature=finished;await locker.query('COMMIT');locked=false;const result=await request;assert.equal(result.status,200);assert.equal(result.body.actions[0].ok,true);assert.equal(premature,false,'critical inventory drop must not acknowledge while PostgreSQL commit is blocked');const stored=JSON.parse((await f.client.query('SELECT data FROM rooms WHERE id=$1',['smp'])).rows[0].data);assert.equal(stored.players[a.profile.id].inventory.slots[0],null);
 }finally{if(locked)await locker.query('ROLLBACK');await locker.end();await server.close();await f.close();}});

test('a failed PostgreSQL checkpoint rolls back every row and retries the complete change set',{skip:!pgURL},async()=>{const f=await remoteFixture();try{
 await f.client.query("ALTER TABLE skin_objects ADD CONSTRAINT injected_failure CHECK (key <> 'reject')");await f.env.BUCKET.put('first',Buffer.from('first'));await f.env.BUCKET.put('reject',Buffer.from('second'));await assert.rejects(f.env.flush(),/injected_failure/);assert.equal((await f.client.query('SELECT * FROM skin_objects')).rows.length,0,'the earlier row must not commit when the later row fails');assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM _pending_store').get().n,2);
 await f.client.query('ALTER TABLE skin_objects DROP CONSTRAINT injected_failure');await f.env.flush();assert.equal((await f.client.query('SELECT * FROM skin_objects')).rows.length,2);assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM _pending_store').get().n,0);
 }finally{await f.close();}});

test('WebSocket critical action waits for PostgreSQL durability before its successful state',{skip:!pgURL},async()=>{const f=await remoteFixture(),server=await serverFixture(f.url),locker=new Client({connectionString:f.url});await locker.connect();let locked=false;try{
 const a=await server.player('wsdurable'),j=(await server.call('/api/servers/smp/join',{},a.cookie)).body,c=await server.socket(a.cookie);c.send({type:'hello',room:'smp',session:j.session});assert.ok(await c.next(m=>m.type==='ready'));
 await locker.query('BEGIN');await locker.query('SELECT owner FROM everwild_writer WHERE id=1 FOR UPDATE');locked=true;c.messages.length=0;c.send({type:'input',packet:{session:j.session,seq:1,epoch:j.self.epoch,actions:[{id:1,type:'drop'}],sync:{}}});await wait(150);const premature=c.messages.some(m=>m.type==='state'&&m.data.actions?.some(a=>a.ok));await locker.query('COMMIT');locked=false;const result=await c.next(m=>m.type==='state'&&m.data.actions?.length);assert.ok(result);assert.equal(result.data.actions[0].ok,true);assert.equal(premature,false,'successful drop cannot be broadcast while its durable commit is blocked');const stored=JSON.parse((await f.client.query('SELECT data FROM rooms WHERE id=$1',['smp'])).rows[0].data);assert.equal(stored.players[a.profile.id].inventory.slots[0],null);
 }finally{if(locked)await locker.query('ROLLBACK');await locker.end();await server.close();await f.close();}});
