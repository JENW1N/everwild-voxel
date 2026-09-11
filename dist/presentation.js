import * as THREE from 'three';
import {ITEMS} from './blocks.js?v=7';
import {Hand,blockGeometry} from './effects.js?v=7';
import {playerModel,dressPlayer} from './pixel-ui.js?v=7';
function shieldMesh(){const g=new THREE.Group();const panel=new THREE.Mesh(new THREE.BoxGeometry(.42,.58,.055),new THREE.MeshLambertMaterial({color:0x896139}));g.add(panel);for(const[x,y,w,h]of[[-.21,0,.035,.61],[.21,0,.035,.61],[0,.29,.44,.035],[0,-.29,.44,.035]]){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.07),new THREE.MeshLambertMaterial({color:0xb3b5ae}));m.position.set(x,y,0);g.add(m);}for(const x of[-.11,0,.11]){const seam=new THREE.Mesh(new THREE.BoxGeometry(.008,.55,.059),new THREE.MeshLambertMaterial({color:0x58402b}));seam.position.x=x;g.add(seam);}return g;}
export class FirstPerson extends Hand{
 constructor(...args){super(...args);this.offhand=null;this.offhandId=null;this.shield=null;this.arm.material.color.set(0xb7815e);this.arm.position.set(.58,-.67,.25);this.arm.rotation.set(-.25,-.25,.15);this.scene.children[0].intensity=2.2;}
 select(id){super.select(id);if(this.shield){this.root.remove(this.shield);this.shield.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});this.shield=null;}if(id==='shield'){this.held.visible=false;this.shield=shieldMesh();this.shield.position.set(.55,-.25,.12);this.shield.rotation.y=-.45;this.root.add(this.shield);}}
 updateOffhand(id){if(id===this.offhandId)return;this.offhandId=id;if(this.offhand){this.scene.remove(this.offhand);this.offhand.traverse(m=>{m.geometry?.dispose();m.material?.dispose();});this.offhand=null;}if(id===undefined)return;let mesh;if(id==='shield')mesh=shieldMesh();else if(typeof id==='number')mesh=new THREE.Mesh(blockGeometry(id,this.materials,.28),new THREE.MeshLambertMaterial({map:this.materials.map,alphaTest:.3}));else{const tex=new THREE.TextureLoader().load(this.icons[id]);tex.magFilter=THREE.NearestFilter;tex.colorSpace=THREE.SRGBColorSpace;mesh=new THREE.Mesh(new THREE.PlaneGeometry(.42,.42),new THREE.MeshLambertMaterial({map:tex,transparent:true,alphaTest:.3,side:THREE.DoubleSide}));}this.offhand=mesh;this.scene.add(mesh);}
 render(dt,p){this.updateOffhand(p.inventory?.offhand[0]?.id);const blocking=p.blocking;if(this.offhand){this.offhand.position.set(blocking?-.3:-.65,blocking?-.08:-.42,blocking?.25:.1);this.offhand.rotation.y=blocking?.12:.35;this.offhand.rotation.z=blocking?-.08:.1;}
  if(this.shield){this.shield.position.set(blocking?.15:.55,blocking?-.05:-.3,blocking?.3:.12);this.shield.rotation.y=blocking?.1:-.45;}
  if(this.held){const bow=p.usingItem&&this.id==='bow';this.held.position.set(bow?.3:.58,bow?-.15:-.3,bow?.2:.09);if(typeof this.id!=='number')this.held.rotation.set(bow?-.1:0,bow?-.1:-.5,bow?.05:.3);this.held.scale.setScalar(bow?1.15:1);}
  super.render(dt,p);
 }
}
export class ThirdPerson{
 constructor(scene){this.model=playerModel();scene.add(this.model);this.model.visible=false;}
 update(player,view,dt){const m=this.model;m.visible=view!==0;if(!view)return;dressPlayer(m,player.inventory);m.position.copy(player.position);m.position.y+=.25;m.rotation.y=player.yaw+Math.PI;m.userData.head.rotation.x=-player.pitch;const walking=player.grounded&&Math.hypot(player.velocity.x,player.velocity.z)>.2?1:0;for(let i=0;i<2;i++){m.userData.legs[i].rotation.x=Math.sin(player.walk*3.4+i*Math.PI)*.5*walking;m.userData.arms[i].rotation.x=-Math.sin(player.walk*3.4+i*Math.PI)*.5*walking;}
  const camera=player.camera,eye=camera.position.clone(),direction=camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(view===1?-1:1);eye.y+=.15;const obstruction=player.world.ray(eye,direction,4.2),distance=obstruction?Math.max(.25,obstruction.distance-.25):4.2;camera.position.copy(eye).addScaledVector(direction,distance);camera.lookAt(eye);
 }
}
