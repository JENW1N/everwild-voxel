import {editedWorld,invalidateWorlds} from './world-cache.js';
import {recordExploration} from '../dist/exploration-journal.js';
import {explorationProtection} from '../dist/exploration.js';
import {interactBlock,placeBlock} from './building.js';
import {progressState,safePortalExit,portalTick,progressionAction,hitProgressionEntity,entityPosition,advanceProgression} from './progression.js';
import {openContainer,loadContainer,containerInventory,writeContainer} from './containers.js';
import { HttpError, clamp, finite } from './http.js';
import { first, all, run, statement } from './database.js';
import { publicProfile } from './profiles.js';
import { SERVER_RULES, REALMS, arenaSpawn, lobbySpawn, spawnItems } from '../dist/online-rules.js';
import { Inventory, newStack, RECIPES } from '../dist/inventory.js';
import { B, BLOCKS, ITEMS } from '../dist/blocks.js';
import { World } from '../dist/world.js';
import { Player } from '../dist/player.js';

const LIVE_MS = 20000;
const PAUSE_MS = 60000;
const dist = (a,b) => Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const key = (x,y,z) => [x,y,z].join(',');
const freshInventory = mode => { const inv = new Inventory(); for (const [id,n] of spawnItems(mode)) inv.add(id,n); return inv.serialize(); };
function freshRoom(id) { return { id, mode:id, seed:SERVER_RULES[id].seed, phase:id==='smp'?'survival':'lobby', round:0, players:{}, roster:[], events:[], nextEvent:1, drops:[], winner:null, startedAt:0, time:0.28,timeOrigin:Date.now(),exploration:{revision:1,protected:{overworld:[],nether:[]}} }; }
function event(state,type,data={}) { state.events.push({ id:state.nextEvent++, type, at:Date.now(), ...data }); if(state.events.length>80)state.events.shift(); }
function live(player,now=Date.now()) { return now-player.seen<LIVE_MS; }
function rosterAlive(state) { return state.roster.map(id=>state.players[id]).filter(p=>p&&p.alive&&!p.spectator&&live(p)); }
function requireActive(state,p) { if (!p.alive || p.spectator || (state.mode!=='smp'&&state.phase!=='playing')) throw new HttpError(409,state.mode==='smp'?'Respawn to continue your adventure.':'Wait for the next round to play.'); }
function makePlayer(profile, state, saved) {
  const p = { ...publicProfile(profile), x:8.5,y:55,z:8.5, yaw:0,pitch:0,dimension:state.mode==='smp'?'overworld':'lobby', health:20,food:20,oxygen:20,alive:true,spectator:false, inventory:freshInventory(state.mode==='smp'?'smp':'lobby'), seq:0,invRevision:0,seen:Date.now(),session:crypto.randomUUID(),blocking:false,attackAt:0,teleport:1,epoch:state.round,fallTop:0,lastGroundAt:Date.now(),airStartY:0 };
  if (state.mode !== 'smp') { Object.assign(p,lobbySpawn()); p.inventory=new Inventory().serialize(); p.spectator=state.phase==='playing'; }
  else if (saved) { for(const prop of ['x','y','z','yaw','pitch','dimension','health','food','oxygen','inventory','alive','vx','vy','vz','physics','netherReturn','spawn','journal'])if(saved[prop]!==undefined)p[prop]=saved[prop]; }
  p.physicsAt=Date.now();p.physics??={fallStart:p.y};return p;
}
function safeSave(p) { const out = {}; for(const k of ['x','y','z','yaw','pitch','dimension','health','food','oxygen','inventory','alive','vx','vy','vz','physics','netherReturn','spawn','journal'])out[k]=p[k]; return JSON.stringify(out); }
function saveStatement(env,state,p,tag) {
  return statement(env,'INSERT INTO player_saves (profile_id,room_id,data,updated_at) SELECT ?,?,?,? WHERE EXISTS (SELECT 1 FROM rooms WHERE id=? AND commit_tag=?) ON CONFLICT(profile_id,room_id) DO UPDATE SET data=excluded.data,updated_at=excluded.updated_at',p.id,state.id,safeSave(p),Date.now(),state.id,tag);
}
export async function listRooms(env) {
  const rows = await all(env,'SELECT id,data FROM rooms');
  const stored = Object.fromEntries(rows.map(r=>[r.id,JSON.parse(r.data)]));
  return Object.values(SERVER_RULES).map(def=>{const r=stored[def.id];return{...def,players:r?Object.values(r.players).filter(p=>live(p)).length:0,phase:r?.phase||(def.mode==='smp'?'survival':'lobby'),round:r?.round||0};});
}

