// Cache/runtime regressions use isolated memory SQLite and temporary empty directories.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import fs from 'node:fs';
import path from 'node:path';
import {localEnvironment} from '../scripts/local-runtime.mjs';
import worker from '../server/worker.js';
import {editedWorld} from '../server/world-cache.js';
import {transactRoom,pulseRoom} from '../server/rooms.js';
import {progressState} from '../server/progression.js';
import {B} from '../dist/blocks.js';

async function fixture(){const directory=fs.mkdtempSync(path.join(os.tmpdir(),'everwild-cache-')),a=await localEnvironment(directory,{memory:true});a.ASSETS={fetch:()=>new Response('game')};const b={...a,DB:{prepare:sql=>a.DB.prepare(sql),batch:q=>a.DB.batch(q)}};const call=async(env,user,route,body)=>{const response=await worker.fetch(new Request('https://game.test/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Everwild-Client':'1','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@test.invalid'},body:JSON.stringify(body)}),env),data=await response.json();assert.ok([200,201].includes(response.status),JSON.stringify(data));return data;};return{a,b,call,close:()=>{a.close();fs.rmdirSync(directory);}};}
const room=f=>{const row=f.a.sqlite.prepare('SELECT * FROM rooms WHERE id=?').get('smp');return{...row,state:JSON.parse(row.data)};};
function put(f,revision,x,y,z,id,state=null,dimension='overworld'){f.a.sqlite.prepare('INSERT INTO world_blocks(room_id,dimension,x,y,z,block,state,revision) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(room_id,dimension,x,y,z) DO UPDATE SET block=excluded.block,state=excluded.state,revision=excluded.revision').run('smp',dimension,x,y,z,id,state===null?null:JSON.stringify(state),revision);}
async function seed(f){await transactRoom(f.a,'smp',async()=>({}));return room(f);}

test('cross_instance_chest_transfer_rejects_stale_revision_and_conserves_items',async()=>{const f=await fixture();try{
 const pa=(await f.call(f.a,'cachealpha','profile',{name:'CacheAlpha'})).profile,pb=(await f.call(f.b,'cachebeta','profile',{name:'CacheBeta'})).profile,ja=await f.call(f.a,'cachealpha','servers/smp/join',{}),jb=await f.call(f.b,'cachebeta','servers/smp/join',{});const r=room(f);for(const id of [pa.id,pb.id])Object.assign(r.state.players[id],{x:.5,y:71,z:3.5,physicsAt:Date.now()+10000});f.a.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(r.state),'smp');
 for(let x=-2;x<=2;x++)for(let z=-2;z<=5;z++)put(f,r.revision,x,70,z,B.STONE);put(f,r.revision,0,71,0,B.CHEST);const slots=Array(27).fill(null);slots[0]={id:'diamond',count:5};f.a.sqlite.prepare('INSERT INTO containers(room_id,dimension,position,data,revision) VALUES (?,?,?,?,1)').run('smp','overworld','0,71,0',JSON.stringify({kind:'chest',slots}));
 const packet=(j,seq,actions)=>({session:j.session,epoch:j.self.epoch,seq,yaw:0,pitch:Math.atan2(-1.12,3),actions});
 const a=await f.call(f.a,'cachealpha','servers/smp/tick',packet(ja,1,[{type:'open',x:0,y:71,z:0}]));assert.equal(a.actions[0].ok,true,JSON.stringify(a.actions));
 const b=await f.call(f.b,'cachebeta','servers/smp/tick',packet(jb,1,[{type:'open',x:0,y:71,z:0}]));assert.equal(b.actions[0].ok,true,JSON.stringify(b.actions));
 const taken=await f.call(f.b,'cachebeta','servers/smp/tick',packet(jb,2,[{type:'inventory',op:'quickMove',list:'container',index:0,revision:b.self.invRevision,containerRevision:b.self.container.revision}]));assert.equal(taken.actions[0].ok,true,JSON.stringify(taken.actions));
 const stale=await f.call(f.a,'cachealpha','servers/smp/tick',packet(ja,2,[{type:'inventory',op:'quickMove',list:'container',index:0,revision:a.self.invRevision,containerRevision:a.self.container.revision}]));assert.equal(stale.actions[0].ok,false,JSON.stringify(stale.actions));
 const count=p=>p.inventory.slots.filter(s=>s?.id==='diamond').reduce((n,s)=>n+s.count,0),db=JSON.parse(f.a.sqlite.prepare('SELECT data FROM containers WHERE room_id=? AND dimension=? AND position=?').get('smp','overworld','0,71,0').data),total=count(taken.self)+count(stale.self)+db.slots.filter(s=>s?.id==='diamond').reduce((n,s)=>n+s.count,0);assert.equal(total,5);return{total,staleRejected:true,instances:2};
 }finally{f.close();}});

