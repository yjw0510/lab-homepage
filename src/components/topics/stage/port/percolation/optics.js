/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/optics.js by integration/port-topics.mjs. Edit it there. */
import { prismRay } from "./lens.js";
import { LIGHT_GLSL } from "../light.js";

// 공통 스튜디오의 파노라마 좌표는 카메라 기준이다. 모든 거리와 가림은 월드 좌표에서 계산한다.
const light =
  LIGHT_GLSL +
  `
uniform sampler2D keyMap;
uniform mat4 keyView;
uniform vec3 keyDirection;
vec3 env(vec3 d,float rough){return studioEnv(normalize(vec3(d.x,d.z,-d.y)),rough);}
vec3 sky(vec3 n){return studioDiffuse(normalize(vec3(n.x,n.z,-n.y)));}
vec3 displayRGB(vec3 c){
  c=studioNeutral(c);
  return mix(12.92*c,1.055*pow(max(c,vec3(.00001)),vec3(1./2.4))-.055,step(.0031308,c));
}
// 파란 채널의 윗 두 비트와 알파에 결정 번호를 기록한다. 같은 팔의 비스듬한
// 옆면을 이웃으로 읽으면 깊이 표의 격자가 표면에 나타난다.
float coverage(vec4 s){return mod(round(255.*s.b),64.)/63.;}
float blocker(vec2 uv,float z,float row){
  vec4 s=texture2D(keyMap,uv);
  float uid=floor(round(255.*s.b)/64.)*256.+round(255.*s.a);
  if(uid==row+1.)return 0.;
  float behind=z-s.r-s.g/255.;
  return coverage(s)*smoothstep(.00032,.0021,behind)*(1.-smoothstep(.045,.19,behind));
}
float castShade(vec3 P,vec3 n,float row){
  vec3 q=(keyView*vec4(P+.071*n,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(q.xy-.5),vec2(.498))))return 1.;
  vec4 center=texture2D(keyMap,q.xy);
  float dz=q.z-center.r-center.g/255.;
  float d=.0012+min(.009,.15*max(0.,dz))*coverage(center);
  float occl=blocker(q.xy,q.z,row)*2.;
  occl+=blocker(q.xy+d*vec2(.94,.24),q.z,row)+blocker(q.xy+d*vec2(-.88,-.28),q.z,row);
  occl+=blocker(q.xy+d*vec2(.23,-.79),q.z,row)+blocker(q.xy+d*vec2(-.32,.93),q.z,row);
  return 1.-.112*occl;
}
`;
const paired =
  light +
  `
uniform int taps;
vec3 incident(vec3 P,vec3 n,vec2 index){
  int id=4*int(index.x+.5)+int(index.y+.5);
  vec4 selfObj=studioBody(id),axis=studioAxis(id);
  vec3 origin=studioNearest(P,selfObj.xyz,axis.xyz);
  float vis=1.;
  vec3 color=vec3(0.);
  for(int k=0;k<2;k++){
    if(k>=taps)break;
    ivec4 ids=ivec4(texelFetch(uStudioNear,ivec2(k,id),0));
    if(ids.x<0)break;
    for(int slot=0;slot<4;slot++){
      int j=ids[slot]; if(j<0)break;
      vec4 other=studioBody(j);
      vec3 c=studioNearest(P,other.xyz,studioAxis(j).xyz);
      vec3 d=c-origin;
      float dist=max(.0001,length(d));
      float q=dist/max(.0001,selfObj.w+other.w);
      float w=1.-smoothstep(axis.w*.79,axis.w,q);
      float facing=dot(n,d)/dist;
      vec2 ab=studioPair(selfObj.w,other.w,dist,facing);
      // 얇은 유리 너머에서 옆면으로 들어오는 빛도 같은 거리와 방향 표에서 읽는다.
      vec2 through=studioPair(selfObj.w,other.w,dist,.63+.37*abs(facing));
      ab=(ab+.62*through)*w;
      vis*=1.-min(.87,ab.x*.76);
      color+=studioColor(j).rgb*ab.y;
    }
    if(ids.w<0)break;
  }
  return vec3(vis)*(.16+.84*castShade(P,n,index.x))+color*(1.+.75*vis);
}
`;
/* 셰이더는 페이지와 같은 sRGB로 출력한다. 앞면의 깊이는 색을 칠하기 전에 따로 기록한다. */
export const fade = `
uniform vec2 screen;
uniform vec3 mask;
uniform float night, entry;
uniform sampler2D grains;
float crop(){
  float y=1.-gl_FragCoord.y/screen.y;
  float x=gl_FragCoord.x/screen.x;
  float end=mask.y-(mask.y-mask.x)*.21*(x-.28)*(x-.28);
  return 1.-mask.z*smoothstep(mask.x,end,y);
}
float sq(float x){return x*x;}
float gauss(float x){return exp(-x*x);}
// 표면 좌표에 고정한 미세한 굴곡이다. 한 화소보다 좁아지면 평균으로 수렴한다.
float textureGrain(vec3 p) {
  vec2 uv=vec2(p.x+.283*p.z,p.y-.71*p.z);
  return 2.*texture2D(grains,uv/256.).r-1.;
}
`;

