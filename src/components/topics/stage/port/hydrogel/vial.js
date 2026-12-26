/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/vial.js by integration/port-topics.mjs. Edit it there. */
/* 유리와 용액. 회전축은 y, 병 가운데의 안쪽 반지름은 5이다.
   같은 양을 담고 기울였을 때의 액면은 각 높이에서 원활꼴의 넓이를 적분해 구한다. */
const pi = Math.PI, R = 5, surface = -1.55;
const slices = Array.from({ length: 128 }, (_, i) => {
  const y = -9.75 + (i + .5) * 19 / 128;
  const edge = Math.max(0, -8.55-y, y-6.1);
  const r = y < 7.3 ? R - 1.2 + Math.sqrt(Math.max(0, 1.44 - edge*edge))
    : 2.97 + .83 * Math.max(0, 1 - (y - 7.3) / .48) ** 2;
  return { y, r };
});
const volume = slices.reduce((v, { y, r }) => v + (y < surface ? pi*r*r : 0), 0);
const heights = Array.from({ length: 97 }, (_, j) => {
  if (!j) return surface;
  const s = Math.max(.00001, Math.sin(pi*j/96)), c = Math.cos(pi*j/96);
  let lo = -11, hi = 11;
  for (let it = 0; it < 18; it++) {
    const h = .5*(lo+hi);
    let v = 0;
    for (const {y, r} of slices) {
      const x = (h-c*y)/(s*r);
      if (x >= 1) v += pi*r*r;
      else if (x > -1) v += r*r*(Math.acos(-x) + x*Math.sqrt(1-x*x));
    }
    if (v > volume) hi = h;
    else lo = h;
  }
  return .5*(lo+hi);
});
function height(a) {
  const x = Math.acos(Math.cos(a))*96/pi, i = Math.min(95, Math.floor(x)), f = x-i;
  const val = j => heights[Math.max(0, Math.min(96, j))];
  const p = val(i), q = val(i+1);
  return p+(q-p)*f*f*(3-2*f)+.5*f*(1-f)*((1-f)*(q-val(i-1))-f*(val(i+2)-p));
}

