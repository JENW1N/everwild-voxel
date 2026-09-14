import * as THREE from 'three';
import {B,BLOCKS,ITEMS,solid} from './blocks.js?v=22';
import {newStack} from './inventory.js?v=22';
const positionKey=p=>[p.x,p.y,p.z].join(','),bedStep=r=>[[0,-1],[1,0],[0,1],[-1,0]][r||0];
export function installInteractions(a){
 const consume=(list,index,n=1)=>{if(a.player.mode==='creative')return true;const s=list[index];if(!s||s.count<n)return false;s.count-=n;if(!s.count)list[index]=null;a.inventory.changed();return true;};
 a.cancelUse=()=>{a.useAction=null;a.player.usingItem=false;a.player.blocking=false;a.player.blockTime=0;a.player.useTime=0;};
 a.releaseUse=()=>{if(a.useAction?.kind==='bow'&&!a.paused&&a.inventory.held?.id==='bow')a.simulation.fireArrow(Math.min(1,a.useAction.time));a.cancelUse();};
 a.useTick=dt=>{const action=a.useAction;if(!action)return;if(!a.mouseRight||a.paused||action.list[action.index]?.id!==action.id){a.cancelUse();return;}action.time+=dt;a.player.useTime=action.time;a.player.usingItem=action.kind!=='shield';if(action.kind==='shield'){a.player.blocking=true;return;}
  if(action.kind==='food'){if(Math.floor(action.time*5)!==Math.floor((action.time-dt)*5)){a.hand.swing();a.audio.variant('impactSoft_medium',.18);}if(action.time>=1.6){a.player.eat(ITEMS[action.id]);if(ITEMS[action.id].hungerEffect)a.ui.toast('Hunger · 30 seconds');consume(action.list,action.index);a.achievement('food','A full belly');a.cancelUse();a.useCooldown=.15;}}
 };
 a.use=()=>{if(a.useAction||a.useCooldown>0)return;if(a.journey?.use())return;a.useCooldown=.2;if(a.travel?.use())return;const p=a.player,inv=a.inventory,t=a.target;let list=inv.slots,index=inv.selected,held=list[index],item=ITEMS[held?.id];
  const animal=a.creatureTarget?.entity;if(animal&&(!t||a.creatureTarget.distance<t.distance)){for(const hand of[{list:inv.slots,index:inv.selected},{list:inv.offhand,index:0}]){const stack=hand.list[hand.index];if(stack?.id==='shears'&&a.creatures.shear(animal)){if(p.mode!=='creative'){stack.durability--;if(stack.durability<=0)hand.list[hand.index]=null;inv.changed();}a.audio.hit(B.WOOL);a.hand.swing();return;}if(stack&&a.creatures.feed(animal,stack.id)){consume(hand.list,hand.index);a.hand.swing();a.achievement('breed','The beginning of a farm');return;}}}
  if(t&&!p.sneaking&&!p.keys.ShiftLeft){const key=positionKey(t),kind=BLOCKS[t.id].interact,state=a.world.stateAt(t.x,t.y,t.z);
   if(kind==='door'){const upper=[B.DOOR_TOP,B.DOOR_TOP_OPEN].includes(t.id),base=t.y-(upper?1:0),opened=[B.DOOR_OPEN,B.DOOR_TOP_OPEN].includes(t.id);a.world.set(t.x,base,t.z,opened?B.DOOR:B.DOOR_OPEN,true,state);a.world.set(t.x,base+1,t.z,opened?B.DOOR_TOP:B.DOOR_TOP_OPEN,true,state);a.audio.play(opened?'close_001':'open_001',.45);return;}
   if(kind==='gate'){a.world.set(t.x,t.y,t.z,t.id===B.FENCE_GATE?B.FENCE_GATE_OPEN:B.FENCE_GATE,true,state);a.audio.play('open_001',.4);return;}
   if(kind==='trapdoor'){a.world.set(t.x,t.y,t.z,t.id===B.TRAPDOOR?B.TRAPDOOR_OPEN:B.TRAPDOOR,true,state);a.audio.play('open_001',.4);return;}
   if(kind==='lever'){a.world.setState(t.x,t.y,t.z,{...state,on:!state.on});a.audio.play('select_001',.4);return;}
   if(kind==='bed'){if(a.journey?.active&&a.journey.dimension!=='overworld'){a.ui.toast('Set your respawn with a bed in the Overworld.');return;}a.spawn={x:p.position.x,y:p.position.y,z:p.position.z};if(a.sky.daylight<.4){if(a.creatures.list.some(e=>e.type.hostile&&e.position.distanceTo(p.position)<8)){a.ui.toast('You cannot rest while monsters are nearby.');return;}a.sky.time=.28;a.sky.day++;p.health=20;a.ui.toast('You slept until morning. Spawn point set.');a.achievement('sleep','Sweet dreams');}else a.ui.toast('Respawn point set. You can sleep at night.');return;}
   if(kind==='craft'){a.ui.inventory(true);return;}if(kind==='chest'){a.journey?.prepareChest(t);a.world.containers[key]||=Array(27).fill(null);while(a.world.containers[key].length<27)a.world.containers[key].push(null);a.ui.inventory(false,a.world.containers[key]);return;}if(kind==='furnace'){a.world.furnaces||={};a.world.furnaces[key]||={slots:[null,null,null],burn:0,progress:0};a.ui.inventory(false,null,a.world.furnaces[key]);return;}
  }
  if(item?.equipment!==undefined){const slot=item.equipment;if(!inv.armor[slot]){inv.armor[slot]=held;list[index]=null;inv.changed();a.audio.play('select_001',.3);return;}}
  const useItem=()=>{if(item?.food&&p.hunger<20&&!(held.id==='carrot'&&t?.id===B.FARMLAND&&!a.world.get(t.x,t.y+1,t.z))){a.useAction={kind:'food',id:held.id,time:0,list,index};p.usingItem=true;return true;}if(item?.weapon==='bow'&&(p.mode==='creative'||inv.count('arrow')>0)){a.useAction={kind:'bow',id:held.id,time:0,list,index};p.usingItem=true;return true;}if(item?.shield){a.useAction={kind:'shield',id:held.id,time:0,list,index};p.blocking=true;return true;}return false;};
  if(useItem())return;
  if(!held||typeof held.id!=='number'&&!['water_bucket','lava_bucket','bucket','seed','carrot','redstone','bone_meal','bed','flint_and_steel'].includes(held.id)&&item?.tool!=='hoe'){if(inv.offhand[0]){list=inv.offhand;index=0;held=list[0];item=ITEMS[held.id];if(useItem())return;}}
  if(!held)return;if(held.id==='field_journal'){a.expedition?.open();return;}
  if(held.id==='bucket'){const hit=a.world.ray(a.camera.position,a.camera.getWorldDirection(new THREE.Vector3()),5,true);if(hit&&[B.WATER,B.LAVA].includes(hit.id)&&a.fluids.drain(hit.x,hit.y,hit.z)){list[index]=newStack(hit.id===B.WATER?'water_bucket':'lava_bucket');inv.changed();a.audio.place();}return;}
  if(!t)return;
  if(held.id==='flint_and_steel'||held.id===B.TORCH){if(t.id===B.TNT){a.ignite(t.x,t.y,t.z);if(held.id==='flint_and_steel')inv.damageTool();return;}}
  if(held.id==='bone_meal'){let used=false;if(t.id===B.SAPLING)used=a.simulation.grow(t.x,t.y,t.z);if(t.id===B.WHEAT||t.id===B.CARROTS)used=a.farming.fertilize(t.x,t.y,t.z);if(used){consume(list,index);a.effects.debris(t.x,t.y,t.z,B.LEAVES,12);a.audio.place();}return;}
  if(item?.tool==='hoe'&&[B.GRASS,B.DIRT].includes(t.id)&&!solid(a.world.get(t.x,t.y+1,t.z))){a.world.set(t.x,t.y,t.z,B.FARMLAND);inv.damageTool();a.audio.hit(B.DIRT);a.hand.swing();return;}
  if(['seed','carrot'].includes(held.id)&&t.id===B.FARMLAND&&!a.world.get(t.x,t.y+1,t.z)){a.world.set(t.x,t.y+1,t.z,held.id==='carrot'?B.CARROTS:B.WHEAT);a.world.crops.set([t.x,t.y+1,t.z].join(','),0);consume(list,index);a.audio.place();return;}
  let id=typeof held.id==='number'?held.id:held.id==='water_bucket'?B.WATER:held.id==='lava_bucket'?B.LAVA:held.id==='bed'?B.BED:held.id==='redstone'?B.REDSTONE_WIRE:null;if(id===null)return;
  let pos={x:t.x+t.normal.x,y:t.y+t.normal.y,z:t.z+t.normal.z},state={};const rotation=(Math.round(-p.yaw/(Math.PI/2))%4+4)%4;
  const slab=BLOCKS[id].shape==='slab';if(slab&&t.id===id&&((t.normal.y===1&&!a.world.stateAt(t.x,t.y,t.z).top)||(t.normal.y===-1&&a.world.stateAt(t.x,t.y,t.z).top))){const savedState=a.world.stateAt(t.x,t.y,t.z),full=({[B.SLAB]:B.PLANKS,[B.BIRCH_SLAB]:B.BIRCH_PLANKS,[B.SPRUCE_SLAB]:B.PINE_PLANKS})[id]??B.STONE;a.world.set(t.x,t.y,t.z,full);if(a.world.collides(p.position.x,p.position.y,p.position.z,.6,p.bodyHeight)){a.world.set(t.x,t.y,t.z,id,true,savedState);return;}consume(list,index);a.audio.place(full);a.hand.swing();return;}
  if(BLOCKS[t.id].shape==='cross')pos={x:t.x,y:t.y,z:t.z};if(pos.y<1||pos.y>=96)return;const previous=a.world.get(pos.x,pos.y,pos.z),previousState=a.world.stateAt(pos.x,pos.y,pos.z);if(previous&&solid(previous))return;
  if([B.LOG,B.PINE_LOG,B.BIRCH_LOG,B.MAPLE_LOG].includes(id))state.axis=t.normal.x?'x':t.normal.z?'z':'y';
  if([B.LEAVES,B.PINE_LEAVES,B.BIRCH_LEAVES,B.MAPLE_LEAVES].includes(id))state.persistent=true;
  if(BLOCKS[id].shape==='stairs'||[B.DOOR,B.BED,B.TRAPDOOR,B.FENCE_GATE].includes(id))state.rotation=rotation;
  if(BLOCKS[id].front)state.rotation=(rotation+2)%4;
  if(slab||BLOCKS[id].shape==='stairs'||id===B.TRAPDOOR)state.top=t.normal.y<0||t.normal.y===0&&(t.point?.y??t.y+.5)-t.y>.5;
  if(id===B.LADDER||id===B.VINES){if(!t.normal.x&&!t.normal.z)return;state.rotation=t.normal.z>0?0:t.normal.z<0?2:t.normal.x>0?3:1;}
  if([B.REDSTONE_WIRE,B.LEVER,B.SAPLING,B.DOOR,B.BED].includes(id)&&!solid(a.world.get(pos.x,pos.y-1,pos.z)))return;
  if(id===B.SAPLING&&![B.GRASS,B.DIRT].includes(a.world.get(pos.x,pos.y-1,pos.z)))return;
  let extra=null;if(id===B.BED){const[dx,dz]=bedStep(rotation);extra={x:pos.x+dx,y:pos.y,z:pos.z+dz,id:B.BED_HEAD};if(a.world.get(extra.x,extra.y,extra.z)!==0||!solid(a.world.get(extra.x,extra.y-1,extra.z))){a.ui.toast('A bed needs two clear blocks on solid ground.');return;}state.partner=[extra.x,extra.y,extra.z];}
  if(id===B.DOOR){extra={...pos,y:pos.y+1,id:B.DOOR_TOP};if(a.world.get(extra.x,extra.y,extra.z)!==0||extra.y>=96)return;}
  a.world.set(pos.x,pos.y,pos.z,id,true,state);if(extra)a.world.set(extra.x,extra.y,extra.z,extra.id,true,{...state,partner:[pos.x,pos.y,pos.z]});
  if(a.world.collides(p.position.x,p.position.y,p.position.z,.6,p.bodyHeight)){a.world.set(pos.x,pos.y,pos.z,previous,true,previousState);if(extra)a.world.set(extra.x,extra.y,extra.z,0);return;}
  if(id===B.WATER||id===B.LAVA){a.fluids.source(pos.x,pos.y,pos.z,id);if(p.mode!=='creative'){list[index]=newStack('bucket');inv.changed();}}else consume(list,index);a.audio.place(id);if(id!==B.WATER&&id!==B.LAVA)a.effects.debris(pos.x,pos.y,pos.z,id,4);a.hand.swing();a.achievement('place','Putting down roots');
 };
}