// 한 화면에서 두 표본의 중심을 따로 맞춘다. 그림자와 접촉은 원래 좌표로 계산한다.
const panels = `
uniform vec2 panes,shift;
varying float seam;
vec2 correction(vec2 c){
  return sign(c)*shift*step(vec2(.00001),panes);
}
`;
const frame = panels + `
vec4 projectSample(vec3 point,vec2 c){
  vec2 delta=correction(c);
  vec4 q=projectionMatrix*viewMatrix*vec4(point-vec3(delta,0.),1.);
  vec2 which=sign(delta);
  q.xy+=which*panes*q.w;
  seam=dot(q.xy+projectionMatrix[2].xy*q.w,which)-.012*q.w;
  if(!any(notEqual(which,vec2(0.))))seam=1.;
  return q;
}`;

const vertexShader = frame + `
attribute float rowID;
flat varying vec2 rodID;
flat varying vec2 section;
attribute vec4 arm, ex, ez, center, tone, before, after;
centroid varying vec3 P,N,U,R;
varying vec4 paint, doorA, doorB, params;
void main(){
  float id=arm.w<0.?(arm.z>0.?0.:1.):(arm.z>.8?0.:arm.x>.5?1.:arm.y>0.?2.:3.);
  rodID=vec2(rowID,id);
  section=center.xy;
  mat3 pose=mat3(ex.xyz,cross(ez.xyz,ex.xyz),ez.xyz);
  float h=dot(arm.xyz,position);
  float s=clamp((h-1.36)/(abs(arm.w)-2.35),0.,1.);
  float t=h+s*(ex.w-abs(arm.w));
  vec3 offset=position-arm.xyz*h;
  float grow=tone.z;
  vec3 v=(offset*tone.w+arm.xyz*t)*grow;
  P=center.xyz+pose*v;
  N=pose*normal;
  U=pose*arm.xyz;
  R=pose*offset;
  paint=vec4(ez.w,center.w,tone.x,tone.y);
  params=vec4(t,ex.w,length(v),tone.w*grow);
  doorA=before;doorB=after;
  gl_Position=projectSample(P,section);
}`;

const domain = panels + `
flat varying vec2 rodID;
flat varying vec2 section;
centroid varying vec3 P,N,U,R;
varying vec4 paint,doorA,doorB,params;
uniform vec3 bounds;
void cut(){
  if(seam<0.)discard;
  vec3 d=P;
  d.xy-=sign(section)*shift;
  if(any(greaterThan(abs(d),bounds))) discard;
}
`;
export const keyDepth = {
  vertexShader:vertexShader.replace("gl_Position=projectSample(P,section);",
    "gl_Position=projectionMatrix*viewMatrix*vec4(P,1.); seam=1.;"),
  fragmentShader:
    domain +
    `
 void main(){
   cut();
   float z=gl_FragCoord.z*255.;
   float uid=rodID.x+1.;
   vec2 packedId=vec2(round(63.*paint.y)+64.*floor(uid/256.),mod(uid,256.));
   gl_FragColor=vec4(floor(z)/255.,fract(z),packedId/255.);
 }`,
};
export const reflection = {
  vertexShader:
    "uniform vec4 mirrorPlane; " +
    vertexShader.replace("projectSample(P,section)", "projectSample(P-2.*mirrorPlane.xyz*(dot(P,mirrorPlane.xyz)-mirrorPlane.w),section)"),
  fragmentShader:
    domain +
    paired +
    `
 uniform vec4 mirrorPlane;
 void main(){
    cut();
    vec3 n=normalize(N);
    vec3 eye=cameraPosition+vec3(correction(section),0.)-2.*mirrorPlane.xyz*(dot(cameraPosition,mirrorPlane.xyz)-mirrorPlane.w);
    vec3 v=normalize(eye-P);
    vec3 tint=mix(vec3(.54,.65,.66),vec3(.025,.28,.17),paint.x);
    vec3 direct=incident(P,n,rodID);
    vec3 col=(.13+.58*sky(n))*tint+.19*env(reflect(-v,n),.19);
    gl_FragColor=vec4(displayRGB(col*direct)*paint.y,paint.y);
 }`,
};

