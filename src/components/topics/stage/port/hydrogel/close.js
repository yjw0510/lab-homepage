/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/close.js by integration/port-topics.mjs. Edit it there. */
// 접사의 가교제와 같은 두 마디로 양쪽 주사슬을 잇는다.
import {mix,ease,between,move,dist} from "./fibers.js";

const {sin,cos,hypot,sqrt,atan2,PI,min,max,abs}=Math;
const deep=[.075,.316,.57],blue=[.176,.443,.681],side=[.276,.577,.774];
const amber=[1,.315,.133],gold=[1,.723,.177];
const carbon=[.290,.302,.333],oxygen=[.784,.208,.169],nitrogen=[.174,.408,.715],white=[.93,.96,1];
const minus=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=p=>{const d=max(1e-7,hypot(...p));return p.map(x=>x/d);};
const add=(p,q,s=1)=>[p[0]+s*q[0],p[1]+s*q[1],p[2]+s*q[2]];
const tangent=(path,i)=>unit(minus(path[min(i+1,path.length-1)],path[max(i-1,0)]));
function swivel(v,a,b){
  const axis=cross(a,b);
  return add(add(v,cross(axis,v)),cross(axis,cross(axis,v)),1/max(.00001,1+dot(a,b)));
}

// 주사슬을 이루는 벡터의 방향만 돌린다. 새 좌표를 계산할 때마다 각 결합 길이가 같다.
function pulled(data,k,t){
  const path=[[0,0,0]],direction=[],length=[];
  for(let i=1;i<data.length;i++){
    const v=minus(data[i][0],data[i-1][0]),l=hypot(...v);
    const a=atan2(v[2],v[1]),f=i/(data.length-1);
    const theta=atan2(hypot(v[1],v[2]),v[0])*(1-.83*k);
    const r=sin(theta);
    const d=[cos(theta),r*cos(a),r*sin(a)];
    const b=k*(.425*cos(4.37*PI*f+.52*sin(.74*t))+.132*sin(8.3*PI*f-.6)+.081*sin(17*f+.67*t));
    const c=.034*sin(23*f+t*.72)+.13*k*sin(6*PI*f+.36*t);
    direction.push(unit(move(d,0,b,c)));
    length.push(l);
  }
  // 접힌 자리가 풀릴 때 인접한 결합이 차례로 같은 방향을 향한다.
  // 방향을 섞은 뒤에 길이를 복원하므로 고분자 전체의 윤곽 길이도 일정하다.
  const align=.79*ease(.155,.408,k);
  // 3차 곡선을 잇기 전에 접힌 부분을 따라 방향을 고르게 바꾼다.
  let headings=direction;
  for(let pass=0;pass<3&&align>0;pass++){
    const prev=headings;
    headings=prev.map((d,i)=>{
      const u=prev[max(0,i-1)],v=prev[min(prev.length-1,i+1)];
      const a=prev[max(0,i-2)],b=prev[min(prev.length-1,i+2)];
      const next=[];
      for(let j=0;j<3;j++)next.push(mix(d[j],.342*(u[j]+v[j])+.158*(a[j]+b[j]),align));
      return unit(next);
    });
  }
  for(let i=0;i<headings.length;i++)path.push(add(path.at(-1),headings[i],length[i]));
  const pivot=path.at(-1);
  const axis=unit(pivot),target=unit([1,.083+.045*cos(t*.49),.048*sin(.35*t)]);
  return path.map(p=>move(swivel(add(p,pivot,-.5),axis,target),0,-.55+.23*k,.26));
}

function units(data,path){
  const original=data.map(([a])=>a);
  return data.map(([a,b],i)=>{
    const v=swivel(minus(b,a),tangent(original,i),tangent(path,i));
    return [path[i],add(path[i],v),a[3],b[3]];
  });
}
function near(a,b){
  let gap=Infinity;
  for(let i=0;i<2;i++)for(let j=0;j<2;j++){
    const x=a[i][0]-b[j][0];
    if(abs(x)<.95)gap=min(gap,dist(a[i],b[j])-a[i+2]-b[j+2]);
  }
  return gap;
}

