import * as THREE from 'three';
const label=amount=>String(Math.round(amount*10)/10);
export class CombatFeedback{
  constructor(a){
    this.a=a;this.items=[];this.pool=[];this.hitUntil=0;this.hurtUntil=0;
    this.root=document.createElement('div');this.root.id='combat-feedback';this.root.setAttribute('aria-hidden','true');
    this.root.innerHTML='<div id="combat-hit"><i></i><i></i><i></i><i></i></div><div id="combat-direction"></div><div id="combat-received"></div>';
    document.getElementById('hud').append(this.root);this.hit=this.root.querySelector('#combat-hit');this.direction=this.root.querySelector('#combat-direction');this.received=this.root.querySelector('#combat-received');
  }
  confirm(critical=false,blocked=false){this.hitUntil=performance.now()+220;this.hit.className=blocked?'blocked':critical?'critical':'';this.hit.dataset.label=blocked?'BLOCKED':'';if(!blocked)this.a.audio.tone(critical?940:720,.045,'sine',.025);}
  damage(position,amount,options={}){
    if(!(amount>0)||!Number.isFinite(amount)||!this.a.playing)return;
    if(options.dimension&&options.dimension!==(this.a.online?.active?this.a.online.dimension:this.a.journey?.dimension))return;
    const point=new THREE.Vector3(position.x,position.y,position.z);if(point.distanceTo(this.a.player.position)>32)return;
    if(this.items.length>=24)this.recycle(this.items.shift());
    const element=this.pool.pop()||document.createElement('span');element.className='combat-number'+(options.critical?' critical':'');element.textContent=(options.critical?'✦ ':'')+'−'+label(amount);this.root.append(element);
    this.items.push({element,point,at:performance.now(),visible:true,nextCheck:0,offset:(this.items.length%3-1)*.14});
    if(options.mine)this.confirm(options.critical);
  }
  incoming(amount,source){if(!(amount>0))return;this.hurtUntil=performance.now()+800;this.source=source&&Number.isFinite(source.x)&&Number.isFinite(source.z)?{x:source.x,z:source.z}:null;this.received.textContent='−'+label(amount);}
  recycle(item){item.element.remove();if(this.pool.length<24)this.pool.push(item.element);}
  clear(){for(const item of this.items)this.recycle(item);this.items=[];this.hitUntil=this.hurtUntil=0;this.root.style.display='none';}
  update(){
    const a=this.a,now=performance.now(),key=(a.online?.active?a.online.dimension+':'+a.online.epoch:'solo:'+a.journey?.dimension);
    if(this.world!==a.world||this.key!==key){this.clear();this.world=a.world;this.key=key;}
    const visible=a.playing&&!a.paused&&!a.online?.victory.active;this.root.style.display=visible?'':'none';
    this.hit.style.opacity=now<this.hitUntil?'1':'0';const incoming=now<this.hurtUntil&&!a.online?.spectating;
    this.received.style.opacity=incoming?String(Math.min(1,(this.hurtUntil-now)/180)):'0';this.direction.style.opacity=incoming&&this.source?'.8':'0';
    if(incoming&&this.source){const p=a.player,angle=Math.atan2(this.source.x-p.position.x,-(this.source.z-p.position.z))+p.yaw;this.direction.style.transform='translate(-50%,-50%) rotate('+angle+'rad)';}
    for(const item of [...this.items]){
      const age=(now-item.at)/1000;if(age>1){this.items.splice(this.items.indexOf(item),1);this.recycle(item);continue;}
      if(!visible)continue;const p=item.point.clone();p.x+=item.offset;p.y+=a.settings.reducedMotion?0:age*.65;
      if(now>item.nextCheck){const delta=p.clone().sub(a.camera.position),distance=delta.length();const block=a.world.ray(a.camera.position,delta.normalize(),Math.max(0,distance-.15),false,true);item.visible=!block;item.nextCheck=now+120;}
      const screen=p.project(a.camera),shown=item.visible&&screen.z>=-1&&screen.z<=1&&Math.abs(screen.x)<1.1&&Math.abs(screen.y)<1.1;
      item.element.style.display=shown?'':'none';item.element.style.left=(screen.x*.5+.5)*innerWidth+'px';item.element.style.top=(.5-screen.y*.5)*innerHeight+'px';item.element.style.opacity=String(Math.min(1,(1-age)*3));
    }
  }
}