export const depthPass = { vertexShader, fragmentShader: domain + `void main(){cut();gl_FragColor=vec4(0.);}` };

// 먼 결정은 가장 앞선 한 겹만 남겨 색이 쌓이지 않게 한다.
export const rear = {
  vertexShader,
  fragmentShader:
    fade +
    domain +
    paired +
    `
uniform float solid;
void main(){
  cut();
  vec3 n=normalize(N),eye=normalize(cameraPosition+vec3(correction(section),0.)-P);
  vec3 axis=normalize(U+vec3(.00001));
  float seed=fract(dot(section,vec2(.143,-.258)));
  float grain=textureGrain(P*22.);
  n=normalize(n+axis*.012*grain);
  float f=clamp(dot(n,eye),0.,1.);
  float root=1.-smoothstep(.38,1.51,params.z);
  float cap=abs(dot(axis,n));
  float rough=.074+.057*seed+.01*grain;
  vec3 reflectD=reflect(-eye,n);
  vec3 transmitted=refract(-eye,n,1./1.69);
  vec3 facetNormal=normalize(cross(n,axis)+.51*n);
  vec3 side=env(reflect(transmitted,facetNormal),rough+.042);
  vec3 tint=mix(vec3(.48,.578,.61)+vec3(.25,.19,.14)*seed,vec3(.032,.38,.256),paint.x);
  vec3 direct=incident(P,n,rodID);
  vec3 reflected=env(reflectD,rough);
  float fresnel=.069+.38*pow(1.-f,4.);
  vec3 reflection=reflected*fresnel/(1.+.068*reflected);
  // 경로 뒤에 놓인 결정도 첫 면에서만 빛을 받는다.
  vec3 st=sky(n);
  vec3 across=env(reflect(transmitted,axis),rough+.03);
  float thickness=clamp(1.1-length(R-n*dot(n,R)),.58,1.);
  vec3 body=tint*(.296*st+(.147*side+.12*across+.123)*(.88+.12*f));
  float recess=smoothstep(0.,21.,2.-P.z)*solid;
  vec3 glass=body*(1.-.28*root)*(.59+.41*f)+reflection;
  glass*=mix(vec3(1.),vec3(.254,.32,.403),recess)*(.78+.22*thickness);
  // 3차원 결정 더미 안에서 아래에 놓인 팔은 양쪽 전극에서도 빛이 가린다.
  float wall=1.-smoothstep(0.,5.,bounds.x-abs(P.x-sign(section.x)*shift.x));
  glass*=1.-.25*wall*smoothstep(1.,7.,2.-P.z);
  glass*=mix(direct,vec3(1.),.054)*(1.46-.49*root-.31*cap);
  glass=displayRGB(glass+vec3(.04,.46,.29)*paint.w*(.26+.74*f));
  gl_FragColor=vec4(glass*paint.y,paint.y);
}`,
};

