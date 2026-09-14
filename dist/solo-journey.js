import * as THREE from 'three';
import {B,BLOCKS,ITEMS} from './blocks.js?v=22';
import {World} from './world.js?v=22';
import {Inventory,newStack} from './inventory.js?v=22';
import {buildSettlement} from './structures.js?v=22';
import {REALMS,STRONGHOLD} from './online-rules.js?v=22';
import {progressState,progressionAction,portalTick,advanceProgression,hitProgressionEntity,safePortalExit} from './progression-core.js?v=22';

const dimensions=['overworld','nether','end'];
const weatherKeys=['time','day','weather','automatic','frontClock','nextFront','wetness','rainAmount','cloudAmount'];
export function validateSoloJourney(data,generator){
  if(data==null)return;const fail=()=>{throw Error('Invalid dimension save');};
  if(data.version!==1||!dimensions.includes(data.dimension)||![1,2,3].includes(data.overworldGenerator))fail();
  if(generator!==undefined&&generator!==(data.dimension==='overworld'?data.overworldGenerator:REALMS[data.dimension]))fail();
  if(data.worlds!=null&&(typeof data.worlds!=='object'||Array.isArray(data.worlds)))fail();
  for(const [dimension,record] of Object.entries(data.worlds||{})){
    if(!dimensions.includes(dimension)||!record||typeof record!=='object')fail();
    for(const key of ['edits','states','saplings','crops','fluids'])if(record[key]!=null&&(!Array.isArray(record[key])||record[key].some(row=>!Array.isArray(row)||row.length!==2)))fail();
    if(record.fluidSources!=null&&!Array.isArray(record.fluidSources))fail();
  }
  const p=data.progression;if(p!=null){const d=p.dragon,position=e=>e&&['x','y','z'].every(k=>Number.isFinite(e[k]));if(!Array.isArray(p.eyes)||p.eyes.some(k=>typeof k!=='string')||!Array.isArray(p.mobs)||!Array.isArray(p.arrows)||!position(d)||!Number.isFinite(d.health)||!Number.isFinite(d.maxHealth)||d.maxHealth<=0||d.health<0||d.health>d.maxHealth||!Number.isFinite(d.age)||!Array.isArray(d.crystals)||d.crystals.some(c=>!position(c)||typeof c.id!=='string'||typeof c.alive!=='boolean')||p.mobs.some(m=>!position(m)||typeof m.id!=='string'||!dimensions.includes(m.dimension)||!Number.isFinite(m.health)))fail();}
}
function captureWorldState(w){return {generator:w.generator,exploration:w.realmOptions.exploration,edits:[...w.edits],states:[...w.states],saplings:[...w.saplings||[]],containers:structuredClone(w.containers),furnaces:structuredClone(w.furnaces||{}),crops:[...w.crops],fluids:[...w.fluids||[]],fluidSources:[...w.fluidSources||[]]};}
export function captureSoloWorld(a){return {...captureWorldState(a.world),creatures:a.creatures.serialize(),drops:a.effects.serializeDrops(),wildlife:a.wildlife.serialize(),boats:a.travel.serialize(),weather:Object.fromEntries(weatherKeys.map(k=>[k,a.sky[k]]))};}
export function restoreSoloWorld(seed,record,generator){
  const w=new World(seed,generator,{progression:true,exploration:record?.exploration||{revision:1,protected:{}}});buildSettlement(w);
  for(const [key,id] of record?.edits||[]){const xyz=String(key).split(',').map(Number);if(xyz.length===3&&xyz.every(Number.isFinite)&&BLOCKS[id])w.set(...xyz,id);}
  w.states=new Map([...w.states,...record?.states||[]]);w.saplings=new Map(record?.saplings||[]);w.containers=structuredClone(record?.containers||w.containers);w.furnaces=structuredClone(record?.furnaces||{});w.crops=new Map([...w.crops,...record?.crops||[]]);w.fluids=new Map(record?.fluids||[]);w.fluidSources=new Set(record?.fluidSources||[]);return w;
}

