import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { localEnvironment } from '../scripts/local-runtime.mjs';
import worker from '../server/worker.js';
import { World } from '../dist/world.js';
import { B } from '../dist/blocks.js';
import { arenaSpawn } from '../dist/online-rules.js';
import { newStack } from '../dist/inventory.js';
import { progressState } from '../server/progression.js';
import { STRONGHOLD } from '../dist/online-rules.js';

async function fixture(){const env=await localEnvironment(new URL('../.local/tests',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),{memory:true});env.ASSETS={fetch:()=>new Response('game')};const call=async(user,path,data,extras={})=>{const headers={'X-Everwild-Client':'1',...(user?{'oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@test.invalid'}:{}),...extras};if(data!==undefined)headers['Content-Type']=data instanceof Uint8Array?'image/png':'application/json';const response=await worker.fetch(new Request('https://game.test/api/'+path,{method:data===undefined?'GET':'POST',headers,body:data===undefined?undefined:data instanceof Uint8Array?data:JSON.stringify(data)}),env);return{status:response.status,data:await response.json()};};const profile=async(user,name)=>{const r=await call(user,'profile',{name});assert.equal(r.status,201);return r.data.profile;};const join=async(user,id)=>{const r=await call(user,'servers/'+id+'/join',{});assert.equal(r.status,200,JSON.stringify(r.data));return r.data;};return{env,call,profile,join};}
function roomState(env,id){return JSON.parse(env.sqlite.prepare('SELECT data FROM rooms WHERE id=?').get(id).data);}
function putRoom(env,state){env.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(state),state.id);}
const tick=(join,seq,actions=[],extra={})=>({session:join.session,epoch:join.self.epoch,seq,actions,...extra});

test('identity, unique profiles, suggestions, immutable ownership, and admin role',async()=>{const f=await fixture();try{
  assert.equal((await f.call(null,'profile')).data.signedIn,false);
  assert.equal((await f.call(null,'profile',{name:'Anyone'})).status,401);
  assert.equal((await f.call('one','profile',null)).status,400);
  assert.equal((await f.call('one','profile',{name:'<script>'})).status,400);
  const claims=await Promise.all([f.call('one','profile',{name:'Builder'}),f.call('two','profile',{name:'BUILDER'})]);
  assert.deepEqual(claims.map(r=>r.status).sort(),[201,409]);
  const conflict=claims.find(r=>r.status===409);assert.equal(conflict.data.suggestions.length,3);assert.ok(conflict.data.suggestions.every(s=>s.toLowerCase()!=='builder'));
  const owner=claims[0].status===201?'one':'two';const retained=await f.call(owner,'profile',{name:'jenwin'});assert.equal(retained.data.profile.admin,false);assert.equal(retained.data.profile.name.toLowerCase(),'builder');
  const admin=await f.profile('admin','JenWin');assert.equal(admin.admin,true);
  assert.equal((await f.call('intruder','profile',{name:'jenwin'})).status,409);
  assert.equal((await f.call('admin','profile/skin',{skin:'ranger'})).data.profile.skin,'ranger');
  assert.equal((await f.call('admin','profile/skin',null)).status,400);
  assert.equal((await f.call('admin','profile/skin',{skin:'classic'},{Origin:'https://evil.test'})).status,403);
  const publicData=JSON.stringify((await f.call('admin','profile')).data);assert.ok(!publicData.includes('@test.invalid'));assert.ok(!publicData.includes('user_id'));
}finally{f.env.close();}});

