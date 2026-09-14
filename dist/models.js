import {mobAttackPose} from './combat-motion.js?v=23';
import * as THREE from 'three';

const materials=new Map(),geometries=new Map();
export function skinMaterial(name){
 if(materials.has(name))return materials.get(name);
 const map=new THREE.TextureLoader().load('./assets/entities/'+name+'.png');map.colorSpace=THREE.SRGBColorSpace;map.magFilter=THREE.NearestFilter;map.minFilter=THREE.NearestMipmapLinearFilter;
 const material=new THREE.MeshStandardMaterial({map,roughness:.9,alphaTest:.5,side:name==='chicken'?THREE.DoubleSide:THREE.FrontSide});materials.set(name,material);return material;
}
export function skinBox(name,dims,uv,inflate=0){
 const [w,h,d]=dims,[u,v]=uv,th=['player_classic','zombie'].includes(name)?64:32,key=[...dims,...uv,inflate,th].join(',');
 if(!geometries.has(key)){
  const g=new THREE.BoxGeometry((w+inflate*2)/16,(h+inflate*2)/16,(d+inflate*2)/16),a=g.attributes.uv;
  // BoxGeometry order: +X, -X, +Y, -Y, +Z (face), -Z.
  const rects=[[u+d+w,v+d,d,h],[u,v+d,d,h],[u+d,v,w,d],[u+d+w,v,w,d],[u+d,v+d,w,h],[u+2*d+w,v+d,w,h]];
  rects.forEach(([x,y,W,H],f)=>{const e=.005,coords=[[x+e,y+e],[x+W-e,y+e],[x+e,y+H-e],[x+W-e,y+H-e]];for(let i=0;i<4;i++)a.setXY(f*4+i,coords[i][0]/64,1-coords[i][1]/th);});geometries.set(key,g);
 }
 const mesh=new THREE.Mesh(geometries.get(key),skinMaterial(name));mesh.userData.skinPart=true;mesh.userData.outerSkin=inflate>0;mesh.castShadow=mesh.receiveShadow=true;return mesh;
}
function joint(parent,x,y,z){const j=new THREE.Group();j.position.set(x,y,z);parent.add(j);return j;}
function part(parent,name,size,uv,pos=[0,0,0],rotation=0,inflate=0){const p=skinBox(name,size,uv,inflate);p.position.set(...pos);p.rotation.x=rotation;parent.add(p);return p;}

export function humanoid(name='player_classic'){
 const root=new THREE.Group(),body=joint(root,0,.75,0),head=joint(body,0,.75,0),arms=[],legs=[];
 part(body,name,[8,12,4],[16,16],[0,.375,0]);part(head,name,[8,8,8],[0,0],[0,.25,0]);
 if(name!=='skeleton')part(head,name,[8,8,8],[32,0],[0,.25,0],0,.25);
 const thin=name==='skeleton',w=thin?2:4;
 for(let i=0;i<2;i++){
  const arm=joint(body,i?-.375:.375,.69,0),leg=joint(root,i?-.125:.125,.75,0);
  part(arm,name,[w,12,thin?2:4],name==='player_classic'&&i?[32,48]:[40,16],[0,-.315,0]);
  part(leg,name,[w,12,thin?2:4],name==='player_classic'&&i?[16,48]:[0,16],[0,-.375,0]);arms.push(arm);legs.push(leg);
  if(name==='player_classic'){
   part(arm,name,[4,12,4],i?[48,48]:[40,32],[0,-.315,0],0,.17);
   part(leg,name,[4,12,4],i?[0,48]:[0,32],[0,-.375,0],0,.17);
  }
 }
 if(name==='player_classic')part(body,name,[8,12,4],[16,32],[0,.375,0],0,.17);
 const armor=new THREE.Group();body.add(armor);root.userData={body,head,arms,legs,armor,armorParts:[],armorKey:'',grip:joint(arms[0],0,-.66,.02)};return root;
}