const roomQueues=new WeakMap();
export async function transactRoom(env,id,operation){let queues=roomQueues.get(env.DB);if(!queues)roomQueues.set(env.DB,queues=new Map());const previous=queues.get(id)||Promise.resolve();const next=previous.catch(()=>{}).then(()=>transactRoomInner(env,id,operation));queues.set(id,next);try{return await next;}catch(error){invalidateWorlds(env,id);throw error;}finally{if(queues.get(id)===next)queues.delete(id);}}
async function transactRoomInner(env,id,operation) {
  if(!SERVER_RULES[id])throw new HttpError(404,'Server not found.');
  await run(env,'INSERT OR IGNORE INTO rooms (id,revision,commit_tag,data,updated_at) VALUES (?,0,?,?,?)',id,crypto.randomUUID(),JSON.stringify(freshRoom(id)),Date.now());
  for(let attempt=0;attempt<9;attempt++) {
    const row=await first(env,'SELECT * FROM rooms WHERE id=?',id), state=JSON.parse(row.data), tag=crypto.randomUUID(), pending=[],expired=new Map();
    if(state.mode==='smp'&&!state.exploration){
      const [edits,containers,saves]=await Promise.all([all(env,'SELECT dimension,x,z FROM world_blocks WHERE room_id=?',state.id),all(env,'SELECT dimension,position FROM containers WHERE room_id=?',state.id),all(env,'SELECT data FROM player_saves WHERE room_id=?',state.id)]);
      const points=[...edits,...containers.map(c=>{const[x,,z]=c.position.split(',').map(Number);return{dimension:c.dimension,x,z};}),...saves.map(s=>JSON.parse(s.data)),...Object.values(state.players)];state.exploration=explorationProtection(points);
      for(const p of Object.values(state.players)){p.epoch++;p.teleport++;p.mining=null;p.container=null;p.bowAt=0;}
    }
    for(const p of Object.values(state.players))if(Date.now()-p.seen>PAUSE_MS){expired.set(p.id,p);if(state.mode==='smp')pending.push(saveStatement(env,state,p,tag));delete state.players[p.id];}
    const result=await operation(state,row.revision+1,pending,tag,expired);
    advanceMatch(env,state,pending,tag,Date.now());
    const update=statement(env,'UPDATE rooms SET revision=?,commit_tag=?,data=?,updated_at=? WHERE id=? AND revision=?',row.revision+1,tag,JSON.stringify(state),Date.now(),id,row.revision);
    // A unique commit tag guards every dependent write in the same atomic D1
    // batch. A losing compare-and-swap cannot write another player's inventory.
    const out=await env.DB.batch([update,...pending]);
    if(out[0].meta.changes===1)return{state,revision:row.revision+1,result};invalidateWorlds(env,id);
  }
  throw new HttpError(503,'The server is busy. Retrying is safe.');
}

async function terrain(env,state,p) {
  const world=new World(state.seed,REALMS[p.dimension]||3,{ online:true,exploration:state.exploration,count:Math.max(2,state.roster.length), round:state.round });
  const arrows=state.progression?.arrows?.filter(a=>a.owner===p.id)||[];const range=Math.min(192,Math.max(state.mode==='smp'?96:12,...arrows.map(a=>Math.ceil(Math.hypot(a.x-p.x,a.z-p.z))+5)));
  const edits=await all(env,'SELECT x,y,z,block,state FROM world_blocks WHERE room_id=? AND dimension=? AND x BETWEEN ? AND ? AND z BETWEEN ? AND ?',state.id,p.dimension,Math.floor(p.x)-range,Math.floor(p.x)+range,Math.floor(p.z)-range,Math.floor(p.z)+range);
  for(const e of edits)world.set(e.x,e.y,e.z,e.block,true,e.state?JSON.parse(e.state):null);
  return world;
}
function blockWrite(env,state,p,rev,pending,tag,x,y,z,id,blockState=null) {
  pending.push(statement(env,'INSERT INTO world_blocks (room_id,dimension,x,y,z,block,state,revision) SELECT ?,?,?,?,?,?,?,? WHERE EXISTS (SELECT 1 FROM rooms WHERE id=? AND commit_tag=?) ON CONFLICT(room_id,dimension,x,y,z) DO UPDATE SET block=excluded.block,state=excluded.state,revision=excluded.revision',state.id,p.dimension,x,y,z,id,blockState?JSON.stringify(blockState):null,rev,state.id,tag));
  event(state,'block',{dimension:p.dimension,x,y,z,block:id,state:blockState,revision:rev});
}
function invFor(p) { const inv=new Inventory();for(const k of ['slots','grid','armor','offhand','cursor','selected'])inv[k]=structuredClone(p.inventory[k]);return inv; }
function dropStack(p,s,now){return {id:crypto.randomUUID(),item:s.id,count:s.count,durability:s.durability,x:p.x,y:Math.max(2,p.y+.4),z:p.z,dimension:p.dimension,at:now};}
function storeInv(p,inv) { p.inventory=inv.serialize();p.invRevision++; }
function eliminate(state,p,reason,killer=null) {
  if(!p.alive)return;
  p.health=0;p.alive=false;p.blocking=false;p.spectator=state.mode!=='smp';if(p.spectator)enterSpectator(state,p);p.container=null;p.mining=null;p.bowAt=0;p.bowSlot=null;
  if(state.mode==='smp') {
    for(const s of [...p.inventory.slots,...p.inventory.armor,...p.inventory.offhand,p.inventory.cursor,...p.inventory.grid])if(s)state.drops.push(dropStack(p,s,Date.now()));
    p.inventory=new Inventory().serialize();p.invRevision++;
  }
  event(state,'death',{player:p.id,name:p.name,reason,killer});
}
function settleRound(state) {
  if(state.mode==='smp'||state.phase!=='playing')return;
  const survivors=rosterAlive(state);
  if(survivors.length<=1){state.phase='finished';state.winner=survivors[0]?.name||null;state.finishedAt=Date.now();const champion=survivors[0];state.victory={id:state.id+':'+state.round,startedAt:state.finishedAt,duration:10000,winner:champion?{id:champion.id,name:champion.name,skin:champion.skin,skinUrl:champion.skinUrl||null}:null};event(state,'round_end',{winner:state.winner,victory:state.victory});}
}
function damage(state,p,amount,reason,killer,source=state.players[killer]) {
  if(!p.alive||p.spectator)return;const before=p.health;
  const inv=invFor(p), armor=inv.armorPoints;
  p.health=Math.max(0,p.health-Math.max(.5,amount*(1-Math.min(20,Math.max(armor/5,armor-amount/(2+inv.toughness/4)))/25)));
  inv.wearArmor(amount);storeInv(p,inv);
  p.hurtAt=Date.now();event(state,'hurt',{player:p.id,amount:before-p.health,health:p.health,dimension:p.dimension,x:p.x,y:p.y+1.2,z:p.z,source:source?{id:source.id||null,x:source.x,y:source.y,z:source.z}:null});
  if(!p.health)eliminate(state,p,reason,killer);
}

