/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/micelle.js by integration/port-topics.mjs. Edit it there. */
import {strands} from "./corona.js";
import {axes,lens,maps,table,depth} from "./network-lit.js";
import {ease,mix} from "./fibers.js";

// 13판의 시료마다 사슬 78개, 가닥마다 말단 일곱 마디씩과 가운데 스물세 마디가 있다.
// 앞쪽 두 미셀 사이에서 먼저 말단이 옮겨 가고 나머지 다리는 다른 깊이에서 뒤따른다.
const vertex=`
uniform sampler2D path;
uniform int stride,total;
uniform float stack,centre,cell,centreY,field,unfold;
vec4 pointAt(int index,int row){
  return texelFetch(path,ivec2(index%256,index/256+stride*row),0);
}
vec3 unroll(vec4 point){
  vec3 spread=point.xyz;
  spread.y+=.114*sin(clock*1.4+1.06*spread.x)+.074*cos(2.32*spread.x+.54*clock)
       +.12*sin(1.31*spread.x-.36*clock);
  spread.z+=.16*cos(clock*.74-1.35*spread.x);
  return spread;
}
vec4 readSite(int id,bool block){
  vec4 sample0=pointAt(id,4);
  // 도입에서는 서열 한 쌍만 그린다. 아직 쓰지 않는 미셀 좌표 네 벌을 읽지 않는다.
  if(unfold==0.)return vec4(cameraView(unroll(sample0)),.040);
  vec4 start=pointAt(id,0),end=pointAt(id,1),together=pointAt(id,2);
  vec4 midway=pointAt(id,3);
  vec3 p=start.xyz;
  float i=sample0.w;
  float k=smoothstep(end.w,end.w+3.18,clock);
  float first=smoothstep(8.32,13.45,clock);
  float last=smoothstep(13.05,16.93,clock);
  if(block){
    // 한 가닥의 끝만 이웃으로 옮긴다. 다른 말단은 원래 코어에 남는다.
    p=mix(p,end.xyz,k);
    float f=float(id%37)/36.;
    p.z+=.28*sin(k*3.14159)*smoothstep(.21,.92,f);
  } else {
    p=mix(mix(p,midway.xyz,first),together.xyz,last);
  }
  p+=vec3(.064*cos(i*1.53+clock*.74),.073*sin(i*3.12+clock*.53),.07*cos(i+clock*.51));
  p+=.019*sin(p.yzx*2.3+clock*.83);
  // 코어 안의 말단과 물에 닿는 사슬을 다른 굵기로 표현한다.
  bool outer=(id%37)>=7&&(id%37)<30;
  float bridge=block&&end.w<19.?k:0.;
  float r=start.w*(outer?(.356+.093*bridge):.443);
  if(id<37){
    vec3 spread=unroll(sample0);
    p=mix(spread,p,unfold);
    r=mix(.040,r,unfold);
  }else{
    float grow=smoothstep(2.93+.119*i,4.86+.103*i,clock);
    // 멀리서 다가오는 가닥도 처음부터 굵기를 유지한다.
    p.z-=2.3*(1.-grow);
  }
  return vec4(cameraView(p),r);
}
void main(){
  int id=gl_InstanceID%total;
  int copy=gl_InstanceID/total;
  bool adjacent=copy>1;
  if(adjacent&&clock<10.7){gl_Position=vec4(2.,2.,2.,1.);return;}
  bool block=gl_InstanceID<total;
  float sign0=block?-1.:1.;
  if(adjacent){
    float group=pointAt(id,4).w;
    if((copy==2&&(group==2.||group==0.))||(copy==3&&(group==3.||group==1.))){
      gl_Position=vec4(2.,2.,2.,1.);return;
    }
  }
  vec4 p=readSite(id,block);
  float refocus=block?0.:.34*smoothstep(8.32,16.9,clock);
  if(!adjacent&&invisible(p.z+refocus)){gl_Position=vec4(2.,2.,2.,1.);return;}
  int index=id%37;
  vec4 a=readSite(id+(index==0?0:-1),block);
  vec4 b=readSite(id+(index==36?0:1),block);
  if(adjacent){
    // 무작위 서열의 농도가 더 높아지면 시야 양쪽의 융합체도 같은 상으로 이어진다.
    // 각 이웃의 안쪽 절반을 쓴다. 먼 배경에서 다가온 두 영역을 따로 회전한다.
    float side=copy==2?-1.:1.;
    float advance=smoothstep(10.7,17.26,clock+.19*side);
    float angle=side<0.?-.154:.326;
    mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    vec3 offset=vec3(side*mix(7.13,3.55,advance),side*mix(1.15,-.79,advance),mix(-3.29,-.27,advance));
    p.xy=spin*p.xy;a.xy=spin*a.xy;b.xy=spin*b.xy;
    p.xyz+=offset;a.xyz+=offset;b.xyz+=offset;
    if(invisible(p.z+refocus)){gl_Position=vec4(2.,2.,2.,1.);return;}
  }
  float type=block?pointAt(id,2).w:pointAt(id,3).w;
  vec3 c=type>1.5?vec3(.103,.411,.709):type>.5?vec3(1.,.553,.163):vec3(.913,.259,.113);
  if(type>.5&&type<1.5)c.g+=.19*(1.-unfold)-.066*unfold;
  if(type>1.5)c*=.91+.097*cos(float(id)*.649);
  if(!block&&type>1.5)c+=vec3(.027,.057,.052)*smoothstep(8.32,15.9,clock);
  vec2 rel=abs(p.xy)/(field*.5);
  float within=stack>.5?rel.y*cell:rel.x;
  // 가장자리 전체를 한꺼번에 가린다. 마디의 반지름을 하나씩 줄이면 사슬이 끊겨 보인다.
  float entry=1.-smoothstep(.985,1.02,within);
  if(entry<=.001){gl_Position=vec4(2.,2.,2.,1.);return;}
  paint(p.xyz,a,b,p.w,type>1.5?p.w*.742:p.w*.58,c);
  if(id>=37&&clock<5.5){
    float index0=pointAt(id,4).w;
    weight=smoothstep(2.93+.119*index0,4.86+.103*index0,clock);
  }
  // 무작위형에서는 융합하는 두 코어로 초점을 옮긴다.
  opticalDepth=p.z+refocus;
  seed=float(id)+float(copy)*167.;
  weight*=entry;
  // 시료가 투시 때문에 옆 칸으로 넘어가지 않도록 각 시료의 광축을 중심에 둔다.
  vec2 offset=vec2(centre*(1.-stack),-centreY*stack)*sign0;
  gl_Position.xy+=offset*gl_Position.w;

}`;
const develop=lens+`
uniform float stack,cy,h,unfold,spreadY,deep,cut;
uniform sampler2D bathGrain;
void main(){
  vec2 q=vec2(tex.x-.5,(tex.y-cy)/h);
  float fade=max(deep,1.-smoothstep(.39,.56,-q.y));
  if(fade<.001)discard;
  vec2 f=vec2(q.x,q.y*1.3);
  vec3 m=texture(bathGrain,f*.051+vec2(.00073,.00043)*clock).rgb-.5;
  vec3 n=texture(bathGrain,.104*f+.003*m.xy).rgb-.5;
  // 좁은 화면에서도 두 시료가 받는 빛의 높이를 맞춘다.
  float elevation=mix(q.y,2.*q.y-.485*(2.*smoothstep(-.091,.091,q.y)-1.),stack);
  float lum=.55+.65*elevation+.26*m.y+.082*n.b+.129*sin(f.x*13.+.83*f.y+clock*.23+m.z);
  vec3 low=mix(vec3(.377,.585,.693),vec3(.117,.225,.318),night);
  vec3 high=mix(vec3(.929,.981,.993),vec3(.702,.871,.945),night);
  vec3 bath=mix(low,high,smoothstep(-.19,1.16,lum));
  // 물속에서 초점 뒤로 물러난 미셀. 같은 시료의 산란광이 두 깊이에서 돌아온다.
  vec2 uv=vec2(tex.x,1.-(1.-tex.y)/cut);
  vec2 delta=.028*m.xy+vec2(.19+.021*sin(clock*.4),.148-.024*cos(clock*.31));
  vec2 a=abs(fract((uv+delta)*.5)*2.-1.);
  vec2 b=abs(fract((uv-delta+vec2(.38,.27))*.5)*2.-1.);
  if(unfold>0.){
    vec4 shadow=textureLod(sites,a,5.57)+textureLod(rear,a,4.62)+
               .63*(textureLod(sites,b,5.25)+textureLod(rear,b,4.16));
    bath+=.26*unfold*(shadow.rgb-bath*shadow.a);
  }
  float contrast=mix(.68,1.04,unfold);
  // 두 가닥만 보이는 동안 배경까지 초점 필터를 적용하지 않는다.
  float y=abs(q.y);
  float gap=mix(y,abs(y-.2425),stack);
  vec4 front=vec4(0.);
  if(unfold>0.||gap<spreadY){
    front=develop(uv,bath,contrast,3.2);
    // 코어 뒤의 고리는 물속에서 흐려진다. 전경의 한 가닥은 원래 해상도에 가깝게 남긴다.
    vec4 sharp=textureLod(sites,uv,.025);
    front=mix(front,sharp,.51*sharp.a);
  }
  front*=mix(1.,smoothstep(.0,.05,uv.y),deep);
  vec3 image=front.rgb+bath*(1.-front.a);
  float seam=mix(abs(q.x),abs(q.y),stack);
  float film=(.58+.42*smoothstep(.005,.106,seam))*(.91+.09*smoothstep(.01,.16,abs(q.x)));
  float edge=smoothstep(.0,.064,seam);
  image=mix(bath,image,edge);
  pixel=vec4(image,1.)*(alpha*fade*mix(film,1.,front.a*edge));
}`;

