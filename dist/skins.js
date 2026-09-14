import * as THREE from 'three';
import {presetSkin} from './skin-catalog.js?v=21';
import { skinMaterial } from './models.js?v=21';
import {LEGACY_FACES as legacyFaces} from './skin-import.js?v=21';
export {normalizeSkin,inspectSkin} from './skin-import.js?v=21';

const textures=new Map();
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
  const url=profile.skin==='custom'?profile.skinUrl:presetSkin(profile.skin)?.url;
  if(url){entry=acquireTexture(url);root.userData.pendingSkinTexture=entry;try{map=await entry.promise;}catch{failed=true;}}
  if(root.userData.skinGeneration!==generation)return;
  root.userData.skinPending=false;root.userData.pendingSkinTexture=null;root.userData.skinRetryAt=failed?performance.now()+5000:0;
  releaseTexture(root.userData.activeSkinTexture);root.userData.activeSkinTexture=failed?null:entry;if(failed)releaseTexture(entry);
  const owned=[];
  for(const outer of [false,true]){
    const material=new THREE.MeshStandardMaterial({map,roughness:.9,alphaTest:outer?.5:0});
    owned.push(material);root.traverse(m=>{if(m.userData.skinPart&&!!m.userData.outerSkin===outer)m.material=material;});
  }
  for(const material of root.userData.ownedSkinMaterials||[])material.dispose();root.userData.ownedSkinMaterials=owned;root.userData.skinKey=failed?null:key;
  const head=root.userData.head;
  if(head){root.userData.whiteEyes?.removeFromParent();root.userData.whiteEyes?.geometry.dispose();root.userData.whiteEyes?.material.dispose();root.userData.whiteEyes=null;

  }
}
export function disposeSkin(root){cancelSkinLoad(root);releaseTexture(root.userData.activeSkinTexture);root.userData.activeSkinTexture=null;root.userData.skinKey=null;root.userData.requestedSkinKey=null;for(const m of root.userData.ownedSkinMaterials||[])m.dispose();root.userData.ownedSkinMaterials=[];root.userData.whiteEyes?.geometry.dispose();root.userData.whiteEyes?.material.dispose();root.userData.whiteEyes?.removeFromParent();root.userData.whiteEyes=null;}

// A small front view made directly from the original skin sheet, including its hat alpha.
export function skinThumbnail(canvas,url){
  canvas.width=16;canvas.height=32;const image=new Image();
  image.onload=()=>{
    if(!canvas.isConnected)return;const c=canvas.getContext('2d');c.imageSmoothingEnabled=false;c.clearRect(0,0,16,32);
    for(const [sx,sy,w,h,dx,dy] of [[8,8,8,8,4,0],[20,20,8,12,4,8],[44,20,4,12,0,8],[4,20,4,12,4,20]])c.drawImage(image,sx,sy,w,h,dx,dy,w,h);
    c.save();c.translate(16,0);c.scale(-1,1);c.drawImage(image,44,20,4,12,0,8,4,12);c.drawImage(image,4,20,4,12,4,20,4,12);c.restore();
    c.drawImage(image,40,8,8,8,4,0,8,8);
  };
  image.src=url;
}