const vertex = `
uniform vec2 center, viewport;
uniform float turn, pitch, px;
out vec3 P,N;
#ifdef VIAL
uniform int bodyId;
uniform vec3 origin;
out vec3 glassLight;
#endif
out vec2 uvS;
void main(){
  float c=cos(turn), s=sin(turn), a=cos(pitch), b=sin(pitch);
  P=position; N=normal;
  vec2 q=mat2(c,s,-s,c)*vec2(P.x, a*P.y-b*P.z);
  uvS=(center+px*q)/viewport;
  #ifdef VIAL
    vec3 p=origin+vec3(q,b*P.y+a*P.z);
    vec3 n=normalize(vec3(mat2(c,s,-s,c)*vec2(N.x,a*N.y-b*N.z),b*N.y+a*N.z));
    glassLight=studioShade(bodyId,p,n,vec3(0.,0.,1.),vec3(.88,.96,.99),.036,STUDIO_GLASS);
  #endif
  gl_Position=vec4(2.*uvS-1.,-.05*(a*P.z+b*P.y),1.);
}`;
const common = `
precision highp float;
uniform vec2 center,viewport;
uniform vec3 origin;
uniform int bodyId;
uniform float show,turn,pitch,px,night,clock,bottom;
in vec3 P,N;
in vec2 uvS;
out vec4 frag;
float g(float x){ return exp(-x*x); }
float sq(float x){ return x*x; }
float sat(float t){ return clamp(t,0.,1.); }
vec3 lab(vec3 v) {
  float c=cos(turn), s=sin(turn), a=cos(pitch), b=sin(pitch);
  return vec3(mat2(c,s,-s,c)*vec2(v.x,a*v.y-b*v.z),b*v.y+a*v.z);
}
vec3 encode(vec3 color){
  return max(vec3(0.),1.055*pow(studioNeutral(color),vec3(1./2.4))-.055);
}`;
const cap = common + `
void main(){
  vec3 n=normalize(N);
  float angle=atan(P.x,P.z), row=P.y;
  float flute=angle*96., grooves=(1.-smoothstep(.95,1.14,abs(row-10.78)));
  float ripple=sin(flute)*grooves*(1.-smoothstep(2.,5.,fwidth(flute)));
  n=normalize(lab(n + vec3(n.z,0.,-n.x)*ripple*.074));
  vec3 dye=mix(vec3(.019,.042,.067),vec3(.045,.091,.13),night);
  vec3 body=studioShade(bodyId+2,origin+lab(P),n,vec3(0.,0.,1.),dye,.39,STUDIO_POLYMER);
  vec3 col=encode(body*(1.+.44*night));
  col*=1.-.34*g((row-9.66)/.034)-.24*g((length(P.xz)-3.68)/.048)*smoothstep(12.,12.1,row);
  frag=vec4(col,1.)*show*smoothstep(bottom,bottom+.043,uvS.y);
}`;
const glass = common + `
in vec3 glassLight;
uniform float fillAngle,level,drain,wave,hang,isGel,peek,flow;
uniform sampler2D threads;
// 안쪽 벽까지의 거리. 바닥 유리는 옆벽보다 두껍고 목에서는 곡률이 바뀐다.
float cavity(vec3 p){
  float r=length(p.xz);
  vec2 d=vec2(r-3.8,abs(p.y+1.225)-7.325);
  float body=length(max(d,0.))+min(0.,max(d.x,d.y))-1.2;
  float neck=max(r-2.97,abs(p.y-8.)-1.32);
  float k=max(0.,1.-abs(body-neck)/.72);
  return min(body,neck)-.18*k*k;
}
vec3 innerNormal(vec3 p) {
  vec2 e=vec2(.009,0.);
  return normalize(vec3(cavity(p+e.xyy)-cavity(p-e.xyy),cavity(p+e.yxy)-cavity(p-e.yxy),cavity(p+e.yyx)-cavity(p-e.yyx))+vec3(1e-6));
}
// 액면의 벽 쪽이 올라가고, 뒤집은 겔은 접촉선을 남기고 가운데가 늘어진다.
float boundary(vec3 p){
  float r2=sat(dot(p.xz,p.xz)*.04);
  float meniscus=.38*(pow(r2,6.)-.143);
  // 정지한 액면에서는 벽을 타는 막과 잔물결의 항이 사라진다.
  if(isGel<.5 && flow<=0. && wave<.001 && abs(sin(fillAngle))<.0005)
    return p.y*cos(fillAngle)-level-meniscus;
  if(isGel>.5) {
    float sag=1.56*hang*(1.-r2)*(1.-3.*r2);
    return p.y+1.55-meniscus-sag-.13*wave*sin(1.02*p.x+clock*3.4)*(1.-r2);
  }
  vec2 up=vec2(sin(fillAngle),cos(fillAngle));
  float across=dot(p.xy,vec2(up.y,-up.x));
  float roll=wave*(.36*sin(across*.75+clock*3.4)+.09*sin(p.z*1.7+across*1.35-clock*4.));
  // 한쪽 벽에 남은 액체가 길게 늘어지며 주 액면으로 돌아간다.
  float side=g((p.x+4.94)/1.39);
  float front=dot(p.xy,up)-level-.13*abs(up.x)-meniscus*abs(up.y)-roll;
  front+=flow*(.97-6.5*side*(.81+.19*cos(p.y*.89+clock*4.1)));
  float film=4.75+p.x+.041*p.z*p.z+.07*sin(1.45*p.y-clock*4.6)+.28*sq(max(0.,drain-p.y));
  return min(front,film+6.*(1.-smoothstep(.0,.27,flow)));
}
void main(){
  vec3 n=normalize(N), eye=vec3(0.,sin(pitch),cos(pitch));
  float c=sat(dot(n,eye));
  vec3 ray=refract(-eye,n,1./1.51);
  vec3 a=P;
  // 앞벽의 두 경계에서 각각 스넬 법칙을 적용한다.
  vec3 ni;
  if(abs(P.y+1.225)<6.45){
    // 곧은 옆벽에서는 원통과 굴절 광선의 가까운 교점을 직접 구한다.
    float b=dot(P.xz,ray.xz), k=dot(ray.xz,ray.xz);
    float path=(-b-sqrt(max(0.,b*b-k*(dot(P.xz,P.xz)-25.))))/k;
    a+=ray*path;
    ni=normalize(vec3(a.x,0.,a.z));
  }else{
    for(int j=0;j<6;j++) a+=ray*clamp(cavity(a),0.,.84);
    ni=innerNormal(a);
  }
  float h=boundary(a), contact=1.-smoothstep(-.04,.04,h);
  vec3 waterRay=refract(ray,ni,1.51/1.333);
  vec3 airRay=refract(ray,ni,1.51);
  float tir=1.-smoothstep(.0,.52,length(airRay));
  vec3 d=mix(mix(ray,airRay,1.-tir),waterRay,contact);
  d=normalize(d+vec3(0.,0.,-.0001));
  float wall=length(a-P);
  // 뒷벽의 교점까지 경로를 구하고, 그 사이의 액면을 가른다.
  float v=dot(a.xz,d.xz), m=max(.001,dot(d.xz,d.xz));
  float span=(-v+sqrt(max(0.,v*v+m*(25.-dot(a.xz,a.xz)))))/m;
  span=clamp(span,0.,10.5);
  vec3 b=a+d*span;
  if(abs(b.y+.9)>6.9) {
    for(int j=0;j<5;j++) {span=max(0.,span-max(0.,cavity(a+d*span))); }
    b=a+d*span;
  }
  float bh=boundary(b), mh=boundary((a+b)*.5);
  float A=min(h,min(bh,mh)), B=max(h,max(bh,mh)), blur=max(.025,.67/px);
  float wet=1.-smoothstep(-blur,blur,mh);
  float portion=.5*(sat((blur-min(h,mh))/(abs(h-mh)+2.*blur))+sat((blur-min(bh,mh))/(abs(bh-mh)+2.*blur)));
  float disk=smoothstep(-blur,blur,-A)*smoothstep(-blur,blur,B);
  float crown=smoothstep(.09,.71,hang)*isGel;
  float arc=boundary(a+d*clamp(-v/m,0.,span));
  float lens=min(arc,A);
  if(crown>.001){
    // 비스듬히 지난 광선에서도 접촉선과 처진 면 사이의 윤곽이 꺾이지 않도록 한다.
    float left=boundary(mix(a,b,.25)),right=boundary(mix(a,b,.75));
    lens=min(lens,min(left,right));
    float gap=abs(h-min(mh,right));
    lens-=.039*sq(sat(1.-gap/.21));
  }
  float skirt=crown*smoothstep(-.75,.07,h)*(1.-smoothstep(-.16,.04,lens));
  portion=max(portion,skirt*.84);
  disk*=1.-.72*crown;
  float edge=g(h/(blur+.055)), rear=g(bh/(blur+.04));
  float depth=sat(span/9.25), x=P.x/5.5, y=P.y;
  vec3 refl=lab(reflect(-eye,n));
  vec3 env=studioEnv(refl,.036);
  vec3 air=mix(vec3(.80,.87,.88),vec3(.26,.35,.39),night);
  float alphaAir=.08+.26*(1.-c)+.18*g((x-.35)/.21);
  vec3 teal=mix(vec3(.065,.35,.42),vec3(.13,.56,.63),night);
  vec3 light=mix(vec3(.56,.89,.92),vec3(.25,.71,.77),night);
  float caustic=g((x+.25+.16*cos(.41*y))/.49)*(.56+.44*cos(.51*y+.61*x));
  float window=g((b.x-1.15)/3.3);
  vec3 fluid=mix(teal,light,sat(.09+.32*depth+.31*window+.20*caustic-.14*g((x-.56)/.19)));
  vec3 liquidN=lab(isGel>.5?vec3(0.,1.,0.):vec3(sin(fillAngle),cos(fillAngle),0.));
  vec3 under=studioEnv(lab(d),isGel>.5?.11:.05);
  vec3 reflected=studioEnv(reflect(vec3(0.,0.,-1.),liquidN),.085);
  fluid=mix(fluid,encode((.24+under)*vec3(.27,.76,.85)),.25);
  fluid+=.09*encode(reflected)*disk;
  fluid+=vec3(.15,.19,.17)*g((mh+.78)/.88)*(.76+.2*cos(b.x));
  fluid*=1.-.19*g((mh+.14)/.12)-.24*g((y-7.)/.67)-.18*g((y+9.4)/.5);
  float clear=(.48+.33*depth)*mix(1.,.44,peek);
  float alpha=mix(alphaAir,clear,portion);
  vec3 col=mix(air*alphaAir,fluid*clear,portion);
  // 그물을 원통렌즈 너머로 본다.
  if(peek>0.){
    vec2 shift=lab(a+d*span*.36-P).xy*px/viewport;
    vec4 chain=texture(threads,uvS+shift*.54)*peek*wet;
    col=col*(1.-chain.a)+chain.rgb;
    alpha+=chain.a*(1.-alpha);
  }
  vec3 rim=mix(vec3(.065,.135,.161),vec3(.28,.45,.51),night);
  float bend=abs(dot(ni,ray));
  float base=smoothstep(1.65,2.35,wall)+.46*g((y+10.23)/.6);
  float darkLine=.81*g((c-.22)/.105)+.43*g((c-.45)/.052)+.45*g((c-.67)/.075)
              +.81*g((y+9.75+.19*x*x)/.085)+.65*g((y+10.57)/.116)+.38*g((y-7.97)/.16);
  float boundaryLight=pow(1.-c,3.)*.54+.7*g((c-.34)/.04)+.39*g((c-.52)/.026);
  float rings=g((y+9.98+.23*x*x)/.067)+.6*g((y+10.74-.22*x*x)/.049)+.65*g((y-8.67)/.046);
  float occlude=sat(.6*base+.47*tir*(1.-contact)+.4*(1.-bend)+darkLine+
      .68*g((y-9.28)/.38)+(.67*edge+.28*rear)*(1.-.64*crown)+.1*disk+.67*crown*g((lens+.005)/.099));
  col=mix(col,rim,occlude); alpha+=occlude*(1.-alpha);
  vec3 surface=mix(vec3(.30,.65,.7),vec3(.82,.98,.99),sat(.53+.46*x+.16*sin(4.*x)));
  float meniscus=sat(.63*disk+(.64*g((h-.073)/(.04+blur))+.49*rear)*(1.-.63*crown)+.75*crown*g((lens+.16)/.071));
  col=mix(col,surface,meniscus); alpha+=meniscus*(1.-alpha);
  // 두 번 굴절한 뒤 앞면의 법선과 이웃 병에 맞춰 공통 스튜디오의 빛을 더한다.
  float f=.04+.96*pow(1.-c,5.);
  vec3 reflection=encode(glassLight);
  float sheen=dot(env,vec3(.20,.69,.11));
  float shine=sat((.09+.44*f)*sheen+.53*boundaryLight+.38*rings
                    +.34*g((bend-.762)/.021)*smoothstep(.25,.95,wall));
  shine*=1.-.37*peek;
  vec3 glint=mix(reflection,encode(env),.54);
  col=mix(col,glint,shine);alpha+=shine*(1.-alpha);
  col=mix(col,alpha*reflection,.104+.21*(1.-c));
  frag=vec4(col,alpha)*show*smoothstep(bottom,bottom+.043,uvS.y);
}`;


