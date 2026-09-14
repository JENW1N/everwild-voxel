import { B, ITEMS } from '../dist/blocks.js';
import { World } from '../dist/world.js';
import { REALMS,STRONGHOLD } from '../dist/online-rules.js';
import { newStack, Inventory, SMELTING, FUEL } from '../dist/inventory.js';
import { first,statement } from './database.js';
import { HttpError } from './http.js';

function loot(state,p,position,kind){
  const slots=Array(kind==='furnace'?3:27).fill(null);if(kind==='furnace')return{slots,burn:0,progress:0,at:Date.now()};
  const base=new World(state.seed,REALMS[p.dimension],{online:true,exploration:state.exploration,count:state.roster.length,round:state.round});
  if(base.get(...position)!==B.CHEST)return{slots};
  let stacks;
  if(p.dimension==='skywars')stacks=Math.hypot(position[0],position[2])<14?[['diamond_sword',1],['diamond_helmet',1],['bow',1],['arrow',24],['ender_pearl',2],['steak',8]]:[['iron_sword',1],['iron_chestplate',1],['bow',1],['arrow',16],[B.PLANKS,48],['bread',8],['shield',1]];
  else if(p.dimension==='nether'){
    const landmark=base.terrain.nearLandmarks(position[0],position[2],36).sort((a,b)=>Math.hypot(a.x-position[0],a.z-position[2])-Math.hypot(b.x-position[0],b.z-position[2]))[0];
    stacks=({bastion:[['gold_ingot',12],['diamond',2],['iron_pickaxe',1],[B.BLACKSTONE_BRICKS,24]],camp:[['bread',12],[B.CRIMSON_STEM,20],[B.SHROOMLIGHT,5],['iron_ingot',4]],shrine:[['ender_pearl',3],[B.WARPED_STEM,16],[B.SHROOMLIGHT,6],['arrow',16]],fossil:[['bone',18],['diamond',1],['gold_ingot',4],[B.TORCH,20]]})[landmark?.kind]||[['blaze_rod',4],['gold_ingot',5],['diamond',2],['bread',6]];
  }
  else if(Math.hypot(position[0]-STRONGHOLD.x,position[2]-STRONGHOLD.z)<20)stacks=[['ender_pearl',12],['eye_of_ender',2],['bread',10],['iron_ingot',5],['arrow',24]];
  else{const generated=base.containers[position.join(',')];stacks=generated?.filter(Boolean).map(s=>[s.id,s.count])||[['bread',4],['iron_ingot',3],['string',3]];}
  stacks.forEach(([id,count],i)=>slots[(i*4+2)%27]=newStack(id,count));return{slots};
}
export function writeContainer(env,state,p,position,data,rev,tag){return statement(env,'INSERT INTO containers (room_id,dimension,position,data,revision) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM rooms WHERE id=? AND commit_tag=?) ON CONFLICT(room_id,dimension,position) DO UPDATE SET data=excluded.data,revision=excluded.revision',state.id,p.dimension,position,JSON.stringify(data),rev,state.id,tag);}
export async function loadContainer(env,state,p,ref,world,now){
  const position=ref.position.split(',').map(Number);
  if(ref.dimension!==p.dimension||Math.hypot(position[0]+.5-p.x,position[1]+.5-p.y,position[2]+.5-p.z)>5.6||world.get(...position)!==(ref.kind==='furnace'?B.FURNACE:B.CHEST))throw new HttpError(409,'Move closer to the container.');
  world.containerCache??=new Map();const cacheKey=p.dimension+':'+ref.position;
  if(world.containerCache.has(cacheKey))return world.containerCache.get(cacheKey);
  const row=await first(env,'SELECT data,revision FROM containers WHERE room_id=? AND dimension=? AND position=?',state.id,p.dimension,ref.position);
  let data=row?JSON.parse(row.data):loot(state,p,position,ref.kind);
  const storedKind=data.kind||(data.slots.length===3?'furnace':'chest');
  if(storedKind!==ref.kind)data={slots:Array(ref.kind==='furnace'?3:27).fill(null),burn:0,progress:0,at:now};
  data.kind=ref.kind;
  if(ref.kind==='furnace')advanceFurnace(data,now);
  const current={data,revision:row?.revision||0};world.containerCache.set(cacheKey,current);return current;
}
function advanceFurnace(f,now){let remaining=Math.min(300,Math.max(0,(now-(f.at||now))/1000));f.at=now;
  while(remaining>.001){const [input,fuel,output]=f.slots,id=input&&SMELTING[input.id],can=id&&(!output||output.id===id&&output.count<(ITEMS[id].stack||64));if(can&&f.burn<=0&&fuel&&FUEL[fuel.id]){f.burn=FUEL[fuel.id]*10;fuel.count--;if(!fuel.count)f.slots[1]=fuel.id==='lava_bucket'?newStack('bucket'):null;}
    if(f.burn<=0){f.progress=0;break;}const step=Math.min(remaining,f.burn,can?10-(f.progress||0):remaining);f.burn-=step;remaining-=step;if(can){f.progress=(f.progress||0)+step;if(f.progress>=9.999){f.progress=0;input.count--;if(!input.count)f.slots[0]=null;if(output)output.count++;else f.slots[2]=newStack(id);}}else f.progress=0;
  }
}
export async function openContainer(env,state,p,target,world,rev,pending,tag,now){
  const kind=target.id===B.FURNACE?'furnace':'chest',ref={position:[target.x,target.y,target.z].join(','),dimension:p.dimension,kind};
  const current=await loadContainer(env,state,p,ref,world,now);current.revision=rev;p.container={...ref,revision:rev,data:current.data};pending.push(writeContainer(env,state,p,ref.position,current.data,rev,tag));
  return{container:p.container};
}
export async function containerInventory(env,state,p,a,world,rev,pending,tag,now,inv){
  if(!p.container)throw new HttpError(409,'Open a container first.');
  const current=await loadContainer(env,state,p,p.container,world,now);
  if(a.containerRevision!==current.revision)throw new HttpError(409,'The container changed. Try that move again.');
  const list=current.data.slots,index=a.index;
  if(!Number.isInteger(index)||index<0||index>=(a.fromBag?inv.slots.length:list.length))throw new HttpError(400,'Invalid container slot.');
  if(!a.fromBag&&p.container.kind==='furnace'&&inv.cursor&&(index===0?!SMELTING[inv.cursor.id]:index===1?!FUEL[inv.cursor.id]:true))throw new HttpError(409,'This item does not go in that furnace slot.');
  if(a.fromBag){const stack=inv.slots[index],indices=p.container.kind==='furnace'?(SMELTING[stack?.id]?[0]:FUEL[stack?.id]?[1]:[]):undefined;inv.moveTo(inv.slots,index,[{list,indices}]);}
  else if(a.op==='click')inv.clickSlot(list,index,!!a.right);
  else if(a.op==='quickMove')inv.moveTo(list,index,[{list:inv.slots}]);
  else throw new HttpError(400,'Unknown container action.');
  current.revision=rev;p.container.data=current.data;p.container.revision=rev;pending.push(writeContainer(env,state,p,p.container.position,current.data,rev,tag));
}
