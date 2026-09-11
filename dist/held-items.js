import * as THREE from 'three';
import {blockGeometry} from './effects.js?v=10';

// Extrude each opaque sprite boundary, so tools retain their pixel profile from the side.
export function spriteGeometry(image,size){
 const c=document.createElement('canvas');c.width=c.height=16;const ctx=c.getContext('2d');ctx.drawImage(image,0,0,16,16);const pixels=ctx.getImageData(0,0,16,16).data,p=[],n=[],uv=[],index=[],solid=(x,y)=>x>=0&&x<16&&y>=0&&y<16&&pixels[(y*16+x)*4+3]>100;
 const face=(verts,normal,u)=>{const i=p.length/3;verts.forEach(v=>{p.push(...v);n.push(...normal);uv.push(...u);});index.push(i,i+2,i+1,i+2,i+3,i+1);};
 const plane=new THREE.PlaneGeometry(size,size);const positions=plane.attributes.position,normal=plane.attributes.normal,tex=plane.attributes.uv;
 for(let side=0;side<2;side++){const start=p.length/3;for(let i=0;i<4;i++){p.push(positions.getX(i),positions.getY(i),side?-.025:.025);n.push(0,0,side?-1:1);uv.push(tex.getX(i),tex.getY(i));}index.push(...(side?[start,start+1,start+2,start+2,start+1,start+3]:[start,start+2,start+1,start+2,start+3,start+1]));}
 plane.dispose();
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){if(!solid(x,y))continue;const X=(x/16-.5)*size,Y=(.5-y/16)*size,S=size/16,U=[(x+.5)/16,1-(y+.5)/16];
  if(!solid(x-1,y))face([[X,Y,-.025],[X,Y,.025],[X,Y-S,-.025],[X,Y-S,.025]],[-1,0,0],U);
  if(!solid(x+1,y))face([[X+S,Y,.025],[X+S,Y,-.025],[X+S,Y-S,.025],[X+S,Y-S,-.025]],[1,0,0],U);
  if(!solid(x,y-1))face([[X,Y,-.025],[X+S,Y,-.025],[X,Y,.025],[X+S,Y,.025]],[0,1,0],U);
  if(!solid(x,y+1))face([[X,Y-S,.025],[X+S,Y-S,.025],[X,Y-S,-.025],[X+S,Y-S,-.025]],[0,-1,0],U);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeBoundingSphere();return g;
}
export function shieldMesh(){const g=new THREE.Group(),wood=new THREE.MeshStandardMaterial({color:0x866440,roughness:.9}),iron=new THREE.MeshStandardMaterial({color:0x99a7ac,roughness:.38,metalness:.45});const box=(size,pos,m)=>{const mesh=new THREE.Mesh(new THREE.BoxGeometry(...size),m);mesh.position.set(...pos);g.add(mesh);};box([.42,.58,.055],[0,0,0],wood);for(const[x,y,w,h]of[[-.21,0,.03,.6],[.21,0,.03,.6],[0,.29,.44,.03],[0,-.29,.44,.03]])box([w,h,.07],[x,y,0],iron);for(const x of[-.13,0,.13])box([.006,.55,.059],[x,0,0],iron);box([.14,.06,.06],[0,0,-.07],wood);return g;}
export function heldItem(id,materials,icons,size=.58){
 if(id==='shield')return shieldMesh();
 if(typeof id==='number')return new THREE.Mesh(blockGeometry(id,materials,size*.55),new THREE.MeshStandardMaterial({map:materials.map,roughness:.86,alphaTest:.3}));
 const mesh=new THREE.Mesh(new THREE.PlaneGeometry(size,size),new THREE.MeshStandardMaterial({alphaTest:.5,roughness:.8,side:THREE.DoubleSide}));
 const texture=new THREE.TextureLoader().load(icons[id],t=>{if(mesh.userData.disposed)return;mesh.geometry.dispose();mesh.geometry=spriteGeometry(t.image,size);});texture.magFilter=THREE.NearestFilter;texture.minFilter=THREE.NearestMipmapLinearFilter;texture.colorSpace=THREE.SRGBColorSpace;mesh.material.map=texture;mesh.userData.ownedTexture=texture;return mesh;
}
export function disposeHeld(item,atlas){if(!item)return;item.traverse(m=>{m.userData.disposed=true;m.geometry?.dispose();if(m.userData.ownedTexture)m.userData.ownedTexture.dispose();m.material?.dispose();});item.removeFromParent();}
