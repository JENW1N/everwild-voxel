import {airUniforms,airGLSL} from './atmosphere.js?v=21';
import {horizonUniforms,horizonGLSL} from './horizon.js?v=21';
import * as THREE from 'three';
import {SEA} from './world.js?v=21';

export function waterMaterial(){
 return new THREE.ShaderMaterial({transparent:true,depthWrite:true,side:THREE.DoubleSide,uniforms:{...airUniforms,...horizonUniforms,
  waterTime:{value:0},wind:{value:1},daylight:{value:1},rain:{value:0},near:{value:.05},far:{value:240},
  size:{value:new THREE.Vector2(1,1)},sunDirection:{value:new THREE.Vector3(0,1,0)},
  skyTop:{value:new THREE.Color('#3480c0')},skyBottom:{value:new THREE.Color('#c3d9e5')},
  fogColor:{value:new THREE.Color()},fogNear:{value:40},fogFar:{value:80},
  sceneColor:{value:null},sceneDepth:{value:null},reflection:{value:null},reflectionMatrix:{value:new THREE.Matrix4()},hasReflection:{value:0}
 },vertexShader:`
  attribute float distantWater;varying float vDistantWater;uniform float waterTime,wind,detailRadius;uniform mat4 reflectionMatrix;varying vec3 vWorld,vNormal;varying vec4 vReflection;varying float vDepth;
  void main(){vDistantWater=distantWater;vec3 p=position;vec2 worldXZ=(modelMatrix*vec4(p,1.)).xz;float top=step(.5,normal.y);float movingEdge=max(top,(1.-top)*step(.5,fract(p.y)));float a=(.025+wind*.012)*movingEdge*(1.-distantWater)*(1.-smoothstep(detailRadius*8.,detailRadius*13.,distance(worldXZ,cameraPosition.xz)));
   p.y+=sin(worldXZ.x*.65+worldXZ.y*.32+waterTime*1.4)*a+sin(worldXZ.y*.94-worldXZ.x*.21+waterTime*.9)*a*.6;
   vWorld=(modelMatrix*vec4(p,1.)).xyz;vNormal=normal;vReflection=reflectionMatrix*vec4(vWorld,1.);
   vec4 view=modelViewMatrix*vec4(p,1.);vDepth=-view.z;gl_Position=projectionMatrix*view;
  }`,fragmentShader:`
  ${airGLSL}
 ${horizonGLSL}
 varying float vDistantWater;
 uniform float waterTime,wind,daylight,rain,near,far,fogNear,fogFar,hasReflection;uniform vec2 size;uniform vec3 sunDirection,skyTop,skyBottom,fogColor;uniform sampler2D sceneColor,sceneDepth,reflection;uniform mat4 reflectionMatrix;
  varying vec3 vWorld,vNormal;varying vec4 vReflection;varying float vDepth;
  float linearDepth(float d){return (near*far)/(far-d*(far-near));}
  void main(){
   if(vDistantWater>.5&&detailCovered(vWorld.xz)>.5)discard;
   vec2 uv=gl_FragCoord.xy/size;float top=step(.5,abs(vNormal.y));
   float a=.025+wind*.012;
   vec2 slope=vec2(cos(vWorld.x*.65+vWorld.z*.32+waterTime*1.4)*.65+cos(vWorld.z*.94-vWorld.x*.21+waterTime*.9)*-.126,cos(vWorld.x*.65+vWorld.z*.32+waterTime*1.4)*.32+cos(vWorld.z*.94-vWorld.x*.21+waterTime*.9)*.564)*a;
   float detailFade=1.-smoothstep(12.,90.,length(cameraPosition-vWorld));slope*=1.-smoothstep(35.,260.,length(cameraPosition-vWorld));slope+=vec2(sin(vWorld.x*3.7+vWorld.z*2.1+sin(vWorld.z*.8)+waterTime*1.7),cos(vWorld.z*4.2-vWorld.x*1.7+sin(vWorld.x*.7)-waterTime*2.1))*(.009+rain*.016)*detailFade;
   vec3 n=normalize(mix(vNormal,vec3(-slope.x,1.,-slope.y),top));if(!gl_FrontFacing)n=-n;
   vec3 view=normalize(cameraPosition-vWorld);float fresnel=.025+.975*pow(1.-max(dot(view,n),0.),5.);
   float depth=max(0.,linearDepth(texture2D(sceneDepth,uv).r)-vDepth)*length(cameraPosition-vWorld)/max(vDepth,.05);
   vec2 distortion=(viewMatrix*vec4(n.x,0.,n.z,0.)).xy*.014*min(depth*.25,1.);vec2 refractUv=clamp(uv+distortion,vec2(.002),vec2(.998));
   float foreground=linearDepth(texture2D(sceneDepth,refractUv).r)-vDepth;refractUv=mix(uv,refractUv,smoothstep(.02,.25,foreground));
   vec3 bottom=texture2D(sceneColor,refractUv).rgb;vec3 absorption=exp(-vec3(.24,.065,.035)*depth);
   vec3 water=mix(vec3(.015,.13,.16)*(.20+daylight*.80),bottom,absorption);
   vec3 ray=reflect(-view,n);vec3 reflected=mix(skyBottom,skyTop,pow(max(ray.y,0.),.48));
   vec4 rippleProjection=reflectionMatrix*vec4(vWorld+vec3(n.x,0.,n.z)*.65,1.);vec2 reflectUv=rippleProjection.xy/rippleProjection.w;
   float seaSurface=1.-smoothstep(.12,.5,abs(vWorld.y-${SEA+.875}));
   if(hasReflection>.5&&seaSurface>.5&&top>.5&&gl_FrontFacing&&all(greaterThan(reflectUv,vec2(.002)))&&all(lessThan(reflectUv,vec2(.998)))){float edge=min(min(reflectUv.x,1.-reflectUv.x),min(reflectUv.y,1.-reflectUv.y));reflected=mix(reflected,texture2D(reflection,reflectUv).rgb,smoothstep(.002,.035,edge));}
   vec3 halfVector=normalize(view+sunDirection);float sparkleAA=1.+dot(fwidth(n),fwidth(n))*3500.;float glint=pow(max(dot(n,halfVector),0.),mix(260.,80.,rain)/sparkleAA)*daylight*(1.-rain*.8)/sqrt(sparkleAA);
   if(!gl_FrontFacing){water=bottom;float internalReflection=1.-smoothstep(.58,.74,max(dot(view,n),0.));fresnel=mix(fresnel,.90,internalReflection*.8);reflected=airWater*(.8+.2*daylight);}
   float interfaceFade=smoothstep(.025,.22,abs(cameraPosition.y-vWorld.y));fresnel=mix(min(fresnel,.06),fresnel,interfaceFade);
   vec3 color=mix(atmosphere(water,vWorld-cameraPosition),reflected,clamp(fresnel,.025,.96))+vec3(1.,.84,.59)*glint*1.5;
   float shoreDepth=depth*max(abs(view.y),.08),contactAA=clamp(fwidth(shoreDepth),.015,.055);float foam=(1.-smoothstep(.025,.13+contactAA,shoreDepth))*(.65+.35*sin(vWorld.x*2.7+vWorld.z*2.1+waterTime*1.2));color=mix(color,vec3(.63,.79,.80)*(.3+daylight*.7),clamp(foam*.11*top*float(gl_FrontFacing),0.,.11));
   float backgroundDepth=texture2D(sceneDepth,uv).r;vec3 through=texture2D(sceneColor,uv).rgb;if(backgroundDepth<.99999)through=atmosphere(through,(vWorld-cameraPosition)*linearDepth(backgroundDepth)/max(vDepth,.05));color=mix(through,color,interfaceFade);
   float edgeFog=smoothstep(airRange*.78,airRange*.98,length(vWorld-cameraPosition));if(airUnderwater<.5)color=mix(color,airHorizon,edgeFog*edgeFog);gl_FragColor=vec4(color,1.);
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
  this.bias=new THREE.Matrix4().set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1);this.size=new THREE.Vector2();this.direction=new THREE.Vector3();this.captureClear=new THREE.Color();
  material.uniforms.sceneColor.value=this.color.texture;material.uniforms.sceneDepth.value=this.color.depthTexture;material.uniforms.reflection.value=this.mirror.texture;
 }
 render(time){
  const {renderer:r,scene:s,camera:c,material:m,sky}=this,u=m.uniforms;
  r.getDrawingBufferSize(this.size);if(this.width!==this.size.x||this.height!==this.size.y){this.width=this.size.x;this.height=this.size.y;this.color.setSize(Math.max(1,Math.floor(this.width*.75)),Math.max(1,Math.floor(this.height*.75)));this.output.setSize(this.width,this.height);}
  u.size.value.copy(this.size);u.waterTime.value=time;u.wind.value=sky.wind.length();u.daylight.value=sky.daylight;u.rain.value=sky.rainAmount;u.sunDirection.value.copy(sky.sunDirection);u.skyTop.value.copy(sky.skyMat.uniforms.topColor.value);u.skyBottom.value.copy(sky.skyMat.uniforms.bottomColor.value);u.fogColor.value.copy(s.fog.color);u.fogNear.value=s.fog.near;u.fogFar.value=s.fog.far;u.near.value=c.near;u.far.value=c.far;
  const overlays=[];s.traverse(o=>{if(o.visible&&o.userData.interactionOverlay)overlays.push(o);});const waters=[];s.traverse(o=>{if(o.isMesh&&o.material===m&&o.visible){waters.push(o);o.visible=false;}});
  if(!waters.length){const target=r.getRenderTarget();r.setRenderTarget(this.output);r.render(s,c);r.setRenderTarget(target);r.render(this.postScene,this.postCamera);return;}
  for(const o of overlays)o.visible=false;const oldTarget=r.getRenderTarget(),oldClip=r.clippingPlanes,shadowUpdate=r.shadowMap.autoUpdate;
  const rainBefore=sky.rain.visible,skyParts=[sky.dome,sky.clouds,sky.stars,sky.sun,sky.moon],skyVisibility=skyParts.map(o=>o.visible),airEnabled=airUniforms.airEnabled.value,clearAlpha=r.getClearAlpha();r.getClearColor(this.captureClear);sky.rain.visible=false;airUniforms.airEnabled.value=0;
  if(sky.immersion>0){sky.dome.visible=true;sky.clouds.visible=!sky.specialDimension;sky.stars.visible=sky.specialDimension!=='nether';sky.sun.visible=sky.airSunVisible;sky.moon.visible=sky.airMoonVisible;r.setClearColor(sky.skyMat.uniforms.bottomColor.value);}
  try{r.setRenderTarget(this.color);r.render(s,c);}finally{airUniforms.airEnabled.value=airEnabled;sky.rain.visible=rainBefore;skyParts.forEach((o,i)=>o.visible=skyVisibility[i]);r.setClearColor(this.captureClear,clearAlpha);}r.shadowMap.autoUpdate=false;
  u.hasReflection.value=0;
  if(this.reflectEnabled&&c.position.y>SEA+.885){
   const mc=this.mirrorCamera;mc.copy(c);mc.position.y=2*(SEA+.875)-c.position.y;c.getWorldDirection(this.direction);this.direction.y*=-1;mc.up.set(0,-1,0);mc.lookAt(mc.position.clone().add(this.direction));mc.updateMatrixWorld();
   if(time-this.reflectionTime>1/24||this.reflectionTime<0){r.clippingPlanes=[this.clip];r.setRenderTarget(this.mirror);const rainVisible=sky.rain.visible;sky.rain.visible=false;airUniforms.airMirror.value=1;r.render(s,mc);airUniforms.airMirror.value=0;sky.rain.visible=rainVisible;this.reflectionTime=time;
    u.reflectionMatrix.value.copy(this.bias).multiply(mc.projectionMatrix).multiply(mc.matrixWorldInverse);
   }u.hasReflection.value=1;
  }
  r.clippingPlanes=oldClip;r.setRenderTarget(this.output);for(const o of waters)o.visible=true;for(const o of overlays)o.visible=true;r.render(s,c);r.setRenderTarget(oldTarget);r.render(this.postScene,this.postCamera);r.shadowMap.autoUpdate=shadowUpdate;
 }
 dispose(){this.color.dispose();this.mirror.dispose();this.output.dispose();this.postMaterial.dispose();}
}