export async function joinRoom(env,id,profile) {
  return transactRoom(env,id,async(state,rev,pending,tag,expired)=>{
    if(Object.values(state.players).filter(p=>live(p)).length>=SERVER_RULES[id].capacity&&!state.players[profile.id])throw new HttpError(409,'This server is full. Try another server.');
    const previous=state.players[profile.id]||(state.mode==='smp'?expired.get(profile.id):null);
    const saved=state.mode==='smp'?await first(env,'SELECT data FROM player_saves WHERE profile_id=? AND room_id=?',profile.id,id):null;
    const p=makePlayer(profile,state,previous||(saved?JSON.parse(saved.data):null));
    if(previous&&state.mode!=='smp'&&previous.round===state.round)Object.assign(p,{...previous,...publicProfile(profile),session:crypto.randomUUID(),seen:Date.now(),seq:0});
    if(state.mode!=='smp'){p.round=state.round;if(state.phase==='playing'||state.phase==='finished'){if(!previous||!live(previous)||!state.roster.includes(p.id)||previous.round!==state.round||previous.spectator||!previous.alive)enterSpectator(state,p);}else{Object.assign(p,lobbySpawn());p.dimension='lobby';p.alive=true;p.spectator=false;p.inventory=new Inventory().serialize();}}
    if(state.mode==='smp'&&!previous&&!saved){const world=await terrain(env,state,p);p.y=world.surface(8,8);}
    state.players[p.id]=p;event(state,'join',{player:p.id,name:p.name});
    if(state.mode==='smp')pending.push(saveStatement(env,state,p,tag));
    return{session:p.session,playerId:p.id};
  });
}

export async function actRoom(env,id,profile,body) {
  return transactRoom(env,id,async(state,rev,pending,tag)=>{
    const p=state.players[profile.id];
    if(!p||p.session!==body.session)throw new HttpError(409,'Your session ended or this profile joined in another tab.',{rejoin:true});
    const seq=body.seq;
    if(!Number.isSafeInteger(seq)||seq<0)throw new HttpError(400,'Invalid update sequence.');
    if(seq<=p.seq)return{playerId:p.id};
    if(seq>p.seq+1000)throw new HttpError(400,'Invalid update sequence.');
    const now=Date.now(), dt=Math.min(.6,Math.max(.01,(now-p.seen)/1000));
    // One edited world per dimension is shared by physics, portals, and projectiles.
    // An arrow must not fall back to pristine terrain when its shooter is idle.
    const dimensionWorlds=await roomWorlds(env,state,rev-1,now);
    const worldFor=q=>dimensionWorlds.get(q.dimension),world=worldFor(p);
    const others=Object.values(state.players).filter(q=>q.id!==p.id&&q.alive&&!q.spectator&&live(q,now)&&now-(q.physicsAt||0)>=190);
    const worlds=others.map(worldFor);
    others.forEach((q,i)=>simulatePlayer(state,q,now-(q.inputAt||0)<500?q.lastInput:null,worlds[i],now));
    p.yaw=clamp(body.yaw,-100000,100000);p.pitch=clamp(body.pitch,-1.56,1.56);p.seen=now;p.seq=seq;p.skin=profile.skin;p.skinUrl=publicProfile(profile).skinUrl;
    p.lastInput=body.epoch===p.epoch?sanitizeInput(body.input):null;p.inputAt=now;if(p.alive&&!p.spectator)simulatePlayer(state,p,p.lastInput,world,now);
    p.yaw=clamp(body.yaw,-100000,100000);p.pitch=clamp(body.pitch,-1.56,1.56);
    p.inventory.selected=Math.floor(clamp(body.selected,0,8));if(p.mining){const m=p.mining,hit=world.ray({x:p.x,y:p.y+1.62,z:p.z},direction(p),5.2);if(body.mining===false||m.slot!==p.inventory.selected||!hit||hit.x!==m.x||hit.y!==m.y||hit.z!==m.z)p.mining=null;}
    if(p.container){try{const c=await loadContainer(env,state,p,p.container,world,now);p.container.data=c.data;p.container.revision=c.revision;if(p.container.kind==='furnace'){p.container.revision=rev;pending.push(writeContainer(env,state,p,p.container.position,c.data,rev,tag));}}catch{p.container=null;}}
    const inv=invFor(p);p.blocking=!!body.blocking&&p.alive&&[inv.held?.id,inv.offhand[0]?.id].includes('shield')&&now>=(p.shieldDisabledUntil||0);
    if(state.mode==='smp'){portalTick(state,p,world,now,(type,data)=>event(state,type,data),worldFor);others.forEach((q,i)=>portalTick(state,q,worlds[i],now,(type,data)=>event(state,type,data),worldFor));}
    p.pose={sneaking:!!body.sneaking,sprinting:!!body.sprinting,swimming:world.waterAt(p.x,p.y+.9,p.z),blocking:p.blocking,held:inv.held?.id||null,offhand:inv.offhand[0]?.id||null,armor:inv.armor.map(s=>s?.id||null)};
    if(!Array.isArray(body.actions)||body.actions.length>8)throw new HttpError(400,'Invalid action batch.');
    const results=[];
    for(const action of body.actions) {
      try { if(body.epoch!==p.epoch&&!['leave','start','reset','respawn'].includes(action?.type))throw new HttpError(409,'Your world changed. Try again.');results.push(await command(env,state,p,action,world,rev,pending,tag,now)); }
      catch(e){if(!(e instanceof HttpError))throw e;results.push({id:action?.id,ok:false,message:e.message,...e.details});}
      if(!state.players[p.id]||p.epoch!==body.epoch)break;
    }
    if(state.mode==='smp'&&state.players[p.id]&&body.epoch===p.epoch)recordExploration(p,world,now);
    const progressionOps=makeProgressionOps(env,state,p,world,rev,pending,tag,now);advanceProgression(state,worldFor,now,progressionOps);
    state.drops=state.drops.filter(d=>now-d.at<300000);
    if(state.mode==='smp'&&now-(p.lastSaved||0)>5000){p.lastSaved=now;pending.push(saveStatement(env,state,p,tag));}
    settleRound(state);
    return{playerId:p.id,actions:results};
  });
}

