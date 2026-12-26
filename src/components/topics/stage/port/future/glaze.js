/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/glaze.js by integration/port-topics.mjs. Edit it there. */
// 결정 내부에서 옆 원자에 가려지는 빛과 유약의 넓은 반사를 따로 구한다.
export const glaze = `
  uniform float uGlaze;
  uniform vec4 uRelay;
  vec3 fired(vec3 P,vec3 N,vec3 V,vec3 local,vec3 pigment,vec4 irradiance,vec4 bounce,int kind){
    bool water=uScene==1;
    float rough=water?.19:.22;
    vec3 q=local*5.42;
    vec3 w=sin(q.zxy+sin(1.64*q.xyz))*cos(q.yzx+.72*sin(2.71*q.zxy));
    vec3 grain=vec3(fleck(8.37*q),fleck(q.yzx*8.41),fleck(q.zxy*8.27))-.5;
    float weight=1.-smoothstep(.24,.82,length(fwidth(q)));
    vec3 n=normalize(N+.039*w+.027*grain*weight);
    vec3 r=reflect(-V,n);
    float nv=clamp(dot(n,V),0.,1.),a=irradiance.a;
    float side=1.-nv;
    float depth=water?smoothstep(0.,5.,-P.z):smoothstep(1.,7.,-P.z);
    float variance=.45*w.x+.36*w.y+.19*w.z;
    float red=1.-smoothstep(.18,.48,pigment.b);
    float gold=water?step(.8,pigment.r)*red:0.;
    float white=smoothstep(.64,.88,pigment.g);
    float siteWeight=water?uRelay.w*(1.-smoothstep(.42,2.79,distance(P,uRelay.xyz))):red;
    float wash=water?.36*depth+.22*(1.-siteWeight):.10*depth;
    vec3 base=pigment*(1.+.132*variance+.036*grain.x*weight);
    if(!water && kind==STUDIO_POLYMER)base*=vec3(.61,.56,.73);
    vec3 direct=irradiance.rgb;
    vec3 through=studioDiffuse(-n)*(.083+.116*side)+vec3(.018,.019,.024);
    vec3 body=base*(.73*direct+through*(.30+.62*a));
    float keyLight=max(0.,dot(n,normalize(vec3(1.32,4.1,-1.)-P*.65)));
    body+=base*vec3(1.23,1.28,1.52)*pow(keyLight,2.)*(.13+.25*a);
    body*=mix(.78,1.06,a);
    // 가까운 반사판을 쓰면 각 원자에 맺히는 상의 각도와 폭이 달라진다.
    vec3 lamp=studioEnv(normalize(r+P*(water?.134:.078)),rough+.13*variance+.05*depth);
    float sky=stripReturn(P,r,vec3(-1.,6.14,6.2),vec2(10.2,1.68),-.44,.867);
    float lower=stripReturn(P,r,vec3(-3.,-4.34,1.87),vec2(6.03,.48),.83,.67);
    float edge=stripReturn(P,r,vec3(-3.6,4.4,-4.45),vec2(11.,2.36),.57,1.46);
    float fill=stripReturn(P,r,vec3(5.4,2.71,5.1),vec2(7.,1.44),1.21,1.35);
    vec3 spec=.52*lamp+sky*vec3(4.5,4.21,3.88)+lower*vec3(1.12,1.32,1.86)+edge*vec3(5.1,4.41,3.78)+fill*vec3(1.75,2.04,2.48);
    spec=spec*(1.-bounce.a)+bounce.rgb*.84;
    float fresnel=.079+.46*pow(side,4.);
    vec3 c=mix(body,spec*(.24+.76*a),fresnel);
    if(water){
      vec3 key=vec3(1.,.469,.048);
      // 흰 수소의 가장자리에는 전달 중인 결합에서 온 빛이 비친다.
      float justH=white*uRelay.w*(1.-smoothstep(.49,.66,distance(P,uRelay.xyz)));
      float rim=.043+.86*pow(side,1.34);
      c+=key*justH*rim;
      c+=siteWeight*red*(1.-gold)*vec3(.061,.012,.001);
      c=mix(c,vec3(1.17,.417,.023)*(.152+.87*direct)+spec*.134,gold);
      c*=1.-.13*(1.-siteWeight);
    }
    c=mix(c,vec3(dot(c,vec3(.2126,.7152,.0722))),wash);
    c*=1.-.18*depth;
    float distanceFromAxis=length(P.xy*vec2(water?.091:.056,.064));
    return c*(1.14-.38*smoothstep(.17,1.12,distanceFromAxis));
  }
`;

// 각 원자의 표면에서 가까운 이웃까지의 거리를 구한다.
// 같은 거리가 되는 경계에서 두 표면과 법선이 이어지도록 모서리를 둥글린다.
export const contact = `
  uniform float uGlaze;
  void shoulder(inout vec3 P,inout vec3 N,int id){
    vec4 own=studioBody(id);
    float w=uScene==0?.492:.171;
    float shortest=w;
    vec3 d=vec3(0.);
    float radius=0.;
    ivec4 ids=ivec4(texelFetch(uStudioNear,ivec2(0,id),0));
    for(int k=0;k<4;k++){
      if(ids[k]<0) break;
      vec4 other=studioBody(ids[k]);
      if(other.w<(uScene==0?.64:.34)) continue;
      vec3 b=other.xyz-P;
      float gap=length(b)-other.w;
      if(gap<shortest){
        d=other.xyz-own.xyz;
        shortest=gap;radius=other.w;
      }
    }
    if(radius<=0.)return;
    // 멀어진 원자가 이웃을 향해 뾰족하게 뻗지 않도록 틈이 벌어지면 둥근 면으로 돌아간다.
    if(uScene==0){
      float gap=length(d)-own.w-radius;
      w*=1.-smoothstep(-.039,.207,gap);
      if(w<.002 || shortest>=w)return;
    }
    float delta=radius-own.w;
    float bound=.5*(dot(d,d)-delta*delta)/max(.0001,dot(N,d)+delta);
    float t=own.w;
    vec3 outN=N;
    for(int k=0;k<4;k++){
      vec3 other=N*t-d;
      float len=max(length(other),1.e-5);
      float h=clamp(.5-.5*(len-t-delta)/w,0.,.5);
      outN=mix(N,other/len,h);
      float err=t-own.w-w*h*h;
      t=min(bound+.006,t-err/max(.135,dot(N,outN)));
    }
    float f=smoothstep(.4,.97,uGlaze);
    if(uScene==0){
      float lift=t-own.w;
      float curve=smoothstep(.031,.127,lift);
      t=own.w+mix(lift,.089,curve);
      outN=mix(outN,N,curve*.67);
    }
    P=mix(P,own.xyz+t*N,f);
    N=normalize(mix(N,outN,f));
  }
`;
