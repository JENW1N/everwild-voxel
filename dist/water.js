import * as THREE from 'three';
import {SEA} from './world.js?v=9';

export function waterMaterial(){
 return new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{
  waterTime:{value:0},wind:{value:1},daylight:{value:1},rain:{value:0},near:{value:.05},far:{value:240},
  size:{value:new THREE.Vector2(1,1)},sunDirection:{value:new THREE.Vector3(0,1,0)},
  skyTop:{value:new THREE.Color('#3480c0')},skyBottom:{value:new THREE.Color('#c3d9e5')},
  fogColor:{value:new THREE.Color()},fogNear:{value:40},fogFar:{value:80},
  sceneColor:{value:null},sceneDepth:{value:null},reflection:{value:null},reflectionMatrix:{value:new THREE.Matrix4()},hasReflection:{value:0}
 },vertexShader:`
  uniform float waterTime,wind;uniform mat4 reflectionMatrix;varying vec3 vWorld,vNormal;varying vec4 vReflection;varying float vDepth;
  void main(){vec3 p=position;float top=step(.5,normal.y);float a=(.025+wind*.012)*top;
   p.y+=sin(p.x*.65+p.z*.32+waterTime*1.4)*a+sin(p.z*.94-p.x*.21+waterTime*.9)*a*.6;
   vWorld=(modelMatrix*vec4(p,1.)).xyz;vNormal=normal;vReflection=reflectionMatrix*vec4(vWorld,1.);
   vec4 view=modelViewMatrix*vec4(p,1.);vDepth=-view.z;gl_Position=projectionMatrix*view;
  }`,fragmentShader:`
  uniform float waterTime,wind,daylight,rain,near,far,fogNear,fogFar,hasReflection;uniform vec2 size;uniform vec3 sunDirection,skyTop,skyBottom,fogColor;uniform sampler2D sceneColor,sceneDepth,reflection;
  varying vec3 vWorld,vNormal;varying vec4 vReflection;varying float vDepth;
  float linearDepth(float d){return (near*far)/(far-d*(far-near));}
  void main(){
   vec2 uv=gl_FragCoord.xy/size;float top=step(.5,abs(vNormal.y));
   float a=.025+wind*.012;
   vec2 slope=vec2(cos(vWorld.x*.65+vWorld.z*.32+waterTime*1.4)*.65+cos(vWorld.z*.94-vWorld.x*.21+waterTime*.9)*-.126,cos(vWorld.x*.65+vWorld.z*.32+waterTime*1.4)*.32+cos(vWorld.z*.94-vWorld.x*.21+waterTime*.9)*.564)*a;
   slope+=vec2(sin(vWorld.x*5.4+vWorld.z*3.3+waterTime*2.),cos(vWorld.z*5.2-vWorld.x*2.7-waterTime*2.3))*(.017+rain*.028);
   vec3 n=normalize(mix(vNormal,vec3(-slope.x,1.,-slope.y),top));if(!gl_FrontFacing)n=-n;
   vec3 view=normalize(cameraPosition-vWorld);float fresnel=.025+.975*pow(1.-max(dot(view,n),0.),5.);
   float depth=max(0.,linearDepth(texture2D(sceneDepth,uv).r)-vDepth);
   vec2 distortion=n.xz*.014*min(depth*.25,1.);vec2 refractUv=clamp(uv+distortion,vec2(.002),vec2(.998));
   if(linearDepth(texture2D(sceneDepth,refractUv).r)<vDepth)refractUv=uv;
   vec3 bottom=texture2D(sceneColor,refractUv).rgb;vec3 absorption=exp(-vec3(.24,.065,.035)*depth);
   vec3 water=mix(vec3(.015,.13,.16)*(.20+daylight*.80),bottom,absorption);
   vec3 ray=reflect(-view,n);vec3 reflected=mix(skyBottom,skyTop,pow(max(ray.y,0.),.48));
   vec2 reflectUv=vReflection.xy/vReflection.w+distortion*.5;
   float seaSurface=1.-smoothstep(.12,.5,abs(vWorld.y-${SEA+.875}));
   if(hasReflection>.5&&seaSurface>.5&&top>.5&&gl_FrontFacing&&all(greaterThan(reflectUv,vec2(.002)))&&all(lessThan(reflectUv,vec2(.998))))reflected=texture2D(reflection,reflectUv).rgb;
   vec3 halfVector=normalize(view+sunDirection);float glint=pow(max(dot(n,halfVector),0.),300.)*daylight*(1.-rain*.8);
   vec3 color=mix(water,reflected,clamp(fresnel,.025,.96))+vec3(1.,.84,.59)*glint*2.5;
   float foam=(1.-smoothstep(.05,.6,depth))*(.45+.55*sin(vWorld.x*9.+vWorld.z*7.+waterTime*2.));color=mix(color,vec3(.63,.79,.80)*(.3+daylight*.7),foam*.45*top);
   float fog=smoothstep(fogNear,fogFar,vDepth);color=mix(color,fogColor,fog);gl_FragColor=vec4(color,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`});
}

