import { B,ITEMS } from '../dist/blocks.js';
import { STRONGHOLD,FORTRESS } from '../dist/online-rules.js';
import { HttpError } from './http.js';
import { newStack } from '../dist/inventory.js';

export function progressState(state){
  if(!state.progression)state.progression={eyes:[],portalOpen:false,dragon:{health:200,maxHealth:200,phase:'circling',phaseAt:0,age:0,x:0,y:65,z:30,yaw:0,crystals:Array.from({length:8},(_,i)=>({id:'crystal-'+i,x:Math.round(Math.sin(i*Math.PI/4)*37),y:59+i%4*5,z:Math.round(Math.cos(i*Math.PI/4)*37),alive:true})),defeated:false,attackAt:0},mobs:[],arrows:[],lastTick:Date.now()};
  return state.progression;
}
function teleport(p,dimension,position,now){p.dimension=dimension;Object.assign(p,position);p.vx=p.vy=p.vz=0;p.physics={fallStart:p.y};p.physicsAt=now;p.physicsRemainder=0;p.epoch++;p.teleport++;p.portalAfter=now+4500;p.portalSince=0;p.container=null;p.mining=null;p.blocking=false;}
export function safePortalExit(world,anchor){
  if(!world)return anchor;
  const clear=q=>!world.collides(q.x,q.y,q.z,.6,1.8)&&world.collides(q.x,q.y-.1,q.z,.6,1.8)&&![B.LAVA,B.NETHER_PORTAL,B.END_PORTAL].includes(world.get(q.x,q.y,q.z));
  if(clear(anchor))return anchor;
  for(let radius=1;radius<=6;radius++)for(const dy of [0,1,-1,2,-2,3,-3,4])for(let dx=-radius;dx<=radius;dx++)for(let dz=-radius;dz<=radius;dz++){if(Math.max(Math.abs(dx),Math.abs(dz))!==radius)continue;const q={x:Math.floor(anchor.x)+dx+.5,y:Math.floor(anchor.y)+dy,z:Math.floor(anchor.z)+dz+.5};if(clear(q))return q;}
  return null;
}
export function portalTick(state,p,world,now,event,worldFor){
  if(state.mode!=='smp'||!p.alive)return;const prog=progressState(state);
  const ids=[world.get(p.x,p.y+.1,p.z),world.get(p.x,p.y+1,p.z)];
  if(!ids.includes(B.NETHER_PORTAL)&&!ids.includes(B.END_PORTAL)){p.portalSince=0;return;}
  if(now<(p.portalAfter||0))return;
  p.portalSince||=now;if(now-p.portalSince<1000)return;
  if(ids.includes(B.NETHER_PORTAL)){
    if(p.dimension==='overworld'){const x=Math.floor(p.x),y=Math.floor(p.y),z=Math.floor(p.z),alongX=[world.get(x-1,y,z),world.get(x+1,y,z)].includes(B.NETHER_PORTAL),normal=alongX?'z':'x';let exit=null;for(const sign of [1,-1]){exit=safePortalExit(world,{x:p.x,y:p.y,z:p.z,[normal]:p[normal]+sign*1.5});if(exit)break;}const destination=safePortalExit(worldFor?.({dimension:'nether'}),{x:-.5,y:35,z:3.5});if(!exit||!destination)return;p.netherReturn=exit;teleport(p,'nether',destination,now);}
    else if(p.dimension==='nether'){const destination=safePortalExit(worldFor?.({dimension:'overworld'}),p.netherReturn||{x:8.5,y:40,z:8.5});if(!destination)return;teleport(p,'overworld',destination,now);}
  }else if(p.dimension==='overworld'&&prog.portalOpen){const destination=safePortalExit(worldFor?.({dimension:'end'}),{x:.5,y:45,z:56.5});if(!destination)return;teleport(p,'end',destination,now);if(!prog.dragon.phaseAt)prog.dragon.phaseAt=now;}
  else if(p.dimension==='end'&&prog.dragon.defeated){const destination=safePortalExit(worldFor?.({dimension:'overworld'}),{x:STRONGHOLD.x+6.5,y:STRONGHOLD.y+1,z:STRONGHOLD.z+.5});if(!destination)return;teleport(p,'overworld',destination,now);}
  event('dimension',{player:p.id,dimension:p.dimension});
}
export function findPortalFrame(world,target){
  for(const axis of ['x','z'])for(let offset=-3;offset<=0;offset++)for(let baseY=target.y-4;baseY<=target.y;baseY++){
    const base={x:target.x+(axis==='x'?offset:0),y:baseY,z:target.z+(axis==='z'?offset:0)},point=(u,v)=>({x:base.x+(axis==='x'?u:0),y:base.y+v,z:base.z+(axis==='z'?u:0)});
    let valid=true;for(let u=0;u<4&&valid;u++)for(let v=0;v<5;v++){const p=point(u,v),id=world.get(p.x,p.y,p.z),edge=u===0||u===3||v===0||v===4,corner=(u===0||u===3)&&(v===0||v===4);if(corner)continue;if(edge?id!==B.OBSIDIAN:![B.AIR,B.NETHER_PORTAL].includes(id)){valid=false;break;}}
    if(valid)return Array.from({length:6},(_,i)=>point(1+i%2,1+Math.floor(i/2)));
  }return null;
}
export async function progressionAction(state,p,a,world,now,ops){
  const prog=progressState(state),inv=ops.inventory(),held=inv.held;
  if(a.type==='ignite'){
    if(state.mode!=='smp'||!['overworld','nether'].includes(p.dimension)||held?.id!=='flint_and_steel')throw new HttpError(409,'Use flint and steel inside an obsidian frame.');
    const target=ops.target(a),frame=findPortalFrame(world,target);if(!frame)throw new HttpError(409,'Build an obsidian frame with a 2-block wide, 3-block high opening.');
    for(const b of frame){world.set(b.x,b.y,b.z,B.NETHER_PORTAL);ops.block(b.x,b.y,b.z,B.NETHER_PORTAL);}inv.damageTool();ops.saveInventory(inv);ops.event('portal_lit',{dimension:p.dimension,...target});return true;
  }
  if(a.type==='locate'){
    if(held?.id!=='eye_of_ender'||p.dimension!=='overworld')throw new HttpError(409,'Hold an Eye of Ender in the Overworld.');
    if(now-(p.eyeAt||0)<1500)return true;p.eyeAt=now;
    ops.event('eye',{player:p.id,from:{x:p.x,y:p.y+1.6,z:p.z},target:STRONGHOLD});return{direction:{x:STRONGHOLD.x,z:STRONGHOLD.z},distance:Math.round(Math.hypot(p.x-STRONGHOLD.x,p.z-STRONGHOLD.z))};
  }
  if(a.type==='insertEye'){
    if(state.mode!=='smp'||p.dimension!=='overworld'||held?.id!=='eye_of_ender')throw new HttpError(409,'Hold an Eye of Ender.');
    const t=ops.target(a);if(t.id!==B.END_FRAME)throw new HttpError(409,'This frame already has an eye.');
    if(Math.abs(t.x-STRONGHOLD.x)>2||Math.abs(t.z-STRONGHOLD.z)>2||t.y!==STRONGHOLD.y+1)throw new HttpError(409,'Find the stronghold portal room.');
    const key=[t.x,t.y,t.z].join(',');if(prog.eyes.includes(key))throw new HttpError(409,'This frame already has an eye.');
    prog.eyes.push(key);inv.consumeHeld();ops.saveInventory(inv);world.set(t.x,t.y,t.z,B.END_FRAME_EYE);ops.block(t.x,t.y,t.z,B.END_FRAME_EYE);
    if(prog.eyes.length===12){prog.portalOpen=true;for(let x=-1;x<=1;x++)for(let z=-1;z<=1;z++){world.set(STRONGHOLD.x+x,STRONGHOLD.y+1,STRONGHOLD.z+z,B.END_PORTAL);ops.block(STRONGHOLD.x+x,STRONGHOLD.y+1,STRONGHOLD.z+z,B.END_PORTAL);}ops.event('end_open');}
    return{eyes:prog.eyes.length};
  }
  if(a.type==='bucket'){
    if(!['bucket','water_bucket','lava_bucket'].includes(held?.id)||state.mode==='spleef')throw new HttpError(409,'Hold a bucket.');
    const dir=ops.direction(),target=world.ray({x:p.x,y:p.y+1.62,z:p.z},dir,5.2,true);
    if(!target)throw new HttpError(409,'Move closer to the water or block.');
    if(held.id==='bucket'){
      if(![B.WATER,B.LAVA].includes(target.id))throw new HttpError(409,'Aim at water or lava to fill the bucket.');
      inv.consumeHeld();inv.add(target.id===B.WATER?'water_bucket':'lava_bucket');world.set(target.x,target.y,target.z,B.AIR);ops.block(target.x,target.y,target.z,B.AIR);
    }else{
      const x=target.x+target.normal.x,y=target.y+target.normal.y,z=target.z+target.normal.z,id=held.id==='water_bucket'?B.WATER:B.LAVA;
      if(world.get(x,y,z)&&BLOCK_SOLID(world,x,y,z))throw new HttpError(409,'The bucket needs an empty space.');
      inv.consumeHeld();inv.add('bucket');if(p.dimension!=='nether'||id!==B.WATER){world.set(x,y,z,id);ops.block(x,y,z,id);for(const[dx,dy,dz]of[[0,0,0],[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const X=x+dx,Y=y+dy,Z=z+dz;if(world.get(X,Y,Z)!==B.LAVA)continue;if([[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]].some(([a,b,c])=>world.get(X+a,Y+b,Z+c)===B.WATER)){world.set(X,Y,Z,B.OBSIDIAN);ops.block(X,Y,Z,B.OBSIDIAN);}}}
    }ops.saveInventory(inv);return true;
  }
  if(a.type==='pearl'){if(held?.id!=='ender_pearl'||now-(p.pearlAt||0)<1000)throw new HttpError(409,'Wait before throwing another pearl.');p.pearlAt=now;inv.consumeHeld();ops.saveInventory(inv);const d=ops.direction();prog.arrows.push({id:'pearl-'+crypto.randomUUID(),owner:p.id,dimension:p.dimension,x:p.x,y:p.y+1.6,z:p.z,vx:d.x*22,vy:d.y*22,vz:d.z*22,pearl:true,damage:0,at:now});return true;}
  if(a.type==='bowStart'){
    if(held?.id!=='bow'||!inv.count('arrow'))throw new HttpError(409,'A bow needs arrows in your inventory.');p.bowAt=now;p.bowSlot=inv.selected;return true;
  }
  if(a.type==='bowRelease'){
    if(held?.id!=='bow'||p.bowSlot!==inv.selected||!p.bowAt||!inv.count('arrow'))throw new HttpError(409,'Draw your bow first.');
    const charge=Math.min(1,(now-p.bowAt)/1000);p.bowAt=0;if(charge<.15)return true;
    inv.remove('arrow');inv.damageTool();ops.saveInventory(inv);const d=ops.direction(),speed=18+charge*20;
    prog.arrows.push({id:'arrow-'+crypto.randomUUID(),owner:p.id,dimension:p.dimension,x:p.x,y:p.y+1.6,z:p.z,vx:d.x*speed,vy:d.y*speed,vz:d.z*speed,damage:2+charge*5,at:now});if(prog.arrows.length>96)prog.arrows.shift();ops.event('bow',{player:p.id});return true;
  }
  return false;
}
function BLOCK_SOLID(world,x,y,z){return world.collides(x+.5,y,z+.5,.1,.1);}

export function hitProgressionEntity(state,p,targetId,amount,now,ops){
  const prog=progressState(state),dragon=prog.dragon;
  if(targetId==='dragon'&&p.dimension==='end'&&!dragon.defeated){const applied=Math.min(dragon.health,amount);dragon.health=Math.max(0,dragon.health-amount);dragon.hurtAt=now;ops.event('entity_hurt',{target:'dragon',kind:'dragon',attacker:p.id,amount:applied,health:dragon.health,dimension:'end',x:dragon.x,y:dragon.y+1,z:dragon.z});ops.event('dragon_hurt',{health:dragon.health});if(!dragon.health){dragon.defeated=true;dragon.phase='dying';dragon.phaseAt=now;ops.event('dragon_defeated',{player:p.name});}return true;}
  const crystal=prog.dragon.crystals.find(c=>c.id===targetId&&c.alive);if(crystal&&p.dimension==='end'){crystal.alive=false;ops.event('crystal_break',{...crystal});for(const q of Object.values(state.players))if(q.alive&&q.dimension==='end'&&Math.hypot(q.x-crystal.x,q.y-crystal.y,q.z-crystal.z)<5)ops.damage(q,6,'an End crystal',crystal);return true;}
  const mob=prog.mobs.find(m=>m.id===targetId&&m.health>0&&m.dimension===p.dimension);if(mob){const applied=Math.min(mob.health,amount);mob.health=Math.max(0,mob.health-amount);mob.hurtAt=now;mob.target=p.id;if(!['blaze','enderman'].includes(mob.kind))mob.fleeUntil=now+3000;ops.event('entity_hurt',{target:mob.id,kind:mob.kind,attacker:p.id,amount:applied,health:mob.health,dimension:mob.dimension,x:mob.x,y:mob.y+(mob.kind==='enderman'?2.9:mob.kind==='chicken'?1:1.7),z:mob.z});if(!mob.health){const loot=mob.kind==='blaze'?'blaze_rod':mob.kind==='enderman'?'ender_pearl':mob.kind==='sheep'?'mutton':mob.kind==='chicken'?'feather':'beef';ops.drop(mob,newStack(loot,mob.kind==='blaze'?2:1));if(mob.kind==='sheep')ops.drop(mob,newStack(B.WOOL));ops.event('mob_death',{id:mob.id});}return true;}
  return false;
}
export function entityPosition(state,id){const prog=progressState(state);if(id==='dragon')return{...prog.dragon,radius:4};const c=prog.dragon.crystals.find(c=>c.id===id&&c.alive);if(c)return{...c,radius:1};const m=prog.mobs.find(m=>m.id===id&&m.health>0);return m?{...m,y:m.y+1,radius:.7}:null;}

export function advanceProgression(state,worldFor,now,ops){
  const prog=progressState(state),dt=Math.min(.5,Math.max(0,(now-prog.lastTick)/1000));if(dt<.045)return;prog.lastTick=now;
  if(state.mode==='smp')advanceMobs(state,prog,worldFor,now,dt,ops);
  const endPlayers=Object.values(state.players).filter(p=>p.alive&&p.dimension==='end'),dragon=prog.dragon;
  if(endPlayers.length&&!dragon.defeated){
    dragon.age+=dt;const cycle=dragon.age%38;dragon.phase=cycle<23?'circling':cycle<29?'diving':'perching';
    const radius=dragon.phase==='perching'?0:dragon.phase==='diving'?Math.max(0,30-(cycle-23)*5):32,angle=dragon.age*.17;
    dragon.x=Math.sin(angle)*radius;dragon.z=Math.cos(angle)*radius;dragon.y=dragon.phase==='perching'?49:dragon.phase==='diving'?66-(cycle-23)*2.8:65+Math.sin(dragon.age*.4)*4;dragon.yaw=-angle;
    if(dragon.crystals.some(c=>c.alive))dragon.health=Math.min(dragon.maxHealth,dragon.health+dt*.8);
    if(now-dragon.attackAt>1800){dragon.attackAt=now;for(const p of endPlayers){const d=Math.hypot(p.x-dragon.x,p.y+1-dragon.y,p.z-dragon.z);if(d<8)ops.damage(p,5,'the Ender Dragon',dragon);}if(dragon.phase==='perching'){const p=endPlayers[Math.floor(dragon.age)%endPlayers.length];prog.breath={x:p.x,y:p.y,z:p.z,until:now+4500};ops.event('dragon_breath',prog.breath);}}
    if(prog.breath?.until>now)for(const p of endPlayers)if(Math.hypot(p.x-prog.breath.x,p.z-prog.breath.z)<4&&now-(p.breathAt||0)>1000){p.breathAt=now;ops.damage(p,3,'dragon breath',prog.breath);}
  }
  if(dragon.defeated&&!prog.exitOpen&&now-dragon.phaseAt>4500){prog.exitOpen=true;for(let x=-2;x<=2;x++)for(let z=-2;z<=2;z++)if(x||z)ops.dimensionBlock('end',x,46,z,B.END_PORTAL);ops.dimensionBlock('end',0,49,0,B.DRAGON_EGG);ops.event('end_victory');}
  for(const arrow of [...prog.arrows]){
    const owner=state.players[arrow.owner]||prog.mobs.find(m=>m.id===arrow.owner&&m.health>0);if(!owner||now-arrow.at>5000){prog.arrows=prog.arrows.filter(a=>a!==arrow);continue;}
    const observer={...owner,dimension:arrow.dimension,x:arrow.x,y:arrow.y,z:arrow.z};const world=worldFor(observer),steps=Math.max(1,Math.ceil(dt*40));let hit=false;
    for(let n=0;n<steps&&!hit;n++){const h=dt/steps,dx=arrow.vx*h,dy=arrow.vy*h,dz=arrow.vz*h,length=Math.hypot(dx,dy,dz);const collision=world.ray(arrow,{x:dx/length,y:dy/length,z:dz/length},length,false,true);if(collision){if(arrow.pearl&&owner.alive&&owner.dimension===arrow.dimension){const point=collision.point||arrow,normal=collision.normal,exit=safePortalExit(world,{x:point.x+normal.x*.8,y:Math.floor(point.y)+(normal.y>0?1:0),z:point.z+normal.z*.8});if(exit){teleport(owner,arrow.dimension,exit,now);ops.damage(owner,5,'an Ender pearl');ops.event('pearl_land',{player:owner.id,...exit});}}hit=true;break;}arrow.x+=dx;arrow.y+=dy;arrow.z+=dz;arrow.vy-=(arrow.fire?0:12)*h;
      for(const p of Object.values(state.players)){if(arrow.pearl||p.id===owner.id||!p.alive||p.spectator||p.dimension!==arrow.dimension)continue;if(Math.hypot(p.x-arrow.x,p.y+.9-arrow.y,p.z-arrow.z)<.9){ops.arrowHit(p,arrow,owner);hit=true;break;}}
      if(!hit&&!arrow.fire&&!arrow.pearl){const candidates=[...prog.mobs.filter(m=>m.dimension===arrow.dimension&&m.health>0),...(arrow.dimension==='end'?[...dragon.crystals.filter(c=>c.alive),...(!dragon.defeated?[{id:'dragon'}]:[])]:[])];for(const c of candidates){const t=entityPosition(state,c.id);if(t&&Math.hypot(t.x-arrow.x,t.y-arrow.y,t.z-arrow.z)<t.radius){hitProgressionEntity(state,observer,c.id,arrow.damage,now,ops);hit=true;break;}}}
    }if(hit)prog.arrows=prog.arrows.filter(a=>a!==arrow);
  }
}

function advanceMobs(state,prog,worldFor,now,dt,ops){
  const players=Object.values(state.players).filter(p=>p.alive&&!p.spectator&&now-p.seen<20000);
  for(const p of players){
    const world=worldFor(p),cx=Math.floor(p.x/48),cz=Math.floor(p.z/48);
    const candidates=p.dimension==='overworld'?Array.from({length:4},(_,i)=>({id:`mob:overworld:${cx}:${cz}:${i}`,kind:['cow','sheep','chicken','enderman'][i],x:cx*48+12+i*7,z:cz*48+14+i%2*12})):p.dimension==='nether'?Array.from({length:4},(_,i)=>({id:'mob:blaze:'+i,kind:'blaze',x:FORTRESS.x+(i%2?18:-18),y:FORTRESS.y+2,z:i<2?-12:12})):[];
    for(const c of candidates){if(prog.mobs.length>=96||prog.mobs.some(m=>m.id===c.id))continue;const y=c.y??world.height(c.x,c.z)+1;if(world.collides(c.x+.5,y,c.z+.5,.6,c.kind==='enderman'?2.8:1.6))continue;prog.mobs.push({...c,x:c.x+.5,z:c.z+.5,y,homeX:c.x+.5,homeZ:c.z+.5,dimension:p.dimension,health:c.kind==='blaze'?20:c.kind==='enderman'?30:10,yaw:0,age:0,walk:0,attackAt:0,spawned:now});}
  }
  for(const mob of prog.mobs){if(mob.health<=0)continue;const nearby=players.filter(p=>p.dimension===mob.dimension).sort((a,b)=>Math.hypot(a.x-mob.x,a.z-mob.z)-Math.hypot(b.x-mob.x,b.z-mob.z));const p=nearby[0];if(!p)continue;const world=worldFor(p),distance=Math.hypot(p.x-mob.x,p.z-mob.z);if(distance>90)continue;mob.age+=dt;
    const hostile=mob.kind==='blaze'||mob.kind==='enderman'&&mob.target===p.id,flee=!hostile&&mob.fleeUntil>now,tx=flee?mob.x+(mob.x-p.x)*3:hostile&&distance<28?p.x:mob.homeX+Math.sin(mob.age*.25+mob.spawned)*4,tz=flee?mob.z+(mob.z-p.z)*3:hostile&&distance<28?p.z:mob.homeZ+Math.cos(mob.age*.19+mob.spawned)*4,dx=tx-mob.x,dz=tz-mob.z,length=Math.hypot(dx,dz)||1,speed=flee?2.4:hostile?mob.kind==='enderman'?3.6:1.7:.55;
    mob.yaw=Math.atan2(-dx,-dz);if(length>1.5){const x=mob.x+dx/length*speed*dt,z=mob.z+dz/length*speed*dt;let y=mob.y;if(mob.kind==='blaze')y=FORTRESS.y+1.5+Math.sin(mob.age*1.3)*.55;else if(world.collides(x,y,z,.65,mob.kind==='enderman'?2.8:1.3)&&!world.collides(x,y+1,z,.65,mob.kind==='enderman'?2.8:1.3))y++;if(!world.collides(x,y,z,.65,mob.kind==='enderman'?2.8:1.3)){mob.x=x;mob.z=z;mob.walk+=speed*dt*3;mob.y=y;}}
    if(mob.kind!=='blaze'&&!world.collides(mob.x,mob.y-.1,mob.z,.6,1)){mob.y-=dt*5;if(mob.y<2)mob.health=0;}
    const attackGeometry=target=>{const origin={x:mob.x,y:mob.y+(mob.kind==='enderman'?2:1),z:mob.z},aim={x:target.x,y:target.y+1,z:target.z},dx=aim.x-origin.x,dy=aim.y-origin.y,dz=aim.z-origin.z,length=Math.hypot(dx,dy,dz)||.001,dir={x:dx/length,y:dy/length,z:dz/length};return{origin,dir,length,clear:!world.ray(origin,dir,Math.max(0,length-.35),false,true)};};
    if(mob.attackResolvesAt&&now>=mob.attackResolvesAt){
      const target=state.players[mob.attackTarget];mob.attackResolvesAt=null;
      if(target?.alive&&!target.spectator&&now-target.seen<20000&&target.dimension===mob.dimension){
        const g=attackGeometry(target);
        if(g.clear&&g.length<=(mob.attackKind==='ranged'?23:2.9)){
          if(mob.attackKind==='ranged')prog.arrows.push({id:'fireball-'+crypto.randomUUID(),owner:mob.id,dimension:mob.dimension,...g.origin,vx:g.dir.x*10,vy:g.dir.y*10,vz:g.dir.z*10,damage:3,fire:true,at:now});
          else ops.damage(target,mob.kind==='enderman'?5:3,mob.kind==='blaze'?'a blaze':'an Enderman',mob);
        }
      }
    }
    if(hostile&&!mob.attackResolvesAt){
      const g=attackGeometry(p),kind=g.length<=2.6?'melee':mob.kind==='blaze'&&g.length<23?'ranged':null;
      if(kind&&g.clear&&now-mob.attackAt>(kind==='ranged'?2400:1100)){
        mob.attackAt=mob.attackStarted=now;mob.attackKind=kind;mob.attackTarget=p.id;mob.attackResolvesAt=now+(kind==='ranged'?550:300);
        ops.event('mob_attack',{target:mob.id,kind,player:p.id,dimension:mob.dimension,x:mob.x,y:mob.y,z:mob.z,attackAt:now,windup:kind==='ranged'?550:300});
      }
    }
  }
  prog.mobs=prog.mobs.filter(m=>(m.health>0||now-(m.hurtAt||m.spawned)<300000)&&players.some(p=>p.dimension===m.dimension&&Math.hypot(p.x-m.x,p.z-m.z)<180));
}
