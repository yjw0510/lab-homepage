/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/lens.js by integration/port-topics.mjs. Edit it there. */
// 입사면에서 꺾인 광선을 육각기둥의 세 쌍의 옆면과 끝면까지 따라간다.
// 전반사가 일어나면 만난 면에서 다시 출발한다. 팔의 모따기와 뿌리의 법선은 Blender에서 가져온다.
export const prismRay = `
uniform sampler2D layer;
uniform mat4 projectionMatrix;
uniform vec3 ground;
uniform float solid;
// 접사 광원 두 개가 각 면에 비치는 범위다. 카메라에 붙이지 않고 시료의 좌표에 둔다.
vec3 glint(vec3 dir,vec3 pt,float rough) {
  vec3 q=dir+pt*.0072;
  float band=.046+rough*.55;
  float key=gauss((q.x+.68*q.z-.07)/band)*smoothstep(.47,.65,q.z)*smoothstep(-.8,-.35,q.y);
  float edge=gauss((q.y-.24*q.x-.46)/(.057+rough*.47))*smoothstep(.34,.7,q.x)*smoothstep(-.27,-.08,q.z);
  return vec3(1.,.988,.946)*key*8.6+vec3(.902,.973,1.)*edge*7.25;
}
// 굴절하거나 반사된 광선에 가장 먼저 걸리는 이웃을 찾는다. 접촉면 가까이에서
// 이웃이 광원을 가리면 그 결정의 반사와 투과광이 대신 보인다.
vec3 intercepted(vec3 pt,vec3 ray,vec3 farLight,float rough){
  int id=4*int(rodID.x+.5)+int(rodID.y+.5);
  StudioHit hit=studioTrace(id,pt,ray,.019+rough*.38);
  if(hit.id<0)return farLight;
  vec3 c=studioColor(hit.id).rgb;
  vec3 inner=refract(ray,hit.n,1./1.69);
  vec3 outRay=refract(inner,-reflect(hit.n,inner),1.69);
  vec3 r=reflect(ray,hit.n);
  vec3 bounce=env(r,.102)+glint(r,hit.p,.122);
  float f=.081+.65*pow(1.-clamp(-dot(hit.n,ray),0.,1.),4.);
  return mix(farLight,mix(c*(.067+env(outRay,.135)),bounce,f),.87*hit.weight);
}
void wallHit(vec3 p,vec3 dir,vec3 n,float w,inout float len,inout vec3 hit) {
  float k=dot(dir,n);
  vec3 outN=n*sign(k);
  float d=(w-dot(p,outN))/max(.00001,abs(k));
  if(d>.0008 && d<len){len=d;hit=outN;}
}
vec3 transmittedLight(vec3 d, vec3 n, vec3 axis, vec3 plane, vec3 offset, float tip, float root,
                      float scale, float rough, float green, out float opticalDepth) {
  const float eta=1.69;
  vec3 ray=refract(d,n,1./eta);
  vec3 B=cross(axis,plane)*.8660254;
  vec3 p=offset;
  float h=params.x, dist=0.;
  float width=mix(.406,.36,tip)+.165*root;
  vec3 into=ray;
  vec3 mirror=vec3(0.);
  float escape=0.;
  for(int i=0;i<3;i++){
    float rate=dot(axis,ray);
    float len=min(4.,max(.002,(rate>0.?params.y-h:h+.52))/max(.001,abs(rate)));
    vec3 normal=axis*sign(rate);
    wallHit(p,ray,plane,width,len,normal);
    wallHit(p,ray,.5*plane+B,width,len,normal);
    wallHit(p,ray,.5*plane-B,width,len,normal);
    h+=rate*len;
    p+=(ray-axis*rate)*len;
    dist+=len;
    into=reflect(ray,normal);
    if(i==0) mirror=into;
    vec3 outRay=refract(ray,-normal,eta);
    if(dot(outRay,outRay)>.5){into=outRay;escape=1.;break;}
    ray=into;
  }
  vec3 exitPoint=P+scale*(p-offset+axis*(h-params.x));
  vec2 delta=correction(section);
  vec4 projected=projectionMatrix*viewMatrix*vec4(exitPoint+into*5.2-vec3(delta,0.),1.);
  projected.xy+=sign(delta)*panes*projected.w;
  vec2 uv=projected.xy/max(.01,projected.w)*.5+.5;
  float visible=smoothstep(0.,.09,min(.5-abs(.5-uv.x),.5-abs(.5-uv.y)))*
                smoothstep(.06,.62,dot(into,d));
  vec4 farSide=textureLod(layer,clamp(uv,vec2(.002),vec2(.998)),.95+.42*root);
  vec3 backing=pow(max(farSide.rgb+ground*(1.-farSide.a),vec3(.0)),vec3(2.2));
  vec3 envLight=env(into,rough+.009)+.39*glint(into,exitPoint,rough);
  // 두 표본의 화면이 맞닿아도 반대편 박막의 상이 이쪽으로 넘어오지 않는다.
  if(dot(delta,delta)>0.){
    vec2 ndc=2.*uv-1.+projectionMatrix[2].xy;
    visible*=smoothstep(.014,.075,dot(ndc,sign(delta)));
  }
  vec3 scene=mix(envLight,backing,.78*visible);
  if(escape>.5)scene=intercepted(exitPoint+.015*into,into,scene,rough);
  vec3 inward=reflect(mirror,plane);
  vec3 internal=env(inward,rough+.033)+.64*glint(inward,P,rough);
  opticalDepth=mix(clamp(dist,.14,3.7),1.29,root*.71)*scale;
  vec3 extinction=mix(vec3(.64,.47,.44),vec3(3.84,.84,1.38),green);
  vec3 trans=exp(-extinction*opticalDepth);
  vec3 light=(.91*scene+.195*internal+.018)*(.52+.48*escape);
  return trans*light;
}
`;

