// Authoritative portal and survival-route regressions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const repo=new URL('../',import.meta.url);
const {localEnvironment}=await import(new URL('scripts/local-runtime.mjs',repo));
const {default:worker}=await import(new URL('server/worker.js',repo));
const {findPortalFrame,progressState,progressionAction,portalTick,advanceProgression,hitProgressionEntity}=await import(new URL('server/progression.js',repo));
const {loadContainer}=await import(new URL('server/containers.js',repo));
const {invalidateWorlds}=await import(new URL('server/world-cache.js',repo));
const {World}=await import(new URL('dist/world.js',repo));
const {B}=await import(new URL('dist/blocks.js',repo));
const {Inventory,newStack,RECIPES}=await import(new URL('dist/inventory.js',repo));
const {STRONGHOLD,FORTRESS}=await import(new URL('dist/online-rules.js',repo));

async function fixture(t){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'everwild-portal-')),env=await localEnvironment(directory,{memory:true}),original=Date.now,random=Math.random;let now=original();Date.now=()=>now;
 t.after(()=>{Date.now=original;Math.random=random;env.close();fs.rmdirSync(directory);});env.ASSETS={fetch:()=>new Response('game')};
 const call=async(route,body)=>{const r=await worker.fetch(new Request('https://game.test/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Everwild-Client':'1','oai-authenticated-user-id':'portal-probe','oai-authenticated-user-email':'portal-probe@test.invalid'},body:JSON.stringify(body)}),env),data=await r.json();assert.ok([200,201].includes(r.status),JSON.stringify(data));return data;};
 const profile=(await call('profile',{name:'PortalProbe'})).profile,join=await call('servers/smp/join',{}),read=()=>JSON.parse(env.sqlite.prepare('SELECT data FROM rooms WHERE id=?').get('smp').data),state=read(),p=state.players[profile.id];Object.assign(p,{x:1.5,y:76,z:3.5,dimension:'overworld',physicsAt:now+100000,health:20,alive:true,spectator:false});p.inventory.slots[0]=newStack('flint_and_steel');p.inventory.selected=0;progressState(state).lastTick=now;
 const write=()=>{env.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(state),'smp');invalidateWorlds(env,'smp');};
 const edit=(x,y,z,id,dimension='overworld')=>env.sqlite.prepare('INSERT OR REPLACE INTO world_blocks(room_id,dimension,x,y,z,block,revision) VALUES (?,?,?,?,?,?,0)').run('smp',dimension,x,y,z,id);
 for(let x=-2;x<=5;x++)for(let z=-3;z<=5;z++)for(let y=74;y<=81;y++)edit(x,y,z,y===74?B.STONE:B.AIR);
 const tick=(actions,seq=1,extra={})=>call('servers/smp/tick',{session:join.session,epoch:p.epoch,seq,yaw:0,pitch:0,actions,...extra});write();return{env,state,p,join,read,write,edit,tick,now:()=>now,advance:ms=>now+=ms};
}
function frameWorld(axis='x',width=4,height=5,corners=false,base={x:-17,y:30,z:15}){
 const cells=new Map(),point=(u,v)=>({x:base.x+(axis==='x'?u:0),y:base.y+v,z:base.z+(axis==='z'?u:0)}),key=p=>[Math.floor(p.x),Math.floor(p.y),Math.floor(p.z)].join(','),world={get:(x,y,z)=>cells.get(key({x,y,z}))||B.AIR,set:(x,y,z,id)=>cells.set(key({x,y,z}),id)};
 for(let u=0;u<width;u++)for(let v=0;v<height;v++)if(u===0||u===width-1||v===0||v===height-1){if(!corners&&(u===0||u===width-1)&&(v===0||v===height-1))continue;const p=point(u,v);world.set(p.x,p.y,p.z,B.OBSIDIAN);}return{world,point,cells};
}
for(const axis of ['x','z'])test('minimum '+axis+' frame accepts full and optional corners at negative chunk seams',()=>{
 for(const corners of [false,true]){const f=frameWorld(axis,4,5,corners);for(const [u,v]of [[0,1],[3,2],[1,0],[2,4]]){const result=findPortalFrame(f.world,f.point(u,v));assert.equal(result?.length,6,JSON.stringify({axis,corners,u,v}));}}
});
test('rectangular portal widths/heights up to 21-block openings work in both orientations',()=>{
 for(const axis of ['x','z'])for(const [width,height]of [[5,5],[4,8],[7,9],[23,23]]){const f=frameWorld(axis,width,height);assert.equal(findPortalFrame(f.world,f.point(0,1))?.length,(width-2)*(height-2),JSON.stringify({axis,width,height}));}
});
test('missing non-corner edge and solid-filled opening are rejected without writes',()=>{
 for(const axis of ['x','z'])for(const [u,v]of [[0,2],[1,0],[1,2]]){const f=frameWorld(axis);const p=f.point(u,v);f.world.set(p.x,p.y,p.z,u===1&&v===2?B.STONE:B.AIR);const before=JSON.stringify([...f.cells]);assert.equal(findPortalFrame(f.world,f.point(0,1)),null);assert.equal(JSON.stringify([...f.cells]),before);}
});
function writeFrame(f){for(let u=0;u<4;u++)for(let v=0;v<5;v++)if(u===0||u===3||v===0||v===4)f.edit(u,75+v,0,B.OBSIDIAN);}
test('SMP ignition recognizes the adjacent fire cell of a clicked background wall',async t=>{
 const f=await fixture(t);writeFrame(f);for(let x=1;x<=2;x++)for(let y=76;y<=78;y++)f.edit(x,y,-1,B.STONE);f.write();const before=f.p.inventory.slots[0].durability,r=await f.tick([{type:'ignite',x:1,y:77,z:-1}]);assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM world_blocks WHERE block=?').get(B.NETHER_PORTAL).n,6);assert.equal(r.self.inventory.slots[0].durability,before-1);
});
test('SMP front-face click on the obsidian frame preserves existing ignition behavior',async t=>{
 const f=await fixture(t);writeFrame(f);f.write();const r=await f.tick([{type:'ignite',x:0,y:77,z:0}],1,{yaw:Math.atan2(1,3),pitch:Math.atan2(-.12,Math.hypot(1,3))});assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM world_blocks WHERE block=?').get(B.NETHER_PORTAL).n,6);
});
test('SMP ignition still rejects an out-of-reach forged target and keeps durability',async t=>{
 const f=await fixture(t);writeFrame(f);f.write();const before=f.p.inventory.slots[0].durability,r=await f.tick([{type:'ignite',x:100,y:77,z:0}]);assert.equal(r.actions[0].ok,false);assert.equal(r.self.inventory.slots[0].durability,before);assert.equal(f.env.sqlite.prepare('SELECT count(*) n FROM world_blocks WHERE block=?').get(B.NETHER_PORTAL).n,0);
});
test('SMP gravel mining supplies flint and actual craft command makes flint and steel',async t=>{
 const f=await fixture(t);Object.assign(f.p,{x:.5,y:76,z:2.5});f.p.inventory.slots[0]=newStack('diamond_shovel');f.p.inventory.slots[1]=newStack('iron_ingot');f.edit(0,75,2,B.STONE);f.edit(0,77,0,B.GRAVEL);f.write();const target={x:0,y:77,z:0},view={yaw:0,pitch:Math.atan2(-.12,2)};let r=await f.tick([{type:'mineStart',...target}],1,view);assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));f.advance(2000);Math.random=()=>0;r=await f.tick([{type:'mine',...target}],2,view);assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));assert.ok(r.self.inventory.slots.some(s=>s?.id==='flint'),'Successful SMP gravel harvest produced no flint');r=await f.tick([{type:'inventory',op:'craft',recipe:RECIPES.findIndex(q=>q.id==='flint_and_steel'),revision:r.self.invRevision}],3,view);assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));assert.equal(r.self.inventory.slots.find(s=>s?.id==='flint_and_steel')?.durability,64);assert.equal(r.self.inventory.slots.some(s=>s?.id==='flint'||s?.id==='iron_ingot'),false);
});
test('obtainable wool can supply string for a survival bow',()=>{
 const inv=new Inventory();inv.add(B.WOOL,1);inv.add('stick',3);const string=RECIPES.find(r=>r.id==='string'&&inv.canCraft(r,true));assert.ok(string,'No recipe turns obtainable wool into otherwise unobtainable SMP string');assert.equal(inv.craft(string,true),true);const bow=RECIPES.find(r=>r.id==='bow');assert.equal(inv.craft(bow,true),true);assert.equal(inv.count('bow'),1);
});
test('SMP inventory craft commands turn wool and sticks into a bow at a table',async t=>{
 const f=await fixture(t);Object.assign(f.p,{x:.5,y:76,z:2.5});f.p.inventory.slots[0]=newStack(B.WOOL);f.p.inventory.slots[1]=newStack('stick',3);f.edit(0,75,2,B.STONE);f.edit(0,77,0,B.CRAFT);f.write();const view={yaw:0,pitch:Math.atan2(-.12,2)};let r=await f.tick([{type:'inventory',op:'craft',recipe:RECIPES.findIndex(q=>q.id==='string'),revision:f.p.invRevision}],1,view);assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));assert.equal(r.self.inventory.slots.find(s=>s?.id==='string')?.count,4);r=await f.tick([{type:'inventory',op:'craft',recipe:RECIPES.findIndex(q=>q.id==='bow'),revision:r.self.invRevision}],2,view);assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));assert.equal(r.self.inventory.slots.find(s=>s?.id==='bow')?.count,1);assert.equal(r.self.inventory.slots.find(s=>s?.id==='string')?.count,1);assert.equal(r.self.inventory.slots.some(s=>s?.id==='stick'),false);
});
test('generated stronghold and fortress loot can craft all twelve required Eyes',async t=>{
 const f=await fixture(t),inv=new Inventory(),worlds={overworld:new World(f.state.seed,3,{online:true,exploration:f.state.exploration}),nether:new World(f.state.seed,4,{online:true,exploration:f.state.exploration})};
 const collect=async(dimension,position)=>{const p={...f.p,dimension,x:position[0]+.5,y:position[1],z:position[2]+2.5},world=worlds[dimension];assert.equal(world.get(...position),B.CHEST);const row=await loadContainer(f.env,f.state,p,{dimension,position:position.join(','),kind:'chest'},world,f.now());for(const s of row.data.slots)if(s)inv.add(s.id,s.count);return row;};
 await collect('overworld',[STRONGHOLD.x+9,STRONGHOLD.y+1,STRONGHOLD.z]);assert.equal(inv.count('ender_pearl'),12);assert.equal(inv.count('eye_of_ender'),2);
 for(const z of [-12,12])await collect('nether',[FORTRESS.x-16,FORTRESS.y,z]);assert.ok(inv.count('blaze_rod')>=5,'Two actual fortress chest descriptors do not supply needed rods');for(let i=0;i<5;i++)assert.equal(inv.craft(RECIPES.find(r=>r.id==='blaze_powder')),true);for(let i=0;i<10;i++)assert.equal(inv.craft(RECIPES.find(r=>r.id==='eye_of_ender')),true);assert.equal(inv.count('eye_of_ender'),12);
 const world=worlds.overworld,points=[];for(const dx of [-2,2])for(let dz=-1;dz<=1;dz++)points.push({x:STRONGHOLD.x+dx,y:STRONGHOLD.y+1,z:STRONGHOLD.z+dz});for(const dz of [-2,2])for(let dx=-1;dx<=1;dx++)points.push({x:STRONGHOLD.x+dx,y:STRONGHOLD.y+1,z:STRONGHOLD.z+dz});
 inv.selected=inv.slots.findIndex(s=>s?.id==='eye_of_ender');const p={...f.p,dimension:'overworld'},ops={inventory:()=>inv,saveInventory:()=>{},target:a=>({...a,id:world.get(a.x,a.y,a.z)}),block:()=>{},event:()=>{}};for(const target of points)await progressionAction(f.state,p,{type:'insertEye',...target},world,f.now(),ops);assert.equal(f.state.progression.eyes.length,12);assert.equal(f.state.progression.portalOpen,true);assert.equal(inv.count('eye_of_ender'),0);for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++)assert.equal(world.get(STRONGHOLD.x+x,STRONGHOLD.y+1,STRONGHOLD.z+z),B.END_PORTAL);
});
test('actual Nether and End anchors have clear supported entry and exit bodies',()=>{
 const worlds={overworld:new World(873204,3),nether:new World(873204,4),end:new World(873204,5)},p={id:'route',alive:true,dimension:'overworld',x:1.5,y:31,z:.5,epoch:0,teleport:0,portalSince:1},state={mode:'smp',players:{route:p}};const origin=worlds.overworld;for(let x=-2;x<=5;x++)for(let z=-3;z<=4;z++)for(let y=30;y<=35;y++)origin.set(x,y,z,y===30?B.STONE:B.AIR);for(const x of [1,2])for(const y of [31,32,33])origin.set(x,y,0,B.NETHER_PORTAL);
 portalTick(state,p,origin,2000,()=>{},q=>worlds[q.dimension]);assert.equal(p.dimension,'nether');assert.equal(worlds.nether.collides(p.x,p.y,p.z),false);assert.equal(worlds.nether.collides(p.x,p.y-.1,p.z),true);const saved=structuredClone(p.netherReturn);
 Object.assign(p,{x:-.5,y:36,z:.5,portalAfter:0,portalSince:1});portalTick(state,p,worlds.nether,10000,()=>{},q=>worlds[q.dimension]);assert.equal(p.dimension,'overworld');assert.equal(p.x,saved.x);assert.equal(p.z,saved.z);
 const prog=progressState(state);prog.portalOpen=true;const x=STRONGHOLD.x,y=STRONGHOLD.y+1,z=STRONGHOLD.z;origin.set(x,y,z,B.END_PORTAL);Object.assign(p,{x:x+.5,y,z:z+.5,portalAfter:0,portalSince:1});portalTick(state,p,origin,20000,()=>{},q=>worlds[q.dimension]);assert.equal(p.dimension,'end');assert.equal(worlds.end.collides(p.x,p.y,p.z),false);assert.equal(worlds.end.collides(p.x,p.y-.1,p.z),true);
});
test('progression-enabled solo generator versions all create strongholds while preserving edits',()=>{
 for(const generator of [1,2,3]){const world=new World(873204,generator,{progression:true}),x=STRONGHOLD.x,z=STRONGHOLD.z,y=STRONGHOLD.y;assert.equal(world.get(x-2,y+1,z),B.END_FRAME,'generator '+generator);assert.equal(world.get(x+9,y+1,z),B.CHEST,'generator '+generator);world.set(x+13,y+3,z,B.GOLD_BLOCK);world.chunks.clear();assert.equal(world.get(x+13,y+3,z),B.GOLD_BLOCK,'saved edit lost for generator '+generator);}
});
test('destroying all eight crystals stops healing and dragon death opens a usable return portal',()=>{
 const now=20000,p={id:'quest',name:'Quest',alive:true,dimension:'end',x:5,y:46,z:5},state={mode:'smp',players:{quest:p}},prog=progressState(state),world=new World(873204,5),events=[],ops={event:(type,data)=>events.push({type,...data}),damage:()=>{},drop:()=>{},dimensionBlock:(dimension,x,y,z,id)=>{assert.equal(dimension,'end');world.set(x,y,z,id);},arrowHit:()=>{}};prog.dragon.health=100;prog.lastTick=now-50;advanceProgression(state,()=>world,now,ops);assert.ok(prog.dragon.health>100);for(const c of prog.dragon.crystals)assert.equal(hitProgressionEntity(state,p,c.id,1,now,ops),true);const before=prog.dragon.health;advanceProgression(state,()=>world,now+100,ops);assert.equal(prog.dragon.health,before);assert.equal(hitProgressionEntity(state,p,'dragon',300,now+100,ops),true);advanceProgression(state,()=>world,now+4700,ops);assert.equal(prog.exitOpen,true);assert.equal(world.get(0,49,0),B.DRAGON_EGG);assert.equal(world.get(1,46,0),B.END_PORTAL);const overworld=new World(873204,3,{online:true});Object.assign(p,{x:1.5,y:46,z:.5,portalSince:1,portalAfter:0});portalTick(state,p,world,now+9000,()=>{},q=>q.dimension==='overworld'?overworld:world);assert.equal(p.dimension,'overworld');assert.equal(overworld.collides(p.x,p.y,p.z),false);
});