export function createMobModel(kind){
 if(kind==='zombie'||kind==='skeleton'){const model=humanoid(kind);if(kind==='skeleton'){const bow=new THREE.Group();model.userData.grip.add(bow);bow.rotation.x=1.25;const wood=materials.get('bow-wood')||new THREE.MeshStandardMaterial({color:0x806143,roughness:.9}),string=materials.get('bow-string')||new THREE.MeshStandardMaterial({color:0xd3cbb5,roughness:.8});materials.set('bow-wood',wood);materials.set('bow-string',string);for(const [y,z,angle]of[[0,.12,0],[.19,.07,-.45],[-.19,.07,.45],[.34,-.02,-.65],[-.34,-.02,.65]]){const key='bow-segment';if(!geometries.has(key))geometries.set(key,new THREE.BoxGeometry(.045,.22,.045));const m=new THREE.Mesh(geometries.get(key),wood);m.position.set(0,y,z);m.rotation.x=angle;m.castShadow=true;bow.add(m);}if(!geometries.has('bow-string'))geometries.set('bow-string',new THREE.BoxGeometry(.012,.82,.012));const m=new THREE.Mesh(geometries.get('bow-string'),string);m.position.z=-.08;bow.add(m);}return model;}
 const root=new THREE.Group(),body=joint(root,0,0,0),legs=[],wool=[];let head;
 if(['pig','cow','sheep'].includes(kind)){
  const cow=kind==='cow',pig=kind==='pig',legHeight=pig?.375:.75,cy=pig?.65:cow?1.01:1.00;
  part(body,kind,cow?[12,18,10]:pig?[10,16,8]:[8,16,6],cow?[18,4]:[28,8],[0,cy,0],Math.PI/2);
  head=joint(body,0,pig?.65:cow?1.10:1.22,pig?.59:cow?.68:.65);
  part(head,kind,cow?[8,8,6]:pig?[8,8,8]:[6,6,8],[0,0],[0,pig?.12:cow?.12:0,0]);
  if(pig)part(head,kind,[4,3,1],[16,16],[0,.035,.28]);
  if(cow){for(const x of[-.24,.24])part(head,kind,[1,3,1],[22,0],[x,.45,-.03]);part(body,kind,[4,6,1],[52,0],[0,.67,-.12],Math.PI/2);}
  for(let i=0;i<4;i++){
   const leg=joint(root,(i%2?1:-1)*(cow?.25:pig?.19:.18),legHeight,i<2?.38:-.38);part(leg,kind,[4,pig?6:12,4],[0,16],[0,-legHeight/2,0]);legs.push(leg);
   if(kind==='sheep')wool.push(part(leg,'sheep_fur',[4,6,4],[0,16],[0,-.15,0],0,.5));
  }
  if(kind==='sheep'){wool.push(part(body,'sheep_fur',[8,16,6],[28,8],[0,cy,0],Math.PI/2,1.6));wool.push(part(head,'sheep_fur',[6,6,6],[0,0],[0,.02,-.065],0,.6));}
 }else if(kind==='chicken'){
  part(body,kind,[6,8,6],[0,9],[0,.50,0],Math.PI/2);head=joint(body,0,.72,.24);part(head,kind,[4,6,3],[0,0],[0,.05,0]);part(head,kind,[4,2,2],[14,0],[0,-.015,.14]);part(head,kind,[2,2,2],[14,4],[0,-.15,.13]);
  for(let i=0;i<2;i++){const leg=joint(root,i?.10:-.10,.3125,0);part(leg,kind,[3,5,3],[26,0],[0,-.15625,0]);legs.push(leg);}
  const wings=[joint(body,-.20,.64,0),joint(body,.20,.64,0)];for(const wing of wings)part(wing,kind,[1,4,6],[24,13],[0,-.10,0]);root.userData.wings=wings;
 }else{
  // The moss crawler remains an original creature, with a coherent whole-body rig.
  const material=new THREE.MeshStandardMaterial({color:0x749457,roughness:1}),add=(parent,size,pos)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(...size),material);m.position.set(...pos);parent.add(m);m.castShadow=true;return m;};
  add(body,[.46,.8,.34],[0,.8,0]);head=joint(body,0,1.27,0);add(head,[.56,.50,.5],[0,.12,0]);const dark=new THREE.MeshStandardMaterial({color:0x273b26});for(const x of[-.13,.13]){const eye=add(head,[.11,.10,.01],[x,.19,.256]);eye.material=dark;}const mouth=add(head,[.16,.15,.01],[0,-.015,.256]);mouth.material=dark;
  for(let i=0;i<4;i++){const l=joint(root,i%2?.20:-.20,.4,i<2?.18:-.18);add(l,[.23,.4,.23],[0,-.2,0]);legs.push(l);}
 }
 Object.assign(root.userData,{body,head,legs,arms:[],wool});return root;
}