test('warm_world_reused_and_external_local_revision_applied',async()=>{const f=await fixture();try{let r=await seed(f);put(f,r.revision,0,71,0,B.STONE);const first=await editedWorld(f.a,r.state,'overworld',[{x:0,z:0}],r.revision),same=await editedWorld(f.a,r.state,'overworld',[{x:1,z:1}],r.revision);assert.equal(first,same);assert.equal(first.get(0,71,0),B.STONE);await transactRoom(f.b,'smp',async(s,rev)=>{put(f,rev,0,71,0,B.GOLD);return{};});r=room(f);const updated=await editedWorld(f.a,r.state,'overworld',[{x:0,z:0}],r.revision);assert.equal(updated,first);assert.equal(updated.get(0,71,0),B.GOLD);return{reused:true,revision:r.revision};}finally{f.close();}});

test('remote_delta_stays_unloaded_then_applies_on_entry',async()=>{const f=await fixture();try{let r=await seed(f),w=await editedWorld(f.a,r.state,'overworld',[{x:0,z:0}],r.revision);await transactRoom(f.b,'smp',async(s,rev)=>{put(f,rev,10000,71,10000,B.GOLD);return{};});r=room(f);w=await editedWorld(f.a,r.state,'overworld',[{x:0,z:0}],r.revision);assert.equal(w.edits.has('10000,71,10000'),false);const before=w.chunks.size;w=await editedWorld(f.a,r.state,'overworld',[{x:10000,z:10000}],r.revision);assert.equal(w.get(10000,71,10000),B.GOLD);return{remoteExcluded:true,chunksBeforeEntry:before,chunksAfterEntry:w.chunks.size};}finally{f.close();}});

test('cas_loser_discards_tentative_voxel_before_retry',async()=>{const f=await fixture();try{const r=await seed(f);put(f,r.revision,0,71,0,B.STONE);const original=f.a.DB.batch.bind(f.a.DB);let injected=false,attempts=0,seen=[];f.a.DB.batch=async queries=>{if(!injected){injected=true;put(f,r.revision+1,0,71,0,B.GOLD);f.a.sqlite.prepare('UPDATE rooms SET revision=revision+1,commit_tag=? WHERE id=?').run('outside-commit','smp');}return original(queries);};await transactRoom(f.a,'smp',async(state,rev)=>{attempts++;const w=await editedWorld(f.a,state,'overworld',[{x:0,z:0}],rev-1);seen.push(w.get(0,71,0));if(attempts===1)w.set(0,71,0,B.DIAMOND);return{};});assert.equal(attempts,2);assert.deepEqual(seen,[B.STONE,B.GOLD]);return{attempts,seen};}finally{f.close();}});

test('failed_transaction_invalidates_world_and_does_not_poison_queue',async()=>{const f=await fixture();try{const r=await seed(f);put(f,r.revision,0,71,0,B.STONE);await assert.rejects(transactRoom(f.a,'smp',async(state,rev)=>{const w=await editedWorld(f.a,state,'overworld',[{x:0,z:0}],rev-1);w.set(0,71,0,B.DIAMOND);throw Error('fixture abort');}),/fixture abort/);let observed;await transactRoom(f.a,'smp',async(state,rev)=>{observed=(await editedWorld(f.a,state,'overworld',[{x:0,z:0}],rev-1)).get(0,71,0);return{};});assert.equal(observed,B.STONE);return{observed,queueRecovered:true};}finally{f.close();}});

test('same_instance_concurrent_room_mutations_serialize',async()=>{const f=await fixture();try{await seed(f);let entered=0,max=0;await Promise.all(Array.from({length:12},()=>transactRoom(f.a,'smp',async state=>{entered++;max=Math.max(max,entered);const n=state.fixtureCounter||0;await new Promise(r=>setTimeout(r,2));state.fixtureCounter=n+1;entered--;return{};})));assert.equal(max,1);assert.equal(room(f).state.fixtureCounter,12);return{transactions:12,maxConcurrent:max};}finally{f.close();}});

test('room_clock_advances_projectile_without_client_request',async()=>{const f=await fixture(),originalNow=Date.now;try{let now=originalNow();Date.now=()=>now;const profile=(await f.call(f.a,'clockprobe','profile',{name:'ClockProbe'})).profile;await f.call(f.a,'clockprobe','servers/smp/join',{});const r=room(f),p=r.state.players[profile.id];Object.assign(p,{x:8.5,y:100,z:8.5,physicsAt:now+10000});const prog=progressState(r.state);prog.arrows=[{id:'clock-arrow',owner:p.id,dimension:'overworld',x:8.5,y:100,z:8.5,vx:15,vy:0,vz:0,damage:2,at:now,life:0}];prog.lastTick=now;f.a.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(r.state),'smp');now+=200;await pulseRoom(f.a,'smp');const after=room(f).state.progression.arrows.find(a=>a.id==='clock-arrow');assert.ok(!after||after.x>8.5,'Projectile remains at x=8.5 after 200 ms of room clock');return{beforeX:8.5,afterX:after?.x??'resolved'};}finally{Date.now=originalNow;f.close();}});

