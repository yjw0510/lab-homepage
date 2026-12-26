/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/shade.js by integration/port-topics.mjs. Edit it there. */
import {fieldGLSL} from "./liquid-field.js";
/* 광선이 분자를 이루는 구와 만나는 지점에서 법선과 그림자를 구한다.
   뒤쪽 물은 따로 그린 뒤 앞쪽 물방울에서 굴절한 광선을 따라 다시 읽는다. */
export const mask = `
uniform vec4 uM0;
uniform float uMask;
uniform float uRatio;
float veil(vec2 p, vec4 m, float s){
  vec2 d=abs(p-m.xy)/max(m.zw,vec2(1.));
  if(s==0. || d.x>1.33 || (p.y>m.y && d.y>1.33))return 1.;
  if(p.y<m.y) d.y=0.;
  d*=d; d*=d;
  return mix(1.,smoothstep(.93,1.32,pow(d.x+d.y,.25)),s);
}
float veils(){
  vec2 p=gl_FragCoord.xy*uRatio;
  return veil(p,uM0,uMask);
}`;

// 분자마다 적용한 감쇠는 꼭짓점에서 걸러 낸다. 본문을 위해 화소마다
// 추가로 흐리는 가장자리에서도 깊이를 쓰지 않는다.
export const depthFrag = `precision highp float;
${mask}
out vec4 col;
void main(){
  if(veils()<1.) discard;
  col=vec4(0.);
}`;

export const vert = `precision highp float;
uniform mat4 viewMatrix,projectionMatrix;
uniform vec3 cameraPosition;
out vec4 vStudioIrradiance;
/* CYCLES */
in vec2 q;
in vec4 s0,s1,s2,s3,bb,ca,cg,cf,neighbor;
out vec3 vP;
flat out vec4 S0,S1,S2,S3,cA,cG,cF,blocker;
vec4 eye(vec4 p){return vec4((viewMatrix*vec4(p.xyz,1.)).xyz,p.w);}
void main(){
  vec3 c=eye(bb).xyz, f=normalize(c), r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f);
  vP=c+(q.x*r+q.y*u)*bb.w;
  gl_Position=projectionMatrix*vec4(vP,1.);
  S0=eye(s0); S1=eye(s1); S2=eye(s2); S3=eye(s3);
  cA=ca; cG=cg; cF=cf; blocker=neighbor;
  // 흐려진 물방울은 가운데와 둘레 여덟 곳에서 넓은 빛을 읽는다.
  // 곡면과 굴절 방향은 각 화소의 광선과 세 원자의 교점에서 구한다.
  {
    vec3 n=normalize(.55*(-f)+r*q.x+u*q.y)*mat3(viewMatrix);
    vStudioIrradiance=studioLighting(int(neighbor.x),s0.xyz+n*s0.w,n);
  }
}`;

const illumination = `
/* CYCLES */
uniform mat4 viewMatrix;
uniform vec3 cameraPosition;
uniform vec4 finish;
vec3 worldDir(vec3 d){return d*mat3(viewMatrix);}
vec3 worldP(vec3 p){return cameraPosition+worldDir(p);}
vec3 displayRGB(vec3 linearRGB){
  vec3 c=studioNeutral(linearRGB);
  return mix(12.92*c,1.055*pow(max(c,vec3(0.)),vec3(.41666667))-.055,step(.0031308,c));
}
vec3 pigment(vec3 c){
  return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));
}
vec3 glazed(int id, vec3 p,vec3 n,vec3 direction,vec3 rgb,float rough) {
  vec3 P=worldP(p), N=worldDir(n), V=worldDir(-direction);
  return studioShade(id,P,N,V,rgb,rough,STUDIO_LACQUER);
}
`;

