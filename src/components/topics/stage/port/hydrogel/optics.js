/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/optics.js by integration/port-topics.mjs. Edit it there. */
// 시편 내부의 사슬을 먼저 그려 둔다. 굴절한 광선의 깊이에서 해당 색을 읽는다.
const focusGLSL=`
uniform sampler2D threads,rangeMap;
uniform vec2 clip,pixel;
uniform float focal,px;
float behind(vec2 uv){
  float z=texture(rangeMap,uv).r;
  return clip.x*clip.y/(clip.y-z*(clip.y-clip.x))-focal;
}
vec4 sampleNet(vec2 uv,float soft){
  vec4 col=texture(threads,uv);
  if(soft<.4)return col;
  vec2 r=soft*pixel;
  vec4 v=texture(threads,uv+r*vec2(.73,.18))+texture(threads,uv+r*vec2(-.18,.73))+
         texture(threads,uv+r*vec2(-.73,-.18))+texture(threads,uv+r*vec2(.18,-.73));
  v+=texture(threads,uv+r*vec2(.34,.48))+texture(threads,uv+r*vec2(-.48,.34))+
     texture(threads,uv+r*vec2(.48,-.34))+texture(threads,uv-r*vec2(.34,.48));
  return mix(col,v*.125,.78*smoothstep(.38,1.33,soft));
}
`;
const wetVertex=`
uniform vec3 limits;
uniform float dy,strain;
out vec3 point,N0,local;
void main(){
  float x=position.x,b=1.+strain*(1.46-1.38*x*x),s=inversesqrt(b);
  float scaleX=x*(1.+strain*(1.46-.46*x*x));
  local=position;
  point=vec3(limits.x*scaleX,dy+position.y*limits.y*s,position.z*limits.z*s);
  vec3 n=normal/limits;
  n.x=(n.x-1.38*x*strain*(position.y*normal.y+position.z*normal.z)/(b*limits.x))/b;
  n.yz/=s;
  N0=normalize(n);
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}`;
const wetFragment=focusGLSL+`
precision highp float;
in vec3 point,N0,local;
uniform vec3 limits;
uniform float dy,strain,clock,night,show;
out vec4 frag;
float bell(float x){return exp(-x*x);}
vec3 toScreen(vec3 c){return max(vec3(0.),1.055*pow(max(studioNeutral(c),vec3(.0)),vec3(1./2.4))-.055);}

// Blender 단면의 납작한 앞면과 둥근 어깨를 함께 근사한다.
// 단면의 암시적 방정식은 y² + z² - k y²z² = 1 이다.
vec2 gradientAt(vec2 p,float k){return p*(1.-k*p.yx*p.yx);}
void main(){
  float x=local.x, ax=abs(x);
  float s=inversesqrt(1.+strain*(1.46-1.38*x*x));
  float h=limits.y*s*(1.-.29*pow(max(0.,1.-x*x),3.)+.012*sin(11.*x+1.));
  float d=limits.z*s*(.854+.102*x*x);
  vec3 V=normalize(cameraPosition-point);
  vec2 uv=gl_FragCoord.xy*pixel;
  vec2 film=local.xy*vec2(14.,3.);
  float a=dot(film,vec2(1.37,2.56))+.37*clock;
  float b=dot(film,vec2(3.1,-2.5))-.29*clock;
  float ripple=sin(a)+.48*sin(b)+.21*cos(3.13*b+.56*sin(a));
  vec3 N=normalize(N0+vec3(.009*ripple,.015*sin(.44*clock+4.*film.y+.61*film.x)+.014*ripple,.004*cos(b)));
  float c=clamp(dot(N,V),.001,1.);
  const float ior=1.344;
  vec3 ray=refract(-V,N,1./ior);
  vec3 R=reflect(-V,N);
  vec2 slope=ray.yz/vec2(h,d), ob=vec2((point.y-dy)/h,point.z/d);
  float k=.57-.09*x*x;
  float travel=clamp(-2.*dot(ob,slope)/max(.00001,dot(slope,slope)),.3*d,2.1*d);
  // 뒷면과 만날 때까지 두 번 보정한다. 앞쪽 교점으로 돌아가지 않게 한다.
  for(int n=0;n<2;n++){
    vec2 e=ob+slope*travel;
    float error=dot(e,e)-k*e.x*e.x*e.y*e.y-1.;
    float rate=max(.42/d,2.*dot(gradientAt(e,k),slope));
    travel=clamp(travel-error/rate,.22*d,2.48*d);
  }
  vec2 exitAt=ob+slope*travel;
  vec3 exitN=normalize(vec3(N.x*.86,gradientAt(exitAt,k)*d/vec2(h,d)));
  float cosExit=clamp(dot(ray,exitN),0.,1.);
  float exitSq=1.-ior*ior*(1.-cosExit*cosExit);
  vec3 outRay=normalize(ior*ray+(sqrt(max(0.,exitSq))-ior*cosExit)*exitN);
  float internal=1.-smoothstep(-.025,.04,exitSq);
  vec3 mirrored=reflect(ray,exitN);
  vec3 key=studioEnv(R,.077+.013*ripple);
  vec3 rear=studioEnv(outRay,.139);
  vec3 bounced=studioEnv(mirrored,.102);
  vec3 eyeRay=mat3(viewMatrix)*ray;
  vec3 projected=(viewMatrix*vec4(point,1.)).xyz;
  vec2 bend=eyeRay.xy/max(.4,-eyeRay.z)+projected.xy/max(.1,-projected.z);
  vec2 offset=bend*px*pixel*min(.48*travel,1.12*d);
  offset*=smoothstep(vec2(0.),2.1*abs(offset)+pixel*4.,min(uv,1.-uv));
  vec2 st=uv+offset;
  float depth=behind(st);
  float soft=clamp(.26+depth*px*.009,.0,1.38);
  vec4 q=sampleNet(st,soft);
  float edge=smoothstep(.55,.99,abs(ob.x));
  float path=travel/(2.*d);
  float rim=1.-c;
  // 뒤편의 스튜디오 바닥과 집게 안쪽을 출사점에서 바라본다.
  vec3 exitP=point+ray*travel;
  float jawX=limits.x*(1.+strain)-.235*limits.y;
  float rearX=abs(exitP.x+outRay.x*max(.0,exitP.z+.83*limits.y)/max(.23,-outRay.z));
  float jaw=smoothstep(jawX-.024*limits.y,jawX+.026*limits.y,rearX);
  float shadow=smoothstep(.79,.991,ax);
  vec3 ground=uStudioGround*(.866+.095*outRay.y-.06*ax*ax);
  vec3 transmission=exp(-path*vec3(.166,.114,.099));
  float foot=smoothstep(.05,.94,abs(outRay.y));
  vec3 liquid=mix(ground,rear,.048+.082*night+.37*foot*foot);
  liquid=mix(liquid,vec3(.027,.062,.089)+.057*rear,jaw);
  liquid*=transmission*(1.-.39*shadow);
  liquid+=vec3(.026,.039,.047)*(.66+night)*path;
  float fBack=.022+.978*pow(1.-sqrt(max(0.,exitSq)),5.);
  float bounce=mix(fBack,1.,internal);
  liquid=mix(liquid,(.136*ground+.52*bounced)*transmission,bounce);
  // 곡면을 스쳐간 빛은 뒤쪽에서도 모인다. 전반사 구간에는 사슬이 뒤집혀 비친다.
  float caustic=bell((exitSq-.084)/.069)*(.62+.38*cos(9.*x+.33*clock));
  liquid+=vec3(.21,.24,.25)*caustic;
  float sh=texture(threads,st+pixel*px*vec2(-.031,.053)).a;
  liquid*=1.-.106*sh;
  vec3 color=toScreen(liquid);
  vec2 refl=offset*2.+(mat3(viewMatrix)*mirrored).xy*pixel*px*.76*d;
  vec4 echo=texture(threads,clamp(uv+refl,vec2(0.),vec2(1.)));
  color=mix(color,echo.rgb+color*(1.-echo.a),(.14*edge+.49*bounce)*(1.-jaw));
  float pass=1.-.12*edge-.12*rim;
  vec3 submerged=q.rgb*vec3(.88,.92,.94)+vec3(.042,.053,.052)*q.a;
  color=color*(1.-q.a*pass)+submerged*pass;
  float fresnel=.0216+.9784*pow(rim,5.);
  float hot=max(0.,key.g-.89);
  color=mix(color,toScreen(key),clamp(fresnel+.028*edge+.087*hot,0.,.97));
  float line=bell((N.y-.685-.032*sin(5.7*x+.41*clock))/.048);
  float glint=bell((N.y+.89)/.036);
  color=mix(color,vec3(.983,.994,1.),(.66*line+.56*glint)*(.49+.38*cos(4.25*x+.39*clock))*(1.-.7*shadow));
  frag=vec4(clamp(color,0.,1.),1.)*show;
}`;
const metalVertex=`
out vec3 p,n;
void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  n=normalMatrix*normal*mat3(viewMatrix);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const metalFragment=`
in vec3 p,n;
uniform int id;
uniform float show;
uniform vec3 tint;
out vec4 frag;
void main(){
  vec3 N=normalize(n);
  vec3 V=normalize(cameraPosition-p);
  float band=.5+.5*cos(3.*p.y+.5*sin(3.2*p.z)+.6*cos(2.*p.x));
  vec3 color=studioShade(id,p,N,V,tint,.193+.036*band,STUDIO_METAL);
  color+=.036*studioDiffuse(N)*tint;
  frag=vec4(pow(studioNeutral(color),vec3(1./2.2)),1.)*show;
}`;

export function makeOptics({T,ctx,scene,renderer,camera,target,materials,plane,blend,studio,models}){
  const common={
    threads:{value:target.texture},rangeMap:{value:target.depthTexture},
    clip:{value:new T.Vector2()},pixel:{value:new T.Vector2()},focal:{value:1},
    px:{value:1},night:{value:+ctx.dark},show:{value:1},clock:{value:0},
  };
  function object(geometry,uniforms,vertexShader,fragmentShader,order=0){
    const mat=new T.ShaderMaterial({...blend,glslVersion:T.GLSL3,uniforms,vertexShader,fragmentShader,depthTest:true,depthWrite:true});
    const mesh=new T.Mesh(geometry,mat);
    mesh.renderOrder=order;mesh.frustumCulled=false;
    scene.add(mesh);materials.push(mat);
    return mesh;
  }
  // tensile.bin의 턱은 본체 네 조각 뒤에 얇은 돌기 다섯 개가 별도 메시로 들어 있다.
  // 본체와 볼트는 유지하고, 화소보다 가늘어지는 돌기는 그리지 않는다.
  models.jaw.setDrawRange(0,4*2916);
  function clamp(id){
    const parts=[models.jaw,models.bolt,models.bolt].map((g,j)=>{
      const u={...studio.uniforms,id:{value:id+j},tint:{value:new T.Color(j?"#788D99":"#AFBFC7")},show:common.show};
      return object(g,u,metalVertex,studio.glsl+metalFragment,3);
    });
    return (cell,side)=>{
      parts.forEach((part,i)=>{
        part.visible=!!cell;
        if(!cell)return;
        const {stretch,H,L,y}=cell;
        const x=L*stretch*side;
        part.position.set(x+(i?side*H*.267:0),y+(i===0?0:i===1?-.71:.71)*H,i?.954*H:0);
        part.scale.set(H*side,H,H);
        if(i){
          part.rotation.x=Math.PI*.5;
          studio.sphere(id+i,...part.position.toArray(),.091*H,"#788D99","metal");
        }else studio.tube(id,[x,y-.82*H,0],[x,y+.82*H,0],.43*H,"#AFBFC7","metal");
      });
    };
  }
  const slabs=[0,1].map(i=>{
    const u={...common,...studio.uniforms,limits:{value:new T.Vector3()},dy:{value:0},strain:{value:0}};
    const obj=object(models.coupon,u,wetVertex,studio.glsl+wetFragment,1);
    const left=clamp(i*7+1),right=clamp(i*7+4);
    return (cell)=>{
      obj.visible=!!cell;
      left(cell,-1);right(cell,1);
      if(!cell)return;
      const {L,H,D,stretch,y}=cell;
      u.limits.value.set(L,H,D);
      u.dy.value=y;u.strain.value=stretch-1;
      studio.tube(i*7,[-L*stretch+.49*H,y,0],[L*stretch-.49*H,y,0],H*.83,"#C8F1F4","gel");
    };
  });
  const bounds=new T.Vector4();
  const plate=object(plane,{...common,bounds:{value:bounds},dof:{value:1}},
    "out vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,0.,1.);}",
    focusGLSL+`in vec2 uv0;
    uniform vec4 bounds;
    uniform float show,dof;
    out vec4 frag;
    void main(){
      vec2 edge=abs((uv0-bounds.xy)/bounds.zw);
      float windowed=1.-smoothstep(.86,1.065,max(edge.x,edge.y));
      if(windowed<.002)discard;
      float dep=behind(uv0);
      float w=min(3.5,abs(dep)*px*dof);
      vec4 col=sampleNet(uv0,w);
      float sh=.11*texture(threads,uv0+pixel*vec2(-1.9,3.3)).a;
      col+=vec4(.094,.18,.23,1.)*(1.-col.a)*sh;
      frag=col*show*windowed;
    }`,2);
  const size=new T.Vector2();
  return function update(out,t,alpha){
    renderer.getDrawingBufferSize(size);
    common.pixel.value.set(1/size.x,1/size.y);
    common.clip.value.set(camera.near,camera.far);
    common.focal.value=out.distance-out.focus;
    common.show.value=alpha;
    common.clock.value=t;
    common.px.value=out.px*size.x/ctx.W;
    const r=ctx.room;
    bounds.set(out.cx/ctx.W,1-out.cy/ctx.H,.5*r.w/ctx.W,.5*r.h/ctx.H);
    plate.visible=!out.cells.length&&!out.compare&&out.enter===undefined;
    plate.material.uniforms.dof.value=out.micelle===undefined?.023:.014;
    slabs.forEach((set,i)=>set(out.cells[i]));
    if(out.cells.length)studio.update(out.cells.length*7);
  };
}
