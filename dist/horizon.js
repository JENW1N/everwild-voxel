import * as THREE from 'three';
import {SEA,hash} from './world.js?v=16';
import {B} from './blocks.js?v=16';

const TILE=64,STEP=2,MAP=64;
export const horizonUniforms={detailMap:{value:null},detailOrigin:{value:new THREE.Vector2()},horizonCenter:{value:new THREE.Vector2()},horizonRange:{value:480},detailRadius:{value:8}};
export const horizonGLSL=`uniform sampler2D detailMap;uniform vec2 detailOrigin,horizonCenter;uniform float horizonRange;
float detailedAt(vec2 p){vec2 uv=(floor(p/16.)-detailOrigin+.5)/64.;if(any(lessThan(uv,vec2(0.)))||any(greaterThanEqual(uv,vec2(1.))))return 0.;return texture2D(detailMap,uv).r;}
float detailCovered(vec2 p){vec2 e=(abs(dFdx(p))+abs(dFdy(p)))*.75+vec2(.004);return min(min(detailedAt(p+e),detailedAt(p-e)),min(detailedAt(p+vec2(e.x,-e.y)),detailedAt(p+vec2(-e.x,e.y))));}`;

function quad(out,a,b,c,d,n,color){const start=out.p.length/3;for(const v of[a,b,c,d]){out.p.push(...v);out.n.push(...n);out.c.push(color.r,color.g,color.b);}out.i.push(start,start+1,start+2,start+2,start+1,start+3);}
function box(out,x,y,z,sx,sy,sz,color){const X=x+sx,Y=y+sy,Z=z+sz;quad(out,[x,Y,Z],[X,Y,Z],[x,Y,z],[X,Y,z],[0,1,0],color);quad(out,[X,y,Z],[X,y,z],[X,Y,Z],[X,Y,z],[1,0,0],color);quad(out,[x,y,z],[x,y,Z],[x,Y,z],[x,Y,Z],[-1,0,0],color);quad(out,[x,y,Z],[X,y,Z],[x,Y,Z],[X,Y,Z],[0,0,1],color);quad(out,[X,y,z],[x,y,z],[X,Y,z],[x,Y,z],[0,0,-1],color);}

