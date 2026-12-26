/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/balls.js by integration/port-topics.mjs. Edit it there. */
import {createLight,LIGHT_GLSL} from "../light.js";

/* 원자와 탐침을 한 번에 그린다. Blender에서 내보낸 입체의 표면과 광선의 교점을 화소에서 구해, 이웃 원자와 탐침이 서로 비치는 금속을 만든다 */
/* 본문과 그래프의 모서리에서 두 방향의 거리를 부드럽게 잇는다.
   구, 바닥, 접촉 그림자, 이동 자취에 같은 식을 쓴다. */
export const VEIL = /* glsl */ `
uniform vec4 uClear;
uniform vec2 uRes, uSoft;
float outsideText(vec2 delta) {
  vec2 p = delta / uSoft;
  float d = p.x - p.y;
  float edge = 0.5 * (p.x + p.y + sqrt(d * d + 0.42));
  return smoothstep(0.03, 1.0, edge);
}
float visibilityAt(vec2 s) {
  float left = outsideText(vec2(s.x - uClear.x, uClear.y - s.y));
  float right = outsideText(vec2(uClear.z - s.x, uClear.w - s.y));
  float bottom = max(uClear.y,uClear.w);
  return left * right * (1.-smoothstep(bottom-uSoft.y*.50,bottom+uSoft.y*.42,s.y));
}`;
const LIB = /* glsl */ `
precision highp float; precision highp int;
uniform float uTravel,uDistance; uniform int uGlyphCount; uniform vec4 uGlyphs[24]; uniform sampler2D uTex; uniform vec3 uUp, uP; uniform float uR; uniform vec3 uGround;
#ifndef VERTEX_PASS
${VEIL}
float veil() { return visibilityAt(vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y)); }
#endif
vec4 ball(int i) { return texelFetch(uTex, ivec2(i, 0), 0); }
vec4 mat(int i) { return texelFetch(uTex, ivec2(i, 1), 0); }
uniform vec3 u_red,u_silver,u_copper,u_blue,u_roughness;
uniform int uBudget,uProbeBudget;
uniform float uProbeLimit;
const int probe=4095;
uniform float uNear[36];uniform mat3 uBasis;
#ifndef COVER_PASS
uniform float uSectors[288];
uniform vec3 uX,uY;
#endif
${LIGHT_GLSL}
// 주광의 면적을 이웃까지의 거리에 따라 투영한다. 확산광에서는 공통
// 스튜디오가 따로 구워 둔 주광 성분만큼만 뺀다.
float keyVisibility(vec3 v,float r){
  return 1.-studioShadow(uBasis*v,vec3(0.),r);
}
vec3 studioSpec(vec3 r,float rough,float sun){
  r=uBasis*r;
  vec3 light=studioEnv(r,rough);
  return light*(1.-(1.-sun)*.92*smoothstep(.74,.962,dot(r,studioKey)));
}
vec3 studioDiffuse(vec3 n,float sun){
  vec2 uv=studioUV(uBasis*n);
  return max(vec3(0.),studioLayer(uv,5.)-(1.-sun)*studioLayer(uv,6.));
}
#ifndef VERTEX_PASS
vec3 studioOutput(vec3 color){
  return sRGBTransferOETF(vec4(studioNeutral(color),1.)).rgb;
}
#endif
vec3 pigmentOf(vec4 m){
  if(m.x>1.5)return u_red;
  vec3 base=mix(u_silver,u_copper,m.x);
  #ifdef COVER_PASS
    return mix(base,u_blue,smoothstep(.035,.855,m.y));
  #else
    return mix(base,u_blue,m.y);
  #endif
}
float glossOf(vec4 m){
  if(m.x>1.5)return u_roughness.z;
  float rough=mix(u_roughness.x,u_roughness.y,m.x)+.047*m.y;
  #ifdef COVER_PASS
    rough+=uTravel*(.046+.103*(m.w-.5));
  #else
    rough+=.151*(m.w-.5);
  #endif
  return rough;
}
struct Light {float ambient;float sun;vec3 bounce;float path;int id;float weight;};
Light clearLight(){return Light(1.,1.,vec3(0.),1.e4,-1,0.);}

// 표면 법선을 따라 구와 구 사이의 가림과 물듦을 구한다. 가장 먼 두 이웃의 순서가
// 뒤바뀌는 순간에는 기여도가 0이 되도록 아홉 번째 이웃의 거리도 보관한다.
void neighbor(inout Light light,int id,vec4 center,vec3 p,vec3 n,vec3 reflected,float cutoff,bool trace){
  if(id<0)return;
  vec4 s=ball(id);
  vec3 rel=s.xyz-center.xyz;
  float distance0=max(length(rel),.001),gap=distance0-center.w-s.w;
  float fade=(id==probe?1.-smoothstep(1.5,3.2,gap):smoothstep(0.,.26,cutoff-gap));
  if(fade<=.0001)return;
  vec3 ray=s.xyz-p;float ns=dot(n,ray);
  if(ns < -s.w)return;
  vec4 neighborMat=mat(id);
  fade*=neighborMat.z;
  float angle=dot(n,rel)/distance0;
  vec2 response=studioPair(center.w,s.w,distance0,angle);
  float shade=keyVisibility(ray,s.w);
  light.sun*=mix(1.,shade,fade);
  light.ambient*=1.-fade*response.x;
  light.bounce+=response.y*fade*pigmentOf(neighborMat)*(.46+.54*shade)*(id==probe?1.:.38);
  if(!trace)return;
  float proj=dot(ray,reflected);
  float h=s.w*s.w-dot(ray,ray)+proj*proj;
  if(h<=0.||proj<=0.)return;
  float t=proj-sqrt(h);
  if(t>.0001 && t<light.path){
    light.id=id;light.path=t;light.weight=fade*smoothstep(0.,.059*s.w*s.w,h);
  }
}
// 광선이 닿는 점에서만 거리별 기여율을 구한다. 가림과 물듦은 정점에서 얻었다.
void mirror(inout Light l,int id,vec4 center,vec3 p,vec3 R,float cutoff){
  vec4 s=ball(id);
  vec3 ray=s.xyz-p;
  float proj=dot(ray,R),h=s.w*s.w-dot(ray,ray)+proj*proj;
  if(h<=0.||proj<=0.)return;
  float t=proj-sqrt(h);
  if(t<=.0001||t>=l.path)return;
  float gap=length(center.xyz-s.xyz)-center.w-s.w;
  float fade=(id==probe?1.-smoothstep(1.5,3.2,gap):smoothstep(0.,.26,cutoff-gap))*mat(id).z;
  if(fade<.002)return;
  // 반사면이 거칠수록 이웃의 윤곽은 넓게 퍼진다. 깊이는 실제로 맞은 위치다.
  #ifdef COVER_PASS
    float spread=mix(.24,.79,uTravel);
  #else
    float spread=center.w>2.?.48:.86;
  #endif
  l.id=id;l.path=t;l.weight=fade*smoothstep(0.,spread*s.w*s.w,h);
}
// 2차 반사에도 실제 닿은 면의 그늘과 물든 색을 적용한다.
vec3 secondary(int id,vec3 p,vec3 d){
  vec4 c=ball(id),m=mat(id);vec3 n=normalize(p-c.xyz);
  vec3 R=reflect(d,n);
  Light l=clearLight();
  if(id!=probe){
    ivec4 js=ivec4(texelFetch(uTex,ivec2(id,2),0));
    float limit=texelFetch(uTex,ivec2(id,4),0).y;
    for(int j=0;j<4;j++){
      if(js[j]<0)break;
      neighbor(l,js[j],c,p,n,R,limit,false);
    }
    if(uR>.01)neighbor(l,probe,c,p,n,R,1.6,false);
  }else{
    for(int j=0;j<5;j++){
      if(j>=uProbeBudget||uNear[j]<0.)break;
      neighbor(l,int(uNear[j]),c,p,n,R,uProbeLimit,false);
    }
  }
  vec3 base=pigmentOf(m);
  vec3 reflected=studioSpec(R,glossOf(m)+.125,l.sun);
  vec3 color=id==probe?base*studioDiffuse(n,l.sun)+.05*reflected:base*reflected;
  return color*l.ambient + base*l.bounce;
}
vec3 metalLight(Light l,vec3 p,vec3 n,vec3 d,vec3 base,float rough,bool enamel,bool rear){
  vec3 R=reflect(d,n);
  float edge=pow(clamp(1.+dot(n,d),0.,1.),5.);
  if(enamel)rough=mix(.098,.246,smoothstep(.40,.88,-dot(n,d)));
  #ifdef COVER_PASS
    vec3 field=(p+vec3(0.,0.,uDistance))/uDistance;
    vec3 reflection=studioSpec(normalize(R+field*uTravel/.74),rough,l.sun);
  #else
    // 유한한 거리의 소프트박스와 차광판. 입사점이 달라지면 같은 법선에도
    // 서로 다른 조명 부분이 비친다. 이웃은 원래의 광선으로 계속 추적한다.
    vec3 field=(p+vec3(0.,0.,uDistance))/uDistance;
    vec3 reflection=studioSpec(normalize(R+field/.74),rough,l.sun);
    vec3 flag=field+R*max(.0,(.36-field.z)/max(R.z,.01));
    vec2 offset=flag.xy-vec2(.211,.025);
    // 거친 연마면일수록 검정 차광판의 가장자리가 더 넓게 퍼진다.
    float penumbra=.068+.72*rough*rough;
    float occluded=(1.-smoothstep(.045-penumbra,.045+penumbra,abs(dot(offset,vec2(.95,-.31)))))
      *(1.-smoothstep(.20,.34,abs(offset.y)))*smoothstep(.32,.77,R.z);
    reflection*=1.-.48*occluded;
  #endif
  if(!rear && l.id>=0 && l.weight>.002){
    vec3 image=secondary(l.id,p+R*l.path,R);
    reflection=mix(reflection,image,l.weight*(1.-smoothstep(.16,.50,rough)*.75));
  }
  vec3 radiance;
  if(enamel){
    radiance=base*studioDiffuse(n,l.sun)*(.47+.53*l.ambient)+reflection*(.043+.957*edge+.21*pow(clamp(1.+dot(n,d),0.,1.),1.52));
  }else{
    vec3 tint=mix(base,vec3(1.),edge*.52);
    #ifdef COVER_PASS
      float contact=mix(.28,.07,uTravel);
      radiance=tint*reflection*mix(contact,1.,l.ambient);
    #else
      float contact=.07+.93*l.ambient;
      radiance=tint*reflection*contact;
    #endif
  }
  return radiance+l.bounce*base*(enamel?.56:.72);
}
`;
const VERT = /* glsl */ `
#define VERTEX_PASS
${LIB}
uniform float uHull;

attribute float aI;
flat varying float vQuiet,vLimit,vLoad;
varying vec3 vP,vBounce;varying vec2 vOcclusion;
flat varying int vI;flat varying ivec4 vA,vB;
flat varying vec4 vC,vM;
void main(){
  int id=int(aI);vI=id;
  vA=ivec4(texelFetch(uTex,ivec2(id,2),0));
  vB=ivec4(texelFetch(uTex,ivec2(id,3),0));
  vec4 stats=texelFetch(uTex,ivec2(id,4),0);vLoad=stats.w;
  vQuiet=stats.x;vLimit=stats.y;
  vC=ball(id);vM=mat(id);
  vec3 p=vC.xyz+vC.w*normal;
  Light l=clearLight();
  if(id==probe){
    for(int j=0;j<36;j++){
      if(j>=uProbeBudget||uNear[j]<0.)break;
      neighbor(l,int(uNear[j]),vC,p,normal,normal,uProbeLimit,false);
    }
  }else{
    for(int j=0;j<8;j++){
      if(j>=uBudget||(vQuiet>1.5&&j>=4))break;
      int h=j<4?vA[j]:vB[j-4];
      if(h<0)break;
      neighbor(l,h,vC,p,normal,normal,vLimit,false);
    }
    if(uR>.01)neighbor(l,probe,vC,p,normal,normal,2.,false);
  }
  vOcclusion=vec2(l.ambient,l.sun);vBounce=l.bounce;
  if(vQuiet>1.5){
    // 초점을 벗어난 뒷줄은 가장 흐린 금속층을 정점에서 읽고 면 사이를 잇는다.
    vec3 sky=studioSpec(reflect(normalize(p),normal),.59,l.sun);
    vBounce=pigmentOf(vM)*(.52*sky*(.47+.53*l.ambient)+.35*l.bounce);
    #ifdef COVER_PASS
      vBounce*=.40-.21*uTravel;
    #else
      vBounce*=.17;
    #endif
  }
  vP=vC.xyz+vC.w*(position+(uHull-1.+.005)*normal)*(vQuiet>1.5?1.21:1.);
  gl_Position=projectionMatrix*vec4(vP,1.);
}`;
const FRAG = /* glsl */ `
${LIB}
flat varying float vQuiet,vLimit,vLoad;
varying vec3 vP,vBounce;varying vec2 vOcclusion;flat varying int vI;flat varying ivec4 vA,vB;
flat varying vec4 vC,vM;uniform mat4 projectionMatrix;
void main(){
  vec3 d=normalize(vP);
  float r=vC.w,q=length(cross(vC.xyz,d)),width=fwidth(q);
  bool rear=vQuiet>1.5,bead=vI==probe;
  float alpha=rear?1.-smoothstep(.814*r,1.166*r,q):1.-smoothstep(r-width,r+width*.36,q);
  alpha*=vM.z;
  if(alpha<.004)discard;
  vec3 p=d*(dot(vC.xyz,d)-sqrt(max(r*r-q*q,0.))),n=normalize(p-vC.xyz),R=reflect(d,n);
  Light l=clearLight();
  l.ambient=vOcclusion.x;l.sun=vOcclusion.y;l.bounce=vBounce;
  if(!rear && bead && -dot(n,d)<.917){
    #ifdef COVER_PASS
      for(int j=0;j<36;j++){
        if(j>=uProbeBudget||uNear[j]<0.)break;
        mirror(l,int(uNear[j]),vC,p,R,uProbeLimit);
      }
    #else
      vec3 a=p-vC.xyz;
      vec2 o=vec2(dot(a,uX),dot(a,uY)),v=vec2(dot(R,uX),dot(R,uY));
      float b=dot(o,v),z=max(dot(v,v),.0001);
      vec2 hit=o+v*((sqrt(max(0.,b*b+z*(9.-dot(o,o))))-b)/z);
      int sector=(int(floor(atan(hit.y,hit.x)*5.0929582))+32)%32;
      for(int j=0;j<9;j++){
        int other=int(uSectors[sector*9+j]);
        if(other<0)break;
        mirror(l,other,vC,p,R,uProbeLimit);
      }
    #endif
  }else if(!bead&&!rear){
    for(int j=0;j<8;j++){
      if(j>=uBudget)break;
      int h=j<4?vA[j]:vB[j-4];
      if(h<0)break;
      mirror(l,h,vC,p,R,vLimit);
    }
    if(uR>.01&&length(vC.xyz-uP)<6.2)mirror(l,probe,vC,p,R,2.);
  }
  vec3 c;float finish=0.;
  #ifndef COVER_PASS
    // 원자마다 결이 다른 연마면. 결의 방향은 화면 좌표나 그리기 순서와
    // 무관하게 원자 번호를 따라간다. 실루엣과 반사된 이웃의 윤곽은 보존한다.
    if(!bead&&!rear){
      float phi=vM.w*13.17;
      vec3 axis=vec3(cos(phi),sin(phi),.48);
      float u=dot(n,axis);
      float detail=1.-smoothstep(.035,.11,fwidth(u));
      vec3 point=n*vec3(23.,41.,37.)+vec3(phi,phi*3.2,phi*1.7);
      float grain=dot(sin(point+cos(point.zxy)),cos(point.yzx*.73))*.39;
      float polish=.026*sin(5.*u+phi)+detail*(.009*sin(41.*u-phi)+.016*grain);
      finish=.038*grain*detail+.028*clamp(vQuiet,-1.,1.);
      n=normalize(n+(axis-u*n)*polish);
    }
  #endif
  if(rear)c=vBounce;
  else c=metalLight(l,p,n,d,pigmentOf(vM),glossOf(vM)+finish,bead,false);
  #ifdef COVER_PASS
    if(!bead&&!rear)c*=1.14+.20*clamp(-vQuiet,0.,1.)-.34*max(vQuiet,0.);
  #else
    if(bead&&uGlyphCount>0){
      // 높이 차이에 따른 반그림자. 접점 화살표와 탐침의 광택을 떨어뜨린다.
      vec2 q=p.xy*(vC.z+2.82)/p.z-vec2(.043,-.103);
      for(int j=0;j<24;j++){
        if(j>=uGlyphCount)break;
        vec4 glyph=uGlyphs[j];
        vec2 delta=q-glyph.xy;
        float t=clamp(delta.x/glyph.z,0.,1.);
        float dist=length(delta-vec2(t*glyph.z,0.));
        c*=1.-.51*glyph.w*(1.-smoothstep(.026,.135,dist));
      }
    }
    if(!bead&&!rear){
      c*=.94+.38*clamp(-vQuiet,0.,1.)-.397*max(vQuiet,0.);
      // 탐침과 마주 본 좁은 면에만 붉은 반사광이 맺힌다.
      if(abs(vLoad)>.2){
        float facing=smoothstep(.48,.96,dot(n,normalize(uP-vC.xyz)));
        c+=vec3(.57,.048,.02)*facing*smoothstep(0.,16.,abs(vLoad));
      }
    }
  #endif
  #ifdef COVER_PASS
    // 가장 앞에 있는 표면을 정한 뒤 흐린다. 뒷줄이 구슬 안에서 떠오르지 않는다.
    if(!bead)c*=.81-.24*uTravel;
  #endif
  vec4 screen=projectionMatrix*vec4(p,1.);
  gl_FragDepth=screen.z/screen.w*.5+.5;
  gl_FragColor=vec4(studioOutput(c)*alpha,alpha);
}`;
/* 접점에서 힘을 나타내는 짧은 벡터는 원자와 깊이 버퍼를 공유한다.
   단면 반지름과 색, 불투명도를 길이에 따라 바꾼다. */