export function stretch(data,t){
  const k=ease(2.53,9.81,t)-.064*ease(10.4,13,t);
  const angle=-.802*(1-ease(.17,.87,k));
  const ca=cos(angle),sa=sin(angle);
  const view=data.fold.map(pair=>pair.map(([x,y,z,r])=>[x,y*ca-z*sa,y*sa+z*ca,r]));
  const path=pulled(view,k,t);
  const P=units(view,path);
  const shift=ease(.34,.92,k);
  const adjacent=data.strand.map(([a],i)=>{
    const f=i/(data.strand.length-1);
    return move(a,.17*sin(8*f+.47*t),2.27+.079*a[0]-.692*shift+.1*cos(21*f+.68*t),
      .76+.15*sin(.49*t+7*f));
  });
  // 이웃 가닥의 양끝은 두고, 국소적인 각만 정리한다.
  let upper=adjacent;
  for(let pass=0;pass<4;pass++){
    const prev=upper;
    upper=prev.map((p,i)=>{
      if(i===0||i===prev.length-1)return p;
      return between(p,between(prev[i-1],prev[i+1],.5),.51);
    });
  }
  const A=units(data.strand,upper);
  // 이웃 가닥은 통째로 다가온다. 두 표면이 처음 만나는 높이까지만 내린다.
  let offset=-4;
  for(let i=1;i<P.length-1;i++)for(const q of A){
    const p=P[i];
    if(abs(q[0][0]-p[0][0])>1.35)continue;
    for(let u=0;u<2;u++)for(let v=0;v<2;v++){
      const r=p[u+2]+q[v+2]+.045;
      const dy2=r*r-(p[u][0]-q[v][0])**2-(p[u][2]-q[v][2])**2;
      if(dy2>0)offset=max(offset,p[u][1]-q[v][1]+sqrt(dy2));
    }
  }
  for(const q of A)for(let u=0;u<2;u++)q[u][1]+=max(-1.2,offset)*ease(.5,.895,k);
  const within=new Float32Array(P.length),outside=new Float32Array(P.length),other=new Float32Array(A.length);
  for(let i=1;i<P.length-1;i++){
    for(let j=i+5;j<P.length-1;j++){
      if(abs(P[i][0][0]-P[j][0][0])>1.42)continue;
      const gap=near(P[i],P[j]);
      const value=1-ease(.063,.217,gap);
      within[i]=max(within[i],value);
      within[j]=max(within[j],value);
    }
    for(let j=0;j<A.length;j++){
      if(abs(P[i][0][0]-A[j][0][0])>1.42)continue;
      const gap=near(P[i],A[j]);
      const value=1-ease(.062,.192,gap);
      outside[i]=max(outside[i],value);
      other[j]=max(other[j],value);
    }
  }
  return {P,A,within,outside,other,k};
}

// 사슬을 그릴 때 쓰는 비드의 반지름과 접촉을 판정할 때 쓰는 반경은 다르다.
// 각 결합의 길이에 맞춰 양끝의 접선을 줄이면 접힌 곳에서도 곡선이 되돌아가지 않는다.
function backbone(draw,path,r,color,heat){
  let a=path[0],v=tangent(path,0);
  for(let i=1;i<path.length;i++){
    const b=path[i],w=tangent(path,i);
    const l=dist(a,b);
    const c=heat?between(color,gold,.79*min(heat[i-1],heat[i])):color;
    draw.line?.(a,b,r,c,v.map(x=>x*l),w.map(x=>x*l));
    a=b;v=w;
  }
}

function fork(draw,p,sign,t){
  const a=sign<0?1:-1;
  const q=move(p,.648*sign,.711*a,.178);
  const bridge=[p,between(p,q,.333),between(p,q,.667),q];
  backbone(draw,bridge,.045,amber);
  for(let j=1;j<=2;j++)draw.ball(bridge[j],.121,amber);
  draw.ball(q,.081,blue);
  for(const dir of [-1,0,1]){
    const path=[dir?q:p];
    const count=dir===0?26:dir>0?29:39;
    for(let j=1;j<=count;j++){
      const v=j*.252+.18*t+dir;
      let step;
      if(dir===0)step=[sign,-.55*a+.58*sin(v)+.27*cos(1.81*v),-.39-.33*cos(v)];
      else step=[sign*dir*((dir<0?.68:1.21)+.34*sin(v)+.31*cos(.42*v+sign)),
        a*(1.08+.39*cos(v)+.29*sin(1.81*v)+.57*sin(.37*v+dir)+.93*ease(10,19,j)),
        (dir===1?-.72:-.97)*ease(1,6,j)+.53*cos(v)];
      const point=add(path[j-1],unit(step),.314);
      path.push(point);
      const r=j*2.39+.63*dir;
      const b=move(point,.092*cos(r),.248*sin(r),.241*cos(r));
      draw.ball(point,.068+.003*cos(2.31*j),blue);
      draw.line?.(point,b,.0135,side);
      draw.ball(b,.044,side);
    }
    backbone(draw,path,.029,blue);
  }
}

