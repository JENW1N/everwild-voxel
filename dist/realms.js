import {NetherTerrain} from './nether.js?v=20';
import {protectedArea} from './exploration.js?v=20';
import { B } from './blocks.js?v=20';
import { arenaRadius, arenaSpawn, FORTRESS, STRONGHOLD } from './online-rules.js?v=20';

export class RealmTerrain {
  constructor(world){this.world=world;this.kind=world.generator;this.count=world.realmOptions.count||2;this.round=world.realmOptions.round||0;this.nether=this.kind===4?new NetherTerrain(world):null;}
  column(x,z){if(this.nether&&!protectedArea(this.world,x,z))return this.nether.column(x,z);return{h:this.kind===4?31:this.kind===5?44:this.kind===8?48:this.kind===6?56:54,biome:({4:'Nether Wastes',5:'The End',6:'Skywars',7:'Spleef',8:'Server Lobby'})[this.kind],top:this.kind===4?B.NETHERRACK:this.kind===5?B.END_STONE:B.GRASS};}
  nearLandmarks(x,z,range){return this.nether?.nearLandmarks(x,z,range)||[];}
  generate(cx,cz,data){
    if(this.nether&&!protectedArea(this.world,cx*16+8,cz*16+8,7)){this.nether.generate(cx,cz,data);return;}
    const put=(x,y,z,id)=>{x-=cx*16;z-=cz*16;if(x>=0&&x<16&&z>=0&&z<16&&y>=0&&y<96)data[x+z*16+y*256]=id;};
    const box=(x1,y1,z1,x2,y2,z2,id)=>{for(let x=Math.max(cx*16,x1);x<=Math.min(cx*16+15,x2);x++)for(let z=Math.max(cz*16,z1);z<=Math.min(cz*16+15,z2);z++)for(let y=y1;y<=y2;y++)put(x,y,z,id);};
    if(this.kind===8){
      for(let x=cx*16;x<cx*16+16;x++)for(let z=cz*16;z<cz*16+16;z++){
        const d=Math.max(Math.abs(x),Math.abs(z));if(d>32)continue;
        put(x,45,z,B.STONE);put(x,46,z,B.STONE);put(x,47,z,B.BRICK);put(x,48,z,d<29?((x%8===0||z%8===0)?B.BRICK:B.PLANKS):B.BRICK);
        if(d>=31){put(x,49,z,B.BRICK);put(x,50,z,B.FENCE);}
        if(Math.abs(x)<7&&Math.abs(z)<7)put(x,48,z,(Math.abs(x)+Math.abs(z))%2?B.WHITE_CONCRETE:B.STONE);
      }
      for(const x of [-22,22])for(const z of [-22,22]){box(x-2,49,z-2,x+2,49,z+2,B.GRASS);box(x,50,z,x,54,z,B.LOG);box(x-2,54,z-2,x+2,56,z+2,B.LEAVES);}
      for(let i=0;i<7;i++)box(-25+i*3,49+i%3,-12,-24+i*3,49+i%3,-11,B.BRICK);
      for(const x of [-12,12])for(const z of [-12,12]){box(x,49,z,x,51,z,B.FENCE);put(x,52,z,B.WORK_LAMP);}
      box(-9,49,-27,9,49,-20,B.BRICK);box(-8,50,-26,8,50,-21,B.PLANKS);
    } else if(this.kind===6){
      const radius=arenaRadius(this.count);
      for(let i=0;i<this.count;i++){
        const spawn=arenaSpawn('skywars',i,this.count),sx=Math.floor(spawn.x),sz=Math.floor(spawn.z);
        if(sx+7<cx*16||sx-7>cx*16+15||sz+7<cz*16||sz-7>cz*16+15)continue;
        for(let x=sx-6;x<=sx+6;x++)for(let z=sz-6;z<=sz+6;z++){const d=Math.hypot(x-sx,z-sz);if(d>6.4)continue;const depth=Math.floor((6.6-d)*1.5)+2;for(let y=56-depth;y<=56;y++)put(x,y,z,y===56?B.GRASS:y>=54?B.DIRT:(x+z+y)%19===0?B.IRON:B.STONE);}
        box(sx-2,57,sz-3,sx-2,60,sz-3,B.LOG);box(sx-4,60,sz-5,sx,62,sz-1,B.LEAVES);put(sx+2,57,sz,B.CHEST);put(sx+2,57,sz+2,B.CRAFT);
        put(sx,56,sz,[B.RED_WOOL,B.BLUE_WOOL,B.YELLOW_WOOL,B.GREEN_WOOL][i%4]);
      }
      for(let x=cx*16;x<cx*16+16;x++)for(let z=cz*16;z<cz*16+16;z++){const d=Math.hypot(x,z);if(d>13)continue;for(let y=43+Math.floor(d*.55);y<=55;y++)put(x,y,z,y===55?B.BRICK:B.STONE);if(d>11&&d<12.5)put(x,56,z,B.STONE_SLAB);}
      for(const [x,z]of [[-5,-5],[5,-5],[-5,5],[5,5]]){box(x,56,z,x,61,z,B.BRICK);put(x,62,z,B.WORK_LAMP);put(x+1,56,z,B.CHEST);}
      box(-2,56,-2,2,56,2,B.OBSIDIAN);put(0,57,0,B.CHEST);
    } else if(this.kind===7){
      const radius=Math.max(18,Math.ceil(Math.sqrt(this.count)*5));
      for(let x=cx*16;x<cx*16+16;x++)for(let z=cz*16;z<cz*16+16;z++){const d=Math.hypot(x,z);if(d<radius)for(const y of [54,45,36])put(x,y,z,B.SNOW_BLOCK);if(d>=radius&&d<radius+2)for(let y=33;y<=57;y++)put(x,y,z,y%4===0?B.BRICK:B.GLASS);}
    } else if(this.kind===4){
      const w=this.world;
      for(let x=cx*16;x<cx*16+16;x++)for(let z=cz*16;z<cz*16+16;z++){
        const floor=27+Math.floor(w.fbm(x*.025,z*.025,3)*10),ceiling=78+Math.floor(w.noise(x*.04,z*.04)*5);
        for(let y=0;y<96;y++){let id=B.AIR;if(y===0||y===95)id=B.BEDROCK;else if(y<=floor||y>=ceiling)id=B.NETHERRACK;else if(y<27)id=B.LAVA;if(id)put(x,y,z,id);}
        if(w.noise(x*.19,z*.19)>.35&&(x*7+z*13)%11===0){put(x,ceiling-1,z,B.WORK_LAMP);put(x+1,ceiling-1,z,B.WORK_LAMP);}
      }
      box(-6,31,-6,6,34,6,B.NETHERRACK);box(-5,35,-5,5,40,5,B.AIR);
      box(-2,35,0,1,35,0,B.OBSIDIAN);box(-2,39,0,1,39,0,B.OBSIDIAN);box(-2,36,0,-2,38,0,B.OBSIDIAN);box(1,36,0,1,38,0,B.OBSIDIAN);box(-1,36,0,0,38,0,B.NETHER_PORTAL);
      const f=FORTRESS;box(f.x-24,f.y-3,-3,f.x+24,f.y-1,3,B.NETHER_BRICKS);box(f.x-4,f.y-3,-19,f.x+4,f.y-1,19,B.NETHER_BRICKS);
      for(const x of [f.x-18,f.x,f.x+18])for(const z of [-12,12]){box(x-5,f.y-3,z-5,x+5,f.y-1,z+5,B.NETHER_BRICKS);for(const dx of [-5,5])for(const dz of [-5,5])box(x+dx,f.y,z+dz,x+dx,f.y+7,z+dz,B.NETHER_BRICKS);box(x-5,f.y+8,z-5,x+5,f.y+8,z+5,B.NETHER_BRICKS);put(x,f.y,z,B.WORK_LAMP);put(x+2,f.y,z,B.CHEST);}
    } else if(this.kind===5){
      for(let x=cx*16;x<cx*16+16;x++)for(let z=cz*16;z<cz*16+16;z++){const d=Math.hypot(x,z),edge=65+this.world.noise(x*.06,z*.06)*5;if(d>edge)continue;for(let y=25+Math.floor(d*.2);y<=44+Math.floor(this.world.fbm(x*.05,z*.05,2)*3);y++)put(x,y,z,B.END_STONE);}
      box(-5,44,-5,5,44,5,B.OBSIDIAN);box(-4,45,-4,4,47,4,B.AIR);
      for(let i=0;i<8;i++){const a=i*Math.PI/4,x=Math.round(Math.sin(a)*37),z=Math.round(Math.cos(a)*37),h=57+i%4*5;box(x-2,39,z-2,x+2,h,z+2,B.OBSIDIAN);put(x,h+1,z,B.WORK_LAMP);}
      box(-3,45,-3,3,45,3,B.BEDROCK);box(-2,46,-2,2,46,2,B.AIR);box(0,46,0,0,48,0,B.BEDROCK);
      box(-3,44,53,3,44,59,B.OBSIDIAN);box(-3,45,53,3,48,59,B.AIR);
    }
  }
}

