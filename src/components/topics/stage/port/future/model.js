/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/model.js by integration/port-topics.mjs. Edit it there. */
import {length as cellLength,transition} from "./pathway.js";
import { electrode, finishes } from "./interface.js";
// Blender와 웹은 같은 시각의 월드 좌표를 공유한다. 카메라는 +Z에서 원점을 본다.
export const seconds = [17, 16, cellLength, 11, 16];
export const stills = [5.35, 7.2, transition, 6.88, 3.04];
export const sat = x => Math.max(0, Math.min(1, x));
export const mix = (a,b,f) => a + (b-a)*f;
export function ease(x) { x=sat(x); return x*x*(3-2*x); }
const ramp = (x,a,b) => ease((x-a)/(b-a));
const {sin,cos,sqrt,abs,hypot,PI} = Math;
const add = (a,b,f=1) => [a[0]+f*b[0],a[1]+f*b[1],a[2]+f*b[2]];
const sub = (a,b) => add(a,b,-1);
const blend = (a,b,f) => [mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)];
const mul = (v,f) => [v[0]*f,v[1]*f,v[2]*f];
const dist = (a,b) => hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const unit = v => mul(v,1/hypot(...v));
const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
const v0 = [0,0,0];
const yaw = ([x,y,z],a) => [cos(a)*x+sin(a)*z,y,cos(a)*z-sin(a)*x];
const roll = ([x,y,z],a) => [cos(a)*x-sin(a)*y,sin(a)*x+cos(a)*y,z];
const pitch = ([x,y,z],a) => [x,cos(a)*y-sin(a)*z,sin(a)*y+cos(a)*z];
const point = (x,i) => [x[i*3],x[i*3+1],x[i*3+2]];
const rgb = h => [1,3,5].map(i=>{const v=parseInt(h.slice(i,i+2),16)/255; return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
function spline(a,frames,f,out) {
  const n=out.length, b=Math.max(0,Math.min(f,frames-1)), k=Math.floor(b), u=b-k;
  const w0=-.5*u*(1-u)*(1-u), w1=1-u*u*(2.5-1.5*u), w2=u*(.5+u*(2-1.5*u)), w3=-.5*u*u*(1-u);
  const p=Math.max(0,k-1)*n,q=k*n,r=Math.min(k+1,frames-1)*n,s=Math.min(k+2,frames-1)*n;
  for(let i=0;i<n;i++) out[i]=w0*a[p+i]+w1*a[q+i]+w2*a[r+i]+w3*a[s+i];
  return out;
}

export const surfaces = {
  hf:['lacquer','#8f78b4',.245], red:['lacquer','#c8352b',.22], ivory:['lacquer','#cf8f86',.29],
  neck:['polymer','#baa8c7',.32], polar:['metal','#ac8cd8',.24], field:['metal','#9298a3',.25],
  oxy:['lacquer','#c8352b',.205], hydrogen:['lacquer','#fffdf4',.248], oh:['polymer','#d7ccc1',.36],
  wet:['lacquer','#c34339',.305], exchange:['lacquer','#f6a631',.24],
  ...finishes,
  atom:['metal','#aaaaaa',.155],
  guest:['lacquer','#fafafa',.221], bridge:['lacquer','#fafafa',.221],
  core:['metal','#ffbb50',.194], strand:['polymer','#649ab6',.163],
  bead:['lacquer','#a8d9cc',.296], focus:['lacquer','#a8d9cc',.296], force:['metal','#dda84b',.24]
};
const colors = Object.fromEntries(Object.entries(surfaces).map(([key,s])=>[key,rgb(s[1])]));
function shot(w,h,d,focus,blur) {
  const parts=[];
  function ball(p,r,m,c=colors[m],shape='ball') {
    if(r>.0001) parts.push({shape,p,r,m,c});
  }
  function rod(a,b,r,m,shape='neck',c=colors[m]) {
    if(r>.0001 && dist(a,b)>.0001) parts.push({shape,p:a,b,r,m,c});
  }
  return {w,h,d,focus,blur,parts,ball,rod};
}
export function field(t) {
  return ramp(t,3.1,4.42)-ramp(t,7.26,8.36)-ramp(t,9.12,10.53)+ramp(t,15.21,16.3);
}

// 기존 분역벽 모형을 일정한 간격으로 적분한다. 조작을 멈춰도 분극의 이력이 남는다.
function domains(hf) {
  const u=new Float64Array(12), old=u.slice(), c=u.slice();
  // 양끝에 단위격자를 더 이어 붙인다. 분역의 경계 조건은 맨 끝 열을 따른다.
  const H0=hf.hf.slice(), sites=[];
  for(const key of ['o3','o4']){
    hf[key+'down'].forEach((p,i)=>{
      sites.push({p,q:hf[key+'up'][i],col:hf[key+'col'][i],active:key==='o3' && hf.o3row[i]===0});
    });
  }
  const project=p=>(p[0]*hf.axisB[0]+p[1]*hf.axisB[1]+p[2]*hf.axisB[2])/hf.cell[1];
  const outer=sites.slice();
  for(const side of [-1,1]){
    const shift=p=>add(p,hf.axisB,side*5*hf.cell[1]);
    for(const p of hf.hf) if(project(p)*side>1) H0.push(shift(p));
    for(const a of outer) if(a.col*side>=(side<0?2:1)){
      sites.push({...a,p:shift(a.p),q:shift(a.q),col:a.col+side*5});
    }
  }
  // 가운데 산소를 가리는 앞면의 하프늄을 절단면 바깥에 둔다.
  // 뒤 원자의 위치와 결합을 고정한 채 같은 단면으로 두 분극 상태를 비교한다.
  const section=p=>roll(pitch(yaw(p,-.37),.18),-.072);
  const row=sites.filter(s=>s.active).map(s=>section(blend(s.p,s.q,.5)));
  const hidden=H0.map(h=>{
    const [x,y,z]=section(h);
    return row.some(q=>z>q[2] && (
      (abs(x-q[0])<1.46 && y<q[1] && y>q[1]-1.78) ||
      (abs(x-q[0])<1.96 && y>=q[1] && y<q[1]+1.58 && z>q[2]+1.)
    ));
  });
  const inward=mul(unit(cross(hf.axisB,hf.axisC)),-hf.cell[0]);
  // 앞뒤 층 모두 같은 격자 열에서 끝나도록 시야 밖 경계를 미리 고정한다.
  const solid=H0.map((h,i)=>({h,i})).filter(({h})=>abs(project(h))<8.1);
  const cut=sites.filter(a=>abs(project(a.p))<8.1);
  let last=-1, manual=0;
  function integrate(e,dt){
    old.set(u);
    for(let j=0;j<12;j++) {
      const x=old[j],l=old[j-1]??-1,r=old[j+1]??1;
      u[j]+=dt/.098*(x-x*x*x+.1*(l+r-2*x)-.37*e);
    }
  }
  function reset() {
    for(let j=0;j<12;j++) u[j]=j<6?-1:1;
    for(let i=0;i<200;i++) integrate(0,1/240);
    last=0; manual=0;
  }
  function sample(t,control=null) {
    if(last<0 || (t<last && control===null)) reset();
    const target=Math.round(t*240);
    if(control===null) {
      for(let k=last;k<target;k++) integrate(field((k+.5)/240),1/240);
      manual=field(t);
    } else {
      // 슬라이더를 일시 정지 중 옮길 때도 새 전기장에 반응한다.
      const paused=target===last && control!==manual;
      const n=paused?96:Math.max(0,target-last);
      for(let k=0;k<n;k++) integrate(mix(manual,control,(k+1)/n),1/240);
      // 멈춘 화면에는 다음 프레임이 없으므로 새 전기장에서 분역벽이 자리 잡을 때까지 진행한다.
      if(paused) for(let k=0;k<1440;k++) integrate(control,1/240);
      manual=control;
    }
    last=target;
    let sum=0;
    for(let j=0;j<12;j++) { c[j]=Math.max(-1,Math.min(1,u[j])); sum-=u[j]; }
    return sum/12;
  }
  function crystal(t,small,control=null) {
    const P=sample(t,control), E=control??field(t);
    const near=ramp(t,2.72,4.33)*(1-ramp(t,6.83,8.46))+ramp(t,8.95,10.57)*(1-ramp(t,14.74,16.92));
    const s=shot(small?12.9:35.5,19.94-2.55*near,83,.41,.239);
    // 표지의 붉은 산소와 같은 중심, 같은 확대 경로를 쓴다. 렌즈가 빠져나오면
    // 시점만 위로 옮겨 한 격자 뒤의 윗면을 드러낸다. 원자 크기와 층수는 고정한다.
    const reveal=ramp(t,3.58,5.46);
    const project=p=>yaw(roll(pitch(yaw(p,-.369+.027*sin(.33*t)),.304-.14*near+.264*reveal),-.077),.153*near);
    s.glaze=1;
    s.h+=2.32*reveal;
    // 같은 회전을 쓰는 결정 전체에서 축을 프레임마다 한 번씩 구한다.
    s.basis=[[1,0,0],[0,1,0],[0,0,1]].map(project);
    const [a,b,d]=s.basis;
    const view=([x,y,z])=>[a[0]*x+b[0]*y+d[0]*z,a[1]*x+b[1]*y+d[1]*z,a[2]*x+b[2]*y+d[2]*z];
    const rear=view(inward);
    function atom(p,r,m,shape,index){
      s.ball(p,r,m,undefined,shape);
      s.parts.at(-1).facet=index;
    }
    for(const {h,i} of solid){
      const p=view(h);
      if(!hidden[i])atom(p,1.444,'hf','prism',i);
      atom(add(p,rear),1.444,'hf','deepH',i+77);
    }
    for(const [i,{p:down,q:up,col,active}] of cut.entries()){
      const u=c[Math.min(11,Math.max(0,col+6))];
      const p=(active?project:view)(blend(down,up,.5+(active?.763:.5)*u));
      const r=active?.866:1.012;
      if(active && col===0){s.anchor=p;s.anchorR=r;}
      if(active)s.ball(p,r,'red');
      else atom(p,r,'ivory','oxide',i+13);
      const back=active?view(blend(down,up,.5+.5*u)):p;
      atom(add(back,rear),1.012,'ivory','deepO',i+129);
    }
    // 초점면을 격자의 가로축에 맞춘다. 분역이 바뀌어도 같은 줄의 산소가 함께 보인다.
    const axisB=view(hf.axisB);
    const slope=-axisB[2]/axisB[0];
    s.plane=[slope*reveal,0];
    s.focus=mix(s.focus,s.anchor[2]+.51+slope*s.anchor[0],reveal);
    s.blur=mix(s.blur,.455,reveal);
    const axis=view(hf.axisC);
    function pointer(p,v,m){
      // 방향이 바뀔 때에도 화살촉이 꺾이지 않도록 길이와 굵기를 함께 줄인다.
      s.rod(add(p,axis,-v),add(p,axis,v),Math.min(.214,.265*abs(v)),m,'arrow');
      return p;
    }
    for(let j=-4;j<16;j++) {
      const p=view(add(add([0,0,1.3],hf.axisB,(j-5.5)*hf.cell[1]),hf.axisC,7.81-.82*near+1.69*reveal));
      pointer(p,-1.21*c[Math.max(0,Math.min(11,j))],'polar');
      if(j===5 && abs(c[j])>.32) s.pLabel=p;
    }
    const ep=view(add(add([0,0,1.3],hf.axisB,1.9),hf.axisC,-7.31+.69*near-.84*reveal));
    if(abs(E)>.003) s.eLabel=pointer(ep,1.22*E,'field');
    s.E=E;s.P=P;
    return s;
  }
  return {crystal,reset,sample};
}

// 두 판 사이의 앞쪽 물은 결합의 주인을 식별할 수 있도록 펼쳐 놓았다.
// 옆 분자가 넘겨받은 수소와 다음에 건네는 수소의 번호를 따로 유지한다.
function confined(sl,x) {
  const data=new Float32Array(x.length/sl.frames);
  const route=sl.routes[0], path=route.path, count=route.hydrogen.length;
  const water=[], relays=new Set(sl.routes.flatMap(r=>r.path));
  for(let i=0;i<sl.water;i++){
    if(relays.has(i)) continue;
    const [a,b]=point(x,i);
    if(abs(a)<20 && b>-11 && b<2.6) water.push(i);
  }
  // 양쪽 주기 경계 너머에서도 물 한 분자에 같은 평행이동을 적용한다.
  // 카메라가 마지막 수소를 따라간 뒤 뒤쪽 두 층이 시야 밖까지 이어진다.
  const tiles=water.map(i=>({i,dx:0,side:Math.sign(x[3*i+2])}));
  const countInBox=tiles.length;
  for(const dir of [-1,1]){
    const dx=dir*sl.L[0];
    for(let j=0;j<countInBox;j++){
      const {i,side}=tiles[j];
      if(abs(x[3*i]+dx)<39.8)tiles.push({i,dx,side});
    }
  }
  return (t,small)=>{
    const u=(t-1.52)/1.62;
    const push=ramp(t,.38,1.88)*(1-ramp(t,14.38,16));
    // 전달 중에는 두 산소 사이에 초점을 둔다. 양쪽에서 다음 물 분자도 함께 보인다.
    const follow=mix(.5,sat(u/count),.84+.16*push);
    const x0=(follow-.5)*(small?19.73:18.62);
    const s=shot(small?8.36:mix(24,16.2,push),mix(13.35,9.51,push),35,3.16,.303);
    const angle=.061+.019*sin(.45*t);
    const view=([a,b,c])=>roll([a-x0,b,c],angle);
    s.graphene={x:x0,angle,gap:sl.gap};
    const oxy=path.map((_,i)=>view([(i-4)*2.614+.060*sin(.84*t+i*2.1),
      -.28+.485*(-1)**i+.089*sin(1.65*t+i*1.7),2.65+.313*(-1)**i+.172*sin(1.18*t+2*i)]));
    const give=j=>{
      const x=sat((u-j-.069)/.862);
      return ease(x)+4.15*x*x*(1-x)*(1-x)*(1-2*x);
    };
    const axes=[];
    const placeH=(o,v)=>s.ball(add(o,v,.975),.409,'hydrogen');
    for(let j=0;j<=count;j++){
      const o=oxy[j], q=(j===0?1:give(j-1))-(j===count?0:give(j));
      s.ball(o,.697,'oxy',blend(colors.oxy,rgb('#e0432d'),q));
      const a=unit(sub(oxy[j-1]??add(o,[-2.614,-.97,-.42]),o));
      const b=unit(sub(oxy[j+1]??add(o,[2.614,-.97,-.42]),o));
      const bisect=unit(add(a,b)), perp=unit(cross(a,b));
      // 하나는 관찰자 쪽으로, 다음 것은 약간 옆으로 기울여 산소에 맞닿게 한다.
      const third=unit(add(add(mul(bisect,-.93),perp,(perp[2]>0?1:-1)*.30),
        [.36*sin(j*2.4+.78*t+.62),.06*cos(t+j),0]));
      placeH(o,third);
      if(j===0) placeH(o,a);
      if(j===count) placeH(o,b);
      if(j===count)continue;
      const next=oxy[j+1],g=give(j);
      const on=ramp(u-j,0,.078)*(1-ramp(u-j,.921,1));
      const p=blend(add(o,b,.975),add(next,b,-.975),g);
      p[2]+=.176*on*sin(PI*g);
      const w=.409+.056*on;
      // 건너가는 양성자만 글의 낱말과 같은 색을 띤다.
      s.ball(p,w,'hydrogen',blend(colors.hydrogen,colors.exchange,on));
      axes.push({hydrogen:route.hydrogen[j],g,p,on});
      if(on>0){
        s.relay=[...p,on];
        // 가는 쪽은 수소 결합이다. 한쪽 목이 넓어지는 동안 반대쪽은 좁아진다.
        for(const [origin,f] of [[o,1-g],[next,g]]){
          const dir=unit(sub(p,origin));
          s.rod(add(origin,dir,.48),add(p,dir,-.196),on*(.085+.161*f),
            'exchange','neck',colors.exchange);
        }
      }
    }
    s.axes=axes;
    // 뒤 두 층은 저장한 물의 좌표를 한 분자씩 같은 방향으로 옮긴다.
    spline(x,sl.frames,1+(sl.frames-3)*t/seconds[1],data);
    for(const {i,dx,side} of tiles) {
      const o=point(data,i);
      const p=view([o[0]+dx,(side>0?2.71:-2.94)+.31*Math.tanh(o[2]-side*1.39),-2.09-Math.log1p(Math.exp(o[1]+11.48))]);
      s.ball(p,.692,'wet',colors.wet,'small');
      for(let j=0;j<2;j++){
        const d=sub(point(data,sl.water+2*i+j),o);
        const h=add(p,roll([d[0],d[2],-d[1]],s.graphene.angle),1.04);
        s.ball(h,.376,'hydrogen',colors.hydrogen,'tiny');
      }
    }
    return s;
  };
}

// 같은 표면을 덮는 막을 따로 두지 않는다. 금속 원자 자체가 분자를 받치고 되비춘다.
function fluid(me,x) {
  const a=new Float32Array(me.atoms*3),L=me.L,R=1.293,r=.661;
  const pairs=[
    {x:-3.87,y:-2.81,time:2.98,theta:.115},
    {x:1.74,y:-1.73,time:6.88,theta:-.49}
  ];
  return (t,small)=>{
    // 접촉 시점에 궤적의 17번째와 34번째 표면을 지난다. 두 순간에는 재생 속도를 낮춘다.
    const f=17+(t-2.98)*1.95+9.395*ramp(t,3.67,6.32)+3.5*ramp(t,8.33,11);
    spline(x,me.frames,f,a);
    const follow=ramp(t,3.88,6.7),tilt=.282+.132*ramp(t,2.4,9.32);
    const mid=mix(-3.87,1.74,follow)*(small?1:.902);
    const center=[mid,-2.24,9.58];
    const view=p=>pitch(roll(sub(p,center),.131-.021*t),tilt-PI/2);
    const s=shot(small?9.27:17.15,9.66,48,1.22,.334);
    s.pool=true;s.guests=[];s.pan=[0,0,1];
    const top=[];
    for(let k=0;k<me.atoms;k++){
      const z=a[3*k+2];if(z<1.04)continue;
      const x=a[3*k]-L*Math.round(a[3*k]/L),y=a[3*k+1]-L*Math.round(a[3*k+1]/L);
      if(y>9.4)continue;
      for(let i=-1;i<=1;i++){
        const px=x+i*L;
        if(abs(px-mid)>(small?14:23.6))continue;
        const p=view([px,y,z]);
        if(p[1]<-10)continue;
        if(abs(px)<10&&abs(y)<7)top.push([px,y,z]);
        const detail=abs(p[0])<9.1&&abs(p[2])<4.4&&z>5;
        s.ball(p,R,'atom',undefined,detail?'ball':'small');
      }
    }
    // 분자와 금속 원자의 중심 사이 거리가 반지름의 합이 되는 높이를 찾는다.
    function seat(x,y){
      let best=-Infinity;
      for(const q of top){
        const rest=(R+r)**2-(q[0]-x)**2-(q[1]-y)**2;
        // 수직에 가까운 접선에서는 받치는 원자가 바뀔 때 높이가 튀지 않게 한다.
        const h=rest>1?sqrt(rest):.5+.5*rest;
        best=Math.max(best,q[2]+h);
      }
      return best;
    }
    for(const {x:cx,y:cy,time,theta} of pairs){
      const land=t-time;
      if(land< -3.16)continue;
      const up=ramp(land,0,-3.15),part=ramp(land,.43,2.18);
      const angle=theta+.86*up-.215*part,span=.884+.985*part;
      const x=cx-1.1*up+.314*part*sin(.92*t),y=cy+up*.72-.175*part;
      // 두 원자 중심의 간격을 고정한 채, 양쪽의 금속 원자에 닿는 기울기를 찾는다.
      let low=-1.29,high=1.29;
      const at=tilt=>{
        const dx=cos(angle)*cos(tilt)*span,dy=sin(angle)*cos(tilt)*span;
        return [dx,dy,seat(x-dx,y-dy),seat(x+dx,y+dy)];
      };
      for(let j=0;j<14;j++){
        const q=(low+high)/2,[,,l,h]=at(q);
        if(h-l>2*span*sin(q))low=q;else high=q;
      }
      const tilt=mix(.5*(low+high)*(1-part),.72,ramp(up,0,.54));
      const [dx,dy,lo,hi]=at(tilt),dz=span*sin(tilt);
      const base=mix(Math.max(lo+dz,hi-dz),11.08,ramp(up,.036,.37));
      const pair=[view([x-dx,y-dy,mix(base-dz,lo,part)+up*9.6]),
                  view([x+dx,y+dy,mix(base+dz,hi,part)+up*9.6])];
      for(const p of pair){s.ball(p,r,'guest');s.guests.push(p);}
      const [p,q]=pair;
      const release=ramp(land,.33,1.17);
      const inset=mix(.22,.128,release);
      s.rod(blend(p,q,inset),blend(q,p,inset),.251*(1-release),'bridge','waist');
    }
    return s;
  };
}

// 같은 두 입자에 같은 간격 변화를 두 번 준다. 가까워질 때 서로 밀어내는 힘을 먼저 사슬에서,
// 다음에는 입자를 대표하는 비드에서 보여 준다. 마지막에는 저장한 콜로이드 궤적을 따른다.
function colloids(co,cx,field) {
  const first=453,second=677,r=.681;
  // four/frame.py에서 고른 네 단의 입자 번호를 기존 시료의 주기 상자와 연결한다.
  const ez=unit([5,7,-7]),ex=unit(cross([1,-11,-2],ez)),ey=cross(ez,ex);
  const {azimuth,elevation,roll:angle}=field;
  const dot=(q,p)=>q[0]*p[0]+q[1]*p[1]+q[2]*p[2];
  const project=p=>[dot(p,ex),dot(p,ey),dot(p,ez)];
  const n=co.particles,last=(co.frames-1)*n,positions=new Float32Array(n*3);
  for(let i=0;i<cx.length/3;i++)cx.set(project(point(cx,i)),i*3);
  const center=blend(point(cx,last+first),point(cx,last+second),.5);
  const actors=field.particles.map(([index,i,j,k,layer])=>{
    const shift=project(mul([i,j,k],co.box));
    const p=sub(add(point(cx,last+index),shift),center);
    const central=!i&&!j&&!k;
    const which=central&&index===first?-1:central&&index===second?1:0;
    const side=Math.sign(shift[0]+cx[index*3]-.5*(cx[first*3]+cx[second*3]));
    const shell=ramp(hypot(...p),1.6,11.4);
    return {index,shift,which,p,side,shell,layer,seed:index*2.396%41};
  });
  actors.sort((a,b)=>Math.abs(b.which)-Math.abs(a.which)||b.p[2]-a.p[2]);
  // 두 입자만 보이는 동안에는 카메라 근처로 올 수 있는 이웃만 방문한다.
  const nearActors=actors.filter(({index,shift,which})=>which ||
    hypot(...sub(add(point(cx,index),shift),blend(point(cx,first),point(cx,second),.5)).slice(0,2))<10.7);
  return (t,small)=>{
    const close=ramp(t,.87,2.95)-ramp(t,5.13,6.44)+ramp(t,6.48,7.87)-ramp(t,8.05,9.23);
    const spacing=mix(2.09,1.378,close);
    const pressure=ramp(spacing,1.765,1.378);
    const reveal=ramp(t,3.09,5.13),wide=ramp(t,7.99,13.72),join=ramp(t,8.37,10.33);
    const near=2.255-.365*close;
    const h=near*(9.45/near)**wide;
    const w=small?Math.max(3.69,1.93*near)*(10.27/4.352)**wide:h*1.82;
    // 줌이 풀리는 동안에도 화면 끝에서 비드가 길어지지 않게 촬영 거리를 함께 늘린다.
    const s=shot(w,h,28*(field.d/28)**wide,.161+.31*wide,.064*4.92**wide);
    s.pan=[(small?-.82:-2.51)*wide,-1.37*wide,1];
    // 단면이 안쪽 사슬을 지날 때에는 두 중심을 고정하고 초점을 비드 앞면으로 옮긴다.
    const refocus=ramp(t,4.05,5.21)*(1-ramp(t,5.28,6.01));
    s.focus+=.329*ramp(t,3.99,5.21)*(1-wide);
    s.turn=.116*(1-wide);s.spacing=spacing;
    s.size=r;
    s.pressure=pressure;
    s.cut=1.06*(1-2*(reveal+.112*sin(2*PI*reveal)));
    if(reveal<1){
      s.brushes=[];
    }
    const fc=(co.frames-1)*ramp(t,9.45,16);
    spline(cx,co.frames,fc,positions);
    const home=blend(point(positions,first),point(positions,second),.5);
    // 위층이 아래층과 나란히 겹쳐 보이는 시점을 피하고 모서리를 따라 천천히 돌아간다.
    const arc=ramp(t,8.19,15.98),lift=ramp(t,8.44,13.95);
    // Blender의 네 번째 구도에서 한 번 더 돌려 아래 단의 금빛 중심이 틈에 보이도록 한다.
    const az=mix(.269*ramp(t,8.25,12.05),azimuth,ramp(t,10.45,15.88));
    const el=mix(.377,elevation,lift)*lift+.147*sin(PI*lift);
    const rotate=p=>roll(pitch(yaw(p,az),el),s.turn+angle*arc);
    const [nx,ny,nz]=rotate([0,0,1]);
    s.plane=[.86*nx/nz*wide,.93*ny/nz*wide];
    // 저장한 두 시각 사이를 보간할 때도 비드가 파고들지 않도록, 모이기 전에는 전체 간격을 넓혀 둔다.
    const expansion=1+.153*(1-ramp(t,12.13,15.62));
    const pair=[];
    const sweep=1-ramp(t,8.14,10.84);
    const back=1-join;
    for(const {index,which,shift,side,shell,layer,seed} of (t<7.99?nearActors:actors)){
      const cursor=3*index;
      const pos=[(positions[cursor]+shift[0]-home[0])*expansion,
                 (positions[cursor+1]+shift[1]-home[1])*expansion,
                 (positions[cursor+2]+shift[2]-home[2])*expansion];
      let p;
      if(which){
        p=rotate(blend([which*spacing*.5,0,0],pos,join));
        const slot=which<0?1:2;
        pair.push(p);
        if(reveal<1){
          const drift=(1-close)*(.46-.16*t);
          const spin=which<0?4.2+drift:1.48-drift;
          s.brushes.push({p,slot,rotation:[.077*sin(t*1.1+which),spin,.067*cos(.93*t)]});
          s.ball(p,1.55*.153,'core',undefined,'core');
          s.parts.at(-1).cut=slot;
        }
        if(reveal>0){
          s.ball(p,r,'focus',undefined,'density');
          s.parts.at(-1).seed=which<0?4.2:1.48;
          if(reveal<1)s.parts.at(-1).cut=-slot;
        }
        continue;
      }
      // 근접 장면 뒤에 보이던 이웃도 같은 궤적에서 자기 자리로 들어온다.
      // 가장 바깥의 두 줄은 저장한 경로에서 뒤늦게 자리를 바꾼다.
      const outer=.127*ramp(hypot(...pos),13.1,17.)*(1-ramp(t,14.93,15.98));
      const amount=1+.214*back+(.05+.24*shell)*(1-ramp(t,9.64,12.47+2.28*shell))+outer;
      const spread=sweep*(2.264+.074*sin(index*2.91));
      p=rotate([pos[0]*amount+side*spread,pos[1]*amount,
        pos[2]*amount-(1.86+.16*cos(index*.53))*back]);
      // 입자 두 개에 시선이 머무는 동안 바깥 이웃은 제자리에서 조금씩 움직인다.
      if(refocus>0){
        const phase=index*2.414+.95*t;
        p[0]+=.071*refocus*cos(phase);
        p[1]+=.052*refocus*sin(phase);
      }
      const z=1-p[2]/s.d;
      const edge=1.46+5.46*wide;
      if(abs(p[0])>h*1.88*z+edge || abs(p[1])>Math.max(h*.91,w*.86)*z+edge)continue;
      s.ball(p,r,'bead',undefined,'density');
      const bead=s.parts.at(-1);
      bead.seed=seed;
      bead.cover=layer*wide*1.13;
    }
    // 가까운 이웃의 차광은 공통 조명에서 구하고 깊은 층에서 줄어드는 빛만 별도로 더한다.
    // 이 순서는 투명한 비드를 합성할 때 뒤집는다.
    s.parts.sort((p,q)=>q.p[2]-p.p[2]);
    s.pair=pair;
    if(pressure>.002){
      for(const p of pair){
        const dir=Math.sign(p[0]);
        const origin=add(p,roll([dir*.337,0,.714],s.turn));
        s.rod(origin,add(origin,roll([dir*.675*pressure,0,0],s.turn)),Math.min(.034,pressure*.133),'force','arrow');
      }
    }
    return s;
  };
}

export async function prepare(T,ctx) {
  const bin=async (name,div)=>Float32Array.from(new Int16Array(await ctx.bytes(name+'.bin')),q=>q/div);
  const [hf,sl,bath,me,co,b,d,f,terraces]=await Promise.all([
    ...['hfo2','slit','bath','metal','colloid'].map(k=>ctx.json(k+'.json')),
    bin('slit',500),bin('metal',500),bin('colloid',2500),ctx.json('terraces.json')
  ]);
  const wall=domains(hf),metal=electrode(bath,colors);
  return {wall,shots:[wall.crystal,confined(sl,b),(t,small,_,cache)=>metal(t,small,shot,cache),fluid(me,d),colloids(co,f,terraces)]};
}
