import {RealmTerrain,decorateStronghold} from './realms.js?v=22';
import {MainlandTerrain} from './mainland.js?v=22';
import{TidelandsTerrain}from './tidelands.js?v=22';
import {B,BLOCKS,solid,boxesFor} from './blocks.js?v=22';
export const SIZE=16,HEIGHT=96,SEA=27;
const fade=t=>t*t*(3-2*t),mix=(a,b,t)=>a+(b-a)*t;
export function hash(x,z,seed=817){let h=Math.imul(x,374761393)^Math.imul(z,668265263)^seed;h=Math.imul(h^(h>>>13),1274126177);return((h^(h>>>16))>>>0)/4294967295;}
export class World{
 constructor(seed=2026,generator=3,realmOptions={exploration:{revision:1,protected:{}}}){this.seed=seed;this.generator=generator;this.realmOptions=realmOptions;this.landmarks=[];this.terrain=generator>=4?new RealmTerrain(this):generator===3?new MainlandTerrain(this):generator===2?new TidelandsTerrain(this):null;this.editsByChunk=new Map();this.chunks=new Map();this.dirty=new Set();this.edits=new Map();this.features=3;this.containers={};this.lights=new Map();this.crops=new Map();this.states=new Map();this.onChange=null;}
 noise(x,z){const X=Math.floor(x),Z=Math.floor(z),u=fade(x-X),v=fade(z-Z);return mix(mix(hash(X,Z,this.seed),hash(X+1,Z,this.seed),u),mix(hash(X,Z+1,this.seed),hash(X+1,Z+1,this.seed),u),v)*2-1;}
 fbm(x,z,n=4){let s=0,a=.5;for(let i=0;i<n;i++){s+=this.noise(x,z)*a;x=x*2.03+41;z=z*2.03-13;a*=.5;}return s;}
 biome(x,z){if(this.terrain)return this.terrain.column(x,z).biome;const heat=this.fbm(x*.003-72,z*.003+61,3);const alt=this.fbm(x*.006+15,z*.006-80,3);if(alt>.26)return 'Alpine';if(heat>.27)return 'Dunes';if(heat<-.23)return 'Taiga';if(this.noise(x*.008+41,z*.008-9)>.24)return 'Birchwood';if(this.noise(x*.006-10,z*.006+30)>.27)return 'Autumn Grove';return 'Greenwood';}
 height(x,z){if(this.terrain)return this.terrain.column(x,z).h;let h=34+this.fbm(x*.015,z*.015)*14+Math.max(0,this.fbm(x*.004+15,z*.004-80)-.03)*60;const river=Math.abs(z-(Math.sin(x*.017)*16+Math.sin(x*.005)*24-35));if(river<9)h=mix(SEA-5,h,fade(Math.max(0,(river-3)/6)));const spawn=Math.hypot(x-8,z-8);if(spawn<17)h=mix(36,h,fade(Math.max(0,(spawn-8)/9)));return Math.max(8,Math.min(79,Math.floor(h)));}
 key(cx,cz){return cx+','+cz;}
 prune(cx,cz,radius){if(!this.terrain||this.chunks.size<=384)return;for(const [key,c] of this.chunks){if(Math.abs(c.cx)<=2&&Math.abs(c.cz)<=2)continue;if(Math.abs(c.cx-cx)>radius+2||Math.abs(c.cz-cz)>radius+2)this.chunks.delete(key);}}
 chunk(cx,cz){let key=this.key(cx,cz);if(!this.chunks.has(key))this.generate(cx,cz);return this.chunks.get(key);}
 generate(cx,cz){const data=new Uint8Array(SIZE*SIZE*HEIGHT);const key=this.key(cx,cz);this.chunks.set(key,{data,cx,cz,key});const put=(x,y,z,id)=>{x-=cx*SIZE;z-=cz*SIZE;if(x>=0&&x<SIZE&&z>=0&&z<SIZE&&y>=0&&y<HEIGHT)data[x+z*SIZE+y*SIZE*SIZE]=id;};
  if(this.terrain){this.terrain.generate(cx,cz,data);if(this.generator<4&&(this.realmOptions.online||this.realmOptions.progression))decorateStronghold(this,cx,cz,data);for(const[pos,id]of this.editsByChunk.get(key)||[]){const[x,y,z]=pos.split(',').map(Number);put(x,y,z,id);if(BLOCKS[id]?.light)this.lights.set(pos,{x,y,z,id});else this.lights.delete(pos);}return this.chunks.get(key);}
  for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){const wx=cx*SIZE+x,wz=cz*SIZE+z,h=this.height(wx,wz),biome=this.biome(wx,wz);for(let y=0;y<=Math.max(h,SEA);y++){let id=y===0?B.BEDROCK:y>h?B.WATER:y<h-3?B.STONE:y<h?B.DIRT:B.GRASS;if((biome==='Dunes'||h<SEA+2)&&y>=h-3&&y<=h)id=y<h-1?B.SANDSTONE:B.SAND;if(h>58&&y===h)id=B.SNOW;
   if(this.features>=3&&id===B.STONE&&y>2){const random=hash(Math.floor(wx/2)+Math.floor(y/2)*173,Math.floor(wz/2),this.seed+901);if(y<18&&random<.017)id=B.DIAMOND;else if(y<20&&random>.925&&random<.943)id=B.REDSTONE_ORE;else if(y<30&&random>.975)id=B.GOLD;else if(y<49&&random>.945)id=B.IRON;else if(random<.063)id=B.COAL;const cave1=this.noise(wx*.06+y*.042,wz*.06-y*.024),cave2=this.noise(wx*.052-y*.038+39,wz*.057+y*.035+15);if(y<h-4&&y>3&&Math.abs(cave1)<.105&&Math.abs(cave2)<.13)id=y<8?B.LAVA:B.AIR;}
   put(wx,y,wz,id);}}
  if(this.features>1){for(let z=cz*SIZE-3;z<cz*SIZE+SIZE+3;z++)for(let x=cx*SIZE-3;x<cx*SIZE+SIZE+3;x++){let h=this.height(x,z);if(h<SEA+2||h>64||Math.hypot(x-8,z-8)<18)continue;const random=hash(x,z,this.seed+71),biome=this.biome(x,z);if(random<.014&&biome!=='Dunes'){let log=B.LOG,leaf=B.LEAVES;const trunk=4+Math.floor(hash(x,z,this.seed+19)*3);if(biome==='Taiga'){log=B.PINE_LOG;leaf=B.PINE_LEAVES;}if(biome==='Birchwood'){log=B.BIRCH_LOG;leaf=B.BIRCH_LEAVES;}if(biome==='Autumn Grove'){log=B.MAPLE_LOG;leaf=B.MAPLE_LEAVES;}for(let dy=trunk-2;dy<=trunk+1;dy++){let r=dy===trunk+1?1:2;for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++){if(Math.abs(dx)===r&&Math.abs(dz)===r&&hash(x+dx,z+dz,dy)>.4)continue;put(x+dx,h+dy+1,z+dz,leaf);}}for(let dy=1;dy<=trunk;dy++)put(x,h+dy,z,log);}else if(random<.13&&biome!=='Dunes')put(x,h+1,z,random<.021?B.FLOWER:random<.025?B.RED_FLOWER:B.TALL_GRASS);}}
  if(this.realmOptions.progression)decorateStronghold(this,cx,cz,data);
  for(const [pos,id]of this.edits){const[x,y,z]=pos.split(',').map(Number);if(Math.floor(x/SIZE)===cx&&Math.floor(z/SIZE)===cz)put(x,y,z,id);if(BLOCKS[id]?.light)this.lights.set(pos,{x,y,z,id});else this.lights.delete(pos);}return this.chunks.get(key);
 }
 get(x,y,z){x=Math.floor(x);y=Math.floor(y);z=Math.floor(z);if(y<0)return B.BEDROCK;if(y>=HEIGHT)return 0;let cx=Math.floor(x/SIZE),cz=Math.floor(z/SIZE);return this.chunk(cx,cz).data[(x-cx*SIZE)+(z-cz*SIZE)*SIZE+y*SIZE*SIZE];}
 set(x,y,z,id,record=true,state=null){x=Math.floor(x);y=Math.floor(y);z=Math.floor(z);if(y<1||y>=HEIGHT)return false;let cx=Math.floor(x/SIZE),cz=Math.floor(z/SIZE);const c=this.chunk(cx,cz),pos=[x,y,z].join(',');const previous=c.data[(x-cx*SIZE)+(z-cz*SIZE)*SIZE+y*SIZE*SIZE];c.data[(x-cx*SIZE)+(z-cz*SIZE)*SIZE+y*SIZE*SIZE]=id;if(state)this.states.set(pos,{...state});else if(previous!==id)this.states.delete(pos);if(record){this.edits.set(pos,id);if(!this.editsByChunk.has(c.key))this.editsByChunk.set(c.key,new Map());this.editsByChunk.get(c.key).set(pos,id);}if(BLOCKS[id]?.light)this.lights.set(pos,{x,y,z,id});else this.lights.delete(pos);this.dirty.add(c.key);if(x%SIZE===0)this.dirty.add(this.key(cx-1,cz));if(((x%SIZE)+SIZE)%SIZE===15)this.dirty.add(this.key(cx+1,cz));if(z%SIZE===0)this.dirty.add(this.key(cx,cz-1));if(((z%SIZE)+SIZE)%SIZE===15)this.dirty.add(this.key(cx,cz+1));if(previous!==id)this.onChange?.(x,y,z,id,previous);return true;}
 waterAt(x,y,z){const id=this.get(x,y,z);return id===B.WATER||!!BLOCKS[id]?.waterlogged;}
 // Match the visible top of source/flowing water without changing voxel membership.
 waterSurfaceAt(x,y,z){const by=Math.floor(y);if(!this.waterAt(x,by,z))return null;if(this.waterAt(x,by+1,z))return by+1;const f=this.fluids?.get([Math.floor(x),by,Math.floor(z)].join(','));return by+(f?.falling?1:.875-(f?.level||0)*.095);}
 submergedAt(x,y,z){const top=this.waterSurfaceAt(x,y,z);return top!==null&&y<top;}
 skyVisible(x,y,z){for(let yy=Math.floor(y);yy<HEIGHT;yy++){const id=this.get(x,yy,z);if(BLOCKS[id]?.solid&&![B.GLASS,B.GLASS_PANE].includes(id))return false;}return true;}
 boxesAt(x,y,z,visual=false){const id=this.get(x,y,z),b=BLOCKS[id],state={...this.stateAt(x,y,z),visual};if(b?.shape==='fence'||b?.shape==='pane'){state.connections=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dz])=>{const n=this.get(x+dx,y,z+dz);return n===id||[B.FENCE_GATE,B.FENCE_GATE_OPEN].includes(n)||!!BLOCKS[n]?.solid&&!BLOCKS[n].shape&&(b.shape==='pane'||!BLOCKS[n].transparent&&!BLOCKS[n].height);});}return boxesFor(id,state);}
 stateAt(x,y,z){return this.states.get([Math.floor(x),Math.floor(y),Math.floor(z)].join(','))||{};}
 setState(x,y,z,state){this.states.set([x,y,z].join(','),{...state});this.dirty.add(this.key(Math.floor(x/SIZE),Math.floor(z/SIZE)));this.onChange?.(x,y,z,this.get(x,y,z),this.get(x,y,z));}
 ray(origin,dir,max=6,includeLiquids=false,solidOnly=false){
  const axes=['x','y','z'],p={x:Math.floor(origin.x),y:Math.floor(origin.y),z:Math.floor(origin.z)},step={},delta={},tmax={};
  for(const a of axes){step[a]=Math.sign(dir[a]);delta[a]=dir[a]===0?Infinity:Math.abs(1/dir[a]);tmax[a]=dir[a]===0?Infinity:(dir[a]>0?p[a]+1-origin[a]:origin[a]-p[a])*delta[a];}
  let distance=0;
  for(let n=0;n<512&&distance<=max;n++){
   const id=this.get(p.x,p.y,p.z);
   if(id&&(!solidOnly||BLOCKS[id].solid)&&(includeLiquids||!BLOCKS[id].liquid)){
    let nearest=null;
    for(const box of this.boxesAt(p.x,p.y,p.z,!solidOnly)){let enter=0,leave=max,normal={x:0,y:0,z:0},valid=true;
     for(let i=0;i<3;i++){const a=axes[i],lo=p[a]+box[i],hi=p[a]+box[i+3];if(Math.abs(dir[a])<1e-10){if(origin[a]<lo||origin[a]>hi){valid=false;break;}continue;}
      let t1=(lo-origin[a])/dir[a],t2=(hi-origin[a])/dir[a];if(t1>t2)[t1,t2]=[t2,t1];if(t1>enter){enter=t1;normal={x:0,y:0,z:0};normal[a]=-Math.sign(dir[a]);}leave=Math.min(leave,t2);if(enter>leave){valid=false;break;}}
     if(valid&&leave>=0&&enter<=max&&(!nearest||enter<nearest.distance))nearest={...p,id,distance:enter,normal,box,point:{x:origin.x+dir.x*enter,y:origin.y+dir.y*enter,z:origin.z+dir.z*enter}};
    }if(nearest)return nearest;
   }
   const a=tmax.x<tmax.y?(tmax.x<tmax.z?'x':'z'):(tmax.y<tmax.z?'y':'z');distance=tmax[a];if(!Number.isFinite(distance))break;p[a]+=step[a];tmax[a]+=delta[a];
  }return null;
 }
 collides(x,y,z,width=.6,height=1.8){const r=width/2,epsilon=1e-6;
  for(let bx=Math.floor(x-r+epsilon);bx<=Math.floor(x+r-epsilon);bx++)for(let by=Math.max(0,Math.floor(y)-1);by<=Math.floor(y+height-epsilon);by++)for(let bz=Math.floor(z-r+epsilon);bz<=Math.floor(z+r-epsilon);bz++){
   const id=this.get(bx,by,bz);if(!BLOCKS[id]?.solid)continue;
   for(const b of this.boxesAt(bx,by,bz))if(x+r>bx+b[0]+epsilon&&x-r<bx+b[3]-epsilon&&y+height>by+b[1]+epsilon&&y<by+b[4]-epsilon&&z+r>bz+b[2]+epsilon&&z-r<bz+b[5]-epsilon)return true;
  }return false;
 }
 surface(x,z){let y=HEIGHT-1;while(y>0&&!solid(this.get(x,y,z)))y--;return y+1;}
}
