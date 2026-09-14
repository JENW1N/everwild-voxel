import {B,BLOCKS} from './blocks.js?v=23';
import {hash,SEA,HEIGHT} from './world.js?v=23';
import {TidelandsTerrain} from './tidelands.js?v=23';
import {protectedArea} from './exploration.js?v=23';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);},mix=(a,b,t)=>a+(b-a)*t;

// Independent generator version: old saves continue to use their original terrain.
export class MainlandTerrain {
 constructor(world){this.world=world;this.columns=new Map();this.landmarkCache=new Map();}
 column(x,z,cache=true,shapeSpawn=true){
  x=Math.floor(x);z=Math.floor(z);const key=x+','+z;if(shapeSpawn&&this.columns.has(key))return this.columns.get(key);const w=this.world;
  const warpX=w.fbm(x*.002+92,z*.002-61,2)*52,warpZ=w.fbm(x*.002-71,z*.002+23,2)*52,X=x+warpX,Z=z+warpZ;
  let continent=w.fbm(X*.0009+27,Z*.0009-31,3)+.22;continent=Math.max(continent,.22-2*smooth(170,500,Math.hypot(x-8,z-8)));
  const land=smooth(-.19,.03,continent),heat=w.fbm(X*.0022+103,Z*.0022-217,3),wet=w.fbm(X*.0026-310,Z*.0026+58,3);
  const erosion=w.noise(X*.0021-30,Z*.0021+60),mountain=smooth(.02,.48,erosion),ridge=Math.pow(1-Math.min(1,Math.abs(w.fbm(X*.009+331,Z*.009-159,3))*1.65),2);
  const rolling=w.fbm(X*.009,Z*.009,4),hills=w.fbm(X*.0035-87,Z*.0035+99,3);
  let h=mix(12+w.fbm(X*.009+9,Z*.009-81,2)*7,37+rolling*9+hills*10+mountain*(14+ridge*32),land);
  const riverSignal=Math.abs(w.fbm(X*.0031+71,Z*.0031-127,3)),channel=1-smooth(.016,.034,riverSignal),valley=1-smooth(.025,.115,riverSignal);
  if(land>.85){h=mix(h,Math.min(h,31+rolling*2),valley*.78);h=mix(h,23+Math.min(1,riverSignal/.016),channel);}
  const lake=land>.95&&wet>-.08?smooth(.62,.79,w.noise(X*.012+249,Z*.012-473)):0;h=mix(h,24,lake);
  const spawn=Math.hypot(x-8,z-16);if(shapeSpawn&&spawn<32){this.spawnLevel??=Math.max(SEA+5,this.column(8,16,false,false).h);h=mix(this.spawnLevel,h,smooth(4,32,spawn));}h=clamp(Math.floor(h),4,83);
  let biome=h<SEA-7?'Deep Ocean':h<SEA+1?(land>.85?'River':'Ocean'):h<SEA+3?'Beach':h>66?'Snowy Peaks':mountain>.48&&h>48?'Mountains':heat<-.20?'Taiga':heat>.24&&wet<.04?'Desert':wet>.16?'Forest':wet>.025?'Birch Forest':'Plains';
  if(!protectedArea(w,x,z,5)){const variation=w.noise(X*.006+14,Z*.006-29);if(biome==='Plains'&&variation>-.05)biome='Flower Meadow';else if(['Forest','Birch Forest'].includes(biome)&&variation>.12)biome='Autumn Woodland';else if(biome==='Desert'&&variation>-.1)biome='Sandstone Barrens';}
  const top=biome==='Sandstone Barrens'?B.SANDSTONE:biome==='Desert'||biome==='Beach'?B.SAND:h<SEA+1?(hash(x,z,w.seed+82)<.18?B.GRAVEL:B.SAND):biome==='Snowy Peaks'?B.SNOW_BLOCK:biome==='Mountains'&&h>57?B.STONE:biome==='Taiga'&&heat<-.31?B.SNOW_BLOCK:B.GRASS;
  const c={h,biome,top,land,mountain,river:channel>.4&&land>.85,heat,wet};if(cache){if(this.columns.size>160000){let n=0;for(const k of this.columns.keys()){this.columns.delete(k);if(++n>=2048)break;}}this.columns.set(key,c);}return c;
 }
 treeAt(x,z,cache=true){
  const w=this.world,r=hash(x,z,w.seed+71);if(r>.035||Math.hypot(x-8,z-16)<12)return null;const cave=this.homeCave();if(Math.abs(x-cave.x)<5&&Math.abs(z-cave.z)<5)return null;const c=this.column(x,z,cache),density=({'Plains':.0018,'Flower Meadow':.001,'Autumn Woodland':.022,'Forest':.025,'Birch Forest':.020,'Taiga':.024})[c.biome]||0;
  if(!density||r>density*(.65+w.noise(x*.035-20,z*.035+40)*.35)||c.h<=SEA+2||c.h>73)return null;
  if([[2,0],[-2,0],[0,2],[0,-2]].some(([dx,dz])=>Math.abs(this.column(x+dx,z+dz,cache).h-c.h)>2))return null;
  const pine=c.biome==='Taiga',birch=c.biome==='Birch Forest'||c.biome==='Forest'&&hash(x,z,w.seed+3)<.23,trunk=(pine?7:birch?5:4)+Math.floor(hash(x,z,w.seed+18)*3);
  const autumn=c.biome==='Autumn Woodland';return{x,z,h:c.h,trunk,pine,radius:pine?3:2,log:autumn?B.MAPLE_LOG:pine?B.PINE_LOG:birch?B.BIRCH_LOG:B.LOG,leaf:autumn?B.MAPLE_LEAVES:pine?B.PINE_LEAVES:birch?B.BIRCH_LEAVES:B.LEAVES};
 }
 noise3(x,y,z,seed){const X=Math.floor(x),Y=Math.floor(y),Z=Math.floor(z),u=smooth(0,1,x-X),v=smooth(0,1,y-Y),t=smooth(0,1,z-Z),h=(dx,dy,dz)=>hash(X+dx+(Y+dy)*1973,Z+dz,seed)*2-1;return mix(mix(mix(h(0,0,0),h(1,0,0),u),mix(h(0,1,0),h(1,1,0),u),v),mix(mix(h(0,0,1),h(1,0,1),u),mix(h(0,1,1),h(1,1,1),u),v),t);}
 homeCave(){if(this.caveEntrance)return this.caveEntrance;let best=null;for(let i=0;i<12;i++){const a=i*Math.PI/6,x=Math.round(8+Math.cos(a)*74),z=Math.round(16+Math.sin(a)*74),c=this.column(x,z,false);if(c.h>SEA+5&&c.h<65&&(!best||Math.abs(c.h-45)<Math.abs(best.h-45)))best={x,z,h:c.h};}best||={x:24,z:16,h:this.column(24,16,false).h};return this.caveEntrance={id:'cave-mainland-home',kind:'cave',name:'Hillside cave',x:best.x,y:best.h-1,z:best.z};}
 landmarksFor(gx,gz){
  const key=gx+','+gz;if(this.landmarkCache.has(key))return this.landmarkCache.get(key);const w=this.world,r=hash(gx,gz,w.seed+821),list=[];
  if(r<.28){const x=gx*384+80+Math.floor(hash(gx,gz,w.seed+43)*200),z=gz*384+80+Math.floor(hash(gx,gz,w.seed+44)*200),c=this.column(x,z),kind=c.h<SEA-3?'wreck':r<.10?'ruin':r<.18?'beacon':r<.23?'fossil':'cave';if(c.h<75&&Math.hypot(x-8,z-16)>90)list.push({id:kind+'-mainland-'+key,kind,name:kind==='wreck'?'Sunken ship':kind==='ruin'?'Old stone ruins':kind==='beacon'?'Woodland lookout':kind==='fossil'?'Ancient fossil':'Hillside cave',x,y:kind==='wreck'?Math.min(c.h+1,SEA-4):kind==='cave'?c.h-1:c.h+1,z});}
  const x=gx*384+48+Math.floor(hash(gx,gz,w.seed+1121)*280),z=gz*384+48+Math.floor(hash(gx,gz,w.seed+1122)*280),c=this.column(x,z);
  if(!protectedArea(w,x,z,48)&&Math.hypot(x-8,z-16)>95&&c.h>SEA+3&&c.h<68&&list.every(l=>Math.hypot(l.x-x,l.z-z)>80)){const kind=c.biome==='Sandstone Barrens'||c.biome==='Desert'?'caravan':c.biome==='Autumn Woodland'?'beacon':hash(gx,gz,w.seed+444)<.5?'caravan':'ruin';list.push({id:'trail-'+kind+'-'+key,kind,name:kind==='caravan'?'Abandoned Trail Camp':kind==='beacon'?'Autumn Watchtower':'Mossbound Sanctuary',x,y:c.h+1,z});}
  this.landmarkCache.set(key,list);return list;
 }
 nearLandmarks(x,z,range=250){const r=Math.ceil(range/384),gx=Math.floor(x/384),gz=Math.floor(z/384),list=[{id:'home',kind:'camp',name:'Spawn point',x:8,y:this.column(8,16,false).h+1,z:16},this.homeCave()];for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++)list.push(...this.landmarksFor(gx+dx,gz+dz));return list.filter(l=>Math.hypot(l.x-x,l.z-z)<range);}
 structure(l,put){
  if(l.kind==='caravan'){
   const w=this.world,p=(dx,dy,dz,id)=>put(l.x+dx,l.y+dy,l.z+dz,id);
   for(let dx=-7;dx<=7;dx++)for(let dz=-6;dz<=6;dz++){const h=this.column(l.x+dx,l.z+dz).h;for(let y=Math.min(h,l.y-2);y<l.y;y++)put(l.x+dx,y,l.z+dz,B.COBBLE);for(let y=l.y;y<=Math.max(h+2,l.y+7);y++)put(l.x+dx,y,l.z+dz,0);p(dx,-1,dz,B.GRAVEL);}
   for(const dx of[-4,4])for(const dz of[-3,3])for(let dy=0;dy<4;dy++)p(dx,dy,dz,B.LOG);
   for(let dx=-5;dx<=5;dx++)for(let dz=-4;dz<=4;dz++)if(!(dx>2&&dz>1))p(dx,4,dz,(dx+5)%3===0?B.RED_WOOL:B.WOOL);
   for(let dx=-5;dx<=-3;dx++)for(let dz=2;dz<=4;dz++)p(dx,0,dz,B.HAY);p(3,0,-2,B.CHEST);p(-3,0,-2,B.CRAFT);p(0,0,0,B.WORK_LAMP);
   const key=[l.x+3,l.y,l.z-2].join(',');if(!w.containers[key])w.containers[key]=[{id:'bread',count:7},{id:'compass',count:1},{id:'iron_ingot',count:4},...Array(24).fill(null)];
   for(let d=1;d<=5;d++)for(let dx=-1;dx<=1;dx++){const x=l.x+dx,z=l.z+6+d,h=this.column(x,z).h,level=Math.max(h,l.y-d);for(let y=h;y<=level;y++)put(x,y,z,B.GRAVEL);for(let y=level+1;y<level+4;y++)put(x,y,z,0);}return;
  }
  if(l.kind!=='cave'){TidelandsTerrain.prototype.structure.call(this,l,put);return;}
  for(let dx=-2;dx<=29;dx++)for(let dz=-2;dz<=2;dz++){const floor=l.y-Math.floor(Math.max(0,dx)*.42),ceiling=dx<3?Math.max(floor+4,this.column(l.x+dx,l.z+dz).h+2):floor+4;put(l.x+dx,floor,l.z+dz,B.GRAVEL);for(let y=floor+1;y<=ceiling;y++)put(l.x+dx,y,l.z+dz,B.AIR);}
  const cy=l.y-10;for(let dx=20;dx<=36;dx++)for(let dz=-6;dz<=6;dz++)for(let dy=-3;dy<=5;dy++)if(((dx-28)/8)**2+(dz/6)**2+((dy-1)/4)**2<1)put(l.x+dx,cy+dy,l.z+dz,B.AIR);
 }

 generate(cx,cz,data){
  const w=this.world,ox=cx*16,oz=cz*16,put=(x,y,z,id)=>{const X=x-ox,Z=z-oz;if(X>=0&&X<16&&Z>=0&&Z<16&&y>=0&&y<HEIGHT){const at=X+Z*16+y*256;if([B.LEAVES,B.BIRCH_LEAVES,B.PINE_LEAVES,B.MAPLE_LEAVES].includes(id)&&[B.LOG,B.BIRCH_LOG,B.PINE_LOG,B.MAPLE_LOG].includes(data[at]))return;data[at]=id||0;if(BLOCKS[id]?.light)w.lights.set([x,y,z].join(','),{x,y,z,id});}};
  for(let z=0;z<16;z++)for(let x=0;x<16;x++){
   const wx=ox+x,wz=oz+z,c=this.column(wx,wz),h=c.h,sandy=c.top===B.SAND;
   for(let y=0;y<=Math.max(SEA,h);y++){
    let id=y===0||y<3&&hash(wx+y*11,wz,w.seed)>.65?B.BEDROCK:y>h?B.WATER:y===h?c.top:y>=h-3?(c.biome==='Sandstone Barrens'?B.SANDSTONE:sandy?y<h-1?B.SANDSTONE:B.SAND:B.DIRT):B.STONE;
    if(id===B.STONE&&y>3){
     const r=hash(Math.floor(wx/2)+Math.floor(y/2)*173,Math.floor(wz/2),w.seed+901);if(y<17&&r<.018)id=B.DIAMOND;else if(y<21&&r>.925&&r<.943)id=B.REDSTONE_ORE;else if(y<29&&r>.975)id=B.GOLD;else if(y<54&&r>.945)id=B.IRON;else if(r<.065)id=B.COAL;
     const n=this.noise3(wx*.047,y*.063,wz*.047,w.seed+43),tube=Math.abs(n)<.13&&Math.abs(this.noise3(wx*.055+39,y*.049-11,wz*.055+15,w.seed+98))<.14,chamber=n>.54;
     if(y<h-4&&(tube||chamber))id=y<7?B.LAVA:c.h<SEA?B.WATER:B.AIR;
    }
    put(wx,y,wz,id);
   }
   // Small mountain fissures connect open air to the upper cave network.
   if(h>45&&Math.abs(w.noise(wx*.042+51,wz*.042-33))<.018&&w.noise(wx*.015-41,wz*.015+77)>.38){for(let y=Math.max(10,h-16);y<=h;y++)put(wx,y,wz,0);}
   if(h<SEA-2){const r=hash(wx,wz,w.seed+706);if(r<.07)put(wx,h+1,wz,B.SEAGRASS);else if(r>.99&&h<SEA-5)for(let dy=1;dy<Math.min(5,SEA-h);dy++)put(wx,h+dy,wz,B.KELP);}
  }
  for(let z=oz-3;z<oz+19;z++)for(let x=ox-3;x<ox+19;x++){
   const t=this.treeAt(x,z);if(t){const{h,trunk,pine,leaf,log}=t;if(pine){for(let dy=2;dy<trunk+3;dy++){const r=dy===trunk+2?0:Math.min(3,Math.max(1,Math.ceil((trunk+1-dy)/2.3)));for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++)if(Math.abs(dx)+Math.abs(dz)<=r+1)put(x+dx,h+dy,z+dz,leaf);}}
    else for(let dy=trunk-2;dy<=trunk+1;dy++){const r=dy===trunk+1?1:2;for(let dz=-r;dz<=r;dz++)for(let dx=-r;dx<=r;dx++)if(Math.abs(dx)!==r||Math.abs(dz)!==r||hash(x+dx,z+dz,w.seed+dy)<.6)put(x+dx,h+dy+1,z+dz,leaf);}for(let dy=1;dy<=trunk;dy++)put(x,h+dy,z,log);
   }else if(x>=ox&&x<ox+16&&z>=oz&&z<oz+16){const c=this.column(x,z),r=hash(x,z,w.seed+95);if(c.biome==='Flower Meadow'&&r<.28&&Math.hypot(x-8,z-16)>4)put(x,c.h+1,z,r<.10?B.RED_FLOWER:r<.20?B.FLOWER:B.TALL_GRASS);else if(c.top===B.GRASS&&r<.10&&Math.hypot(x-8,z-16)>4)put(x,c.h+1,z,r<.008?B.RED_FLOWER:r<.017?B.FLOWER:B.TALL_GRASS);else if(['Desert','Sandstone Barrens'].includes(c.biome)&&r>.997&&c.h>SEA+3)for(let y=1;y<=2+Math.floor(hash(x,z,51)*2);y++)put(x,c.h+y,z,B.CACTUS);}
  }
  for(const l of this.nearLandmarks(ox+8,oz+8,75)){if(l.kind==='camp'||Math.abs(l.x-ox-8)>(l.kind==='cave'?44:28)||Math.abs(l.z-oz-8)>28)continue;if(!w.landmarks.some(q=>q.id===l.id))w.landmarks.push(l);this.structure(l,put);}
 }
}
