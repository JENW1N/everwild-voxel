// Authoritative combat, packet replay, and obstacle regressions.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const repo=new URL('../',import.meta.url);
const {localEnvironment}=await import(new URL('scripts/local-runtime.mjs',repo));
const {default:worker}=await import(new URL('server/worker.js',repo));
const {progressState,advanceProgression,progressionAction,hitProgressionEntity}=await import(new URL('server/progression.js',repo));
const {invalidateWorlds}=await import(new URL('server/world-cache.js',repo));
const {World}=await import(new URL('dist/world.js',repo));
const {B}=await import(new URL('dist/blocks.js',repo));
const {Inventory,newStack}=await import(new URL('dist/inventory.js',repo));

async function fixture(t,mode='smp'){
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'everwild-combat-')),env=await localEnvironment(directory,{memory:true}),original=Date.now;let now=original();Date.now=()=>now;
 t.after(()=>{Date.now=original;env.close();fs.rmdirSync(directory);});env.ASSETS={fetch:()=>new Response('game')};
 const call=async(user,route,body)=>{const r=await worker.fetch(new Request('https://game.test/api/'+route,{method:'POST',headers:{'Content-Type':'application/json','X-Everwild-Client':'1','oai-authenticated-user-id':user,'oai-authenticated-user-email':user+'@test.invalid'},body:JSON.stringify(body)}),env),data=await r.json();assert.ok([200,201].includes(r.status),JSON.stringify(data));return data;};
 const profiles=[],joins=[];for(const user of ['attacker','defender']){profiles.push((await call(user,'profile',{name:user==='attacker'?'AttackProbe':'DefenseProbe'})).profile);joins.push(await call(user,'servers/'+mode+'/join',{}));}
 const state=JSON.parse(env.sqlite.prepare('SELECT data FROM rooms WHERE id=?').get(mode).data),[a,b]=profiles.map(q=>state.players[q.id]);state.phase='playing';state.roster=[a.id,b.id];
 for(const [i,p]of [a,b].entries())Object.assign(p,{x:.5,y:80,z:i?-1.5:.5,dimension:mode==='smp'?'overworld':mode,physicsAt:now+10000,health:20,alive:true,spectator:false,attackAt:0,yaw:0,pitch:0});a.inventory.slots[0]=newStack('diamond_sword');a.inventory.selected=0;
 progressState(state).lastTick=now;
 const write=()=>{env.sqlite.prepare('UPDATE rooms SET data=? WHERE id=?').run(JSON.stringify(state),mode);invalidateWorlds(env,mode);};
 const edit=(x,y,z,id,dimension=a.dimension)=>env.sqlite.prepare('INSERT OR REPLACE INTO world_blocks(room_id,dimension,x,y,z,block,revision) VALUES (?,?,?,?,?,?,0)').run(mode,dimension,x,y,z,id);
 for(let x=-2;x<=2;x++)for(let z=-4;z<=4;z++)for(let y=79;y<=84;y++)edit(x,y,z,y===79?B.STONE:B.AIR);
 const tick=(actions,seq=1,extra={})=>call('attacker','servers/'+mode+'/tick',{session:joins[0].session,epoch:a.epoch,seq,yaw:0,pitch:Math.atan2(-.65,2),actions,...extra});
 write();return{env,state,a,b,now:()=>now,setNow:v=>now=v,tick,write,edit,read:()=>JSON.parse(env.sqlite.prepare('SELECT data FROM rooms WHERE id=?').get(mode).data)};
}

test('air swing advances animation once and packet replay cannot duplicate it',async t=>{
 const f=await fixture(t),first=await f.tick([{type:'swing'}]),swing=first.events.filter(e=>e.type==='swing');assert.equal(first.actions[0].ok,true);assert.equal(first.actions[0].hit,false);assert.equal(swing.length,1);assert.equal(first.self.attackAt,f.now());const durability=first.self.inventory.slots[0].durability;
 const replay=await f.tick([{type:'swing'}]);assert.equal(replay.events.filter(e=>e.type==='swing').length,1);assert.equal(replay.self.inventory.slots[0].durability,durability);
});

