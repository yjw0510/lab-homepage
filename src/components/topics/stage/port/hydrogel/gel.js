/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/gel.js by integration/port-topics.mjs. Edit it there. */
import {mix,clamp,ease,between,move} from "./fibers.js";

// 표지에서 잰 2 nm 간격의 단면. 사슬과 겔은 같은 함수로 변형한다.
const waist=[.8085,.8199,.8545,.9129,.9968,1.1079,1.2469,1.3843,1.4925,1.5709,1.6186,1.6346,1.6376,1.6417,1.6459,1.6503,1.6546,1.659,1.6634,1.6678,1.6721];
function profile(x) {
  const c=Math.min(19.999,Math.abs(x)*.5), i=Math.floor(c), f=c-i;
  const a=waist[Math.abs(i-1)],b=waist[i],d=waist[i+1],e=waist[Math.min(20,i+2)];
  return b+.5*f*(d-a+f*(2*a-5*b+4*d-e+f*(3*b-a-3*d+e)));
}
const segments=168;
const vertex=`
uniform sampler2D shape;
uniform vec3 limits;
uniform float off,fillet,clock,strain;
out vec3 loc,eye,normalV,lit;
uniform int sampleId;
out vec2 depth;
vec4 cut(float x) {
  float s=clamp(.5+.5*x/limits.x,0.,1.)*${segments}.;
  int j=min(int(s),${segments-1});
  return mix(texelFetch(shape,ivec2(j,0),0),texelFetch(shape,ivec2(j+1,0),0),s-float(j));
}
void main(){
  // 직선 부분과 곡면을 분리해 시편의 비율을 바꿀 때도 모서리를 둥글게 유지한다.
  vec3 N=normalize(normal);
  vec3 core=(position-.28*N)/.72;
  vec3 p=core*(limits-fillet)+fillet*N;
  loc=p/limits;
  float x=p.x;
  vec4 sec=cut(x);
  // 압축된 단면의 앞뒷면이 살짝 부풀어 오른다. 표면의 작은 굴곡은 재료를 따라간다.
  vec2 h=1.-loc.xy*loc.xy;
  float a=1.+.15*h.x*h.y;
  float wave=.51*x+.4*p.y+.83*clock;
  float bump=.033*sin(wave)+.021*cos(.67*x-.8*p.y-.45*clock);
  vec3 pos=vec3(sec.x,p.y*sec.y+off,p.z*sec.y*a+sec.y*bump);
  float nz=N.z/a;
  vec2 slope=-.30*p.z*loc.xy*h.yx/limits.xy+
     .033*vec2(.51,.4)*cos(wave)-.021*vec2(.67,-.8)*sin(.67*x-.8*p.y-.45*clock);
  vec3 n=vec3((N.x-nz*slope.x-sec.w*(dot(N.yz,p.yz)/sec.y))/sec.z,(N.y-nz*slope.y)/sec.y,nz/sec.y);
  vec4 v=viewMatrix*vec4(pos,1.);
  normalV=mat3(viewMatrix)*n;
  lit=studioShade(sampleId,pos,normalize(n),normalize(cameraPosition-pos),vec3(.43,.78,.82),.072,STUDIO_GEL);
  eye=-v.xyz;
  depth=sec.y*limits.yz;
  gl_Position=projectionMatrix*v;
}`;
const fragment=`
precision highp float;
uniform sampler2D threads;
uniform vec3 limits;
uniform vec2 pixel;
uniform float show,night,clock,px,strain,fibers,macro;
in vec3 loc,eye,normalV,lit;
in vec2 depth;
out vec4 frag;
float bell(float x){return exp(-x*x);}
float sat(float x){return clamp(x,0.,1.);}
void main(){
  vec3 V=normalize(eye), N=normalize(normalV);
  float c=sat(dot(V,N)), x=loc.x, y=loc.y;
  vec3 R=reflect(-V,N), D=refract(-V,N,1./1.367);
  vec3 spec=studioEnv(R*mat3(viewMatrix),.072);
  vec3 through=studioEnv(D*mat3(viewMatrix),.31);
  vec3 surface=pow(studioNeutral(lit),vec3(.454545));
  float facing=smoothstep(.06,.86,c);
  float p=.5+.5*sin(5.24*x+.86*y+cos(3.*y+.41*clock)+.6*clock);
  vec3 viewRay=vec3(vec4(D,0.)*viewMatrix);
  vec3 toExit=(1.-sign(viewRay)*loc)*vec3(limits.x*strain,depth)/max(vec3(.002),abs(viewRay));
  float path=min(toExit.x,min(toExit.y,toExit.z));
  float thick=sat(path/(2.*depth.y));
  // 굴절한 광선의 길이로 물빛과 반대편에 모일 빛의 세기를 정한다.
  vec2 bend=(D.xy-V.xy*D.z/max(.1,V.z))*depth.y*px*pixel;
  vec2 uv=gl_FragCoord.xy*pixel;
  vec2 st=uv+bend*vec2(.24,.33)*(.30+.68*c);
  vec2 d=1.35*pixel;
  vec4 q=texture(threads,st);
  vec4 blur=(texture(threads,st+d)+texture(threads,st-d)+texture(threads,st+vec2(d.x,-d.y))+texture(threads,st-vec2(d.x,-d.y)))*.25;
  q=mix(q,blur,.056+.63*(1.-facing));
  vec3 deep=mix(vec3(.026,.285,.353),vec3(.053,.286,.335),night);
  vec3 sea=mix(vec3(.265,.646,.693),vec3(.106,.421,.483),night);
  vec3 glow=mix(vec3(.755,.948,.972),vec3(.32,.736,.811),night);
  float fall=1.-smoothstep(.42,1.,abs(y-.065));
  float shoulder=smoothstep(.65,1.,abs(x));
  float light=bell((y+.13+.15*cos(3.1*x-.66*clock))/.67)*(.63+.31*bell((x+.18)/.65));
  // 윗면을 거친 넓은 빛과 뒤쪽 곡면에서 되돌아온 가는 빛
  float source=bell((x+.1-.29*y)/.57)*bell((y-.16)/.66);
  float bounce=bell((y+.36-.15*sin(4.1*x+.52*clock))/.17)*bell((x+.22)/.68);
  float rim=1.-smoothstep(.16,.93,c);
  float dusk=sat(.46*rim+.25*shoulder+.56*(1.-fall)+.1*p);
  float trail=y+.56+.102*sin(4.3*x+clock*.59)+.104*x+.048*cos(8.8*x-.49*clock);
  float beam=bell((y+.34+x*.32-.085*sin(x*7.4-clock*.61))/.28)*bell((x-.32)/.67);
  float shade=bell((x+.76-.16*y)/.27)*(.5-.39*y);
  float thread=bell((trail+.11+.028*cos(17.*x))/.039)*(.45+.54*p);
  float shine=bell(trail/.16)*(.52+.33*p);
  float pool=bell((trail+.07)/.054)*(.12+.23*p)+.11*bell((trail-.19)/.11);
  vec3 tint=mix(sea,glow,sat(.13+.69*light+.51*shine-.12*p));
  tint=mix(tint,deep,sat(dusk+.52*shade+.19*bell((x-.91)/.11)));
  tint+=vec3(.27,.31,.29)*(pool+.64*beam+.47*thread);
  tint+=vec3(.28,.52,.53)*(.09+.27*night)*thick*(source+.49*bounce);
  float lights=smoothstep(.28,.91,abs(x))*p;
  tint=mix(tint,surface,.24+.19*rim);
  tint+=.09*through*thick;
  float a=sat(.43+.24*thick+.25*dusk-.067*night-.08*macro+.13*lights+.095*beam);
  vec3 col=tint*a;
  // 사슬 주변에 퍼지는 그림자와 겔 뒷면에서 돌아오는 빛
  float shadow=texture(threads,st+d*vec2(-1.4,2.3)).a*.21+blur.a*.12;
  col*=1.-shadow*fibers;
  q*=fibers*(.68+.32*facing);
  col=q.rgb+col*(1.-q.a);
  a+=q.a*(1.-a);
  float film=.026+.31*(1.-thick)+.31*rim+.13*(1.-fall);
  col=mix(col,mix(sea,deep,dusk),film);
  a+=film*(1.-a);
  // 공통 스튜디오의 넓은 광원과 옆빛. 가장자리에서는 굴절된 뒷면도 보인다.
  float fresnel=.024+.976*pow(1.-c,5.);
  float soft=dot(spec,vec3(.21,.72,.07));
  float caustic=bell((y-.68-.099*sin(5.6*x+.67*clock))/.063);
  float shineFront=sat(fresnel*.60+soft*(.074+.41*fresnel)+.135*caustic*lights+.16*pool+.08*beam);
  vec3 reflection=pow(studioNeutral(spec),vec3(.454545));
  col=mix(col,reflection,shineFront);
  a+=shineFront*(1.-a);
  frag=vec4(min(col,vec3(a)),a)*show;
}`;


