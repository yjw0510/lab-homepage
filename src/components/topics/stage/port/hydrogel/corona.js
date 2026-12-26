/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/corona.js by integration/port-topics.mjs. Edit it there. */
// 미셀에서 가닥과 마디를 함께 그린다. 한 마디의 사각형에는 양쪽 결합의
// 절반씩만 담는다. 각 광선에서 가장 먼저 만나는 표면의 깊이를 기록한다.
import {surface} from "./network-lit.js";

const sweep=`
uniform float behind,focal,focusSpan;
out vec2 xy;
flat out vec3 pigment,leftEnd,rightEnd;
flat out float depth,radius,seed,weight,thread,opticalDepth;
bool invisible(float z){
  float k=abs(z-focal)/focusSpan;
  return behind>.5?k<.27:k>1.21;
}
void paint(vec3 p,vec4 a,vec4 b,float r,float wire,vec3 c){
  pigment=c;
  weight=1.;
  seed=float(gl_InstanceID);
  depth=p.z;
  radius=r;
  thread=wire;
  // 3차원 결합의 중점을 투영한다. 원근에 의한 차이는 먼저 보정한다.
  float w=1.-p.z/distanceToEye;
  vec3 u=.5*(p+a.xyz),v=.5*(p+b.xyz);
  leftEnd=vec3(u.xy*w/(1.-u.z/distanceToEye)-p.xy,u.z-p.z);
  rightEnd=vec3(v.xy*w/(1.-v.z/distanceToEye)-p.xy,v.z-p.z);
  vec2 hi=max(vec2(r),max(leftEnd.xy,rightEnd.xy)+wire);
  vec2 lo=min(vec2(-r),min(leftEnd.xy,rightEnd.xy)-wire);
  xy=mix(lo,hi,.5+.5*position.xy);
  p.xy+=xy;
  gl_Position=projectView(p);
}`;

// 원통 앞면에서 시선에 수직인 성분과 평행한 성분을 따로 구한다.
// 축이 카메라를 향하는 경우에도 끝의 둥근 단면은 남긴다.
const fragment=`
in vec2 xy;
flat in vec3 pigment,leftEnd,rightEnd;
flat in float depth,radius,seed,weight,thread,opticalDepth;
uniform float focal,behind,focusSpan;
out vec4 pixel;
void strand(vec3 end,inout vec4 hit){
  float l=max(.00001,length(end.xy));
  vec2 axis=end.xy/l;
  vec2 side=vec2(-axis.y,axis.x);
  float x=dot(xy,axis),y=dot(xy,side);
  float h=thread*thread-y*y;
  if(h<0.||x< -thread||x>l+thread)return;
  float c=inversesqrt(l*l+end.z*end.z);
  float rise=sqrt(h);
  float t=clamp((x+rise*end.z*c)/l,0.,1.);
  vec2 offset=xy-t*end.xy;
  float z2=thread*thread-dot(offset,offset);
  if(z2<0.)return;
  float z=sqrt(z2),front=t*end.z+z;
  if(front>hit.w)hit=vec4(vec3(offset,z)/thread,front);
}
void main(){
  float k=abs(opticalDepth-focal)/focusSpan;
  float amount=weight*(behind>.5?smoothstep(.27,.78,k):1.-smoothstep(.39,1.21,k));
  if(amount<.002)discard;
  float h=radius*radius-dot(xy,xy);
  vec4 hit=vec4(0.,0.,0.,-1.);
  if(h>=0.){
    float z=sqrt(h);
    hit=vec4(vec3(xy,z)/radius,z);
  }
  strand(leftEnd,hit);
  strand(rightEnd,hit);
  if(hit.w<-.5)discard;
  gl_FragDepth=.5-(depth+hit.w)/64.;
  float phase=sin(seed*1.32);
  vec3 N=normalize(hit.xyz+.041*sin(4.31*hit.yzx+seed*vec3(.83,1.61,1.23)));
  vec3 lamp=studioDiffuse(N);
  vec3 eye=vec3(0.,0.,-1.);
  vec3 R=reflect(eye,N);
  float edge=1.-max(0.,N.z);
  vec3 reflected=studioEnv(R,.121+.033*phase);
  float a=dot(N,leftEnd)/max(.00001,length(leftEnd));
  float b=dot(N,rightEnd)/max(.00001,length(rightEnd));
  float sky=1.-.61*smoothstep(.18,1.,max(a,b));
  vec3 c=pigment*pigment*(.173+lamp)*sky*(.93+.139*phase);
  c+=reflected*(.082+.139*edge*edge)*sky;
  if(behind<.5){
    c+=.22*studioEnv(refract(eye,N,.73),.24)*pigment*pigment;
    vec3 rim=vec3(.57,.73,.38+.11*phase);
    c+=vec3(.25,.46,.77)*smoothstep(.945,1.,dot(N,normalize(rim)))*sky;
    c+=vec3(.09,.21,.51)*smoothstep(.85,1.,dot(N,normalize(vec3(-.59,-.78,.19))))*sky;
  }
  c*=1.-.28*edge*edge;
  float haze=.027+.47*(1.-exp(-.27*max(0.,(focal-opticalDepth)/focusSpan)));
  vec3 film=pow(studioNeutral(c),vec3(.454545));
  pixel=vec4(mix(film,vec3(.45,.64,.77),haze),1.)*amount;
}`;

export function strands({T,plane,studio,materials},world,num,vertex,uniforms){
  const g=new T.InstancedBufferGeometry();
  g.setAttribute("position",plane.attributes.position);
  g.setIndex(plane.index);
  g.instanceCount=num;
  const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:{...studio.uniforms,...uniforms},
    vertexShader:surface+sweep+vertex,fragmentShader:studio.glsl+fragment});
  const mesh=new T.Mesh(g,mat);
  mesh.frustumCulled=false;
  world.add(mesh);
  materials.push(g,mat);
  return mesh;
}