export function contacts(out,draw,t,data){
  const {P,A,within,other,k}=stretch(data,t);
  const zoom=ease(0,1.73,t);
  // 세로 화면 아래쪽의 두 막대에 가교점이 겹치지 않게 한다.
  if(out.small)out.cy-=Math.min(28,out.cy*.142);
  // 접혀 있는 동안에는 앞쪽 가닥에 초점을 두고, 펴질 때는 두 가교점이 모두 보이도록 물러난다.
  const folded=1-ease(2.77,6.57,t);
  const portrait=out.small?1-ease(1.06,1.63,out.aspect):0;
  const lens=(.32+.695*zoom)*(1+.04*sin(.51*t))*(1+.12*folded)*
    (out.small?1.061+.082*portrait*folded:1);
  const turn=ease(4.55,6.32,t);
  const yaw=mix(.208+.046*sin(t*.57-.46),-.037+.073*sin(.87*t),turn);
  const pitch=mix(-.04+.025*sin(t*.61),.034+.066*cos(.9*t),turn);
  out.aim(10.3+6.6*k,6.38+.27*k,yaw,pitch,-.077*sin(t*.31+.38)-portrait*(.108+.164*k),
    lens,[-.37*folded,.17+.21*(1-k),0]);
  out.focus=1.77-1.19*ease(.12,.99,k);
  out.energy=k;
  out.enter=zoom;
  const ratio=out.small?1.11+.093*portrait:1;
  for(const [chain,main] of [[P,true],[A,false]]){
    // 글이 말하는 것은 접힌 사슬 안의 접촉이다. 펴진 뒤 이웃 사슬과 닿는 자리는 물들이지 않는다.
    const heatMap=main?within:other.map(()=>0);
    const axis=chain.map(pair=>pair[0]);
    backbone(draw,axis,(main?.033:.029)*ratio,main?deep:blue,heatMap);
    for(let i=0;i<chain.length;i++){
      const [a,b,ra,rb]=chain[i];
      const heat=heatMap[i];
      const dye=main?deep:[.105,.404,.626];
      const c=between(dye,blue,.28+.2*sin(i*.72));
      draw.ball(a,ra*(main?.346:.32)*ratio,between(c,gold,heat));
      if(!main||i&&i<chain.length-1){
        const dye=between(side,gold,heat);
        draw.line?.(a,b,(.0135+.007*heat)*ratio,dye);
        draw.ball(b,rb*(.222+.049*heat)*ratio,dye);
      }
    }
  }
  // 06판의 위 가닥은 화면 밖까지 이어진다.
  for(const sign of [-1,1]){
    let p=A[sign<0?0:A.length-1][0];
    const initial=unit(minus(p,A[sign<0?1:A.length-2][0]));
    const path=[p];
    for(let j=1;j<=15;j++){
      const a=.448*j+2.2*sign+.19*t;
      const heading=between(initial,[sign,.4+.64*cos(a),-.43+.41*sin(a)],ease(0,5,j));
      p=add(p,unit(heading),.305);
      path.push(p);
      const b=move(p,.069,.22*sin(2.5*j),.226*cos(2.5*j));
      draw.ball(p,.068,blue);
      draw.line?.(p,b,.0135,side);
      draw.ball(b,.058,side);
    }
    backbone(draw,path,.029,blue);
  }
  for(const dir of [-1,1])fork(draw,P[dir<0?0:P.length-1][0],dir,t);
}

// 축 양끝을 원자 표면 안에서 멈춘다. 원자들이 만나면 안에 묻힌 결합부터 없어진다.
function bond(draw,p,q,ra,rb,r,color){
  const d=dist(p,q);
  if(d<=.9*(ra+rb)||r<.005)return;
  draw.line(between(p,q,.75*ra/d),between(q,p,.75*rb/d),r,color);
}

function water(draw,z,t,join,r){
  for(let i=0;i<4&&join<.996;i++){
    const a=i*PI*.5-.17+.27*t;
    const c=move(z,1.02*cos(a)*(1-join),.94*sin(a)*(1-join),.36*(i%2?1:-1)*(1-join));
    const size=r*(1-join);
    draw.ball(c,.298*size,between(oxygen,side,join),1,0);
    for(const sign of [-1,1]){
      const u=a+sign*.912;
      const h=move(c,size*.55*cos(u),size*.524*sin(u),size*.17*sin(u));
      bond(draw,c,h,.298*size,.166*size,.078*size,white);
      draw.ball(h,.166*size,white,1,0);
    }
  }
  draw.water(z,.576*r*ease(.42,.96,join));
}

