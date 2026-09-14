export const B={AIR:0,GRASS:1,DIRT:2,STONE:3,SAND:4,LOG:5,LEAVES:6,PLANKS:7,COBBLE:8,WATER:9,GLASS:10,BRICK:11,COAL:12,IRON:13,GOLD:14,DIAMOND:15,BEDROCK:16,SNOW:17,PINE_LOG:18,PINE_LEAVES:19,BIRCH_LOG:20,BIRCH_LEAVES:21,CRAFT:22,FURNACE:23,CHEST:24,TORCH:25,GRAVEL:26,TALL_GRASS:27,FLOWER:28,RED_FLOWER:29,SANDSTONE:30,OBSIDIAN:31,FARMLAND:32,WHEAT:33,HAY:34,WOOL:35,BRICKS:36,LAVA:37,BOOKSHELF:38,TNT:39,WORK_LAMP:40,MAPLE_LOG:41,MAPLE_LEAVES:42,ICE:43,CACTUS:44,PINE_PLANKS:45,BED:46,DOOR:47,DOOR_TOP:48,DOOR_OPEN:49,DOOR_TOP_OPEN:50,FENCE:51,SLAB:52,BED_HEAD:53};
const d=(id,name,tex,extra={})=>({id,name,tex,solid:true,hardness:1,stack:64,...extra});
export const BLOCKS=[
 d(0,'Air','',{solid:false,transparent:true,hardness:0}),d(1,'Grass block','grass_side',{top:'grass_top',bottom:'dirt',tool:'shovel',hardness:.7,drop:2}),d(2,'Dirt','dirt',{tool:'shovel',hardness:.55}),d(3,'Stone','stone_generic',{tool:'pickaxe',hardness:1.5,drop:8}),d(4,'Sand','sand_ugly_2',{tool:'shovel',hardness:.5,falling:true}),d(5,'Oak log','oak_log_side',{top:'oak_log_top',bottom:'oak_log_top',tool:'axe',hardness:2}),d(6,'Oak leaves','oak_leaves',{transparent:true,hardness:.25}),d(7,'Oak planks','oak_planks',{tool:'axe',hardness:1.5}),d(8,'Cobblestone','cobblestone',{tool:'pickaxe',hardness:2}),d(9,'Water','water',{transparent:true,solid:false,liquid:true,hardness:Infinity}),d(10,'Glass','glass',{transparent:true,hardness:.35}),d(11,'Stone bricks','cobblestone_bricks',{tool:'pickaxe',hardness:2.2}),d(12,'Coal ore','coal_ore',{tool:'pickaxe',hardness:3,drop:'coal'}),d(13,'Iron ore','iron_ore',{tool:'pickaxe',hardness:3.4,tier:1,drop:'raw_iron'}),d(14,'Gold ore','gold_ore',{tool:'pickaxe',hardness:3.8,tier:2,drop:'raw_gold'}),d(15,'Diamond ore','diamond_ore',{tool:'pickaxe',hardness:4,tier:2,drop:'diamond'}),d(16,'Bedrock','basalt',{hardness:Infinity}),d(17,'Snow','snow',{tool:'shovel',hardness:.3}),d(18,'Spruce log','pine_log_side',{top:'pine_log_top',bottom:'pine_log_top',tool:'axe',hardness:2}),d(19,'Spruce leaves','pine_leaves',{transparent:true,hardness:.25}),d(20,'Birch log','beech_log_side',{top:'beech_log_top',bottom:'beech_log_top',tool:'axe',hardness:2}),d(21,'Birch leaves','beech_leaves',{transparent:true,hardness:.25}),d(22,'Crafting table','craft_side',{top:'craft_top',bottom:'oak_planks',tool:'axe',hardness:1.8,interact:'craft'}),d(23,'Furnace','furnace_side',{front:'furnace_front',top:'furnace_top',tool:'pickaxe',hardness:3,interact:'furnace'}),d(24,'Chest','chest_side',{front:'chest_front',top:'chest_top',tool:'axe',hardness:1.5,interact:'chest'}),d(25,'Torch','torch',{solid:false,transparent:true,shape:'torch',hardness:0,light:1}),d(26,'Gravel','gravel',{tool:'shovel',hardness:.6,falling:true}),d(27,'Tall grass','plants/grass_tall',{solid:false,transparent:true,shape:'cross',hardness:0,drop:'seed'}),d(28,'Wildflower','plants/aster',{solid:false,transparent:true,shape:'cross',hardness:0}),d(29,'Poppy','plants/poppy',{solid:false,transparent:true,shape:'cross',hardness:0}),d(30,'Sandstone','sandstone',{tool:'pickaxe',hardness:1.6}),d(31,'Obsidian','obsidian',{tool:'pickaxe',hardness:9,tier:3}),d(32,'Farmland','dirt',{height:.9375,top:'farmland',bottom:'dirt',tool:'shovel',hardness:.5}),d(33,'Wheat','wheat',{solid:false,transparent:true,shape:'cross',hardness:0,drop:'wheat'}),d(34,'Hay bale','hay_side',{top:'hay_top',bottom:'hay_top',hardness:.5}),d(35,'White wool','wool',{hardness:.8}),d(36,'Clay bricks','mud_bricks',{tool:'pickaxe',hardness:2}),d(37,'Lava','lava',{transparent:true,solid:false,liquid:true,light:1,hardness:Infinity}),d(38,'Bookshelf','bookshelf',{top:'oak_planks',bottom:'oak_planks',tool:'axe',hardness:1.5}),d(39,'TNT','tnt_side',{top:'tnt_top',hardness:.2}),d(40,'Glowstone','glowstone',{light:1,hardness:.4}),d(41,'Maple log','maple_log_side',{top:'maple_log_top',bottom:'maple_log_top',tool:'axe',hardness:2}),d(42,'Maple leaves','maple_leaves',{transparent:true,hardness:.25}),d(43,'Ice','ice_glacier',{transparent:true,hardness:.5}),d(44,'Cactus','cactus',{hardness:.5}),d(45,'Spruce planks','pine_planks',{tool:'axe',hardness:1.5}),d(46,'Bed','bed_side',{top:'bed_top',bottom:'oak_planks',shape:'bed',height:.55,tool:'axe',hardness:.6,interact:'bed',drop:'bed',hidden:true}),d(47,'Oak door','door_lower',{shape:'door',tool:'axe',hardness:1.4,interact:'door'}),d(48,'Oak door','door_upper',{shape:'door',tool:'axe',hardness:1.4,interact:'door',drop:47,hidden:true}),d(49,'Oak door','door_lower',{shape:'doorOpen',solid:true,tool:'axe',hardness:1.4,interact:'door',drop:47,hidden:true}),d(50,'Oak door','door_upper',{shape:'doorOpen',solid:true,tool:'axe',hardness:1.4,interact:'door',drop:47,hidden:true}),d(51,'Oak fence','oak_planks',{shape:'fence',tool:'axe',hardness:1.2}),d(52,'Oak slab','oak_planks',{height:.5,shape:'slab',tool:'axe',hardness:1}),d(53,'Bed','bed_side',{top:'bed_head',bottom:'oak_planks',shape:'bed',height:.55,tool:'axe',hardness:.6,interact:'bed',drop:'bed',hidden:true})
];
Object.assign(B,{OAK_STAIRS:54,TRAPDOOR:55,TRAPDOOR_OPEN:56,LADDER:57,SAPLING:58,STONE_SLAB:59,STONE_STAIRS:60,BRICK_STAIRS:61,REDSTONE_ORE:62,REDSTONE_WIRE:63,REDSTONE_LAMP:64,LEVER:65,POWERED_WIRE:66,LIT_LAMP:67,IRON_BLOCK:68,GOLD_BLOCK:69,DIAMOND_BLOCK:70,GLASS_PANE:71,PUMPKIN:72,MELON:73,SNOW_BLOCK:74,RED_WOOL:75,BLUE_WOOL:76,YELLOW_WOOL:77,GREEN_WOOL:78,BLACK_WOOL:79,WHITE_CONCRETE:80,MOSSY_COBBLE:81,VINES:82});
BLOCKS.push(
 d(54,'Oak stairs','oak_planks',{shape:'stairs',tool:'axe',hardness:2}),
 d(55,'Oak trapdoor','trapdoor',{shape:'trapdoor',tool:'axe',hardness:3,interact:'trapdoor'}),
 d(56,'Oak trapdoor','trapdoor',{shape:'trapdoorOpen',tool:'axe',hardness:3,interact:'trapdoor',drop:55,hidden:true}),
 d(57,'Ladder','ladder',{shape:'ladder',transparent:true,solid:false,hardness:.4,tool:'axe',climb:true}),
 d(58,'Oak sapling','sapling',{shape:'cross',transparent:true,solid:false,hardness:0}),
 d(59,'Stone slab','stone_generic',{shape:'slab',height:.5,tool:'pickaxe',hardness:2}),
 d(60,'Stone stairs','stone_generic',{shape:'stairs',tool:'pickaxe',hardness:2}),
 d(61,'Stone brick stairs','cobblestone_bricks',{shape:'stairs',tool:'pickaxe',hardness:2}),
 d(62,'Redstone ore','redstone_ore',{tool:'pickaxe',tier:2,hardness:3,drop:'redstone'}),
 d(63,'Redstone dust','redstone_wire',{shape:'wire',solid:false,transparent:true,hardness:0,drop:'redstone',hidden:true}),
 d(64,'Redstone lamp','redstone_lamp',{hardness:.3}),
 d(65,'Lever','lever',{shape:'lever',solid:false,hardness:.5,interact:'lever'}),
 d(66,'Redstone dust','redstone_wire_on',{shape:'wire',solid:false,transparent:true,hardness:0,drop:'redstone',hidden:true}),
 d(67,'Redstone lamp','redstone_lamp_on',{hardness:.3,light:1,drop:64,hidden:true}),
 d(68,'Block of iron','iron_block',{tool:'pickaxe',tier:1,hardness:5}),
 d(69,'Block of gold','gold_block',{tool:'pickaxe',tier:2,hardness:3}),
 d(70,'Block of diamond','diamond_block',{tool:'pickaxe',tier:2,hardness:5}),
 d(71,'Glass pane','glass',{shape:'pane',transparent:true,hardness:.3}),
 d(72,'Pumpkin','pumpkin_side',{top:'pumpkin_top',front:'pumpkin_front',tool:'axe',hardness:1}),
 d(73,'Melon','melon_side',{top:'melon_top',hardness:1,tool:'axe',drop:'melon_slice'}),
 d(74,'Snow block','snow',{tool:'shovel',hardness:.2}),
 d(75,'Red wool','red_wool',{hardness:.8}),d(76,'Blue wool','blue_wool',{hardness:.8}),d(77,'Yellow wool','yellow_wool',{hardness:.8}),d(78,'Green wool','green_wool',{hardness:.8}),d(79,'Black wool','black_wool',{hardness:.8}),
 d(80,'White concrete','white_concrete',{tool:'pickaxe',hardness:1.8}),d(81,'Mossy cobblestone','mossy_cobble',{tool:'pickaxe',hardness:2}),
 d(82,'Vines','vines',{shape:'ladder',transparent:true,solid:false,hardness:.2,climb:true})
);
Object.assign(B,{BIRCH_PLANKS:83,BIRCH_STAIRS:84,SPRUCE_STAIRS:85,BIRCH_SLAB:86,SPRUCE_SLAB:87,FENCE_GATE:88,FENCE_GATE_OPEN:89,CARROTS:90});
BLOCKS.push(
 d(83,'Birch planks','birch_planks',{tool:'axe',hardness:2}),
 d(84,'Birch stairs','birch_planks',{shape:'stairs',tool:'axe',hardness:2}),
 d(85,'Spruce stairs','pine_planks',{shape:'stairs',tool:'axe',hardness:2}),
 d(86,'Birch slab','birch_planks',{shape:'slab',height:.5,tool:'axe',hardness:2}),
 d(87,'Spruce slab','pine_planks',{shape:'slab',height:.5,tool:'axe',hardness:2}),
 d(88,'Oak fence gate','oak_planks',{shape:'gate',interact:'gate',tool:'axe',hardness:2}),
 d(89,'Oak fence gate','oak_planks',{shape:'gateOpen',interact:'gate',tool:'axe',hardness:2,drop:88,hidden:true}),
 d(90,'Carrots','carrot_stage_3',{shape:'cross',solid:false,transparent:true,hardness:0,drop:'carrot',hidden:true})
);
Object.assign(B,{SEAGRASS:91,KELP:92,CORAL_BLOCK:93,CORAL_BLUE:94,BASALT:95,FOSSIL:96,FERN:97,LANTERN:98});
BLOCKS.push(
 d(91,'Seagrass','seagrass',{shape:'cross',solid:false,transparent:true,waterlogged:true,hardness:0}),
 d(92,'Kelp','kelp',{shape:'cross',solid:false,transparent:true,waterlogged:true,hardness:0}),
 d(93,'Rose coral','brain_coral_block',{hardness:1,tool:'pickaxe'}),
 d(94,'Blue coral','tube_coral',{shape:'cross',solid:false,transparent:true,waterlogged:true,hardness:0}),
 d(95,'Basalt','basalt_side',{top:'basalt_top',bottom:'basalt_top',hardness:2,tool:'pickaxe'}),
 d(96,'Fossil bone','bone_block_side',{top:'bone_block_top',bottom:'bone_block_top',hardness:2,tool:'pickaxe',drop:'bone'}),
 d(97,'Fern','fern',{shape:'cross',solid:false,transparent:true,hardness:0,tint:0x77c563}),
 d(98,'Lantern','lantern_item',{shape:'cross',solid:false,transparent:true,hardness:.5,light:1})
);
Object.assign(B,{NETHERRACK:99,NETHER_BRICKS:100,SOUL_SAND:101,END_STONE:102,NETHER_PORTAL:103,END_FRAME:104,END_FRAME_EYE:105,END_PORTAL:106,DRAGON_EGG:107});
BLOCKS.push(
 d(99,'Netherrack','netherrack',{hardness:.4,tool:'pickaxe'}),
 d(100,'Nether bricks','nether_bricks',{hardness:2,tool:'pickaxe'}),
 d(101,'Soul sand','soul_sand',{hardness:.5,tool:'shovel'}),
 d(102,'End stone','end_stone',{hardness:3,tool:'pickaxe'}),
 d(103,'Nether portal','nether_portal',{solid:false,transparent:true,light:.7,hardness:Infinity,hidden:true}),
 d(104,'End portal frame','end_portal_frame_side',{top:'end_portal_frame_top',height:.8125,hardness:Infinity,interact:'end_frame',hidden:true}),
 d(105,'End portal frame with Eye','end_portal_frame_side',{top:'end_frame_filled',height:.8125,hardness:Infinity,interact:'end_frame',hidden:true}),
 d(106,'End portal','end_portal',{height:.08,solid:false,transparent:true,light:.7,hardness:Infinity,hidden:true}),
 d(107,'Dragon egg','dragon_egg',{hardness:3,shape:'egg',tool:'pickaxe'})
);
Object.assign(B,{CRIMSON_NYLIUM:108,WARPED_NYLIUM:109,CRIMSON_STEM:110,WARPED_STEM:111,CRIMSON_WART:112,WARPED_WART:113,SHROOMLIGHT:114,BLACKSTONE:115,BLACKSTONE_BRICKS:116,SOUL_SOIL:117,CRIMSON_FUNGUS:118,WARPED_FUNGUS:119});
BLOCKS.push(
 d(108,'Crimson nylium','netherrack',{top:'crimson_nylium',hardness:.5,tool:'shovel'}),
 d(109,'Warped nylium','netherrack',{top:'warped_nylium',hardness:.5,tool:'shovel'}),
 d(110,'Crimson stem','crimson_stem',{hardness:2,tool:'axe'}),
 d(111,'Warped stem','warped_stem',{hardness:2,tool:'axe'}),
 d(112,'Crimson wart block','nether_wart_block',{hardness:.7,tool:'hoe'}),
 d(113,'Warped wart block','warped_wart_block',{hardness:.7,tool:'hoe'}),
 d(114,'Shroomlight','shroomlight',{hardness:.4,light:1}),
 d(115,'Polished blackstone','polished_blackstone',{hardness:1.5,tool:'pickaxe'}),
 d(116,'Blackstone bricks','polished_blackstone_bricks',{hardness:2,tool:'pickaxe'}),
 d(117,'Soul soil','soul_soil',{hardness:.5,tool:'shovel'}),
 d(118,'Crimson fungus','crimson_fungus',{shape:'cross',solid:false,transparent:true,hardness:0}),
 d(119,'Warped fungus','warped_fungus',{shape:'cross',solid:false,transparent:true,hardness:0})
);
export const ITEMS={};
for(const b of BLOCKS) ITEMS[b.id]=b;
for(const [id,name] of Object.entries({stick:'Stick',coal:'Coal',raw_iron:'Raw iron',iron_ingot:'Iron ingot',raw_gold:'Raw gold',gold_ingot:'Gold ingot',diamond:'Diamond',apple:'Apple',bread:'Bread',raw_meat:'Raw porkchop',cooked_meat:'Cooked porkchop',wheat:'Wheat',seed:'Seeds',feather:'Feather',leather:'Leather',string:'String',gunpowder:'Gunpowder',bucket:'Bucket',water_bucket:'Water bucket',bed:'Bed',compass:'Compass'})) ITEMS[id]={id,name,stack:['bed','bucket','water_bucket'].includes(id)?1:64};
for(const [tier,material,durability,speed] of [[0,'wood',59,2],[1,'stone',131,4],[2,'iron',250,6],[3,'diamond',1561,8],[0,'gold',32,12]]) for(const tool of ['pickaxe','axe','shovel','sword','hoe']){const id=material+'_'+tool;ITEMS[id]={id,name:material[0].toUpperCase()+material.slice(1)+' '+tool,stack:1,tool,tier,durability,speed,damage:tool==='sword'?4+tier:tool==='axe'?7+Math.min(2,tier*2):2};}
Object.assign(ITEMS,{boat:{id:'boat',name:'Oak boat',stack:1},raw_fish:{id:'raw_fish',name:'Reef fish',stack:64,food:2,saturation:.5},cooked_fish:{id:'cooked_fish',name:'Cooked fish',stack:64,food:6,saturation:7.2},field_journal:{id:'field_journal',name:'Field journal',stack:1},nautilus_shell:{id:'nautilus_shell',name:'Nautilus shell',stack:64}});
Object.assign(ITEMS.apple,{food:4});Object.assign(ITEMS.bread,{food:5,saturation:6});Object.assign(ITEMS.raw_meat,{food:3});Object.assign(ITEMS.cooked_meat,{food:8});
for(const [id,name,extra]of[
 ['bow','Bow',{stack:1,durability:384,weapon:'bow'}],['arrow','Arrow',{}],['shield','Shield',{stack:1,durability:336,shield:true}],
 ['bone','Bone',{}],['bone_meal','Bone meal',{}],['redstone','Redstone dust',{}],['flint','Flint',{}],['flint_and_steel','Flint and steel',{stack:1,durability:64}],
 ['melon_slice','Melon slice',{food:2,saturation:1.2}],['cooked_chicken','Cooked chicken',{food:6,saturation:7.2}],['raw_chicken','Raw chicken',{food:2,saturation:1.2}],['beef','Raw beef',{food:3,saturation:1.8}],['steak','Steak',{food:8,saturation:12.8}],['mutton','Raw mutton',{food:2,saturation:1.2}],['cooked_mutton','Cooked mutton',{food:6,saturation:9.6}],
 ['carrot','Carrot',{food:3,saturation:3.6}],['shears','Shears',{stack:1,durability:238,tool:'shears',speed:5}],['lava_bucket','Lava bucket',{stack:1}],['rotten_flesh','Rotten flesh',{food:4,saturation:.8,hungerEffect:true}],['charcoal','Charcoal',{}],['snowball','Snowball',{stack:16}],['clay_ball','Clay ball',{}],['clay_brick','Brick',{}]
])ITEMS[id]={id,name,stack:64,...extra};
for(const[material,ingredient,armor,toughness,durability]of[['leather','leather',[1,3,2,1],0,[55,80,75,65]],['iron','iron_ingot',[2,6,5,2],0,[165,240,225,195]],['gold','gold_ingot',[2,5,3,1],0,[77,112,105,91]],['diamond','diamond',[3,8,6,3],2,[363,528,495,429]]])for(const[slot,type]of['helmet','chestplate','leggings','boots'].entries()){const id=material+'_'+type;ITEMS[id]={id,name:material[0].toUpperCase()+material.slice(1)+' '+type,stack:1,equipment:slot,armor:armor[slot],toughness,durability:durability[slot],ingredient};}
Object.assign(ITEMS,{boat:{id:'boat',name:'Oak boat',stack:1},raw_fish:{id:'raw_fish',name:'Reef fish',stack:64,food:2,saturation:.5},cooked_fish:{id:'cooked_fish',name:'Cooked fish',stack:64,food:6,saturation:7.2},field_journal:{id:'field_journal',name:'Field journal',stack:1},nautilus_shell:{id:'nautilus_shell',name:'Nautilus shell',stack:64}});
Object.assign(ITEMS.apple,{saturation:2.4});Object.assign(ITEMS.raw_meat,{saturation:1.8});Object.assign(ITEMS.cooked_meat,{saturation:12.8});
export function boxesFor(id,state={}){
 const b=BLOCKS[id];if(!b)return[];let boxes;
 if(b.shape==='slab')boxes=[[0,state.top?.5:0,0,1,state.top?1:.5,1]];
 else if(b.shape==='stairs')boxes=state.top?[[0,.5,0,1,1,1],[0,0,0,1,.5,.5]]:[[0,0,0,1,.5,1],[0,.5,0,1,1,.5]];
 else if(b.shape==='door'||b.shape==='trapdoorOpen'||b.shape==='ladder')boxes=[[0,0,0,1,1,b.shape==='ladder'?.125:.1875]];
 else if(b.shape==='doorOpen')boxes=[[0,0,0,.1875,1,1]];
 else if(b.shape==='trapdoor')boxes=[[0,state.top?.8125:0,0,1,state.top?1:.1875,1]];
 else if(b.shape==='bed'){const z=id===B.BED?.75:.0625;boxes=state.visual?[[0,.1875,0,1,.5625,1],[.0625,0,z,.25,.1875,z+.1875],[.75,0,z,.9375,.1875,z+.1875]]:[[0,0,0,1,.5625,1]];}
 else if(b.shape==='fence'||b.shape==='pane'){
  const fence=b.shape==='fence',lo=fence?.375:.4375,hi=1-lo,h=fence&&!state.visual?1.5:1;boxes=[[lo,0,lo,hi,h,hi]];
  const links=state.connections??[true,true,true,true];for(let i=0;i<4;i++)if(links[i]){if(fence&&state.visual){for(const y of[.375,.75])boxes.push(i<2?[i===0?.5:0,y,.4375,i===0?1:.5,y+.125,.5625]:[.4375,y,i===2?.5:0,.5625,y+.125,i===2?1:.5]);}else boxes.push(i<2?[i===0?.5:0,0,lo,i===0?1:.5,h,hi]:[lo,0,i===2?.5:0,hi,h,i===2?1:.5]);}
 }
 else if(b.shape==='gate'||b.shape==='gateOpen'){
  if(b.shape==='gate'&&!state.visual)boxes=[[0,0,.375,1,1.5,.625]];
  else {boxes=[[0,.3125,.375,.125,1,.625],[.875,.3125,.375,1,1,.625]];
   for(const y of[.375,.75])if(b.shape==='gate')boxes.push([.125,y,.4375,.875,y+.1875,.5625]);else boxes.push([0,y,.5,.125,y+.1875,1],[.875,y,.5,1,y+.1875,1]);
  }
 }
 else if(b.shape==='wire')boxes=[[0,0,0,1,.0625,1]];
 else if(b.shape==='lever')boxes=state.visual?[[.25,0,.3125,.75,.1875,.6875],[state.on?.55:.3,.1875,.4375,state.on?.675:.425,.6,.5625]]:[[.3,0,.3,.7,.6,.7]];
 else if(b.shape==='torch')boxes=[[.4,0,.4,.6,.8,.6]];
 else if(b.shape==='cross')boxes=[[.1,0,.1,.9,1,.9]];
 else boxes=[[0,0,0,1,b.height||1,1]];
 const r=state.rotation||0;if(!r)return boxes;return boxes.map(box=>{let[x,y,z,X,Y,Z]=box;for(let i=0;i<r;i++)[x,z,X,Z]=[1-Z,x,1-z,X];return[x,y,z,X,Y,Z];});
}
export const solid=id=>BLOCKS[id]?.solid||false;
export const opaque=id=>solid(id)&&!BLOCKS[id].transparent&&!BLOCKS[id].shape&&!BLOCKS[id].height;
export function tileName(id,face=0){let b=BLOCKS[id];return face===2?(b.top||b.tex):face===3?(b.bottom||b.tex):face===5?(b.front||b.tex):b.tex;}

for(const[id,name]of [['ender_pearl','Ender pearl'],['eye_of_ender','Eye of Ender'],['blaze_rod','Blaze rod'],['blaze_powder','Blaze powder']])ITEMS[id]={id,name,stack:64};