export function makeGel({T,ctx,target,scene,materials,blend,renderer,models,studio}){
  const meshData=models.slab;
  const dims=new T.Vector2();
  function slab(id){
    const data=new Float32Array((segments+1)*4);
    const tex=new T.DataTexture(data,segments+1,1,T.RGBAFormat,T.FloatType);
    const u={
      ...studio.uniforms,sampleId:{value:id},threads:{value:target.texture},pixel:{value:new T.Vector2()},night:{value:+ctx.dark},
      shape:{value:tex},limits:{value:new T.Vector3()},macro:{value:0},fibers:{value:1},
      clock:{value:0},off:{value:0},px:{value:1},strain:{value:1},show:{value:0},fillet:{value:1}
    };
    const material=new T.ShaderMaterial({...blend,glslVersion:T.GLSL3,uniforms:u,vertexShader:studio.glsl+vertex,fragmentShader:studio.glsl+fragment});
    const mesh=new T.Mesh(meshData,material);
    mesh.frustumCulled=false;mesh.renderOrder=1;
    materials.push(tex,material);
    scene.add(mesh);
    let L, off;
    function setup({limits,alpha,t,px,lambda=1,release=null,y=0,focus=1,round=.54,neck=.46}){
      const macro=release!==null;
      L=limits[0]; off=y;
      mesh.visible=alpha>.001;
      u.limits.value.set(...limits);
      u.strain.value=macro?1-release*.208:lambda;
      u.clock.value=t;
      u.macro.value=+macro;
      u.off.value=y;
      u.show.value=alpha;
      u.fibers.value=focus;
      u.fillet.value=round*Math.min(...limits);
      renderer.getDrawingBufferSize(dims);
      u.pixel.value.set(1/dims.x,1/dims.y);
      u.px.value=px*dims.x/ctx.W;
      for(let i=0;i<=segments;i++){
        const s=2*i/segments-1,a=s*s,x=s*L;
        const ratio=macro?1-release*(.035+.325*(1-a)**2):lambda+neck*(lambda-1)*(1-3*a);
        const along=macro?1-release*(.035+.325*(1-2*a/3+a*a/5)):lambda+neck*(lambda-1)*(1-a);
        // 각 단면에서 국소 신장비와 단면적 배율의 곱은 1이다.
        data[4*i]=x*along;
        data[4*i+1]=(macro?profile(x):1)/Math.sqrt(ratio);
        data[4*i+2]=ratio;
      }
      for(let i=0;i<=segments;i++){
        const p=Math.max(0,i-1), q=Math.min(segments,i+1);
        data[4*i+3]=(data[4*q+1]-data[4*p+1])*segments/((q-p)*2*L);
      }
      tex.needsUpdate=true;
      const length=data[segments*4],radius=limits[1]*data[segments*2+1];
      const half=Math.max(0,length-radius);
      if(mesh.visible)studio.tube(id,[-half,y,0],[half,y,0],radius,"#BAE7EA","gel");
      return length;
    }
    function place(x,y,z,p=[0,0,0]) {
      const s=clamp(.5+.5*x/L)*segments, j=Math.min(segments-1,Math.floor(s)), f=s-j;
      const k=j*4, h=mix(data[k+1],data[k+5],f);
      p[0]=mix(data[k],data[k+4],f);p[1]=y*h+off;p[2]=z*h;
      return p;
    }
    return {mesh,setup,place};
  }
  const top=slab(0), low=slab(1);
  return {top,low,hide(){top.mesh.visible=low.mesh.visible=false;}};
}

