import { B,BLOCKS,ITEMS,solid } from '../dist/blocks.js';
import { HttpError } from './http.js';

export function interactBlock(state,p,target,world,now,ops){
  const {x,y,z,id}=target,kind=BLOCKS[id]?.interact,s=world.stateAt(x,y,z),changes=[],write=(x,y,z,id,s={})=>{changes.push({x,y,z,id,s,old:world.get(x,y,z),oldState:world.stateAt(x,y,z)});world.set(x,y,z,id,true,s);},finish=()=>{if(Object.values(state.players).some(q=>q.alive&&q.dimension===p.dimension&&Math.hypot(q.x-x-.5,q.z-z-.5)<2&&world.collides(q.x,q.y,q.z,.6,q.physics?.bodyHeight||1.8))){for(const b of changes)world.set(b.x,b.y,b.z,b.old,true,b.oldState);throw new HttpError(409,'A player is in the doorway.');}for(const b of changes)ops.block(b.x,b.y,b.z,b.id,b.s);};
  if(kind==='door'){const upper=[B.DOOR_TOP,B.DOOR_TOP_OPEN].includes(id),base=y-(upper?1:0),opened=[B.DOOR_OPEN,B.DOOR_TOP_OPEN].includes(id);write(x,base,z,opened?B.DOOR:B.DOOR_OPEN,s);write(x,base+1,z,opened?B.DOOR_TOP:B.DOOR_TOP_OPEN,s);finish();return;}
  if(kind==='gate'){write(x,y,z,id===B.FENCE_GATE?B.FENCE_GATE_OPEN:B.FENCE_GATE,s);finish();return;}
  if(kind==='trapdoor'){write(x,y,z,id===B.TRAPDOOR?B.TRAPDOOR_OPEN:B.TRAPDOOR,s);finish();return;}
  if(kind==='bed'){if(p.dimension!=='overworld')throw new HttpError(409,'You can set a bed spawn in the Overworld.');p.spawn={x:p.x,y:p.y,z:p.z,bed:[x,y,z]};ops.event('spawn_set',{player:p.id});return;}
  throw new HttpError(409,'This block has no shared interaction yet.');
}
export function placeBlock(state,p,target,world,inv,ops){
  const n=target.normal;let id=inv.held?.id==='bed'?B.BED:inv.held?.id,b=BLOCKS[id],merged=false,x=target.x+n.x,y=target.y+n.y,z=target.z+n.z;
  if(BLOCKS[target.id].shape==='cross'){x=target.x;y=target.y;z=target.z;}
  if(!b||(b.hidden&&id!==B.BED)||b.liquid||!Number.isFinite(b.hardness)||y<1||y>=95)throw new HttpError(409,'Cannot place this block here.');
  if(b.shape==='slab'&&target.id===id&&((n.y===1&&!world.stateAt(target.x,target.y,target.z).top)||(n.y===-1&&world.stateAt(target.x,target.y,target.z).top))){id=({[B.SLAB]:B.PLANKS,[B.BIRCH_SLAB]:B.BIRCH_PLANKS,[B.SPRUCE_SLAB]:B.PINE_PLANKS})[id]??B.STONE;b=BLOCKS[id];x=target.x;y=target.y;z=target.z;merged=true;}
  const rotation=(Math.round(-p.yaw/(Math.PI/2))%4+4)%4,s={};
  if([B.LOG,B.PINE_LOG,B.BIRCH_LOG,B.MAPLE_LOG].includes(id))s.axis=n.x?'x':n.z?'z':'y';
  if([B.LEAVES,B.PINE_LEAVES,B.BIRCH_LEAVES,B.MAPLE_LEAVES].includes(id))s.persistent=true;
  if(b.shape==='stairs'||[B.DOOR,B.BED,B.TRAPDOOR,B.FENCE_GATE].includes(id))s.rotation=rotation;
  if(b.front)s.rotation=(rotation+2)%4;
  if(b.shape==='slab'||b.shape==='stairs'||id===B.TRAPDOOR)s.top=n.y<0||n.y===0&&(target.point?.y??target.y+.5)-target.y>.5;
  if(id===B.LADDER||id===B.VINES){if(!n.x&&!n.z)throw new HttpError(409,'Place this against a wall.');s.rotation=n.z>0?0:n.z<0?2:n.x>0?3:1;}
  if([B.DOOR,B.BED,B.SAPLING].includes(id)&&!solid(world.get(x,y-1,z)))throw new HttpError(409,'This needs solid ground.');
  const blocks=[{x,y,z,id,s}];
  if(id===B.DOOR)blocks.push({x,y:y+1,z,id:B.DOOR_TOP,s});
  if(id===B.BED){const[dx,dz]=[[0,-1],[1,0],[0,1],[-1,0]][rotation];if(!solid(world.get(x+dx,y-1,z+dz)))throw new HttpError(409,'A bed needs two blocks of solid ground.');s.partner=[x+dx,y,z+dz];blocks.push({x:x+dx,y,z:z+dz,id:B.BED_HEAD,s:{rotation,partner:[x,y,z]}});}
  for(const b of blocks){if(b.y>=95||!merged&&solid(world.get(b.x,b.y,b.z)))throw new HttpError(409,'The space is occupied.');b.old=world.get(b.x,b.y,b.z);b.oldState=world.stateAt(b.x,b.y,b.z);}
  for(const b of blocks)world.set(b.x,b.y,b.z,b.id,true,b.s);
  const collision=Object.values(state.players).some(q=>q.alive&&q.dimension===p.dimension&&blocks.some(b=>Math.hypot(q.x-b.x-.5,q.z-b.z-.5)<2)&&world.collides(q.x,q.y,q.z,.6,q.physics?.bodyHeight||1.8));
  if(collision){for(const b of blocks)world.set(b.x,b.y,b.z,b.old,true,b.oldState);throw new HttpError(409,'A player is in the way.');}
  inv.consumeHeld();for(const b of blocks)ops.block(b.x,b.y,b.z,b.id,b.s);
}
