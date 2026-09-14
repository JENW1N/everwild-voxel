import * as THREE from 'three';
import {B} from './blocks.js?v=22';
import {hash,SEA} from './world.js?v=22';
import {MobBatches} from './models.js?v=22';

const geometryCache=new Map(),materialCache=new Map();
function material(color){if(!materialCache.has(color))materialCache.set(color,(()=>{const m=new THREE.MeshStandardMaterial({color,roughness:.85});m.onBeforeCompile=s=>{s.vertexShader='varying vec3 skinPoint;\n'+s.vertexShader;s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nskinPoint=position;');s.fragmentShader='varying vec3 skinPoint;\n'+s.fragmentShader;s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nvec3 cell=floor(skinPoint*24.0);float grain=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);diffuseColor.rgb*=.91+grain*.15;');};m.customProgramCacheKey=()=> 'tidelands-wildlife-pixel-v1';return m;})());return materialCache.get(color);}
function box(parent,size,pos,color){const key=size.join(',');if(!geometryCache.has(key))geometryCache.set(key,new THREE.BoxGeometry(...size));const m=new THREE.Mesh(geometryCache.get(key),material(color));m.position.set(...pos);parent.add(m);return m;}
function joint(parent,pos){const g=new THREE.Group();g.position.set(...pos);parent.add(g);return g;}
function fin(parent,points,thickness,color){
 const key=JSON.stringify([points,thickness]);if(!geometryCache.has(key)){const shape=new THREE.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath();const geometry=new THREE.ExtrudeGeometry(shape,{depth:thickness,bevelEnabled:false,steps:1});geometry.translate(0,0,-thickness/2);geometryCache.set(key,geometry);}
 const mesh=new THREE.Mesh(geometryCache.get(key),material(color));parent.add(mesh);return mesh;
}
export function wildlifeModel(kind){
 const root=new THREE.Group(),body=joint(root,[0,0,0]);root.userData={body};
 if(kind==='gull'){
  box(body,[.20,.21,.38],[0,0,0],0xcfd8d8);const head=joint(body,[0,.14,.19]);box(head,[.16,.17,.18],[0,0,0],0xe7e6da);box(head,[.065,.065,.19],[0,-.02,.15],0xd1a65a);
  for(const sign of[-1,1])box(head,[.011,.031,.025],[sign*.083,.025,.062],0x233237);
  const tail=box(body,[.15,.025,.24],[0,.03,-.27],0x8a9da6);tail.rotation.x=-.13;
  const wings=[];for(const sign of[-1,1]){const wing=joint(body,[sign*.1,.075,0]);box(wing,[.43,.025,.24],[sign*.22,0,-.01],0xc5d0d2);const tip=joint(wing,[sign*.43,0,-.035]);box(tip,[.33,.024,.17],[sign*.15,0,-.04],0x637984);box(tip,[.26,.02,.075],[sign*.17,-.007,-.145],0x394c58);wings.push(wing);}
  for(const sign of[-1,1])box(body,[.024,.10,.025],[sign*.055,-.14,0],0xa78755);Object.assign(root.userData,{head,wings});
 }else if(kind==='shark'){
  const blue=0x617e87,belly=0xc0d0c9;box(body,[.62,.47,1.5],[0,0,0],blue);box(body,[.57,.12,1.47],[0,-.225,.025],belly);box(body,[.51,.36,.55],[0,-.015,.97],blue);box(body,[.37,.25,.30],[0,-.04,1.37],blue);box(body,[.39,.08,.53],[0,-.20,1.07],belly);
  for(const sign of[-1,1]){box(body,[.014,.045,.045],[sign*.261,.055,1.09],0x152b32);for(let k=0;k<3;k++)box(body,[.01,.17,.023],[sign*.315,-.04,.56-k*.1],0x334b54);}
  const dorsal=fin(body,[[0,0],[-.18,.60],[.42,0]],.055,blue);dorsal.rotation.y=Math.PI/2;dorsal.position.set(0,.23,-.12);
  const tail=joint(body,[0,0,-.93]);box(tail,[.31,.27,.50],[0,0,-.12],blue);const caudal=fin(tail,[[0,0],[-.28,.62],[.04,.42],[.28,0],[.10,-.35],[-.18,-.50]],.06,blue);caudal.rotation.y=Math.PI/2;caudal.position.z=-.49;
  for(const sign of[-1,1]){const f=fin(body,[[0,0],[sign*.76,-.37],[sign*.38,.20]],.04,blue);f.rotation.x=Math.PI/2;f.position.set(sign*.24,-.14,.35);}Object.assign(root.userData,{tail});
 }else if(kind==='fish'){
  box(body,[.13,.24,.47],[0,0,0],0x80b1b0);box(body,[.11,.08,.38],[0,-.09,.01],0xd1d1ae);box(body,[.10,.16,.15],[0,0,.28],0x729c9f);for(const sign of[-1,1])box(body,[.009,.028,.027],[sign*.055,.025,.28],0x173f4a);
  const tail=joint(body,[0,0,-.26]);const f=fin(tail,[[0,0],[-.13,.19],[.09,.13],[.1,-.13],[-.13,-.19]],.018,0x517c87);f.rotation.y=Math.PI/2;Object.assign(root.userData,{tail});
 }else if(kind==='mossback'){
  const green=0x64856a,dark=0x455f4b,cream=0xa8b58a;box(body,[1.35,1.20,2.7],[0,1.62,0],green);box(body,[1.15,.25,2.52],[0,1.07,.1],cream);box(body,[1.17,.37,1.8],[0,2.29,-.25],dark);
  const neck=joint(body,[0,1.9,1.15]);const n=box(neck,[.63,1.03,.68],[0,.32,.22],green);n.rotation.x=.32;const head=joint(neck,[0,.76,.62]);box(head,[.69,.51,.93],[0,0,.2],green);box(head,[.64,.18,.93],[0,-.22,.23],cream);box(head,[.62,.25,.38],[0,-.09,.79],dark);
  for(const sign of[-1,1]){box(head,[.016,.09,.08],[sign*.35,.065,.14],0x182f28);box(head,[.02,.033,.033],[sign*.36,.075,.16],0xd9cd8a);}
  const legs=[];for(let i=0;i<4;i++){const leg=joint(root,[i%2?.49:-.49,1.28,i<2?.9:-.91]);box(leg,[.41,1.02,.44],[0,-.46,0],green);box(leg,[.45,.32,.63],[0,-1.09,.10],dark);legs.push(leg);}
  const tail=joint(body,[0,1.7,-1.4]);box(tail,[.86,.74,.90],[0,0,-.3],green);const tailTip=joint(tail,[0,-.13,-.76]);box(tailTip,[.50,.43,1.2],[0,0,-.43],green);box(tailTip,[.20,.20,.83],[0,-.03,-1.35],dark);for(let i=0;i<6;i++)box(body,[.23,.17,.22],[0,2.52,-1+i*.38],0x90a672);
  Object.assign(root.userData,{head,neck,legs,tail,tailTip});
 }
 return root;
}

