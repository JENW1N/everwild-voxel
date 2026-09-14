// Can be copied unchanged into the repository's tests/ directory.
// The only mutations are isolated memory SQLite fixtures and each test's mocked clock.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {deflateSync} from 'node:zlib';
const repo=fs.existsSync(new URL('../server/rooms.js',import.meta.url))?new URL('../',import.meta.url):new URL('../voxel-game/',import.meta.url);
const {localEnvironment}=await import(new URL('scripts/local-runtime.mjs',repo));
const {default:worker}=await import(new URL('server/worker.js',repo));
const {pulseRoom,socketSnapshot}=await import(new URL('server/rooms.js',repo));

function png(color=153){
 const chunk=(type,data)=>{const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const b of body){crc^=b;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);body.copy(out,4);out.writeUInt32BE((crc^0xffffffff)>>>0,data.length+8);return out;};
 const header=Buffer.alloc(13);header.writeUInt32BE(64);header.writeUInt32BE(64,4);header[8]=8;header[9]=6;const pixels=Buffer.alloc(257*64);
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=y*257+1+x*4;pixels[i]=color;pixels[i+1]=80;pixels[i+2]=210;pixels[i+3]=255;}
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
}
async function fixture(t,mode){
 let now=1800000000000;t.mock.method(Date,'now',()=>now);
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'everwild-victory-')),env=await localEnvironment(directory,{memory:true});env.ASSETS={fetch:()=>new Response('game')};t.after(()=>{env.close();fs.rmdirSync(directory);});const users=new Map();
 const call=async(user,route,data)=>{const bytes=data instanceof Uint8Array,headers={'X-Everwild-Client':'1','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@test.invalid',...(data===undefined?{}:{'Content-Type':bytes?'image/png':'application/json'})};const response=await worker.fetch(new Request('https://victory.test/api/'+route,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:bytes?data:JSON.stringify(data)}),env),body=await response.json();assert.ok([200,201].includes(response.status),JSON.stringify(body));return body;};
 const join=async user=>{const data=await call(user,'servers/'+mode+'/join',{}),entry=users.get(user)||{};users.set(user,{...entry,id:data.self.id,session:data.session,seq:0,last:data});return data;};
 const add=async(user,name=user,skin='classic')=>{await call(user,'profile',{name,skin});return join(user);};
 const tick=async(user,actions=[])=>{const entry=users.get(user),data=await call(user,'servers/'+mode+'/tick',{session:entry.session,seq:++entry.seq,epoch:entry.last.self.epoch,yaw:0,pitch:0,input:{},actions});if(!data.left)entry.last=data;return data;};
 const row=()=>env.sqlite.prepare('SELECT data,revision FROM rooms WHERE id=?').get(mode),state=()=>JSON.parse(row().data);
 const setup=fn=>{const s=state();fn(s);env.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(s),mode);};
 const snapshot=async user=>{const entry=users.get(user),data=await socketSnapshot(env,mode,entry.id,entry.session,{event:1e9});entry.last=data;return data;};
 const start=async()=>{const data=await tick('winner',[{type:'start'}]);assert.equal(data.actions[0].ok,true);assert.equal(data.server.phase,'playing');for(const user of users.keys())await snapshot(user);setup(s=>{for(const p of Object.values(s.players))p.physicsAt=now+100000;});return data;};
 const finish=async(winner='winner')=>{const id=winner?users.get(winner).id:null;setup(s=>{for(const p of Object.values(s.players))if(p.alive&&!p.spectator&&p.id!==id)Object.assign(p,{x:300,y:2,z:300,vy:-15,physicsAt:now-200,physics:{fallStart:60}});});await pulseRoom(env,mode);assert.equal(state().phase,'finished');return state().victory;};
 const elapsed=ms=>{now+=ms;};
 return{env,users,mode,call,add,join,tick,row,state,setup,snapshot,start,finish,elapsed,get now(){return now;}};
}
const expected=(f,winner)=>({id:f.mode+':'+f.state().round,startedAt:f.now,duration:10000,winner});

