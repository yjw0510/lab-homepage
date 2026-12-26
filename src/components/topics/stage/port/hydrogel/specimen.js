/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/specimen.js by integration/port-topics.mjs. Edit it there. */
import {surface,beads,table,axes,maps,lens,depth} from "./network-lit.js";
import {ease,mix} from "./fibers.js";

const network=`
in vec4 tone;
uniform sampler2D raw;
uniform float lowEdge;
vec4 getSite(int i){
  vec4 p=texelFetch(raw,ivec2(i%256,i/256),0);
  float a=smoothstep(0.,22.,abs(p.x));
  float front=3.12+3.19*a;
  float path=max(0.,front-p.z);
  // 젖은 앞면의 법선에 따라 달라지는 굴절. 모서리에서는 멀리 있는 가닥만 흐려진다.
  vec2 slope=vec2(.09*cos(.51*p.x+.38*p.y),.072*sin(.42*p.x-.84*p.y));
  vec2 shift=(slope+vec2(.066,.106)-p.xy/distanceToEye)*path*.24;
  p.xy+=shift;
  float wave=.031*travel;
  p.yz+=wave*vec2(sin(.91*p.x+.72*p.z+clock),cos(1.06*p.y-.79*p.x+clock*.88));
  vec3 at=pull(p.xyz);
  // 장력이 커질수록 중앙의 짧은 굽이가 펴진다.
  at.yz-=load*.39*vec2(sin(1.17*at.x+.52*at.y),sin(.86*at.x+.63*at.z));
  return vec4(cameraView(at),p.w*1.055);
}
void main(){
  vec4 site=getSite(gl_InstanceID);
  if(invisible(site.z)){gl_Position=vec4(2.,2.,2.,1.);return;}
  // 네 꼭짓점이 모두 화면 밖이면 두 이웃의 변형을 계산할 필요가 없다.
  vec4 clip=projectView(site.xyz);
  vec2 pad=1.14*site.w/halfField;
  if(abs(clip.x)>clip.w+pad.x||clip.y>clip.w+pad.y||clip.y<lowEdge*clip.w-pad.y){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec3 blue=mix(vec3(.104,.334,.573),vec3(.36,.74,.871),tone.x+.077);
  vec3 color=mix(blue,vec3(.984,.315,.13),tone.y);
  paint(site.xyz,getSite(int(tone.z)),getSite(int(tone.w)),site.w,color);
}`;
const filmVertex=surface+`
uniform mat3 original;
out vec2 film;
out vec3 q,position0;
void main(){
  vec3 rest=original*(position-vec3(-1.27,-.32,.27));
  film=.5+rest.xy/(vec2(62.4,39.)*(1.-rest.z/124.3375));
  position0=position;
  q=cameraView(pull(position));
  gl_Position=projectView(q);
}`;
const filmFragment=`
uniform sampler2D transmission;
uniform float travel,clock,load;
in vec2 film;
in vec3 q,position0;
out vec4 color;
void main(){
  vec2 coord=clamp(film,.001,.999);
  vec3 normal=normalize(cross(dFdx(q),dFdy(q)));
  float tilt=1.-abs(normal.z);
  vec4 water=texture(transmission,coord);
  float glint=pow(max(0.,dot(normal,normalize(vec3(.09+.03*cos(clock),.29,1.)))),36.);
  float fleck=smoothstep(.6,.96,sin(.518*position0.x+.6*position0.y-.61*clock));
  water.rgb+=travel*(glint*fleck*.089+tilt*tilt*.095);
  color=vec4(water.rgb*water.a,water.a);
}`;
const composite=lens+`
uniform sampler2D water,print;
uniform float printAlpha,cy,mask,displace,blur,travel,frameWidth,span;
void main(){
  vec2 relative=(tex-vec2(.5,cy))*size;
  float fade=1.-smoothstep(mask-.12*size.y,mask,size.y*(1.-tex.y));
  if(fade<.001)discard;
  vec2 crop=.5+relative/(frameWidth*vec2(1.,.625));
  vec4 cover=vec4(0.);
  if(printAlpha>.0){
    cover=textureLod(print,clamp(crop,0.,1.),max(blur,log2(2400./frameWidth)));
    cover.a*=1.-smoothstep(.485,.5,abs(crop.y-.5))*displace;
    cover.rgb*=cover.a;
  }
  if(printAlpha>.99999){
    pixel=cover*(fade*alpha);
    return;
  }
  vec2 p=vec2(tex.x,1.-(1.-tex.y)/span);
  vec4 sheet=textureLod(water,p,blur*.56);
  vec3 bath=sheet.rgb/max(.01,sheet.a);
  vec4 image=develop(p,bath,1.69*float(textureSize(sites,0).x)/2060.,6.);
  if(blur>.05)image=mix(image,aperture(p,blur),smoothstep(.05,2.,blur));
  float veil=.106*smoothstep(.33,.97,bath.g);
  vec4 live=vec4(mix(bath*(1.-image.a)+image.rgb,bath,veil)*sheet.a,sheet.a);
  pixel=mix(live,cover,printAlpha)*(alpha*fade);
}`;

