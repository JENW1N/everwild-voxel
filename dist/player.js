import * as THREE from 'three';
import {B,BLOCKS} from './blocks.js?v=11';

// Gameplay advances in 20 fixed ticks per second; the camera interpolates between them.
export class Player {
 constructor(world,camera){
  this.world=world;this.camera=camera;this.position=new THREE.Vector3(8,38,16);this.previous=this.position.clone();this.velocity=new THREE.Vector3();this.yaw=.2;this.pitch=-.08;
  this.grounded=false;this.flying=false;this.mode='creative';this.health=20;this.hunger=20;this.saturation=5;this.exhaustion=0;this.air=20;this.xp=0;this.keys={};this.walk=0;this.previousWalk=0;this.renderWalk=0;this.renderPosition=this.position.clone();this.stepOffset=0;this.fallStart=38;this.lastJump=0;this.jumpQueued=false;this.jumpDelay=0;this.damageTimer=0;this.water=false;this.eyeWater=false;this.sprinting=false;this.sneaking=false;this.blocking=false;this.blockTime=0;this.bodyHeight=1.8;this.touchMove={x:0,z:0};this.onDamage=()=>{};this.onStep=()=>{};this.onLand=()=>{};this.onBlock=()=>{};this.lastStep=0;this.regenTimer=0;this.starveTimer=0;this.accumulator=0;this.eyeHeight=1.62;this.inputBlocked=false;this.hurtTime=0;this.drownClock=0;this.fireTime=0;this.fireClock=0;this.hungerEffect=0;
 }
 look(dx,dy,sensitivity=1){this.yaw-=dx*.002*sensitivity;this.pitch=THREE.MathUtils.clamp(this.pitch-dy*.002*sensitivity,-1.54,1.54);}
 jump(){if(this.vehicle)return;const now=performance.now();if(this.mode==='creative'&&now-this.lastJump<300){this.flying=!this.flying;this.velocity.y=0;this.jumpQueued=false;}else this.jumpQueued=true;this.lastJump=now;}
 exhaust(n){if(this.mode==='survival')this.exhaustion+=n;}
 eat(item){if(item.hungerEffect)this.hungerEffect=30;this.hunger=Math.min(20,this.hunger+item.food);this.saturation=Math.min(this.hunger,this.saturation+(item.saturation||0));}
 damage(amount,reason='',source=null){
  if(this.mode==='creative'||this.damageTimer>0||amount<=0)return 0;
  const environmental=['a long fall','drowning','starvation'].includes(reason),inv=this.inventory;
  if(!environmental&&this.blocking&&this.blockTime>=.25&&source){const dx=source.x-this.position.x,dz=source.z-this.position.z,len=Math.hypot(dx,dz)||1;
   if((-Math.sin(this.yaw)*dx-Math.cos(this.yaw)*dz)/len>0){const s=inv?.held?.id==='shield'?inv.held:inv?.offhand[0];if(s){s.durability-=Math.ceil(amount)+1;if(s.durability<=0){if(inv.held===s)inv.slots[inv.selected]=null;else inv.offhand[0]=null;this.blocking=false;}inv.changed();this.onBlock();this.damageTimer=.25;return 0;}}
  }
  if(!environmental&&inv){const armor=inv.armorPoints,tough=inv.toughness,reduction=Math.min(20,Math.max(armor/5,armor-amount/(2+tough/4)));inv.wearArmor(amount);amount*=1-reduction/25;}
  this.health=Math.max(0,this.health-amount);this.damageTimer=.5;this.hurtTime=.35;if(source&&!environmental){const away=this.position.clone().sub(source);away.y=0;if(away.lengthSq()>.0001){away.normalize();this.velocity.x=this.velocity.x*.5+away.x*5;this.velocity.z=this.velocity.z*.5+away.z*5;this.velocity.y=Math.max(this.velocity.y,6);this.grounded=false;}}this.exhaust(.1);this.onDamage(amount,reason);return amount;
 }
 collision(x=this.position.x,y=this.position.y,z=this.position.z){return this.world.collides(x,y,z,.6,this.bodyHeight);}
 moveAxis(axis,value){if(!value)return false;const steps=Math.max(1,Math.ceil(Math.abs(value)/.15)),inc=value/steps;
  substep:for(let i=0;i<steps;i++){const before=this.position[axis];this.position[axis]+=inc;
   if(this.collision()){
    this.position[axis]=before;
    if(axis!=='y'&&this.grounded&&!this.flying&&this.velocity.y<=0){
     for(const height of [.5,.6]){const oldY=this.position.y;let clearance=true;for(let d=.1;d<=height+.001;d+=.1)if(this.collision(this.position.x,oldY+d,this.position.z)){clearance=false;break;}if(!clearance)continue;this.position.y=oldY+height;this.position[axis]+=inc;if(!this.collision()){this.moveAxis('y',-height);this.stepOffset+=this.position.y-oldY;continue substep;}this.position.y=oldY;this.position[axis]=before;}
    }
    let lo=0,hi=1;for(let n=0;n<14;n++){const mid=(lo+hi)/2;this.position[axis]=before+inc*mid;if(this.collision())hi=mid;else lo=mid;}this.position[axis]=before+inc*lo;
    if(axis==='y'&&inc<0){if(!this.grounded){const fall=this.fallStart-this.position.y;if(fall>3&&!this.water)this.damage(Math.ceil(fall-3-.001),'a long fall');this.onLand(Math.max(0,-this.velocity.y),fall);}this.grounded=true;this.fallStart=this.position.y;}
    this.velocity[axis]=0;return true;
   }
  }return false;
 }
 tick(dt){
  this.damageTimer=Math.max(0,this.damageTimer-dt);this.hurtTime=Math.max(0,this.hurtTime-dt);this.jumpDelay=Math.max(0,this.jumpDelay-dt);if(this.vehicle){this.blockTime=this.blocking?this.blockTime+dt:0;this.vehicle.tick(dt,this);this.lava=false;this.survivalTick(dt);return;}const k=this.keys,p=this.position;
  this.water=this.world.waterAt(p.x,p.y+.4,p.z);this.lava=this.world.get(p.x,p.y+.4,p.z)===B.LAVA;this.eyeWater=this.world.waterAt(p.x,p.y+this.eyeHeight,p.z);
  this.sneaking=!!(k.ShiftLeft||k.ShiftRight)&&!this.flying;this.bodyHeight=this.sneaking?1.5:1.8;
  if(!this.sneaking&&this.collision()){this.sneaking=true;this.bodyHeight=1.5;}
  let forward=(k.KeyW?1:0)-(k.KeyS?1:0)-this.touchMove.z,side=(k.KeyD?1:0)-(k.KeyA?1:0)+this.touchMove.x;
  this.sprinting=!!(k.ControlLeft||k.ControlRight)&&forward>0&&!this.sneaking&&!this.blocking&&(this.mode==='creative'||this.hunger>6);
  const length=Math.max(1,Math.hypot(forward,side));forward/=length;side/=length;
  const moving=forward!==0||side!==0,ice=this.world.get(p.x,p.y-.05,p.z)===B.ICE;
  let speed=this.flying?(this.sprinting?21.78:10.89):this.lava?1.3:this.water?(this.diveUpgrade?3.1:2.2):this.sneaking?1.295:this.sprinting?5.612:4.317;
  if(this.blocking||this.usingItem)speed*=.2;
  const tx=(-Math.sin(this.yaw)*forward+Math.cos(this.yaw)*side)*speed,tz=(-Math.cos(this.yaw)*forward-Math.sin(this.yaw)*side)*speed;
  const blend=this.flying?.35:this.water?.2:this.grounded?(ice?.07:.454):.075;
  this.velocity.x=THREE.MathUtils.lerp(this.velocity.x,tx,blend);this.velocity.z=THREE.MathUtils.lerp(this.velocity.z,tz,blend);
  if(!moving){const friction=this.grounded?(ice?.98:.546):this.flying?.6:.91;this.velocity.x*=friction;this.velocity.z*=friction;}
  this.climbing=!!(BLOCKS[this.world.get(p.x,p.y,p.z)]?.climb||BLOCKS[this.world.get(p.x,p.y+1,p.z)]?.climb);
  if(this.flying){this.velocity.y=((k.Space?1:0)-(k.ShiftLeft?1:0))*speed;this.grounded=false;this.fallStart=p.y;}
  else if(this.water||this.lava){this.velocity.y*=this.lava?.5:.8;this.velocity.y-=.4;if(k.Space)this.velocity.y=Math.min(4,this.velocity.y+1.1);this.fallStart=p.y;}
  else if(this.climbing){this.velocity.y=Math.max(this.velocity.y,this.sneaking?0:-3);if(k.Space||moving)this.velocity.y=2.8;this.fallStart=p.y;}
  else if((this.jumpQueued||k.Space)&&this.grounded&&this.jumpDelay===0){this.velocity.y=8.4;this.grounded=false;this.jumpDelay=.5;this.exhaust(this.sprinting?.2:.05);if(this.sprinting){this.velocity.x-=Math.sin(this.yaw)*4;this.velocity.z-=Math.cos(this.yaw)*4;}}
  this.jumpQueued=false;
  let dx=this.velocity.x*dt,dz=this.velocity.z*dt;
  if(this.sneaking&&this.grounded){const supported=(x,z)=>this.world.collides(x,p.y-.6,z,.6,this.bodyHeight);while(Math.abs(dx)>.0001&&!supported(p.x+dx,p.z))dx=Math.abs(dx)<=.025?0:dx-Math.sign(dx)*.025;while(Math.abs(dz)>.0001&&!supported(p.x,p.z+dz))dz=Math.abs(dz)<=.025?0:dz-Math.sign(dz)*.025;while(Math.abs(dx)+Math.abs(dz)>.0001&&!supported(p.x+dx,p.z+dz)){dx=Math.abs(dx)<=.025?0:dx-Math.sign(dx)*.025;dz=Math.abs(dz)<=.025?0:dz-Math.sign(dz)*.025;}}
  const bx=p.x,bz=p.z;this.moveAxis('x',dx);this.moveAxis('z',dz);
  if(!this.flying&&this.velocity.y<=0)this.grounded=this.collision(p.x,p.y-.002,p.z);
  if(this.velocity.y>0)this.grounded=false;
  if(this.grounded)this.fallStart=p.y;else this.fallStart=Math.max(this.fallStart,p.y);
  this.moveAxis('y',this.velocity.y*dt);
  if(!this.flying&&!this.water&&!this.lava&&!this.climbing)this.velocity.y=Math.max(-78.4,(this.velocity.y-1.6)*.98);
  if(this.flying&&this.collision(p.x,p.y-.002,p.z)&&this.velocity.y<=0){this.flying=false;this.grounded=true;}
  if(p.y<1){p.set(8,this.world.surface(8,16)+.02,16);this.velocity.set(0,0,0);this.previous.copy(p);}
  const distance=Math.hypot(p.x-bx,p.z-bz);if(this.grounded&&distance>.005){this.walk+=distance;const step=Math.floor(this.walk/1.8);if(step!==this.lastStep){this.lastStep=step;this.onStep(this.world.get(p.x,p.y-.05,p.z));}if(this.sprinting)this.exhaust(distance*.1);}else if(this.water)this.exhaust(distance*.01);
  this.blockTime=this.blocking?this.blockTime+dt:0;
  this.survivalTick(dt);
 }
 survivalTick(dt){
  if(this.mode==='survival'){
   while(this.exhaustion>=4){this.exhaustion-=4;if(this.saturation>0)this.saturation=Math.max(0,this.saturation-1);else this.hunger=Math.max(0,this.hunger-1);}
   if(this.eyeWater){this.air=Math.max(0,this.air-dt*20/(this.diveUpgrade?30:15));if(this.air===0){this.drownClock+=dt;if(this.drownClock>=1){this.damage(2,'drowning');this.drownClock=0;}}}else{this.air=Math.min(20,this.air+dt*8);this.drownClock=0;}
   if(this.lava){this.fireTime=15;this.damage(4,'lava');}else if(this.water){this.fireTime=0;this.fireClock=0;}else if(this.fireTime>0){this.fireTime=Math.max(0,this.fireTime-dt);this.fireClock+=dt;if(this.fireClock>=1){this.fireClock=0;this.damage(1,'fire');}}
   if(this.hungerEffect>0){this.hungerEffect=Math.max(0,this.hungerEffect-dt);this.exhaust(dt*.1);}
   if(this.hunger>=18&&this.health<20){this.regenTimer+=dt;const fast=this.hunger===20&&this.saturation>0;if(this.regenTimer>=(fast?.5:4)){const healed=fast?Math.min(this.saturation,6)/6:1;this.health=Math.min(20,this.health+healed);this.exhaust(healed*6);this.regenTimer=0;}}else this.regenTimer=0;
   if(this.hunger===0){this.starveTimer+=dt;if(this.starveTimer>=4){if(this.health>1)this.damage(1,'starvation');this.starveTimer=0;}}else this.starveTimer=0;
  }
 }
 update(dt){
  if(this.previous.distanceToSquared(this.position)>16)this.previous.copy(this.position);this.accumulator+=Math.min(dt,.25);
  while(this.accumulator>=.05){this.previous.copy(this.position);this.previousWalk=this.walk;this.tick(.05);this.accumulator-=.05;}
  const alpha=this.accumulator/.05;this.renderWalk=THREE.MathUtils.lerp(this.previousWalk,this.walk,alpha);this.renderPosition.lerpVectors(this.previous,this.position,alpha);this.stepOffset*=Math.exp(-dt*16);const moving=Math.hypot(this.velocity.x,this.velocity.z);const bob=this.grounded&&this.settings?.viewBobbing!==false&&!this.settings?.reducedMotion?Math.sin(this.renderWalk*3.4)*Math.min(.035,moving*.008):0;
  this.eyeHeight=THREE.MathUtils.lerp(this.eyeHeight,this.vehicle?1.02:this.sneaking?1.27:1.62,1-Math.exp(-dt*14));this.camera.position.copy(this.renderPosition);this.camera.position.y+=this.eyeHeight+bob-Math.min(.3,this.stepOffset*.45);
  this.camera.rotation.order='YXZ';this.camera.rotation.set(this.pitch,this.yaw,this.settings?.reducedMotion?0:Math.sin(this.hurtTime/.35*Math.PI)*.055);if(this.settings){const bow=this.usingItem&&this.inventory?.held?.id==='bow',targetFov=(this.settings.fov+(this.sprinting&&!this.settings.reducedMotion?7:0))*(this.observing?.55:bow?1-Math.min(1,this.useTime||0)**2*.15:1);this.camera.fov=THREE.MathUtils.lerp(this.camera.fov,targetFov,1-Math.exp(-dt*8));this.camera.updateProjectionMatrix();}
 }
}
