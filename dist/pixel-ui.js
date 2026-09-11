import * as THREE from 'three';
import {ITEMS} from './blocks.js?v=8';

const patterns={
 heart:['01100110','12211221','12322221','12222221','01222210','00122100','00011000','00000000'],
 hunger:['00001100','00012210','00123321','01122221','12222110','13211000','01100000','00000000'],
 armor:['11000011','12100121','12211221','01222210','01222210','01222210','01111110','00000000'],
 bubble:['00111100','01222210','12322221','12222221','12222221','01222210','00111100','00000000']
};
export function hudIcon(kind,fill=2){const c=document.createElement('canvas');c.width=c.height=9;const ctx=c.getContext('2d'),colors={heart:['','#160e0e','#e62f3e','#ff9694'],hunger:['','#27180f','#a76b40','#e9b57d'],armor:['','#171717','#bfc4c6','#f4f5f6'],bubble:['','#24598d','#4aa4df','#c6f4ff']}[kind];
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){let p=+patterns[kind][y][x];if(!p)continue;ctx.fillStyle=p===1?colors[1]:fill===0||fill===1&&x>=4?'#352c2c':colors[p];ctx.fillRect(x,y,1,1);}return c.toDataURL();}

function skinTexture(face=false){const c=document.createElement('canvas');c.width=c.height=16;const p=c.getContext('2d');p.fillStyle='#bb845e';p.fillRect(0,0,16,16);p.fillStyle='#a66f50';for(let i=0;i<30;i++)p.fillRect(i*7%16,i*11%16,1,1);p.fillStyle='#3b2a22';p.fillRect(0,0,16,5);if(face){p.fillRect(0,4,3,4);p.fillRect(13,4,3,4);p.fillStyle='#e8e3d1';p.fillRect(3,7,4,2);p.fillRect(10,7,4,2);p.fillStyle='#356d73';p.fillRect(5,7,2,2);p.fillRect(10,7,2,2);p.fillStyle='#995e48';p.fillRect(7,9,3,3);p.fillStyle='#533e31';p.fillRect(5,12,6,2);}else{p.fillRect(0,0,16,13);}const t=new THREE.CanvasTexture(c);t.magFilter=t.minFilter=THREE.NearestFilter;t.colorSpace=THREE.SRGBColorSpace;return t;}
export function playerModel(){const root=new THREE.Group(),body=new THREE.Group();root.add(body);const mesh=(size,color,pos,parent=body)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshLambertMaterial({color}));m.position.set(...pos);parent.add(m);return m;};
 const head=mesh([.5,.5,.5],0xffffff,[0,1.5,0]);const back=skinTexture(),front=skinTexture(true);head.material=Array.from({length:6},(_,i)=>new THREE.MeshLambertMaterial({map:i===4?front:back}));
 const torso=mesh([.5,.75,.25],0x379393,[0,.875,0]);mesh([.15,.12,.258],0xb7815e,[0,.29,0],torso);
 const arms=[mesh([.25,.75,.25],0xb7815e,[-.375,.875,0]),mesh([.25,.75,.25],0xb7815e,[.375,.875,0])];for(const arm of arms)mesh([.255,.25,.255],0x379393,[0,.25,0],arm);
 const legs=[mesh([.25,.75,.25],0x424b83,[-.125,.125,0]),mesh([.25,.75,.25],0x424b83,[.125,.125,0])];for(const leg of legs)mesh([.255,.16,.27],0x45423f,[0,-.29,.008],leg);
 const armor=new THREE.Group();body.add(armor);root.userData={head,arms,legs,armor,armorKey:''};return root;
}
export function dressPlayer(model,inventory){const data=model.userData,key=inventory.armor.map(s=>s?.id||'').join(',');if(key===data.armorKey)return;data.armorKey=key;for(const m of [...data.armor.children]){m.geometry.dispose();m.material.dispose();data.armor.remove(m);}const color=id=>id.startsWith('diamond')?0x55ced2:id.startsWith('gold')?0xeac850:id.startsWith('leather')?0x825137:0xc9cbcb;
 const part=(size,pos,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshLambertMaterial({color:c}));m.position.set(...pos);data.armor.add(m);};
 inventory.armor.forEach((s,i)=>{if(!s)return;const c=color(s.id);if(i===0){part([.55,.18,.55],[0,1.7,0],c);part([.08,.36,.54],[-.235,1.47,0],c);part([.08,.36,.54],[.235,1.47,0],c);}if(i===1){part([.54,.64,.3],[0,.87,0],c);part([.29,.28,.29],[-.375,1.13,0],c);part([.29,.28,.29],[.375,1.13,0],c);}if(i===2){part([.53,.23,.29],[0,.57,0],c);for(const x of[-.125,.125])part([.27,.44,.28],[x,.25,0],c);}if(i===3)for(const x of[-.125,.125])part([.29,.3,.31],[x,-.14,.015],c);});
}
export class AvatarPreview{
 constructor(){this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:false});this.canvas=this.renderer.domElement;this.canvas.className='avatar-canvas';this.renderer.setSize(156,210);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(30,156/210,.01,10);this.camera.position.set(0,1.05,4.5);this.camera.lookAt(0,.8,0);this.scene.add(new THREE.HemisphereLight(0xffffff,0x777777,2.1));const light=new THREE.DirectionalLight(0xffffff,1.5);light.position.set(-3,6,5);this.scene.add(light);this.model=playerModel();this.scene.add(this.model);}
 update(inventory,mouse){dressPlayer(this.model,inventory);const r=this.canvas.getBoundingClientRect(),dx=(mouse.x-r.x-r.width/2)/Math.max(100,r.width),dy=(mouse.y-r.y-r.height/2)/Math.max(100,r.height);this.model.rotation.y=THREE.MathUtils.clamp(dx*.22,-.55,.55);this.model.userData.head.rotation.y=THREE.MathUtils.clamp(dx*.16,-.35,.35);this.model.userData.head.rotation.x=THREE.MathUtils.clamp(dy*.14,-.3,.3);this.renderer.render(this.scene,this.camera);}
}
