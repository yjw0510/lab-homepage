/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/enamel.js by integration/port-topics.mjs. Edit it there. */
// Integrate diffuse, back and broad specular radiance in the studio once.
// The three terms are kept separate. Distance travelled inside the chain,
// dye concentration and visibility of the light change at every fragment.
import {LIGHT_GLSL} from "../light.js";
export function polymerLight(T,renderer,common){
  const screen=new T.Scene(),quad=new T.PlaneGeometry(2,2);
  const target=new T.WebGLRenderTarget(384,384,{depthBuffer:false,
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});
  const shader=new T.ShaderMaterial({depthWrite:false,depthTest:false,uniforms:common,
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:LIGHT_GLSL+`
      varying vec2 st;
      void main(){
        vec2 s=st*2.-1.;
        float r=min(1.,dot(s,s));
        vec3 n=normalize(vec3(s*sqrt(2.-r),1.-r));
        vec3 R=reflect(vec3(0.,0.,-1.),n);
        float front=max(0.,dot(n,studioKey));
        vec3 Y=vec3(.29,.59,.12);
        float diffuse=dot(Y,studioDiffuse(n));
        float through=dot(Y,studioDiffuse(-n));
        float lobe=dot(Y,studioEnv(R,.235));
        float soft=pow(max(0.,dot(R,studioKey)),12.);
        float strip=pow(max(0.,dot(R,normalize(vec3(.63,.54,-.51)))),19.);
        float rim=pow(max(0.,dot(R,normalize(vec3(-.81,.06,-.6)))),16.);
        vec4 light=vec4(.66*diffuse+.41*front,through,.64*lobe+1.9*soft+1.37*strip+rim,front);
        gl_FragColor=sqrt(light*vec4(.42,.42,.104,1.));
      }`});
  const mesh=new T.Mesh(quad,shader);mesh.frustumCulled=false;screen.add(mesh);
  const saved=renderer.getRenderTarget();
  renderer.setRenderTarget(target);renderer.render(screen,new T.Camera());renderer.setRenderTarget(saved);
  shader.dispose();quad.dispose();
  return target;
}

export const PS=`
uniform highp sampler2D uPolymer;
vec3 psCoat(vec3 n,vec3 e,vec3 p,vec3 tint,float key,float ao,float r,float width){
  // Rotate to the eye frame. The texture coordinates follow the undeformed
  // backbone, so neither noise nor the internal cloud moves with the camera.
#ifdef PS_SMALL
  vec3 fleck=vec3(0.);
#else
  vec3 fleck=grainAt(p.yzx*1.27);
#endif
  vec3 cloud=grainAt(p*.121);
  vec3 flow=grainAt(p.zxy*vec3(.26,.69,.80));
  vec3 m=normalize(n+.18*flow+.125*fleck+.17*cloud);
#ifdef HERO
  vec3 fine=grainAt(p*3.8);
  vec3 layer=grainAt((p.zyx+flow*.018)*vec3(.55,1.78,1.53));
  m=normalize(m+.135*layer+.073*fine);
#endif
  vec3 v=normalize(vec3(m.xy-m.z*e.xy,dot(m,e)));
  vec4 light=texture2D(uPolymer,v.xy*inversesqrt(1.+abs(v.z))*.5+.5);
  light*=light*vec4(2.381,2.381,9.615,1.);
  float facing=clamp(dot(n,e),.0,1.);
  float edge=1.-facing;
  float scatter=.47+.53*ao;
  float path=clamp(width*(.21+.79*facing)*(.94+.39*cloud.y+.25*flow.x),.08,2.);
  vec3 pigment=tint*(1.+.28*flow.y+.19*fleck.z+.32*cloud.z);
#ifdef HERO
  pigment*=1.+.19*fine.x+.25*layer.y;
#endif
  vec3 trans=exp(-path*(vec3(2.33)-min(3.45*pigment,1.4)));
  vec3 back=vec3(.24,.28,.27)*(.33+.87*light.g);
  vec3 volume=(pigment*(.058+.83*light.r)*(.43+.57*key)+
               back*trans*sqrt(max(vec3(.03),2.65*pigment)))*scatter;
  float fresnel=.043+.163*edge*edge*edge;
  float smoothness=clamp(.94+.77*flow.z+.6*cloud.x,.37,1.38);
  float shine=light.b*fresnel*smoothness*(.38+.62*key)*scatter;
#ifdef HERO
  // Low-contrast reflection across a rough surface. Limit the narrow lobe
  // so it cannot turn into a row of white glints on the side groups.
  vec3 reflected=reflect(-e,m);
  vec3 gloss=studioEnv(reflected,.185+.08*cloud.y);
  volume+=.093*gloss/(1.+.44*gloss)*(.54+.46*key)*scatter;
  float rim=pow(max(0.,dot(reflected,normalize(vec3(.57,-.2,-.79)))),13.);
  volume+=.16*rim*vec3(.72,.94,.90)*scatter;
#endif
  volume+=vec3(.94,.99,1.)*shine;
  volume+=vec3(.148,.058,.013)*(1.-smoothstep(1.5,2.56,r))*ao;
  return volume+vec3(.016,.022,.021);
}
`;
