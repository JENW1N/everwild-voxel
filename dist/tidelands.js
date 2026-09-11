import {B,BLOCKS} from './blocks.js?v=10';
import {hash,SEA,SIZE,HEIGHT} from './world.js?v=10';

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
const HABITATS=['Cedar Coast','Sunlit Atoll','Basalt Headlands','Cloudpine Highlands','Fern Valley','Amber Woodland'];

export class TidelandsTerrain {
 constructor(world){this.world=world;this.columns=new Map();this.islandCache=new Map();}
 island(gx,gz){
  const key=gx+','+gz;if(this.islandCache.has(key))return this.islandCache.get(key);
  const s=this.world.seed,r=hash(gx,gz,s+451),home=gx===0&&gz===0;
  let kind=Math.floor(hash(gx,gz,s+221)*HABITATS.length);
  if(home)kind=0;else if(gx===1&&gz===0)kind=1;else if(gx===-1&&gz===0)kind=2;else if(gx===0&&gz===-1)kind=3;else if(gx===1&&gz===1)kind=4;
  const island={key,gx,gz,x:gx*184+8+(home?0:(r-.5)*32),z:gz*184+8+(home?0:(hash(gx,gz,s+27)-.5)*32),radius:home?92:78+r*22,kind,biome:HABITATS[kind],peak:kind===3?76:kind===2?59:kind===1?39:kind===4?56:48};
  this.islandCache.set(key,island);return island;
 }
 nearest(x,z){let best=null,bestD=Infinity;const gx=Math.round((x-8)/184),gz=Math.round((z-8)/184);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const i=this.island(gx+dx,gz+dz),D=Math.hypot((x-i.x)/(i.radius*1.04),(z-i.z)/(i.radius*.88));if(D<bestD){best=i;bestD=D;}}return {island:best,d:bestD};}
 column(x,z,cache=true){
  x=Math.floor(x);z=Math.floor(z);const key=x+','+z;if(this.columns.has(key))return this.columns.get(key);
  const w=this.world,{island:i,d}=this.nearest(x,z),n=w.fbm(x*.034+23,z*.034-45,3),shore=d+n*.12;
  const shelf=12+w.fbm(x*.014-9,z*.014+88,3)*5,trench=smooth((d-1.05)/.4)*7;
  let h=shelf-trench+Math.max(0,1-shore*shore)**2*(i.peak-12);
  if(i.kind===2)h+=Math.max(0,1-d)*Math.abs(w.noise(x*.07,z*.07))*12;
  if(i.kind===1){h=13+Math.exp(-Math.pow((shore-.48)/.22,2))*22;if(shore<.25)h=20+shore*12;}if(i.kind===4){const clearing=Math.hypot(x-i.x-12,z-i.z-8);if(clearing<24)h=43+(h-43)*smooth((clearing-11)/13);}
  if(i.gx===0&&i.gz===0){const spawn=Math.hypot(x-8,z-8);h-=10*Math.exp(-spawn*spawn/1600);if(spawn<18)h=36+(h-36)*smooth((spawn-10)/8);}
  h=clamp(Math.floor(h),4,83);
  const biome=h<SEA-9?'Deep Ocean':h<SEA-2?'Reef Shelf':h<SEA+3?'Tidal Strand':i.biome;
  const result={h,biome,island:i,d};if(cache){if(this.columns.size>160000){let n=0;for(const k of this.columns.keys()){this.columns.delete(k);if(++n>=2048)break;}}this.columns.set(key,result);}return result;
 }
 landmarks(island){
  const i=island,x=Math.round(i.x),z=Math.round(i.z),list=[];
  if(i.gx===0&&i.gz===0){list.push({id:'camp',kind:'camp',name:'Driftwood Camp',x:8,y:37,z:8,island:i.key});list.push({id:'beacon',kind:'beacon',name:'The Coastwatch',x:x-32,z:z-17,island:i.key});list.push({id:'wreck',kind:'wreck',name:'The Wayfarer wreck',x:x+69,z:z-2,island:i.key});list.push({id:'cave',kind:'cave',name:'Tideglass Grotto',x:x+48,y:29,z:z-13,island:i.key});}
  else{const kind=i.kind===2||i.kind===3?'beacon':i.kind===1?'wreck':i.kind===4?'fossil':'ruin';list.push({id:kind+'-'+i.key,kind,name:kind==='beacon'?'Weather station':kind==='wreck'?'Old trading hull':kind==='fossil'?'The Sleeping Giant':'Overgrown observatory',x:x+(kind==='wreck'?Math.round(i.radius*.76):12),z:z+(kind==='wreck'?0:8),island:i.key});}
  for(const l of list){l.y??=this.column(l.x,l.z).h+1;if(l.kind==='wreck')l.y=Math.min(l.y,SEA-4);}
  return list;
 }
 nearLandmarks(x,z,range=250){const gx=Math.round((x-8)/184),gz=Math.round((z-8)/184),list=[];for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)for(const l of this.landmarks(this.island(gx+dx,gz+dz)))if(Math.hypot(l.x-x,l.z-z)<range)list.push(l);return list;}
 generate(cx,cz,data){
  const w=this.world,ox=cx*16,oz=cz*16,put=(x,y,z,id)=>{const X=x-ox,Z=z-oz;if(X>=0&&X<16&&Z>=0&&Z<16&&y>=0&&y<HEIGHT){data[X+Z*16+y*256]=id||0;if(BLOCKS[id]?.light)w.lights.set([x,y,z].join(','),{x,y,z,id});}};
  for(let z=0;z<16;z++)for(let x=0;x<16;x++){
   const wx=ox+x,wz=oz+z,c=this.column(wx,wz),i=c.island,h=c.h;
   const tunnelZ=i.z-13+Math.sin((wx-i.x)*.075)*3,tunnelY=31-smooth((i.x+12-wx)/44)*13,tunnelR=2.3+Math.max(0,w.noise(wx*.08,wz*.08))*2;
   for(let y=0;y<=Math.max(SEA,h);y++){
    let id=y===0?B.BEDROCK:y>h?B.WATER:y<h-3?B.STONE:y<h?B.DIRT:B.GRASS;
    if(y<=h&&y>=h-3&&(h<SEA+3||i.kind===1))id=y<h-1?B.SANDSTONE:B.SAND;
    if(i.kind===2&&y<=h&&(y>=h-2||h>42))id=B.BASALT||B.STONE;
    if(i.kind===3&&y===h&&h>49)id=B.SNOW_BLOCK;
    if(id===B.STONE&&y>2){const r=hash(Math.floor(wx/2)+Math.floor(y/2)*173,Math.floor(wz/2),w.seed+901);if(y<16&&r<.02)id=B.DIAMOND;else if(y<20&&r>.925&&r<.943)id=B.REDSTONE_ORE;else if(y<27&&r>.975)id=B.GOLD;else if(y<48&&r>.945)id=B.IRON;else if(r<.070)id=B.COAL;}
    const tunnel=Math.abs(wx-i.x)<58&&((wz-tunnelZ)/tunnelR)**2+((y-tunnelY)/2.7)**2<1;
    const chamber=Math.abs(wx-i.x+12)<15&&((wx-i.x+12)/15)**2+((wz-i.z+12)/10)**2+((y-21)/6)**2<1;
    if(y>4&&y<h-1&&(tunnel||chamber))id=y<SEA&&wx>i.x+37?B.WATER:0;
    if(chamber&&Math.abs(wz-tunnelZ)<1.5&&y<=Math.floor(tunnelY-2.7)&&y>4)id=B.COBBLE;
    put(wx,y,wz,id);
   }
   if(h<SEA-1&&h>8){const r=hash(wx,wz,w.seed+706);if(r<.022&&h<SEA-4){const coral=[B.CORAL_BLOCK,B.CORAL_BLUE][Math.floor(r*10000)%2];if(coral)put(wx,h+1,wz,coral);}else if(r<.105&&B.SEAGRASS)put(wx,h+1,wz,B.SEAGRASS);else if(r>.988&&h<SEA-5&&B.KELP){const length=2+Math.floor(hash(wx,wz,w.seed+12)*Math.min(7,SEA-h-1));for(let dy=1;dy<=length;dy++)put(wx,h+dy,wz,B.KELP);}}
  }
  // Deterministic overlapping features use a chunk-local writer, so boundaries match in either generation order.
  for(let z=oz-4;z<oz+20;z++)for(let x=ox-4;x<ox+20;x++){
   const c=this.column(x,z),i=c.island,h=c.h,r=hash(x,z,w.seed+71);if(h<SEA+3||h>72||Math.hypot(x-8,z-8)<20||i.kind===4&&Math.hypot(x-i.x-12,z-i.z-8)<13)continue;
   const density=i.kind===1?.002:i.kind===2?.004:i.kind===4?.018:.010;
   if(r<density){let log=B.LOG,leaf=B.LEAVES;const pine=i.kind===3;
    if(pine){log=B.PINE_LOG;leaf=B.PINE_LEAVES;}else if(i.kind===5){log=B.MAPLE_LOG;leaf=B.MAPLE_LEAVES;}else if(i.kind===0&&hash(x,z,124)<.35){log=B.BIRCH_LOG;leaf=B.BIRCH_LEAVES;}
    const trunk=(pine?7:i.kind===4?7:4)+Math.floor(hash(x,z,w.seed+18)*3);
    if(pine){for(let dy=2;dy<trunk+3;dy++){const radius=Math.max(0,Math.floor((trunk+2-dy)/2.2));for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++)if(Math.abs(dx)+Math.abs(dz)<=radius+1)put(x+dx,h+dy,z+dz,leaf);}}
    else for(let dy=trunk-2;dy<=trunk+1;dy++){const radius=dy===trunk+1?1:i.kind===4?3:2;for(let dz=-radius;dz<=radius;dz++)for(let dx=-radius;dx<=radius;dx++)if(dx*dx+dz*dz<=radius*radius+1)put(x+dx,h+dy+1,z+dz,leaf);}
    for(let dy=1;dy<=trunk;dy++)put(x,h+dy,z,log);
   }else if(r<.075&&i.kind!==1&&i.kind!==2)put(x,h+1,z,i.kind===4&&B.FERN?B.FERN:r<.014?B.FLOWER:B.TALL_GRASS);
   else if(i.kind===1&&r>.997&&h>SEA+4)for(let dy=1;dy<=3;dy++)put(x,h+dy,z,B.CACTUS);
  }
  const gx=Math.round((ox+8)/184),gz=Math.round((oz+8)/184);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(const l of this.landmarks(this.island(gx+dx,gz+dz))){
   if(Math.abs(l.x-ox-8)>30||Math.abs(l.z-oz-8)>30||l.kind==='camp')continue;
   if(!w.landmarks.some(q=>q.id===l.id))w.landmarks.push(l);this.structure(l,put);
  }
 }
 structure(l,put){
  const w=this.world,x=l.x,y=l.y,z=l.z,p=(dx,dy,dz,id)=>put(x+dx,y+dy,z+dz,id),stone=B.MOSSY_COBBLE;
  const chest=(dx,dy,dz,loot)=>{p(dx,dy,dz,B.CHEST);const key=[x+dx,y+dy,z+dz].join(',');if(!w.containers[key]&&(!w.edits.has(key)||w.edits.get(key)===B.CHEST))w.containers[key]=[...loot,...Array(Math.max(0,27-loot.length)).fill(null)];if(!w.states.has(key)&&!w.edits.has(key))w.states.set(key,{rotation:2});};
  if(l.kind==='beacon'){
   for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++){const base=this.column(x+dx,z+dz).h;for(let yy=base;yy<y;yy++)put(x+dx,yy,z+dz,stone);p(dx,0,dz,B.BRICK);}
   for(let dy=1;dy<=12;dy++)for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++){const wall=Math.abs(dx)===2||Math.abs(dz)===2;p(dx,dy,dz,wall?(dy>=9?B.GLASS:dy%4===0?stone:B.BRICK):0);}
   for(let dy=1;dy<=10;dy++){p(0,dy,1,B.LADDER);const key=[x,y+dy,z+1].join(',');if(!w.states.has(key)&&!w.edits.has(key))w.states.set(key,{rotation:2});}p(0,1,2,0);p(0,2,2,0);
   for(let dx=-3;dx<=3;dx++)for(let dz=-3;dz<=3;dz++)p(dx,13,dz,B.STONE_SLAB);p(0,11,0,B.WORK_LAMP);p(0,9,0,B.BRICK);chest(1,1,0,[{id:'compass',count:1},{id:'iron_ingot',count:6},{id:'bread',count:4}]);
  }else if(l.kind==='wreck'){
   for(let dz=-8;dz<=8;dz++){const half=Math.abs(dz)>6?1:3;for(let dx=-half;dx<=half;dx++)for(let dy=0;dy<=4;dy++){const shell=dy===0||Math.abs(dx)===half||Math.abs(dz)===8;if(shell&&!(dz<-2&&dx<0&&dy>1&&hash(dx,dz,w.seed)>.4))p(dx,dy,dz,dy===0?B.LOG:B.PINE_PLANKS);else p(dx,dy,dz,y+dy<=SEA?B.WATER:0);}if(dz>-3)for(let dx=-2;dx<=2;dx++)p(dx,4,dz,B.PINE_PLANKS);}
   for(let dy=4;dy<=16;dy++)p(0,dy,1,B.LOG);for(let dx=-4;dx<=4;dx++)p(dx,13,1,B.LOG);for(let dx=-3;dx<=3;dx++)for(let dy=9;dy<13;dy++)if(hash(dx,dy,w.seed)>.18)p(dx,dy,1,B.WOOL);chest(1,1,5,[{id:'iron_ingot',count:8},{id:'gold_ingot',count:3},{id:'leather',count:5},{id:'diamond',count:1}]);
  }else if(l.kind==='ruin'){
   for(let dx=-7;dx<=7;dx++)for(let dz=-6;dz<=6;dz++)if(Math.hypot(dx,dz)<7.5)p(dx,0,dz,hash(dx,dz,w.seed)<.3?B.BRICK:stone);
   for(const dx of[-5,5])for(const dz of[-4,4])for(let dy=1;dy<=5+Math.floor(hash(dx,dz,w.seed)*3);dy++)p(dx,dy,dz,B.BRICK);
   for(let dx=-5;dx<=5;dx++)p(dx,6,-4,stone);p(0,1,0,B.WORK_LAMP);chest(0,1,-3,[{id:'diamond',count:2},{id:'iron_ingot',count:8},{id:B.LADDER,count:16}]);
  }else if(l.kind==='fossil'){
   for(let dz=-7;dz<=7;dz++){p(0,1,dz,B.FOSSIL||B.WHITE_CONCRETE);if(dz%3===0)for(const sign of[-1,1])for(let step=1;step<=4;step++){p(sign*step,Math.round(1+Math.sin(step/4*Math.PI)*3),dz,B.FOSSIL||B.WHITE_CONCRETE);}}for(let dx=-1;dx<=1;dx++)for(let dy=0;dy<3;dy++)p(dx,dy+1,8,B.FOSSIL||B.WHITE_CONCRETE);chest(2,1,-3,[{id:'bone',count:8},{id:'diamond',count:2}]);
  }else if(l.kind==='cave'){
   // A timber entrance marks the continuous sloping passage carved by the terrain generator.
   const floor=28;for(let dx=-8;dx<=22;dx++)for(let dz=-2;dz<=2;dz++){for(let yy=floor+1;yy<=34;yy++)put(x+dx,yy,z+dz,0);put(x+dx,floor,z+dz,B.GRAVEL);}
   for(const dz of[-3,3])for(let yy=floor+1;yy<=34;yy++)put(x,yy,z+dz,B.LOG);for(let dz=-3;dz<=3;dz++)put(x,34,z+dz,B.LOG);
   put(x-1,30,z-2,B.TORCH);l.y=29;
  }
 }
}