function sanitizeInput(input){const out={};for(const key of ['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight','jump'])out[key]=input?.[key]===true;out.touchX=clamp(input?.touchX,-1,1);out.touchZ=clamp(input?.touchZ,-1,1);return out;}
const PHYSICS_FIELDS=['grounded','jumpDelay','jumpBuffer','groundGrace','shoreCooldown','fallStart','damageTimer','drownClock','fireTime','fireClock','regenTimer','starveTimer','saturation','exhaustion','hungerEffect','blockTime','bodyHeight','eyeHeight'];
function simulatePlayer(state,p,input,world,now) {
  const sim=new Player(world,null), inv=invFor(p);
  sim.mode='survival';sim.inventory=inv;sim.position.set(p.x,p.y,p.z);sim.previous.copy(sim.position);sim.velocity.set(p.vx||0,p.vy||0,p.vz||0);sim.health=p.health;sim.hunger=p.food;sim.air=p.oxygen;sim.yaw=p.yaw;sim.pitch=p.pitch;sim.blocking=p.blocking;
  for(const field of PHYSICS_FIELDS)if(p.physics?.[field]!==undefined)sim[field]=p.physics[field];
  sim.keys={};for(const name of ['KeyW','KeyA','KeyS','KeyD','Space','ShiftLeft','ShiftRight','ControlLeft','ControlRight'])sim.keys[name]=!!input?.[name];
  sim.touchMove={x:clamp(input?.touchX,-1,1),z:clamp(input?.touchZ,-1,1)};
  sim.onVoid=()=>{sim.health=0;};
  sim.onDamage=(amount,reason)=>{p.hurtAt=now;event(state,'hurt',{player:p.id,amount,health:sim.health,reason,dimension:p.dimension,x:sim.position.x,y:sim.position.y+1.2,z:sim.position.z});};
  if(input?.jump)sim.jumpBuffer=.12;
  const elapsed=Math.min(2,Math.max(0,(now-(p.physicsAt||now))/1000))+(p.physicsRemainder||0);
  const ticks=Math.floor(elapsed/.05);p.physicsAt=now;p.physicsRemainder=elapsed-ticks*.05;
  for(let i=0;i<ticks&&sim.health>0;i++)sim.tick(.05);if(p.lastInput)p.lastInput.jump=false;
  p.x=sim.position.x;p.y=sim.position.y;p.z=sim.position.z;p.vx=sim.velocity.x;p.vy=sim.velocity.y;p.vz=sim.velocity.z;p.health=sim.health;p.food=sim.hunger;p.oxygen=sim.air;
  p.physics={};for(const field of PHYSICS_FIELDS)p.physics[field]=sim[field];
  const next=inv.serialize();if(JSON.stringify(p.inventory)!==JSON.stringify(next))storeInv(p,inv);
  if(!sim.health)eliminate(state,p,p.y<2?'the void':'the environment');else if(p.dimension==='lobby'){p.health=p.food=p.oxygen=20;}
}


function beginRound(env,state,start,now,pending,tag){const players=Object.values(state.players).filter(q=>live(q,now));if(start&&players.length<2)return false;state.countdownAt=null;state.finishedAt=null;invalidateWorlds(env,state.id);
    state.round++;state.phase=start?'playing':'lobby';state.roster=start?players.map(q=>q.id):[];state.winner=null;state.victory=null;state.startedAt=now;state.drops=[];delete state.progression;
    pending.push(statement(env,'DELETE FROM world_blocks WHERE room_id=? AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND commit_tag=?)',state.id,state.id,tag));
    pending.push(statement(env,'DELETE FROM containers WHERE room_id=? AND EXISTS(SELECT 1 FROM rooms WHERE id=? AND commit_tag=?)',state.id,state.id,tag));
    Object.values(state.players).forEach(q=>{const i=players.indexOf(q);Object.assign(q,start?arenaSpawn(state.mode,Math.max(0,i),players.length):lobbySpawn());q.dimension=start?state.mode:'lobby';q.health=20;q.food=20;q.oxygen=20;q.alive=true;q.spectator=start&&i<0;q.alive=!q.spectator;q.blocking=false;q.container=null;q.mining=null;q.bowAt=0;q.bowSlot=null;q.portalSince=0;q.portalAfter=0;q.inventory=start?freshInventory(state.mode):new Inventory().serialize();q.invRevision++;q.epoch=(q.epoch||0)+1;q.round=state.round;q.teleport++;q.fallTop=q.y;q.airStartY=q.y;q.lastGroundAt=now;q.vx=q.vy=q.vz=0;q.physics={fallStart:q.y};q.physicsAt=now;q.physicsRemainder=0;});
    event(state,start?'round_start':'lobby',{round:state.round,players:players.length});
return true;}
function advanceMatch(env,state,pending,tag,now){if(state.mode==='smp')return;for(const p of Object.values(state.players))if(p.spectator&&p.spectating!==null&&!validSpectatorTarget(state,state.players[p.spectating]))p.spectating=rosterAlive(state)[0]?.id||null;settleRound(state);if(state.phase==='finished'){state.finishedAt??=now;if(now-state.finishedAt>=15000)beginRound(env,state,false,now,pending,tag);return;}if(state.phase!=='lobby')return;const count=Object.values(state.players).filter(q=>live(q,now)).length;if(count<2){state.countdownAt=null;return;}if(!state.countdownAt)state.countdownAt=now+(count>=4?30000:120000);else if(count>=4)state.countdownAt=Math.min(state.countdownAt,now+30000);if(now>=state.countdownAt)beginRound(env,state,true,now,pending,tag);}