const TUBE_VERTEX = /* glsl */ `
attribute vec4 contacts; flat varying vec4 vLinks;attribute float width;varying float vWidth;attribute vec4 pigment; varying vec4 vColor; varying vec3 vNormal, vEye;
void main(){
  vec4 p=modelViewMatrix*vec4(position,1.);
  vEye=p.xyz;vWidth=width;vLinks=contacts; vNormal=normalMatrix*normal; vColor=pigment; gl_Position=projectionMatrix*p;
}`;
const TUBE_FRAGMENT = /* glsl */ `
${LIB}
flat varying vec4 vLinks;varying float vWidth;
varying vec4 vColor;varying vec3 vNormal,vEye;
void main(){
  float a=vColor.a;
  if(a<.01) discard;
  vec3 n=normalize(vNormal),d=normalize(vEye),r=reflect(d,n);
  float face=abs(dot(n,d));
  a*=smoothstep(0.,min(.82,.26+1.24*fwidth(face)),face);
  vec4 c=vec4(vEye-vWidth*n,max(vWidth,.01));
  Light l=clearLight();
  for(int j=0;j<3;j++)neighbor(l,int(vLinks[j]),c,vEye,n,r,vLinks.w,true);
  if(uR>.01)neighbor(l,probe,c,vEye,n,r,2.,true);
  vec3 base=vColor.rgb;
  if(base.r<.1&&base.b<.14)base=mix(vec3(.21,.24,.29),vec3(.07,.08,.095),uGround.r);
  vec3 col=metalLight(l,vEye,n,d,base,.236,false,false)+.63*base*studioDiffuse(n,l.sun)+.24*base;
  gl_FragColor=vec4(studioOutput(col)*a,a);
}`;

