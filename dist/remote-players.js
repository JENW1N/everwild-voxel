import {playerSwing} from './combat-motion.js?v=22';
import * as THREE from 'three';
import { playerModel,dressPlayer } from './pixel-ui.js?v=22';
import { heldItem,disposeHeld } from './held-items.js?v=22';
import { applySkin,disposeSkin } from './skins.js?v=22';
import { ITEMS } from './blocks.js?v=22';

export class RemotePlayers {
  constructor(a){this.a=a;this.players=new Map();}
  accept(list){const wanted=new Set(list.map(p=>p.id));for(const[id,r]of this.players)if(!wanted.has(id)){this.dispose(r);this.players.delete(id);}
    for(const p of list){let r=this.players.get(p.id);if(!r){const model=playerModel();this.a.scene.add(model);const offhand=new THREE.Group();offhand.position.set(0,-.66,.02);model.userData.arms[1].add(offhand);r={model,offhand,from:new THREE.Vector3(p.x,p.y,p.z),to:new THREE.Vector3(p.x,p.y,p.z),walk:0,blend:1,held:null,shield:null};this.players.set(p.id,r);this.nameTag(r,p.name,p.admin);}
      const teleport=r.data?.teleport!==p.teleport||r.data?.dimension!==p.dimension;r.from.copy(teleport?r.to.set(p.x,p.y,p.z):r.model.position);r.to.set(p.x,p.y,p.z);r.blend=teleport?1:0;r.data=p;applySkin(r.model,p);
      dressPlayer(r.model,{armor:(p.pose?.armor||[null,null,null,null]).map(id=>id&&ITEMS[id]?{id}:null)});
      for(const [field,property,parent]of [['held','held',r.model.userData.grip],['offhand','shield',r.offhand]]){const id=p.pose?.[field];if(r[property+'Id']===id)continue;disposeHeld(r[property],this.a.materials.map);r[property]=id&&ITEMS[id]?heldItem(id,this.a.materials,this.a.ui.icons,.45):null;if(r[property]){parent.add(r[property]);r[property].position.set(.04,.10,.02);r[property].rotation.set(-.2,Math.PI,.15);}r[property+'Id']=id;}
    }
  }
  nameTag(r,name,admin){const canvas=document.createElement('canvas');canvas.width=512;canvas.height=64;const c=canvas.getContext('2d');c.fillStyle='rgba(0,0,0,.48)';c.fillRect(0,0,512,64);c.fillStyle=admin?'#ffe184':'#ffffff';c.font='bold 32px monospace';c.textAlign='center';c.textBaseline='middle';c.fillText(name,256,33);const map=new THREE.CanvasTexture(canvas);map.colorSpace=THREE.SRGBColorSpace;const material=new THREE.SpriteMaterial({map,depthTest:true,depthWrite:false,transparent:true});r.tag=new THREE.Sprite(material);r.tag.scale.set(2.5,.3125,1);r.tag.position.y=2.35;r.model.add(r.tag);}
  update(dt){for(const r of this.players.values()){const p=r.data,d=r.model.userData;r.model.visible=p.dimension===this.a.online.dimension&&p.alive&&!p.spectator;if(!r.model.visible)continue;r.blend=Math.min(1,r.blend+dt/(this.a.online.wsReady?.075:.14));const last=r.model.position.clone();r.model.position.lerpVectors(r.from,r.to,r.blend);const speed=r.model.position.distanceTo(last)/Math.max(.001,dt);r.walk+=speed*dt*3.2;r.model.rotation.y=THREE.MathUtils.lerp(r.model.rotation.y,r.model.rotation.y+Math.atan2(Math.sin(p.yaw+Math.PI-r.model.rotation.y),Math.cos(p.yaw+Math.PI-r.model.rotation.y)),1-Math.exp(-dt*14));d.head.rotation.x=-p.pitch;const move=Math.min(1,speed/3),swim=p.pose?.swimming,sneak=p.pose?.sneaking;
    d.body.rotation.x=swim?.3:sneak?.38:0;d.body.position.y=sneak?.64:.75;for(let i=0;i<2;i++){d.legs[i].rotation.x=Math.sin(r.walk+i*Math.PI)*.7*move;d.arms[i].rotation.x=-d.legs[i].rotation.x;d.arms[i].rotation.y=0;d.arms[i].rotation.z=0;}
    const now=Date.now()+(this.a.online.serverTimeOffset||0),swingAge=(now-p.attackAt)/1000;playerSwing(r.model,swingAge,this.a.settings.reducedMotion);const hurt=this.a.settings.reducedFlashes?0:Math.max(0,1-(now-(p.hurtAt||0))/350);for(const material of r.model.userData.ownedSkinMaterials||[])material.color.setRGB(1,1-hurt*.55,1-hurt*.55);if(hurt&&!this.a.settings.reducedMotion)d.body.rotation.x-=hurt*.12;
    if(p.pose?.blocking){const arm=p.pose.offhand==='shield'?1:0;d.arms[arm].rotation.x=-1.3;d.arms[arm].rotation.z=arm?.35:-.35;}
    r.tag.visible=this.a.player.position.distanceTo(r.model.position)<35&&!sneak;
  }}
  target(origin,direction,max=3.3){let closest=null;for(const r of this.players.values()){if(!r.model.visible)continue;const box=new THREE.Box3(new THREE.Vector3(r.model.position.x-.35,r.model.position.y,r.model.position.z-.35),new THREE.Vector3(r.model.position.x+.35,r.model.position.y+1.8,r.model.position.z+.35));const point=new THREE.Ray(origin,direction).intersectBox(box,new THREE.Vector3());if(point){const distance=origin.distanceTo(point);if(distance<max&&(!closest||distance<closest.distance))closest={id:r.data.id,name:r.data.name,distance};}}return closest;}
  dispose(r){r.model.removeFromParent();disposeSkin(r.model);for(const m of r.model.userData.armorParts||[]){m.geometry.dispose();m.material.dispose();}disposeHeld(r.held,this.a.materials.map);disposeHeld(r.shield,this.a.materials.map);r.tag.material.map.dispose();r.tag.material.dispose();}
  clear(){for(const r of this.players.values())this.dispose(r);this.players.clear();}
}
