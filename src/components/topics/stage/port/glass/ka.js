/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/ka.js by integration/port-topics.mjs. Edit it there. */
/* pack-ka.py에 담은 원자 번호를 끝까지 유지한다. 두 좌표 모두 주기 경계를
   풀어 놓은 채 보간하고, 화면에 놓을 때만 같은 상자의 가장 가까운 복사본을 쓴다. */
export const clamp = u => Math.max(0,Math.min(1,u));
export const ease = u => (u=clamp(u),u*u*(3-2*u));
export const lerp = (a,b,u) => a+(b-a)*u;
export const fold = (x,L) => x-L*Math.round(x/L);

export function decode(meta,buffer) {
  const view=new DataView(buffer), tracks={};
  for(const [key,info] of Object.entries(meta.tracks)) {
    const {offset,n,frames}=info, stride=2*n;
    const kind=new Uint8Array(buffer,offset,n), raw=new Float32Array(stride*frames);
    let pos=offset+n;
    for(let j=0;j<raw.length;j++){
      const step=j<stride?-128:view.getInt8(pos++);
      if(step===-128) {raw[j]=view.getInt16(pos,true)/meta.unit;pos+=2;}
      else raw[j]=raw[j-stride]+step/meta.unit;
    }
    // 짧은 진동은 남기면서 한두 칸 사이의 큰 튐을 누른다.
    const x=new Float32Array(raw.length);
    for(let f=0;f<frames;f++){
      const i=f*stride,a=Math.max(0,i-stride),b=Math.min(raw.length-stride,i+stride);
      const c=Math.max(0,a-stride),d=Math.min(raw.length-stride,b+stride);
      for(let j=0;j<stride;j++)
        x[i+j]=(raw[c+j]+2*raw[a+j]+4*raw[i+j]+2*raw[b+j]+raw[d+j])*.1;
    }
    // 가열 기록의 짧은 진동은 냉각을 읽는 실마리다. 특히 순금속은
    // 뜨거울 때도 국소 질서가 강해, 여러 시점의 좌표를 섞으면 이미 굳어 보인다.
    if(key.startsWith("melt-")){
      const a=key==="melt-pure"?.84:.28;
      for(let j=0;j<x.length;j++)x[j]+=a*(raw[j]-x[j]);
    }
    tracks[key]={...info,x,kind,xy:new Float32Array(stride)};
  }
  return tracks;
}

// 같은 시각의 모든 입자에 같은 삼차 보간 계수를 적용한다.
export function sample(track,frame) {
  const {n,frames,x,xy}=track, stride=2*n;
  const k=Math.min(frames-2,Math.max(0,Math.floor(frame))),u=clamp(frame-k);
  const j=k*stride, a=Math.max(0,j-stride),d=Math.min(x.length-stride,j+stride*2);
  const A=-.5*u*(1-u)**2,D=.5*u*u*(u-1),B=1-.5*u*u*(5-3*u),C=1-A-B-D;
  for(let i=0;i<stride;i++)xy[i]=A*x[a+i]+B*x[j+i]+C*x[j+stride+i]+D*x[d+i];
  return xy;
}

// pack-ka.py는 2번부터 다섯 칸마다 조성과 배향 질서를 함께 기록했다.
// 47번의 작은 원자 82개는 끝까지 남는다. 손잡이의 0은 이 혼합물이다.
export function makeMix(tracks) {
  const mix=tracks.mix, rank=new Float32Array(mix.n).fill(Infinity);
  mix.order.forEach((i,j)=>rank[i]=j+.5);
  const start=47,first=(start-2)/5,low=mix.ratios[start],high=mix.order.length;
  const xs=mix.xs.slice(first).map(x=>(x*high-low)/(high-low));
  // 같은 구간의 ψ₆를 평활화한 뒤 양 끝이 모두 보이도록 세로축을 잡는다.
  const trend=mix.psi.slice(first).map((_,j,a)=>{
    let w=0,p=0;
    for(let i=0;i<a.length;i++){
      const h=Math.exp(-.5*((i-j)/4)**2);
      p+=h*a[i];w+=h;
    }
    return p/w;
  });
  const curve=trend.map(v=>(v-trend.at(-1))/(trend[0]-trend.at(-1)));
  function composition(knob){
    const u=clamp(knob),amount=lerp(low,high,u);
    // 양 끝에서 교체 폭을 한 자리로 좁혀 중간 크기의 원자가 남지 않게 한다.
    const width=Math.min(7,1+2*(amount-low),1+2*(high-amount));
    return {x:amount/mix.n,frame:lerp(start,mix.frames-1,u),amount,width};
  }
  return {rank,shape:{xs,curve},composition};
}

// 움직이지 않는 섬을 함께 떠밀지 않도록, 주기 경계를 풀어 둔 좌표에서
// 시료 전체가 옮겨 간 거리만 뺀다. 이웃의 이동량은 섞지 않는다.
export function stabilize(track,radius) {
  const {n,frames,x}=track,stride=n*2,out=new Float32Array(x.length);
  const drift=new Float64Array(2*frames);
  for(let f=0;f<frames;f++){
    for(let j=0;j<stride-2;j++)drift[2*f+(j&1)]+=(x[f*stride+j]-x[j])/(n-1);
  }
  // 짧은 열진동을 평균하되, 한 원자가 옆자리로 넘어가는 변위는 보존한다.
  for(let f=0;f<frames;f++){
    for(let k=-radius;k<=radius;k++){
      const g=Math.max(0,Math.min(frames-1,f+k)), w=(1+radius-Math.abs(k))/(radius+1)**2;
      for(let j=0;j<stride;j++)out[f*stride+j]+=w*(x[g*stride+j]-drift[2*g+(j&1)]);
    }
  }
  return {...track,x:out,xy:new Float32Array(stride)};
}

// 현재 자리에 도달하기 직전의 짧은 이동과 더 긴 구간의 순변위를 함께 본다.
// 처음부터 끝까지 하나의 지도를 재사용하거나 무리의 경계를 따로 정하지 않는다.
export function mobility(track,frame) {
  const {n,x}=track,stride=2*n;
  const k=Math.floor(frame),u=frame-k;
  const segment=(j,span,f)=>{
    const a=Math.max(0,f-span)*stride+j,b=f*stride+j;
    return Math.hypot(x[b]-x[a],x[b+1]-x[a+1]);
  };
  const step=(j,span)=>{
    const z=segment(j,span,k);
    return k<track.frames-1?lerp(z,segment(j,span,k+1),u):z;
  };
  return i=>.51*step(i*2,23)+.31*step(i*2,46)+.18*step(i*2,70);
}

// ka/ka.py의 ExpandedLJ를 이동 방향에 투영한다. 화면에 놓는 것과
// 같은 보간 좌표에서 반발 범위를 벗어나는 순간 힘도 함께 0이 된다.
export function contactForces(track,xy) {
  const last=track.n-1,[w,h]=track.box;
  let front=0,rear=0;
  const terms=[];
  for(let i=0;i<last;i++){
    const dx=fold(xy[i*2]-xy[2*last],w);
    if(Math.abs(dx)>3.123)continue;
    const dy=fold(xy[i*2+1]-xy[2*last+1],h);
    const r=Math.hypot(dx,dy),gap=r-2,sigma=track.kind[i]?.89:1;
    if(gap>=sigma*2**(1/6))continue;
    const v=(sigma/gap)**6;
    const f=24*v*(2*v-1)*dx/(r*gap);
    if(f>0)front+=f;else rear-=f;
    terms.push({id:i,f,dx,dy});
  }
  return {terms,front,rear};
}
