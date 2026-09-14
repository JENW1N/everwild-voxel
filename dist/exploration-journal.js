export const PLACE_NOTES={
 citadel:'Cross the causeway, climb the battlements, and find the stair into the eastern treasury. Blazes guard the fortress.',
 bastion:'A broken gate opens into the lower courtyard. The broad staircase leads to a second cache above. Look for gold and mining supplies.',
 camp:'A shelter beneath crimson fungi, with food, luminous blocks, a furnace, and a crafting table.',
 shrine:'Warped pillars surround a quiet waystone. Search behind the central light for pearls and building supplies.',
 fossil:'Follow the giant spine to its hollow skull. Bone and a buried cache reward a closer look.',
 caravan:'A weathered canopy marks a resting place. Search the crates for food, a compass, and tools for the next leg.',
 beacon:'Climb the ladder to survey the surrounding country. Supplies wait in the lower chamber.',
 ruin:'Weathered pillars hide a supply cache. Look between the broken walls.',
 wreck:'Dive into the broken hull and search the hold for trade goods.',
 cave:'Follow the descending passage into the hillside. Bring torches and a pickaxe.'
};
export function nearbyPlaces(world,p,range=480){return (world.terrain?.nearLandmarks?.(p.x,p.z,range)||[]).filter(l=>l.id!=='home').sort((a,b)=>Math.hypot(a.x-p.x,a.z-p.z)-Math.hypot(b.x-p.x,b.z-p.z));}
// Called only with the server's simulated position; no client discovery claims.
export function recordExploration(p,world,now){
 if(!p.alive||!['overworld','nether','end'].includes(p.dimension))return;
 const journal=p.journal??={biomes:[],places:[]},biome=world.biome(p.x,p.z);
 if(!journal.biomes.some(b=>b.name===biome&&b.dimension===p.dimension))journal.biomes.push({name:biome,dimension:p.dimension});
 for(const l of nearbyPlaces(world,p,80)){if(Math.hypot(l.x-p.x,l.z-p.z)>(l.kind==='citadel'?38:18)||Math.abs(l.y-p.y)>22||journal.places.some(q=>q.id===l.id&&q.dimension===p.dimension))continue;journal.places.push({id:l.id,name:l.name,kind:l.kind,x:l.x,y:l.y,z:l.z,dimension:p.dimension,at:now});if(journal.places.length>128)journal.places.shift();}
}
