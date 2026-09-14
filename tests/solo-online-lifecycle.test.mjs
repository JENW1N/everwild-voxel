// Exercise real lifecycle, progression and world code with stub rendering and transport.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const repo=new URL('../',import.meta.url);
const {Multiplayer}=await import(new URL('dist/online.js',repo));
const {SoloJourney,validateSoloJourney}=await import(new URL('dist/solo-journey.js',repo));
const {World}=await import(new URL('dist/world.js',repo));
const {Player}=await import(new URL('dist/player.js',repo));
const {Inventory,newStack}=await import(new URL('dist/inventory.js',repo));
const {B,BLOCKS}=await import(new URL('dist/blocks.js',repo));
const {buildSettlement}=await import(new URL('dist/structures.js',repo));
const gameSource=fs.readFileSync(new URL('dist/game.js',repo),'utf8');
const clone=value=>structuredClone(value);
const persisted=value=>JSON.parse(JSON.stringify(value));
const SAVE='everwild-world-v1';

// Execute the actual app.save/app.load and connection assignments without
// importing game.js, whose module boot constructs WebGL and installs the loop.
function assignment(prefix,next){
  const start=gameSource.indexOf(prefix);
  assert.ok(start>=0,'Missing production assignment '+prefix);
  const end=gameSource.indexOf(next,start+prefix.length);
  assert.ok(end>start,'Missing boundary after '+prefix);
  const source=gameSource.slice(start,end);
  assert.ok(!/^(<<<<<<<|=======|>>>>>>>)/m.test(source),'Unresolved merge in '+prefix);
  return source+';';
}
const appAssignments=assignment('app.save=','\napp.export=');
const connectAssignment=assignment('a.connectOnlineWorld=','a.restoreSoloPreview=');
const previewAssignment=assignment('a.restoreSoloPreview=','a.online=new Multiplayer');

function dom(t){
  const original=globalThis.document,nodes=new Map(),buttons=[{disabled:false},{disabled:false}];
  const node=id=>{
    if(!nodes.has(id)){
      const classes=new Set(['hidden']);
      nodes.set(id,{id,isConnected:true,textContent:'',innerHTML:'',style:{},classList:{
        add(...names){names.forEach(n=>classes.add(n));},remove(...names){names.forEach(n=>classes.delete(n));},
        contains(n){return classes.has(n);},toggle(n,force){const on=force??!classes.has(n);on?classes.add(n):classes.delete(n);return on;},
      }});
    }
    return nodes.get(id);
  };
  globalThis.document={getElementById:node,querySelectorAll:s=>s==='[data-join]'?buttons:[]};
  t.after(()=>{if(original===undefined)delete globalThis.document;else globalThis.document=original;});
  return {node,buttons};
}