// 말단의 위치와 서열은 보존한다. PEG가 물로 향할 때의 둥근 궤적을
// 세 시점에서 각각 다듬은 뒤 GPU에서 시간에 따라 보간한다.
export function shapeCorona(rows,total){
  const original=rows.slice();
  const smoothed=rows.slice();
  // 가닥마다 따로 다듬는다. 한쪽의 끝에서 다음 가닥으로 이어지지 않는다.
  for(let pass=0;pass<10;pass++){
    for(let row=0;row<4;row++)for(let i=0;i<total;i++){
      const j=i%37,index=(row*total+i)*4;
      if(j<7||j>=30)continue;
      for(let k=index;k<index+3;k++){
        smoothed[k]=.25*(rows[k-4]+2*rows[k]+rows[k+4]);
      }
    }
    rows.set(smoothed);
  }
  for(let row=0;row<5;row++)for(let i=0;i<total;i++){
    const j=i%37,index=(row*total+i)*4;
    if(row===4){
      const x=original[index];
      rows[index+1]=.56*Math.sin(1.87*x+.64)+.11*Math.sin(3.25*x-.7);
      rows[index+2]=.28*Math.cos(1.59*x-.7);
      continue;
    }
    if(j<7||j>=30)continue;
    const t=(j-6)/24;
    const envelope=Math.sin(Math.PI*t);
    const rank=Math.floor(i/37);
    if(row===1&&rows[(total+i)*4+3]<19)continue;
    const group=original[(4*total+i)*4+3];
    const anchor=index-4*(j-6);
    const bend=.068*envelope*Math.sin(t*6.283+rank*3.72);
    const x=rows[index]-.5*(rows[anchor]+rows[anchor+96]);
    const y=rows[index+1]-.5*(rows[anchor+1]+rows[anchor+97]);
    const l=.24+Math.hypot(x,y);
    rows[index]+=(x*.15*envelope-y*bend)/l;
    rows[index+1]+=(y*.15*envelope+x*bend)/l;
    if(row===2||row===3){
      // 융합한 코어 둘레로 코로나를 옮긴다. 두 말단은 양쪽 모두 원래 궤적을 따른다.
      const shift=row===3?([1,3,4].includes(group)?.91:-.91):0;
      const u=rows[index]-shift,v=rows[index+1];
      const d=Math.hypot(u*.66,v);
      const spread=(row===3?.206:.272)*envelope/(.57+d);
      rows[index]+=spread*u*.62;
      rows[index+1]+=spread*v;
      const inner=1-ease(.48,1.35,d);
      const rear=.5+.5*Math.sin(4.19*rank);
      // 겹치는 부분은 앞뒤로 갈라져 보이도록 코어 뒤편의 물로도 휘어진다.
      rows[index+2]-=Math.sin(Math.PI*t)**.72*(.06+.72*inner+.36*rear);
      const turn=(row===2?.36:.2)*envelope;
      rows[index+1]+=turn*Math.tanh(2.6*v);
      rows[index]+=.22*turn*Math.sin(2.31*rank+Math.PI*t);
    }
  }
  // 카메라 쪽으로 접힌 고리가 한 점으로 뾰족하게 몰리지 않도록
  // 두 말단 사이에서 바깥으로 나온 방향과 그에 수직인 방향을 각각 정한다.
  for(let row=0;row<4;row++)for(let start=0;start<total;start+=37){
    const i=4*(row*total+start+6);
    const r=rows.subarray(i,i+100);
    if(row===1&&r[3]<19)continue;
    const dx=r[96]-r[0],dy=r[97]-r[1];
    let x=0,y=0,z=0;
    for(let j=7;j<=17;j++){
      x+=r[4*j];y+=r[4*j+1];z+=r[4*j+2];
    }
    x=1.3*(x/11-.5*(r[0]+r[96]));
    y=1.3*(y/11-.5*(r[1]+r[97]));
    z=1.3*(z/11-.5*(r[2]+r[98]));
    const mag=Math.max(.001,Math.hypot(x,y));
    const nx=-y/mag,ny=x/mag;
    const across=nx*dx+ny*dy;
    const roll=Math.sin(start*1.146+.63);
    const radius=(across<0?1:-1)*(.148+.196*Math.max(0,1-Math.abs(across)))*(1+.21*roll);
    const drift=.14*Math.sin(start*1.259);
    for(let j=1;j<24;j++){
      const t=j/24,k=4*j;
      const side=Math.sin(2*Math.PI*t);
      const arc=Math.sin(Math.PI*t)*(1+.185*roll*side);
      const u=side*radius+drift*arc*arc;
      r[k]=mix(r[k],r[0]+t*dx+x*arc+nx*u,.68);
      r[k+1]=mix(r[k+1],r[1]+t*dy+y*arc+ny*u,.68);
      r[k+2]=mix(r[k+2],mix(r[2],r[98],t)+z*arc+.15*side,.47);
    }
  }
  // 접촉점 사이에서만 균등한 호 길이로 표본을 다시 놓는다.
  const lengths=new Float32Array(25);
  for(let row=0;row<4;row++)for(let i=0;i<total;i+=37){
    const base=4*(row*total+i+6);
    const path=rows.subarray(base,base+100);
    for(let j=1;j<25;j++){
      const l=4*j;
      lengths[j]=lengths[j-1]+Math.hypot(path[l]-path[l-4],path[l+1]-path[l-3],path[l+2]-path[l-2]);
    }
    for(let j=1,l=1;j<24;j++){
      const d=lengths[24]*j/24;
      while(l<24&&lengths[l]<d)l++;
      const t=(d-lengths[l-1])/Math.max(.00001,lengths[l]-lengths[l-1]);
      for(let k=0;k<3;k++)smoothed[base+4*j+k]=mix(path[4*l-4+k],path[4*l+k],t);
    }
    for(let j=1;j<24;j++)for(let k=0;k<3;k++)path[4*j+k]=smoothed[base+4*j+k];
    for(let pass=0;pass<4;pass++){
      for(let j=1;j<24;j++)for(let k=4*j;k<4*j+3;k++)
        smoothed[base+k]=.25*(path[k-4]+2*path[k]+path[k+4]);
      for(let j=1;j<24;j++)for(let k=0;k<3;k++)path[4*j+k]=smoothed[base+4*j+k];
    }
  }
}