export function animateMob(root,e,dt){
 const d=root.userData,moving=e.moveSpeed||0,blend=1-Math.exp(-dt*12);e.poseWeight=THREE.MathUtils.lerp(e.poseWeight||0,Math.min(1,moving/.7),blend);
 d.legs.forEach((leg,i)=>{const phase=d.legs.length===4?([0,Math.PI,Math.PI,0][i]):i*Math.PI;leg.rotation.x=Math.sin(e.walk+phase)*.60*e.poseWeight;});
 d.body.rotation.set(0,0,0);if(d.head)d.head.rotation.z=0;
 if(d.arms?.length){for(const arm of d.arms){arm.rotation.y=0;arm.rotation.z=0;}for(let i=0;i<2;i++)d.arms[i].rotation.x=e.kind==='zombie'?-Math.PI/2+Math.sin(e.walk+i)*.06:e.kind==='skeleton'?-1.25:-d.legs[i].rotation.x;}
 if(d.head){d.head.rotation.y=THREE.MathUtils.clamp(Math.atan2(Math.sin(e.targetYaw-e.yaw),Math.cos(e.targetYaw-e.yaw)),-.45,.45);d.head.rotation.x=e.grazing? .6:Math.sin(e.age*1.6)*.025;}
 if(d.arms?.length)mobAttackPose(root,e.attackStarted===undefined?Infinity:e.age-e.attackStarted,e.attackKind,e.reducedMotion);
 if(e.hurt>0&&!e.reducedMotion){d.body.rotation.x-=Math.min(.16,e.hurt*.45);if(d.head)d.head.rotation.z=Math.sin(e.hurt*12)*.08;}
 d.wings?.forEach((wing,i)=>wing.rotation.z=(i?1:-1)*(.12+(Math.abs(e.vy)>.2?Math.sin(e.age*18)*.6:Math.sin(e.age*2)*.025)));
 d.wool?.forEach(m=>m.visible=!e.sheared);
 root.position.copy(e.position);root.rotation.set(0,e.yaw+Math.PI,e.health<=0?Math.min(1,1-e.dying/.45)*Math.PI/2:0);
 const scale=e.babyAge>0?.5:1;root.scale.setScalar(scale*(e.fuse&&!e.reducedMotion?1+Math.sin(e.fuse*20)*.03:1));
 if(d.head)d.head.scale.setScalar(e.babyAge>0?1.30:1);
 root.updateMatrixWorld(true);
}

export class MobBatches {
 constructor(scene){this.scene=scene;this.batches=new Map();this.color=new THREE.Color();}
 draw(list,dt){
  for(const b of this.batches.values())b.count=0;
  for(const e of list){if(!e.rig)e.rig=createMobModel(e.kind);if(e.pose)e.pose(dt);else animateMob(e.rig,e,dt);e.rig.traverse(m=>{
   if(!m.isMesh||!m.visible)return;const key=m.geometry.uuid+':'+m.material.uuid;let b=this.batches.get(key);
   if(!b){b=new THREE.InstancedMesh(m.geometry,m.material,320);b.instanceMatrix.setUsage(THREE.DynamicDrawUsage);b.castShadow=b.receiveShadow=true;b.frustumCulled=false;b.count=0;this.batches.set(key,b);this.scene.add(b);}
   if(b.count>=320)return;b.setMatrixAt(b.count,m.matrixWorld);this.color.set(e.hurt>0&&!e.reducedFlashes?'#ff9d88':e.fuse>0&&!e.reducedFlashes&&Math.sin(e.fuse*20)>0?'#ffffff':'#ffffff');b.setColorAt(b.count++,this.color);
  });}
  for(const b of this.batches.values()){b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;}
 }
}

