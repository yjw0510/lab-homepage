/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/surfaces.js by integration/port-topics.mjs. Edit it there. */
/* Cycles에 쓰는 메시에서 내보낸 좌표, 법선, 원자별 가중치, 면 순서. */
export function models(T, bytes) {
  const output={};
  let offset=0;
  for(const key of ["atom","water","ammonia","link"]) {
    const [count,tri]=new Uint32Array(bytes,offset,2);
    offset+=8;
    const v=new T.InterleavedBuffer(new Float32Array(bytes,offset,10*count),10);
    offset+=40*count;
    const index=new T.BufferAttribute(new Uint16Array(bytes,offset,tri),1);
    offset+=tri*2;
    // Blender의 마지막 세분화에서 한 삼각형의 꼭짓점은 세 자식 면에
    // 하나씩 보존된다. 초점 밖에서는 그 정점과 법선을 그대로 쓴다.
    let parent=index;
    if(key==="water" || key==="ammonia" || key==="atom") {
      const section=tri/4, face=new Uint16Array(section);
      for(let j=0;j<section;j+=3) {
        face[j]=index.array[j];
        face[j+1]=index.array[j+1+section];
        face[j+2]=index.array[j+2+2*section];
      }
      parent=new T.BufferAttribute(face,1);
    }
    if(key==="link") {
      // 먼 결합은 같은 25개 단면 중 한 칸씩 건너 읽는다.
      const face=[];
      for(let ring=0;ring<24;ring+=2) for(let k=0;k<20;k+=2){
        const a=ring*20+k, b=ring*20+(k+2)%20;
        face.push(a,b,b+40,a,b+40,a+40);
      }
      parent=new T.BufferAttribute(new Uint16Array(face),1);
    }
    output[key] = (geo,distant) => {
      geo.setAttribute("surface",new T.InterleavedBufferAttribute(v,3,0));
      geo.setAttribute("orientation",new T.InterleavedBufferAttribute(v,3,3));
      geo.setAttribute("weights",new T.InterleavedBufferAttribute(v,4,6));
      geo.setIndex(distant ? parent : index);
    };
  }
  if(offset!==bytes.byteLength) throw Error("Invalid molecular mesh archive");
  return output;
}

