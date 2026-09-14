import * as THREE from 'three';

// Surface of an axis-aligned box union: no cracks or edges inside stairs/fences.
export function highlightGeometry(boxes){
 const axes=[0,1,2].map(i=>[...new Set(boxes.flatMap(b=>[b[i],b[i+3]]))].sort((a,b)=>a-b));
 const filled=(x,y,z)=>boxes.some(b=>x>b[0]-1e-7&&x<b[3]+1e-7&&y>b[1]-1e-7&&y<b[4]+1e-7&&z>b[2]-1e-7&&z<b[5]+1e-7);
 const positions=[],normals=[],uvs=[];
 for(let x=0;x<axes[0].length-1;x++)for(let y=0;y<axes[1].length-1;y++)for(let z=0;z<axes[2].length-1;z++){
  const lo=[axes[0][x],axes[1][y],axes[2][z]],hi=[axes[0][x+1],axes[1][y+1],axes[2][z+1]],mid=lo.map((v,i)=>(v+hi[i])/2);
  if(!filled(...mid))continue;
  for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
   const center=mid.slice();center[axis]=(sign<0?lo[axis]:hi[axis])+sign*.00001;
   if(filled(...center))continue;
   const u=(axis+1)%3,v=(axis+2)%3,verts=[];
   for(const [a,b]of [[0,0],[1,0],[1,1],[0,1]]){const p=mid.slice();p[axis]=sign<0?lo[axis]:hi[axis];p[u]=a?hi[u]:lo[u];p[v]=b?hi[v]:lo[v];verts.push(p);}
   const order=sign>0?[0,1,2,0,2,3]:[0,2,1,0,3,2];
   for(const i of order){const p=verts[i],n=[0,0,0];n[axis]=sign;positions.push(...p);normals.push(...n);uvs.push(p[u],p[v]);}
  }
 }
 const geometry=new THREE.BufferGeometry();
 geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
 geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
 return geometry;
}