function png(width=64,height=64,{invalid=false,short=false,filter=0}={}){const chunk=(type,data)=>{const tag=Buffer.from(type),body=Buffer.concat([tag,data]);let crc=0xffffffff;for(const byte of body){crc^=byte;for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);body.copy(out,4);out.writeUInt32BE((crc^0xffffffff)>>>0,data.length+8);return out;};const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;const pixels=Buffer.alloc((width*4+1)*height);for(let y=0;y<height;y++)pixels[y*(width*4+1)]=filter;return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',invalid?Buffer.from('bad'):deflateSync(short?pixels.subarray(0,10):pixels)),chunk('IEND',Buffer.alloc(0))]);}
test('skin uploads validate actual PNG data and persist bytes',async()=>{const f=await fixture();try{await f.profile('skin','SkinPlayer');
  for(const bytes of [png(32,32),png(64,64,{invalid:true}),png(64,64,{short:true}),png(64,64,{filter:5}),new Uint8Array(70000)])assert.ok((await f.call('skin','profile/skin',bytes)).status>=400);
  for(const height of [32,64]){const bytes=png(64,height);const result=await f.call('skin','profile/skin',bytes);assert.equal(result.status,200,JSON.stringify(result.data));assert.equal(result.data.profile.skin,'custom');const response=await worker.fetch(new Request('https://game.test'+result.data.profile.skinUrl),f.env);assert.equal(response.status,200);assert.deepEqual(new Uint8Array(await response.arrayBuffer()),new Uint8Array(bytes));}
}finally{f.env.close();}});

test('only admin starts rounds, all present players enter, late joiners spectate the arena',async()=>{const f=await fixture();try{await f.profile('admin','jenwin');await f.profile('p2','Second');await f.profile('p3','Third');await f.profile('late','LatePlayer');const admin=await f.join('admin','skywars');
  let result=await f.call('admin','servers/skywars/tick',tick(admin,1,[{type:'start'}]));assert.equal(result.data.actions[0].ok,false);assert.equal(result.data.server.phase,'lobby');
  const p2=await f.join('p2','skywars'),p3=await f.join('p3','skywars');
  result=await f.call('p2','servers/skywars/tick',tick(p2,1,[{type:'start'}]));assert.equal(result.data.actions[0].ok,false);assert.match(result.data.actions[0].message,/administrator/);
  result=await f.call('admin','servers/skywars/tick',tick(admin,2,[{type:'start'}]));assert.equal(result.data.server.phase,'playing');assert.equal(result.data.server.roster,3);assert.equal(result.data.self.dimension,'skywars');assert.ok(result.data.players.every(p=>p.dimension==='skywars'));
  const late=await f.join('late','skywars');assert.equal(late.self.dimension,'skywars');assert.equal(late.self.spectator,true);assert.equal(late.self.alive,false);
  const oldEpoch=await f.call('p3','servers/skywars/tick',tick(p3,1,[{type:'drop'}]));assert.equal(oldEpoch.data.actions[0].ok,false);
  const reset=await f.call('admin','servers/skywars/tick',tick({...admin,self:result.data.self},3,[{type:'reset'}]));assert.equal(reset.data.server.phase,'lobby');assert.ok(reset.data.players.every(p=>p.dimension==='lobby'));
}finally{f.env.close();}});

test('simultaneous joins and writes do not lose players',async()=>{const f=await fixture();try{for(let i=0;i<6;i++)await f.profile('p'+i,'Player_'+i);const joins=await Promise.all(Array.from({length:6},(_,i)=>f.join('p'+i,'smp')));let state=roomState(f.env,'smp');assert.equal(Object.keys(state.players).length,6);const result=await Promise.all(joins.map((j,i)=>f.call('p'+i,'servers/smp/tick',tick(j,1,[],{yaw:i+.1}))));assert.ok(result.every(r=>r.status===200));state=roomState(f.env,'smp');assert.ok(Object.values(state.players).every(p=>p.seq===1));assert.equal(new Set(Object.values(state.players).map(p=>p.yaw)).size,6);
}finally{f.env.close();}});

test('movement ignores client coordinates, time cannot be minted, and void is lethal',async()=>{const f=await fixture();try{const profile=await f.profile('walker','Walker'),join=await f.join('walker','spleef');const state=roomState(f.env,'spleef'),p=state.players[profile.id];p.x=.5;p.y=70;p.z=.5;p.physicsAt=Date.now()-1000;p.physics={fallStart:70};putRoom(f.env,state);let r=await f.call('walker','servers/spleef/tick',tick(join,1,[],{position:{x:700,y:70,z:700}}));assert.ok(r.data.self.y<70);assert.equal(r.data.self.x,.5);const start=r.data.self.x;for(let i=2;i<8;i++)r=await f.call('walker','servers/spleef/tick',tick(join,i,[],{input:{KeyD:true},position:{x:700,y:70,z:700}}));assert.ok(r.data.self.x-start<1);
  const voidState=roomState(f.env,'spleef'),v=voidState.players[profile.id];v.x=80;v.z=80;v.y=2;v.vy=-15;v.physicsAt=Date.now()-200;putRoom(f.env,voidState);r=await f.call('walker','servers/spleef/tick',tick(join,8));assert.equal(r.data.self.alive,false);assert.equal(r.data.self.health,0);
}finally{f.env.close();}});

test('inventory is authoritative, preserves durability, and repeated commands are idempotent',async()=>{const f=await fixture();try{const profile=await f.profile('gear','GearPlayer'),join=await f.join('gear','smp');const state=roomState(f.env,'smp'),p=state.players[profile.id];p.inventory.slots[0]={...newStack('diamond_pickaxe'),durability:1};putRoom(f.env,state);
  let r=await f.call('gear','servers/smp/tick',tick(join,1,[{type:'inventory',revision:0,op:'click',list:'slots',index:0}]));assert.equal(r.data.self.inventory.cursor.durability,1);
  const packet=tick(join,2,[{type:'inventory',revision:r.data.self.invRevision,op:'click',list:'slots',index:3}]);r=await f.call('gear','servers/smp/tick',packet);assert.equal(r.data.self.inventory.slots[3].durability,1);const expected=r.data.self.invRevision;
  r=await f.call('gear','servers/smp/tick',packet);assert.equal(r.data.self.invRevision,expected);assert.equal(r.data.self.inventory.slots[3].durability,1);
  r=await f.call('gear','servers/smp/tick',tick(join,3,[{type:'inventory',revision:expected,op:'click',list:'slots',index:3}],{inventory:{slots:Array(36).fill(newStack('diamond',64))}}));assert.equal(r.data.self.inventory.cursor.id,'diamond_pickaxe');assert.ok(!r.data.self.inventory.slots.some(s=>s?.id==='diamond'));
}finally{f.env.close();}});

test('expired rejoin retains the latest SMP save and another tab invalidates the old session',async()=>{const f=await fixture();try{const profile=await f.profile('return','Returning'),join=await f.join('return','smp');const state=roomState(f.env,'smp'),p=state.players[profile.id];p.seen=Date.now()-70000;p.inventory.slots[5]=newStack('diamond',7);putRoom(f.env,state);const resumed=await f.join('return','smp');assert.equal(resumed.self.inventory.slots[5].count,7);const old=await f.call('return','servers/smp/tick',tick(join,1));assert.equal(old.status,409);assert.equal(old.data.rejoin,true);
}finally{f.env.close();}});

test('arena spawn points have floors and clear bodies for 2, 8, 24 and 64 players',()=>{for(const count of [2,8,24,64])for(const [name,generator] of [['skywars',6],['spleef',7]]){const world=new World(42,generator,{count});for(let i=0;i<count;i++){const p=arenaSpawn(name,i,count);assert.equal(world.collides(p.x,p.y,p.z),false,`${name} ${count} ${i} obstructed`);assert.equal(world.collides(p.x,p.y-.1,p.z),true,`${name} ${count} ${i} missing floor`);}}});

function aim(p,target){const dx=target.x+.5-p.x,dy=target.y+.5-p.y-1.62,dz=target.z+.5-p.z;return{yaw:Math.atan2(-dx,-dz),pitch:Math.atan2(dy,Math.hypot(dx,dz))};}
function edit(env,room,dimension,x,y,z,id){env.sqlite.prepare('INSERT OR REPLACE INTO world_blocks(room_id,dimension,x,y,z,block,revision) VALUES (?,?,?,?,?,?,0)').run(room,dimension,x,y,z,id);}
test('portal ignition, Nether travel, twelve eyes, dragon defeat and exit persist',async()=>{const f=await fixture();try{const profile=await f.profile('quest','QuestPlayer'),join=await f.join('quest','smp');let state=roomState(f.env,'smp'),p=state.players[profile.id];Object.assign(p,{x:1.5,y:10,z:4.5,physicsAt:Date.now()+10000});p.inventory.slots[0]=newStack('flint_and_steel');putRoom(f.env,state);
  for(let x=-3;x<=6;x++)for(let z=-2;z<=6;z++)for(let y=9;y<=15;y++)edit(f.env,'smp','overworld',x,y,z,y===9?B.STONE:B.AIR);
  for(let u=0;u<4;u++)for(let v=0;v<5;v++)if(u===0||u===3||v===0||v===4)edit(f.env,'smp','overworld',u,10+v,0,B.OBSIDIAN);
  const target={x:0,y:12,z:0};let r=await f.call('quest','servers/smp/tick',tick(join,1,[{type:'ignite',...target}],aim(p,target)));assert.equal(r.data.actions[0].ok,true,JSON.stringify(r.data.actions));assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM world_blocks WHERE block=?').get(B.NETHER_PORTAL).n,6);
  state=roomState(f.env,'smp');p=state.players[profile.id];Object.assign(p,{x:1.5,y:11,z:.5,portalSince:Date.now()-1500,physicsAt:Date.now()+10000});putRoom(f.env,state);r=await f.call('quest','servers/smp/tick',tick(join,2));assert.equal(r.data.self.dimension,'nether');assert.ok(r.data.self.netherReturn);let epoch=r.data.self.epoch;
  const frames=[];for(const x of [-2,2])for(let z=-1;z<=1;z++)frames.push({x:STRONGHOLD.x+x,y:STRONGHOLD.y+1,z:STRONGHOLD.z+z});for(const z of [-2,2])for(let x=-1;x<=1;x++)frames.push({x:STRONGHOLD.x+x,y:STRONGHOLD.y+1,z:STRONGHOLD.z+z});
  state=roomState(f.env,'smp');p=state.players[profile.id];Object.assign(p,{dimension:'overworld',x:STRONGHOLD.x+.5,y:STRONGHOLD.y+2,z:STRONGHOLD.z+.5,physicsAt:Date.now()+100000});p.inventory.slots[0]=newStack('eye_of_ender',12);putRoom(f.env,state);
  for(let i=0;i<12;i++){const t=frames[i];r=await f.call('quest','servers/smp/tick',{...tick(join,3+i,[{type:'insertEye',...t}],aim(p,t)),epoch});assert.equal(r.data.actions[0].ok,true,JSON.stringify(r.data.actions));}
  assert.equal(r.data.progression.portalOpen,true);assert.equal(r.data.self.inventory.slots[0],null);assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM world_blocks WHERE block=?').get(B.END_PORTAL).n,9);
  state=roomState(f.env,'smp');p=state.players[profile.id];Object.assign(p,{y:STRONGHOLD.y+1,portalSince:Date.now()-1500,portalAfter:0,physicsAt:Date.now()+100000});putRoom(f.env,state);r=await f.call('quest','servers/smp/tick',{...tick(join,15),epoch});assert.equal(r.data.self.dimension,'end');epoch=r.data.self.epoch;
  state=roomState(f.env,'smp');p=state.players[profile.id];Object.assign(p,{x:.5,y:45,z:4.5,physicsAt:Date.now()+100000});p.inventory.slots[0]=newStack('diamond_sword');const dragon=progressState(state).dragon;Object.assign(dragon,{x:.5,y:46.6,z:.5,health:1,age:32,phaseAt:Date.now()});dragon.crystals.forEach(c=>c.alive=false);putRoom(f.env,state);
  r=await f.call('quest','servers/smp/tick',{...tick(join,16,[{type:'swing',target:'dragon'}]),epoch,yaw:0,pitch:0});assert.equal(r.data.progression.dragon.defeated,true);assert.equal(r.data.actions[0].hit,true);
  state=roomState(f.env,'smp');state.progression.dragon.phaseAt=Date.now()-5000;state.progression.lastTick=Date.now()-100;putRoom(f.env,state);r=await f.call('quest','servers/smp/tick',{...tick(join,17),epoch});assert.equal(r.data.progression.exitOpen,true);assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM world_blocks WHERE dimension=? AND block=?').get('end',B.DRAGON_EGG).n,1);
}finally{f.env.close();}});

test('generated chests share contents and cannot be looted twice',async()=>{const f=await fixture();try{const profile=await f.profile('chest','ChestPlayer'),join=await f.join('chest','smp');const t={x:STRONGHOLD.x+9,y:STRONGHOLD.y+1,z:STRONGHOLD.z};let state=roomState(f.env,'smp'),p=state.players[profile.id];Object.assign(p,{x:t.x+.5,y:t.y,z:t.z+3.5,physicsAt:Date.now()+10000});putRoom(f.env,state);let r=await f.call('chest','servers/smp/tick',tick(join,1,[{type:'open',...t}],aim(p,t)));assert.equal(r.data.actions[0].ok,true);const c=r.data.self.container;assert.equal(c.data.slots[2].id,'ender_pearl');r=await f.call('chest','servers/smp/tick',tick(join,2,[{type:'inventory',revision:r.data.self.invRevision,containerRevision:c.revision,list:'container',index:2,op:'quickMove'}],aim(p,t)));assert.equal(r.data.actions[0].ok,true);assert.ok(r.data.self.inventory.slots.some(s=>s?.id==='ender_pearl'&&s.count===12));r=await f.call('chest','servers/smp/tick',tick(join,3,[{type:'open',...t}],aim(p,t)));assert.equal(r.data.self.container.data.slots[2],null);
}finally{f.env.close();}});

test('same-update final deaths produce a draw, and leave terminates an action batch',async()=>{const f=await fixture();try{const a=await f.profile('tieA','jenwin'),b=await f.profile('tieB','Contender');const ja=await f.join('tieA','spleef'),jb=await f.join('tieB','spleef');let state=roomState(f.env,'spleef');state.phase='playing';state.roster=[a.id,b.id];for(const p of Object.values(state.players))Object.assign(p,{x:100,y:2,z:100,vy:-15,physicsAt:Date.now()-200});putRoom(f.env,state);let r=await f.call('tieA','servers/spleef/tick',tick(ja,1));assert.equal(r.data.server.winner,null);assert.equal(r.data.server.phase,'finished');assert.equal(r.data.self.alive,false);
  const solo=await f.join('tieA','smp');r=await f.call('tieA','servers/smp/tick',tick(solo,1,[{type:'leave'},{type:'drop',all:true}]));assert.equal(r.data.left,true);state=roomState(f.env,'smp');assert.equal(state.drops.length,0);const rejoined=await f.join('tieA','smp');assert.equal(rejoined.self.inventory.slots[0].id,'wood_pickaxe');
}finally{f.env.close();}});
