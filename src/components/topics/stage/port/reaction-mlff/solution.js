/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/solution.js by integration/port-topics.mjs. Edit it there. */
import {rotation,rotate,ease} from './motion.js';

// 용매 한 분자를 한 번에 그린다. 구의 앞면을 비교해 수소가 질소나 산소 뒤를 지날 때
// 가려지는 순서를 구하고, 착란원 안에 드는 표면의 빛을 합친다.
const vertex=`
in vec4 tile,box,detail;
in vec3 h1,h2,h3;
out vec2 lensPoint;
flat out vec4 film;
flat out vec3 a,b,c;
void main(){
  film=detail;
  lensPoint=box.xy+position.xy*box.zw;
  a=h1;b=h2;c=h3;
  gl_Position=vec4(2.*(tile.xy+position.xy*tile.zw)-1.,0.,1.);
}`;
const fragment=`
in vec2 lensPoint;
flat in vec4 film;
flat in vec3 a,b,c;

out vec4 frag;
void main(){
  float blur=film.x;
  bool water=film.z>.5;
  vec3 v[4];v[0]=vec3(0.);v[1]=a;v[2]=b;v[3]=c;
  float r[4];r[0]=.681;r[1]=.417;r[2]=.417;r[3]=.417;
  float edge=1.,front=-5.;
  vec3 normalSum=vec3(0.);
  float sum=0.,pigment=0.;
  int id=0;
  for(int i=0;i<4;i++){
    if(water&&i==3)break;
    vec2 delta=lensPoint-v[i].xy;
    float d2=dot(delta,delta);
    float z=sqrt(max(0.,r[i]*r[i]-d2));
    float d=sqrt(d2)-r[i];
    edge=min(edge,d);
    if(d>=blur)continue;
    float inside=1.-smoothstep(-blur,blur,d);
    float depth=v[i].z+z;
    float weight=inside*exp2((depth-1.)*min(13.,1.75/(blur+.04)));
    if(weight>front){front=weight;id=i;}
    normalSum+=weight*normalize(vec3(delta,z+blur*.56));
    sum+=weight;
    if(i==0)pigment=weight;
  }
  if(edge>=blur||sum<.000000001)discard;
  vec3 n=normalize(normalSum);
  float s=pigment/sum;
  float nv=clamp(n.z,0.,1.);
  vec3 R=reflect(vec3(0.,0.,-1.),n);
  vec3 tint=water?vec3(.397,.088,.071):vec3(.032,.208,.406);
  tint=mix(tint,vec3(.119,.281,.387),film.w);
  vec3 dye=mix(vec3(.79,.85,.88),tint,s);
  vec3 reflected=studioEnv(R,.089+blur*.56);
  vec3 env=studioDiffuse(n);
  float ao=1.;
  float flash=0.;
  if(blur<.32){
    vec3 p=v[id]+r[id]*n;
    for(int i=0;i<4;i++){
      if(i==id||(water&&i==3))continue;
      vec3 dist=v[i]-v[id];
      float len=length(dist);
      vec2 shade=studioPair(r[id],r[i],len,dot(n,dist)/len);
      ao*=1.-.86*shade.x;
      vec3 d=v[i]-p;
      float l=dot(d,R);
      float hit=1.-smoothstep(.68,1.24,length(d-R*l)/r[i]);
      flash+=hit*smoothstep(.0,.29,l);
    }
  }
  ao=mix(ao,1.,smoothstep(.135,.32,blur));
  flash*=1.-smoothstep(.135,.32,blur);
  float rim=pow(1.-nv,3.8);
  vec3 refraction=studioEnv(refract(vec3(0.,0.,-1.),n,.74),.14+blur*.52);
  vec3 body=dye*((.28+.29*(1.-s))*env+.43*refraction+.094)*ao;
  body+=vec3(.02,.063,.083)*smoothstep(.47,.98,-n.y);
  vec3 l=mix(body,reflected,.082+.48*rim)+vec3(.116,.214,.288)*flash;
  vec3 rgb=sRGBTransferOETF(vec4(studioNeutral(l),1.)).rgb;
  float cover=1.-smoothstep(-.76*blur,.76*blur,edge);
  frag=vec4(rgb*cover,cover);
}`;

// 매 프레임 물과 암모니아의 자세, 수소가 가리는 면과 반사광을 새로 계산한다.
// 초점이 크게 어긋난 분자는 그만큼 성기게 표본을 잡는다. 한 칸의 가장자리 두 화소는
// 비워 두어 확대해도 옆 칸의 색이 묻지 않는다. 화면의 해상도와 원자 위치는 유지한다.
function optics(sorted,small){
  const width=1024;
  let x=0,y=0,row=0;
  for(const entry of sorted.slice().sort((a,b)=>a.key[0]-b.key[0])){
    const n=(small?[24,36,96,64]:[32,48,136,88])[entry.key[0]];
    if(x+n>width){x=0;y+=row;row=0;}
    row=Math.max(row,n);
    entry.cell=[x+n/2,y+n/2,n];
    x+=n;
  }
  const height=Math.max(1,y+row);
  for(const entry of sorted){
    const [u,v,n]=entry.cell;
    entry.uv=[u/width,v/height,n/(2*width),n/(2*height)];
    entry.padding=n/(n-4);
  }
  return [width,height];
}

