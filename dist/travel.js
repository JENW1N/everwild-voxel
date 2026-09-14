import * as THREE from 'three';
import {B} from './blocks.js?v=23';
import {SEA} from './world.js?v=23';
import {newStack} from './inventory.js?v=23';

const boatWood=new THREE.TextureLoader().load('./assets/blocks/oak_planks.png');boatWood.colorSpace=THREE.SRGBColorSpace;boatWood.magFilter=THREE.NearestFilter;boatWood.minFilter=THREE.NearestMipmapLinearFilter;
export function boatModel(materials){
 const root=new THREE.Group(),wood=new THREE.MeshStandardMaterial({map:materials.map,roughness:.72}),color=new THREE.MeshStandardMaterial({map:boatWood,color:0xd3b88f,roughness:.86});
 const put=(size,pos,mat=color)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),mat);m.position.set(...pos);m.castShadow=m.receiveShadow=true;root.add(m);return m;};
 put([1.36,.16,2.35],[0,-.1,0]);put([.13,.47,2.5],[-.68,.10,0]);put([.13,.47,2.5],[.68,.10,0]);put([1.5,.47,.13],[0,.1,-1.20]);put([1.5,.42,.13],[0,.08,1.20]);for(const z of[-.56,.40])put([1.32,.12,.30],[0,.16,z]);
 const oars=[];for(const sign of[-1,1]){const pivot=new THREE.Group();pivot.position.set(sign*.70,.20,-.2);pivot.rotation.y=sign*.15;root.add(pivot);const shaft=new THREE.Mesh(new THREE.BoxGeometry(1.4,.065,.065),color);shaft.position.set(sign*.5,0,0);pivot.add(shaft);const blade=new THREE.Mesh(new THREE.BoxGeometry(.48,.065,.25),color);blade.position.set(sign*1.17,0,0);pivot.add(blade);oars.push(pivot);}root.userData.oars=oars;wood.dispose();return root;
}
export class Travel {
 constructor(a){this.a=a;this.boats=[];this.clock=0;}
 attach(){if(this.a.player)this.a.player.vehicle=null;for(const b of this.boats){b.mesh.removeFromParent();b.mesh.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});}this.boats=[];}
 spawn(position,yaw=0){if(this.boats.length>=8)return null;const mesh=boatModel(this.a.materials);this.a.scene.add(mesh);const b={position:position.clone(),previous:position.clone(),yaw,speed:0,mesh};this.boats.push(b);return b;}
 clearHull(position,yaw,rider=false){const w=this.a.world,c=Math.cos(yaw),s=Math.sin(yaw);for(const x of[-.5,0,.5])for(const z of[-1,-.5,0,.5,1])if(w.collides(position.x+x*c+z*s,position.y+.02,position.z-x*s+z*c,.52,.48))return false;return !rider||!w.collides(position.x,position.y+.32,position.z,.65,1.6);}
 nearest(){const {camera}=this.a,origin=camera.position,direction=camera.getWorldDirection(new THREE.Vector3()),box=new THREE.Box3(new THREE.Vector3(-.77,-.2,-1.28),new THREE.Vector3(.77,.5,1.28)),point=new THREE.Vector3();let best=null;for(const b of this.boats){const inverse=new THREE.Matrix4().makeRotationY(-b.yaw),local=origin.clone().sub(b.position).applyMatrix4(inverse),ray=new THREE.Ray(local,direction.clone().transformDirection(inverse));if(ray.intersectBox(box,point)){const distance=point.distanceTo(local);if(distance<5&&(!best||distance<best.distance))best={boat:b,distance};}}return best;}
 use(){
  const a=this.a,p=a.player,inv=a.inventory;if(p.vehicle)return false;
  const near=this.nearest();if(near&&(!a.target||near.distance<a.target.distance)){
   if(p.sneaking){if(inv.capacity('boat')<1){a.ui.toast('Make room in your inventory first.');return true;}inv.add('boat',1);near.boat.mesh.removeFromParent();near.boat.mesh.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});this.boats.splice(this.boats.indexOf(near.boat),1);return true;}
   if(!this.clearHull(near.boat.position,near.boat.yaw,true)){a.ui.toast('There is not enough headroom to board here.');return true;}p.vehicle=near.boat;p.flying=false;p.velocity.set(0,0,0);p.position.copy(near.boat.position).add(new THREE.Vector3(0,.32,0));p.previous.copy(p.position);p.vehicle.tick=(dt,player)=>this.tick(dt,player);a.ui.toast('W/S paddle · A/D steer · Shift to leave');return true;
  }
  if(inv.held?.id!=='boat')return false;const hit=a.world.ray(a.camera.position,a.camera.getWorldDirection(new THREE.Vector3()),6,true);
  if(!hit||!a.world.waterAt(hit.x,hit.y,hit.z)){a.ui.toast('Place the boat on open water.');return true;}
  let surfaceY=hit.y;while(surfaceY<95&&a.world.waterAt(hit.x,surfaceY+1,hit.z))surfaceY++;const position=new THREE.Vector3(hit.x+.5,surfaceY+.88,hit.z+.5);if(position.distanceTo(a.camera.position)>6){a.ui.toast('Reach the water surface to place your boat.');return true;}if(!this.clearHull(position,p.yaw)){a.ui.toast('The boat needs a little more room.');return true;}
  const b=this.spawn(position,p.yaw);if(!b){a.ui.toast('Collect an existing boat before placing another.');return true;}if(p.mode!=='creative')inv.consumeHeld();a.ui.toast('Right-click the boat to board.');return true;
 }
 dismount(){
  const p=this.a.player,b=p.vehicle;if(!b)return;const w=this.a.world;
  for(const offset of[[1.3,0],[-1.3,0],[0,1.65],[0,-1.65]]){const x=b.position.x+offset[0],z=b.position.z+offset[1],ground=w.surface(x,z),y=Math.max(b.position.y+.3,ground);if(y-b.position.y<2&&!w.collides(x,y,z)){p.position.set(x,y,z);p.previous.copy(p.position);p.vehicle=null;p.velocity.set(0,0,0);p.fallStart=y;p.keys.ShiftLeft=false;return;}}
  this.a.ui.toast('Move into open water to leave the boat.');
 }
 tick(dt,p){
  const b=p.vehicle;if(!b)return;const k=p.keys;if(k.ShiftLeft||k.ShiftRight){this.dismount();return;}b.previous.copy(b.position);
  const forward=THREE.MathUtils.clamp((k.KeyW?1:0)-(k.KeyS?1:0)-p.touchMove.z,-1,1),turn=THREE.MathUtils.clamp((k.KeyA?1:0)-(k.KeyD?1:0)-p.touchMove.x,-1,1),storm=this.a.sky.rainAmount;
  const yaw=b.yaw+turn*dt*(.8+Math.abs(b.speed)*.08);if(this.clearHull(b.position,yaw,true))b.yaw=yaw;const speed=forward*(k.ControlLeft?9:6.8);b.speed=THREE.MathUtils.lerp(b.speed,speed,1-Math.exp(-dt*(forward?1.3:.9)));
  const dx=-Math.sin(b.yaw)*b.speed*dt+this.a.sky.wind.x*storm*dt*.13,dz=-Math.cos(b.yaw)*b.speed*dt+this.a.sky.wind.y*storm*dt*.13,w=this.a.world;
  for(const axis of['x','z']){const value=axis==='x'?dx:dz,next=b.position.clone();next[axis]+=value;
   if(w.waterAt(next.x,b.position.y-.3,next.z)&&this.clearHull(next,b.yaw,true))b.position[axis]+=value;else b.speed*=.4;
  }
  p.position.copy(b.position).add(new THREE.Vector3(0,.32,0));p.grounded=false;p.water=w.waterAt(p.position.x,p.position.y+.4,p.position.z);p.eyeWater=w.waterAt(p.position.x,p.position.y+1.02,p.position.z);p.velocity.set(0,0,0);p.sprinting=false;p.sneaking=false;p.fallStart=p.position.y;
 }
 update(dt){this.clock+=dt;for(const b of this.boats){const riding=this.a.player.vehicle===b;const alpha=riding?this.a.player.accumulator/.05:1;b.mesh.position.lerpVectors(b.previous,b.position,alpha);b.mesh.position.y+=Math.sin(b.position.x*.65+b.position.z*.32+this.clock*1.4)*.03;b.mesh.rotation.set(Math.sin(this.clock*1.4)*.018,b.yaw,Math.sin(this.clock*.9)*.014*(1+this.a.sky.rainAmount));for(let i=0;i<2;i++){const o=b.mesh.userData.oars[i];o.rotation.z=Math.sin(this.clock*3)*Math.min(.3,Math.abs(b.speed)*.04)*(i?1:-1);o.rotation.y=(i?1:-1)*(.15+Math.sin(this.clock*3)*Math.min(.4,Math.abs(b.speed)*.06));}}}
 serialize(){return this.boats.map(b=>({position:b.position.toArray(),yaw:b.yaw}));}
 restore(data){this.attach();for(const d of (data||[]).slice(0,8))if(d.position?.length===3&&d.position.every(Number.isFinite))this.spawn(new THREE.Vector3(...d.position),d.yaw||0);}
}