async function command(env,state,p,a,world,rev,pending,tag,now) {
  if(!a||typeof a.type!=='string')throw new HttpError(400,'Invalid action.');
  const ok=extra=>({id:a.id,ok:true,...extra});
  if(a.type==='leave') { if(state.mode==='smp')pending.push(saveStatement(env,state,p,tag));delete state.players[p.id];event(state,'leave',{player:p.id,name:p.name});settleRound(state);return ok(); }
  if(a.type==='start'||a.type==='reset') {
    if(!p.admin)throw new HttpError(403,'Only the server administrator can start or reset a game.');
    if(state.mode==='smp')throw new HttpError(400,'SMP is always open.');
    if(a.type==='start'&&state.phase==='playing')throw new HttpError(409,'A round is already running.');
    if(a.type==='start'&&Object.values(state.players).filter(q=>live(q)).length<2)throw new HttpError(409,'At least two players must be in the lobby.');
    beginRound(env,state,a.type==='start',now,pending,tag);return ok();
  }
  if(a.type==='respawn') {
    if(p.alive)throw new HttpError(409,'You are already alive.');
    if(state.mode==='smp'){p.dimension='overworld';const base=await terrain(env,state,{...p,x:p.spawn?.x??8.5,z:p.spawn?.z??8.5});const bed=p.spawn&&[B.BED,B.BED_HEAD].includes(base.get(...p.spawn.bed));const destination=bed&&safePortalExit(base,p.spawn)||{x:8.5,y:base.surface(8,8),z:8.5};Object.assign(p,{...destination,health:20,food:20,oxygen:20,alive:true,spectator:false});}
    else{if(state.phase==='playing'||state.phase==='finished')enterSpectator(state,p);else{Object.assign(p,lobbySpawn());p.dimension='lobby';p.health=20;p.alive=true;p.spectator=false;}p.inventory=new Inventory().serialize();}
    p.epoch++;p.teleport++;p.vx=p.vy=p.vz=0;p.physics={fallStart:p.y};p.physicsAt=now;p.physicsRemainder=0;p.fallTop=p.y;p.lastGroundAt=now;p.airStartY=p.y;return ok();
  }
  if(a.type==='spectate'){if(state.mode==='smp'||!p.spectator)throw new HttpError(403,'Spectating is unavailable.');if(a.target!==null&&!state.roster.includes(a.target))throw new HttpError(400,'Choose a player in this round.');const target=state.players[a.target];if(a.target!==null&&!validSpectatorTarget(state,target))throw new HttpError(409,'That player is no longer in the round.');p.spectating=target?.id||null;return ok();}
  if(p.spectator&&a.type!=='respawn')throw new HttpError(403,'Spectators cannot interact with the match.');
  if(a.type==='inventory') {
    if(!p.alive)throw new HttpError(409,'Respawn before moving items.');
    if(a.revision!==p.invRevision)throw new HttpError(409,'Inventory changed. Try that move again.');
    const inv=invFor(p), lists={slots:inv.slots,grid:inv.grid,armor:inv.armor,offhand:inv.offhand};
    const list=lists[a.list],index=a.index;
    if(a.list==='container'||a.list==='furnace')await containerInventory(env,state,p,a,world,rev,pending,tag,now,inv);
    else if(a.op==='swapHands')inv.swapHands();
    else if(a.op==='craft') {
      const station=!!world.ray({x:p.x,y:p.y+1.6,z:p.z},direction(p),5)?.id;
      const recipe=RECIPES[a.recipe];
      if(!recipe||!inv.craft(recipe,station&&nearBlock(world,p,B.CRAFT)))throw new HttpError(409,'You need the ingredients and a crafting table for this recipe.');
    } else if(a.op==='takeCrafted') { const size=nearBlock(world,p,B.CRAFT)?3:2;if(!inv.takeCrafted(size))throw new HttpError(409,'There is no recipe to craft.'); }
    else if(a.op==='close') { p.container=null;inv.closeCrafting(s=>state.drops.push(dropStack(p,s,now))); }
    else {
      if(!list||!Number.isInteger(index)||index<0||index>=list.length)throw new HttpError(400,'Invalid inventory slot.');
      if(a.list==='armor'&&inv.cursor&&ITEMS[inv.cursor.id]?.equipment!==index)throw new HttpError(400,'That item does not fit this armor slot.');
      if(a.op==='click')inv.clickSlot(list,index,!!a.right);
      else if(a.op==='quickMove'){if(a.list==='slots'&&p.container){await containerInventory(env,state,p,{...a,fromBag:true},world,rev,pending,tag,now,inv);}else if(a.list==='slots'&&ITEMS[list[index]?.id]?.equipment!==undefined&&!inv.armor[ITEMS[list[index].id].equipment]){const slot=ITEMS[list[index].id].equipment;inv.armor[slot]=list[index];list[index]=null;}else inv.moveTo(list,index,[{list:inv.slots,indices:Array.from({length:36},(_,i)=>i).filter(i=>list!==inv.slots||i!==index)}]);}
      else if(a.op==='hotbar'&&Number.isInteger(a.slot)&&a.slot>=0&&a.slot<9){if(a.list==='armor'&&inv.slots[a.slot]&&ITEMS[inv.slots[a.slot].id]?.equipment!==index)throw new HttpError(400,'That item does not fit.');[list[index],inv.slots[a.slot]]=[inv.slots[a.slot],list[index]];}
      else throw new HttpError(400,'Unknown inventory action.');
    }
    storeInv(p,inv);return ok();
  }
  if(a.type==='swing'&&p.alive&&!p.spectator&&(state.mode==='spleef'||state.mode!=='smp'&&state.phase!=='playing')){if(now-p.attackAt<500)return ok({hit:false});p.attackAt=now;event(state,'swing',{player:p.id,dimension:p.dimension});return ok({hit:false});}
  requireActive(state,p);
  if(['ignite','locate','insertEye','bucket','pearl','bowStart','bowRelease'].includes(a.type)){const result=await progressionAction(state,p,a,world,now,makeProgressionOps(env,state,p,world,rev,pending,tag,now));if(result)return ok(typeof result==='object'?result:{});}
  if(a.type==='interact'){interactBlock(state,p,targetBlock(world,p,a),world,now,makeProgressionOps(env,state,p,world,rev,pending,tag,now));return ok();}
  if(a.type==='open'){const target=targetBlock(world,p,a);if(![B.CHEST,B.FURNACE].includes(target.id))throw new HttpError(409,'That is not a container.');return ok(await openContainer(env,state,p,target,world,rev,pending,tag,now));}
  if(a.type==='swing') {
    const inv=invFor(p),item=ITEMS[inv.held?.id]||{},cooldown=(item.tool==='sword'?625:item.tool==='axe'?1000:500);
    if(now-p.attackAt<cooldown)throw new HttpError(429,'Your attack is still recovering.');
    p.attackAt=now;event(state,'swing',{player:p.id,dimension:p.dimension});
    const entity=entityPosition(state,a.target);if(entity){const eye={x:p.x,y:p.y+1.55,z:p.z},range=dist(eye,entity),dir=direction(p),to={x:(entity.x-eye.x)/range,y:(entity.y-eye.y)/range,z:(entity.z-eye.z)/range};if(range<=3.25+entity.radius&&dir.x*to.x+dir.y*to.y+dir.z*to.z>.7&&!world.ray(eye,to,Math.max(0,range-entity.radius),false,true)){const hit=hitProgressionEntity(state,p,a.target,item.damage||2,now,makeProgressionOps(env,state,p,world,rev,pending,tag,now));if(hit){inv.damageTool();storeInv(p,inv);}return ok({hit});}return ok({hit:false});}
    const target=state.players[a.target];
    if(!target||target.id===p.id||!target.alive||target.spectator||target.dimension!==p.dimension||!live(target))return ok({hit:false});
    const eye={x:p.x,y:p.y+1.55,z:p.z},center={x:target.x,y:target.y+.9,z:target.z},range=dist(eye,center);
    if(range>3.25)return ok({hit:false});
    const dir=direction(p),to={x:(center.x-eye.x)/range,y:(center.y-eye.y)/range,z:(center.z-eye.z)/range};
    if(dir.x*to.x+dir.y*to.y+dir.z*to.z<.77||world.ray(eye,to,Math.max(0,range-.45),false,true))return ok({hit:false});
    const targetDir=direction(target),facing=(targetDir.x*(p.x-target.x)+targetDir.z*(p.z-target.z))/Math.max(.01,Math.hypot(p.x-target.x,p.z-target.z));
    if(target.blocking&&facing>.25){
      const ti=invFor(target),shield=ti.offhand[0]?.id==='shield'?ti.offhand[0]:ti.held;
      if(shield?.id!=='shield'){target.blocking=false;damage(state,target,item.damage||2,p.name,p.id);inv.damageTool();storeInv(p,inv);return ok({hit:true});}
      shield.durability-=3;if(shield.durability<=0){if(shield===ti.held)ti.slots[ti.selected]=null;else ti.offhand[0]=null;target.blocking=false;}storeInv(target,ti);
      if(item.tool==='axe'){target.shieldDisabledUntil=now+3000;target.blocking=false;}event(state,'shield',{player:target.id,attacker:p.id,dimension:target.dimension});return ok({blocked:true});
    }
    damage(state,target,item.damage||2,p.name,p.id);inv.damageTool();storeInv(p,inv);
    target.vx=to.x*4;target.vy=5;target.vz=to.z*4;if(target.physics)target.physics.grounded=false;event(state,'knockback',{player:target.id,x:target.vx,y:target.vy,z:target.vz});return ok({hit:true});
  }
  if(a.type==='mineStart') {
    const target=targetBlock(world,p,a);
    if(state.mode==='spleef'&&![B.SNOW,B.SNOW_BLOCK].includes(target.id))throw new HttpError(409,'Only the snow floor can be broken.');
    if(state.mode==='skywars'&&p.dimension==='lobby')throw new HttpError(403,'The lobby is protected.');
    p.mining={x:target.x,y:target.y,z:target.z,block:target.id,started:now,slot:p.inventory.selected,held:p.inventory.slots[p.inventory.selected]?.id};return ok();
  }
  if(a.type==='mine') {
    const target=targetBlock(world,p,a),b=BLOCKS[target.id],inv=invFor(p),tool=ITEMS[inv.held?.id],mine=p.mining;
    if(!mine||key(mine.x,mine.y,mine.z)!==key(target.x,target.y,target.z)||mine.block!==target.id||mine.slot!==inv.selected||mine.held!==inv.held?.id)throw new HttpError(409,'Start mining this block again.');
    const correct=tool?.tool===b.tool&&(tool.tier||0)>=(b.tier||0),duration=state.mode==='spleef'?80:Math.max(80,b.hardness*(b.tool==='pickaxe'&&!correct?5:1.5)*1000/(correct?tool.speed||2:1));
    if(!Number.isFinite(duration)||now-mine.started+80<duration)throw new HttpError(409,'Keep mining until the block breaks.');
    if([B.CHEST,B.FURNACE].includes(target.id)){const ref={position:key(target.x,target.y,target.z),dimension:p.dimension,kind:target.id===B.CHEST?'chest':'furnace'},c=await loadContainer(env,state,p,ref,world,now);for(const s of c.data.slots)if(s)state.drops.push(dropStack({...p,x:target.x+.5,y:target.y,z:target.z+.5},s,now));c.data.slots.fill(null);pending.push(writeContainer(env,state,p,ref.position,c.data,rev,tag));}
    const shapeState=world.stateAt(target.x,target.y,target.z);if(b.interact==='door'){const upper=[B.DOOR_TOP,B.DOOR_TOP_OPEN].includes(target.id),Y=target.y+(upper?-1:1);world.set(target.x,Y,target.z,B.AIR);blockWrite(env,state,p,rev,pending,tag,target.x,Y,target.z,B.AIR);}if(b.interact==='bed'&&shapeState.partner){const[X,Y,Z]=shapeState.partner;world.set(X,Y,Z,B.AIR);blockWrite(env,state,p,rev,pending,tag,X,Y,Z,B.AIR);}
    world.set(target.x,target.y,target.z,B.AIR);blockWrite(env,state,p,rev,pending,tag,target.x,target.y,target.z,B.AIR);p.mining=null;
    if(state.mode!=='spleef'){const drop=target.id===B.GRAVEL&&Math.random()<.1?'flint':b.drop??target.id;if(ITEMS[drop]&&(b.tool!=='pickaxe'||correct)&&![B.GLASS,B.GLASS_PANE,B.ICE].includes(target.id)){const left=inv.add(drop,1);if(left)state.drops.push(dropStack(p,newStack(drop,left),now));}inv.damageTool();storeInv(p,inv);}return ok();
  }
  if(a.type==='place') {
    if(state.mode==='spleef')throw new HttpError(403,'Building is disabled during Spleef.');
    const target=targetBlock(world,p,a),inv=invFor(p);placeBlock(state,p,target,world,inv,makeProgressionOps(env,state,p,world,rev,pending,tag,now));storeInv(p,inv);return ok();
  }
  if(a.type==='eat') { const inv=invFor(p),item=ITEMS[inv.held?.id];if(!item?.food||p.food>=20)throw new HttpError(409,'You cannot eat that now.');if(now-(p.eatAt||0)<1400)throw new HttpError(429,'Finish eating first.');p.eatAt=now;p.food=Math.min(20,p.food+item.food);inv.consumeHeld();storeInv(p,inv);return ok(); }
  if(a.type==='drop') { const inv=invFor(p),s=inv.held;if(!s)return ok();const count=a.all?s.count:1;state.drops.push({...dropStack(p,{...s,count},now),owner:p.id});inv.consumeHeld(count);storeInv(p,inv);return ok(); }
  if(a.type==='pickup') { const d=state.drops.find(v=>v.id===a.drop);if(!d||d.dimension!==p.dimension||dist(p,d)>1.8||d.owner===p.id&&now-d.at<1200)return ok();if(world.ray({x:p.x,y:p.y+.6,z:p.z},{x:(d.x-p.x)/Math.max(.01,dist(p,d)),y:(d.y-p.y-.6)/Math.max(.01,dist(p,d)),z:(d.z-p.z)/Math.max(.01,dist(p,d))},Math.max(0,dist(p,d)-.4),false,true))return ok();const inv=invFor(p),left=inv.add(d.item,d.count,d.durability);d.count=left;if(!left)state.drops=state.drops.filter(v=>v!==d);storeInv(p,inv);return ok(); }
  throw new HttpError(400,'Unknown game action.');
}
function makeProgressionOps(env,state,p,world,rev,pending,tag,now){return{inventory:()=>invFor(p),saveInventory:inv=>storeInv(p,inv),target:a=>targetBlock(world,p,a),direction:()=>direction(p),block:(x,y,z,id,blockState)=>blockWrite(env,state,p,rev,pending,tag,x,y,z,id,blockState),dimensionBlock:(dimension,x,y,z,id)=>blockWrite(env,state,{...p,dimension},rev,pending,tag,x,y,z,id),event:(type,data)=>event(state,type,data),damage:(target,amount,reason,source)=>damage(state,target,amount,reason,source?.id,source),drop:(position,stack)=>state.drops.push(dropStack({...p,...position},stack,now)),arrowHit:(target,arrow,owner)=>{if(state.mode!=='smp'&&state.phase!=='playing')return;const inv=invFor(target),shield=[inv.held,inv.offhand[0]].find(s=>s?.id==='shield'),d=direction(target),facing=-d.x*arrow.vx-d.z*arrow.vz;if(target.blocking&&shield&&facing>0){shield.durability-=2;if(shield.durability<=0){if(inv.held===shield)inv.slots[inv.selected]=null;else inv.offhand[0]=null;target.blocking=false;}storeInv(target,inv);event(state,'shield',{player:target.id,attacker:owner.id,dimension:target.dimension});}else damage(state,target,arrow.damage,owner.name||'a blaze fireball',owner.id,owner);}};}
function direction(p) { return{x:-Math.sin(p.yaw)*Math.cos(p.pitch),y:Math.sin(p.pitch),z:-Math.cos(p.yaw)*Math.cos(p.pitch)}; }
function targetBlock(world,p,a) {
  if(![a.x,a.y,a.z].every(Number.isInteger))throw new HttpError(400,'Invalid block position.');
  const target=world.ray({x:p.x,y:p.y+1.62,z:p.z},direction(p),5.2);
  if(!target||target.x!==a.x||target.y!==a.y||target.z!==a.z)throw new HttpError(409,'That block is out of reach.');
  return target;
}
function nearBlock(world,p,id) { for(let x=Math.floor(p.x)-3;x<=p.x+3;x++)for(let z=Math.floor(p.z)-3;z<=p.z+3;z++)for(let y=Math.floor(p.y)-1;y<=p.y+2;y++)if(world.get(x,y,z)===id)return true;return false; }

