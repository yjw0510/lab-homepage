/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/liquid-field.js by integration/port-topics.mjs. Edit it there. */
// 앞의 분자를 빼고 물속을 촬영했다. 카메라와 굴절한 광선이 뒤에 있는
// 같은 물을 보도록 프레임의 좌표와 초점 거리를 함께 쓴다.
export const fieldGLSL=`
uniform sampler2D uOpening, uBefore, uAfter;
uniform vec4 uFrame, uTravel, uPrevious;
uniform vec3 uLens, uStop, uPaper;
vec2 crop(vec2 p,vec2 span){return .5+(p-.5)*span;}
// 멀리 초점을 옮길 때에는 한 밉맵 화소가 수십 화소에 걸친다.
// 네모난 격자가 보이지 않도록 조금 더 세밀한 층의 빛을 둥글게 모은다.
vec3 lensLight(sampler2D layer,vec2 uv,float level){
  #ifndef PULL_FOCUS
    return textureLod(layer,uv,level).rgb;
  #else
  if(level<=1.96)
    return textureLod(layer,uv,level).rgb;
  float amount=smoothstep(1.96,4.35,level);
  vec2 radius=.52*amount*exp2(level)/vec2(textureSize(layer,0));
  float lod=level-.69*amount;
  vec3 light=textureLod(layer,uv,lod).rgb*2.;
  vec2 d=vec2(.966,.259);
  for(int i=0;i<3;++i){
    light+=textureLod(layer,uv+radius*d,lod).rgb;
    light+=textureLod(layer,uv-radius*d,lod).rgb;
    d=mat2(.5,.866025,-.866025,.5)*d;
  }
  return light*.125;
  #endif
}
vec3 viewThrough(sampler2D layer,vec2 p,vec4 box,vec3 lens,float spread){
  vec2 st=crop(vec2(p.x,1.-(1.-p.y)*uFrame.w),box.xy)+box.zw;
  vec3 light;
  // 같은 배율로 따로 투영한다. 두 화면이 맞닿는 좁은 구간에서는
  // 광량만 이어 주며 경계에 있는 상을 옆으로 늘이지 않는다.
  if(lens.z>0.) {
    float h=1.-(1.-p.y)*uFrame.w;
    vec2 top=vec2(.259+(st.x-.5)*1.46,h*1.39-.528);
    vec2 bottom=vec2(.741+(st.x-.5)*1.46,h*1.39+.135);
    // 위쪽 시료가 암모니아일 때는 실제 분할선 아래에서 물이 보이기 시작한다.
    float split=lens.z<1. ? smoothstep(lens.z-.116,lens.z,h) : smoothstep(.45,.606,h);
    light=vec3(0.);
    if(split<1.)light=lensLight(layer,bottom,spread+lens.x);
    if(split>0.)light=mix(light,lensLight(layer,top,spread+lens.x),split);
  }else light=lensLight(layer,st,spread+lens.x);
  return light*mix(vec3(1.),vec3(.49,.613,.697),lens.y);
}
vec3 field(vec2 p,float spread){
  float pull=uFrame.z;
  vec3 c=vec3(0.);
  // 시선은 수소 결합망에 둔다. 가까운 물이 초점 밖으로 나가고
  // 먼 쪽의 물에 초점이 닿는 사이에만 두 빛을 잇는다.
  if(pull<.701){
    float blur=5.45*smoothstep(.04,.46,pull);
    c=lensLight(uOpening,crop(p,uFrame.xy),spread+blur);
    c*=mix(vec3(1.),vec3(.32,.423,.53),uPaper.y);
  }
  if(pull>.302){
    float blur=5.39*(1.-smoothstep(.53,.97,pull));
    vec3 col=viewThrough(uAfter,p,uTravel,uLens,spread+blur);
    if(uPaper.x<1.)col=mix(viewThrough(uBefore,p,uPrevious,uStop,spread+blur),col,uPaper.x);
    float table=smoothstep(.354,.712,(1.-p.y)*uFrame.w);
    vec3 paper=mix(vec3(.95,.941,.898),vec3(.088,.124,.155),uPaper.y);
    col=mix(col,paper,table*uPaper.z);
    c=mix(c,col,smoothstep(.302,.701,pull));
  }
  return c;
}
`;
export async function underwater(ctx,T,renderer,shared){
  const files=["start","near","wide","1","2",ctx.dark?"night":"wide"];
  const cache=new Map();
  const maps=renderer.isWebGLRenderer?await Promise.all(files.map(f=>{
    if(!cache.has(f))cache.set(f,new T.TextureLoader().loadAsync(ctx.base+"field-"+f+".webp").then(tex=>{
      tex.wrapS=tex.wrapT=T.MirroredRepeatWrapping;
      // 각 장면이 열리는 프레임에 사진 전송과 밉맵 생성이 몰리지 않게 한다.
      renderer.initTexture(tex);
      return tex;
    }));
    return cache.get(f);
  })):[];
  const frame=new T.Vector4(),travel=new T.Vector4(),last=new T.Vector4();
  const lens=new T.Vector3(),stop=new T.Vector3(),paper=new T.Vector3();
  Object.assign(shared,{uOpening:{value:maps[0]},uBefore:{value:maps[0]},uAfter:{value:maps[0]},
    uFrame:{value:frame},uTravel:{value:travel},uPrevious:{value:last},
    uLens:{value:lens},uStop:{value:stop},uPaper:{value:paper},uArrival:{value:0}});
  const {max,min,sin,cos}=Math;
  return {
    set(s,pull,slow,stepBack,carry,ease){
      const {W:w,H:h,room:r}=ctx,{at,t}=s;
      // 글상자 유무와 관계없이 같은 시야를 화면 맨 아래까지 채운다.
      const span=max(w,1.6*h), high=ctx.small?max(r.y+r.h*1.12,w*.465):max(1.51*h,w*.465);
      const open=at===0?pull:1;
      // 표지를 처음 열 때만 페이지 바탕에서 출발한다. 카메라가 물러나며
      // 시야 아래쪽에서 사라지는 빛을 감안해 먼 배경까지 천천히 드러낸다.
      // 세로로 길수록 처음에는 분자가 화면을 가득 채운다. 이때 카메라가
      // 물러나며 비는 자리에 맞춰 물속을 조금 늦게 드러낸다.
      const delay=ease(h/w,1.,2.1)*(ctx.dark?.59:.21);
      shared.uArrival.value=at===0 && !ctx.still ? ease(s.total,.32+delay,2.98) : 1;
      frame.set(w/span,h*1.6/span,open,h/high);
      // 피사체가 움직일 때 뒤쪽 물에는 작은 시차만 남긴다.
      function position(i,box,out){
        const time=s.total*.172;
        const split=i<2 && r.h>(ctx.small?.85:.93)*r.w;
        const pullIn=i===4?.135*slow*(1-stepBack):0;
        const cropX=[.978,.973,.914,.785,.96,.964][i]-pullIn;
        const cropY=[.975,.97,.708,.768,.969,.974][i]-pullIn;
        const drift=[0,0,-.031,.07,0,0][i];
        const dy=[0,0,.014,.094,0,0][i];
        // 세로로 두 시료를 나눠 볼 때 가장 넓은 시야와 시차를 더해도
        // 위아래 화면이 원본 사진의 중앙을 넘어가지 않는다.
        box.set(min(split?.302:1,w*.465/high*cropX),cropY,drift+.011*sin(time),dy+.009*cos(time*.77));
        const dist=[.65,.89,2.04,2.24,1.63*(1-stepBack),ctx.small?.17:1.16][i];
        const border=i===1 ? 1.-(r.y+r.h*.52)/high : 1;
        out.set(dist,ctx.dark&&i!==5?1:0,split?border:0);
        return maps[[3,4,0,2,1,5][i]];
      }
      const prev=s.prev??at;
      const progress=at===5&&carry?carry.progress:ease(t,0,1.45);
      shared.uAfter.value=position(at,travel,lens);
      shared.uBefore.value=position(prev,last,stop);
      paper.set(at===prev?1:progress,ctx.dark?1:0,ctx.small?(at===5?.675:.535):0);
      shared.uMargin.value.set((r.y+.646*r.h)/h,min(1,(r.y+r.h*1.133)/h),ctx.small?1-open:1);
    },
    dispose(){for(const tex of new Set(maps))tex.dispose();}
  };
}
