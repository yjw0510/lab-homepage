/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/lacquer.js by integration/port-topics.mjs. Edit it there. */
import {exposure} from './network.js';
import {approach} from './approach.js';
import {solution} from './solution.js';
import {createLight} from "../light.js";
import {registerBond} from './neighbors.js';

const channel=x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
const linear=new WeakMap();
function rgb(c){
  if(!linear.has(c))linear.set(c,c.map(channel));
  return linear.get(c);
}
// 화면 좌표로 놓은 3차원 모형. 원자와 결합, 경로는 각각 한 번에 묶어 그린다.
// 직교 투영을 써서 검사기가 보는 거리와 실제 투영 거리를 같게 한다.
const output = `
out vec4 frag;
vec3 safeUnit(vec3 v){return v*inversesqrt(max(dot(v,v),1e-8));}
// 초점에서 벗어나는 분자 너머로 용매가 그대로 비쳐야 한다.
void paint(vec3 c,float op){frag=vec4(c,op);}
`;
const surface=output+`
flat in int item;
centroid in vec3 vp;
uniform vec4 config;
uniform float clock,fluid,opacity;

uniform vec4 lamps[6];
uniform vec4 tones[6];
uniform int sources;
const vec3 V=vec3(0.,0.,1.);
vec3 lit(vec3 dye,vec3 n,float rough,float metal){
  if(metal>.5){
    vec3 surface=studioShade(item,vp,n,V,dye,rough,STUDIO_METAL);
    return linearToOutputTexel(vec4(studioNeutral(surface),1.)).rgb;
  }
  float blur=smoothstep(.13,.64,length(fwidth(n)));
  float nv=clamp(n.z,0.,1.);
  float gloss=mix(rough,.33,blur);
  vec3 R=reflect(-V,n);
  #ifdef PER_RAY
    vec4 rt=vReflection;
  #else
    vec4 rt=studioReturn(item,vp,R,gloss,STUDIO_GLASS);
  #endif
  vec3 env=studioEnv(R,gloss)*(1.-rt.a)+rt.rgb;
  #ifdef STUDIO_INTERPOLATE
    vec4 light=vStudioIrradiance;
  #else
    vec4 light=studioLighting(item,vp,n);
  #endif
  // 굴절한 광선이 뒷면을 지나기까지의 거리로 색유리의 흡수를 계산한다.
  vec3 inner=refract(-V,n,1./1.47);
  float c=clamp(-dot(n,inner),0.,1.);
  vec3 back=normalize(n+2.*c*inner);
  vec3 ray=refract(inner,-back,1.47);
  #ifdef PER_RAY
    vec4 through=vTransmission;
  #else
    vec4 through=studioThrough(item,vp,back,ray,gloss);
  #endif
  vec3 sky=studioEnv(ray,gloss+.039);
  vec3 turn=reflect(inner,back);
  vec3 bounce=refract(turn,-normalize(back+2.*c*turn),1.47);
  float f=.047+.953*pow(1.-nv,4.7);
  float white=smoothstep(.56,.85,dye.g);
  vec3 pigment=pow(max(vec3(.003),dye),vec3(.78*c));
  vec3 body=pigment*(light.rgb*(.16+.38*white)+.087);
  vec3 exitLight=(1.-through.a)*sky+through.rgb;
  body+=pigment*(1.-.65*white)*(.68*exitLight+.075*studioEnv(bounce,gloss+.045))*(.4+.6*light.a);
  // 서로 다른 깊이에서 굴절한 하늘빛과 바탕빛을 유리의 뒷면에 비춘다.
  if(opacity>0.){
    vec3 aqua=mix(vec3(.085,.264,.447),vec3(.094,.261,.307),fluid);
    float h=clamp(.5+(vp.y-config.y)/config.w,0.,1.);
    float lightPath=clamp(1.-.001*vp.z,.1,1.6);
    body+=aqua*opacity*(.046+.069*h)*lightPath;
    env+=aqua*opacity*(.24+.37*h)*max(.0,1.-rt.a);
  }
  vec3 result=mix(body,env,f);
  // 움직이는 결합의 빛이 가까운 표면과 유리 안쪽에 닿는다.
  for(int j=0;j<6;j++){
    if(j>=sources)break;
    vec3 d=lamps[j].xyz-vp;
    float range=length(d)/lamps[j].w;
    vec3 dir=safeUnit(d);
    float spec=pow(max(dot(R,dir),0.),14.);
    float spread=1.-smoothstep(.17,1.32,range);
    result+=tones[j].rgb*tones[j].a*(1.32*spread*spread*(.42+.58*clamp(dot(n,dir)+.34,0.,1.))+.48*spec/(1.+range*range));
  }
  return linearToOutputTexel(vec4(studioNeutral(result),1.)).rgb;
}
// 유리 안쪽의 작은 흔적은 물체 좌표에 고정하고 화소보다 작아질 때는 평균한다.
float seedValue(vec2 t){
  vec3 v=fract(t.xyx*vec3(.1031,.0973,.1761));
  v+=dot(v,v.yzx+33.33);
  return fract((v.x+v.y)*v.z);
}
float specks(vec2 uv){
  vec2 base=floor(uv),f=fract(uv);
  f=f*f*(3.-2.*f);
  float a=mix(seedValue(base),seedValue(base+vec2(1.,0.)),f.x);
  float b=mix(seedValue(base+vec2(0.,1.)),seedValue(base+1.),f.x);
  return mix(a,b,f.y)-.5;
}
vec3 enamel(vec3 color,vec3 n,float roughness,float metal,float seed){
  float phase=31.*color.r+23.*color.g+13.*roughness+seed;
  float resolvable=1.-smoothstep(.018,.10,length(fwidth(n)));
  vec3 p=n.zxy*vec3(13.2,9.1,16.7)+phase;
  vec3 grain=sin(5.7*p+cos(p.yzx))*resolvable;
  vec3 wave=sin(p+sin(p.zxy));
  float v=dot(wave,vec3(.45,.22,.33));
  float dielectric=1.-step(.5,metal);
  vec3 micro=safeUnit(n+dielectric*(.011*wave+.005*grain));
  float rough=mix(.105+.032*v+.014*grain.x,roughness,metal);
  vec3 res=lit(color.rgb*(1.+dielectric*.059*v),micro,rough,metal);
  if(opacity>.001){
    float clear=opacity*resolvable*dielectric;
    vec2 q=n.xy*36.+n.z*vec2(5.3,-3.2)+wave.xy+phase;
    float detail=.57*specks(q)+.43*specks(mat2(.9,1.55,-1.55,.9)*q);
    float lower=smoothstep(.12,.77,-n.y);
    vec3 shine=vec3(.99,.80,.68)*(.42+.58*color.rgb);
    res+=clear*(.134*detail*shine+lower*(.14*color.rgb-.033)*max(0.,n.z));
  }
  return res;
}
`;
// 이웃의 반사와 굴절은 표면의 각 정점에서 추적하고 스튜디오 반사와 잔결은 화소마다 계산한다.
// 금속 이온의 작은 거울상은 화소마다 직접 추적한다.
const optical=`
#ifdef PER_VERTEX
out vec4 vStudioIrradiance;
centroid out vec4 vReflection,vTransmission;
void shadeVertex(int id,vec3 p,vec3 N,float metal){
  vec3 n=normalize(N);
  vStudioIrradiance=studioLighting(id,p,n);
  vReflection=vec4(0.);vTransmission=vec4(0.);
  if(metal>.5||n.z<-.12)return;
  vec3 view=vec3(0.,0.,-1.);
  vReflection=studioReturn(id,p,reflect(view,n),.118,STUDIO_GLASS);
  vec3 path=refract(view,n,1./1.47);
  vec3 rear=reflect(n,path);
  vec3 ray=refract(path,-rear,1.47);
  if(dot(ray,ray)>.5)vTransmission=studioThrough(id,p,rear,ray,.118);
}
#endif
`;
const ballVertex=optical+`
in vec4 ar,ink,coat;
in float grainPhase;
centroid out vec3 vp,vn;
out vec4 params;
out vec4 vc;
flat out int item;
void main(){
  vn=normal;vc=ink;
  item=int(coat.w);params=vec4(coat.xyz,grainPhase);
  vp=ar.xyz+position*ar.w;
  #ifdef PER_VERTEX
    shadeVertex(item,vp,vn,coat.y);
  #endif
  gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.);
}`;
const ballFrag=surface+`
centroid in vec3 vn;
in vec4 params;
in vec4 vc;
void main(){
  vec3 n=safeUnit(vn);
  // 칠의 굴곡을 표면 좌표에 고정한다. 작은 원자에서는 한 화소보다 가는 굴곡을 평균한다.
  vec3 c=enamel(vc.rgb,n,params.x,params.y,params.w);
  vec3 accent=params.z<0.?vec3(.21,.657,1.):vec3(1.,.633,.065);
  c=mix(c,accent,abs(params.z)*(.09+.87*(1.-smoothstep(.16,.69,n.z))));
  paint(c,vc.a);
}`;