// One scene-depth capture and one shared sea reflection serve every visible fluid chunk.
export class OceanRenderer{
 constructor(renderer,scene,camera,material,sky){
  Object.assign(this,{renderer,scene,camera,material,sky,width:0,height:0,reflectionTime:-1,reflectEnabled:true});
  this.output=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,samples:2});this.postScene=new THREE.Scene();this.postCamera=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.postMaterial=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{inputColor:{value:this.output.texture}},vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'uniform sampler2D inputColor;varying vec2 vUv;void main(){gl_FragColor=texture2D(inputColor,vUv);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'});this.postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.postMaterial));
  this.color=new THREE.WebGLRenderTarget(1,1,{type:THREE.HalfFloatType,depthTexture:new THREE.DepthTexture(1,1,THREE.UnsignedIntType)});
  this.mirror=new THREE.WebGLRenderTarget(640,640,{type:THREE.HalfFloatType});this.mirrorCamera=new THREE.PerspectiveCamera();this.clip=new THREE.Plane(new THREE.Vector3(0,1,0),-(SEA+.83));
  this.bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);this.size=new THREE.Vector2();this.direction=new THREE.Vector3();
  material.uniforms.sceneColor.value=this.color.texture;material.uniforms.sceneDepth.value=this.color.depthTexture;material.uniforms.reflection.value=this.mirror.texture;
 }
 render(time){
  const {renderer:r,scene:s,camera:c,material:m,sky}=this,u=m.uniforms;
  r.getDrawingBufferSize(this.size);if(this.width!==this.size.x||this.height!==this.size.y){this.width=this.size.x;this.height=this.size.y;this.color.setSize(Math.max(1,Math.floor(this.width*.75)),Math.max(1,Math.floor(this.height*.75)));this.output.setSize(this.width,this.height);}
  u.size.value.copy(this.size);u.waterTime.value=time;u.wind.value=sky.wind.length();u.daylight.value=sky.daylight;u.rain.value=sky.rainAmount;u.sunDirection.value.copy(sky.sunDirection);u.skyTop.value.copy(sky.skyMat.uniforms.topColor.value);u.skyBottom.value.copy(sky.skyMat.uniforms.bottomColor.value);u.fogColor.value.copy(s.fog.color);u.fogNear.value=s.fog.near;u.fogFar.value=s.fog.far;u.near.value=c.near;u.far.value=c.far;
  const waters=[];s.traverse(o=>{if(o.isMesh&&o.material===m&&o.visible){waters.push(o);o.visible=false;}});
  if(!waters.length){const target=r.getRenderTarget();r.setRenderTarget(this.output);r.render(s,c);r.setRenderTarget(target);r.render(this.postScene,this.postCamera);return;}
  const oldTarget=r.getRenderTarget(),oldClip=r.clippingPlanes,shadowUpdate=r.shadowMap.autoUpdate;
  r.setRenderTarget(this.color);r.render(s,c);r.shadowMap.autoUpdate=false;
  u.hasReflection.value=0;
  if(this.reflectEnabled&&c.position.y>SEA+.9){
   const mc=this.mirrorCamera;mc.copy(c);mc.position.y=2*(SEA+.875)-c.position.y;c.getWorldDirection(this.direction);this.direction.y*=-1;mc.up.set(0,-1,0);mc.lookAt(mc.position.clone().add(this.direction));mc.updateMatrixWorld();
   if(time-this.reflectionTime>1/24||this.reflectionTime<0){r.clippingPlanes=[this.clip];r.setRenderTarget(this.mirror);const rainVisible=sky.rain.visible;sky.rain.visible=false;r.render(s,mc);sky.rain.visible=rainVisible;this.reflectionTime=time;
    u.reflectionMatrix.value.copy(this.bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
   }u.hasReflection.value=1;
  }
  r.clippingPlanes=oldClip;r.setRenderTarget(this.output);for(const o of waters)o.visible=true;r.render(s,c);r.setRenderTarget(oldTarget);r.render(this.postScene,this.postCamera);r.shadowMap.autoUpdate=shadowUpdate;
 }
 dispose(){this.color.dispose();this.mirror.dispose();this.output.dispose();this.postMaterial.dispose();}
}