function fixture(t,dimension='overworld'){
  const uiDom=dom(t),store=new Map(),log={toasts:[],arrivals:[],clear:0,api:[],opens:0};
  const storage={getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)};
  const collection=()=>({list:[],boats:[],serialize(){return clone(this.list);},restore(v){this.list=clone(v||[]);},draw(){},attach(){this.list=[];this.boats=[];}});
  const world=new World(873204,3),inventory=new Inventory(),player=new Player(world,null);
  player.mode='survival';player.inventory=inventory;player.position.set(8,world.surface(8,16)+.02,16);player.previous.copy(player.position);
  const a={world,inventory,player,playing:true,paused:true,arriving:false,tour:false,worldName:'My preserved solo world',
    spawn:null,settings:{shadows:true},unlocked:new Set(['begin']),creatures:collection(),wildlife:collection(),travel:collection(),
    sky:{time:.42,day:7,weather:'storm',automatic:true,frontClock:12,nextFront:190,wetness:.6,rainAmount:.5,cloudAmount:.8,sunlight:{castShadow:true}},
    effects:{drops:[],serializeDrops(){return clone(this.drops);},restoreDrops(v){this.drops=clone(v||[]);},impact(){}},
    expedition:{data:{biomes:['Taiga']},serialize(){return clone(this.data);},restore(v){this.data=clone(v);}},
    ui:{kind:'online',toast:s=>log.toasts.push(s),hotbar(){},drawInventory(){},close(){this.kind=null;a.paused=false;},icon:id=>String(id)},
    hand:{swing(){}},audio:{tone(){},init(){}},combat:{damage(){},clear(){}},achievement(){},
    chunks:{radius:4,update(){}},experience:{arrive:s=>log.arrivals.push(s)},
    cancelUse(){player.blocking=player.usingItem=false;},dropItem:(s,p)=>a.effects.drops.push({stack:clone(s),position:p.toArray()}),
    begin(mode,resume){assert.equal(resume,true);a.playing=true;a.paused=false;player.mode=mode;},respawn(){throw Error('Unexpected death fixture');}};
  const entities={context:null,progression:null,mobs:new Map(),drops:new Map(),arrows:new Map(),crystals:new Map(),dragon:null,
    clear(){log.clear++;this.progression=null;this.mobs.clear();this.drops.clear();this.arrows.clear();this.crystals.clear();this.dragon=null;uiDom.node('dragon-health').classList.add('hidden');},
    accept(p){this.progression=clone(p);if(this.context?.dimension==='end'&&p){this.dragon={fixture:true};uiDom.node('dragon-health').classList.remove('hidden');}},
    update(){},target(){return null;}};
  const remote={clear(){},accept(){}};
  const m=Object.assign(Object.create(Multiplayer.prototype),{a,active:false,profile:{id:'account-test',name:'LifecycleTest'},
    entities,remote,pendingPackets:new Map(),seq:0,queue:[],requestId:0,connectionGeneration:0,revision:0,event:0,
    victory:{clear(){},accept(){}},spectatorCamera:{clear(){},accept(){}},spectating:false,wsReady:false,
    updateExploration(){},updateStatus(){},applyLocalSkin(){},open:async()=>{log.opens++;}});
  a.online=m;
  const connectWorld=w=>{a.world=w;player.world=w;a.creatures.list=[];a.wildlife.attach();a.travel.attach();a.effects.drops=[];};
  const setInventory=inv=>{a.inventory=inv;player.inventory=inv;inv.changed=()=>a.ui.hotbar();};
  a.connectSoloWorld=connectWorld;
  new Function('a','World','Inventory','buildSettlement','connectWorld','setInventory',connectAssignment+previewAssignment)
    (a,World,Inventory,buildSettlement,connectWorld,setInventory);
  new Function('app','World','Inventory','BLOCKS','buildSettlement','connectWorld','setInventory','localStorage','validateSoloJourney',appAssignments)
    (a,World,Inventory,BLOCKS,buildSettlement,connectWorld,setInventory,storage,validateSoloJourney);
  // This is the save guard installed by Multiplayer.install; skip its UI/DOM constructor.
  const soloSave=a.save;a.save=(...args)=>m.active?undefined:soloSave(...args);
  const j=a.journey=new SoloJourney(a);j.reset(world);
  world.set(20,90,20,B.GOLD_BLOCK);world.containers['21,90,20']=[newStack('diamond',7),...Array(26).fill(null)];
  a.inventory.slots[0]=newStack('diamond_sword');a.inventory.slots[0].durability=117;
  a.inventory.slots[1]=newStack('ender_pearl',5);
  if(dimension!=='overworld')j.switchDimension(dimension,dimension==='nether'?{x:-.5,y:35,z:3.5}:{x:.5,y:45,z:56.5});
  a.world.set(24,90,24,B.DIAMOND_BLOCK);a.world.containers['25,90,24']=[newStack('blaze_rod',6),...Array(26).fill(null)];
  j.state.progression.dragon.health=143;j.state.progression.dragon.crystals[2].alive=false;
  a.playing=true;a.paused=true;a.arriving=false;j.syncEntities();
  const baseline=a.save();log.clear=0;
  m.api=async(path,body)=>{log.api.push({path,body});return path.endsWith('/join')?packet():{};};
  return {a,m,j,entities,world,storage,store,log,baseline,...uiDom};
}

function packet(){return {session:'network-session',revision:0,now:Date.now(),events:[],blocks:[],players:[],drops:[],actions:[],progression:null,
  area:{through:0,cx:0,cz:1,radius:64,after:0,complete:true},
  server:{id:'smp',name:'Remote SMP',mode:'smp',seed:2026,roster:1,round:0,phase:'survival',exploration:{revision:1,protected:{}}},
  self:{id:'account-test',seq:0,epoch:0,teleport:1,dimension:'overworld',x:8.5,y:90,z:16.5,health:20,food:20,oxygen:20,
    alive:true,spectator:false,blocking:false,invRevision:0,inventory:new Inventory().serialize()}};}

for(const error of [new Error('Server unavailable'),Object.assign(new Error('Request timed out'),{name:'AbortError'})])
test('failed SMP join preserves solo world, context, control hook and subsequent save: '+error.name,async t=>{
  const f=fixture(t,'end'),{a,m,j,entities}=f,world=a.world,state=j.state,onVoid=a.player.onVoid,dragon=entities.dragon;
  m.api=async()=>{throw error;};
  await Multiplayer.prototype.join.call(m,'smp');
  assert.equal(m.active,false);assert.equal(j.active,true);assert.equal(entities.context,j);
  assert.equal(a.world,world);assert.equal(j.state,state);assert.equal(a.player.onVoid,onVoid);
  assert.equal(entities.dragon,dragon);assert.equal(f.log.clear,0,'Failed join cleared the solo scene');
  assert.equal(f.node('dragon-health').classList.contains('hidden'),false);
  assert.equal(f.node('online-error').textContent,error.message);assert.ok(f.buttons.every(b=>!b.disabled));
  const saved=a.save();assert.deepEqual(saved.journey,f.baseline.journey);assert.deepEqual(saved.inventory,f.baseline.inventory);
  assert.deepEqual(JSON.parse(f.storage.getItem(SAVE)).journey,persisted(f.baseline.journey));
});

