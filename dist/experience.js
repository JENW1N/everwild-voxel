import {ITEMS} from './blocks.js?v=22';

// Presentation state never changes movement speeds, attack timing or item selection.
export class Experience {
 constructor(a){
  this.a=a;this.clock=0;this.pickups=new Map();this.lastWater=null;
  this.arrival=document.createElement('div');this.arrival.id='world-arrival';this.arrival.className='hidden';this.arrival.setAttribute('role','status');this.arrival.innerHTML='<div><span class="arrival-eyebrow">Loading world</span><h2></h2><p></p><i><b></b></i></div>';document.body.append(this.arrival);
  this.feed=document.createElement('div');this.feed.id='pickup-feed';this.feed.setAttribute('aria-label','Collected items');document.getElementById('hud').append(this.feed);
  this.announce=document.createElement('div');this.announce.className='sr-only';this.announce.setAttribute('aria-live','polite');document.body.append(this.announce);
  this.saved=document.createElement('div');this.saved.id='save-indicator';this.saved.textContent='World saved';document.getElementById('hud').append(this.saved);
  const hit=document.createElement('span');hit.id='hit-confirm';document.getElementById('crosshair').append(hit);this.hit=hit;
  a.effects.onPickup=(id,count)=>this.pickup(id,count);
  a.player.onLand=speed=>{if(a.arriving||!a.playing||a.player.water||a.player.flying)return;a.hand.land(speed);a.audio.land(a.world.get(a.player.position.x,a.player.position.y-.05,a.player.position.z),speed);};
  const onHit=a.creatures.onHit;a.creatures.onHit=(e,damage,options)=>{onHit?.(e,damage,options);if(!a.combat&&a.creatureTarget?.entity===e){this.hitUntil=this.clock+.16;this.hit.classList.add('show');}};
  const save=a.save;a.save=()=>{const result=save();if(result){this.savedUntil=this.clock+2;this.saved.classList.add('show');}return result;};
  // Swallow input during mesh warmup, including hotbar/touch and browser key actions.
  for(const type of['keydown','mousedown','pointerdown','touchstart','mousemove','pointermove','touchmove','wheel','click'])window.addEventListener(type,e=>{if(!a.arriving)return;e.preventDefault();e.stopImmediatePropagation();},{capture:true,passive:false});
  const clear=()=>{a.player.keys={};a.player.touchMove={x:0,z:0};a.player.jumpQueued=false;a.player.jumpBuffer=a.player.groundGrace=0;a.mouseDown=a.mouseRight=false;a.cancelUse();};
  addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden){clear();if(a.playing&&!a.paused&&!a.arriving)a.ui.pause();}});
 }
 arrive(label){
  const a=this.a,p=a.player;a.arriving=true;a.mouseDown=a.mouseRight=false;a.cancelUse();a.clearMining();a.target=a.creatureTarget=null;p.keys={};p.touchMove={x:0,z:0};a.resetTouch?.();p.jumpQueued=false;p.jumpBuffer=p.groundGrace=p.shoreCooldown=0;p.lastJump=0;p.jumpDelay=0;p.accumulator=0;p.previous.copy(p.position);p.renderPosition.copy(p.position);p.previousWalk=p.walk;p.sprinting=p.sneaking=p.observing=false;p.hurtTime=0;p.stepOffset=0;p.bodyHeight=1.8;if(p.collision())p.bodyHeight=1.5;p.grounded=p.collision(p.position.x,p.position.y-.025,p.position.z);p.eyeHeight=p.vehicle?1.02:1.62;p.camera.fov=a.settings.fov;p.camera.updateProjectionMatrix();p.water=a.world.submergedAt(p.position.x,p.position.y+.4,p.position.z);p.eyeWater=a.world.submergedAt(p.position.x,p.position.y+p.eyeHeight,p.position.z);a.audio.underwater(p.eyeWater);a.audio.shoreProbeAt=0;a.hand.reset(p);document.getElementById('hurt').style.opacity='0';this.lastWater=null;this.waterStable=0;this.splashCooldown=0;this.pickups.clear();this.feed.replaceChildren();this.hit.classList.remove('show');this.hitUntil=0;this.saved.classList.remove('show');this.arrival.querySelector('h2').textContent=a.worldName||'New World';this.arrival.querySelector('p').textContent=label;this.arrival.className='';this.arrival.style.opacity='1';this.arrival.style.pointerEvents='auto';this.arrival.querySelector('b').style.width='0%';this.fade=0;p.update(0);
 }
 pickup(id,count){
  const key=String(id),old=this.pickups.get(key),entry=old||{id,count:0,node:document.createElement('div')};entry.count+=count;entry.until=this.clock+3.2;if(!old){const icon=document.createElement('img');icon.src=this.a.ui.icon(id);icon.alt='';const label=document.createElement('span');entry.node.append(icon,label);this.feed.append(entry.node);this.pickups.set(key,entry);}entry.node.lastChild.textContent=`+${entry.count} ${ITEMS[id]?.name||'Item'}`;entry.node.classList.remove('leaving');this.announcementPending=true;
  while(this.pickups.size>4){const first=this.pickups.keys().next().value;this.pickups.get(first).node.remove();this.pickups.delete(first);}
 }
 update(dt){
  this.clock+=dt;const a=this.a,p=a.player;document.body.classList.toggle('show-navigation',a.inventory.held?.id==='compass'||a.inventory.offhand[0]?.id==='compass'||!!a.settings.navigation);document.body.classList.toggle('reduced-motion',!!a.settings.reducedMotion);document.body.classList.toggle('reduced-flashes',!!a.settings.reducedFlashes);a.sky.reducedFlashes=a.settings.reducedFlashes;
  if(a.arriving){a.chunks.update(p.position.x,p.position.z);const pending=new Set(a.chunks.queue.map(q=>a.world.key(q[0],q[1])));const cx=Math.floor(p.position.x/16),cz=Math.floor(p.position.z/16);let ready=0;for(let dx=-2;dx<=2;dx++)for(let dz=-2;dz<=2;dz++)if(a.chunks.meshes.has(a.world.key(cx+dx,cz+dz))&&!pending.has(a.world.key(cx+dx,cz+dz)))ready++;this.arrival.querySelector('b').style.width=ready/25*100+'%';if(ready===25){a.arriving=false;this.fade=a.settings.reducedMotion?.01:.5;this.arrival.style.pointerEvents='none';if(document.hidden&&!a.paused)a.ui.pause();}}
  if(this.fade>0){this.fade=Math.max(0,this.fade-dt);this.arrival.style.opacity=String(Math.min(1,this.fade/.5));if(!this.fade)this.arrival.classList.add('hidden');}
  if(this.hitUntil<=this.clock)this.hit.classList.remove('show');if(this.savedUntil<=this.clock||!a.playing)this.saved.classList.remove('show');
  for(const[key,e]of this.pickups){e.node.classList.toggle('leaving',e.until-this.clock<.35);if(this.clock>=e.until){e.node.remove();this.pickups.delete(key);}}
  if(this.announcementPending&&this.clock>(this.lastAnnouncement||0)+.8){this.announce.textContent=[...this.pickups.values()].map(e=>e.node.textContent).join(', ');this.announcementPending=false;this.lastAnnouncement=this.clock;}
  this.splashCooldown=Math.max(0,(this.splashCooldown||0)-dt);
  if(a.playing&&!a.paused&&!a.arriving){const wet=a.world.submergedAt(p.position.x,p.position.y+.65,p.position.z);if(this.lastWater===null)this.lastWater=wet;if(wet===this.lastWater)this.waterStable=0;else{this.waterStable=(this.waterStable||0)+dt;if(this.waterStable>.16){if(!p.vehicle&&this.splashCooldown===0){const strength=Math.min(2,.5+Math.abs(p.velocity.y)*.08);a.audio.splash(strength);if(wet){const pos=p.position.clone();pos.y+=.65;a.effects.splash(pos,strength);}this.splashCooldown=.9;}this.lastWater=wet;this.waterStable=0;}}}else{this.lastWater=null;this.waterStable=0;}
  if(a.view||a.paused)a.hand.swingTime=0;
 }
}