// 양 끝은 구 속에서 시작한다. 결합이 사라질 때에는 남는 반쪽이나 뾰족한 끝이 없다.
const rodVertex=optical+`
in vec4 endA,endB,ca,cb,shape;
in vec4 hot;
centroid out vec3 vp,vn;
flat out int item;
out vec3 glint;
in vec4 joinCoat;
out vec4 vc;
out vec3 bondData;
void main(){
  vec3 d=endB.xyz-endA.xyz;
  float lengthD=max(length(d),.0001);
  vec3 axis=d/lengthD;
  vec3 side=normalize(vec3(-axis.y,axis.x,0.)+vec3(.000001,0.,0.));
  vec3 radial=side*position.y+cross(axis,side)*position.z;
  float w=shape.x, offset=shape.y, u=position.x;
  float ra=sqrt(max(.01,endA.w*endA.w-offset*offset));
  float rb=sqrt(max(.01,endB.w*endB.w-offset*offset));
  // 두 원호를 직선으로 잇는다. 구에 닿는 점에서 위치와 법선이 모두 이어진다.
  float mid=.5*(lengthD+ra-rb);
  bool first=u<.5;
  // 이중 결합의 양쪽 관은 구의 중심을 비켜 간다. 관 둘레를 따라 단면을 돌리면
  // 그 단면에서 보이는 구의 반지름과 관 바깥까지의 거리가 함께 달라진다.
  float shift=offset*position.y;
  float W=w+shift;
  float r0=first?ra:rb;
  float rad=sqrt(r0*r0+shift*shift);
  float halfSpan=max(.005,first?mid:lengthD-mid);
  float fillet=clamp((.9409*halfSpan*halfSpan+W*W-rad*rad)/(2.*max(.01,rad-W)),.001,shape.w*rad);
  float x0=sqrt(max(0.,(rad+fillet)*(rad+fillet)-(W+fillet)*(W+fillet)));
  float local=2.*min(u,1.-u);
  float theta=atan(x0,W+fillet)*max(0.,1.-local/.60);
  float axial=x0-fillet*sin(theta)+max(0.,local-.6)*2.5*(halfSpan-x0);
  float width=w+fillet*(1.-cos(theta));
  if(x0>halfSpan){axial=mix(.61*rad,halfSpan,local);width=w;}
  // 완전히 접하는 두 면은 삼각형으로 나눈 뒤 깊이의 순서가 번갈아 바뀐다.
  // 첫 고리를 구 안에 묻고, 다음 고리에서부터 같은 표면을 따라 나온다.
  axial-=rad*.045*(1.-smoothstep(0.,.18,local));
  float along=first?axial:lengthD-axial;
  float a=along/lengthD;
  float swell=sin(3.14159265*a);
  width*=1.-.14*hot.x*swell*swell*swell*swell;
  vn=radial*cos(theta)+axis*(first?1.:-1.)*sin(theta);
  vec3 p=endA.xyz+axis*along+side*offset+width*radial;
  vp=p;item=int(hot.w);
  float join=1.-smoothstep(.14,.65,local);
  vec4 atom=first?endA:endB;
  vec3 here=normalize(p-atom.xyz);
  vn=normalize(mix(vn,here,join*(1.-smoothstep(.05,.36,local))));
  #ifdef PER_VERTEX
    if(join>=1.){
      shadeVertex(int(first?shape.z:hot.z),atom.xyz+here*atom.w,here,0.);
    }else{
      shadeVertex(item,p,vn,0.);
    }
    if(join>0.&&join<1.){
      vec4 irr=vStudioIrradiance,ref=vReflection,trans=vTransmission;
      int id=int(first?shape.z:hot.z);
      shadeVertex(id,atom.xyz+here*atom.w,here,0.);
      vStudioIrradiance=mix(irr,vStudioIrradiance,join);
      vReflection=mix(ref,vReflection,join);
      vTransmission=mix(trans,vTransmission,join);
    }
  #endif
  float t=smoothstep(.1,.9,(along-ra)/max(.01,lengthD-ra-rb));
  vc=mix(mix(ca,cb,t),first?ca:cb,join);
  float q=(along-mid)/max(.11*lengthD,lengthD-ra-rb);
  bondData=vec3(.5+q,hot.x,hot.y); glint=vec3(join,first?joinCoat.xy:joinCoat.zw);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const rodFrag=surface+`