test('pending join keeps solo ownership until the admission request resolves',async t=>{
  const f=fixture(t,'nether');let reject;
  f.m.api=()=>new Promise((resolve,no)=>{reject=no;});
  const joining=Multiplayer.prototype.join.call(f.m,'smp');
  assert.ok(f.buttons.every(b=>b.disabled));assert.equal(f.j.active,true);
  assert.equal(f.entities.context,f.j);assert.equal(f.log.clear,0);
  assert.deepEqual(JSON.parse(f.storage.getItem(SAVE)).journey,persisted(f.baseline.journey));
  reject(new Error('Offline'));await joining;
  assert.equal(f.j.active,true);assert.equal(f.entities.context,f.j);assert.equal(f.log.clear,0);
});

for(const dimension of ['overworld','nether','end'])test('real join/accept → leave → app.load restores '+dimension+' solo save',async t=>{
  const f=fixture(t,dimension),{a,m,j,entities}=f;
  await Multiplayer.prototype.join.call(m,'smp');
  assert.equal(m.active,true);assert.equal(j.active,false);assert.equal(entities.context,null);
  assert.equal(a.world.online,true);assert.equal(a.worldName,'Remote SMP');assert.equal(entities.dragon,null);
  assert.equal(f.node('dragon-health').classList.contains('hidden'),true);
  const preserved=f.storage.getItem(SAVE);assert.equal(a.save(),undefined);
  assert.equal(f.storage.getItem(SAVE),preserved,'SMP save overwrote the local slot');
  // A failed leave notification must not prevent local cleanup or restoration.
  m.api=async(path,body)=>{f.log.api.push({path,body});throw new Error('Disconnected');};
  m.socket={close(){f.log.socketClosed=true;}};
  await Multiplayer.prototype.leave.call(m,false);
  assert.equal(m.active,false);assert.equal(a.playing,false);assert.equal(j.active,false);
  assert.equal(entities.context,null);assert.equal(entities.dragon,null);assert.equal(a.player.onVoid,null);
  assert.equal(f.log.socketClosed,true);assert.equal(f.storage.getItem(SAVE),preserved);
  assert.equal(f.node('hud').classList.contains('hidden'),true);assert.equal(f.node('menu').classList.contains('hidden'),false);
  assert.equal(a.load(),true,'Production app.load rejected the pre-join local save');
  assert.equal(a.playing,true);assert.equal(j.active,true);assert.equal(entities.context,j);
  assert.equal(j.dimension,dimension);assert.equal(a.world.generator,f.baseline.generator);
  assert.equal(a.world.seed,f.baseline.seed);assert.equal(a.worldName,f.baseline.worldName);
  assert.equal(a.player.world,a.world);assert.equal(a.player.inventory,a.inventory);
  assert.deepEqual(a.player.position.toArray(),f.baseline.position);assert.deepEqual(a.inventory.serialize(),f.baseline.inventory);
  assert.equal(a.world.get(24,90,24),B.DIAMOND_BLOCK);assert.equal(a.world.containers['25,90,24'][0].count,6);
  assert.equal(j.worldFor({dimension:'overworld'}).get(20,90,20),B.GOLD_BLOCK);
  assert.equal(j.worldFor({dimension:'overworld'}).containers['21,90,20'][0].count,7);
  assert.equal(j.state.progression.dragon.health,143);assert.equal(j.state.progression.dragon.crystals[2].alive,false);
  assert.equal(typeof a.player.onVoid,'function');
  assert.equal(f.node('dragon-health').classList.contains('hidden'),dimension!=='end');
  const saved=a.save();assert.equal(saved.journey.dimension,dimension);assert.deepEqual(saved.inventory,f.baseline.inventory);
});

test('invalid journey preflight rejects app.load before replacing a live solo context',t=>{
  const f=fixture(t,'end'),world=f.a.world,state=f.j.state,inventory=f.a.inventory,dragon=f.entities.dragon,onVoid=f.a.player.onVoid;
  const invalid=clone(f.baseline);invalid.journey.version=999;f.storage.setItem(SAVE,JSON.stringify(invalid));
  assert.equal(f.a.load(),false);assert.equal(f.a.world,world);assert.equal(f.j.state,state);
  assert.equal(f.a.inventory,inventory);assert.equal(f.entities.context,f.j);assert.equal(f.entities.dragon,dragon);
  assert.equal(f.a.player.onVoid,onVoid);assert.equal(f.j.active,true);assert.equal(f.log.clear,0);
  assert.ok(f.log.toasts.at(-1).includes('Invalid dimension save'));
});
