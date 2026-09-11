import {B,solid} from './blocks.js?v=8';
const key=(x,y,z)=>[x,y,z].join(','),sides=[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1]],neighbors=[...sides,[0,1,0],[0,-1,0]];
const liquid=id=>id===B.WATER||id===B.LAVA;

export class Fluids {
 constructor(world){this.clock=0;this.tick=0;this.onMix=()=>{};this.attach(world);}
 attach(world){this.world=world;world.fluidSources||=new Set();world.fluids||=new Map();this.queue=[];this.queued=new Set();for(const k of world.fluidSources)this.disturbed(...k.split(',').map(Number));}
 enqueue(x,y,z){if(y<1||y>=96)return;const k=key(x,y,z);if(!this.queued.has(k)){this.queued.add(k);this.queue.push({x,y,z});}}
 disturbed(x,y,z){if(!this.world.fluids.has(key(x,y,z))&&![[0,0,0],...neighbors].some(([dx,dy,dz])=>liquid(this.world.get(x+dx,y+dy,z+dz))))return;this.enqueue(x,y,z);for(const[dx,dy,dz]of neighbors)this.enqueue(x+dx,y+dy,z+dz);}
 isSource(x,y,z){const id=this.world.get(x,y,z),k=key(x,y,z);return liquid(id)&&(!this.world.fluids.has(k)||this.world.fluidSources.has(k));}
 source(x,y,z,id=B.WATER){const k=key(x,y,z);this.world.fluidSources.add(k);this.world.fluids.set(k,{level:0,origin:k,type:id,falling:false});this.world.set(x,y,z,id);this.disturbed(x,y,z);}
 drain(x,y,z){if(!this.isSource(x,y,z))return false;const w=this.world,origin=key(x,y,z);w.fluidSources.delete(origin);for(const[k,f]of [...w.fluids])if(f.origin===origin){const pos=k.split(',').map(Number);w.fluids.delete(k);if(liquid(w.get(...pos)))w.set(...pos,0);this.disturbed(...pos);}w.set(x,y,z,0);w.fluids.delete(origin);this.disturbed(x,y,z);return true;}
 solidify(x,y,z,id){const w=this.world,k=key(x,y,z);w.fluidSources.delete(k);w.fluids.delete(k);w.set(x,y,z,id);this.disturbed(x,y,z);this.onMix(x,y,z);}
 react(x,y,z){const w=this.world;if(w.get(x,y,z)!==B.LAVA)return false;
  if([...sides,[0,1,0]].some(([dx,dy,dz])=>w.get(x+dx,y+dy,z+dz)===B.WATER)){this.solidify(x,y,z,this.isSource(x,y,z)?B.OBSIDIAN:B.COBBLE);return true;}
  if(w.get(x,y-1,z)===B.WATER)this.solidify(x,y-1,z,B.STONE);return false;
 }
 supported(x,y,z,id){const below=this.world.get(x,y-1,z);return solid(below)||below===id&&!this.world.fluids.get(key(x,y-1,z))?.falling;}
 update(dt){this.clock+=dt;if(this.clock<.15)return;this.clock=0;this.tick++;const w=this.world,count=Math.min(180,this.queue.length);
  for(let i=0;i<count;i++){const{x,y,z}=this.queue.shift(),k=key(x,y,z);this.queued.delete(k);let id=w.get(x,y,z);
   if(solid(id)){w.fluids.delete(k);w.fluidSources.delete(k);continue;}
   if(this.react(x,y,z))continue;
   if(liquid(id)&&this.isSource(x,y,z)){if(id===B.LAVA&&this.tick%3){this.enqueue(x,y,z);continue;}this.spread(x,y,z,id);continue;}
   let best=null;const above=w.get(x,y+1,z);
   if(liquid(above)){const f=w.fluids.get(key(x,y+1,z));best={type:above,level:0,falling:true,origin:f?.origin||key(x,y+1,z)};}
   let waterSources=0;
   for(const[dx,,dz]of sides){const nx=x+dx,nz=z+dz,n=w.get(nx,y,nz);if(!liquid(n))continue;const f=w.fluids.get(key(nx,y,nz)),level=f?.level||0;if(n===B.WATER&&this.isSource(nx,y,nz))waterSources++;if(!this.supported(nx,y,nz,n)||level>=(n===B.WATER?7:3))continue;const c={type:n,level:level+1,falling:false,origin:f?.origin||key(nx,y,nz)};if(!best||c.type===B.WATER&&best.type===B.LAVA||c.type===best.type&&c.level<best.level)best=c;}
   if(waterSources>=2&&(solid(w.get(x,y-1,z))||w.get(x,y-1,z)===B.WATER&&this.isSource(x,y-1,z))){this.source(x,y,z);continue;}
   if(best?.type===B.LAVA&&this.tick%3){this.enqueue(x,y,z);continue;}
   if(best){if(id===B.LAVA&&best.type===B.WATER){this.solidify(x,y,z,B.COBBLE);continue;}if(id===B.WATER&&best.type===B.LAVA){this.solidify(x,y,z,B.STONE);continue;}const old=w.fluids.get(k);if(id!==best.type||!old||old.level!==best.level||old.falling!==best.falling||old.origin!==best.origin){w.fluids.set(k,best);w.set(x,y,z,best.type);this.disturbed(x,y,z);}this.react(x,y,z);}
   else if(w.fluids.has(k)){w.fluids.delete(k);if(liquid(id))w.set(x,y,z,0);this.disturbed(x,y,z);}
  }
 }
 spread(x,y,z,id){const below=this.world.get(x,y-1,z);if(!solid(below)&&below!==id){this.enqueue(x,y-1,z);return;}if(!this.supported(x,y,z,id))return;const level=this.world.fluids.get(key(x,y,z))?.level||0;if(level>=(id===B.WATER?7:3))return;for(const[dx,,dz]of sides){const n=this.world.get(x+dx,y,z+dz),f=this.world.fluids.get(key(x+dx,y,z+dz));if(!solid(n)&&(!liquid(n)||n!==id||f&&f.level>level+1))this.enqueue(x+dx,y,z+dz);}}
}
