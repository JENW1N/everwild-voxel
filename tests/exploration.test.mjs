import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {World} from '../dist/world.js';
import {B,BLOCKS} from '../dist/blocks.js';
import {explorationProtection,protectedArea} from '../dist/exploration.js';
import {recordExploration} from '../dist/exploration-journal.js';

const modern={revision:1,protected:{overworld:[],nether:[]}},old={revision:0};
const world=(generator=4,exploration=modern)=>new World(873204,generator,{online:true,exploration});
const baseline=JSON.parse(readFileSync(new URL('./exploration-baseline.json',import.meta.url)));
test('legacy generation and unaffected realms match the pre-update baseline',()=>{
 for(const config of [old,modern]){const worlds=new Map();for(const c of baseline.chunks){if(config===modern&&c.generator<5)continue;if(!worlds.has(c.generator))worlds.set(c.generator,new World(baseline.seed,c.generator,{online:true,count:2,round:0,exploration:config}));assert.equal(createHash('sha256').update(worlds.get(c.generator).chunk(c.cx,c.cz).data).digest('hex'),c.hash);}}
 assert.equal(B.BASALT,95);assert.ok(BLOCKS.every((b,i)=>b.id===i));
});
test('protection spans negative boundaries and saved return anchors',()=>{
 const config=explorationProtection([{dimension:'nether',x:-.5,z:0,spawn:{x:900,z:1200},netherReturn:{x:-500,z:700}}]);
 for(const[x,z]of[[-20,0],[19,0],[-1,-19]])assert.ok(protectedArea(world(4,config),x,z));
 assert.ok(protectedArea(world(3,config),900,1200));assert.ok(protectedArea(world(3,config),-500,700));
 const a=world(4,config),b=world(4,old);for(let x=-4;x<4;x++)for(let z=-4;z<4;z++)assert.deepEqual(a.chunk(x,z).data,b.chunk(x,z).data);
});
test('all new biome regions are reachable without changing underlying heights',()=>{
 for(const generator of [3,4]){const a=world(generator),b=world(generator,old),seen=new Set();for(let x=-1200;x<1200;x+=24)for(let z=-1200;z<1200;z+=24){seen.add(a.biome(x,z));if(generator===3)assert.equal(a.height(x,z),b.height(x,z));}for(const biome of generator===4?['Ember Wastes','Crimson Groves','Warped Hollows','Basalt Deltas','Soul Dunes']:['Flower Meadow','Autumn Woodland','Sandstone Barrens'])assert.ok(seen.has(biome),biome);}
});
test('new Nether templates contain accessible-height treasure and stay deterministic across chunk order',()=>{
 const a=world(),landmarks=a.terrain.nearLandmarks(0,0,1600),examples=['camp','bastion','shrine','fossil'].map(kind=>landmarks.find(l=>l.kind===kind));assert.ok(examples.every(Boolean));
 for(const l of examples){const coords=[];for(let x=Math.floor((l.x-24)/16);x<=Math.floor((l.x+24)/16);x++)for(let z=Math.floor((l.z-24)/16);z<=Math.floor((l.z+24)/16);z++)coords.push([x,z]);const b=world();for(const c of [...coords].reverse())b.chunk(...c);let chests=0;for(const c of coords){const data=a.chunk(...c).data;assert.deepEqual(data,b.chunk(...c).data);for(let i=0;i<data.length;i++)if(data[i]===B.CHEST){chests++;const y=Math.floor(i/256);assert.ok(y>=l.y&&y<=l.y+10);assert.equal(data[i+256],B.AIR);}}assert.ok(chests,l.kind);}
});
test('mined air and player construction override newly generated structures',()=>{
 const a=world(),l=a.terrain.nearLandmarks(0,0,1600).find(l=>l.kind==='camp'),x=l.x+3,y=l.y,z=l.z+3;a.set(x,y,z,B.AIR);a.set(x+1,y,z,B.GLASS);a.chunks.clear();assert.equal(a.get(x,y,z),B.AIR);assert.equal(a.get(x+1,y,z),B.GLASS);
});
test('discovery requires a living player nearby and deduplicates repeated visits',()=>{
 const w=world(),l=w.terrain.nearLandmarks(0,0,1600).find(l=>l.kind==='camp'),p={alive:true,dimension:'nether',x:l.x,y:l.y,z:l.z};recordExploration(p,w,1);recordExploration(p,w,2);assert.equal(p.journal.places.filter(q=>q.id===l.id).length,1);const dead={...p,alive:false,journal:undefined};recordExploration(dead,w,3);assert.equal(dead.journal,undefined);const high={...p,y:l.y+30,journal:undefined};recordExploration(high,w,3);assert.equal(high.journal.places.length,0);
});
