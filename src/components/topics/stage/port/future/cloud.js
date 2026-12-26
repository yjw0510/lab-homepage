/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/cloud.js by integration/port-topics.mjs. Edit it there. */
// 각 부피의 밀도는 중심에서 멀어지면 (1-r²)²로 감소한다.
// 카메라 광선이 들어간 자리부터 금속에 닿거나 부피를 벗어난 자리까지 적분한다.
const count=16;
export function cloud(T){
  const positions=Array.from({length:count},()=>new T.Vector4());
  const widths=Array.from({length:count},()=>new T.Vector3());
  const u={
    uLobes:{value:positions},uMetric:{value:widths},uCount:{value:0},
    uFilm:{value:new T.Vector4()},uEye:{value:0},uTransfer:{value:new T.Vector3()}
  };
  const add=(p,w,x,y,z)=>{
    const j=u.uCount.value++;
    positions[j].set(...p,w);
    widths[j].set(.67082/x,.67082/y,.67082/z);
  };
  function set(s,W,H,cx,cy,unit){
    u.uCount.value=0;
    if(!s.cloud)return;
    u.uFilm.value.set(W*unit,H*unit,-cx*unit,(cy-H)*unit);
    u.uEye.value=s.d;
    const head=s.cloud.find(c=>c.moving);
    u.uTransfer.value.fromArray(head.p);
    const above=(p,h)=>p.map((v,i)=>v+s.axis[i]*h);
    const [x,y,z]=head.p;
    const swell=.556+.545*s.excess;
    const breadth=.72+.382*s.excess;
    add(above(head.p,1.236),head.weight*4.36,2.08*swell,1.46*swell,1.74*swell);
    add([x-.92,y+.33,z+1.28],head.weight*1.54,2.07*swell,1.03*swell,1.36*swell);
    const donors=s.cloud.filter(c=>!c.moving).sort((a,b)=>b.weight-a.weight);
    for(const c of donors.slice(0,count-2)){
      const w=c.weight;
      if(w<.0001)break;
      const ctr=above(c.p,c.height*.933);
      ctr[0]+=.175*c.side;
      add(ctr,w*21.6,1.78*breadth,1.24*breadth,1.57*breadth);
    }
  }
  return {u,set};
}
export const integral=`
  uniform vec4 uLobes[${count}],uFilm;
  uniform vec3 uMetric[${count}],uTransfer;
  uniform float uEye;
  uniform int uCount;
  uniform highp sampler3D uMist;
  float primitive(float t){
    float a=t*t;
    return t*(1.+a*(-.6666667+.2*a));
  }
  float turbulence(vec3 p){
    vec3 v=fract(p);
    return texture(uMist,(floor(p)+v*v*(3.-2.*v)+.5)/48.).r;
  }
  vec4 scatter(vec4 c,float depth){
    vec2 xy=st*uFilm.xy+uFilm.zw;
    vec3 ray=vec3(xy/uEye,-1.);
    if(abs(xy.x-uTransfer.x)>7.8 || xy.y>uTransfer.y+4. || xy.y< -5.1)return c;
    float area=0.,moment=0.;
    // 초점면 근처를 원점으로 잡아 작은 거리 차도 보존한다.
    for(int j=0;j<${count};j++){
      if(j>=uCount)break;
      vec3 delta=(vec3(xy,0.)-uLobes[j].xyz)*uMetric[j];
      if(any(greaterThan(abs(delta.xy),vec2(2.32))))continue;
      vec3 d=ray*uMetric[j];
      float inv=1./dot(d,d);
      float t=-dot(d,delta)*inv;
      vec3 offset=delta+d*t;
      float a=1.-dot(offset,offset);
      if(a<=0.)continue;
      float h=sqrt(a*inv);
      float v=clamp((depth-uEye-t)/h,-1.,1.);
      float weight=h*a*a*max(0.,.53333333+primitive(v))*uLobes[j].w;
      area+=weight;moment+=weight*(t-.434*h*(1.-v));
    }
    if(area<.0001)return c;
    vec3 pos=vec3(xy,0.)+ray*(moment/area);
    vec3 local=pos-uTransfer;
    vec3 coord=(pos-.65*uTransfer)*vec3(1.68,2.11,1.52);
    float a=turbulence(coord);
    float b=turbulence(2.04*coord.yzx+vec3(.87,-1.,.53)*a);
    float f=.53*a+.287*b+.134*turbulence(4.27*coord.zxy+b)+.049*turbulence(8.9*coord);
    // 고정한 잡음장을 시선 방향으로 조금씩 떨어진 세 곳에서 읽는다.
    // 반사면 앞의 얕은 부피와 여러 원자가 포개진 깊은 부피가 다르게 보인다.
    vec3 dz=ray*min(1.,area)*.76;
    float deep=.5*(turbulence(coord+dz)+turbulence(coord-dz));
    float rho=area*max(.08,.065+1.24*f+.44*deep+.28*(a-.5));
    float sun=smoothstep(-1.75,1.88,local.y+1.12*(b-.5)-.176*local.x+.21*local.z);
    float alpha=1.-exp(-rho);
    vec3 shade=mix(vec3(.003,.038,.128),vec3(.04,.289,.599),sun);
    shade*=.756+.29*b+.19*deep+.34*(1.-alpha);
    // 산란광에 뒤에서 투과해 온 금속의 반사광을 합친다.
    return vec4(mix(c.rgb,shade,alpha),mix(c.a,1.,alpha));
  }
`;

