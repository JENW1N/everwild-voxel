// Shared generation contract: protected regions are frozen at the first upgrade.
export const EXPLORATION_REVISION=1;
export function protectedArea(world,x,z,radius=0){
 const config=world.realmOptions.exploration;if(!config?.revision)return true;
 const dimension=world.generator===4?'nether':'overworld';
 world.protectedRegions??=new Set(config.protected?.[dimension]||[]);
 for(let X=Math.floor((x-radius)/64);X<=Math.floor((x+radius)/64);X++)for(let Z=Math.floor((z-radius)/64);Z<=Math.floor((z+radius)/64);Z++)if(world.protectedRegions.has(X+','+Z))return true;
 return false;
}
export function explorationProtection(points){const sets={overworld:new Set(),nether:new Set()};for(const entry of points)for(const p of [entry,...[entry.spawn,entry.netherReturn].filter(Boolean).map(p=>({...p,dimension:'overworld'}))]){if(!sets[p.dimension]||!Number.isFinite(p.x)||!Number.isFinite(p.z))continue;for(let x=Math.floor((p.x-20)/64);x<=Math.floor((p.x+20)/64);x++)for(let z=Math.floor((p.z-20)/64);z<=Math.floor((p.z+20)/64);z++)sets[p.dimension].add(x+','+z);}return{revision:EXPLORATION_REVISION,protected:Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,[...v].sort()]))};}