test('Spleef accepts visible air/player swings without health or durability loss',async t=>{
 const f=await fixture(t,'spleef'),before=f.a.inventory.slots[0].durability,r=await f.tick([{type:'swing',target:f.b.id}]);assert.equal(r.actions[0].ok,true,JSON.stringify(r.actions));assert.equal(r.actions[0].hit,false);assert.equal(r.self.attackAt,f.now());assert.equal(r.players.find(p=>p.id===f.b.id).health,20);assert.equal(r.self.inventory.slots[0].durability,before);assert.equal(r.events.filter(e=>e.type==='swing').length,1);
});

test('an off-dimension mob cannot report a hit or consume tool durability',async t=>{
 const f=await fixture(t);f.state.progression.mobs=[{id:'foreign-mob',kind:'cow',dimension:'nether',x:.5,y:80,z:-1.5,health:10}];const before=f.a.inventory.slots[0].durability;f.write();const r=await f.tick([{type:'swing',target:'foreign-mob'}]);assert.equal(r.actions[0].ok,true);assert.equal(r.actions[0].hit,false,JSON.stringify(r.actions));assert.equal(r.self.inventory.slots[0].durability,before);assert.equal(f.read().progression.mobs[0].health,10);
});

test('PvP hurt amount is post-armor actual lost health',async t=>{
 const f=await fixture(t);f.b.inventory.armor=['diamond_helmet','diamond_chestplate','diamond_leggings','diamond_boots'].map(id=>newStack(id));f.write();const r=await f.tick([{type:'swing',target:f.b.id}]);assert.equal(r.actions[0].hit,true);const hurt=r.events.find(e=>e.type==='hurt'&&e.player===f.b.id),health=r.players.find(p=>p.id===f.b.id).health;assert.ok(health>13&&health<20);assert.ok(Math.abs(hurt.amount-(20-health))<1e-9,JSON.stringify({hurt,actual:20-health}));assert.equal(hurt.dimension,'overworld');assert.equal(hurt.source.id,f.a.id);assert.equal(hurt.source.x,f.a.x);assert.equal(hurt.z,f.b.z);assert.equal(r.players.find(p=>p.id===f.b.id).hurtAt,f.now());
});

test('lethal hurt amount is clamped to remaining health and position precedes spectating',async t=>{
 const f=await fixture(t,'skywars');f.b.health=1;const position={x:f.b.x,y:f.b.y+.9,z:f.b.z};f.write();const r=await f.tick([{type:'swing',target:f.b.id}]),hurt=r.events.find(e=>e.type==='hurt'&&e.player===f.b.id);assert.equal(r.actions[0].hit,true);assert.equal(hurt.amount,1);assert.equal(hurt.dimension,'skywars');assert.equal(hurt.x,position.x);assert.equal(hurt.z,position.z);assert.ok(Math.abs(hurt.y-position.y)<1.01);assert.equal(r.players.find(p=>p.id===f.b.id).spectator,true);
});

test('melee target behind a physical wall receives no damage or tool wear',async t=>{
 const f=await fixture(t),before=f.a.inventory.slots[0].durability;for(const y of [80,81])f.edit(0,y,-1,B.STONE);f.write();const r=await f.tick([{type:'swing',target:f.b.id}]);assert.equal(r.actions[0].hit,false);assert.equal(r.players.find(p=>p.id===f.b.id).health,20);assert.equal(r.self.inventory.slots[0].durability,before);
});

test('environmental lethal fall reports actual damage at the landing position',async t=>{
 const f=await fixture(t);Object.assign(f.a,{y:88,vy:-30,health:1,physicsAt:f.now()-500,physics:{fallStart:88,grounded:false}});f.write();const r=await f.tick([]),hurt=r.events.find(e=>e.type==='hurt'&&e.player===f.a.id);assert.ok(hurt,'No landing damage occurred');assert.equal(hurt.amount,1);assert.equal(r.self.health,0);assert.ok(Math.abs(hurt.y-(r.self.y+1.2))<.01,JSON.stringify({hurt,landingY:r.self.y}));
});