export function coverModel(net,draw,C) {
  const {xyz,links,hero,points}=net, {sin,cos}=Math;
  const decode=(arr,i)=>{
    const x=arr[3*i]*.01, w=profile(x);
    return [x,arr[3*i+2]*.01/w,-arr[3*i+1]*.01/w];
  };
  const nodes=Array.from({length:links.length/3},(_,i)=>decode(links,i));
  const strands=Array.from({length:net.strands},(_,j)=>{
    const raw=Array.from({length:points},(_,i)=>decode(xyz,j*points+i));
    // 양 끝은 고정한다. 표지에서 간격이 넓은 좌표의 굽은 부분만 부드럽게 잇는다.
    const P=raw.map((p,i)=>i===0||i===points-1?p:
      between(p,between(raw[i-1],raw[i+1],.5),.33));
    const hot=hero.includes(j),c=hot?C.ink:C.blue;
    const knots=P.map(([x,y,z],k)=>{
      const a=k*Math.PI/(points-1),depth=ease(2.27,-1.3,z);
      return {x,y,z,a,envelope:sin(a),color:between(c,C.mist,.78*depth),alpha:1-.77*depth,
        dx:.29*sin(k),dy:.36*cos(k*2.1)};
    });
    return {knots,hot};
  });
  // 표지에서 이미 정한 굽이와 색을 보존하고, 움직이는 좌표만 갱신한다.
  const work=[[0,0,0],[0,0,0]], bump=[0,0,0];
  return function render(face,t,release,detail=1) {
    const {line,ball}=draw;
    for(let j=0;j<strands.length;j++){
      const {knots,hot}=strands[j];
      const seed=j*2.41+t*.53, amp=.095+(.296+.105*cos(2.4*j))*release;
      const bends=3.86+1.48*sin(2.57*j);
      const r=(hot?.207:.174)*detail;
      for(let k=0;k<points;k++){
        const {x,y,z,a,envelope,color,alpha,dx,dy}=knots[k], w=envelope*amp;
        const p=face.place(x+.38*w*sin(seed+4*a),y+w*(cos(bends*a+seed)+.19*sin(9*a-seed)),
          z+.67*w*sin(5*a-seed),work[k&1]);
        if(k){
          line(work[(k-1)&1],p,r*.88,color,alpha);
          bump[0]=p[0]+r*dx;bump[1]=p[1]+r*dy;bump[2]=p[2]+.02;
          ball(bump,r,color,alpha);
        }
      }
    }
    for(let i=0;i<nodes.length;i++){
      const p=face.place(...nodes[i]), back=ease(2.12,-2,nodes[i][2]);
      const color=between(C.link,C.mist,back*.62);
      for(let j=0;j<9;j++){
        const a=j*2.4+i;
        ball(move(p,.257*cos(a)+.038*(j-4)*sin(i),.12*(j-4),.175*sin(a)),.26*detail,color,1-back*.61);
      }
    }
  };
}