export function decorateStronghold(world,cx,cz,data){
 const {x:sx,y:sy,z:sz}=STRONGHOLD;
 if(cx*16>sx+14||cx*16+15<sx-80||cz*16>sz+14||cz*16+15<sz-14)return;
 const put=(x,y,z,id)=>{if(x>=cx*16&&x<cx*16+16&&z>=cz*16&&z<cz*16+16&&y>0&&y<96)data[x-cx*16+(z-cz*16)*16+y*256]=id;};
 for(let x=Math.max(cx*16,sx-13);x<=Math.min(cx*16+15,sx+13);x++)for(let z=Math.max(cz*16,sz-13);z<=Math.min(cz*16+15,sz+13);z++)for(let y=sy;y<=sy+7;y++){
  const edge=Math.abs(x-sx)===13||Math.abs(z-sz)===13||y===sy||y===sy+7;
  put(x,y,z,edge?((x+z+y)%7?B.BRICK:B.MOSSY_COBBLE):B.AIR);
 }
 for(let x=sx-11;x<sx-5;x++)for(let z=sz-10;z<=sz+10;z++)if(z%4===0)for(let y=sy+1;y<=sy+4;y++)put(x,y,z,B.BOOKSHELF);
 for(const dx of [-2,2])for(let dz=-1;dz<=1;dz++)put(sx+dx,sy+1,sz+dz,B.END_FRAME);
 for(const dz of [-2,2])for(let dx=-1;dx<=1;dx++)put(sx+dx,sy+1,sz+dz,B.END_FRAME);
 for(const dx of [-5,5])for(const dz of [-5,5]){put(sx+dx,sy+1,sz+dz,B.BRICK);put(sx+dx,sy+2,sz+dz,B.TORCH);}
 put(sx+9,sy+1,sz,B.CHEST);
 // A stepped entrance descends from the surface west of the portal room.
 for(let x=sx-80;x<=sx-12;x++){const top=world.height(sx-80,sz),floor=Math.max(sy,Math.floor(sy+(sx-12-x)*(top-sy)/68));for(let z=sz-2;z<=sz+2;z++)for(let y=floor;y<=Math.min(94,Math.max(floor+4,world.height(x,z)+2));y++)put(x,y,z,y===floor?B.BRICK:B.AIR);}
}