// 한 분자의 고정된 국소 좌표를 원래 궤적의 O, H 두 개에 맞추고,
// 암모니아의 경우는 세 수소가 이루는 평면의 높이를 함께 바꾼다.
export const surfaceVert = `precision highp float;
invariant gl_Position;
uniform mat4 viewMatrix,projectionMatrix;
uniform vec3 waterBasis, nitrogenBasis;
uniform vec3 cameraPosition;
out vec4 vStudioIrradiance;
out vec4 vStudioThrough;
#ifdef ATOM
  out vec4 vReflection;
#endif
uniform vec4 finish;
/* CYCLES */
in vec3 surface, orientation;
in vec4 weights;
in vec4 s0,s1,s2,s3,bb,ca,cg,cf,neighbor;
out vec3 vP, vNormal;
out vec4 vWeights;
flat out vec4 S0,S1,S2,S3,cA,cG,cF,blocker;
vec4 eye(vec4 p){return vec4((viewMatrix*vec4(p.xyz,1.)).xyz,p.w);}
void main(){
  #ifdef DEPTH_ONLY
    if(ca.w!=1. || cg.w!=1.){ gl_Position=vec4(2.,2.,2.,1.); return; }
  #endif
  S0=eye(s0); S1=eye(s1); S2=eye(s2); S3=eye(s3);
  cA=ca; cG=cg; cF=cf; blocker=neighbor;
  #ifdef ATOM
    vReflection=vec4(0.);
    vP=S0.xyz+surface*S0.w;
    vNormal=orientation;
    vWeights=vec4(1.,0.,0.,0.);
  #else
    vec3 h=S1.xyz-S0.xyz, k=S2.xyz-S0.xyz;
    #ifdef AMMONIA
      vec3 l=S3.xyz-S0.xyz;
      vec3 ex=normalize(2.*h-k-l);
      vec3 ez=normalize(cross(ex,k-l));
      vec3 ey=cross(ez,ex);
      vec3 r1=nitrogenBasis.x*ex, side=nitrogenBasis.y*ey;
      vec3 delta=(h-r1)*weights.y+(k+.5*r1-side)*weights.z+(l+.5*r1+side)*weights.w;
    #else
      vec3 ex=normalize(h-k),ez=normalize(cross(ex,h+k)),ey=cross(ez,ex);
      vec3 r1=waterBasis.x*ex, side=waterBasis.y*ey;
      vec3 delta=(h-r1-side)*weights.y+(k+r1-side)*weights.z;
    #endif
    mat3 axes=mat3(ex,ey,ez);
    vP=S0.xyz+axes*surface+delta;
    vNormal=axes*orientation;
    vWeights=weights;
    #ifdef AMMONIA
      // 질소가 평면을 지나는 동안 Blender와 같은 연속 표면 위로 투영한다.
      vec3 a=vP-S0.xyz, b=vP-S1.xyz,c=vP-S2.xyz,d=vP-S3.xyz;
      vec4 lens=max(vec4(.001),vec4(length(a),length(b),length(c),length(d)));
      vec4 field=exp((vec4(S0.w,S1.w,S2.w,S3.w)-lens)/.088);
      float sum=dot(field,vec4(1.));
      vWeights=field/sum;
      vec4 g=vWeights/lens;
      vec3 grad=a*g.x+b*g.y+c*g.z+d*g.w;
      vP+=.088*log(sum)*grad/max(.03,dot(grad,grad));
      vNormal=normalize(grad);
    #endif
  #endif
  // 스튜디오에서 나오는 넓은 빛과 이웃의 그림자를 정점에서 읽고,
  // 굴절과 좁은 반사광은 화소마다 다시 구한다.
  gl_Position=projectionMatrix*vec4(vP,1.);
  #ifndef DEPTH_ONLY
  // 윤곽에 걸친 삼각형에도 빛이 이어지도록 비스듬한 면은 남겨 둔다.
  vStudioThrough=vec4(0.);
  if(dot(vNormal,vP)>.43*length(vP)){
    vStudioIrradiance=vec4(1.);
    return;
  }
  int id=0;
  for(int j=1;j<4;++j) if(vWeights[j]>vWeights[id]) id=j;
  vec3 worldN=normalize(vNormal*mat3(viewMatrix));
  vStudioIrradiance=studioLighting(int(neighbor.x)+id,
    cameraPosition+vP*mat3(viewMatrix),worldN);
  // 투과하는 광선이 이웃에 닿는 색을 정점에서 구한다. 입사각에 따른
  // 바깥 반사와 물을 빠져나온 방향의 환경광은 화소별로 계산한다.
  #ifdef ATOM
  if(S0.w>1. && ca.a>.8 && dot(vNormal,vP)<0.){
    vec3 P=cameraPosition+vP*mat3(viewMatrix), I=normalize(vP)*mat3(viewMatrix);
    vec3 inside=refract(I,worldN,.733), exitN=reflect(worldN,inside);
    vec3 dir=refract(inside,-exitN,1.364);
    vReflection=studioRayLight(int(neighbor.x),P,reflect(I,worldN),.11,.144);
    vStudioThrough=studioThrough(int(neighbor.x),P,exitN,dir,.105);
  }
  #endif
  if(ca.a<.001 && dot(vNormal,vP)<0.){
    int kind=STUDIO_WATER;
    float eta=studioIOR(kind);
    vec3 inside=refract(normalize(vP)*mat3(viewMatrix),worldN,1./eta);
    vec3 exitN=reflect(worldN,inside);
    vec3 dir=refract(inside,-exitN,eta);
    if(dot(dir,dir)>.5) vStudioThrough=studioThrough(int(neighbor.x)+id,
      cameraPosition+vP*mat3(viewMatrix),exitN,dir,finish.y);
  }
  #ifndef ATOM
    // 투명한 결합과 껍질에 가려진 면에도 확산광이 통과한다. 주광 그림자와
    // 이웃 색은 보존하되 겹친 반투명 면이 모두 불투명하게 흡수하지 않게 한다.
    vec4 sky=vec4(studioDiffuse(worldN),1.);
    float veil=.54*(1.-clamp(vStudioIrradiance.a,0.,1.));
    vStudioIrradiance=mix(vStudioIrradiance,sky,veil);
  #endif
  #endif
}`;