// Surface-only silhouettes never generate simulation chunks, loot or entities.
// A small occupancy texture removes them wherever detailed chunk meshes exist.
export class Horizon{
 constructor(world,scene,materials){
  Object.assign(this,{world,scene,materials,tiles:new Map(),queue:[],center:'',maskKey:'',range:480});
  this.data=new Uint8Array(MAP*MAP);this.map=new THREE.DataTexture(this.data,MAP,MAP,THREE.RedFormat);this.map.minFilter=this.map.magFilter=THREE.NearestFilter;this.map.needsUpdate=true;horizonUniforms.detailMap.value=this.map;
  this.material=new THREE.MeshLambertMaterial({vertexColors:true});this.material.onBeforeCompile=shader=>{Object.assign(shader.uniforms,horizonUniforms);shader.vertexShader='varying vec3 vDistantWorld;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvDistantWorld=(modelMatrix*vec4(transformed,1.)).xyz;');shader.fragmentShader='varying vec3 vDistantWorld;\n'+horizonGLSL+'\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>','#include <clipping_planes_fragment>\nif(detailCovered(vDistantWorld.xz)>.5)discard;');};this.material.customProgramCacheKey=()=> 'distant-land-1';
  const geo=new THREE.PlaneGeometry(2400,2400,12,12);geo.rotateX(-Math.PI/2);geo.setAttribute('distantWater',new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(1),1));this.sea=new THREE.Mesh(geo,materials.water);this.sea.position.y=SEA+.873;this.sea.frustumCulled=false;this.sea.renderOrder=1;scene.add(this.sea);
 }
 attach(world){for(const m of this.tiles.values()){this.scene.remove(m);m.geometry.dispose();}this.tiles.clear();this.queue=[];this.world=world;this.center=this.maskKey='';this.active=null;}
 update(position,chunks){
  this.sea.visible=!!this.world.terrain&&this.world.generator<4;if(!this.sea.visible)return;
  horizonUniforms.detailRadius.value=chunks.radius;this.range=Math.max(288,Math.min(640,chunks.radius*48+96));horizonUniforms.horizonRange.value=this.range;horizonUniforms.horizonCenter.value.set(position.x,position.z);this.sea.position.x=position.x;this.sea.position.z=position.z;
  const cx=Math.floor(position.x/16),cz=Math.floor(position.z/16),maskKey=cx+','+cz+','+chunks.revision;
  if(maskKey!==this.maskKey){this.maskKey=maskKey;const ox=cx-32,oz=cz-32;horizonUniforms.detailOrigin.value.set(ox,oz);this.data.fill(0);for(const g of chunks.meshes.values()){const x=g.userData.cx-ox,z=g.userData.cz-oz;if(x>=0&&z>=0&&x<64&&z<64)this.data[x+z*64]=255;}this.map.needsUpdate=true;}
  const tx=Math.floor(position.x/TILE),tz=Math.floor(position.z/TILE),r=Math.ceil(this.range/TILE)+1,key=tx+','+tz+','+r;
  if(key!==this.center){this.center=key;this.queue=[];this.active=null;for(let x=-r;x<=r;x++)for(let z=-r;z<=r;z++)if(x*x+z*z<=(r+.5)**2&&!this.tiles.has((tx+x)+','+(tz+z)))this.queue.push([tx+x,tz+z,x*x+z*z]);this.queue.sort((a,b)=>a[2]-b[2]);for(const[k,m]of this.tiles)if(Math.hypot(m.userData.tx-tx,m.userData.tz-tz)>r+2){this.scene.remove(m);m.geometry.dispose();this.tiles.delete(k);}}
 }
 step(budget=3){const start=performance.now();while(this.queue.length&&performance.now()-start<budget){if(!this.active){const[x,z]=this.queue[0];this.active=this.generateTile(x,z);}if(this.active.next().done){this.queue.shift();this.active=null;}}}
 build(tx,tz){const job=this.generateTile(tx,tz);while(!job.next().done){}}
 *generateTile(tx,tz){
  const w=this.world,t=w.terrain;if(!t)return;const out={p:[],n:[],c:[],i:[]},ox=tx*TILE,oz=tz*TILE;
  const samples=new Map(),sample=(x,z)=>{const key=x+','+z;if(!samples.has(key))samples.set(key,t.column(x,z,false));return samples.get(key);};
  const color=id=>this.materials.averageColors[id]||new THREE.Color('#708663');
  for(let z=oz;z<oz+TILE;z+=STEP){if((z-oz)%8===0)yield;for(let x=ox;x<ox+TILE;x+=STEP){const c=sample(x,z),h=c.h+1,k=c.island?.kind;if(h<SEA-5)continue;const id=c.top??(k===2?B.BASALT:h<SEA+4||k===1?B.SAND:k===3&&h>50?B.SNOW_BLOCK:B.GRASS),col=color(id),side=color(id===B.GRASS?B.DIRT:id);
   quad(out,[x,h,z+STEP],[x+STEP,h,z+STEP],[x,h,z],[x+STEP,h,z],[0,1,0],col);
   for(const[dx,dz,n]of[[STEP,0,[1,0,0]],[-STEP,0,[-1,0,0]],[0,STEP,[0,0,1]],[0,-STEP,[0,0,-1]]]){const bottom=Math.max(SEA-6,sample(x+dx,z+dz).h+1);if(bottom>=h)continue;if(dx>0)quad(out,[x+STEP,bottom,z+STEP],[x+STEP,bottom,z],[x+STEP,h,z+STEP],[x+STEP,h,z],n,side);else if(dx<0)quad(out,[x,bottom,z],[x,bottom,z+STEP],[x,h,z],[x,h,z+STEP],n,side);else if(dz>0)quad(out,[x,bottom,z+STEP],[x+STEP,bottom,z+STEP],[x,h,z+STEP],[x+STEP,h,z+STEP],n,side);else quad(out,[x+STEP,bottom,z],[x,bottom,z],[x+STEP,h,z],[x,h,z],n,side);}
   if(!t.treeAt&&h>SEA+4&&h<73&&k!==1&&k!==2&&hash(x,z,w.seed+71)<(k===4?.052:.034)&&Math.hypot(x-8,z-8)>24){const height=k===3?9:6,r=k===4?3:2,leaf=color(k===3?B.PINE_LEAVES:k===5?B.MAPLE_LEAVES:B.LEAVES);box(out,x-.3,h,z-.3,.8,height,.8,color(B.LOG));if(k===3){for(let i=0;i<3;i++)box(out,x-2+i*.5,h+2+i*2,z-2+i*.5,5-i,2,5-i,leaf);}else box(out,x-r,h+height-3,z-r,r*2+1,4,r*2+1,leaf);}
  }
  }
  if(t.treeAt){for(let z=oz;z<oz+TILE;z++){if((z-oz)%8===0)yield;for(let x=ox;x<ox+TILE;x++){const tree=t.treeAt(x,z,false);if(!tree)continue;const {h,trunk,pine,log,leaf}=tree;box(out,x,h+1,z,1,trunk,1,color(log));if(pine){for(let dy=2;dy<trunk+3;dy++){const r=dy===trunk+2?0:Math.min(3,Math.max(1,Math.ceil((trunk+1-dy)/2.3)));box(out,x-r,h+dy,z-r,r*2+1,1,r*2+1,color(leaf));}}else{box(out,x-2,h+trunk-1,z-2,5,3,5,color(leaf));box(out,x-1,h+trunk+2,z-1,3,1,3,color(leaf));}}}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(out.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(out.n,3));g.setAttribute('color',new THREE.Float32BufferAttribute(out.c,3));g.setIndex(out.i);g.computeBoundingSphere();const mesh=new THREE.Mesh(g,this.material);mesh.userData={tx,tz};this.scene.add(mesh);this.tiles.set(tx+','+tz,mesh);
 }
}
