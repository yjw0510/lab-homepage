/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/reflection.js by integration/port-topics.mjs. Edit it there. */
/* 표면에서 정반사한 빛이 현재 사슬과 만나는 곳을 작은 텍스처에 담는다.
   가까이서만 쓴다. 입자 크기에 견주어 카메라가 충분히 멀 때의 볼록거울 근사다. */
import { TURN, SHADE } from "./metal.js";

import {SHAPE} from "./geometry.js";
const vertex=TURN+SHAPE+`

uniform vec4 uSpin;

uniform vec4 uOrigin;
varying vec3 vN,vWorld;
varying float vAmount;
void main(){
  Site s=shape(int(link.y+.5));
  if(s.size<.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  vN=turn(uSpin,s.n);
  vec3 x=turn(uSpin,s.pos);
  vWorld=uOrigin.xyz+x*uOrigin.w;
  float r=length(x), a=acos(clamp(x.z/r,-1.,1.));
  // 금 표면의 법선이 눈과 이루는 각 t를 구한다. 반사광은 눈과 2t를 이룬다.
  float k=min(.994,1.55/r);
  float t=.5*a;
  for(int i=0;i<4;i++){
    float q=2.*t-a;
    float h=(sin(q)-k*sin(t))/max(.18,2.*cos(q)-k*cos(t));
    t=clamp(t-h,.5*a,1.57079);
  }
  vec2 screen=x.xy/max(.0001,length(x.xy))*sin(t);
  gl_Position=vec4(screen,.33*(r-3.4),1.);
  vAmount=smoothstep(1.51,1.65,r)*(1.-smoothstep(1.49,1.565,t))*s.ao;
}`;
const fragment=SHADE+`
uniform vec3 uInk;
uniform vec4 uPolish;
uniform vec4 uOrigin;
varying vec3 vN,vWorld;
varying float vAmount;
void main(){
  if(vAmount<.01)discard;
  vec3 n=normalize(vN);
  vec3 eye=normalize(uOrigin.xyz-vWorld);
  vec3 tint=mix(vec3(.15,.36,.48),uInk,.72*uPolish.y);
  float beam=shade(vWorld);
  vec3 c=tint*(.13+.55*ambient(n,beam))+.13*strips(reflect(-eye,n),.18);
  gl_FragColor=vec4(c*vAmount,vAmount);
}`;

export function mirror(T,renderer,camera,light,brush,ctx){
  const size=ctx.small?80:144;
  const target=new T.WebGLRenderTarget(size,size);
  light.common[brush.side?"uMirrorB":"uMirror"]={value:target.texture};
  const uniforms=brush.uniforms;
  const pass=new T.Scene(), mat=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,
    uniforms,defines:{MINI:1,STUDIO_N:uniforms.uStudioNear.value.image.width*4},side:T.DoubleSide});
  const reflection=new T.Mesh(brush.cast.geometry,mat);
  reflection.frustumCulled=false;
  pass.add(reflection);
  return {
    prewarm:()=>renderer.compileAsync(pass,camera),
    render(){
      const dim=ctx.small?80:144;
      if(target.width!==dim)target.setSize(dim,dim);
      reflection.visible=brush.cast.visible;
      const saved=renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(pass,camera);
      renderer.setRenderTarget(saved);
    },
    dispose(){mat.dispose();target.dispose();}
  };
}