function ribbons(T,scene,uniforms,cs) {
  const sides=12, rows=560, g=new T.BufferGeometry(), indices=[];
  const attribute=(name,k)=>{
    const a=new T.BufferAttribute(new Float32Array(k*rows*sides),k);
    a.setUsage(T.DynamicDrawUsage); g.setAttribute(name,a); return a;
  };
  const pos=attribute("position",3), normal=attribute("normal",3), tint=attribute("pigment",4);
  for(let i=0;i<rows-1;i++) for(let j=0;j<sides;j++){
    const a=i*sides+j, b=i*sides+(j+1)%sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  g.setIndex(indices);
  const m=new T.Mesh(g,new T.ShaderMaterial({uniforms,vertexShader:TUBE_VERTEX,fragmentShader:TUBE_FRAGMENT,transparent:true,premultipliedAlpha:true}));
  m.frustumCulled=false; m.renderOrder=3; scene.add(m);
  const contacts=attribute("contacts",4),width=attribute("width",1);
  let row=0;
  function tube(points,color,near) {
    if(points.length<2 || row+points.length+2>rows) return;
    // 두 관 사이의 단면은 알파가 0이다.
    for(let i=-1;i<=points.length;i++){
      const k=Math.min(points.length-1,Math.max(0,i)), [x,y,z,r,alpha]=points[k];
      const around=near(x,y,z,r);
      const a=points[Math.max(0,k-1)], b=points[Math.min(points.length-1,k+1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1;
      const h=Math.hypot(dx,dy)||1, u=dx/h, v=dy/h;
      for(let j=0;j<sides;j++){
        const [c,s]=cs[j], nx=-v*c-u*dz/l*s, ny=u*c-v*dz/l*s, nz=h/l*s, q=row*sides+j;
        pos.setXYZ(q,x+r*nx,y+r*ny,z+r*nz); normal.setXYZ(q,nx,ny,nz);
        tint.setXYZW(q,...color,i===k?alpha:0);
        contacts.setXYZW(q,...around);width.setX(q,r);
      }
      row++;
    }
  }
  return {tube,dispose(){g.dispose();m.material.dispose();scene.remove(m);}, commit(){
    g.setDrawRange(0,Math.max(0,row-1)*sides*6);
    if(row) for(const a of [pos,normal,tint,contacts,width]){a.clearUpdateRanges(); a.addUpdateRange(0,row*sides*a.itemSize); a.needsUpdate=true;}
    row=0;
  }};
}

export function makeBalls(T,scene,N,model,small,plate=false) {
  const data=new Float32Array(N*4*5), tex=new T.DataTexture(data,N,5,T.RGBAFormat,T.FloatType);
  tex.minFilter=tex.magFilter=T.NearestFilter; tex.generateMipmaps=false;
  const light=createLight(T,{capacity:1,small});
  const U={...light.uniforms,uTravel:{value:0},uDistance:{value:1},uGlyphCount:{value:0},uGlyphs:{value:new Float32Array(24*4)},uBasis:{value:new T.Matrix3()},uHull:{value:model.hull},uBudget:{value:8},uProbeBudget:{value:36},uProbeLimit:{value:1.52},uTex:{value:tex}, uR:{value:.001}, uNear:{value:new Float32Array(36).fill(-1)},uSectors:{value:new Float32Array(288).fill(-1)} };
  for(const k of ["red","silver","copper","blue","roughness"])U["u_"+k]={value:new T.Vector3().fromArray(model[k])};
  for(const k of ["uUp","uX","uY","uP","uGround"]) U[k]={value:new T.Vector3()};
  U.uClear={value:new T.Vector4()}; U.uSoft={value:new T.Vector2()}; U.uRes={value:new T.Vector2()};
  const seq=new T.InstancedBufferAttribute(new Float32Array(N),1); seq.setUsage(T.DynamicDrawUsage);
  const g=new T.InstancedBufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(model.xyz.flat(),3));
  g.setAttribute("normal",new T.Float32BufferAttribute(model.normals.flat(),3));
  g.setIndex(model.index.flat());g.setAttribute("aI",seq);
  // 구의 윤곽이 한 화소의 일부만 덮을 때 나머지에는 뒤쪽 원자의 반사가 보인다.
  const mat=new T.ShaderMaterial({uniforms:U,vertexShader:VERT,fragmentShader:FRAG,
    defines:plate?{COVER_PASS:1}:{},transparent:true,premultipliedAlpha:true,depthTest:true,depthWrite:true});
  const mesh=new T.Mesh(g,mat); mesh.frustumCulled=false; mesh.renderOrder=1;scene.add(mesh);
  const wire=ribbons(T,scene,U,model.section);
  return {data,tex,U,dispose:()=>{wire.dispose();g.dispose();mat.dispose();scene.remove(mesh);light.dispose();tex.dispose();},seq:seq.array,tube:wire.tube,commit(count) {
    g.instanceCount=count;
    seq.needsUpdate=true; tex.needsUpdate=true; wire.commit();
  }};
}