const SPECIES={gull:{name:'Coastal gull',health:4,width:.5,height:.5,depth:.8,drop:'feather',count:1},fish:{name:'Reef fish',health:3,width:.3,height:.3,depth:.7,drop:'raw_fish',count:1},shark:{name:'Reef shark',health:24,width:.8,height:.7,depth:3.2,drop:'raw_fish',count:3},mossback:{name:'Mossback',health:60,width:1.4,height:3.2,depth:5.8,drop:'leather',count:4}};
export class Wildlife {
 constructor(a){this.a=a;this.list=[];this.batches=new MobBatches(a.scene);this.clock=0;this.spawnClock=0;this.spawned=new Set();}
 attach(){this.list=[];this.spawned.clear();this.spawnClock=3;this.batches.draw([],0);}
 spawn(kind,x,y,z,extra={}){
  if(!SPECIES[kind]||this.list.length>=42)return null;
  const e={kind,type:SPECIES[kind],position:new THREE.Vector3(x,y,z),origin:new THREE.Vector3(x,y,z),yaw:hash(x,z)*6.28,targetYaw:0,age:0,health:SPECIES[kind].health,attack:0,hurt:0,invulnerable:0,babyAge:0,rig:wildlifeModel(kind),wildlife:true,manager:this,vy:0,walk:0,moveSpeed:0,...extra};e.pose=dt=>this.pose(e,dt);this.list.push(e);return e;
 }
 seedNear(){
  const {world:w,player:p}=this.a;if(!w.terrain)return;const gx=Math.floor(p.position.x/48),gz=Math.floor(p.position.z/48);
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){
   const key=[gx+dx,gz+dz].join(',');if(this.spawned.has(key))continue;if(this.list.length>=40)continue;this.spawned.add(key);const x=(gx+dx)*48+24,z=(gz+dz)*48+24,h=w.height(x,z);
   if(h<SEA-5){for(let k=0;k<3;k++)this.spawn('fish',x+k*.7,Math.max(h+2,SEA-5),z+k*.6,{cell:key});if(hash(gx+dx,gz+dz,w.seed)>.55)this.spawn('shark',x+5,SEA-3.3,z+2,{cell:key});if(hash(gx+dx,gz+dz,734)>.32)this.spawn('gull',x,SEA+9,z,{cell:key});}
   else if(h>SEA+2&&hash(gx+dx,gz+dz,65)>.65)this.spawn('gull',x,Math.max(h+8,SEA+11),z,{cell:key});
  }
  if(w.generator===3)for(const l of w.terrain.nearLandmarks(p.position.x,p.position.z,100)){if(l.kind!=='fossil')continue;const cell='mossback'+l.id;if(this.spawned.has(cell))continue;const x=l.x+15,z=l.z+12,y=w.surface(x,z)+1;if(y>SEA+2&&y<75&&!w.collides(x,y+.05,z,2,3.5)&&this.spawn('mossback',x,y,z,{persistent:true,yaw:0,cell}))this.spawned.add(cell);}
  const island=w.generator===2?w.terrain.nearest(p.position.x,p.position.z).island:null;if(island?.kind===4&&!this.spawned.has('mossback'+island.key)){
   const x=Math.round(island.x+5),z=Math.round(island.z+8),y=w.height(x,z)+1;if(this.spawn('mossback',x,y,z,{persistent:true,yaw:0,cell:'mossback'+island.key}))this.spawned.add('mossback'+island.key);
  }
 }
 update(dt){
  this.clock+=dt;this.spawnClock+=dt;if(this.spawnClock>3){this.spawnClock=0;this.seedNear();}
  const {world:w,player:p,sky}=this.a;
  for(const e of [...this.list]){
   e.reducedFlashes=!!this.a.settings.reducedFlashes;e.age+=dt;e.hurt=Math.max(0,e.hurt-dt);e.attack=Math.max(0,e.attack-dt);e.invulnerable=Math.max(0,e.invulnerable-dt);
   if(e.health<=0){e.dying-=dt;if(e.dying<=0)this.list.splice(this.list.indexOf(e),1);continue;}
   const distance=e.position.distanceTo(p.position);if(distance>130){if(e.persistent)continue;this.list.splice(this.list.indexOf(e),1);if(e.cell&&!this.list.some(other=>other.cell===e.cell))this.spawned.delete(e.cell);continue;}
   if(e.kind==='mossback'){
    const turn=Math.sin(e.age*.09)*.9;e.yaw+=Math.atan2(Math.sin(turn-e.yaw),Math.cos(turn-e.yaw))*Math.min(1,dt*.8);const moving=Math.sin(e.age*.13)>.15;e.moveSpeed=moving?.75:0;const nx=e.position.x-Math.sin(e.yaw)*e.moveSpeed*dt,nz=e.position.z-Math.cos(e.yaw)*e.moveSpeed*dt,ground=w.height(nx,nz)+1;
    if(Math.abs(ground-e.position.y)<1.1&&[-.7,.7].every(t=>!w.collides(nx-Math.sin(e.yaw)*t,Math.max(ground,e.position.y)+.05,nz-Math.cos(e.yaw)*t,1.4,2.7))&&!w.collides(nx-Math.sin(e.yaw)*1.8,ground+1.7,nz-Math.cos(e.yaw)*1.8,.75,1.4)&&!w.collides(nx+Math.sin(e.yaw)*2.6,ground+1.15,nz+Math.cos(e.yaw)*2.6,.8,.9)){e.position.x=nx;e.position.z=nz;e.position.y=THREE.MathUtils.lerp(e.position.y,ground,Math.min(1,dt*7));}else e.yaw+=dt*.8;
    e.walk+=e.moveSpeed*dt*2.8;e.targetYaw=e.yaw;
   }else if(e.kind==='gull'){
    const phase=e.age*.20+e.origin.x*.1,r=sky.rainAmount>.3?8:15,nx=e.origin.x+Math.sin(phase)*r,nz=e.origin.z+Math.cos(phase)*r;
    const y=Math.max(w.surface(nx,nz)+3,SEA+8)+(sky.rainAmount>.3?0:Math.sin(phase*1.5)*2);e.yaw=Math.atan2(e.position.x-nx,e.position.z-nz);e.position.lerp(new THREE.Vector3(nx,y,nz),Math.min(1,dt*3));e.targetYaw=e.yaw;
   }else{
    const shark=e.kind==='shark',phase=e.age*(shark?.12:.42)+e.origin.x*.04,r=shark?14:4,target=e.origin.clone().add(new THREE.Vector3(Math.sin(phase)*r,Math.sin(phase*.7)*(shark?.7:.8),Math.cos(phase)*r));
    if(e.agitated>0){e.agitated-=dt;if(p.water&&distance<15)target.copy(p.position).add(new THREE.Vector3(0,.5,0));}
    const delta=target.sub(e.position),speed=shark?e.agitated>0?3.5:1.8:1.3;e.targetYaw=Math.atan2(-delta.x,-delta.z);e.yaw+=Math.atan2(Math.sin(e.targetYaw-e.yaw),Math.cos(e.targetYaw-e.yaw))*Math.min(1,dt*(shark?1.8:4));const next=e.position.clone().add(new THREE.Vector3(-Math.sin(e.yaw)*speed*dt,clampY(delta.y*dt),-Math.cos(e.yaw)*speed*dt));
    if([-1,0,1].every(t=>{const length=shark?1.55:.38,x=next.x-Math.sin(e.yaw)*length*t,z=next.z-Math.cos(e.yaw)*length*t;return w.waterAt(x,next.y+.3,z)&&w.waterAt(x,next.y-.3,z);})){e.position.copy(next);}else{e.origin.lerp(e.position,.5);e.yaw+=dt*2.5;}
    e.moveSpeed=speed;e.walk+=dt*speed*5;
    if(shark&&e.agitated>0&&p.water&&distance<1.6&&e.attack===0){p.damage(4,'a reef shark',e.position);e.attack=2.5;e.attackStarted=e.age;}
   }
  }
  this.batches.draw(this.list.filter(e=>e.position.distanceToSquared(p.position)<16900),dt);
 }
 pose(e,dt){
  const r=e.rig,d=r.userData;r.position.copy(e.position);r.rotation.set(0,e.yaw+Math.PI,e.health<=0?(1-e.dying/.45)*Math.PI/2:0);
  const bite=e.kind==='shark'&&e.attackStarted!==undefined?Math.max(0,1-(e.age-e.attackStarted)/.4):0;if(bite&&!this.a.settings.reducedMotion){r.rotation.x=-Math.sin(bite*Math.PI)*.2;r.position.addScaledVector(new THREE.Vector3(-Math.sin(e.yaw),0,-Math.cos(e.yaw)),Math.sin(bite*Math.PI)*.25);}else r.rotation.x=0;
  if(d.tail)d.tail.rotation.y=Math.sin(e.walk||e.age*4)*(e.kind==='shark'?.25:e.kind==='fish'?.45:.12);
  if(d.tailTip)d.tailTip.rotation.y=Math.sin(e.age*1.4+.8)*.22;
  if(d.wings){const glide=Math.sin(e.age*.7)>.2;d.wings.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(glide?.08:Math.sin(e.age*7)*.48));r.rotation.z=Math.sin(e.age*.2)*.12;}
  if(d.legs){e.poseWeight=THREE.MathUtils.lerp(e.poseWeight||0,e.moveSpeed?1:0,1-Math.exp(-dt*8));d.legs.forEach((l,i)=>l.rotation.x=Math.sin(e.walk+[0,Math.PI,Math.PI,0][i])*.30*e.poseWeight);d.neck.rotation.x=Math.sin(e.age*.45)*.08;}
  r.updateMatrixWorld(true);
 }
 ray(origin,direction,max=5){let result=null;const ray=new THREE.Ray(),point=new THREE.Vector3(),inverse=new THREE.Matrix4(),box3=new THREE.Box3();for(const e of this.list){if(e.health<=0)continue;const size=e.type;inverse.makeRotationY(-e.yaw);const local=origin.clone().sub(e.position).applyMatrix4(inverse);ray.origin.copy(local);ray.direction.copy(direction).transformDirection(inverse);box3.min.set(-size.width/2,e.kind==='mossback'?0:-size.height/2,e.kind==='mossback'?-2.4:-size.depth/2);box3.max.set(size.width/2,e.kind==='mossback'?size.height:size.height/2,e.kind==='mossback'?4.1:size.depth/2);if(ray.intersectBox(box3,point)){const distance=point.distanceTo(local);if(distance<max&&(!result||distance<result.distance))result={entity:e,distance};}}return result;}
 hurt(e,damage,source){if(e.health<=0||e.invulnerable>0)return false;damage=Math.min(e.health,damage);e.health-=damage;e.hurt=.4;e.invulnerable=.5;e.agitated=12;if(e.health<=0){e.dying=.45;this.a.dropItem({id:e.type.drop,count:e.type.count},e.position);}this.a.effects.impact(e.position,false,false);this.a.combat?.damage(e.position.clone().add(new THREE.Vector3(0,e.type.height*.7,0)),damage,{mine:!!source});return true;}
 serialize(){return{spawned:[...this.spawned],list:this.list.filter(e=>e.health>0).map(e=>({kind:e.kind,position:e.position.toArray(),origin:e.origin.toArray(),health:e.health,yaw:e.yaw,age:e.age,persistent:e.persistent||false,cell:e.cell}))};}
 restore(data){this.attach();if(!data)return;this.spawned=new Set(data.spawned||[]);for(const d of (data.list||[]).slice(0,42)){if(!d.position?.every(Number.isFinite))continue;const e=this.spawn(d.kind,...d.position,{health:d.health,yaw:d.yaw,age:d.age||0,persistent:d.persistent,cell:d.cell});if(e&&d.origin?.every(Number.isFinite))e.origin.fromArray(d.origin);}}
}
const clampY=v=>THREE.MathUtils.clamp(v,-.035,.035);