// 같은 층의 여섯 이웃과 위아래 층을 모두 쓴다. 반사에 쓰는 이웃 수와 표면 형상을 분리한다.
export function terrace(T){
  const ids=new Float32Array(12*384);
  const map=new T.DataTexture(ids,3,384,T.RGBAFormat,T.FloatType);
  function set(parts){
    ids.fill(-1);
    for(let i=0;i<parts.length;i++){
      const [x,y,z]=parts[i].p;
      const closest=[];
      for(let j=0;j<parts.length;j++){
        if(i===j)continue;
        const p=parts[j].p;
        const d=(p[0]-x)**2+(p[1]-y)**2+(p[2]-z)**2;
        if(d<13.69)closest.push([d,j]);
      }
      closest.sort((a,b)=>a[0]-b[0]);
      for(let k=0;k<Math.min(12,closest.length);k++)ids[12*i+k]=closest[k][1];
    }
    map.needsUpdate=true;
  }
  return {map,set};
}
export const solid=`
  uniform sampler2D uTerrace;
  void terraceNormal(inout vec3 P,inout vec3 N,int id){
    vec4 own=studioBody(id);
    float limit=1.43;
    vec3 nearSite[12];
    int n=0;
    for(int k=0;k<3;k++){
      ivec4 adjacent=ivec4(texelFetch(uTerrace,ivec2(k,id),0));
      for(int j=0;j<4;j++){
        if(adjacent[j]<0)break;
        vec3 d=(studioBody(adjacent[j]).xyz-own.xyz)/own.w;
        float h=dot(N,d);
        if(h<.1||dot(d,d)-h*h>3.22) continue;
        limit=min(limit,.5*dot(d,d)/h+.015);
        nearSite[n++]=d;
      }
    }
    if(n==0)return;
    float r=1.;
    vec4 field;
    for(int stepIndex=0;stepIndex<5;stepIndex++){
      vec3 p=N*r;
      field=fieldSample(p);
      for(int k=0;k<12;k++){
        if(k==n)break;
        field+=fieldSample(p-nearSite[k]);
      }
      if(stepIndex<4)r=clamp(r+(field.w-threshold)/max(.18,6.*scale2*dot(field.xyz,N)),.8,limit);
    }
    P=own.xyz+N*r*own.w;
    N=normalize(field.xyz+.0001*N);
  }
`;
export const silver=`
  uniform vec3 uIon;
  uniform float uExcess;
  vec3 electrodeLight(vec3 p,vec3 n,vec3 v,float ao,vec4 adjacent){
    vec3 delta=p-uIon;
    vec3 polish=sin(16.*p.yzx+sin(19.*p.xyz))*cos(p.zxy*31.);
    vec3 ray=reflect(-v,normalize(n+.009*polish));
    float g=.174+.046*sin(p.x*3.4+p.z)*sin(p.y*4.3);
    vec3 dir=normalize(ray+.041*p);
    vec3 env=studioEnv(dir,g)*(.43-.33*smoothstep(.72,.963,dot(dir,studioKey)));
    float key=stripReturn(p,ray,vec3(-3.,5.7,-2.9),vec2(11.,1.04),.531,.617);
    float edge=stripReturn(p,ray,vec3(5.,2.3,3.97),vec2(5.,.46),1.18,.427);
    float left=stripReturn(p,ray,vec3(-5.1,1.6,4.37),vec2(6.1,.24),1.25,.342);
    float roof=stripReturn(p,ray,vec3(.7,5.,-1.8),vec2(4.,.85),.03,.52);
    vec3 light=env+key*vec3(4.4,3.94,3.68)+edge*vec3(2.57,3.03,3.58)
      +left*vec3(2.62)+roof*vec3(3.61,4.04,4.73);
    light=light*(1.-adjacent.a)+adjacent.rgb*.53;
    float nearby=exp(-.082*dot(delta,delta));
    float haze=nearby*(.26+.74*max(0.,dot(ray,normalize(-delta+vec3(0.,1.58,0.)))));
    return (.386+.552*ao)*mix(light*vec3(.704,.689,.665),vec3(.008,.096,.24),.59*haze*uExcess);
  }
`;

// 서서히 변하는 구름은 금속의 반사상과 따로 적분한다. 앞면 깊이는 원래의 렌더에서 읽는다.
// 그래프와 금속 윤곽은 최종 합성 해상도에서 유지한다.
export function atmosphere(T,u,renderer){
  const layer=new T.WebGLRenderTarget(1,1,{
    depthBuffer:false,
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  });
  const sky=new T.Scene();
  const material=new T.ShaderMaterial({
    uniforms:u,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 st,screen;
      uniform float crop;
      void main(){
        screen=uv;
        st=vec2(uv.x,1.-(1.-uv.y)/crop);
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`varying vec2 st,screen;
      uniform vec2 ends;
      uniform sampler2D distanceMap;
      ${integral}
      void main(){
        float z=texture2D(distanceMap,screen).r;
        float depth=ends.x*ends.y/mix(ends.y,ends.x,z);
        gl_FragColor=scatter(vec4(0.),depth);
      }`
  });
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),material);
  plane.frustumCulled=false;sky.add(plane);
  function expose(camera,w,h){
    layer.setSize(Math.round(w),Math.round(h));
    const original=renderer.getRenderTarget();
    renderer.setRenderTarget(layer);
    renderer.render(sky,camera);
    renderer.setRenderTarget(original);
  }
  function dispose(){
    layer.dispose();plane.geometry.dispose();material.dispose();
  }
  return {expose,texture:layer.texture,dispose};
}
