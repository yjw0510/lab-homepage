/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/surface.js by integration/port-topics.mjs. Edit it there. */
// Blender 메타볼의 반지름과 문턱을 그대로 쓴다. 원자 중심에서 바깥으로 나아가며
// 밀도의 합이 문턱에 이르는 곳을 구한다. 이웃한 두 원자의 중간에서 두 조각이 만난다.
export const surface = `
  const float threshold=.325;
  const float scale2=.312465;
  vec4 fieldSample(vec3 d){
    float f=max(0.,1.-dot(d,d)*scale2);
    return vec4(d,f)*f*f;
  }
  void melt(inout vec3 P,inout vec3 N,int id){
    vec4 self=studioBody(id);
    vec3 center=self.xyz;
    vec3 neighbor[STUDIO_N];
    int count=0;
    float stop=1.416;
    for(int i=0;i<STUDIO_N;i+=4){
      ivec4 ids=ivec4(texelFetch(uStudioNear,ivec2(i/4,id),0));
      for(int j=0;j<4;j++){
        int other=ids[j];
        if(other<0)break;
        vec4 q=studioBody(other);
        if(q.w<1.)continue;
        vec3 d=(q.xyz-center)/self.w;
        float proj=dot(N,d);
        if(proj<.08 || dot(d,d)-proj*proj>3.23)continue;
        stop=min(stop,.5*dot(d,d)/proj+.012);
        neighbor[count++]=d;
      }
    }
    if(count==0)return;
    float radius=1.;
    vec4 field;
    for(int stepIndex=0;stepIndex<4;stepIndex++){
      vec3 local=N*radius;
      field=fieldSample(local);
      for(int j=0;j<STUDIO_N;j++){
        if(j==count)break;
        field+=fieldSample(local-neighbor[j]);
      }
      if(stepIndex<3)radius=clamp(radius+(field.w-threshold)/max(.22,6.*scale2*dot(field.xyz,N)),.8,stop);
    }
    P=center+N*radius*self.w;
    N=normalize(field.xyz+N*.0001);
  }
`;

// 가까운 반사판의 상은 광선이 닿은 위치에서 구한다.
export const reflections = `
  float stripReturn(vec3 p,vec3 ray,vec3 lamp,vec2 shape,float tilt,float spread){
    vec3 axis=normalize(lamp);
    float denom=dot(ray,axis);
    if(denom<=.005)return 0.;
    float d=dot(lamp-p,axis)/denom;
    if(d<0.)return 0.;
    vec3 delta=p+ray*d-lamp;
    vec3 right=normalize(cross(vec3(0.,0.,1.),axis));
    vec2 uv=vec2(dot(right,delta),dot(cross(axis,right),delta));
    float a=cos(tilt),b=sin(tilt);
    vec2 q=abs(mat2(a,-b,b,a)*uv)-.5*shape;
    return 1.-smoothstep(-spread,spread,max(q.x,q.y));
  }
  vec3 chrome(int id,vec3 p,vec3 n,vec3 v,vec3 tint,float rough,float visibility){
    vec3 r=reflect(-v,n);
    float shade=1.-max(0.,dot(n,v));
    vec3 dir=normalize(r+.019*p);
    float power=.68-.471*smoothstep(.76,.94,dot(dir,studioKey));
    vec3 c=studioEnv(dir,rough)*power;
    float soft=.31+rough*.47;
    float key=stripReturn(p,r,vec3(-3.,5.53,-2.6),vec2(10.7,1.53),.315,soft);
    float right=stripReturn(p,r,vec3(5.,1.45,4.6),vec2(5.8,.777),1.42,soft);
    float left=stripReturn(p,r,vec3(-4.4,2.,4.2),vec2(4.38,.257),1.03,.18);
    c+=vec3(5.29*key+4.21*right+2.9*left);
    vec4 bounce=studioRayLight(id,p,r,.065,.094);
    c=c*(1.-bounce.a)+bounce.rgb*.77;
    return mix(tint,vec3(1.),pow(shade,5.))*c*(.32+.68*visibility);
  }
`;