export async function snapshot(env,result,profileId,query={}) {
  const {state,revision}=result,p=state.players[profileId];
  if(!p)return{left:true};
  const focus=p.spectator&&validSpectatorTarget(state,state.players[p.spectating])?state.players[p.spectating]:null,limit=80+Math.max(30,state.roster.length*3.4),free=p.spectator&&!focus&&Array.isArray(query.camera)?{x:clamp(query.camera[0],-limit,limit),z:clamp(query.camera[1],-limit,limit)}:null,view=focus||free||p;
  const radius=clamp(Number(query.radius)||112,32,160),cx=Math.floor(view.x/16),cz=Math.floor(view.z/16),sameArea=query.area?.cx===cx&&query.area?.cz===cz&&query.area?.radius===radius&&query.area?.dimension===p.dimension&&query.area?.round===state.round,after=sameArea?Math.max(0,finite(Number(query.after))):0;
  const blocks=await all(env,'SELECT x,y,z,block,state,revision FROM world_blocks WHERE room_id=? AND dimension=? AND revision>? AND revision<=? AND x BETWEEN ? AND ? AND z BETWEEN ? AND ? ORDER BY revision,x,y,z LIMIT 8000',state.id,p.dimension,after,revision,cx*16-radius,cx*16+radius+15,cz*16-radius,cz*16+radius+15);
  const complete=blocks.length<8000;if(!complete){const tail=blocks.at(-1).revision;while(blocks.length&&blocks.at(-1).revision===tail)blocks.pop();}const through=complete?revision:(blocks.at(-1)?.revision||after);
  return{server:{...SERVER_RULES[state.id],exploration:state.exploration,time:((Date.now()-(state.timeOrigin||Date.now()))/900000+.28)%1,phase:state.phase,round:state.round,roster:state.roster.length,winner:state.winner,victory:state.phase==='finished'?state.victory||null:null,startedAt:state.startedAt,countdownAt:state.countdownAt||null,resetAt:state.phase==='finished'?(state.finishedAt||Date.now())+15000:null},revision,now:Date.now(),self:{...p,session:undefined},session:result.result?.session,actions:result.result?.actions||[],players:Object.values(state.players).filter(q=>q.id!==p.id&&live(q)).map(q=>({id:q.id,name:q.name,admin:q.admin,skin:q.skin,skinUrl:q.skinUrl,x:q.x,y:q.y,z:q.z,yaw:q.yaw,pitch:q.pitch,dimension:q.dimension,health:q.health,alive:q.alive,spectator:q.spectator,pose:q.pose,attackAt:q.attackAt,hurtAt:q.hurtAt,teleport:q.teleport})),blocks:blocks.map(b=>({...b,state:b.state?JSON.parse(b.state):null})),events:state.events.filter(e=>e.id>(Number(query.event)||0)),drops:state.drops.filter(d=>d.dimension===p.dimension),progression:state.progression?{...state.progression,mobs:state.progression.mobs.filter(m=>m.dimension===p.dimension),arrows:state.progression.arrows.filter(a=>a.dimension===p.dimension)}:null,area:{cx,cz,radius,after,complete,through}};
}