test('ordinary mob melee emits authoritative damage, preserves replay and reports lethal clamping',async t=>{
 const f=await fixture(t);f.state.progression.mobs=[{id:'local-cow',kind:'cow',dimension:'overworld',x:.5,y:80,z:-1.5,health:3}];f.write();const first=await f.tick([{type:'swing',target:'local-cow'}]);assert.equal(first.actions[0].hit,true);const hit=first.events.find(e=>e.type==='entity_hurt'&&e.target==='local-cow');assert.equal(hit.amount,3);assert.equal(hit.health,0);assert.equal(hit.dimension,'overworld');assert.equal(hit.kind,'cow');assert.equal(hit.attacker,f.a.id);assert.equal(hit.z,-1.5);const durability=first.self.inventory.slots[0].durability,replay=await f.tick([{type:'swing',target:'local-cow'}]);assert.equal(replay.events.filter(e=>e.type==='entity_hurt'&&e.target==='local-cow').length,1);assert.equal(replay.self.inventory.slots[0].durability,durability);assert.equal(f.read().drops.length,1);
});

function mobFixture({blocked=false,vertical=false,kind='enderman',distance=2}={}){
 let now=10000;const p={id:'target-player',name:'Target',x:.5,y:vertical?60:40,z:.5,dimension:'overworld',seen:now,alive:true,health:20};const state={mode:'smp',players:{[p.id]:p}},prog=progressState(state);prog.lastTick=now-50;
 const mob={id:'fixture-mob',kind,x:.5,y:40,z:.5+distance,dimension:'overworld',homeX:.5,homeZ:.5+distance,health:30,age:0,walk:0,attackAt:0,spawned:1,target:p.id};prog.mobs=[mob];
 // Prevent unrelated natural spawns; existing mob remains on a support surface.
 const rays=[],world={height:()=>40,collides:()=>true,ray:(origin,dir,length)=>{rays.push({origin:{...origin},dir:{...dir},length});return blocked?{id:B.STONE,distance:.5,normal:{x:0,y:0,z:1}}:null;}};
 const damage=[],events=[],ops={damage:(target,amount,reason,source)=>{target.health=Math.max(0,target.health-amount);damage.push({target:target.id,amount,reason,source});},event:(type,data)=>events.push({type,...data}),drop:()=>{},dimensionBlock:()=>{},arrowHit:()=>{}};
 const run=(dt=50)=>{now+=dt;p.seen=now;advanceProgression(state,()=>world,now,ops);};return{p,mob,state,prog,world,rays,damage,events,run,ops};
}