export const frag = `precision highp float;
uniform float uDark,uPx;
uniform mat4 projectionMatrix;
uniform sampler2D uRear;
${fieldGLSL}
${mask}
${illumination}
in vec3 vP;
flat in vec4 S0,S1,S2,S3,cA,cG,cF,blocker;
#ifdef MODEL
  in vec3 vNormal;
  in vec4 vWeights;
  #ifdef ATOM
    in vec4 vReflection;
  #endif
#endif
out vec4 col;
vec4 S[4];

/* 물의 굴절률은 1.333이다. 겹친 O와 H 안에서 가장 멀리 나가는 출구를 찾는다. */
vec4 drop(int i,vec3 p,vec3 n,vec3 rd,vec3 reflected,float blur){
  vec3 g=refract(rd,n,.7502);
  float te=max(0.,-2.*dot(g,p-S[i].xyz)); int e=i;
  for(int j=0;j<4;j++) if(j!=i&&S[j].w>0.){
    vec3 o=p-S[j].xyz; float b=dot(g,o), k=b*b-dot(o,o)+S[j].w*S[j].w;
    if(k>0.){float h=sqrt(k);if(-b-h<te&&-b+h>te){te=-b+h; e=j;}}
  }
  vec3 exitP=p+g*te,n2=normalize(exitP-S[e].xyz);
  vec3 bounce=reflect(g,-n2), ray=refract(g,-n2,1.333);
  float tir=1.-step(.5,dot(ray,ray));
  ray=mix(ray,bounce,tir);
  float nv=clamp(-dot(n,rd),0.,1.), F=.021+.979*pow(1.-nv,4.);
  float bend=smoothstep(.02,.82,1.-dot(ray,rd));
  vec3 sky=studioEnv(worldDir(ray),finish.y+.43*blur);
  vec3 inner=studioEnv(worldDir(bounce),finish.y+.34*blur);
  float sheen=dot(inner,vec3(.25,.55,.20));
  vec3 transmitted=mix(sky,inner,.11+.46*tir)*vec3(.74,.92,.99);
  float light=clamp((.40*sheen+.26*F)*(1.-.89*blur),0.,.97);
  vec3 c=displayRGB((.64-.31*bend)*reflected+(.34+.12*tir)*transmitted);
  vec3 beer=pow(vec3(.71,.903,.972),vec3(.82*te));
  c*=beer;
  // 표면이 둘러싼 공간을 지나 출사한 광선은 뒤의 물을 새 방향에서 읽는다.
  // 감쇠와 굴절을 모두 계산한 뒤에는 그 화소를 덮는다.
  vec4 outRay=projectionMatrix*vec4(exitP+ray*(3.65/max(.54,-ray.z)),1.);
  vec2 st=.5+.5*outRay.xy/outRay.w;
  vec3 liquid=field(st,.46+1.9*blur);
  float fresnel=clamp(F+.57*tir+.39*light,0.,1.);
  vec3 refracted=liquid*beer*vec3(.86,.975,1.);
  c=mix(refracted,c,.12+.82*fresnel);
  c+=vec3(.17,.15,.14)*pow(max(0.,1.-abs(nv-.42)),15.);
  c*=.82+.34*nv;
  c+=vec3(.073,.079,.081)*smoothstep(.76,.98,light);
  #ifndef REAR
    // 굴절한 광선과 뒤쪽 분자층이 만나는 곳을 화면 좌표로 바꾼다.
    vec3 target=exitP+ray*(2.65/max(.56,-ray.z));
    vec4 clip=projectionMatrix*vec4(target,1.);
    vec4 sampleColor=texture(uRear,.5+.5*clip.xy/clip.w);
    float coverage=sampleColor.a*(1.-light)*(1.-.68*F);
    c=mix(c,sampleColor.rgb/max(.015,sampleColor.a),coverage*.76);

    #if defined(STUDIO_REFRACTION) && defined(WATER)
      // 공통 스튜디오에서 가장 가까운 이웃을 찾고, 하나로 붙은 분자 표면
      // 안에서 출구가 바뀔 때는 위에서 구한 두 번째 굴절 방향을 따른다.
      if(cA.a<.001) {
        float share=(1.-.76*coverage)*(e==i?.57:.18);
        c=mix(c,displayRGB(reflected),share);

      }
    #endif
  #endif
  return vec4(c,1.);
}

vec4 shade(int i,float z,vec3 rd){
  vec3 p=z*rd,n=normalize(p-S[i].xyz);
  p=S[i].xyz+S[i].w*n;
  vec3 seam=n;
  for(int j=0;j<4;j++) if(j!=i&&S[j].w>0.){
    vec3 v=p-S[j].xyz;
    seam+=normalize(v)*(.66-.41*cA.a)*(1.-smoothstep(-.015,.108,length(v)-S[j].w));
  }
  n=normalize(seam);
  vec3 base=i==0?cA.rgb:vec3(.953,.958,.97);
  float blur=smoothstep(.018,.37,cF.y);
  vec3 tint=mix(vec3(.67,.84,.89),pigment(base),cA.a);
  int id=int(blocker.x)+i;
  vec3 reflected=glazed(id,p,n,rd,tint,finish.x);
  // 흐린 물방울에도 지금 이웃이 가린 빛이 남는다.
  vec3 solid=displayRGB(reflected);
  if(cA.a>.999) return vec4(solid,1.);
  return mix(drop(i,p,n,rd,.32*reflected,blur),vec4(solid,1.),cA.a);
}

void main(){
  float V=veils()*cG.a;
  if(V<.004) discard;
  S[0]=S0; S[1]=S1; S[2]=S2; S[3]=S3;
  vec3 rd=normalize(vP);
  #ifdef MODEL
    vec3 n=normalize(vNormal);
    int nearest=0;
    for(int j=1;j<4;j++) if(vWeights[j]>vWeights[nearest])nearest=j;
    // 수소와 중심 원자가 만나는 색 경계는 삼각형의 꼭짓점이 아닌
    // 각 표면까지의 거리로 정한다. 반전 중에도 흰색이 톱니처럼 섞이지 않는다.
    float center=vWeights.x;
    #if defined(WATER) || defined(AMMONIA)
      if(cA.a>.001){
        float h=min(distance(vP,S1.xyz)-S1.w,distance(vP,S2.xyz)-S2.w);
        #ifdef AMMONIA
          h=min(h,distance(vP,S3.xyz)-S3.w);
        #endif
        center=smoothstep(-.115,.115,h-distance(vP,S0.xyz)+S0.w);
      }
    #endif
    vec3 base=mix(vec3(.81,.772,.712),pigment(cA.rgb),center);
    #ifdef WATER
      base=mix(vec3(.796,.731,.67),vec3(.684,.014,.006),center);
    #endif
    int id=int(blocker.x)+nearest;
    vec4 body;
    if(cA.a<.001){
      vec3 glass=studioShade(id,worldP(vP),worldDir(n),worldDir(-rd),vec3(.67,.84,.89),finish.y,STUDIO_WATER);
      body=drop(nearest,vP,n,rd,glass,smoothstep(.018,.37,cF.y));
    } else {
      vec3 N=worldDir(n), I=worldDir(rd), P=worldP(vP);
      float viewCos=clamp(-dot(I,N),0.,1.);
      // 표면의 약한 거칠기 변화가 긴 반사띠에만 보인다.
      // 낮은 주파수의 굴곡으로 더 작은 요철의 위치를 흩어 놓는다.
      // 분자와 함께 이동하는 좌표이므로 시선이 바뀌어도 무늬가 미끄러지지 않는다.
      vec3 surfaceCoord=worldDir(vP-S0.xyz)/S0.w;
      vec3 wave=sin(11.27*surfaceCoord+2.2*sin(7.31*surfaceCoord.zxy));
      vec3 fine=sin(39.7*surfaceCoord+wave.yzx*2.98+sin(23.6*surfaceCoord.zxy));
      float grain=dot(fine,vec3(.26,.33,.29))+.12*wave.x;
      grain*=1.-.84*smoothstep(.017,.104,length(fwidth(surfaceCoord)));
      // 초점이 옮겨갈 때 반사띠가 넓어지고 명암이 낮아진다.
      // 산소와 질소의 색소나 물체가 가리는 면적은 바뀌지 않는다.
      float defocus=clamp(cF.w,0.,1.);
      float rough=.143+.027*grain+.21*defocus;
      #ifdef ATOM
        rough=finish.x+.011*grain;
      #endif
      vec3 lit=glazed(id,vP,n,rd,base,rough);
      vec3 mirror=reflect(I,N);
      #ifdef ATOM
        if(S0.w>1.0){
          // 아르곤 표면에서 이웃까지 반사광을 추적한다. 반대편 윤곽을 지나는
          // 광선은 입사점과 출사점을 따로 계산한다.
          float blur=.14+.018*grain+.045*(1.-vStudioIrradiance.w);
          vec4 hit=vReflection;
          vec3 env=studioEnv(mirror,blur)*(1.-hit.a)+hit.rgb;
          vec3 inside=refract(I,N,.733);
          vec3 exitN=reflect(N,inside), dir=refract(inside,-exitN,1.364);
          vec4 pass=vStudioThrough;
          vec3 through=pass.rgb+studioEnv(dir,.124)*(1.-pass.a);
          vec3 absorption=pow(max(base,vec3(.02)),vec3(-dot(N,inside)*.94));
          float f=.38+.50*pow(1.-viewCos,4.);
          float contact=vStudioIrradiance.w;
          lit=mix(.66*lit+.28*through*absorption,env*(.24+.62*absorption),f)*(.5+.5*contact);
          vec3 sky=pigment(field(.5+.44*mirror.xy,1.3));
          lit=mix(.68*lit,sky*absorption,.16+.041*grain);
          vec3 point=normalize(vec3(-.61,.31,.55)-P*.028);
          lit+=vec3(.45,.47,.51)*smoothstep(.986,1.,dot(mirror,point));
        }
      #else
        vec3 glint=studioEnv(mirror,.086+.017*grain+.31*defocus);
        float contact=clamp(vStudioIrradiance.w,0.,1.);
        float rim=pow(1.-viewCos,3.);
        // 반사 위치는 물 분자마다 다르다. 매크로 렌즈 주위의 좁은 조명 셋과
        // 뒤쪽 물에 반사된 빛을 바깥의 얇은 코팅에서 더한다.
        float w=.005+.041*defocus+.003*grain;
        vec3 toLight=mirror*(1.+.002*grain);
        vec3 f=vec3(dot(toLight,normalize(vec3(-.46,.11,.24)-.031*P)),
                    dot(toLight,normalize(vec3(.32,.38,.036)-.031*P)),
                    dot(toLight,normalize(vec3(.27,-.36,.15)-.031*P)));
        float beam=dot(exp(min((f-1.)/w,vec3(0.))),vec3(.96,1.28,.92))*.005/w;
        vec3 reflection=field(vec2(.5)+mirror.xy*.37,2.9+defocus);
        vec3 wet=.26*pigment(reflection);
        float sheen=.032+.31*rim;
        vec3 scattering=base*(.051+.043*N.y);
        lit=lit*(.84+.058*grain)*(1.-.5*rim)+scattering;
        lit+=((.02+sheen)*glint+wet*(.063+rim)+beam*vec3(.95,.963,1.))*(.15+.85*contact);
        lit+=.011*vec3(.94,.96,1.)*(.52+.48*grain);
        lit*=.82+.18*contact;
      #endif
      if(defocus>0.){
        vec3 broad=(.63*base+.37*vec3(dot(base,vec3(.25,.60,.15))))*
          (.32+.68*studioDiffuse(N))+.052;
        lit=mix(lit,broad,defocus*.33);
      }
      body=vec4(displayRGB(lit),1.);
      if(cA.a<.999) {
        vec4 shiny=drop(nearest,vP,n,rd,.21*lit+.27*uStudioGround,smoothstep(.018,.37,cF.y));
        body=mix(shiny,body,cA.a);
      }
    }
    col=body*V; return;
  #else
  // 뒤층은 깊이 버퍼가 없다. 가까운 두 표면의 거리는 색을 섞는 데만 쓴다.
  float T[4],C[4];
  for(int i=0;i<4;i++){
    T[i]=1e6; C[i]=0.; if(S[i].w<=0.) continue;
    float b=dot(rd,S[i].xyz);
    vec3 f=S[i].xyz-b*rd;
    float d=length(f),w=.74*uPx*b*uRatio+cF.y;
    C[i]=smoothstep(-w,w,S[i].w-d);
    if(C[i]>.002) T[i]=b-sqrt(max(S[i].w*S[i].w-d*d,0.));
  }
  int a=0;
  if(T[1]<T[a]) a=1; if(T[2]<T[a]) a=2; if(T[3]<T[a]) a=3;
  if(T[a]>1e5) discard;
  int b=a==0?1:0;
  for(int i=0;i<4;i++) if(i!=a&&T[i]<T[b]) b=i;
  float cov=C[a]; vec4 c=shade(a,T[a],rd);
  if(T[b]<1e5){
    float g=T[b]-T[a], k=clamp(.5+g/max(fwidth(g),1.e-4),0.,1.);
    float w1=C[a]*mix(1.,k,C[b]);
    if(w1<.996) c=mix(shade(b,T[b],rd),c,w1/max(max(C[a],C[b]),.001));
    cov=max(C[a],C[b]);
  }
  if(V*cov<.005) discard;
  col=c*cov*V;
  #endif
}`;

