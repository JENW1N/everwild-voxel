import * as THREE from 'three';import {cropStage,cropIds} from './farming.js?v=8';import{SIZE,HEIGHT}from './world.js?v=8';import{B,BLOCKS,opaque,boxesFor}from './blocks.js?v=8';
const FACES=[{n:[1,0,0],v:[[1,0,1],[1,0,0],[1,1,1],[1,1,0]],s:.78},{n:[-1,0,0],v:[[0,0,0],[0,0,1],[0,1,0],[0,1,1]],s:.67},{n:[0,1,0],v:[[0,1,1],[1,1,1],[0,1,0],[1,1,0]],s:1},{n:[0,-1,0],v:[[0,0,0],[1,0,0],[0,0,1],[1,0,1]],s:.48},{n:[0,0,1],v:[[0,0,1],[1,0,1],[0,1,1],[1,1,1]],s:.85},{n:[0,0,-1],v:[[1,0,0],[0,0,0],[1,1,0],[0,1,0]],s:.72}];
function localFace(f,r=0,axis){if(axis==='x'){if(f<2)return 2;if(f===2||f===3)return 0;}if(axis==='z'){if(f>3)return 2;if(f===2||f===3)return 0;}if(f===2||f===3)return f;const ring=[5,0,4,1],i=ring.indexOf(f);return ring[(i-r+4)%4];}
const buffers=()=>({p:[],n:[],u:[],c:[],i:[]});
function face(out,verts,normal,uv,shade,colors){let start=out.p.length/3;for(let k=0;k<4;k++){out.p.push(...verts[k]);out.n.push(...normal);out.u.push(k%2?uv[2]:uv[0],k<2?uv[1]:uv[3]);let v=colors?colors[k]:shade;out.c.push(v,v,v);}out.i.push(start,start+1,start+2,start+2,start+1,start+3);}
export class ChunkRenderer{
 constructor(world,scene,materials){this.world=world;this.scene=scene;this.materials=materials;this.meshes=new Map();this.queue=[];this.radius=4;this.center='';}
 update(x,z){const cx=Math.floor(x/SIZE),cz=Math.floor(z/SIZE),key=cx+','+cz;if(this.center!==key){this.center=key;this.queue=[];for(let dx=-this.radius;dx<=this.radius;dx++)for(let dz=-this.radius;dz<=this.radius;dz++)if(dx*dx+dz*dz<=(this.radius+.5)**2&&!this.meshes.has(this.world.key(cx+dx,cz+dz)))this.queue.push([cx+dx,cz+dz,dx*dx+dz*dz]);this.queue.sort((a,b)=>a[2]-b[2]);for(const[k,g]of this.meshes){if(Math.abs(g.userData.cx-cx)>this.radius+1||Math.abs(g.userData.cz-cz)>this.radius+1){this.dispose(g);this.meshes.delete(k);}}}for(const k of this.world.dirty){const[a,b]=k.split(',').map(Number);if(this.meshes.has(k))this.build(a,b);}this.world.dirty.clear();}
 step(count=2){for(let i=0;i<count&&this.queue.length;i++){const[cx,cz]=this.queue.shift();this.build(cx,cz);}}
 dispose(group){this.scene.remove(group);for(const m of group.children)m.geometry.dispose();}
 rebuildAll(){for(const m of this.meshes.values())this.dispose(m);this.meshes.clear();this.center='';}
 build(cx,cz){const key=this.world.key(cx,cz);const old=this.meshes.get(key);if(old)this.dispose(old);const chunk=this.world.chunk(cx,cz),opaqueB=buffers(),waterB=buffers(),lavaB=buffers(),plantsB=buffers(),w=this.world;const heights=Array.from({length:256},(_,i)=>w.height(cx*SIZE+i%16,cz*SIZE+Math.floor(i/16)));
 for(let y=0;y<HEIGHT;y++)for(let z=0;z<SIZE;z++)for(let x=0;x<SIZE;x++){const id=chunk.data[x+z*SIZE+y*SIZE*SIZE];if(!id)continue;const wx=cx*SIZE+x,wz=cz*SIZE+z,block=BLOCKS[id];if(block.shape==='cross'||block.shape==='torch'){const stage=cropStage(w.crops.get([wx,y,wz].join(','))??120),crop=cropIds.includes(id),tex=id===B.WHEAT?'wheat_stage_'+stage:id===B.CARROTS?'carrot_stage_'+[0,0,1,1,2,2,2,3][stage]:id;const u=this.materials.uv(tex,0),base=y-(crop?.0625:0),top=base+(block.shape==='torch'?.8:1);face(plantsB,[[wx+.1,base,wz+.1],[wx+.9,base,wz+.9],[wx+.1,top,wz+.1],[wx+.9,top,wz+.9]],[0,1,0],u,.9);face(plantsB,[[wx+.1,base,wz+.9],[wx+.9,base,wz+.1],[wx+.1,top,wz+.9],[wx+.9,top,wz+.1]],[0,1,0],u,.9);continue;}
 const state=w.stateAt(wx,y,wz),rotation=state.rotation||0;
 if(block.shape||block.height){
  let boxes=w.boxesAt(wx,y,wz,true),out=block.transparent?plantsB:opaqueB;
  if(block.shape==='fence'){
   boxes=[[.375,0,.375,.625,1,.625]];
   for(const[dx,dz]of[[1,0],[-1,0],[0,1],[0,-1]]){const neighbor=w.get(wx+dx,y,wz+dz);if(neighbor===id||[B.FENCE_GATE,B.FENCE_GATE_OPEN].includes(neighbor)||opaque(neighbor)){for(const h of[.375,.75])boxes.push(dx?[dx>0?.5:0,h,.4375,dx>0?1:.5,h+.125,.5625]:[.4375,h,dz>0?.5:0,.5625,h+.125,dz>0?1:.5]);}}
  }
  if(block.shape==='lever')boxes=[[.25,0,.3125,.75,.1875,.6875],[state.on?.55:.3,.1875,.4375,state.on?.675:.425,.6,.5625]];
  if(block.shape==='bed'){const z0=id===B.BED?.75:.0625;boxes=[[0,.1875,0,1,.5625,1],[.0625,0,z0,.25,.1875,z0+.1875],[.75,0,z0,.9375,.1875,z0+.1875]].map(b=>{let[x,y,z,X,Y,Z]=b;for(let r=0;r<rotation;r++)[x,z,X,Z]=[1-Z,x,1-z,X];return[x,y,z,X,Y,Z];});}
  for(const box of boxes)for(let f=0;f<6;f++){
   if(block.shape==='wire'&&f!==2)continue;if(block.shape==='ladder'&&Math.abs(FACES[f].n[rotation%2?0:2])===0)continue;
   const def=FACES[f],verts=def.v.map(([vx,vy,vz])=>[wx+box[0]+vx*(box[3]-box[0]),y+box[1]+vy*(box[4]-box[1]),wz+box[2]+vz*(box[5]-box[2])]);
   let textureId=block.shape==='lever'?(box[1]===0?B.COBBLE:B.PLANKS):block.shape==='bed'&&box[1]===0?B.PLANKS:id===B.FARMLAND&&f===2&&(state.moisture??0)>0?'farmland_wet':id;
   let u=this.materials.uv(textureId,localFace(f,rotation,state.axis));
   if(f!==2&&f!==3&&!['door','doorOpen','ladder','trapdoorOpen','bed','lever'].includes(block.shape)){const h=u[3]-u[1];u=[u[0],u[1]+h*box[1],u[2],u[1]+h*box[4]];}
   face(out,verts,def.n,u,block.light?1:def.s);
  }continue;
 }
 for(let f=0;f<6;f++){const def=FACES[f],[nx,ny,nz]=def.n;const next=w.get(wx+nx,y+ny,wz+nz);if(opaque(next)||(next===id&&block.transparent))continue;if(id===B.WATER&&(next===B.WATER||f===3))continue;let out=id===B.WATER?waterB:id===B.LAVA?lavaB:opaqueB;const verts=def.v.map(([vx,vy,vz])=>[wx+vx,y+vy-(block.liquid&&vy===1&&w.get(wx,y+1,wz)!==id&&!w.fluids?.get([wx,y,wz].join(','))?.falling?.125+(w.fluids?.get([wx,y,wz].join(','))?.level||0)*(id===B.LAVA?.18:.095):0),wz+vz]);let colors=def.v.map(v=>{if(block.light)return 1.1;let s=def.s*(y<heights[x+z*SIZE]-3?.28:1);let occlusion=0;const axes=def.n.map((n,i)=>n===0?i:-1).filter(i=>i>=0);for(const a of axes){const p=[wx+nx,y+ny,wz+nz];p[a]+=v[a]===0?-1:1;if(opaque(w.get(...p)))occlusion++;}return s*(1-occlusion*.14);});face(out,verts,def.n,id===B.WATER?[0,0,1,1]:this.materials.uv(id===B.FURNACE&&state.burning&&localFace(f,rotation,state.axis)===5?'furnace_front_active':id,localFace(f,rotation,state.axis)),def.s,colors);if([B.LEAVES,B.PINE_LEAVES,B.BIRCH_LEAVES].includes(id)||id===B.GRASS&&f===2){for(let k=out.c.length-12;k<out.c.length;k+=3){out.c[k]*=1;out.c[k+2]*=1;}}}}
 const group=new THREE.Group();group.userData={cx,cz};for(const[b,m]of[[opaqueB,this.materials.terrain],[waterB,this.materials.water],[lavaB,this.materials.lava],[plantsB,this.materials.plants]])if(b.p.length){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(b.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(b.u,2));g.setAttribute('color',new THREE.Float32BufferAttribute(b.c,3));g.setIndex(b.i);g.computeBoundingSphere();const mesh=new THREE.Mesh(g,m);mesh.castShadow=m===this.materials.terrain;mesh.receiveShadow=true;group.add(mesh);}this.scene.add(group);this.meshes.set(key,group);return group;
 }
}