test('hostile melee cannot damage through a physical wall',()=>{const f=mobFixture({blocked:true});for(let i=0;i<15;i++)f.run();assert.equal(f.p.health,20,JSON.stringify(f.damage));});
test('hostile melee cannot damage a player twenty meters above it',()=>{const f=mobFixture({vertical:true});for(let i=0;i<15;i++)f.run();assert.equal(f.p.health,20,JSON.stringify(f.damage));});
test('hostile melee has an observable windup before damaging an in-reach target',()=>{const f=mobFixture();f.run();assert.equal(f.p.health,20,'Damage is immediate instead of following the visible attack');assert.ok(f.mob.attackAt>0);for(let i=0;i<12;i++)f.run();assert.ok(f.p.health<20,'A valid attack never resolves');});
test('hostile windup rechecks target dimension before damage',()=>{const f=mobFixture();f.run();f.p.dimension='nether';for(let i=0;i<12;i++)f.run();assert.equal(f.p.health,20,JSON.stringify(f.damage));});
test('melee windup is 300 ms and impact cancels after the target escapes reach',()=>{const f=mobFixture();f.run();assert.equal(f.mob.attackResolvesAt-f.mob.attackStarted,300);const attack=f.events.find(e=>e.type==='mob_attack');assert.equal(attack.windup,300);assert.equal(attack.target,f.mob.id);assert.equal(attack.dimension,f.mob.dimension);f.p.z=-9;for(let i=0;i<12;i++)f.run();assert.equal(f.p.health,20);});
test('a wall appearing during windup cancels both melee and ranged impacts',()=>{for(const kind of ['enderman','blaze']){const f=mobFixture({kind,distance:kind==='blaze'?10:2});f.run();assert.ok(f.mob.attackResolvesAt);assert.equal(f.mob.attackResolvesAt-f.mob.attackStarted,kind==='blaze'?550:300);f.world.ray=()=>({id:B.STONE,distance:.5,normal:{x:0,y:0,z:1}});for(let i=0;i<15;i++)f.run();assert.equal(f.p.health,20,kind);assert.equal(f.prog.arrows.length,0,kind);assert.equal(f.damage.length,0,kind);}});
test('hurt cows sheep and chickens flee without retaliating',()=>{for(const kind of ['cow','sheep','chicken']){const f=mobFixture({kind});f.world.collides=(x,y,z)=>y<40||y>40.01;assert.equal(hitProgressionEntity(f.state,f.p,f.mob.id,2,10000,f.ops),true);const distance=Math.hypot(f.p.x-f.mob.x,f.p.z-f.mob.z);for(let i=0;i<12;i++)f.run();assert.ok(Math.hypot(f.p.x-f.mob.x,f.p.z-f.mob.z)>distance,kind+' did not flee');assert.equal(f.p.health,20,kind);assert.equal(f.damage.length,0,kind);assert.equal(f.events.some(e=>e.type==='mob_attack'),false,kind);}});
test('blaze firing ray aims from its actual muzzle to the player center',()=>{const f=mobFixture({kind:'blaze',distance:10});for(let i=0;i<12;i++)f.run();const fire=f.rays.find(r=>r.length>5);assert.ok(fire,'No fireball aim ray was tested');const plane=(f.p.z-fire.origin.z)/fire.dir.z,predictedY=fire.origin.y+plane*fire.dir.y;assert.ok(Math.abs(predictedY-(f.p.y+1))<.01,JSON.stringify({predictedY,targetY:f.p.y+1,fire}));});

test('bow launch cannot skip a closed thin door between the eye and launch offset',async()=>{
 const now=10000,p={id:'archer',name:'Archer',x:.5,y:80,z:.5,dimension:'overworld',alive:true,bowAt:now-1000,bowSlot:0},q={id:'victim',name:'Victim',x:.5,y:80.7,z:-2,dimension:'overworld',alive:true,health:20};const state={mode:'skywars',phase:'playing',players:{archer:p,victim:q}},world=new World(13,8);for(let x=-1;x<=1;x++)for(let z=-4;z<=2;z++)for(let y=79;y<=84;y++)world.set(x,y,z,y===79?B.STONE:B.AIR);world.set(0,80,0,B.DOOR);world.set(0,81,0,B.DOOR_TOP);
 assert.equal(world.collides(p.x,p.y,p.z,.6,1.8),false,'Fixture player must stand legally clear of the door');const eye={x:p.x,y:p.y+1.6,z:p.z};assert.ok(world.ray(eye,{x:0,y:0,z:-1},.7,false,true),'The thin door must intersect the launch offset');
 const inv=new Inventory();inv.slots[0]=newStack('bow');inv.slots[1]=newStack('arrow',2);let hit=0;const ops={inventory:()=>inv,saveInventory:()=>{},direction:()=>({x:0,y:0,z:-1}),event:()=>{},arrowHit:()=>hit++,drop:()=>{},damage:()=>{},dimensionBlock:()=>{}};const prog=progressState(state);prog.lastTick=now;await progressionAction(state,p,{type:'bowRelease'},world,now,ops);for(let i=1;i<=10;i++)advanceProgression(state,()=>world,now+i*50,ops);assert.equal(hit,0,'Projectile spawned through the closed door and hit a player behind it');
});
