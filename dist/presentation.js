import * as THREE from 'three';
import {ITEMS} from './blocks.js?v=10';
import {itemTextures} from './texture-pack.js?v=10';
import {skinBox} from './models.js?v=10';
import {heldItem,disposeHeld,spriteGeometry} from './held-items.js?v=10';
import {playerModel,dressPlayer} from './pixel-ui.js?v=10';

export class FirstPerson {
 constructor(renderer,materials,camera,icons){
  Object.assign(this,{renderer,materials,mainCamera:camera,icons,id:null,held:null,offhandId:null,offhand:null,swingTime:0,swingLength:.28,lightLevel:1});
  this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(70,camera.aspect,.01,10);this.root=new THREE.Group();this.scene.add(this.root);
  this.light=new THREE.HemisphereLight(0xc6ddeb,0x716556,1.9);this.scene.add(this.light);const key=new THREE.DirectionalLight(0xffead5,2.5);key.position.set(-3,5,3);this.scene.add(key);this.keyLight=key;
  this.arm=new THREE.Group();this.root.add(this.arm);this.arm.position.set(.58,-.62,-.12);this.arm.rotation.set(2.0,0,.3,'YXZ');
  const skin=skinBox('player_classic',[4,12,4],[40,16]);skin.position.y=-.315;this.arm.add(skin);const sleeve=skinBox('player_classic',[4,12,4],[40,32],.15);sleeve.position.y=-.315;this.arm.add(sleeve);
  this.grip=new THREE.Group();this.grip.position.set(0,-.68,.01);this.grip.rotation.set(-2.0,0,-.3);this.arm.add(this.grip);
  this.bowTextures=[itemTextures.bow,...[0,1,2].map(n=>itemTextures['bow_pulling_'+n])].map(url=>{const t=new THREE.TextureLoader().load(url);t.magFilter=t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;return t;});
 }
 select(id){
  if(id===this.id)return;disposeHeld(this.held,this.materials.map);this.held=null;this.id=id;if(id===undefined)return;
  this.held=heldItem(id,this.materials,this.icons,.44);this.grip.add(this.held);
  if(typeof id==='number'){this.held.position.set(-.015,.075,-.09);this.held.rotation.set(.10,.6,0);}else if(id==='shield'){this.held.position.set(0,.12,-.10);this.held.rotation.y=-.3;}else{this.held.position.set(.075,.20,-.045);this.held.rotation.set(-.08,-.30,-.30);}
 }
 updateOffhand(id){if(id===this.offhandId)return;disposeHeld(this.offhand,this.materials.map);this.offhand=null;this.offhandId=id;if(id===undefined)return;this.offhand=heldItem(id,this.materials,this.icons,.44);this.root.add(this.offhand);}
 swing(){this.swingTime=this.swingLength;}
 render(dt,p){
  this.select(p.inventory?.held?.id);this.updateOffhand(p.inventory?.offhand[0]?.id);this.swingTime=Math.max(0,this.swingTime-dt);const phase=this.swingTime>0?Math.sin((1-this.swingTime/this.swingLength)*Math.PI):0,walk=p.renderWalk??p.walk,moving=p.grounded?Math.min(1,Math.hypot(p.velocity.x,p.velocity.z)/4):0;
  this.root.position.set(-phase*.18,Math.sin(walk*3.4)*.012*moving-phase*.04,phase*.05);this.root.rotation.set(-phase*.20,phase*.12,phase*.22);
  this.grip.quaternion.copy(this.arm.quaternion).invert();const bow=p.usingItem&&this.id==='bow',eating=p.usingItem&&!!ITEMS[this.id]?.food,blocking=p.blocking;
  this.arm.scale.setScalar(.85);this.arm.position.set(bow?.26:.28,eating?-.49+Math.sin((p.useTime||0)*22)*.018:-.62,bow?-.24:-.12);this.arm.rotation.set(bow?1.76:eating?1.80:2.0,bow?-.20:0,bow?.48:.30,'YXZ');
  this.grip.quaternion.copy(this.arm.quaternion).invert();if(this.id==='bow'&&this.held?.material){const stage=bow?(p.useTime>=.9?3:p.useTime>=.5?2:1):0;const texture=this.bowTextures[stage];this.held.material.map=texture;if(texture.image&&this.held.userData.bowStage!==stage){this.held.geometry.dispose();this.held.geometry=spriteGeometry(texture.image,.44);this.held.userData.bowStage=stage;}}
  if(this.id==='shield'&&this.held){this.held.position.set(blocking?-.24:0,blocking?.3:.12,blocking?-.24:-.10);this.held.rotation.y=blocking?0:-.3;}
  if(this.offhand){this.offhand.position.set(blocking?-.20:-.48,blocking?-.10:-.35,blocking?-.60:-.68);this.offhand.rotation.set(0,blocking?.1:.3,blocking?-.05:.08);}
  this.light.intensity=.60+this.lightLevel*1.35;this.keyLight.intensity=.2+this.lightLevel*2.3;this.camera.aspect=this.mainCamera.aspect;this.camera.updateProjectionMatrix();this.renderer.autoClear=false;this.renderer.clearDepth();this.renderer.render(this.scene,this.camera);this.renderer.autoClear=true;
 }
}
export class ThirdPerson {
 constructor(scene){this.model=playerModel();scene.add(this.model);this.model.visible=false;this.held=null;this.heldId=null;}
 update(p,view,dt){
  const m=this.model;m.visible=view!==0;if(!view)return;dressPlayer(m,p.inventory);if(this.heldId!==p.inventory.held?.id){disposeHeld(this.held,this.materials?.map);this.heldId=p.inventory.held?.id;this.held=this.heldId===undefined?null:heldItem(this.heldId,this.materials,this.icons,.45);if(this.held){m.userData.grip.add(this.held);this.held.position.set(0,0,.12);this.held.rotation.x=-Math.PI/2;}}m.position.copy(p.renderPosition||p.position);m.rotation.y=p.yaw+Math.PI;m.userData.head.rotation.x=-p.pitch;
  const moving=p.grounded?Math.min(1,Math.hypot(p.velocity.x,p.velocity.z)/3):0;this.walkWeight=THREE.MathUtils.lerp(this.walkWeight||0,moving,1-Math.exp(-dt*12));
  for(let i=0;i<2;i++){m.userData.legs[i].rotation.x=Math.sin((p.renderWalk??p.walk)*3.4+i*Math.PI)*.65*this.walkWeight;m.userData.arms[i].rotation.x=-m.userData.legs[i].rotation.x*.75;}
  if(p.vehicle){for(const l of m.userData.legs)l.rotation.x=-1.3;for(const arm of m.userData.arms)arm.rotation.x=-.6;m.position.y-=.45;}if(p.usingItem)m.userData.arms[0].rotation.x=-1.3;if(p.blocking)m.userData.arms[1].rotation.x=-1.2;
  const c=p.camera,eye=c.position.clone(),direction=c.getWorldDirection(new THREE.Vector3()).multiplyScalar(view===1?-1:1);eye.y+=.12;const obstruction=p.world.ray(eye,direction,4.2),distance=obstruction?Math.max(.3,obstruction.distance-.25):4.2;c.position.copy(eye).addScaledVector(direction,distance);c.lookAt(eye);
 }
}