test('room_clock_projectile_uses_edited_dimension_after_owner_leaves_it',async()=>{
 const f=await fixture(),originalNow=Date.now;
 try{
  let now=originalNow();Date.now=()=>now;
  const profile=(await f.call(f.a,'clockwall','profile',{name:'ClockWall'})).profile;
  await f.call(f.a,'clockwall','servers/smp/join',{});
  const r=room(f),p=r.state.players[profile.id];Object.assign(p,{dimension:'overworld',x:8.5,y:100,z:8.5,physicsAt:now+10000});
  for(let x=400;x<=408;x++)for(let y=89;y<=91;y++)put(f,r.revision,x,y,400,x===403?B.STONE:B.AIR,null,'nether');
  const prog=progressState(r.state);prog.lastTick=now;prog.arrows=[{id:'dimension-arrow',owner:p.id,dimension:'nether',x:400.5,y:90.5,z:400.5,vx:20,vy:0,vz:0,damage:2,at:now}];
  f.a.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(r.state),'smp');
  now+=200;await pulseRoom(f.a,'smp');
  assert.ok(!room(f).state.progression.arrows.some(a=>a.id==='dimension-arrow'),'Arrow crossed a persisted Nether wall while its owner was in the Overworld');
 }finally{Date.now=originalNow;f.close();}
});

test('room_clock_portal_transition_persists_destination_and_expires_drops',async()=>{
 const f=await fixture(),originalNow=Date.now;
 try{
  let now=originalNow();Date.now=()=>now;
  const profile=(await f.call(f.a,'clockportal','profile',{name:'ClockPortal'})).profile;
  await f.call(f.a,'clockportal','servers/smp/join',{});
  const r=room(f),p=r.state.players[profile.id];Object.assign(p,{dimension:'overworld',x:1.5,y:71,z:.5,physicsAt:now+10000,portalSince:now-1100,portalAfter:0,lastSaved:0});
  for(let x=-2;x<=5;x++)for(let z=-3;z<=4;z++)for(let y=70;y<=73;y++)put(f,r.revision,x,y,z,y===70?B.STONE:B.AIR);
  for(const x of [1,2])for(const y of [71,72])put(f,r.revision,x,y,0,B.NETHER_PORTAL);
  for(let x=-2;x<=1;x++)for(let z=2;z<=5;z++)for(let y=34;y<=37;y++)put(f,r.revision,x,y,z,y===34?B.STONE:B.AIR,null,'nether');
  r.state.drops=[{id:'expired-drop',item:'diamond',count:1,dimension:'overworld',x:1.5,y:71,z:.5,at:now-300001}];
  f.a.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(r.state),'smp');
  const epoch=p.epoch;now+=50;await pulseRoom(f.a,'smp');
  const after=room(f).state,next=after.players[p.id];assert.equal(next.dimension,'nether');assert.equal(next.epoch,epoch+1);assert.ok(next.netherReturn);assert.equal(next.container,null);assert.equal(next.mining,null);assert.equal(after.drops.length,0);
  const saved=JSON.parse(f.a.sqlite.prepare('SELECT data FROM player_saves WHERE profile_id=? AND room_id=?').get(p.id,'smp').data);assert.equal(saved.dimension,'nether');assert.deepEqual(saved.netherReturn,next.netherReturn);
  const w=await editedWorld(f.a,after,'nether',[next],room(f).revision);assert.equal(w.collides(next.x,next.y,next.z,.6,1.8),false);assert.equal(w.collides(next.x,next.y-.1,next.z,.6,1.8),true);
 }finally{Date.now=originalNow;f.close();}
});

test('client_request_at_same_server_time_does_not_repeat_clock_simulation',async()=>{
 const f=await fixture(),originalNow=Date.now;
 try{
  let now=originalNow();Date.now=()=>now;
  const profile=(await f.call(f.a,'clockonce','profile',{name:'ClockOnce'})).profile,join=await f.call(f.a,'clockonce','servers/smp/join',{});
  const r=room(f),p=r.state.players[profile.id];Object.assign(p,{x:8.5,y:100,z:8.5,physicsAt:now,physics:{fallStart:100},lastInput:{KeyD:true},inputAt:now});
  const prog=progressState(r.state);prog.lastTick=now;prog.arrows=[{id:'once-arrow',owner:p.id,dimension:'overworld',x:8.5,y:100,z:8.5,vx:15,vy:0,vz:0,damage:2,at:now}];
  f.a.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(r.state),'smp');
  now+=200;await pulseRoom(f.a,'smp');const before=room(f).state,arrowBefore=before.progression.arrows.find(a=>a.id==='once-arrow');assert.ok(arrowBefore?.x>8.5);
  await f.call(f.a,'clockonce','servers/smp/tick',{session:join.session,epoch:before.players[p.id].epoch,seq:1,yaw:0,pitch:0,input:{KeyD:true},actions:[]});
  const after=room(f).state,arrowAfter=after.progression.arrows.find(a=>a.id==='once-arrow');assert.deepEqual(arrowAfter,arrowBefore);
  for(const key of ['x','y','z','vx','vy','vz'])assert.equal(after.players[p.id][key],before.players[p.id][key],key+' changed twice at one server time');
 }finally{Date.now=originalNow;f.close();}
});
