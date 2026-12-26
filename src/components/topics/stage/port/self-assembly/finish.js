/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/finish.js by integration/port-topics.mjs. Edit it there. */
import {PS} from "./enamel.js";
// Common light.js supplies the broad studio light and measured neighbour response.
// The smaller strip lights use the panel directions in common/polymer/build.py.
export const FINISH=`
uniform highp sampler2D uGrain;
vec3 grainAt(vec3 p) {
  vec2 q=p.xy+vec2(-.61,.82)*p.z;
  return texture2D(uGrain,q*.167).xyz-.5;
}
uniform highp sampler2D uPanels;
vec3 strips(vec3 d,float rough){
  vec3 c=textureLod(uPanels,studioUV(d),clamp(rough*23.-1.,0.,4.)).rgb;
  return 16.*c*c;
}
`+PS;
const LIGHTS=`
float panel(vec3 ray,vec3 direction,vec2 extent,float tilt,float rough){
  vec3 z=normalize(direction);
  vec3 x=normalize(cross(z,vec3(.0,1.,.0))),y=cross(z,x);
  vec2 uv=vec2(dot(ray,x),dot(ray,y));
  uv=abs(mat2(cos(tilt),sin(tilt),-sin(tilt),cos(tilt))*uv);
  vec2 mask=1.-smoothstep(extent-rough,extent+rough,uv);
  return mask.x*mask.y*smoothstep(.42,.76,dot(ray,z));
}
vec3 strips(vec3 r,float blur){
  vec3 c=vec3(1.,.87,.66)*panel(r,vec3(-.47,.82,.57),vec2(.29,.146),-.54,blur)*4.4;
  c+=vec3(.42,.81,1.)*panel(r,vec3(.90,.33,-.48),vec2(.068,.37),.14,blur)*6.6;
  c+=vec3(1.,.48,.15)*panel(r,vec3(-.89,.19,-.70),vec2(.062,.28),.39,blur)*6.7;
  c+=vec3(.77,.86,1.)*panel(r,vec3(-.10,1.,-.74),vec2(.31,.11),-.21,blur)*3.7;
  c+=vec3(.96,.90,.73)*panel(r,vec3(.33,.29,1.),vec2(.109,.053),.48,blur)*2.55;
  c+=vec3(.67,.78,1.)*panel(r,vec3(.20,-.79,.14),vec2(.27,.036),-.37,blur)*2.1;
  c+=vec3(1.,.59,.29)*panel(r,vec3(-.46,-.50,.53),vec2(.27,.058),-.41,.121)*1.84;
  c+=vec3(.72,.94,1.)*panel(r,vec3(.60,.30,.44),vec2(.18,.12),.72,.17)*1.12;
  return c;
}
`;

// Tabulate the panel radiance once. Reflections still depend on the current
// normal, surface roughness, viewer and moving neighbours.
export function panels(T,renderer){
  const sheet=new T.WebGLRenderTarget(512,256,{depthBuffer:false,minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  sheet.texture.wrapS=T.RepeatWrapping;
  const screen=new T.Scene(),quad=new T.PlaneGeometry(2,2);
  const shader=new T.ShaderMaterial({depthTest:false,depthWrite:false,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:LIGHTS+`
      varying vec2 st;
      void main(){
        float a=(st.x-.5)*6.2831853,b=st.y*3.14159265;
        vec3 r=vec3(sin(a)*sin(b),cos(b),-cos(a)*sin(b));
        gl_FragColor=vec4(sqrt(strips(r,.091)*.0625),1.);
      }`});
  const mesh=new T.Mesh(quad,shader);mesh.frustumCulled=false;screen.add(mesh);
  const saved=renderer.getRenderTarget();
  renderer.setRenderTarget(sheet);renderer.render(screen,new T.Camera());renderer.setRenderTarget(saved);
  shader.dispose();quad.dispose();
  return sheet;
}

export const GOLD_LIGHTS=LIGHTS.slice(0,LIGHTS.indexOf("vec3 strips("));

// Tileable grain in object coordinates. Mip levels suppress shimmer when a
// facet becomes smaller than a pixel. No extra image is downloaded.
export function grain(T){
  const data=new Uint8Array(256*256*4);
  let state=1715;
  for(let i=0;i<data.length;i++){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    data[i]=state>>>24;
  }
  const tex=new T.DataTexture(data,256,256);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
  tex.needsUpdate=true;
  return tex;
}
