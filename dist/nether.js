import {B} from './blocks.js?v=19';
import {hash} from './world.js?v=19';
import {FORTRESS} from './online-rules.js?v=19';
import {protectedArea} from './exploration.js?v=19';

export const NETHER_BIOMES=['Ember Wastes','Crimson Groves','Warped Hollows','Basalt Deltas','Soul Dunes'];
export class NetherTerrain {
 constructor(world){this.world=world;this.columns=new Map();this.sites=new Map();}
 column(x,z){x=Math.floor(x);z=Math.floor(z);const key=x+','+z;if(this.columns.has(key))return this.columns.get(key);const w=this.world;
  // The original floor and ceiling stay identical, including across protected borders.
  const h=27+Math.floor(w.fbm(x*.025,z*.025,3)*10),ceiling=78+Math.floor(w.noise(x*.04,z*.04)*5);
  const X=x+w.noise(x*.006+43,z*.006)*20,Z=z+w.noise(x*.006,z*.006-71)*20,gx=Math.floor(X/128),gz=Math.floor(Z/128);let best=Infinity,index=0;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){const a=gx+dx,b=gz+dz,sx=(a+.18+hash(a,b,w.seed+633)*.64)*128,sz=(b+.18+hash(a,b,w.seed+811)*.64)*128,d=(X-sx)**2+(Z-sz)**2;if(d<best){best=d;index=Math.floor(hash(a,b,w.seed+191)*5);}}
  if(Math.hypot(x,z)<62)index=0;
  const top=[B.NETHERRACK,B.CRIMSON_NYLIUM,B.WARPED_NYLIUM,B.BASALT,B.SOUL_SOIL][index],c={h,ceiling,index,biome:NETHER_BIOMES[index],top};if(this.columns.size>24000)this.columns.clear();this.columns.set(key,c);return c;
 }
 sitesFor(gx,gz){const key=gx+','+gz;if(this.sites.has(key))return this.sites.get(key);const w=this.world,anchorX=gx*256+64+Math.floor(hash(gx,gz,w.seed+371)*128),anchorZ=gz*256+64+Math.floor(hash(gx,gz,w.seed+739)*128),initial=this.column(anchorX,anchorZ);let chosen=null;
  // Shelters and fossils belong on natural banks, with enough dry ground around their entrances.
  for(let dx=-32;dx<=32;dx+=8)for(let dz=-32;dz<=32;dz+=8){const x=anchorX+dx,z=anchorZ+dz,c=this.column(x,z);if(c.h<29||c.index!==initial.index)continue;const ring=[[12,0],[-12,0],[0,12],[0,-12],[8,8],[-8,8],[8,-8],[-8,-8]].map(([a,b])=>this.column(x+a,z+b).h),dry=ring.filter(h=>h>=27).length,score=dry*8-Math.abs(c.h-31)*2-Math.hypot(dx,dz)*.12;if(dry>=6&&(!chosen||score>chosen.score))chosen={x,z,c,score};}
  if(!chosen){this.sites.set(key,[]);return[];}const{x,z,c}=chosen,type=['bastion','camp','shrine','bastion','fossil'][c.index],radius=type==='bastion'?22:type==='fossil'?16:14;
  const list=Math.hypot(x-FORTRESS.x,z)<125||protectedArea(w,x,z,radius+4)?[]:[{id:'nether-'+type+'-'+key,kind:type,name:{bastion:'Broken Gold Bastion',camp:'Crimson Forager Camp',shrine:'Warped Waystone',fossil:'Ancient Ribcage'}[type],x,y:c.h+1,z,radius,biome:c.biome}];this.sites.set(key,list);return list;
 }
 nearLandmarks(x,z,range=240){const list=[{id:'nether-citadel',kind:'citadel',name:'Ashen Citadel',x:FORTRESS.x,y:FORTRESS.y,z:0,radius:66,biome:'Ember Wastes'}],r=Math.ceil(range/256),gx=Math.floor(x/256),gz=Math.floor(z/256);for(let dx=-r;dx<=r;dx++)for(let dz=-r;dz<=r;dz++)list.push(...this.sitesFor(gx+dx,gz+dz));return list.filter(l=>Math.hypot(l.x-x,l.z-z)<range+l.radius);}
 generate(cx,cz,data){const w=this.world,ox=cx*16,oz=cz*16;
  const put=(x,y,z,id)=>{const X=x-ox,Z=z-oz;if(X>=0&&X<16&&Z>=0&&Z<16&&y>=0&&y<96){const at=X+Z*16+y*256;if([B.CRIMSON_WART,B.WARPED_WART,B.SHROOMLIGHT].includes(id)&&[B.CRIMSON_STEM,B.WARPED_STEM].includes(data[at]))return;data[at]=id;const key=[x,y,z].join(',');if(id===B.SHROOMLIGHT||id===B.WORK_LAMP||id===B.LANTERN)w.lights.set(key,{x,y,z,id});else w.lights.delete(key);}};
  const box=(x1,y1,z1,x2,y2,z2,id)=>{for(let x=Math.max(ox,x1);x<=Math.min(ox+15,x2);x++)for(let z=Math.max(oz,z1);z<=Math.min(oz+15,z2);z++)for(let y=Math.max(0,y1);y<=Math.min(95,y2);y++)put(x,y,z,id);};
  for(let x=ox;x<ox+16;x++)for(let z=oz;z<oz+16;z++){const c=this.column(x,z);for(let y=0;y<96;y++){let id=y===0||y===95?B.BEDROCK:y<=c.h||y>=c.ceiling?B.NETHERRACK:y<27?B.LAVA:0;if(y<=c.h&&y>c.h-2&&c.h>=26)id=c.top;if(id)put(x,y,z,id);}if(w.noise(x*.10-8,z*.10+21)>.56&&hash(Math.floor(x/2),Math.floor(z/2),w.seed+61)>.7){put(x,c.ceiling-1,z,B.SHROOMLIGHT);if((x+z)%3===0)put(x,c.ceiling-2,z,B.SHROOMLIGHT);}}
  // Feature origins are sampled outside the chunk and clipped only by put(), so crowns and ribs cross seams intact.
  for(let x=ox-5;x<ox+21;x++)for(let z=oz-5;z<oz+21;z++){const c=this.column(x,z),r=hash(x,z,w.seed+293);if(c.h<27||Math.hypot(x,z)<12||Math.abs(x-FORTRESS.x)<74&&Math.abs(z)<42||protectedArea(w,x,z,6))continue;
   if([1,2].includes(c.index)&&r<.012){const tall=5+Math.floor(hash(x,z,w.seed+841)*5),wart=c.index===1?B.CRIMSON_WART:B.WARPED_WART,stem=c.index===1?B.CRIMSON_STEM:B.WARPED_STEM,rad=tall>7?3:2;
    for(let dx=-rad;dx<=rad;dx++)for(let dz=-rad;dz<=rad;dz++)for(let dy=tall-1;dy<=tall+1;dy++){if(Math.abs(dx)+Math.abs(dz)>rad+1+(dy===tall?1:0))continue;put(x+dx,c.h+dy,z+dz,dy===tall-1&&hash(x+dx,z+dz,w.seed+99)>.78?B.SHROOMLIGHT:wart);}for(let dy=1;dy<tall;dy++)put(x,c.h+dy,z,stem);
   }else if([1,2].includes(c.index)&&r<.055)put(x,c.h+1,z,c.index===1?B.CRIMSON_FUNGUS:B.WARPED_FUNGUS);
   else if(c.index===3&&r<.018){const height=3+Math.floor(hash(x,z,w.seed+388)*13);for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)for(let y=1;y<=height-(Math.abs(dx)+Math.abs(dz))*2;y++)put(x+dx,c.h+y,z+dz,B.BASALT);}
   else if(c.index===4&&r<.0013){for(let dx=-5;dx<=5;dx++){const h=Math.round(Math.sqrt(Math.max(0,25-dx*dx))*.8);put(x+dx,c.h+1+h,z,B.WHITE_CONCRETE);put(x+dx,c.h+1+h,z+1,B.WHITE_CONCRETE);}}
  }
  // Arrival remains at the same coordinates with the same portal and clear landing.
  box(-6,31,-6,6,34,6,B.NETHERRACK);box(-5,35,-5,5,40,5,0);box(-2,35,0,1,35,0,B.OBSIDIAN);box(-2,39,0,1,39,0,B.OBSIDIAN);box(-2,36,0,-2,38,0,B.OBSIDIAN);box(1,36,0,1,38,0,B.OBSIDIAN);box(-1,36,0,0,38,0,B.NETHER_PORTAL);
  if(!protectedArea(w,FORTRESS.x,0,78))this.citadel(put,box);else this.legacyFortress(box,put);
  for(const l of this.nearLandmarks(ox+8,oz+8,90)){if(l.kind==='citadel'||Math.abs(l.x-ox-8)>l.radius+8||Math.abs(l.z-oz-8)>l.radius+8)continue;if(!w.landmarks.some(q=>q.id===l.id))w.landmarks.push(l);this.structure(l,put,box);}
 }
 legacyFortress(box,put){const f=FORTRESS;box(f.x-24,f.y-3,-3,f.x+24,f.y-1,3,B.NETHER_BRICKS);box(f.x-4,f.y-3,-19,f.x+4,f.y-1,19,B.NETHER_BRICKS);for(const x of[f.x-18,f.x,f.x+18])for(const z of[-12,12]){box(x-5,f.y-3,z-5,x+5,f.y-1,z+5,B.NETHER_BRICKS);for(const dx of[-5,5])for(const dz of[-5,5])box(x+dx,f.y,z+dz,x+dx,f.y+7,z+dz,B.NETHER_BRICKS);box(x-5,f.y+8,z-5,x+5,f.y+8,z+5,B.NETHER_BRICKS);put(x,f.y,z,B.WORK_LAMP);put(x+2,f.y,z,B.CHEST);}}
 citadel(put,box){const f=FORTRESS,brick=B.NETHER_BRICKS,trim=B.BLACKSTONE_BRICKS;
  // Raised causeway, braced piers, railings, and arches lead from the arrival bank.
  for(let x=6;x<=f.x+46;x++){const y=x<24?34+Math.min(3,Math.floor((x-6)/6)):37;box(x,y-1,-3,x,y,3,brick);if(x%6!==0){put(x,y+1,-3,trim);put(x,y+1,3,trim);}if(x%10===0){box(x,24,-3,x,y, -3,trim);box(x,24,3,x,y,3,trim);put(x,y+2,-3,B.SHROOMLIGHT);put(x,y+2,3,B.SHROOMLIGHT);}}
  box(f.x-5,35,-31,f.x+5,37,31,brick);
  for(const x of[f.x-18,f.x,f.x+18])for(const z of[-12,12]){
   const tall=x===f.x?15:10;box(x-5,34,z-5,x+5,37,z+5,brick);box(x-4,38,z-4,x+4,38+tall,z+4,0);
   for(let y=38;y<=38+tall;y++)for(let dx=-5;dx<=5;dx++)for(let dz=-5;dz<=5;dz++){if(Math.abs(dx)!==5&&Math.abs(dz)!==5)continue;const door=y<42&&(Math.abs(dx)<2||Math.abs(dz)<2);const window=y>=43&&y<=45&&(Math.abs(dx)<2||Math.abs(dz)<2);if(!door&&!window)put(x+dx,y,z+dz,y%5===2?trim:brick);}
   box(x-6,38+tall,z-6,x+6,38+tall,z+6,trim);for(let d=-6;d<=6;d+=2){put(x+d,39+tall,z-6,brick);put(x+d,39+tall,z+6,brick);put(x-6,39+tall,z+d,brick);put(x+6,39+tall,z+d,brick);}
   // Accessible ladder, attached to the back wall, exits onto the battlement.
   for(let y=38;y<=39+tall;y++){put(x+3,y,z+4,B.LADDER);const k=[x+3,y,z+4].join(',');if(!this.world.edits.has(k))this.world.states.set(k,{rotation:2});}put(x+3,38+tall,z+4,0);
   put(x,38,z,B.SHROOMLIGHT);put(x+2,38,z,B.CHEST);
   for(const sign of[-1,1])box(x-1,37,z+Math.min(sign*6,sign*8),x+1,37,z+Math.max(sign*6,sign*8),brick);
  }
  // A sunken treasury beneath the eastern hall is reached by a broad stair.
  const tx=f.x+37;box(tx-9,29,-10,tx+9,37,10,trim);box(tx-7,31,-8,tx+7,36,8,0);box(tx-7,30,-8,tx+7,30,8,brick);
  for(let i=0;i<7;i++){box(tx-7+i,31+i,-1,tx-7+i,31+i,1,brick);box(tx-7+i,32+i,-1,tx-7+i,40+i,1,0);}
  put(tx+5,31,5,B.CHEST);put(tx,31,-6,B.GOLD_BLOCK);put(tx,32,-6,B.GOLD_BLOCK);for(const z of[-7,7])put(tx+5,34,z,B.SHROOMLIGHT);
  for(const z of[-28,28]){box(f.x-3,37,z-3,f.x+3,43,z+3,trim);box(f.x-2,38,z-2,f.x+2,44,z+2,0);box(f.x-1,38,z-3,f.x+1,40,z+3,0);put(f.x,44,z,B.SHROOMLIGHT);}
 }
 structure(l,put,box){const {x,y,z}=l,w=this.world,p=(dx,dy,dz,id)=>put(x+dx,y+dy,z+dz,id),fill=(a,b,c,d,e,f,id)=>box(x+a,y+b,z+c,x+d,y+e,z+f,id),stone=B.BLACKSTONE_BRICKS;
  const chest=(dx,dy,dz)=>p(dx,dy,dz,B.CHEST);
  if(l.kind==='bastion'){
   fill(-12,-5,-12,12,-1,12,stone);fill(-10,0,-10,10,8,10,0);
   for(const side of[-1,1]){fill(side===-1?-12:10,0,-12,side===-1?-10:12,9,12,stone);fill(-12,0,side===-1?-12:10,12,7,side===-1?-10:12,stone);}
   for(const side of[-1,1])for(const d of[-7,0,7]){fill(d-1,3,side*12,d+1,5,side*12,0);fill(side*12,3,d-1,side*12,5,d+1,0);p(d,2,side*12,B.BASALT);p(side*12,2,d,B.BASALT);}
   for(const side of[-1,1]){fill(-12,6,side*12,12,6,side*12,B.NETHER_BRICKS);fill(side*12,7,-12,side*12,7,12,B.NETHER_BRICKS);}for(const dx of[-4,4]){fill(dx,0,-13,dx,5,-13,B.BASALT);p(dx,5,-14,B.SHROOMLIGHT);}
   fill(-2,0,-12,2,3,-9,0);fill(-1,4,-12,1,4,-9,0);fill(8,4,7,12,10,12,0);
   for(let i=0;i<9;i++){fill(-8+i,i,-7,-8+i,i,-5,stone);fill(-8+i,i+1,-7,-8+i,12,-5,0);}fill(0,8,-8,9,8,-4,stone);chest(7,9,-6);chest(-7,0,6);
   for(const dx of[-6,0,6])for(const dz of[-6,6]){p(dx,0,dz,B.SHROOMLIGHT);if(dx===0)p(dx,1,dz,B.GOLD_BLOCK);}for(const dx of[-12,12])for(const dz of[-12,12])fill(dx-1,8,dz-1,dx+1,13,dz+1,stone);
  }else if(l.kind==='shrine'){
   fill(-7,-2,-7,7,-1,7,stone);fill(-5,0,-5,5,8,5,0);for(const dx of[-5,5])for(const dz of[-5,5]){fill(dx,0,dz,dx,6,dz,B.WARPED_STEM);p(dx,7,dz,B.SHROOMLIGHT);}fill(-5,6,-5,5,6,-5,stone);fill(-5,6,5,5,6,5,stone);fill(-5,6,-5,-5,6,5,stone);fill(5,6,-5,5,6,5,stone);fill(-2,0,-1,2,0,1,B.WARPED_WART);p(0,1,0,B.SHROOMLIGHT);chest(0,0,-4);for(const dx of[-8,8])for(const dz of[-8,8])p(dx,0,dz,B.WARPED_FUNGUS);
  }else if(l.kind==='camp'){
   fill(-6,-3,-6,6,-1,6,B.CRIMSON_STEM);fill(-5,0,-5,5,6,5,0);for(const dx of[-5,5])for(const dz of[-5,5])fill(dx,0,dz,dx,5,dz,B.CRIMSON_STEM);fill(-6,5,-6,6,5,6,B.CRIMSON_WART);for(const dx of[-4,4])p(dx,4,0,B.SHROOMLIGHT);chest(3,0,3);p(-3,0,3,B.CRAFT);p(-4,0,3,B.FURNACE);fill(-1,-1,-8,1,-1,-6,B.CRIMSON_STEM);
  }else{
   fill(-8,-3,-12,8,-1,12,B.SOUL_SOIL);fill(-7,0,-11,7,8,11,0);for(let dz=-9;dz<=9;dz++){p(0,0,dz,B.WHITE_CONCRETE);if(dz%3===0)for(const sign of[-1,1])for(let k=1;k<=6;k++)p(sign*k,Math.round(Math.sin(k/6*Math.PI)*5),dz,B.WHITE_CONCRETE);}fill(-2,0,9,2,3,12,B.WHITE_CONCRETE);fill(-1,1,10,1,2,12,0);chest(0,1,11);p(-3,0,-10,B.SHROOMLIGHT);
  }
  // Walkable access terraces meet the unchanged natural floor on all four sides.
  const r=l.kind==='bastion'?13:l.kind==='fossil'?13:8;
  for(let d=0;d<6;d++)for(const [dx,dz]of[[0,-1],[0,1],[-1,0],[1,0]]){const X=x+dx*(r+d),Z=z+dz*(r+d),ground=this.column(X,Z).h+1,level=Math.max(ground,y-d);for(let side=-1;side<=1;side++){const xx=X+dz*side,zz=Z+dx*side;box(xx,Math.max(25,ground-2),zz,xx,level-1,zz,stone);box(xx,level,zz,xx,level+2,zz,0);}}
 }
}
