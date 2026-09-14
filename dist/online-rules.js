import { B } from './blocks.js?v=16';
export const SERVER_RULES = {
  smp: { id:'smp', name:'Everwild SMP', mode:'smp', description:'A shared survival world. Build, explore, and take on the dragon together.', capacity:64, seed:873204 },
  skywars: { id:'skywars', name:'Skywars', mode:'skywars', description:'Loot your island. Bridge to the center. Last player standing wins.', capacity:64, seed:732410 },
  spleef: { id:'spleef', name:'Spleef', mode:'spleef', description:'Break the snow beneath your opponents. Stay above the void.', capacity:64, seed:124903 },
};
export const REALMS = { overworld:3, nether:4, end:5, skywars:6, spleef:7, lobby:8 };
export const STRONGHOLD = { x:192, y:16, z:-192 };
export const FORTRESS = { x:48, y:38, z:0 };
export function arenaRadius(count) { return Math.max(28, Math.ceil(count * 3.4)); }
export function arenaSpawn(mode, index, count) {
  const angle = index * Math.PI * 2 / Math.max(2,count), radius = mode === 'skywars' ? arenaRadius(count) : Math.min(Math.max(18,Math.ceil(Math.sqrt(count)*5))-4,10+count*.45);
  return { x:Math.round(Math.sin(angle)*radius)+.5, y:mode==='skywars'?57:55, z:Math.round(Math.cos(angle)*radius)+.5 };
}
export const lobbySpawn = () => ({ x:.5, y:49, z:12.5 });
export function spawnItems(mode) {
  if (mode === 'skywars') return [['stone_sword',1],['wood_pickaxe',1],[B.PLANKS,32],['bread',8],['shield',1]];
  if (mode === 'spleef') return [['diamond_shovel',1]];
  return [['wood_pickaxe',1],['bread',6]];
}