// 뒷줄을 먼저 그리면 앞줄의 유리를 통과한 광선이 꺾인 자리에서 이 그림을 읽을 수 있다.
export const composite = {
  vertexShader: `
  uniform vec3 mask;
  void main(){
    float height=mix(1.,mask.y,mask.z);
    gl_Position=vec4(position.x,1.+height*(position.y-1.),0.,1.);
  }`,
  fragmentShader:
    fade +
    `
  uniform sampler2D layer,circles;
  uniform float magnification,solid;
  uniform vec2 panelPixels;
  void main(){
    vec2 uv=gl_FragCoord.xy/screen;
    float local=textureLod(circles,uv,0.).r*10.;
    float radius=mix(local,textureLod(circles,uv,1.67).r*10.,.61);
    vec4 v=textureLod(layer,uv,0.);
    // 가장자리의 심도 차이는 흐림 반경보다 작게 바꾼다. 색에는 선명한 그림자를 덧씌우지 않는다.
    // 한 화소보다 가는 금속 모서리도 최소 한 번은 이웃 표본과 함께 읽는다.
    float minimum=mix(1.12,.75,smoothstep(1.,1.75,magnification));
    float r=max(minimum*solid,radius*panelPixels.y*magnification/screen.y);
    if(r>.3){
      float level=clamp(log2(max(.5,r))-1.01,0.,3.6);
      vec2 d=vec2(r*.66)/panelPixels;
      vec4 c=.16*textureLod(layer,uv,level);
      c+=.105*(textureLod(layer,uv+d*vec2(.94,.18),level)+textureLod(layer,uv-d*vec2(.94,.18),level));
      c+=.105*(textureLod(layer,uv+d*vec2(.56,.83),level)+textureLod(layer,uv-d*vec2(.56,.83),level));
      c+=.105*(textureLod(layer,uv+d*vec2(-.18,.94),level)+textureLod(layer,uv-d*vec2(-.18,.94),level));
      c+=.105*(textureLod(layer,uv+d*vec2(-.83,.56),level)+textureLod(layer,uv-d*vec2(-.83,.56),level));
      v=mix(v,c,smoothstep(.3,1.2,r));
    }
    vec3 color=v.rgb/max(.001,v.a);
    float air=(1.-solid);
    float gray=dot(color,vec3(.28,.57,.15));
    color=mix(color,vec3(gray),air*.66);
    float veil=mix(.56-.094*night,.284-.118*night,entry);
    gl_FragColor=vec4(color,v.a*crop()*mix(1.,veil,air));
  }`,
};

export const front = {
  defines: {STUDIO_REFLECTIONS:1, STUDIO_N:4},
  vertexShader,
  fragmentShader:
    fade +
    domain +
    paired + prismRay +
    `
uniform vec3 pulse,tail;
uniform sampler2D firstView;
uniform float firstDistance;
uniform float pressure,spread;
void main(){
  cut();
  vec3 axis=normalize(U+vec3(.00001));
  vec3 d=normalize(P-cameraPosition-vec3(correction(section),0.)), raw=normalize(N);
  float m=max(.01,params.w);
  float root=1.-smoothstep(.46,1.54,params.z/m);
  float tip=smoothstep(params.y-.91,params.y-.09,params.x);
  float grain=textureGrain(P*39.);
  vec3 radial=normalize(raw-axis*dot(axis,raw)+vec3(.00001));
  vec3 tang=normalize(cross(axis,radial)+.00001);
  vec3 n=normalize(raw+axis*.012*grain+tang*.009*textureGrain(P*13.));
  float mu=clamp(-dot(n,d),0.,1.);
  float angle=clamp(abs(dot(axis,n)),0.,1.);
  float facet=smoothstep(.38,.92,mu);
  float cavity=exp(-1.6*dot(P-doorA.xyz,P-doorA.xyz))+exp(-1.6*dot(P-doorB.xyz,P-doorB.xyz));
  float dyed=paint.x;
  float rough=.067+.011*grain+.017*root+.024*fract(dot(section,vec2(.316,-.172)));
  float opticalDepth;
  vec3 trans=transmittedLight(d,n,axis,radial,R,tip,root,m,rough,dyed,opticalDepth);
  vec3 refl=reflect(d,n);
  vec3 reflected=intercepted(P+.008*refl,refl,env(refl,rough)+glint(refl,P,rough),rough);
  float fresnel=.064+.86*pow(1.-mu,5.);
  vec3 direct=incident(P,n,rodID);
  vec3 tint=mix(vec3(.43,.52,.55),vec3(.013,.381,.238),dyed);
  vec3 fill=tint*(.028+.096*sky(n))*(1.-exp(-opticalDepth*1.9));
  // 입구와 출구에서 벗겨진 빛이 팔을 가로질러 이웃 면에 닿는다.
  vec3 across=env(reflect(refract(d,n,1./1.69),axis),rough+.025);
  vec3 sideBounce=tint*across*(.043+.094*(1.-facet))*(1.-root);
  vec3 glass=mix(trans+fill+sideBounce,reflected,fresnel);
  glass*=1.-(.26+.42*entry)*root;
  glass*=1.-.26*cavity;
  // 끝면은 긴 축을 따라 들어오는 빛을 반사한다.
  glass=mix(glass,glass*.84+tint*(.024+.41*env(-axis,.073)+.21*glint(reflect(d,axis),P,.16)),.66*angle*angle);
  vec3 col=displayRGB(glass*direct*mix(1.21,1.02,dyed)+tint*(.01+.04*night));
  // 표지를 찍은 방향에서 본 투과광이다. 팔의 실제 표면 좌표를 원래 카메라에
  // 투영하고, 시선이 달라지거나 가려졌던 면에서는 지금 꺾인 빛만 쓴다.
  if(firstDistance>0. && entry>.0){
    vec3 oldRay=P+vec3(0.,firstDistance,0.);
    vec2 uv=vec2(oldRay.x,1.6*oldRay.z)*(85./36.)/oldRay.y+.5;
    vec4 sampleLight=textureLod(firstView,uv,0.);
    float valid=sampleLight.a*smoothstep(.028,.115,sampleLight.g-sampleLight.r);
    float matchDir=1.-smoothstep(.012,.17,length(normalize(oldRay)-d));
    col=mix(col,sampleLight.rgb,.955*entry*matchDir*valid);
  }
  // 지나온 접촉에는 양쪽 유리 안에 잔광을 남긴다.
  vec3 da=P-doorA.xyz, db=P-doorB.xyz;
  float aa=dot(da,da),bb=dot(db,db);
  float footprint=doorA.w*exp(-3.59*aa)+doorB.w*exp(-3.59*bb);
  float hot=clamp(footprint*1.55+paint.w*.82,0.,.95);
  col+=vec3(.065,.45,.255)*hot*(.6+.4*facet);
  col=mix(col,vec3(.68,.99,.75),hot*.51);
  col+=vec3(.014,.070,.049)*night;
  if(paint.z>.001){
    vec3 line=pulse-tail, e=P-pulse;
    float t=clamp(-dot(e,line)/(dot(line,line)+.001),0.,1.);
    float dl=length(e+t*line)/spread;
    float a=length(e)/spread;
    float lamp=exp(-.93*dl*dl)*(1.-.58*t)+.52*exp(-.26*a*a);
    lamp*=paint.z;
    vec3 core=mix(vec3(.32,.992,.66),vec3(.993,1.,.794),clamp(lamp-.41+pressure*.36,0.,1.));
    col+=vec3(.03,.22,.15)*lamp;
    float transmission=clamp(.69+.24*facet+.42*col.r-.15*root,.54,1.);
    col=mix(col,core,clamp(lamp*(.45+.096*pressure)*transmission,0.,.89));
  }
  col=min(col,vec3(.956,.999,.982));
  gl_FragColor=vec4(col,paint.y*crop());
}`,
};