export function solution(ctx,{T,scene,camera,renderer},light,keys=[]){
  const config={value:new T.Vector4()},clock={value:0},fluid={value:0},opacity={value:0};
  const geometry=new T.InstancedBufferGeometry(),quad=new T.PlaneGeometry(2,2);
  geometry.setAttribute('position',quad.attributes.position);
  geometry.index=quad.index;
  function buffer(name,n){
    const a=new T.InstancedBufferAttribute(new Float32Array(n*keys.length),n).setUsage(T.DynamicDrawUsage);
    geometry.setAttribute(name,a);
    return a;
  }
  const center=buffer('center',4),detail=buffer('detail',4),hydrogen=[1,2,3].map(i=>buffer('h'+i,3));
  const tile=buffer('tile',4),box=buffer('box',4);
  const sorted=keys.map((key,i)=>({key,i})).sort((a,b)=>a.key[4]-b.key[4]);
  const [width,height]=optics(sorted,ctx.small);
  const layer=new T.WebGLRenderTarget(width,height,{depthBuffer:false,stencilBuffer:false});
  const stage=new T.Scene();
  const develop=new T.ShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,
    uniforms:light.uniforms,vertexShader:vertex,fragmentShader:light.glsl+fragment});
  const planes=new T.Mesh(geometry,develop);
  planes.frustumCulled=false;
  stage.add(planes);
  // 초점이 어긋났을 때 밝게 반사된 작은 점도 윤곽과 함께 퍼진다. 렌즈 안의 서로 다른
  // 지점을 지나오는 빛을 모은다. 범위를 분자 한 칸으로 제한해 이웃의 빛이 새지 않는다.
  const focus=layer.clone(),aperture=new T.Scene();
  const lens=new T.ShaderMaterial({glslVersion:T.GLSL3,depthTest:false,depthWrite:false,
    uniforms:{negative:{value:layer.texture}},vertexShader:`
      in vec4 tile,box,detail;
      out vec2 coord;
      flat out vec4 bounds;
      flat out vec2 radius;
      void main(){
        coord=tile.xy+tile.zw*position.xy;
        bounds=vec4(tile.xy-tile.zw,tile.xy+tile.zw);
        radius=tile.zw*.57*detail.x/box.zw;
        gl_Position=vec4(2.*coord-1.,0.,1.);
      }`,
    fragmentShader:`
      uniform sampler2D negative;
      in vec2 coord;
      flat in vec4 bounds;
      flat in vec2 radius;
      out vec4 frag;
      void main(){
        vec2 px=.55/vec2(textureSize(negative,0));
        vec4 sum=texture(negative,coord);
        vec2 d=vec2(1.,0.);
        for(int j=0;j<12;j++){
          d=mat2(-.737369,.675490,-.675490,-.737369)*d;
          vec2 q=coord+radius*d*sqrt((float(j)+.5)/12.);
          sum+=texture(negative,clamp(q,bounds.xy+px,bounds.zw-px));
        }
        frag=sum/13.;
      }`});
  const pupil=new T.Mesh(geometry,lens);
  pupil.frustumCulled=false;
  aperture.add(pupil);
  const material=new T.ShaderMaterial({glslVersion:T.GLSL3,transparent:true,depthWrite:false,premultipliedAlpha:true,
    uniforms:{image:{value:focus.texture}},vertexShader:`
      in vec4 tile,box,center,detail;
      out vec2 uvFilm;
      flat out float weight;
      void main(){
        uvFilm=tile.xy+position.xy*tile.zw;
        weight=detail.y;
        vec3 p=center.xyz+vec3((box.xy+position.xy*box.zw)*center.w,0.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      in vec2 uvFilm;
      flat in float weight;
      uniform sampler2D image;
      out vec4 frag;
      void main(){frag=weight*texture(image,uvFilm);}`});
  const mesh=new T.Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=-3;mesh.visible=false;scene.add(mesh);
  // 재생 막대를 건너뛸 때 공통 틀은 중간 시각의 좌표만 맞춘다. 실제로 화면을
  // 그리는 순간에 한 번만 용매의 반사와 초점을 계산한다.
  const previous=scene.onBeforeRender;
  function prepare(...args){
    previous.apply(this,args);
    if(!mesh.visible||!geometry.instanceCount)return;
    const target=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(layer);
      renderer.render(stage,camera);
      renderer.setRenderTarget(focus);
      renderer.render(aperture,camera);
    }finally{
      renderer.setRenderTarget(target);
    }
  }
  if(renderer)scene.onBeforeRender=prepare;
  return {
    uniforms:{config,clock,fluid,opacity},
    draw(s,items,labels){
      mesh.visible=!!s;
      if(!s){opacity.value=0;return;}
      const {room:{x:X,y:Y,w:W,h:H},t,water,op,land,graph}=s;
      config.value.set(X+W*.5,ctx.H-Y-H*.5,W,H);
      clock.value=t;fluid.value=+water;opacity.value=op;
      const small=ctx.small,scale=Math.min(W/(small?740:1360),H/(small?428:505),1.45);
      // 초점에 든 원자와 화학식 뒤에서는 먼 용매의 빛이 넓게 퍼진다.
      // 정지 화면으로 건너뛰어도 같은 깊이의 물 분자가 같은 자리에 온다.
      const busy=[];
      for(const molecule of items)for(const a of molecule.atoms){
        if(a.op>.02)busy.push(a.p[0],a.p[1],a.r,a.op);
      }
      const type=small?17:Math.min(25,ctx.W*.0154);
      const words=labels.map(l=>[l.x,l.y,type*.315*l.text.length,l.op]);
      let count=0;
      for(const {i,key,uv,padding} of sorted){
        const [j,u,v,size,d,a,b,c]=key;
        if(small&&j<3&&i%3===0)continue;
        const k=size*scale*(j===0?1.58:j===1?1.32:1);
        const x=X+u*W+k*(.55*Math.sin(.61*t+a)+.26*Math.cos(.98*t+b));
        const y=Y+v*H*(small?1:1.42)+k*(.43*Math.cos(.66*t+c)+.19*Math.sin(.81*t+a));
        const ox=(x-X)/W,oy=(y-Y)/(small?H:H*1.42);
        const z=d+31*Math.cos(.57*t+a);
        const side=ease(Math.abs(ox-.5),.25,.47);
        const top=1-ease(oy,.03,.48);
        let depth=[.305,.56,.99,.82][j];
        depth*=.59+.41*Math.max(side,top);
        depth*=1-.80*land*(1-side)*(1-.35*top);
        depth*=1-.84*graph*(small?ease(oy,.52,.78):ease(ox,.57,.72));
        if(small)depth*=1-ease((y+k*1.24-Y)/H,.78,1.03);
        depth*=op*(small?.78:1);
        if(water)depth*=1-.32*ease(t,14.8,19.6);
        if(depth<.004||x+2*k<0||x-2*k>ctx.W)continue;
        const oxygen=water||i%13===4;
        const q=oxygen?s.oh:s.nh;
        const m=rotation(a+.21*t,b+.26*Math.sin(.42*t+a),c-.14*t);
        let left=-.681,right=.681,up=.681,down=-.681;
        for(let h=0;h<3;h++){
          if(h===2&&oxygen)hydrogen[h].setXYZ(count,0,0,0);
          else{
            const [a,b,c]=rotate(m,q,h+1);
            hydrogen[h].setXYZ(count,a,b,c);
            left=Math.min(left,a-.417);right=Math.max(right,a+.417);
            down=Math.min(down,b-.417);up=Math.max(up,b+.417);
          }
        }
        let nearby=0;
        for(let n=0;n<busy.length;n+=4){
          const dx=busy[n]-x,dy=busy[n+1]-y,len=busy[n+2]+k*1.8;
          const r2=(dx*dx+dy*dy)/(len*len);
          if(r2<2.56)nearby=Math.max(nearby,busy[n+3]*(1-ease(r2,.23,2.56)));
        }
        for(const [tx,ty,r,f] of words){
          const dx=Math.max(0,Math.abs(tx-x)-r),dy=ty-y,radius=type*1.2+k*1.25;
          depth*=1-.93*f*(1-ease((dx*dx+dy*dy)/(radius*radius),.32,2.08));
        }
        const blur=[.48,.255,.084,.219][j]*(1+.125*Math.sin(.57*t+a))+.23*nearby;
        depth*=1-(j>=2?.65:.43)*nearby;
        if(depth<.004)continue;
        tile.setXYZW(count,...uv);
        box.setXYZW(count,(right+left)*.5,(up+down)*.5,
          (blur+(right-left)*.5)*padding,(blur+(up-down)*.5)*padding);
        center.setXYZW(count,x,ctx.H-y,z,k);
        detail.setXYZW(count,blur,depth,+oxygen,[.93,.75,.26,.67][j]);
        count++;
      }
      geometry.instanceCount=count;
      for(const a of [center,detail,box,tile,...hydrogen])a.needsUpdate=true;
    },
    compile(){
      const canvas=renderer.getRenderTarget();
      renderer.setRenderTarget(layer);
      const ready=Promise.all([renderer.compileAsync(stage,camera),renderer.compileAsync(aperture,camera)]);
      renderer.setRenderTarget(canvas);
      return ready;
    },
    dispose(){
      if(scene.onBeforeRender===prepare)scene.onBeforeRender=previous;
      scene.remove(mesh);stage.remove(planes);aperture.remove(pupil);
      develop.dispose();layer.dispose();lens.dispose();focus.dispose();material.dispose();geometry.dispose();
    }
  };
}
