import{B,solid}from './blocks.js?v=7';
const key=(x,y,z)=>[x,y,z].join(',');
export class Fluids{
 constructor(world){this.world=world;this.queue=[];this.clock=0;this.ensure();}
 ensure(){this.world.fluidSources||=new Set();this.world.fluids||=new Map();}
 source(x,y,z){this.ensure();const origin=key(x,y,z);this.world.fluidSources.add(origin);this.world.fluids.set(origin,{level:0,origin});this.world.set(x,y,z,B.WATER);this.queue.push({x,y,z,level:0,origin});}
 drain(x,y,z){this.ensure();const origin=key(x,y,z);if(this.world.fluidSources.has(origin)){this.world.fluidSources.delete(origin);for(const[k,f]of [...this.world.fluids])if(f.origin===origin){const[a,b,c]=k.split(',').map(Number);if(this.world.get(a,b,c)===B.WATER)this.world.set(a,b,c,0);this.world.fluids.delete(k);}this.queue=this.queue.filter(q=>q.origin!==origin);}else{this.world.set(x,y,z,0);this.world.fluids.delete(origin);}}
 disturbed(x,y,z){this.ensure();for(const[dx,dy,dz]of[[1,0,0],[-1,0,0],[0,0,1],[0,0,-1],[0,1,0]])if(this.world.get(x+dx,y+dy,z+dz)===B.WATER){const f=this.world.fluids.get(key(x+dx,y+dy,z+dz));this.queue.push({x:x+dx,y:y+dy,z:z+dz,level:f?.level||0,origin:f?.origin||key(x+dx,y+dy,z+dz)});}}
 update(dt){this.ensure();this.clock+=dt;if(this.clock<.16)return;this.clock=0;const w=this.world;for(let i=0;i<18&&this.queue.length;i++){const q=this.queue.shift();if(w.get(q.x,q.y,q.z)!==B.WATER||q.y<=1)continue;const below=w.get(q.x,q.y-1,q.z);if(!solid(below)&&below!==B.WATER&&below!==B.LAVA){this.fill(q.x,q.y-1,q.z,0,q.origin);continue;}if(q.level>=6)continue;for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const id=w.get(q.x+dx,q.y,q.z+dz),existing=w.fluids.get(key(q.x+dx,q.y,q.z+dz));if(!solid(id)&&id!==B.LAVA&&(id!==B.WATER||existing&&existing.level>q.level+1))this.fill(q.x+dx,q.y,q.z+dz,q.level+1,q.origin);}}}
 fill(x,y,z,level,origin){this.world.set(x,y,z,B.WATER);this.world.fluids.set(key(x,y,z),{level,origin});this.queue.push({x,y,z,level,origin});}
}