// 힘을 나타내는 두 쌍의 화살표는 가교점 또는 겔의 끝에서 바깥쪽을 향한다.
export function markers({T,scene,materials,ctx,blend,models,studio}) {
  const lathe=models.arrow;
  const arrows=Array.from({length:4},(_,index)=>{
    const u={...studio.uniforms,arrowId:{value:index+6},show:{value:0},tone:{value:new T.Vector3(...(ctx.dark?[.59,.81,.86]:[.085,.24,.32]))}};
    const material=new T.ShaderMaterial({...blend,glslVersion:T.GLSL3,uniforms:u,
      vertexShader:`out vec3 n,p;void main(){
        n=(normalMatrix*normal)*mat3(viewMatrix);
        p=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader:studio.glsl+`in vec3 n,p;uniform float show;uniform vec3 tone;uniform int arrowId;out vec4 frag;
        void main(){
          vec3 lit=studioShade(arrowId,p,normalize(n),normalize(cameraPosition-p),tone*tone,.48,STUDIO_POLYMER);
          frag=vec4(pow(studioNeutral(lit),vec3(.455)),1.)*show;
        }`});
    materials.push(material);
    const m=new T.Mesh(lathe,material);
    m.renderOrder=7; m.frustumCulled=false; scene.add(m);
    return m;
  });
  const up=new T.Vector3(0,1,0);
  function pair(id,half,y,len,thick,alpha,z=0) {
    for(let q=0;q<2;q++){
      const m=arrows[id*2+q], sign=q?1:-1;
      m.visible=alpha>.01&&len>.01;
      m.material.uniforms.show.value=alpha;
      m.position.set(half*sign,y,z);
      m.quaternion.setFromUnitVectors(up,new T.Vector3(sign,0,0));
      const r=Math.min(thick,len*.84);
      m.scale.set(r,len,r);
      if(m.visible)studio.tube(6+id*2+q,[half*sign,y,z],[(half+len)*sign,y,z],.24*r,"#20475A");
    }
  }
  return {pair,hide(){arrows.forEach(m=>m.visible=false);}};
}
