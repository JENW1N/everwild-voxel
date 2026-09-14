import * as THREE from 'three';
import { skinMaterial } from './models.js?v=16';

const textures=new Map();
const palettes={classic:null,herobrine:'#27b9bf',ranger:'#52833d',arctic:'#95bed6',ember:'#d17928',violet:'#854cab'};
const legacyFaces=[[4,16,4,4,20,48],[8,16,4,4,24,48],[0,20,4,12,24,52],[4,20,4,12,20,52],[8,20,4,12,16,52],[12,20,4,12,28,52],[44,16,4,4,36,48],[48,16,4,4,40,48],[40,20,4,12,40,52],[44,20,4,12,36,52],[48,20,4,12,32,52],[52,20,4,12,44,52]];
export async function normalizeSkin(file){
  if(file.size>65536)throw Error('Choose a PNG smaller than 64 KB.');
  const bytes=new Uint8Array(await file.arrayBuffer());if(![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))throw Error('Choose a Minecraft skin PNG.');
  const bitmap=await createImageBitmap(file);
  if(bitmap.width!==64||![32,64].includes(bitmap.height)){bitmap.close();throw Error('Use a 64×64 or legacy 64×32 Classic skin.');}
  const canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(bitmap,0,0);
  if(bitmap.height===32){for(const[sx,sy,w,h,dx,dy]of legacyFaces){c.save();c.translate(dx+w,dy);c.scale(-1,1);c.drawImage(bitmap,sx,sy,w,h,0,0,w,h);c.restore();}}
  bitmap.close();return await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
}
function acquireTexture(url){
  let entry=textures.get(url);
  if(!entry){entry={url,refs:0,texture:null};entry.promise=new Promise((resolve,reject)=>{
    new THREE.TextureLoader().load(url,texture=>{
      if(texture.image.width!==64||![32,64].includes(texture.image.height)){texture.dispose();reject(Error('Invalid skin dimensions'));return;}
      if(texture.image.height===32){const bitmap=texture.image,canvas=document.createElement('canvas');canvas.width=canvas.height=64;const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.drawImage(bitmap,0,0);for(const[sx,sy,w,h,dx,dy]of legacyFaces){c.save();c.translate(dx+w,dy);c.scale(-1,1);c.drawImage(bitmap,sx,sy,w,h,0,0,w,h);c.restore();}texture.image=canvas;texture.needsUpdate=true;}
      texture.colorSpace=THREE.SRGBColorSpace;texture.magFilter=THREE.NearestFilter;texture.minFilter=THREE.NearestMipmapLinearFilter;entry.texture=texture;if(!entry.refs)texture.dispose();resolve(texture);
    },undefined,reject);
  }).catch(error=>{if(textures.get(url)===entry)textures.delete(url);throw error;});textures.set(url,entry);}
  entry.refs++;return entry;
}
function releaseTexture(entry){if(!entry)return;entry.refs=Math.max(0,entry.refs-1);if(!entry.refs){if(textures.get(entry.url)===entry)textures.delete(entry.url);entry.texture?.dispose();}}
function cancelSkinLoad(root){root.userData.skinGeneration=(root.userData.skinGeneration||0)+1;releaseTexture(root.userData.pendingSkinTexture);root.userData.pendingSkinTexture=null;root.userData.skinPending=false;}
export async function applySkin(root,profile){
  const key=profile.skin+':'+(profile.skinUrl||'');
  if(root.userData.skinKey===key){if(root.userData.requestedSkinKey!==key)cancelSkinLoad(root);root.userData.requestedSkinKey=key;return;}
  if(root.userData.requestedSkinKey===key&&(root.userData.skinPending||performance.now()<(root.userData.skinRetryAt||0)))return;
  cancelSkinLoad(root);root.userData.requestedSkinKey=key;root.userData.skinPending=true;
  const generation=root.userData.skinGeneration;let map=skinMaterial('player_classic').map,entry=null,failed=false;
  if(profile.skin==='custom'&&profile.skinUrl){entry=acquireTexture(profile.skinUrl);root.userData.pendingSkinTexture=entry;try{map=await entry.promise;}catch{failed=true;}}
  if(root.userData.skinGeneration!==generation)return;
  root.userData.skinPending=false;root.userData.pendingSkinTexture=null;root.userData.skinRetryAt=failed?performance.now()+5000:0;
  releaseTexture(root.userData.activeSkinTexture);root.userData.activeSkinTexture=failed?null:entry;if(failed)releaseTexture(entry);
  const tint=palettes[profile.skin],owned=[];
  for(const outer of [false,true]){
    const material=new THREE.MeshStandardMaterial({map,roughness:.9,alphaTest:outer?.5:0});
    if(tint){const color=new THREE.Color(tint);material.onBeforeCompile=shader=>{shader.uniforms.clothTint={value:color};shader.fragmentShader='uniform vec3 clothTint;\n'+shader.fragmentShader;shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(diffuseColor.r>diffuseColor.g*1.3 && diffuseColor.r>diffuseColor.b*1.35 && vMapUv.y<.76){float shade=max(.15,max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)));diffuseColor.rgb=clothTint*shade;}');};material.customProgramCacheKey=()=> 'everwild-cloth-'+profile.skin;}
    owned.push(material);root.traverse(m=>{if(m.userData.skinPart&&!!m.userData.outerSkin===outer)m.material=material;});
  }
  for(const material of root.userData.ownedSkinMaterials||[])material.dispose();root.userData.ownedSkinMaterials=owned;root.userData.skinKey=failed?null:key;
  const head=root.userData.head;
  if(head){root.userData.whiteEyes?.removeFromParent();root.userData.whiteEyes?.geometry.dispose();root.userData.whiteEyes?.material.dispose();root.userData.whiteEyes=null;
    if(profile.skin==='herobrine'){const geometry=new THREE.BufferGeometry(),positions=[],indices=[];for(const x of [-.125,.125]){const offset=positions.length/3;positions.push(x-.0625,.234,.268,x+.0625,.234,.268,x-.0625,.2965,.268,x+.0625,.2965,.268);indices.push(offset,offset+1,offset+2,offset+2,offset+1,offset+3);}geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));geometry.setIndex(indices);const eyes=new THREE.Mesh(geometry,new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));head.add(eyes);root.userData.whiteEyes=eyes;}
  }
}
export function disposeSkin(root){cancelSkinLoad(root);releaseTexture(root.userData.activeSkinTexture);root.userData.activeSkinTexture=null;root.userData.skinKey=null;root.userData.requestedSkinKey=null;for(const m of root.userData.ownedSkinMaterials||[])m.dispose();root.userData.ownedSkinMaterials=[];root.userData.whiteEyes?.geometry.dispose();root.userData.whiteEyes?.material.dispose();root.userData.whiteEyes?.removeFromParent();root.userData.whiteEyes=null;}