// 11판의 수막은 751×316 정점 중 가로 세 칸, 둘레 네 칸마다 한 점을 저장했다.
function skin({T,materials},bytes) {
  const p=new Int16Array(bytes),faces=[];
  for(let i=0;i<250;i++)for(let j=0;j<79;j++){
    const a=i*79+j,b=i*79+(j+1)%79;
    faces.push(a,b,a+79,b,b+79,a+79);
  }
  const mesh=new T.BufferGeometry();
  mesh.setAttribute('position',new T.BufferAttribute(Float32Array.from(p,x=>x/800),3));
  mesh.setIndex(faces);
  materials.push(mesh);
  return mesh;
}

async function raster({T,ctx,materials},name) {
  const bytes=await ctx.bytes(name);
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/webp'}));
  try{
    const map=await new T.TextureLoader().loadAsync(url);
    materials.push(map);
    return map;
  }finally{URL.revokeObjectURL(url);}
}

export async function specimen(env) {
  const {ctx,T,renderer,camera,materials}=env;
  // 처음 한 번만 내려받고 표지의 화소를 그대로 이어 쓴다.
  // 표지가 없는 촬영에서는 미리보기용 사진을 같은 자리에 놓는다.
  const image=ctx.canvas.parentElement?.querySelector(".cover");
  let legacy=0;
  async function coverTexture(){
    if(image){
      try{
        await image.decode();
        const map=new T.Texture(image);
        map.needsUpdate=true;
        legacy=+(image.naturalWidth!==2400||image.src.endsWith('/cover.avif'));
        materials.push(map);
        return map;
      }catch{ /* 표지 파일이 없으면 시편과 함께 배포한 사진을 쓴다. */ }
    }
    return raster(env,'neck-12.webp');
  }
  const [cloud,membrane,transmission,entry]=await Promise.all([
    ctx.bytes('network-wide.bin'),ctx.bytes('skin-11.bin'),raster(env,'water-wide.webp'),coverTexture()]);
  const a=new Int16Array(cloud),n=a.length/8,centres=new Float32Array(4*n),tone=new Float32Array(4*n);
  for(let i=0;i<n;i++){
    const j=8*i;
    centres.set([a[j]/800,a[j+1]/800,a[j+2]/800,a[j+3]*.0001],4*i);
    tone.set([a[j+4]*.0001,a[j+5],a[j+6],a[j+7]],4*i);
  }
  const wet=new T.Scene();
  const plate=new T.WebGLRenderTarget(2,2,{minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true});
  materials.push(plate);
  const tilt=11.5*Math.PI/180,rest=axes(T,.066,.106,tilt);
  const u={raw:table(env,centres),lowEdge:{value:-1},viewAxes:{value:rest},original:{value:rest},transmission:{value:transmission},
    pivot:{value:new T.Vector3()},distanceToEye:{value:124.3375},halfField:{value:new T.Vector2()},
    water:{value:plate.texture},print:{value:entry},span:{value:1},focusSpan:{value:1.05},printAlpha:{value:0},load:{value:0},cy:{value:.5},
    clock:{value:0},mask:{value:0},displace:{value:0},travel:{value:0},blur:{value:0},frameWidth:{value:1},focal:{value:0}};
  const {world,screen,expose,resize,nodes}=maps(env,u);
  const mat=new T.ShaderMaterial({glslVersion:T.GLSL3,uniforms:u,side:T.DoubleSide,vertexShader:filmVertex,fragmentShader:filmFragment});
  const shell=new T.Mesh(skin(env,membrane),mat);
  materials.push(mat);
  shell.frustumCulled=false;
  wet.add(shell);
  beads(env,world,n,network,u,{tone});
  const plane=screen(composite);
  let primed=false;
  // 표지가 덮인 동안 수막까지 그려 텍스처 업로드가 인계 시각에 몰리지 않게 한다.
  renderer.initTexture(transmission);
  renderer.initTexture(entry);
  return {
    hide(){plane.visible=false;},
    resize(){
      resize();
      plate.setSize(Math.round(nodes.width*.76),Math.round(nodes.height*.76));
    },
    frame(s,alpha){
      const {room,small,W,H}=ctx;
      const {t,at}=s,graph=at===2;
      const count=graph?Math.min(4,Math.max(0,1+Math.floor((t-2.08)/3.13))):0;
      let load=0;
      if(graph){
        for(let j=0;j<4;++j){
          const x=t-3.13*j;
          load+=[.158,.119,.067,.047][j]*ease(.16,2.06,x)*(1-ease(2.19,3.27,x));
        }
      }else load=.172*s.knob;
      const opening=s.intro?ease(1.02,3.39,t):1;
      const active=s.intro?ease(2.22,3.99,t):1;
      const live=s.intro?ease(1.39,2.22,t):1;
      const push=graph?ease(11.66,14,t):ease(8.95,12,t);
      const pose=graph?1:0;
      const stop=room.y+room.h+(small?5:9);
      const cy=mix(.5*H,(stop-18)*.5,opening);
      const width=Math.max(W,H*1.6);
      const view=small?Math.min(42,Math.max(14.7,W/(stop*.048))):Math.min(53,Math.max(37,W/(stop*.055)));
      const crop=view*(graph?(small?1.015:1.04):1)-.41*Math.sin(t*.58);
      // 세로 화면에서도 표지 인계가 끝날 때까지 좌우 화각을 유지한다.
      const zoom=s.intro?ease(2.2,4.51,t):1;
      const field=mix(42.63*W/width,crop*(1-.465*push),zoom);
      const px=W/field;
      const roll=tilt+active*(-.088-.037*pose+.064*Math.sin(t*.49));
      u.viewAxes.value=axes(T,.066+active*(.105*Math.sin(t*.56)-.025),.106+active*.067*Math.cos(t*.61),roll);
      u.load.value=load;
      u.clock.value=t;
      u.travel.value=active;
      u.cy.value=1-cy/H;
      u.printAlpha.value=1-live;
      u.displace.value=opening;
      u.frameWidth.value=42.63*px;
      const span=mix(1,depth(ctx),opening);
      u.span.value=span;
      u.offY.value=1-2*cy/(H*span);
      u.halfField.value.set(field*.5,.5*span*H/px);
      u.mask.value=mix(H*1.12,stop,opening);
      u.visibleHeight.value=Math.min(1,u.mask.value/H);
      const extent=Math.min(1,(u.mask.value+24)/(span*H));
      u.lowEdge.value=1-2*extent;
      u.blur.value=(2.13+legacy*3.65)*Math.sin(Math.PI*live);
      u.pivot.value.set(-1.27+active*((graph?1.24:-2.48)+1.54*Math.sin(.52*t))*(1-push),
        -.32+.31*active*Math.sin(.68*t),.27);
      u.focal.value=2.22+.13*active*Math.sin(.44*t);
      plane.visible=true;
      if(live>0||!primed){
        primed=true;
        const prev=renderer.getRenderTarget();
        const keep=Math.ceil(plate.height*extent);
        plate.scissorTest=keep<plate.height;
        plate.scissor.set(0,plate.height-keep,plate.width,keep);
        renderer.setRenderTarget(plate);renderer.render(wet,camera);
        renderer.setRenderTarget(prev);
        expose(alpha,extent);
      }
      return {cx:W/2,cy,labels:[],count,px,fit:0};
    }
  };
}
