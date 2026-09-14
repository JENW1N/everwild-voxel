import{humanoid}from './models.js?v=21';
import * as THREE from 'three';
import {ITEMS} from './blocks.js?v=21';

const patterns={
 heart:['01100110','12211221','12322221','12222221','01222210','00122100','00011000','00000000'],
 hunger:['00001100','00012210','00123321','01122221','12222110','13211000','01100000','00000000'],
 armor:['11000011','12100121','12211221','01222210','01222210','01222210','01111110','00000000'],
 bubble:['00111100','01222210','12322221','12222221','12222221','01222210','00111100','00000000']
};
export function hudIcon(kind,fill=2){const c=document.createElement('canvas');c.width=c.height=9;const ctx=c.getContext('2d'),colors={heart:['','#160e0e','#e62f3e','#ff9694'],hunger:['','#27180f','#a76b40','#e9b57d'],armor:['','#171717','#bfc4c6','#f4f5f6'],bubble:['','#24598d','#4aa4df','#c6f4ff']}[kind];
 for(let y=0;y<8;y++)for(let x=0;x<8;x++){let p=+patterns[kind][y][x];if(!p)continue;ctx.fillStyle=p===1?colors[1]:fill===0||fill===1&&x>=4?'#352c2c':colors[p];ctx.fillRect(x,y,1,1);}return c.toDataURL();}

export function playerModel(){return humanoid('player_classic');}
export function dressPlayer(model,inventory){
 const d=model.userData,key=inventory.armor.map(s=>s?.id||'').join(',');if(key===d.armorKey)return;d.armorKey=key;
 for(const m of d.armorParts){m.removeFromParent();m.geometry.dispose();m.material.dispose();}d.armorParts=[];
 const color=id=>id.startsWith('diamond')?0x55ced2:id.startsWith('gold')?0xeac850:id.startsWith('leather')?0x825137:0xc9cbcb;
 const part=(parent,size,pos,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),new THREE.MeshStandardMaterial({color:c,roughness:.42,metalness:.25}));m.position.set(...pos);m.castShadow=true;parent.add(m);d.armorParts.push(m);};
 inventory.armor.forEach((s,i)=>{if(!s)return;const c=color(s.id);if(i===0){part(d.head,[.55,.16,.55],[0,.47,0],c);part(d.head,[.07,.32,.54],[-.25,.24,0],c);part(d.head,[.07,.32,.54],[.25,.24,0],c);part(d.head,[.55,.39,.06],[0,.25,-.25],c);}if(i===1){part(d.body,[.55,.63,.32],[0,.38,0],c);for(const arm of d.arms)part(arm,[.29,.28,.29],[0,-.06,0],c);}if(i===2){part(d.body,[.54,.20,.29],[0,.055,0],c);for(const leg of d.legs)part(leg,[.28,.42,.29],[0,-.24,0],c);}if(i===3)for(const leg of d.legs)part(leg,[.29,.26,.32],[0,-.62,.015],c);});
}
export class AvatarPreview{
 constructor(){this.renderer=new THREE.WebGLRenderer({alpha:true,antialias:false});this.canvas=this.renderer.domElement;this.canvas.className='avatar-canvas';this.renderer.setSize(156,210);this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(30,156/210,.01,10);this.camera.position.set(0,1.1,4.7);this.camera.lookAt(0,1,0);this.scene.add(new THREE.HemisphereLight(0xffffff,0x777777,2.1));const light=new THREE.DirectionalLight(0xffffff,1.5);light.position.set(-3,6,5);this.scene.add(light);this.model=playerModel();this.scene.add(this.model);}
 update(inventory,mouse){dressPlayer(this.model,this.skinPreview?{armor:[]}:inventory);const r=this.canvas.getBoundingClientRect(),dx=(mouse.x-r.x-r.width/2)/Math.max(100,r.width),dy=(mouse.y-r.y-r.height/2)/Math.max(100,r.height);this.model.rotation.y=(this.rotationOffset||0)+THREE.MathUtils.clamp(dx*.22,-.55,.55);this.model.userData.head.rotation.y=THREE.MathUtils.clamp(dx*.16,-.35,.35);this.model.userData.head.rotation.x=THREE.MathUtils.clamp(dy*.14,-.3,.3);this.renderer.render(this.scene,this.camera);}
}