// 분포의 차이를 세 번에 나누어 줄인다. 곡선과 결합을 같은 비율로 갱신한다.
function adjust(t,start,end){
  const u=(t-start)/(end-start);
  return .59*ease(0,.38,u)+.285*ease(.405,.718,u)+.125*ease(.743,1,u);
}

// 주사슬의 두 탄소, 곁가지의 세 원자를 각각 묶는다. 원자가 중심으로
// 접근하는 동안 지름도 줄어든다. 새 비드는 남은 간격 안에서만 자란다.
export function mapping(out,draw,t,data){
  const narrow=out.small&&out.aspect<1.67;
  const n=narrow?1:2;
  const waterJoin=ease(5.99,7.42,t),fit=ease(8.13,9.04,t);
  const lengthFit=adjust(t,9.06,10.79),angleFit=adjust(t,11.29,13.34);
  const gathered=ease(5.88,8.68,t),bend=.43*(1-angleFit);
  // 물이 모일 때 카메라도 물러나며 양옆의 반복 단위까지 초점 안에 들어온다.
  const widen=ease(6.34,9.16,t);
  const width=narrow?22.6:40.6,height=narrow?20.75:12.46;
  out.aim(mix(narrow?9.08:19.8,width,widen),mix(narrow?11.57:8.04,height,widen),
    .094*sin(.5*t-.65),.079*cos(.56*t),-.052*cos(.57*t)-widen*.068,1+.022*sin(.68*t));
  out.focus=.26-.54*ease(5.2,8.19,t);
  const origin=narrow?[0,mix(2.21,.223*max(height,width/out.aspect),widen),0]:
    [mix(-2.41,-.164*max(width,height*out.aspect),widen),(.18+3.46*bend)*widen,0];
  const z=narrow?[.08,-2.85-1.35*widen,.1]:[6.29+5.32*widen,.01,.24];
  const middle=21,scale=6.12;
  const samples=data.strand.slice(middle-n,middle+n+1);
  const centers=[origin];
  // 결합 길이를 먼저, 각도를 뒤에 맞춘다. 마지막에는 4장면에 나오는
  // 사슬의 연속된 마디와 정확히 같은 중심을 쓴다.
  for(let i=1;i<samples.length;i++){
    const [x,y,z]=minus(samples[i][0],samples[i-1][0]);
    const f=(n+.5-i)*bend*2/n;
    centers.push(add(centers[i-1],[x*cos(f)-y*sin(f),x*sin(f)+y*cos(f),z],
      scale*(.84+.16*lengthFit)));
  }
  const correction=minus(move(origin,0,bend*.93,0),centers[n]);
  for(let j=-n;j<=n;j++){
    const a=j*1.3-.86+.47*t;
    const start=move(origin,j*(narrow?2.63:2.51),
      .66*sin(a)+.17*j+.12*sin(.61*t),.44*cos(.84*j+.36*t));
    centers[j+n]=between(start,add(centers[j+n],correction),gathered);
  }
  // 가운데 마디가 조대화되면 두 탄소를 잇던 선 대신 비드 중심을 지나는 곡선이 남는다.
  const curve=ease(5.22,6.28,t);
  const extra=4;
  const wings=[[],[]];
  for(const sign of [-1,1]){
    const flank=wings[sign<0?0:1];
    let prev=centers[n+sign*n];
    for(let j=1;j<=extra;j++){
      const id=middle+sign*(n+j);
      const [core,tip]=data.strand[id];
      const len=scale*dist(core,data.strand[id-sign][0]);
      const turn=sign<0
        ? [.28,.014,-.361,-.682][j-1]+[.82,.12,-.34,-.42][j-1]*bend+.125*sin(.86*t-.62*j)
        : [.075,.371,.647,.593][j-1]-[1.46,1.13,.93,.41][j-1]*bend+.156*sin(.72*t+.83*j);
      const tangent=unit([sign*cos(turn),sign*sin(turn),-(narrow?.11:.143)*j+.153*sin(t*.684+id)]);
      const point=add(prev,tangent,len);
      const lean=(j%2?-1:1)*(narrow?-1:1);
      const phi=.48*sin(1.17*id+t*.54)+.16;
      const slant=turn+(narrow?.024:.145)*cos(id*2.04+t*.72);
      const normal=[-sin(slant)*lean*cos(phi),cos(slant)*lean*cos(phi),sin(phi)];
      const spike=add(point,normal,scale*dist(core,tip)*.793);
      flank.push({point,spike,id,alpha:ease(6.62+j*.225,7.95+j*.24,t)});
      prev=point;
    }
  }
  const path=[...wings[0].map(w=>w.point).reverse(),...centers,...wings[1].map(w=>w.point)];
  let last;
  for(let j=-n;j<=n;j++){
    const i=j+n,mid=centers[i],[main,branch]=samples[i];
    const lag=i/(2*n);
    const sc=ease(1.21,2.73,t-.93*lag);
    const bc=ease(3.82,5.17,t-.78*lag);
    const angle=(j%2?-1:1)*(1.12+.312*sin(.72*t+i*1.8)+.25*sc);
    const sideStep=minus(branch,main);
    const w=tangent(centers,i);
    const up=unit(cross([0,0,1],w));
    const local=add(add(up.map(x=>x*sin(angle)),cross(w,up),cos(angle)),w,.19*sc*cos(i*2.79+.64*t));
    const v=unit(between(local,unit(sideStep),gathered));
    const axis=add(w.map(x=>x*.62),cross(w,up),.423);
    const p=add(mid,axis,bc-1),q=add(mid,axis,1-bc);
    const c=add(q,v,1.31);
    const o=add(add(c,v,.604),w,.987),m=add(add(c,v,.652),w,-1.012);
    const target=add(q,v,mix(1.694,scale*hypot(...sideStep),gathered));
    const center=between(c,target,sc);
    // 탄소가 먼저 커져 다른 원자를 가리지 않도록 이동과 착색을 나눈다.
    const merged=ease(.56,1,bc),sideMerged=ease(.54,1,sc);
    const bodyRadius=.326*(1-bc)+main[3]*scale*.295*merged;
    const tailRadius=.326*(1-bc);
    const tip=.303*(1-sc)+branch[3]*scale*.235*sideMerged;
    const outside=.286*(1-sc);
    const baseColor=between(carbon,[.133,.402,.661],ease(.32,.91,bc));
    const branchColor=between(carbon,[.245,.57,.739],ease(.29,.94,sc));
    const amide=between(m,target,sc),ox=between(o,target,sc);
    if(last){
      const l=dist(last.q,p);
      const dir=unit(minus(p,last.q));
      const m=between(dir,tangent(path,i+extra-1),curve),n0=between(dir,tangent(path,i+extra),curve);
      draw.line(last.q,p,.069+.023*bc,between(last.c,baseColor,.5),m.map(x=>x*l),n0.map(x=>x*l));
    }
    last={q,c:baseColor};
    bond(draw,p,q,tailRadius,bodyRadius,.070*(1-bc),baseColor);
    bond(draw,q,center,bodyRadius,tip,.048,between(baseColor,branchColor,.58));
    if(outside>0){
      bond(draw,center,amide,tip,outside,.064*(1-sc),carbon);
      for(const sign of [-1,1]){
        const shift=add(v,w,-.575).map(x=>sign*.076*x*(1-sc));
        bond(draw,add(center,shift),add(ox,shift),tip,outside,.034*(1-sc),carbon);
      }
    }
    draw.ball(p,tailRadius,baseColor,1,0);
    draw.ball(q,bodyRadius,baseColor,1,merged,5085+2*(middle+j));
    draw.ball(center,tip,branchColor,1,sideMerged,5086+2*(middle+j));
    draw.ball(ox,outside,between(oxygen,side,ease(.42,.93,sc)),1,0);
    draw.ball(amide,outside,between(nitrogen,side,ease(.42,.93,sc)),1,0);
  }
  for(const [k,flank] of wings.entries())for(const [j,{point,spike,id,alpha}] of flank.entries()){
    if(!alpha)continue;
    const step=k?1:-1,index=extra+n+step*(n+j+1);
    const start=path[index-step],l=dist(start,point);
    const [core,tip]=data.strand[id];
    const tint=[.133,.402,.661];
    draw.line(start,point,.092,tint,tangent(path,index-step).map(x=>step*l*x),
      tangent(path,index).map(x=>step*l*x),alpha);
    draw.ball(point,core[3]*scale*.289,tint,alpha,1,5085+id*2);
    draw.line(point,spike,.047,blue,null,null,alpha);
    draw.ball(spike,tip[3]*scale*.212,side,alpha,1,5086+id*2);
  }
  const clear=1-ease(7.64,8.12,t);
  if(clear>.001)water(draw,move(z,.11*sin(t*.94),.1*cos(t*.8),.081*sin(t*.7)),t,waterJoin,clear);
  out.fit=fit;
  out.compare={narrow,fit,lengthFit,angleFit,phase:ease(10.93,11.27,t)};
}