// 외접구는 두 결정의 팔 끝을 지나는 기준선이다. 표면을 칠하거나 광원을 비추지 않는다.
export const membrane = {
  vertexShader: `
  varying vec3 P,N;
  void main(){N=normal;P=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
  fragmentShader: fade+`
  varying vec3 P,N;
  uniform vec3 color;
  uniform vec4 other;
  uniform float show, radius;
  void main(){
    vec3 n=normalize(N), eye=normalize(cameraPosition-P);
    float c=dot(n,eye);
    float back=1.-step(0.,c);
    float w=max(.00001,length(fwidth(n)));
    float rim=(1.-smoothstep(.095,.79,c*c/(2.*w)))*(1.-back);
    float lat=dot(n,normalize(vec3(.036,.34,1.)));
    float lon=dot(n,normalize(vec3(.71,-.70,.03)));
    float arc=1.-smoothstep(.05,1.1,min(abs(lat),abs(lon))/w);
    float dash=smoothstep(-.44,.24,cos(36.*atan(n.z,n.x+n.y*.18)));
    float cut=1.-smoothstep(-.05,.1,(distance(P,other.xyz)-other.w)/radius);
    float a=.48*rim+arc*mix(.27,.22*dash,back);
    gl_FragColor=vec4(color,show*min(.65,a)*(.94+.16*cut)*crop());
  }`,
};

// 짙은 기판 위에 증착한 전극과 가는 접합선이다. 옆면, 윗면과 단자는
// 같은 스튜디오를 비추지만 서로 다른 방향으로 빛을 퍼뜨린다.
const deviceVertex=frame+`
  uniform vec2 padCenter;
  centroid varying vec3 P,N;
  void main(){
    P=(modelMatrix*vec4(position,1.)).xyz;
    N=normal;
    gl_Position=projectSample(P,padCenter);
  }`;

export const metal = {
  vertexShader:deviceVertex,
  fragmentShader: panels+fade+light+`
    centroid varying vec3 P,N;
    uniform float lit,part,rows;
    uniform sampler2D onLeft,onRight,onBase;
    uniform vec2 panelPixels,padCenter;
    uniform vec3 bounds,port;
    float flag(float t,float rough){
      float f=1.+rough*1.65;
      return .068+.25*gauss((t-.207)*12./f)+2.1*gauss((t-.354)*26./f)+
             1.68*gauss((t-.647)*17./f)+1.24*gauss((t-.816)*46./f)+.26*gauss((t-1.028)*6.);
    }
    void main(){
      if(seam<0.)discard;
      vec3 v=normalize(cameraPosition+vec3(correction(padCenter),0.)-P);
      vec3 p=P-vec3(padCenter,0.);
      bool substrate=part<.5;
      bool wire=part>3.5;
      float grain=.49*textureGrain(p*vec3(13.,.13,12.))+
                  .36*textureGrain(p*vec3(47.,.69,13.))+
                  .15*textureGrain(p*vec3(81.,1.67,29.));
      float stain=textureGrain(p*.81);
      vec3 n=normalize(N+(wire?.002:.013)*vec3(grain,.11*stain,grain));
      vec3 R=reflect(-v,n);
      float rough=(substrate?.219:wire?.077:part>2.5?.089:.137)+.028*grain+.009*stain;
      float shade=castShade(P,n,-2.);
      vec3 ref=env(R,rough);
      vec2 q=p.xy+R.xy*(120.-p.z)/max(.07,R.z);
      float t=.25+.0105*dot(q,vec2(.27,1.));
      vec3 streak=vec3(.982,1.,1.038)*flag(t,rough);
      ref=mix(ref,streak,(substrate?.36:.94)*smoothstep(.56,.93,R.z));
      vec3 dye=substrate?vec3(.073,.077,.084):wire?vec3(.93,.801,.649):
               part<2.5?vec3(.59,.57,.52):vec3(.79,.77,.72);
      float rim=pow(1.-clamp(dot(v,n),0.,1.),4.);
      float textureLight=1.+.127*grain+.036*stain;
      vec3 response=dye*(ref+.129*sky(n))*textureLight+.031*rim;
      float inset=abs(abs(p.x)-33.2);
      float shadow=1.-.48*gauss(inset*.38)*(1.-smoothstep(16.,19.,abs(p.y)));
      if(p.z< -23.5)response*=shadow;
      if(substrate){
        response+=vec3(.012,.013,.016);
        float side=1.-smoothstep(31.,35.,abs(p.x));
        response*=1.-.48*side*(1.-smoothstep(15.,20.,abs(p.y)));
      }
      response*=.29+.71*shade;
      vec3 col=displayRGB(response);
      vec2 uv=gl_FragCoord.xy/panelPixels;
      bool floorFace=p.z < -23.5 && n.z>.74;
      if(floorFace || (rows<.5 && inset<.28 && -sign(p.x)*n.x>.7)){
        vec4 other=floorFace?texture2D(onBase,uv):p.x<0.?texture2D(onLeft,uv):texture2D(onRight,uv);
        float weight=substrate?.052:floorFace?.27:.44;
        col=col*(1.-other.a*weight)+weight*other.rgb;
      }
      vec3 diff=P-port;
      float contact=gauss(diff.y/.73)*gauss(diff.x/1.08)*gauss(diff.z/1.56);
      float scatter=gauss(diff.y/2.34)*gauss(diff.x/1.75)*gauss(diff.z/1.4);
      col=mix(col,vec3(.28,.975,.676),min(.95,lit*(.94*contact+.21*scatter)));
      gl_FragColor=vec4(col,1.);
    }`,
};

export const wireDepth={
  vertexShader:`
    void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,
  fragmentShader:`
    void main(){
      float z=gl_FragCoord.z*255.;
      gl_FragColor=vec4(floor(z)/255.,fract(z),63./255.,0.);
    }
  `
};
export const wireImage={
  vertexShader:"uniform vec4 mirrorPlane;"+deviceVertex.replace("projectSample(P,padCenter)",
    "projectSample(vec3(P.xy,2.*mirrorPlane.w-P.z),padCenter)"),
  fragmentShader:panels+light+`
    uniform vec4 mirrorPlane;
    uniform vec2 padCenter;
    centroid varying vec3 P,N;
    void main(){
      if(seam<0.)discard;
      vec3 eye=cameraPosition+vec3(correction(padCenter),0.);
      eye.z=2.*mirrorPlane.w-eye.z;
      vec3 n=normalize(N);
      vec3 image=env(reflect(normalize(P-eye),n),.18)*vec3(.84,.74,.64);
      gl_FragColor=vec4(displayRGB(image*(.13+.87*castShade(P,n,-2.))),1.);
    }
  `
};
