import * as THREE from 'three';

// Contact darkness affects ambient light, leaving sun and torch light physically useful.
export function installSurfaceShaders(material,shared){
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,shared);
  shader.vertexShader=`attribute vec3 surfaceData;varying vec2 vSurface;varying float vUp;varying float vTint;varying vec3 vSurfaceWorld;uniform float worldTime,windStrength;\n`+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   vSurface=surfaceData.xy;vUp=normal.y;vTint=surfaceData.z;
   transformed.x+=sin(position.x*.47+position.z*.32+worldTime*1.7)*surfaceData.x*windStrength;
   transformed.z+=cos(position.z*.61-position.x*.23+worldTime*1.4)*surfaceData.x*windStrength*.55;
   vSurfaceWorld=(modelMatrix*vec4(transformed,1.)).xyz;`);
  shader.fragmentShader=`varying vec2 vSurface;varying float vUp;varying float vTint;varying vec3 vSurfaceWorld;uniform float wetness,worldTime;uniform sampler2D tileMeans;\n`+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`#ifdef USE_MAP
   vec2 texels=vMapUv*512.;vec2 footprint=clamp(fwidth(texels),vec2(.0001),vec2(1.));
   vec2 crispUv=(floor(texels)+.5+clamp((fract(texels)-.5)/footprint,vec2(-.5),vec2(.5)))/512.;
   vec4 detail=textureGrad(map,mix(vMapUv,crispUv,.35),dFdx(vMapUv)*1.15,dFdy(vMapUv)*1.15);
   vec4 average=textureLod(map,(floor(vMapUv*16.)+.5)/16.,4.);
   // Compress fine texture contrast inside each tile; silhouettes and alpha stay crisp.
   vec3 meanColor=texture2D(tileMeans,vMapUv).rgb;
   detail.rgb=mix(detail.rgb,meanColor,average.a>.98?.28:.42);
   float luma=dot(detail.rgb,vec3(.2126,.7152,.0722));
   detail.rgb=mix(vec3(luma),detail.rgb,.94);
   diffuseColor*=detail;
   #endif`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>','diffuseColor.rgb*=mix(vec3(.47,.77,.39),vec3(1.),vTint);');
  shader.fragmentShader=shader.fragmentShader.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   float wet=wetness*vSurface.y*smoothstep(.6,.95,vUp);
   float puddle=.55+.45*sin(vSurfaceWorld.x*.65)*sin(vSurfaceWorld.z*.52);
   roughnessFactor=mix(roughnessFactor,.24,wet*puddle);
   diffuseColor.rgb*=1.-wet*.16;`);
  shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`#include <aomap_fragment>
   reflectedLight.indirectDiffuse*=mix(.09,1.,vColor.r);
   reflectedLight.indirectSpecular*=mix(.6,1.,vColor.r);`);
  material.userData.shader=shader;
 };
 material.customProgramCacheKey=()=> 'everwild-soft-surface-5';
 return material;
}

export function windDepth(shared){
 const material=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,alphaTest:.3});
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,shared);
  shader.vertexShader='attribute vec3 surfaceData;uniform float worldTime,windStrength;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
   transformed.x+=sin(position.x*.47+position.z*.32+worldTime*1.7)*surfaceData.x*windStrength;
   transformed.z+=cos(position.z*.61-position.x*.23+worldTime*1.4)*surfaceData.x*windStrength*.55;`);
 };
 material.customProgramCacheKey=()=> 'tidelands-depth-1';return material;
}