for(const mode of ['skywars','spleef']){
 test(mode+': winner, eliminated player and spectator receive identical immutable preset identity',async t=>{
  const f=await fixture(t,mode),winner=await f.add('winner','jenwin','arctic');await f.add('loser','OtherPlayer');const start=await f.start();assert.equal(start.server.victory,null);await f.add('watcher','WatchingPlayer');
  const victory=await f.finish(),want=expected(f,{id:winner.self.id,name:'jenwin',skin:'arctic',skinUrl:null});assert.deepEqual(victory,want);
  for(const user of ['winner','loser','watcher']){const s=await f.snapshot(user);assert.deepEqual(s.server.victory,want);assert.equal(s.server.winner,'jenwin');assert.equal(s.server.resetAt,want.startedAt+15000);assert.equal(s.events.length,0,'Result must work when old events are already consumed');}
  assert.equal((await f.snapshot('loser')).self.spectator,true);
  const events=f.state().events.filter(e=>e.type==='round_end');assert.equal(events.length,1);assert.deepEqual(events[0].victory,want);
 });

 test(mode+': custom skin survives winner leave, profile change and late joining',async t=>{
  const f=await fixture(t,mode);await f.add('winner','jenwin');await f.add('loser','OtherPlayer');const skinBytes=png(),profile=(await f.call('winner','profile/skin',skinBytes)).profile;assert.equal(profile.skin,'custom');assert.ok(profile.skinUrl);
  await f.start();await f.add('watcher','WatchingPlayer');const victory=await f.finish();assert.deepEqual(victory.winner,{id:profile.id,name:profile.name,skin:'custom',skinUrl:profile.skinUrl});
  await f.tick('winner',[{type:'leave'}]);assert.equal(f.state().players[profile.id],undefined);await f.call('winner','profile/skin',png(32));
  f.elapsed(4300);await pulseRoom(f.env,mode);assert.deepEqual((await f.snapshot('watcher')).server.victory,victory);
  const late=await f.add('late','LateViewer');assert.equal(late.self.spectator,true);assert.deepEqual(late.server.victory,victory);assert.equal(late.now-victory.startedAt,4300);
  const skin=await worker.fetch(new Request('https://victory.test'+victory.winner.skinUrl),f.env);assert.equal(skin.status,200);assert.deepEqual(Buffer.from(await skin.arrayBuffer()),skinBytes);
  assert.deepEqual(f.state().victory,victory);assert.equal(f.state().events.filter(e=>e.type==='round_end').length,1);
 });

 test(mode+': ten-second result never restarts; fifteen-second reset clears it',async t=>{
  const f=await fixture(t,mode);await f.add('winner','jenwin');await f.add('loser','OtherPlayer');await f.start();const victory=await f.finish();
  f.elapsed(9999);await pulseRoom(f.env,mode);assert.deepEqual((await f.snapshot('winner')).server.victory,victory);
  f.elapsed(1);const afterAnimation=await f.snapshot('winner');assert.equal(afterAnimation.now-victory.startedAt,10000);assert.deepEqual(afterAnimation.server.victory,victory,'Snapshot preserves original time so client knows animation expired');
  f.elapsed(4999);await pulseRoom(f.env,mode);assert.equal(f.state().phase,'finished');assert.deepEqual(f.state().victory,victory);
  f.elapsed(1);await pulseRoom(f.env,mode);const reset=await f.snapshot('winner');assert.equal(reset.server.phase,'lobby');assert.equal(reset.server.victory,null);assert.equal(f.state().victory,null);
  await f.start();f.elapsed(50);const next=await f.finish();assert.notEqual(next.id,victory.id);assert.equal(next.winner.id,victory.winner.id);assert.equal(next.startedAt,f.now);
 });

 test(mode+': simultaneous final deaths produce a synchronized draw without an avatar',async t=>{
  const f=await fixture(t,mode);await f.add('winner','jenwin','herobrine');await f.add('loser','OtherPlayer');await f.start();const victory=await f.finish(null);assert.deepEqual(victory,expected(f,null));
  for(const user of ['winner','loser']){const s=await f.snapshot(user);assert.equal(s.server.winner,null);assert.equal(s.server.victory.winner,null);assert.deepEqual(s.server.victory,victory);}
  const late=await f.add('late','DrawViewer');assert.equal(late.self.spectator,true);assert.deepEqual(late.server.victory,victory);
 });

 test(mode+': admin reset clears the result before an early next round',async t=>{
  const f=await fixture(t,mode);await f.add('winner','jenwin');await f.add('loser','OtherPlayer');await f.start();const old=await f.finish();
  const reset=await f.tick('winner',[{type:'reset'}]);assert.equal(reset.actions[0].ok,true);assert.equal(reset.server.phase,'lobby');assert.equal(reset.server.victory,null);assert.equal(f.state().victory,null);
  const start=await f.start();assert.equal(start.server.victory,null);assert.notEqual(mode+':'+start.server.round,old.id);
 });

 test(mode+': a compare-and-swap retry commits one result and one event',async t=>{
  const f=await fixture(t,mode);await f.add('winner','jenwin','ranger');await f.add('loser','OtherPlayer');await f.start();
  const batch=f.env.DB.batch.bind(f.env.DB);let batches=0;f.env.DB.batch=async statements=>{if(++batches===1)f.env.sqlite.prepare('UPDATE rooms SET revision=revision+1,commit_tag=? WHERE id=?').run('external-writer',mode);return batch(statements);};
  const victory=await f.finish();assert.equal(batches,2);const once=f.state().events.filter(e=>e.type==='round_end');assert.equal(once.length,1);assert.deepEqual(once[0].victory,victory);assert.equal(victory.startedAt,f.now);
  for(let i=0;i<3;i++)await pulseRoom(f.env,mode);assert.deepEqual(f.state().victory,victory);assert.equal(f.state().events.filter(e=>e.type==='round_end').length,1);
 });
}

test('SMP and legacy finished snapshots never fabricate a winner skin',async t=>{
 const f=await fixture(t,'smp');await f.add('winner','SoloExplorer');assert.equal((await f.snapshot('winner')).server.victory,null);
 f.setup(s=>{s.phase='finished';s.winner='DepartedLegacy';s.finishedAt=f.now;delete s.victory;});const legacy=await f.snapshot('winner');assert.equal(legacy.server.victory,null);assert.equal(legacy.server.winner,'DepartedLegacy');
});