export function buildCamp(w){
 const put=(x,y,z,id,state)=>w.set(x,y,z,id,false,state),y=37;
 w.landmarks.push({id:'camp',kind:'camp',name:'Driftwood Camp',x:8,y,z:8});
 // A compact, functional shelter on the spawn clearing.
 for(let x=-1;x<=6;x++)for(let z=0;z<=7;z++){for(let yy=35;yy<=36;yy++)put(x,yy,z,B.COBBLE);put(x,37,z,B.PLANKS);for(let yy=38;yy<45;yy++)put(x,yy,z,0);}
 for(let x=-1;x<=6;x++)for(let z=0;z<=7;z++)if(x===-1||x===6||z===0||z===7)for(let h=1;h<=4;h++){const corner=(x===-1||x===6)&&(z===0||z===7);put(x,y+h,z,corner?B.LOG:B.PLANKS);if(!corner&&h===2&&(x===-1||x===6)&&z>1&&z<6)put(x,y+h,z,B.GLASS_PANE);}
 put(3,38,7,B.DOOR);put(3,39,7,B.DOOR_TOP);put(3,37,8,B.SLAB);put(3,36,9,B.GRAVEL);
 for(let h=0;h<4;h++)for(const z of[0,7])for(let x=-1+h;x<=6-h;x++)put(x,42+h,z,B.PINE_PLANKS);
 for(let row=0;row<5;row++)for(let z=-1;z<=8;z++){put(-2+row,42+row,z,B.SPRUCE_STAIRS,{rotation:1});put(7-row,42+row,z,B.SPRUCE_STAIRS,{rotation:3});}
 put(0,38,1,B.CRAFT);put(1,38,1,B.FURNACE,{rotation:2});put(5,38,1,B.CHEST,{rotation:2});put(0,38,5,B.BED);put(0,38,4,B.BED_HEAD);put(5,38,5,B.TORCH);put(5,38,6,B.BOOKSHELF);
 w.containers['5,38,1']=[{id:'wood_pickaxe',count:1,durability:59},{id:'bread',count:5},{id:B.TORCH,count:16},{id:B.LOG,count:10},{id:'carrot',count:4},{id:'seed',count:6}];
 for(let z=8;z<=20;z++)for(let x=7;x<=9;x++)put(x,36,z,B.GRAVEL);
 return {x:8,y:37,z:16};
}