function enterSpectator(state,p){const target=rosterAlive(state).find(q=>q.id!==p.id);p.spectator=true;p.alive=false;p.health=0;p.dimension=state.mode;p.spectating=target?.id||null;Object.assign(p,target?{x:target.x,y:target.y+5,z:target.z}:arenaSpawn(state.mode,0,Math.max(2,state.roster.length)));p.vx=p.vy=p.vz=0;p.blocking=false;p.container=null;p.mining=null;p.bowAt=0;p.inventory=new Inventory().serialize();p.invRevision++;p.epoch++;p.teleport++;}

async function roomWorlds(env,state,revision,now){
 const points=[...Object.values(state.players).filter(q=>live(q,now)),...(state.progression?.arrows||[]),...(state.progression?.mobs||[]),...Object.values(state.players).filter(q=>q.netherReturn).map(q=>({...q.netherReturn,dimension:'overworld'})),...(state.mode==='smp'?[{dimension:'overworld',x:192,z:-192},{dimension:'nether',x:0,z:0},{dimension:'end',x:0,z:56}]:[])];
 const worlds=new Map();await Promise.all([...new Set(points.map(q=>q.dimension))].map(async dimension=>worlds.set(dimension,await editedWorld(env,state,dimension,points.filter(q=>q.dimension===dimension),revision))));return worlds;
}
export async function pulseRoom(env,id){return transactRoom(env,id,async(state,rev,pending,tag)=>{
 const now=Date.now(),players=Object.values(state.players).filter(q=>live(q,now));if(!players.length)return{};
 const worlds=await roomWorlds(env,state,rev-1,now),worldFor=q=>worlds.get(q.dimension);
 for(const p of players){if(p.alive&&!p.spectator){simulatePlayer(state,p,now-(p.inputAt||0)<500?p.lastInput:null,worldFor(p),now);if(state.mode==='smp')portalTick(state,p,worldFor(p),now,(type,data)=>event(state,type,data),worldFor);}}
 advanceProgression(state,worldFor,now,makeProgressionOps(env,state,players[0],worldFor(players[0]),rev,pending,tag,now));state.drops=state.drops.filter(d=>now-d.at<300000);
 if(state.mode==='smp')for(const p of players)if(now-(p.lastSaved||0)>5000){p.lastSaved=now;pending.push(saveStatement(env,state,p,tag));}
 return{};
});}

function validSpectatorTarget(state,target){return !!target&&target.alive&&!target.spectator&&live(target)&&state.roster.includes(target.id)&&target.dimension===state.mode;}
export async function socketSnapshot(env,id,profileId,session,query={}){const row=await first(env,'SELECT data,revision FROM rooms WHERE id=?',id);if(!row)throw new HttpError(404,'Room not found.');const state=JSON.parse(row.data);if(state.players[profileId]?.session!==session)throw new HttpError(409,'Your session ended.',{rejoin:true});return snapshot(env,{state,revision:row.revision},profileId,query);}
