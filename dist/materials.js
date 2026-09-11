import{installSurfaceShaders,windDepth}from './surface-shaders.js?v=9';
import{waterMaterial}from './water.js?v=9';
import{blockGeometry}from './effects.js?v=9';
import * as THREE from 'three';
import {BLOCKS,tileName}from './blocks.js?v=9';
import{textureNames}from './texture-pack.js?v=9';
import{generatedNames,paintTile}from './procedural.js?v=9';
export const ATLAS_COLS=16,TILE=16,CELL=32;
export async function makeMaterials(){
 const names=[...new Set([...BLOCKS.flatMap(b=>[b.tex,b.top,b.bottom,b.front]).filter(Boolean),...textureNames])];const atlas=document.createElement('canvas');atlas.width=atlas.height=512;const ctx=atlas.getContext('2d');ctx.imageSmoothingEnabled=false;const tiles={},icons={},tileCanvases={},blockIcons={};
 await Promise.all(names.map(async(name,i)=>{const tile=document.createElement('canvas');tile.width=tile.height=16;const c=tile.getContext('2d');if(generatedNames.has(name)&&!textureNames.includes(name)){paintTile(name,c);}else{const img=new Image();img.src='./assets/blocks/'+name+'.png?v=8';await img.decode();c.drawImage(img,0,0,16,16);}tiles[name]=i;const x=(i%16)*32,y=Math.floor(i/16)*32;ctx.drawImage(tile,x+8,y+8);ctx.drawImage(tile,0,0,1,16,x,y+8,8,16);ctx.drawImage(tile,15,0,1,16,x+24,y+8,8,16);ctx.drawImage(tile,0,0,16,1,x+8,y,16,8);ctx.drawImage(tile,0,15,16,1,x+8,y+24,16,8);for(const[sx,sy,dx,dy]of[[0,0,0,0],[15,0,24,0],[0,15,0,24],[15,15,24,24]])ctx.drawImage(tile,sx,sy,1,1,x+dx,y+dy,8,8);icons[name]=tile.toDataURL();tileCanvases[name]=tile;}));
 for(const b of BLOCKS){if(!b.id)continue;const c=document.createElement('canvas');c.width=c.height=32;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;
  if(['cross','torch','ladder','wire','door','doorOpen'].includes(b.shape)){ctx.drawImage(tileCanvases[b.tex],0,0,32,32);}else{
   const slab=b.shape==='slab'||b.shape==='bed',bottom=slab?23:30;
   const draw=(name,a,b,c,shade)=>{ctx.save();ctx.transform((b[0]-a[0])/16,(b[1]-a[1])/16,(c[0]-a[0])/16,(c[1]-a[1])/16,a[0],a[1]);ctx.drawImage(tileCanvases[name],0,0,16,16);if(shade){ctx.fillStyle='rgba(0,0,0,'+shade+')';ctx.fillRect(0,0,16,16);}ctx.restore();};
   draw(b.top||b.tex,[16,2],[30,9],[2,9],0);draw(b.tex,[2,9],[16,16],[2,bottom-7],.24);draw(b.front||b.tex,[16,16],[30,9],[16,bottom],.08);
  }blockIcons[b.id]=c.toDataURL();
 }
 const map=new THREE.CanvasTexture(atlas);map.magFilter=THREE.NearestFilter;map.minFilter=THREE.NearestMipmapLinearFilter;map.generateMipmaps=true;map.colorSpace=THREE.SRGBColorSpace;
 const shared={worldTime:{value:0},windStrength:{value:1},wetness:{value:0}};const terrain=installSurfaceShaders(new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.86,alphaTest:.3}),shared),plants=installSurfaceShaders(new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.92,alphaTest:.3,side:THREE.DoubleSide}),shared),depth=windDepth(shared);depth.map=map;const waterMap=await new THREE.TextureLoader().loadAsync('./assets/blocks/water.png?v=8');waterMap.colorSpace=THREE.SRGBColorSpace;waterMap.magFilter=THREE.NearestFilter;waterMap.wrapS=waterMap.wrapT=THREE.RepeatWrapping;const water=waterMaterial();
 function uv(id,face){const i=tiles[typeof id==='string'?id:tileName(id,face)]||0,x=(i%16)*32+8,y=Math.floor(i/16)*32+8,e=.05;return[(x+e)/512,1-(y+16-e)/512,(x+16-e)/512,1-(y+e)/512];}
 const iconRenderer=new THREE.WebGLRenderer({alpha:true,antialias:false});iconRenderer.setSize(48,48);iconRenderer.outputColorSpace=THREE.SRGBColorSpace;const iconScene=new THREE.Scene(),iconCamera=new THREE.OrthographicCamera(-.9,.9,.9,-.9,.1,10);iconCamera.position.set(2,1.6,-2);iconCamera.lookAt(0,0,0);iconScene.add(new THREE.HemisphereLight(0xffffff,0x777777,2));const iconLight=new THREE.DirectionalLight(0xffffff,1.8);iconLight.position.set(-3,7,4);iconScene.add(iconLight);for(const b of BLOCKS){if(!['stairs','slab','bed','fence','pane','trapdoor','lever','gate','gateOpen'].includes(b.shape))continue;const mesh=new THREE.Mesh(blockGeometry(b.id,{uv}),new THREE.MeshLambertMaterial({map,alphaTest:.3}));iconScene.add(mesh);iconRenderer.render(iconScene,iconCamera);blockIcons[b.id]=iconRenderer.domElement.toDataURL();iconScene.remove(mesh);mesh.geometry.dispose();mesh.material.dispose();}iconRenderer.dispose();iconRenderer.forceContextLoss();
 const lava=new THREE.MeshBasicMaterial({map,vertexColors:true});
 const animations=await Promise.all(['water','lava'].map(async name=>{const image=new Image();image.src='./assets/animations/'+name+'.png?v=8';await image.decode();const tile=document.createElement('canvas');tile.width=tile.height=16;return {name,image,tile,ctx:tile.getContext('2d'),frames:Math.floor(image.height/image.width),frame:-1};}));
 const animate=time=>{for(const a of animations){const frame=Math.floor(time*(a.name==='water'?8:5))%a.frames;if(frame===a.frame)continue;a.frame=frame;a.ctx.imageSmoothingEnabled=false;a.ctx.clearRect(0,0,16,16);a.ctx.drawImage(a.image,0,frame*a.image.width,a.image.width,a.image.width,0,0,16,16);
  if(a.name==='water'){waterMap.image=a.tile;waterMap.needsUpdate=true;}else{const i=tiles.lava,x=i%16*32,y=Math.floor(i/16)*32;ctx.drawImage(a.tile,x+8,y+8);ctx.drawImage(a.tile,0,0,1,16,x,y+8,8,16);ctx.drawImage(a.tile,15,0,1,16,x+24,y+8,8,16);ctx.drawImage(a.tile,0,0,16,1,x+8,y,16,8);ctx.drawImage(a.tile,0,15,16,1,x+8,y+24,16,8);map.needsUpdate=true;}
 }};
 return{terrain,plants,water,lava,tiles,icons,blockIcons,atlas,map,uv,animate,shared,depth};
}