// Local survival uses the same progression rules as SMP, with no account or network requests.
export class SoloJourney{
  constructor(a){this.a=a;this.enabled=false;this.worlds=new Map();this.records=new Map();this.dimension='overworld';this.epoch=0;}
  get active(){return this.enabled&&!this.a.online?.active;}
  get serverTimeOffset(){return this.clock-Date.now();}
  get entities(){return this.a.online.entities;}
  reset(world){
    this.suspend();this.enabled=true;this.dimension='overworld';this.overworldGenerator=world.generator<4?world.generator:3;this.seed=world.seed;this.clock=Date.now();this.worlds=new Map([['overworld',world]]);this.records=new Map();this.state={mode:'solo',phase:'playing',seed:world.seed,players:{solo:{id:'solo',name:'You',dimension:'overworld',alive:true,seen:this.clock,portalAfter:0,portalSince:0,epoch:0,teleport:0}}};progressState(this.state);this.prepareWorld(world);this.activate();
  }
  prepareWorld(world){
    if(world.generator>=4)return;const was=world.realmOptions.progression;world.realmOptions.progression=true;
    if(!was)for(const [key,c] of world.chunks)if(c.cx*16<=STRONGHOLD.x+14&&c.cx*16+15>=STRONGHOLD.x-80&&c.cz*16<=STRONGHOLD.z+14&&c.cz*16+15>=STRONGHOLD.z-14){world.chunks.delete(key);world.dirty.add(key);}
  }
  activate(){this.enabled=true;this.entities.context=this;this.a.player.onVoid=()=>this.void();}
  suspend(){if(this.a.online?.entities.context===this){this.entities.clear();this.entities.context=null;}this.enabled=false;if(!this.a.online?.active)this.a.player.onVoid=null;}
  self(){
    const p=this.a.player,q=this.state.players.solo;Object.assign(q,{dimension:this.dimension,x:p.position.x,y:p.position.y,z:p.position.z,yaw:p.yaw,pitch:p.pitch,health:p.health,alive:p.health>0,mode:p.mode,seen:this.clock,blocking:p.blocking});return q;
  }
  worldFor=(q)=>{
    const dimension=q.dimension;if(!dimensions.includes(dimension))throw Error('Unknown dimension');let w=this.worlds.get(dimension);
    if(!w){w=restoreSoloWorld(this.seed,this.records.get(dimension),dimension==='overworld'?this.overworldGenerator:REALMS[dimension]);this.worlds.set(dimension,w);}return w;
  };
  ops(){
    const a=this.a,q=this.state.players.solo;
    return {inventory:()=>{if(a.player.mode!=='creative')return a.inventory;const inv=new Inventory();inv.restore(a.inventory.serialize());return inv;},saveInventory:()=>a.inventory.changed(),target:()=>{if(!a.target)throw Error('Aim at the inside face of an obsidian block.');return a.target;},direction:()=>({x:-Math.sin(q.yaw)*Math.cos(q.pitch),y:Math.sin(q.pitch),z:-Math.cos(q.yaw)*Math.cos(q.pitch)}),block:(x,y,z,id,state)=>a.world.set(x,y,z,id,true,state),dimensionBlock:(dimension,x,y,z,id)=>this.worldFor({dimension}).set(x,y,z,id),event:(type,data={})=>this.event(type,data),damage:(_,amount,reason,source)=>{a.player.damage(amount,reason,source?new THREE.Vector3(source.x,source.y,source.z):undefined);q.health=a.player.health;q.alive=q.health>0;},drop:(position,stack)=>{const w=this.worldFor(position.dimension?position:q);if(w===a.world)a.dropItem(stack,new THREE.Vector3(position.x,position.y,position.z));},arrowHit:(_,arrow,owner)=>{a.player.damage(arrow.damage,arrow.fire?'a blaze fireball':owner.name||'an arrow',new THREE.Vector3(arrow.x-arrow.vx*.1,arrow.y-arrow.vy*.1,arrow.z-arrow.vz*.1));q.health=a.player.health;q.alive=q.health>0;}};
  }
  event(type,data){
    const a=this.a;
    if(type==='entity_hurt')a.combat.damage(data,data.amount,{dimension:data.dimension,mine:data.attacker==='solo'});
    if(type==='portal_lit'){a.hand.swing();a.audio.tone(180,.25,'sine',.08);a.ui.toast('Portal lit. Step inside to travel.');}
    if(type==='eye'){const distance=Math.round(Math.hypot(a.player.position.x-STRONGHOLD.x,a.player.position.z-STRONGHOLD.z));a.ui.toast('Stronghold: X '+STRONGHOLD.x+' / Z '+STRONGHOLD.z+' · '+distance+' blocks. Entrance: X '+(STRONGHOLD.x-80)+' / Z '+STRONGHOLD.z+'.');}
    if(type==='end_open'){a.ui.toast('The End portal is open. Bring a bow, arrows, food and armor.');a.achievement('end_portal','The way to the End');}
    if(type==='dragon_defeated'){a.achievement('dragon','Free the End');a.ui.toast('Dragon defeated! The return portal is opening.');}
    if(type==='end_victory')a.ui.toast('You beat the dragon. Collect the egg and enter the center portal to return home.');
  }
  use(){
    if(!this.active)return false;const a=this.a,id=a.inventory.held?.id;
    if(!['flint_and_steel','eye_of_ender','ender_pearl'].includes(id))return false;
    if(id==='flint_and_steel'&&a.target?.id===B.TNT)return false;
    if(a.useCooldown>0)return true;a.useCooldown=.35;const q=this.self();
    try{const type=id==='flint_and_steel'?'ignite':id==='ender_pearl'?'pearl':a.target?.id===B.END_FRAME?'insertEye':'locate';progressionAction(this.state,q,{type,...a.target},a.world,this.clock,this.ops());this.syncEntities();a.hand.swing();}catch(error){a.ui.toast(error.message);}return true;
  }
  prepareChest(t){
    if(!this.active)return;const a=this.a,key=[t.x,t.y,t.z].join(',');if(a.world.containers[key]||a.world.edits.has(key))return;let stacks;
    if(this.dimension==='overworld'&&Math.hypot(t.x-STRONGHOLD.x,t.z-STRONGHOLD.z)<20)stacks=[['ender_pearl',12],['eye_of_ender',2],['bread',10],['iron_ingot',5],['arrow',24]];
    if(this.dimension==='nether'){const l=a.world.terrain.nearLandmarks(t.x,t.z,36).sort((a,b)=>Math.hypot(a.x-t.x,a.z-t.z)-Math.hypot(b.x-t.x,b.z-t.z))[0];stacks=({bastion:[['gold_ingot',12],['diamond',2],['iron_pickaxe',1],[B.BLACKSTONE_BRICKS,24]],camp:[['bread',12],[B.CRIMSON_STEM,20],[B.SHROOMLIGHT,5],['iron_ingot',4]],shrine:[['ender_pearl',3],[B.WARPED_STEM,16],[B.SHROOMLIGHT,6],['arrow',16]],fossil:[['bone',18],['diamond',1],['gold_ingot',4],[B.TORCH,20]]})[l?.kind]||[['blaze_rod',4],['gold_ingot',5],['diamond',2],['bread',6]];}
    if(stacks){const slots=Array(27).fill(null);stacks.forEach(([id,count],i)=>slots[(i*4+2)%27]=newStack(id,count));a.world.containers[key]=slots;}
  }
  ray(origin,direction,max){
    if(!this.active||!this.a.playing)return null;const target=this.entities.target(origin,direction,max);if(!target)return null;const prog=this.state.progression,data=target.id==='dragon'?prog.dragon:prog.mobs.find(m=>m.id===target.id)||prog.dragon.crystals.find(c=>c.id===target.id);if(!data)return null;
    const kind=target.id==='dragon'?'dragon':data.kind||'crystal';return {distance:target.distance,entity:{id:target.id,progression:true,manager:this,kind,position:new THREE.Vector3(data.x,data.y,data.z),health:data.health??1,babyAge:0,type:{name:kind==='dragon'?'Ender Dragon':kind==='crystal'?'End crystal':kind==='blaze'?'Blaze':'Enderman',height:kind==='dragon'?5:kind==='enderman'?2.9:1.7,width:1}}};
  }
  hurt(entity,amount,source,options={}){if(!this.active)return false;const q=this.self();const result=hitProgressionEntity(this.state,q,entity.id,amount,this.clock,this.ops());if(result){this.a.effects.impact(entity.position,options.critical);this.syncEntities();}return result;}
  syncEntities(){const prog=this.state.progression;this.entities.context=this;this.entities.accept({...prog,mobs:prog.mobs.filter(m=>m.dimension===this.dimension),arrows:prog.arrows.filter(m=>m.dimension===this.dimension)},[]);}
  update(dt){
    if(!this.active)return;if(!this.a.playing){if(this.visible){this.entities.clear();this.visible=false;}return;}
    this.visible=true;const running=!this.a.paused&&!this.a.arriving;
    if(running){this.clock+=dt*1000;const q=this.self(),world=this.a.world,teleport=q.teleport;advanceProgression(this.state,this.worldFor,this.clock,this.ops());portalTick(this.state,q,world,this.clock,()=>{},this.worldFor);if(q.dimension!==this.dimension)this.switchDimension(q.dimension,{x:q.x,y:q.y,z:q.z});else if(q.teleport!==teleport)this.movePlayer(q);this.syncEntities();}
    this.entities.update(running?dt:0);
  }
  restoreExtras(record){
    const a=this.a;if(record){a.creatures.restore(record.creatures||[]);a.effects.restoreDrops(record.drops||[],id=>a.ui.icon(id));if(this.dimension==='overworld'){a.wildlife.restore(record.wildlife);a.travel.restore(record.boats);}if(record.weather)for(const k of weatherKeys)if(record.weather[k]!==undefined)a.sky[k]=record.weather[k];}
    if(this.dimension!=='overworld'){a.creatures.list=[];a.creatures.draw();a.sky.weather='clear';a.sky.rainAmount=a.sky.wetness=0;a.sky.automatic=false;}else if(!record)a.sky.automatic=true;
  }
  movePlayer(position){const a=this.a,p=a.player;p.position.set(position.x,position.y,position.z);p.velocity.set(0,0,0);p.previous.copy(p.position);p.fallStart=position.y;p.fireTime=p.fireClock=0;p.vehicle=null;p.keys={};a.cancelUse();}
  switchDimension(dimension,position){
    if(!dimensions.includes(dimension))throw Error('Unknown dimension');const a=this.a;this.records.set(this.dimension,captureSoloWorld(a));this.state.progression.arrows=[];for(const mob of this.state.progression.mobs){mob.attackResolvesAt=null;mob.attackStarted=0;mob.attackTarget=null;}this.entities.clear();this.dimension=dimension;this.epoch++;const world=this.worldFor({dimension});a.connectSoloWorld(world);this.restoreExtras(this.records.get(dimension));this.activate();this.movePlayer(position);a.sky.sunlight.castShadow=!!a.settings.shadows;a.ui.close();a.experience.arrive(dimension==='overworld'?'Returning to the Overworld':dimension==='nether'?'Entering the Nether':'Entering the End');this.syncEntities();a.save();
  }
  respawn(){if(!this.active||this.dimension==='overworld')return;const w=this.worldFor({dimension:'overworld'}),s=this.a.spawn||{x:8,z:16},anchor={x:s.x,y:Number.isFinite(s.y)?s.y:w.surface(s.x,s.z)+.02,z:s.z},exit=safePortalExit(w,anchor)||{x:8,y:w.surface(8,16)+.02,z:16};this.state.players.solo.dimension='overworld';this.state.players.solo.portalAfter=this.clock+4500;this.switchDimension('overworld',exit);}
  void(){
    const p=this.a.player;if(p.mode==='creative'){const w=this.a.world,anchor=this.dimension==='end'?{x:.5,y:45,z:56.5}:this.dimension==='nether'?{x:-.5,y:35,z:3.5}:{x:8,y:w.surface(8,16)+.02,z:16};p.position.set(anchor.x,anchor.y,anchor.z);p.velocity.set(0,0,0);p.flying=true;p.previous.copy(p.position);return;}
    if(p.health>0){p.damageTimer=0;p.damage(1000,'the void');}
  }
  serialize(){
    if(!this.active)return undefined;const q=this.self();for(const [dimension,world] of this.worlds)if(dimension!==this.dimension)this.records.set(dimension,{...this.records.get(dimension),...captureWorldState(world)});return {version:1,dimension:this.dimension,overworldGenerator:this.overworldGenerator,clock:this.clock,progression:structuredClone(this.state.progression),portal:{portalSince:q.portalSince,portalAfter:q.portalAfter,netherReturn:q.netherReturn},worlds:Object.fromEntries([...this.records].filter(([dimension])=>dimension!==this.dimension))};
  }
  restore(data,world){
    validateSoloJourney(data,world.generator);this.reset(world);if(!data)return;
    this.dimension=data.dimension;this.overworldGenerator=data.overworldGenerator;this.clock=Number.isFinite(data.clock)?data.clock:Date.now();this.records=new Map(Object.entries(data.worlds||{}).filter(([d])=>dimensions.includes(d)&&d!==this.dimension));this.worlds=new Map([[this.dimension,world]]);if(data.progression){this.state.progression=structuredClone(data.progression);this.state.progression.lastTick=this.clock;this.state.progression.arrows=[];}Object.assign(this.state.players.solo,data.portal||{},{dimension:this.dimension});this.prepareWorld(world);this.activate();this.syncEntities();
  }
}