export function makeVials({T,scene,ctx,materials,blend,target,models,studio}) {
  const {glass:bottle,cap:lid}=models;
  const pair=[0,1].map(gel=>{
    const u={...studio.uniforms,origin:{value:new T.Vector3()},bodyId:{value:2+gel}};
    for(const key of ["bottom","show","turn","pitch","px","clock","fillAngle","level","drain","wave","hang","peek","flow"])
      u[key]={value:0};
    Object.assign(u,{night:{value:+ctx.dark}, isGel:{value:gel}, threads:{value:target.texture},
      center:{value:new T.Vector2()}, viewport:{value:new T.Vector2()}});
    const shapes=[[bottle,glass],[lid,cap]].map(([geo,fragmentShader],i)=>{
      const mat=new T.ShaderMaterial({...blend,depthTest:true,depthWrite:true,glslVersion:T.GLSL3,uniforms:u,
        vertexShader:i?vertex:studio.glsl+"\n#define VIAL\n"+vertex,fragmentShader:studio.glsl+fragmentShader});
      const mesh=new T.Mesh(geo,mat);
      mesh.frustumCulled=false;
      mesh.renderOrder=i?2:3;
      scene.add(mesh);
      materials.push(mat);
      return mesh;
    });
    return {u,shapes};
  });
  return function draw({t,centers,px,turn,fluid,show,peek,flow,wave,hang,drain,full}){
    pair.forEach(({u,shapes},i)=>{
      shapes.forEach(mesh=>{mesh.visible=show>.002;});
      if(show<=.002) return;
      const sign=i?-1:1;
      u.center.value.set(centers[i][0],ctx.H-centers[i][1]);
      u.viewport.value.set(ctx.W,ctx.H);
      u.px.value=px;
      u.turn.value=sign*turn;
      u.pitch.value=.135*Math.cos(turn);
      const c=u.center.value;
      u.origin.value.set((c.x-ctx.W*.5)/px,(c.y-ctx.H*.5)/px,0);
      const axis=y=>[u.origin.value.x-y*Math.sin(sign*turn)*Math.cos(u.pitch.value),
        u.origin.value.y+y*Math.cos(turn)*Math.cos(u.pitch.value),y*Math.sin(u.pitch.value)];
      studio.tube(2+i,axis(-5.45),axis(2.72),5.49,"#FAFDFF","glass");
      studio.sphere(4+i,...axis(10.68),3.63,"#263A49","polymer");
      u.fillAngle.value=fluid;
      u.level.value=height(fluid);
      u.flow.value=flow;
      u.drain.value=drain;
      u.wave.value=wave;
      u.hang.value=hang;
      u.bottom.value=full?-.12:1.-(ctx.room.y+ctx.room.h+ctx.H*.043*(1.-peek))/ctx.H;
      u.clock.value=t;
      u.peek.value=peek;
      u.show.value=show;
    });
  };
}
