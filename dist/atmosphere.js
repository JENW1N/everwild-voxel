import * as THREE from 'three';

export const airUniforms={airEnabled:{value:1},airMirror:{value:0},airTop:{value:new THREE.Color()},airHorizon:{value:new THREE.Color()},airSun:{value:new THREE.Vector3()},airDensity:{value:.0011},airRange:{value:480},airUnderwater:{value:0},airLight:{value:1},airWater:{value:new THREE.Color()}};
// Integrate a shallow exponential height layer along the view ray. Nearby objects
// retain their contrast; only the farthest terrain dissolves into the same sky.
export const airGLSL=`
uniform vec3 airTop,airHorizon,airSun,airWater;
uniform float airMirror,airEnabled,airDensity,airRange,airUnderwater,airLight;
float heightLayer(float altitude,float delta){float v=delta*.028;float integral=abs(v)<.001?1.:(1.-exp(-clamp(v,-8.,8.)))/v;return clamp(exp(-clamp(altitude*.028,-2.,8.))*integral,.10,2.);}
vec3 atmosphere(vec3 color,vec3 ray){
 if(airEnabled<.5)return color;float distanceToEye=length(ray);vec3 direction=ray/max(distanceToEye,.0001);

 float layer=heightLayer(cameraPosition.y-28.,ray.y);
 if(airMirror>.5){float sea=27.875,split=clamp((sea-cameraPosition.y)/max(ray.y,.0001),0.,1.);float realY=2.*sea-cameraPosition.y;layer=heightLayer(realY-28.,sea-realY)*split+heightLayer(sea-28.,cameraPosition.y+ray.y-sea)*(1.-split);}
 float density=airDensity*(.38+.62*layer);
 float extinction=1.-exp(-max(0.,distanceToEye-6.)*density);
 float edge=smoothstep(airRange*.78,airRange*.98,distanceToEye);extinction=max(extinction,edge*edge);
 vec3 sky=mix(airHorizon,airTop,pow(max(direction.y,0.),.48));
 float forward=pow(max(dot(direction,airSun),0.),12.);
 sky+=vec3(.13,.095,.052)*forward*airLight;
 vec3 airColor=mix(color,sky,clamp(extinction,0.,1.));float wetDistance=max(0.,distanceToEye-.8),waterFog=max(1.-exp(-wetDistance*.065),smoothstep(22.,40.,wetDistance));vec3 scatter=airWater*(.86+.20*max(direction.y,0.));vec3 waterColor=mix(color*exp(-vec3(.045,.014,.008)*wetDistance),scatter,waterFog);return mix(airColor,waterColor,clamp(airUnderwater,0.,1.));
}`;

export function atmosphericMaterial(material){
 if(!material||material.userData.atmospheric||material.isShaderMaterial||material.fog===false)return;
 material.userData.atmospheric=true;const compile=material.onBeforeCompile,key=material.customProgramCacheKey;
 material.onBeforeCompile=function(shader,renderer){
  compile.call(this,shader,renderer);Object.assign(shader.uniforms,airUniforms);
  shader.vertexShader='varying vec3 vAirRay;\n'+shader.vertexShader;
  shader.vertexShader=shader.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvAirRay=vec3(dot(viewMatrix[0].xyz,mvPosition.xyz),dot(viewMatrix[1].xyz,mvPosition.xyz),dot(viewMatrix[2].xyz,mvPosition.xyz));');
  shader.fragmentShader='varying vec3 vAirRay;\n'+airGLSL+'\n'+shader.fragmentShader;
  shader.fragmentShader=shader.fragmentShader.replace('#include <fog_fragment>','gl_FragColor.rgb=atmosphere(gl_FragColor.rgb,vAirRay);');
 };
 material.customProgramCacheKey=function(){return key.call(this)+'|coastal-air-2';};material.needsUpdate=true;
}

export class Atmosphere{
 constructor(scene,sky){this.scene=scene;this.sky=sky;}
 update(range){
  const s=this.sky,u=airUniforms;u.airTop.value.copy(s.skyMat.uniforms.topColor.value);u.airHorizon.value.copy(s.skyMat.uniforms.bottomColor.value);u.airWater.value.copy(s.waterColor);u.airSun.value.copy(s.sunDirection);u.airLight.value=s.daylight*(1-s.cloudAmount*.8);u.airDensity.value=.0011+s.rainAmount*.009+s.cloudAmount*.0006;u.airRange.value=range;u.airUnderwater.value=s.immersion||0;
  this.scene.traverse(o=>{if(o.material)for(const m of Array.isArray(o.material)?o.material:[o.material])atmosphericMaterial(m);});
 }
}