export async function micelles(env) {
  const {T,ctx,materials}=env;
  const data=new Int16Array(await ctx.bytes('micelles-13.bin'));
  const total=data.length/20;
  const rows=new Float32Array(data.length);
  for(let i=0;i<total;++i)for(let k=0;k<20;++k){
    rows[(k>>2)*total*4+i*4+(k%4)]=data[i*20+k]*.001;
  }
  shapeCorona(rows,total);
  const pixels=new Uint8Array(128*128*4);
  let rand=3051;
  for(let i=0;i<pixels.length;i++){
    rand=(Math.imul(1664525,rand)+1013904223)>>>0;pixels[i]=rand>>>24;
  }
  const noise=new T.DataTexture(pixels,128,128);
  noise.minFilter=noise.magFilter=T.LinearFilter;
  noise.wrapS=noise.wrapT=T.RepeatWrapping;
  noise.needsUpdate=true;
  materials.push(noise);
  const u={path:table(env,rows,5),total:{value:total},stride:{value:Math.ceil(total/256)},focal:{value:0},
    viewAxes:{value:axes(T,0,0,0)},halfField:{value:new T.Vector2()},distanceToEye:{value:38},
    pivot:{value:new T.Vector3()},load:{value:0},travel:{value:0},clock:{value:0},focusSpan:{value:.746},
    stack:{value:0},centre:{value:0},centreY:{value:0},cell:{value:0},field:{value:0},
    unfold:{value:0},spreadY:{value:0},deep:{value:0},cut:{value:.70},cy:{value:0},h:{value:0},bathGrain:{value:noise}};
  const {world,screen,expose,resize}=maps(env,u);
  const domains=strands(env,world,total*4,vertex,u);
  const plane=screen(develop);
  return {
    hide(){plane.visible=false;},resize,
    frame(t,alpha){
      const {room,small,W,H}=ctx;
      const h=room.y+room.h+3;
      const stack=small&&W/h<1.52;
      const pull=ease(7.79,12.56,t);
      // 짧은 세로 화면에서는 아래쪽 미셀과 농도 표시 사이에 여백을 남긴다.
      const lift=stack?pull*(12-8*ease(274,423,h)):0;
      const rowHeight=stack?h*.485-lift:h;
      const width=stack?W:W*.5;
      const cell=width/rowHeight;
      const unfold=ease(2.83,5.12,t);
      const extent=mix(Math.max(6.25,2.31*cell),Math.max(6.52,3.77*cell),unfold);
      const field=mix(extent,Math.max(9.55,5.75*cell),pull)*(1-.029*Math.sin(.62*t));
      const px=width/field;
      const cy=h*.463-.5*lift;
      const cut=depth(ctx);
      u.cut.value=cut;u.deep.value=+!small;
      u.visibleHeight.value=small?Math.min(1,(cy+.56*h+2)/H):1;
      // 처음 펼쳐 둔 사슬은 화면을 돌려도 중심에서 세로로 1.3 단위 안에 있다.
      // 초점 밖으로 번지는 빛까지 포함해 위아래로 18픽셀의 여유를 둔다.
      u.spreadY.value=(1.38*px+18)/h;
      u.clock.value=t;u.h.value=h/H;u.cy.value=1-cy/H;
      u.offY.value=1-2*cy/(H*cut);
      u.stack.value=+stack;u.centre.value=.5;u.centreY.value=rowHeight/(H*cut);
      u.cell.value=cell;u.field.value=field;u.unfold.value=unfold;
      u.halfField.value.set(W*.5/px,H*.5*cut/px);
      u.viewAxes.value=axes(T,.082*Math.sin(.59*t),.093*Math.cos(.56*t),.072*Math.sin(.47*t));
      u.focal.value=.048+unfold*(.81-.155*pull+.078*Math.sin(.72*t));
      // 서열을 비교하는 동안에는 첫 가닥의 마디만 두 번 보낸다.
      u.total.value=t<=2.93?37:total;
      domains.geometry.instanceCount=u.total.value*(t<10.7?2:4);
      plane.visible=true;
      const limit=cy+(stack?.5*rowHeight:0)+h*u.spreadY.value+18;
      expose(alpha,unfold>0?1:Math.min(1,limit/(H*cut)));
      return {cx:W*.5,cy,stack,rowHeight,labels:[],count:0,fit:0,h,px,unfold,concentration:ease(5,17.27,t)};
    }
  };
}
