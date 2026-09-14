import{buildCamp}from './tidelands.js?v=14';
import{B}from './blocks.js?v=14';
export function buildSettlement(world){if(world.generator===3)return;if(world.generator===2)return buildCamp(world);
 const put=(x,y,z,id,state=null)=>world.set(x,y,z,id,false,state);
 const clear=(x,z,w,d,y)=>{for(let a=x-1;a<=x+w;a++)for(let b=z-1;b<=z+d;b++){for(let h=y;h<y+10;h++)put(a,h,b,0);for(let h=y-3;h<y;h++)put(a,h,b,B.DIRT);put(a,y-1,b,B.GRASS);}};
 function cabin(x,z,w=7,d=7){const y=world.height(x+Math.floor(w/2),z+Math.floor(d/2))+1;clear(x,z,w,d,y);for(let a=0;a<w;a++)for(let b=0;b<d;b++){put(x+a,y-1,z+b,B.COBBLE);put(x+a,y,z+b,B.PLANKS);if(a===0||a===w-1||b===0||b===d-1){for(let h=1;h<5;h++){const corner=(a===0||a===w-1)&&(b===0||b===d-1);put(x+a,y+h,z+b,corner?B.LOG:B.PLANKS);}if(a>1&&a<w-2){put(x+a,y+2,z+b,B.GLASS);put(x+a,y+3,z+b,B.GLASS);}if(b>1&&b<d-2){put(x+a,y+2,z+b,B.GLASS);put(x+a,y+3,z+b,B.GLASS);}}}const doorX=x+Math.floor(w/2);put(doorX,y+1,z+d-1,B.DOOR);put(doorX,y+2,z+d-1,B.DOOR_TOP);put(doorX,y,z+d,B.PLANKS);for(let r=0;r<Math.ceil(w/2)+1;r++){for(let b=-1;b<=d;b++){put(x-1+r,y+5+r,z+b,B.OAK_STAIRS,{rotation:1});put(x+w-r,y+5+r,z+b,B.OAK_STAIRS,{rotation:3});if(r<Math.ceil(w/2)){for(let a=r;a<w-r;a++)if(b===0||b===d-1)put(x+a,y+5+r,z+b,B.PLANKS);}}}
  put(x+1,y+1,z+d-3,B.BED);put(x+1,y+1,z+d-4,B.BED_HEAD);put(x+1,y+1,z+1,B.CRAFT);put(x+2,y+1,z+1,B.FURNACE,{rotation:2});put(x+w-2,y+1,z+1,B.CHEST,{rotation:2});put(x+1,y+1,z+d-2,B.TORCH);put(x+w-2,y+1,z+d-2,B.BOOKSHELF);put(x+w-2,y+2,z+d-2,B.BOOKSHELF);world.containers[[x+w-2,y+1,z+1].join(',')]=[{id:'apple',count:5},{id:B.TORCH,count:12},{id:'wood_pickaxe',count:1,durability:59},{id:'bread',count:3},{id:'carrot',count:4},{id:B.LOG,count:8}];return{x:x+1,y:y+1,z:z+d+2};}
 const home=cabin(-3,-4,7,7);world.landmarks=[{name:'Greenwood cottage',x:0,z:0}];
 for(const[x,z,w,d]of[[24,0,7,6],[-19,15,6,7],[21,25,8,7]]){cabin(x,z,w,d);world.landmarks.push({name:'Timber cottage',x,z});}
 const fy=world.height(14,5)+1;clear(11,2,7,9,fy);for(let x=11;x<=17;x++)for(let z=2;z<=10;z++){put(x,fy-1,z,x===14?B.WATER:B.FARMLAND);if(x!==14){const crop=x<14?B.WHEAT:B.CARROTS;put(x,fy,z,crop);world.crops.set([x,fy,z].join(","),120);}}for(let x=10;x<=18;x++)for(let z=1;z<=11;z++)if(x===10||x===18||z===1||z===11)put(x,fy-1,z,B.LOG);
 for(let x=3;x<26;x++)for(let z=10;z<=12;z++){const y=world.height(x,z);put(x,y,z,B.GRAVEL);for(let dy=1;dy<11;dy++)put(x,y+dy,z,0);}for(let z=3;z<25;z++)for(let x=7;x<=9;x++){const y=world.height(x,z);put(x,y,z,B.GRAVEL);for(let dy=1;dy<11;dy++)put(x,y+dy,z,0);}
 const wy=world.height(17,18)+1;for(let x=15;x<20;x++)for(let z=16;z<21;z++){put(x,wy-1,z,(x===15||x===19||z===16||z===20)?B.BRICK:B.WATER);}for(const[x,z]of[[15,16],[19,16],[15,20],[19,20]])for(let h=0;h<4;h++)put(x,wy+h,z,B.LOG);for(let x=14;x<21;x++)for(let z=15;z<22;z++)put(x,wy+4,z,B.PLANKS);
 for(const[x,z]of[[7,10],[19,12],[8,23],[-10,14]]){const y=world.height(x,z)+1;put(x,y,z,B.COBBLE);put(x,y+1,z,B.LOG);put(x,y+2,z,B.TORCH);}
 // A shallow opening into the cave network, with supports and exposed coal.
 for(let i=0;i<18;i++){const x=37+i,y=world.height(37,15)-Math.floor(i*.65);for(let dx=0;dx<3;dx++)for(let dy=0;dy<4;dy++)for(let dz=-1;dz<=1;dz++)put(x+dx,y+dy,15+dz,0);put(x,y-1,15,B.COBBLE);if(i%5===0){for(let dy=0;dy<4;dy++){put(x,y+dy,13,B.LOG);put(x,y+dy,17,B.LOG);}for(let dz=13;dz<=17;dz++)put(x,y+3,dz,B.PLANKS);put(x,y+1,14,B.TORCH);}if(i>5&&i%3===0)put(x,y,17,B.COAL);}
 world.landmarks.push({name:'Old mine',x:38,z:15});
 return home;
}