centroid in vec3 vn;
in vec3 glint,bondData;
in vec4 vc;
void main(){
  vec3 n=safeUnit(vn);
  float u=bondData.x;
  vec3 c=enamel(vc.rgb,n,mix(.119,glint.y,glint.x),0.,glint.z);
  float core=clamp(1.-abs(u-.5),0.,1.);
  vec3 amber=mix(vec3(1.,.279,.009),vec3(1.,.933,.748),pow(core,3.));
  vec3 azure=mix(vec3(.05,.38,.97),vec3(.71,.914,1.),pow(core,3.));
  float glow=(1.-glint.x)*core*bondData.y*(.89+.1*n.z);
  paint(mix(c,mix(amber,azure,bondData.z),glow),vc.a);
}`;

// 올록볼록한 표면 위가 아니라 두 원자 사이의 빈 공간에만 남는 반투명 밀도.
const cloudVertex=`
in vec4 endA,endB,ink;
in vec2 bulb;
out vec4 vc;
out vec3 vn;
void main(){
  vec3 d=endB.xyz-endA.xyz;
  vec3 axis=normalize(d);
  vec3 side=normalize(vec3(-axis.y,axis.x,0.)+vec3(.000001,0.,0.));
  vec3 radial=position.y*side+position.z*cross(axis,side);
  float u=.5+.5*position.x;
  vec3 p=mix(endA.xyz+axis*endA.w,endB.xyz-axis*endB.w,u);
  vn=axis*position.x+radial;
  vc=vec4(ink.rgb,ink.a*(1.-position.x*position.x));
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p+bulb.x*(1.+bulb.y*position.x)*radial,1.);
}`;
const cloudFrag=output+`
in vec4 vc;
in vec3 vn;
void main(){
  float z=max(0.,normalize(vn).z);
  frag=vec4(vc.rgb,vc.a*z*z*z*z);
}`;

const wireVertex=`
in vec3 a,b,c,metric,previous;
in vec4 ink;
uniform float dpr;
out vec4 vc;
out vec4 section;
out vec2 ends;
void main(){
  float t=position.x,head=metric.z;
  float L=length(b-a)+length(c-b);
  float u=metric.y*min(t,1.)*max(0.,1.-head/max(.001,L*metric.y));
  // 이어지는 두 곡선 조각이 같은 방향으로 맞물려야 반사 띠에 작은 틈이 생기지 않는다.
  vec3 tangent=t==0.&&any(notEqual(previous,a))?a-previous:mix(b-a,c-b,u);
  vec3 d=normalize(tangent+vec3(.00001,0.,0.));
  vec3 m=mix(mix(a,b,u),mix(b,c,u),u);
  vec3 side=normalize(vec3(-d.y,d.x,0.));
  vec3 radial=side*position.y+cross(d,side)*position.z;
  float w=metric.x;
  if(t>1.5){
    float lengthTip=min(L*metric.y,head);
    m+=d*(t-2.)*lengthTip;
    w=.557*lengthTip*(3.-t);
  }
  // 축과 곡선에는 한 화소 미만의 여백을 둔다. 깊이는 원래 관의 표면을 따른다.
  vec3 p=m+w*radial;
  ends=vec2(0.);
  if(head==0.){
    p.xy+=side.xy*position.y*(.75/dpr);
    // 가로축과 세로축이 만나는 모서리는 두 관의 둥근 끝으로 채운다.
    if(length(a-2.*b+c)<.001){
      float extra=(2.*u-1.)*((w>4.?0.:w)*dpr+.75);
      p.xy+=d.xy*(extra/dpr);
      ends=vec2(u,1.-u)*L*dpr+vec2(extra,-extra);
    }
    section=vec4(side.xy,position.y*(w*dpr+.75),w*dpr);
  }else section=vec4(radial+d*(t>1.5?.557:0.),0.);
  vc=ink;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;
const wireFrag=output+`
in vec4 section;
in vec2 ends;
in vec4 vc;
void main(){
  vec3 n;
  float coverage=1.;
  float bevel=0.;
  if(section.w>0.){
    // 중심선과의 거리로 원통의 법선과 화소마다 선이 차지하는 비율을 구한다.
    float q=clamp(section.z/section.w,-.98,.98);
    n=vec3(normalize(section.xy)*q,sqrt(1.-q*q));
    float over=min(0.,min(ends.x,ends.y));
    // 두꺼운 막대는 높이가 장벽이다. 반지름을 더하면 축을 넘고 두 막대의 차이도 왜곡된다.
    if(section.w>4.){
      float cap=min(ends.x,ends.y);
      bevel=1.-smoothstep(0.,min(3.,section.w*.35),cap);
      if(max(ends.x,ends.y)>0.)coverage=smoothstep(-.75,.75,cap);
    }
    coverage*=1.-smoothstep(-.75,.75,length(vec2(section.z,over))-section.w);
  }else n=safeUnit(section.xyz);
  float rough=mix(.43,.28,smoothstep(2.,6.,section.w));
  vec3 c=vc.rgb*(studioDiffuse(n)+.105)+.035*studioEnv(reflect(vec3(0.,0.,-1.),n),rough);
  if(section.w>4.) {
    c+=.068*studioEnv(reflect(vec3(0.,0.,-1.),n),.178);
    c=mix(c,c*.64+.078,bevel*.77);
  }
  paint(linearToOutputTexel(vec4(studioNeutral(c),1.)).rgb,vc.a*coverage);
}`;

// 휴대폰에서는 글 아래의 빈 캔버스를 그리지 않는다. 넓은 화면의 글상자는 반투명해서 끝까지 그린다. 투영과 글자 배치는 계속 CSS 화소로 계산한다.
export function viewHeight({H,small}){
  return Math.min(H,small?Math.ceil(H*.64+12):H);
}
export function lacquer(ctx,{T,scene,camera,renderer},{geometry,materials,solvation}){
  const light=createLight(T,{capacity:1200,small:ctx.small,dark:ctx.dark,reflections:true,refraction:true,shadows:true,absorptionDistance:53});
  const bath=solution(ctx,{T,scene,renderer,camera},light,solvation);
  const trails=exposure(ctx,T,scene);
  const cone=approach(ctx,{T,scene});
  const dpr={value:1};
  const lamps={value:new Float32Array(24)},tones={value:new Float32Array(24)},sources={value:0};
  // 어두운 바탕에서만 곁가지 탄소와 그쪽 결합에 들어오는 빛을 보정한다.
  const sideCarbon=rgb(materials.C.rgb).map(v=>2.45*v);
  const dyeOf=a=>{
    const c=ctx.dark&&a.side&&a.e==='C'?sideCarbon:rgb(a.c);
    return a.retreat?c.map((v,i)=>v*(1-a.retreat)+[.21,.41,.53][i]*a.retreat):c;
  };
  const batches=[];
  let count=0;
  function batch(base,attributes,vs,fs,limit,alpha=false,interpolate=false){
    const geo=new T.InstancedBufferGeometry();
    geo.index=base.index;
    for(const [key,att] of Object.entries(base.attributes))geo.setAttribute(key,att);
    const vertexShader=interpolate?'#define PER_VERTEX\n'+light.glsl+vs:vs;
    const start=interpolate?'#define STUDIO_INTERPOLATE\n#define PER_RAY\nin vec4 vStudioIrradiance;\ncentroid in vec4 vReflection,vTransmission;\n':'';
    const material=new T.ShaderMaterial({vertexShader,fragmentShader:start+light.glsl+fs,glslVersion:T.GLSL3,
      uniforms:{...light.uniforms,...bath.uniforms,dpr,lamps,tones,sources},transparent:alpha,depthWrite:!alpha,side:T.FrontSide});
    const mesh=new T.Mesh(geo,material); mesh.frustumCulled=false;scene.add(mesh);
    if(alpha&&(vs===ballVertex||vs===rodVertex)){
      mesh.renderOrder=1;
      material.depthWrite=true;
    }
    if(vs===cloudVertex)mesh.renderOrder=2;
    const fields=Object.entries(attributes).map(([k,n])=>{
      const a=new T.InstancedBufferAttribute(new Float32Array(n*limit),n).setUsage(T.DynamicDrawUsage);
      geo.setAttribute(k,a);return a;
    });
    let count=0;
    batches.push({reset(){count=0;},commit(){
      geo.instanceCount=count;mesh.visible=count>0;
      if(count)for(const a of fields){a.clearUpdateRanges();a.addUpdateRange(0,a.itemSize*count);a.needsUpdate=true;}
    },dispose(){scene.remove(mesh);geo.dispose();material.dispose();}});
    return (...args)=>{
      if(count>=limit)throw Error('분자 모형 수를 점검하세요.');
      for(let i=0;i<fields.length;i++)fields[i].array.set(args[i],count*fields[i].itemSize);
      count++;
    };
  }
  // 직교 투영에서 구의 뒷면은 항상 가려진다. 원래 삼각형을 그대로 써서 윤곽을 유지한다.
  function hemisphere(name){
    const g=geometry(name),p=g.attributes.position,ix=g.index.array,front=[];
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i],b=ix[i+1],c=ix[i+2];
      const area=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a));
      if(area>=-1e-8)front.push(a,b,c);
    }
    g.setIndex(front);
    return g;
  }
  const layout={ar:4,ink:4,coat:4};
  const spheres=['atomSmall','atomMedium','atomLarge'].map(n=>batch(hemisphere(n),{...layout,grainPhase:1},ballVertex,ballFrag,550,false,true));
  const fading=batch(hemisphere('atomMedium'),{...layout,grainPhase:1},ballVertex,ballFrag,152,true,true);
  const pulling=batch(geometry('bondSmall'),{endA:4,endB:4,ca:4,cb:4,shape:4,hot:4,joinCoat:4},rodVertex,rodFrag,165,true,true);
  // 접사를 위한 원호를 원주 32칸, 축 36칸으로 나눈다.
  const neck=new T.PlaneGeometry(1,1,36,32);
  const rows=neck.attributes.position;
  for(let j=0;j<rows.count;j++){
    const angle=(rows.getY(j)+.5)*-2*Math.PI;
    rows.setXYZ(j,rows.getX(j)+.5,Math.cos(angle),Math.sin(angle));
  }
  const sticks=[geometry('bondSmall'),geometry('bondLarge'),neck].map(g=>batch(g,{endA:4,endB:4,ca:4,cb:4,shape:4,hot:4,joinCoat:4},rodVertex,rodFrag,650,false,true));
  const wire=batch(geometry('wire'),{a:3,b:3,c:3,metric:3,ink:4,previous:3},wireVertex,wireFrag,180,true);
  let lastEnd,lastControl;
  const cloud=batch(geometry('atomMedium'),{endA:4,endB:4,ink:4,bulb:2},cloudVertex,cloudFrag,32,true);
  return {
    light,compile:bath.compile,
    begin(world={}){
      trails.draw(world.trails);bath.draw(world.liquid,world.items,world.labels);cone.draw(world.approach);sources.value=0;
      const foot=world.terrain;
      if(foot?.alpha>.01){
        // 새긴 길의 끝에서 반사한 빛을 가장 가까운 수소와 그 결합이 받는다.
        const anchor=foot.molecule.atoms[5],k=foot.molecule.k;
        lamps.value.set([foot.px,ctx.H-foot.py,anchor.p[2]+.15*k,.74*k],0);
        tones.value.set([1,.37,.048,.515*foot.alpha],0);
        sources.value++;
      }
      count=0;
      lastEnd=null;
      const h=world.framing<1?ctx.H:viewHeight(ctx);
      if(renderer){
        dpr.value=Math.min(ctx.dpr,2);
        if(renderer.getPixelRatio()!==dpr.value)renderer.setPixelRatio(dpr.value);
        if(ctx.canvas.height!==Math.floor(h*dpr.value)||ctx.canvas.width!==Math.floor(ctx.W*dpr.value))
          renderer.setSize(ctx.W,h,false);
        if(ctx.canvas.style.height!==h+'px')ctx.canvas.style.height=h+'px';
      }
      camera.position.set(0,0,2200);
      camera.projectionMatrix.makeOrthographic(0,ctx.W,ctx.H,ctx.H-h,1,4500);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      for(const b of batches)b.reset();
    },
    atom(a){
      const {p,r,op,coat=0,rim=0,finish=materials.rod}=a;
      const dye=dyeOf(a);
      const id=light.sphere(count++,...p,r*Math.sqrt(op),dye,coat?'metal':'glass');
      a.lightId=id;
      // 이웃 수가 바뀌어도 한 원자의 요철은 그 원자에 남아 있어야 한다.
      (op<.999?fading:spheres[r<11?0:r<28?1:2])([...p,r],[...dye,op],[finish.roughness,coat,rim,id],[(a.i??0)*2.39996]);
    },
    bond(a,b,w,off,heat,hue,flow,amount){
      const A=[...a.p,a.r], B=[...b.p,b.r];
      const op=Math.min(a.op,b.op)*amount;
      const ca=dyeOf(a),cb=dyeOf(b);
      const id=registerBond(light,count++,a,b,w*Math.sqrt(op)*(1+.48*heat),off,ca.map((v,i)=>(v+cb[i])*.5));
      (op<.999?pulling:sticks[w>9||off!==0&&w>2.8?2:+(w>3||off!==0||heat>.01)])(A,B,[...ca,op],[...cb,op],[w,off,a.lightId,off===0?.64:.27],[heat,hue,b.lightId,id],
        [a.finish.roughness,a.i*2.39996,b.finish.roughness,b.i*2.39996]);
      if(heat>.01&&off<=0&&sources.value<6){
        const j=sources.value++*4;
        lamps.value.set([.5*(A[0]+B[0]),.5*(A[1]+B[1]),.5*(A[2]+B[2]),Math.max(a.r,b.r)*1.43],j);
        tones.value.set([...(hue?[.009,.33,1.]:[1.,.247,.01]),op*heat],j);
      }
      if(heat>.10&&off===0)
        cloud(A,B,[...(hue?[.12,.48,.89]:[1,.60,.072]),op*heat*.145],[w*(2.5+heat),.8*(flow-.5)]);
    },
    wire(a,b,c,dimensions,color){
      const curve=dimensions[2]===0;
      const joined=curve&&lastEnd&&lastEnd[0]===a[0]&&lastEnd[1]===a[1];
      wire(a,b,c,dimensions,[...color.slice(0,3).map(channel),color[3]],joined?lastControl:a);
      lastEnd=curve?c:null;
      lastControl=b;
    },
    commit(){
      light.update(count);
      for(const b of batches)b.commit();
    },
    dispose(){trails.dispose();cone.dispose();bath.dispose();light.dispose();for(const b of batches)b.dispose();}
  };
}