// 4개 화소에서 모은 흐림 반경을 더 낮은 해상도에서도 보간한다.
// 마지막에 색과 불투명도를 같은 반경으로 모아 흐린 결정 바깥에도 빛을 나눈다.
export const defocus = {
  vertexShader:`varying vec2 tc;
    void main(){tc=uv;gl_Position=vec4(position.xy,0.,1.);}`,
  fragmentShader:`
    varying vec2 tc;
    uniform sampler2D depthMap;
    uniform vec2 clipPlane, screen;
    uniform float focal, fog, magnification,solid;
    float circle(vec2 uv){
      float depth=texture2D(depthMap,uv).r;
      float inv=(1.-depth)/clipPlane.x+depth/clipPlane.y;
      float r=abs(1.-focal*inv)*fog*12./magnification;
      return min(9.,mix(r,mix(5.3,.67,solid),step(.99999,depth)));
    }
    void main(){
      vec2 h=vec2(.63,-.63)*magnification/screen;
      vec4 q=vec4(circle(tc+h),circle(tc-h),circle(tc+h.xx),circle(tc-h.xx));
      float m=dot(q,vec4(.25));
      gl_FragColor=vec4(m/10.,0.,0.,1.);
    }`
};

// 고정된 표면의 결을 화면 해상도에 맞춰 읽는다.
export function grainTexture(T) {
  const width = 256, data = new Uint8Array(width*width);
  let seed = 13417;
  for(let i=0;i<data.length;i++){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    data[i]=seed>>>24;
  }
  const texture=new T.DataTexture(data,width,width,T.RedFormat);
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=texture.needsUpdate=true;
  return texture;
}

// 앞줄에서도 초점을 벗어난 끝만 흐려진다. 접촉 부근에서 뒷줄의 깊이를 읽으면
// 두 결정 사이에 밝은 띠가 생기므로 앞줄의 색과 깊이만 한 쌍으로 읽는다.
export const focusFront = {
  vertexShader: defocus.vertexShader,
  fragmentShader: `
    varying vec2 tc;
    uniform vec2 screen, clipPlane;
    uniform float focal, fog, magnification, entry;
    uniform sampler2D pathColor, pathDepth;
    float disk(vec2 uv) {
      float z=texture2D(pathDepth,uv).r;
      float inv=(1.-z)/clipPlane.x+z/clipPlane.y;
      return z>.99999 ? 0. : min(3.,abs(1.-focal*inv)*9.8*fog/magnification);
    }
    void main() {
      if(textureLod(pathColor,tc,3.).a<.0001)discard;
      vec2 px=magnification/screen;
      vec2 step1=px*vec2(1.35,.52);
      float r=disk(tc);
      // 초점 밖의 팔이 끝나도 같은 반경으로 바깥까지 퍼진다.
      float edge=max(max(disk(tc+step1),disk(tc-step1)),
                     max(disk(tc+step1.yx*vec2(-1.,1.)),disk(tc-step1.yx*vec2(-1.,1.))));
      r=mix(.53,max(.68,r*.87),1.-entry);
      r=max(r,edge*.64*(1.-entry));
      vec2 p=px*r;
      float level=clamp(log2(r*px.y*float(textureSize(pathColor,0).y))-1.32,0.,1.6);
      vec4 c=textureLod(pathColor,tc,level)*.16;
      vec2 a=vec2(.53,.14)*p, b=vec2(-.14,.53)*p;
      vec2 d=vec2(.54,.73)*p, e=vec2(-.73,.54)*p;
      c+=.131*(textureLod(pathColor,tc+a,level)+textureLod(pathColor,tc-a,level));
      c+=.131*(textureLod(pathColor,tc+b,level)+textureLod(pathColor,tc-b,level));
      c+=.079*(textureLod(pathColor,tc+d,level)+textureLod(pathColor,tc-d,level));
      c+=.079*(textureLod(pathColor,tc+e,level)+textureLod(pathColor,tc-e,level));
      gl_FragColor=c;
    }`,
};
