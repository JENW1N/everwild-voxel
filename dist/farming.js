import {B,BLOCKS,solid} from './blocks.js?v=18';
import {newStack} from './inventory.js?v=18';
import * as THREE from 'three';

export const cropIds=[B.WHEAT,B.CARROTS];
export const cropStage=age=>Math.min(7,Math.floor(Math.max(0,age)/15));
const key=(x,y,z)=>[x,y,z].join(',');

export class Farming {
 constructor(app){this.a=app;this.timer=0;this.attach(app.world);}
 attach(world){this.world=world;this.soil=new Set();this.timer=0;for(const[k,id]of world.edits)if(id===B.FARMLAND)this.soil.add(k);for(const k of world.crops){const[x,y,z]=k[0].split(',').map(Number);this.soil.add(key(x,y-1,z));}}
 changed(x,y,z,id){const k=key(x,y,z);if(id===B.FARMLAND)this.soil.add(k);else this.soil.delete(k);if(!cropIds.includes(id))this.world.crops.delete(k);}
 hydrated(x,y,z){const w=this.world;if(['rain','storm'].includes(this.a.sky.weather)&&w.skyVisible(x,y+1,z))return true;for(let dx=-4;dx<=4;dx++)for(let dz=-4;dz<=4;dz++)for(let dy=0;dy<=1;dy++)if(w.get(x+dx,y+dy,z+dz)===B.WATER)return true;return false;}
 lit(x,y,z){if(this.a.sky.daylight>.3&&this.world.skyVisible(x,y+1,z))return true;return [...this.world.lights.values()].some(l=>Math.abs(l.x-x)+Math.abs(l.y-y)+Math.abs(l.z-z)<7);}
 fertilize(x,y,z){const w=this.world,id=w.get(x,y,z),k=key(x,y,z);if(!cropIds.includes(id))return false;const age=w.crops.get(k)??120;if(cropStage(age)===7)return false;w.crops.set(k,Math.min(120,age+30+Math.floor(Math.random()*4)*15));w.dirty.add(w.key(Math.floor(x/16),Math.floor(z/16)));return true;}
 update(dt){this.timer+=dt;if(this.timer<2)return;const elapsed=this.timer;this.timer=0;const w=this.world;
  for(const k of [...this.soil]){const[x,y,z]=k.split(',').map(Number);if(w.get(x,y,z)!==B.FARMLAND){this.soil.delete(k);continue;}const state=w.stateAt(x,y,z),wet=this.hydrated(x,y,z),moisture=wet?7:Math.max(0,(state.moisture??7)-1),above=w.get(x,y+1,z);
   if(solid(above)||moisture===0&&!cropIds.includes(above)){w.set(x,y,z,B.DIRT);continue;}
   if(moisture!==state.moisture)w.setState(x,y,z,{...state,moisture});
  }
  for(const[k,age]of [...w.crops]){const[x,y,z]=k.split(',').map(Number),id=w.get(x,y,z);if(!cropIds.includes(id)){w.crops.delete(k);continue;}if(w.get(x,y-1,z)!==B.FARMLAND){w.set(x,y,z,0);this.a.dropItem(newStack(id===B.CARROTS?'carrot':'seed'),new THREE.Vector3(x+.5,y,z+.5));continue;}if(age>=120||!this.lit(x,y,z))continue;
   const wet=(w.stateAt(x,y-1,z).moisture??7)>0,next=Math.min(120,age+elapsed*(wet?1:.3));w.crops.set(k,next);if(cropStage(next)!==cropStage(age))w.dirty.add(w.key(Math.floor(x/16),Math.floor(z/16)));
  }
 }
}