/* 수소 결합 하나는 닫힌 단면을 가진 회전체다. 양끝은 원자 표면 안에서
   시작하고 끝난다. build.py의 _bridge_mesh와 같은 중심선과 반지름을 쓴다. */
export const bondVert = `precision highp float;
out vec4 vStudioIrradiance;
/* CYCLES */
in vec3 surface,orientation;
in vec4 s0,s1,s2,s3,ca,cg,neighbor;
uniform mat4 projectionMatrix,viewMatrix;
out vec3 normal,point;
out float axial;
flat out vec3 amount;
void main(){
  float x=surface.z, y=1.-x, s=ca.w;
  float scale=.22+.78*sqrt(s);
  vec3 a=s0.xyz,b=s1.xyz,c=s2.xyz,d=s3.xyz;
  vec3 center=y*y*y*a+3.*x*y*y*b+3.*x*x*y*c+x*x*x*d;
  vec3 v=3.*(y*y*(b-a)+2.*x*y*(c-b)+x*x*(d-c));
  vec3 t=normalize(v), axis=normalize(d-a);
  vec3 ref=abs(axis.z)<.87?vec3(0,0,1):vec3(0,1,0);
  vec3 u=normalize(cross(t,ref)), radial=surface.x*u+surface.y*cross(t,u);
  float dr=-orientation.z*scale/max(.001,length(orientation.xy));
  vec3 n=normalize(normalize(radial)-t*dr/max(.01,length(v))), p=center+radial*scale;
  normal=mat3(viewMatrix)*n;
  point=(viewMatrix*vec4(p,1.)).xyz;
  // 세 구간의 그림자는 정점 사이에서 이어지고 반사광은 화소마다 바뀐다.
  float piece=clamp(x*3.-.5,0.,2.), j=min(1.,floor(piece));
  int first=int(neighbor.x)+int(j);
  float f=smoothstep(0.,1.,piece-j);
  vStudioIrradiance=mix(studioLighting(first,p,n),studioLighting(first+1,p,n),f);
  axial=x; amount=vec3(s,cg.a,neighbor.x);
  gl_Position=projectionMatrix*vec4(point,1.);
}`;
export const bondFrag = `precision highp float;
${mask}
${illumination}
uniform float uBondContrast;
in vec3 normal,point;
in float axial;
flat in vec3 amount;
out vec4 col;
void main(){
  vec3 n=normalize(normal), v=-normalize(point);
  float nv=clamp(dot(n,v),0.,1.), bevel=pow(1.-nv,2.);
  float s=amount.x, t=axial;
  float contact=smoothstep(.02,.30,t)*(1.-smoothstep(.73,.99,t));
  int first=int(amount.z);
  vec3 tint=studioColor(first).rgb;
  vec3 acid=glazed(first,point,n,-v,tint,finish.z);
  vec3 jade=displayRGB((acid+vec3(.001,.046,.016))*(.64+.25*contact));
  float silk=clamp(2.*acid.g,0.,1.);
  float alpha=min(1.,amount.y*(.43+.57*sqrt(s))*(.67+.29*bevel+.14*silk));
  alpha=mix(alpha,1.,smoothstep(.84,1.12,amount.y));
  alpha=(alpha+uBondContrast*alpha*(1.-alpha))*veils();
  col=vec4(min(jade,1.)*alpha,alpha);
}`;
