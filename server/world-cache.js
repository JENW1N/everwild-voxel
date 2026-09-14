import {World} from '../dist/world.js';
import {REALMS} from '../dist/online-rules.js';
import {all} from './database.js';

const caches=new WeakMap();
export function invalidateWorlds(env,id){const cache=caches.get(env.DB);if(cache)for(const[key,e]of cache)if(e.room===id)cache.delete(key);}
export async function editedWorld(env,state,dimension,points,revision){
 let cache=caches.get(env.DB);if(!cache)caches.set(env.DB,cache=new Map());
 const key=[state.id,dimension,state.seed,state.round,state.exploration?.revision||0].join(':');let e=cache.get(key);
 if(!e||e.after>revision){e={room:state.id,world:new World(state.seed,REALMS[dimension]||3,{online:true,exploration:state.exploration,count:Math.max(2,state.roster.length),round:state.round}),windows:new Set(),after:0};cache.set(key,e);}
 e.world.containerCache=new Map();
 const apply=(rows,localOnly=false)=>{for(const b of rows){if(localOnly&&![...e.windows].some(k=>{const[x,z]=k.split(',').map(Number);return b.x>=x*64-112&&b.x<=x*64+175&&b.z>=z*64-112&&b.z<=z*64+175;}))continue;const k=[b.x,b.y,b.z].join(','),s=b.state?JSON.parse(b.state):null;if(e.world.edits.get(k)!==b.block||JSON.stringify(e.world.states.get(k)||null)!==JSON.stringify(s))e.world.set(b.x,b.y,b.z,b.block,true,s);}};
 // Nearby windows are independent. Never load the rectangle between distant players.
 for(const p of points){const gx=Math.floor(p.x/64),gz=Math.floor(p.z/64),k=gx+','+gz;if(e.windows.has(k))continue;apply(await all(env,'SELECT x,y,z,block,state FROM world_blocks WHERE room_id=? AND dimension=? AND x BETWEEN ? AND ? AND z BETWEEN ? AND ?',state.id,dimension,gx*64-112,gx*64+175,gz*64-112,gz*64+175));e.windows.add(k);}
 if(e.after&&e.after<revision)apply(await all(env,'SELECT x,y,z,block,state FROM world_blocks WHERE room_id=? AND dimension=? AND revision>?',state.id,dimension,e.after),true);e.after=revision;
 while(e.windows.size>128)e.windows.delete(e.windows.values().next().value);while(e.world.chunks.size>768)e.world.chunks.delete(e.world.chunks.keys().next().value);e.world.dirty.clear();
 e.used=Date.now();for(const[k,v]of cache)if(k!==key&&(cache.size>12||e.used-v.used>300000))cache.delete(k);
 return e.world;
}
