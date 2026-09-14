import * as THREE from 'three';
import {playerModel} from './pixel-ui.js?v=22';
import {applySkin,disposeSkin} from './skins.js?v=22';

const clamp=THREE.MathUtils.clamp;
const randomFor=key=>{let n=[...key].reduce((v,c)=>(Math.imul(v,31)+c.charCodeAt(0))|0,17);return()=>{n=(Math.imul(n,1664525)+1013904223)|0;return(n>>>0)/4294967296;};};

export class VictorySequence {
  constructor(online){
    this.online=online;this.a=online.a;this.active=false;this.seen=null;this.presentation=0;
    this.motion=matchMedia('(prefers-reduced-motion: reduce)');
    this.panel=document.createElement('section');this.panel.id='victory-sequence';this.panel.className='hidden';
    this.panel.setAttribute('aria-describedby','victory-nametag victory-subtitle');this.panel.setAttribute('role','dialog');this.panel.setAttribute('aria-modal','true');this.panel.setAttribute('aria-labelledby','victory-title');
    this.panel.innerHTML='<div class="victory-rays" aria-hidden="true"></div><div class="victory-frame" aria-hidden="true"></div><header class="victory-heading"><span id="victory-mode"></span><h2 id="victory-title">VICTORY</h2><p id="victory-subtitle"></p></header><div id="victory-stage" aria-hidden="true"></div><div class="victory-nametag" id="victory-nametag"></div><footer class="victory-footer"><span id="victory-lobby"></span><button id="victory-continue">Continue <kbd>↵</kbd></button></footer>';
    document.body.append(this.panel);this.stage=this.panel.querySelector('#victory-stage');this.tag=this.panel.querySelector('#victory-nametag');this.button=this.panel.querySelector('button');
    this.button.onclick=()=>this.hide(true);
    document.addEventListener('keydown',e=>{if(!this.active)return;if(['Escape','Enter','Space'].includes(e.code))this.hide(true);else if(e.code==='Tab')this.button.focus({preventScroll:true});e.preventDefault();e.stopImmediatePropagation();},true);
    document.addEventListener('mousedown',e=>{if(this.active&&document.pointerLockElement&&this.age>.7){e.preventDefault();e.stopImmediatePropagation();this.hide(true);}},true);
    this.motion.addEventListener('change',()=>{if(this.active)this.panel.classList.toggle('reduced-motion',this.reducedMotion);});
  }
  get reducedMotion(){return this.motion.matches||!!this.a.settings.reducedMotion;}
  accept(data){
    const result=data.server.victory;
    if(data.server.phase!=='finished'||!result){if(this.active)this.hide();return;}
    this.clock={now:data.now,at:performance.now()};
    if(this.seen===result.id)return;
    this.seen=result.id;this.result=result;this.age=Math.max(0,(data.now-result.startedAt)/1000);
    if(this.age>=result.duration/1000)return;
    this.wasPaused=this.a.paused;this.oldKind=this.a.ui.kind;this.oldFocus=document.activeElement;
    this.active=true;this.presentation++;this.a.paused=true;this.a.player.keys={};this.a.resetTouch?.();this.a.mouseDown=this.a.mouseRight=false;
    this.a.clearMining();this.a.cancelUse?.();
    this.panel.classList.remove('hidden');this.panel.classList.toggle('reduced-motion',this.reducedMotion);this.panel.classList.toggle('is-draw',!result.winner);document.body.classList.add('celebrating');
    this.panel.querySelector('#victory-mode').textContent=data.server.name+' · ROUND '+data.server.round;
    this.panel.querySelector('#victory-title').textContent=result.winner?'VICTORY':'DRAW';
    this.panel.querySelector('#victory-subtitle').textContent=result.winner?(result.winner.id===data.self.id?'You are the last one standing!':'The last one standing'):'No one left standing. One more round?';
    this.tag.textContent=result.winner?.name||'HONORS EVEN';this.panel.setAttribute('aria-label',result.winner?result.winner.name+' wins '+data.server.name:'Round ended in a draw');
    this.button.focus({preventScroll:true});this.resetAt=data.server.resetAt;
    try{this.prepareScene(result);}catch(error){console.warn('Winner stage unavailable:',error.message);this.stage.replaceChildren();this.renderer?.dispose();this.renderer=null;this.panel.classList.add('stage-fallback');}
    this.playFanfare();this.update();
  }
  prepareScene(result){
    if(!this.renderer){
      this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.15;this.stage.append(this.renderer.domElement);
      this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(34,1,.1,40);
      this.scene.add(new THREE.HemisphereLight(0xe5f3ff,0x343145,2.5));
      const key=new THREE.DirectionalLight(0xffead0,3.7);key.position.set(-3,5,5);this.scene.add(key);
      const rim=new THREE.DirectionalLight(0x66eed5,3);rim.position.set(3,2,-2);this.scene.add(rim);
      this.hero=playerModel();this.scene.add(this.hero);
      const cube=new THREE.BoxGeometry(1,1,1),gold=new THREE.MeshStandardMaterial({color:0xe7bd55,metalness:.55,roughness:.32}),dark=new THREE.MeshStandardMaterial({color:0x152839,metalness:.25,roughness:.6});
      this.podium=new THREE.Group();for(const [size,y,material]of [[[2.1,.22,1.75],-.16,dark],[[1.85,.065,1.55],-.018,gold],[[2.25,.04,1.9],-.28,gold]]){const block=new THREE.Mesh(cube,material);block.scale.set(...size);block.position.y=y;this.podium.add(block);}this.scene.add(this.podium);
      this.crown=new THREE.Group();for(const [x,y,w,h]of [[0,0,.65,.1],[-.27,.14,.11,.23],[0,.2,.11,.33],[.27,.14,.11,.23]]){const part=new THREE.Mesh(cube,gold);part.scale.set(w,h,.15);part.position.set(x,y,0);this.crown.add(part);}this.scene.add(this.crown);
      this.particles=new THREE.InstancedMesh(cube,new THREE.MeshBasicMaterial({color:0xffffff}),240);this.particles.instanceMatrix.setUsage(THREE.DynamicDrawUsage);this.particles.frustumCulled=false;this.scene.add(this.particles);this.transform=new THREE.Object3D();
      this.glow=new THREE.Mesh(new THREE.RingGeometry(.88,.92,64),new THREE.MeshBasicMaterial({color:0xfbd173,transparent:true,opacity:.55,side:THREE.DoubleSide}));this.glow.rotation.x=-Math.PI/2;this.glow.position.y=.03;this.scene.add(this.glow);
    }
    this.panel.classList.remove('stage-fallback');disposeSkin(this.hero);this.hero.visible=false;this.crown.visible=!!result.winner;
    if(result.winner){const id=result.id,presentation=this.presentation;applySkin(this.hero,result.winner).then(()=>{if(this.active&&this.presentation===presentation&&this.result?.id===id)this.hero.visible=true;});}
    const random=randomFor(result.id),palette=[0xffdc73,0xfff5c4,0x73f4cb,0x65bfea,0xffa05c];
    this.bits=Array.from({length:240},(_,i)=>{this.particles.setColorAt(i,new THREE.Color(palette[Math.floor(random()*palette.length)]));const burst=Math.floor(i/40),angle=random()*Math.PI*2,speed=.6+random()*1.15;return{start:.35+burst*1.15,x:(burst%2?1:-1)*(1.45+random()*.65),y:1.3+random()*1.3,vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed+.45,z:-.5-random()*1.5,spin:random()*7,size:.025+random()*.045};});this.particles.instanceColor.needsUpdate=true;
  }
  playFanfare(){
    this.notes=[];const audio=this.a.audio,ctx=audio.ctx;if(!ctx){const id=this.result.id,presentation=this.presentation;audio.init().then(()=>{if(this.active&&this.presentation===presentation&&this.result?.id===id){this.update();if(this.active)this.playFanfare();}}).catch(()=>{});return;}if(ctx.state!=='running')return;
    const melody=this.result.winner?[[0,523,.16],[.14,659,.16],[.28,784,.25],[.58,1047,.65],[.58,659,.65],[.58,784,.65]]:[[0,392,.2],[.2,523,.35]];
    for(const [offset,hz,length]of melody){const delay=offset+.1-this.age;if(delay<-.1)continue;const at=ctx.currentTime+Math.max(0,delay),tone=ctx.createOscillator(),gain=ctx.createGain();tone.type='triangle';tone.frequency.value=hz;gain.gain.setValueAtTime(0,at);gain.gain.linearRampToValueAtTime(.07,at+.018);gain.gain.exponentialRampToValueAtTime(.001,at+length);tone.connect(gain);gain.connect(audio.master);if(audio.track(tone,[gain])){tone.start(at);tone.stop(at+length+.02);this.notes.push(tone);}else{tone.disconnect();gain.disconnect();}}
  }
  update(){
    if(!this.active)return;this.a.paused=true;
    this.age=Math.max(this.age,(this.clock.now+performance.now()-this.clock.at-this.result.startedAt)/1000);
    if(this.age>=this.result.duration/1000){this.hide();return;}
    const time=this.age,reduced=this.reducedMotion;this.panel.classList.toggle('reduced-motion',reduced);this.panel.style.setProperty('--victory-in',String(reduced?1:clamp(time/.55,0,1)));this.panel.style.setProperty('--victory-out',String(clamp((this.result.duration/1000-time)/.55,0,1)));
    this.panel.querySelector('#victory-lobby').textContent='Returning to lobby in '+Math.max(0,Math.ceil((this.resetAt-this.result.startedAt)/1000-time))+'s';
    if(!this.renderer)return;
    const w=this.stage.clientWidth,h=this.stage.clientHeight;if(this.width!==w||this.height!==h){this.width=w;this.height=h;this.renderer.setSize(w,h,false);this.camera.aspect=w/Math.max(1,h);this.camera.updateProjectionMatrix();}
    const intro=reduced?1:1-Math.pow(1-clamp(time/1.15,0,1),3);this.camera.position.set(0,1.7,6.3+(1-intro)*1.1);this.camera.lookAt(0,1.25,0);
    this.hero.rotation.y=reduced?-.16:-.22+Math.sin(time*.8)*.24+(1-intro)*Math.PI*.75;
    this.hero.position.y=reduced?0:Math.max(0,Math.sin(Math.min(1,time/1.15)*Math.PI))*.24;
    const d=this.hero.userData;d.head.rotation.set(0,reduced?.08:Math.sin(time*.9)*.1,0);d.body.rotation.z=reduced?0:Math.sin(time*2.2)*.028;
    d.arms[0].rotation.set(-.3,0,2.35+(reduced?0:Math.sin(time*6)*.13));d.arms[1].rotation.set(.08,0,-.18);d.legs[0].rotation.z=.065;d.legs[1].rotation.z=-.065;
    this.crown.position.set(0,2.5+(reduced?0:Math.sin(time*2)*.055),0);this.crown.rotation.y=this.hero.rotation.y;this.podium.rotation.y=-.18;this.glow.scale.setScalar(reduced?1:1+Math.sin(time*2)*.04);
    this.particles.visible=!reduced&&!this.a.settings.reducedFlashes&&!!this.result.winner;
    if(this.particles.visible){for(let i=0;i<this.bits.length;i++){const b=this.bits[i],age=time-b.start,alive=age>0&&age<3.6,t=this.transform;t.position.set(b.x+b.vx*age,b.y+b.vy*age-.55*age*age,b.z);t.rotation.set(age*b.spin,age*2,b.spin+age);t.scale.set(alive?b.size:0,alive?b.size*.5:0,alive?b.size*.25:0);t.updateMatrix();this.particles.setMatrixAt(i,t.matrix);}this.particles.instanceMatrix.needsUpdate=true;}
    this.renderer.render(this.scene,this.camera);
    const tagPosition=new THREE.Vector3(0,2.99,0).project(this.camera);this.tag.style.top=((1-tagPosition.y)*.5*h+this.stage.offsetTop)+'px';
  }
  hide(user=false){
    if(!this.active)return;this.active=false;this.presentation++;this.panel.classList.add('hidden');document.body.classList.remove('celebrating');for(const tone of this.notes||[])try{tone.stop();}catch{}this.notes=[];
    this.a.paused=this.a.ui.kind===this.oldKind?this.wasPaused:!!this.a.ui.kind;
    if(this.hero)disposeSkin(this.hero);
    if(user&&this.online.active&&!this.a.paused)this.a.lock();
    if(this.oldFocus?.isConnected&&!this.panel.contains(this.oldFocus))this.oldFocus.focus({preventScroll:true});
  }
  clear(){this.hide();this.seen=null;this.result=null;}
}
