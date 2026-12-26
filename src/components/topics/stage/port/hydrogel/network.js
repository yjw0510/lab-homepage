/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/network.js by integration/port-topics.mjs. Edit it there. */
import {mix, ease, between, move} from "./fibers.js";
import {arcChain} from "./chains.js";

const {sin,cos,PI,max,abs}=Math;
// 수소는 생략한다. 반복 단위마다 주사슬의 탄소 둘, 곁가지의 카보닐 탄소와 산소, 질소를 따로 묶는다.
export function atoms(draw,C,t,join,visible) {
  const {ball,line}=draw;
  const keys=[.11,-.12,.035,.08,-.15];
  const pulse=.09*sin(.82*t);
  let last;
  for(let j=-2;j<=2;j++){
    const a=keys[j+2]+pulse, y=sin(a), z=cos(a);
    // 지그재그 주사슬은 깊이 방향으로 꺾는다. 곁가지는 양쪽으로 번갈아 뻗는다.
    const origin=[j*2.52-.22,.093*sin(1.41*j+.62*t),-.23*cos(1.2*j+.41*t)];
    const beta=(j%2?-.955:.955)+a;
    const q=[0,sin(beta),cos(beta)], s=sin(.23+j*.24), b=cos(.23+j*.24);
    const h=[b,-s*q[2],s*q[1]];
    const add=(p,along,across)=>p.map((v,i)=>v+along*q[i]+across*h[i]);
    const c0=move(origin,-.63,-.445*y,-.445*z), c1=move(origin,.63,.445*y,.445*z);
    const carbon=add(c1,1.48,0), oxygen=add(carbon,.608,1.05), amine=add(carbon,.675,-1.17);
    const side=[carbon,oxygen,amine];
    const delay=abs(j)*.28+.05*j;
    const start=j===0?1.02:2.47+delay;
    // 가운데 원자 셋이 처음 맞닿을 때 모이는 속도를 잠시 낮춘다.
    const u=ease(start,start+(j===0?2.56:1.87),t);
    const branch=j===0?u+.093*sin(2*PI*u):u;
    const backbone=ease(start+(j===0?.89:.44),start+(j===0?2.24:2.02),t);
    const fine=between(move(origin,.21*backbone,0,0),[j*1.89,.52*sin(j*2.12+.28*t),3.83],join);
    const middle=between(move(add(carbon,.42,0),-.37*branch,0,0),move(fine,.13,.58*q[1],.52*q[2]),join);
    const p=between(c0,fine,backbone), r=between(c1,fine,backbone);
    const group=side.map(atom=>between(atom,middle,branch));
    const pigment=between(C.bright,C.deep,.12+.42*branch);
    const dark=between(C.blue,C.ink,.46);
    const bond=between(C.mist,C.blue,.51);
    const r0=mix(.105,.139,join);
    if(last)line(last,p,r0,bond,visible);
    last=r;
    line(p,r,.124,dark,visible);
    line(r,group[0],r0,bond,visible);
    line(group[0],group[2],.10,pigment);
    for(const sign of [-1,1]){
      const shift=q.map((v,i)=>.107*sign*(v*.866-h[i]*.5)*(1-branch));
      line(move(group[0],...shift),move(group[1],...shift),.066,pigment);
    }
    const fade=1-ease(.59,.91,branch), r2=.453*fade;
    const set=[C.blue,C.pearl,C.bright];
    const weight=j===0?1:.56+.44*ease(2.5,5.1,t);
    const turn=ease(1,2.21,t)*(1-ease(2.45,3.6,t));
    group.forEach((v,i)=>ball(v,r2*(i===0?1:.93),between(set[i],C.bright,j===0?.72*turn:0),weight));
    for(const v of [p,r]) ball(v,.46*(1-ease(.55,.91,backbone)),dark,weight);
    // 중심에서 한 알이 자라면서 마지막 세 원자의 윤곽을 받아 낸다.
    ball(middle,mix(.73,.183,join)*ease(.25,.94,branch),pigment,visible);
    ball(fine,mix(.695,.231,join)*ease(.28,.94,backbone),C.ink,visible);
  }
}

const nx=4, ny=3, nz=3;
const serial=(x,y,z)=>x+nx*(y+ny*z);
const cubeNodes=[],cubeBonds=[];
for(let k=0;k<nz;k++)for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
  const n=serial(i,j,k);
  const p=[(i-1.5)*2.82+.38*sin(n*2.16),(j-1)*3.94+.44*sin(2.52*n),(k-1)*3.61+.4*sin(1.87*n)];
  const face=k===nz-1, mid=face&&j===1;
  if(mid){
    p[0]=[-4.96,-3.78,3.78,4.96][i]; p[1]=i===1?.6:i===2?-.67:.91*cos(i);
    p[2]=3.83;
  }
  cubeNodes.push(p);
  if(i>0) cubeBonds.push([n-1,n,0]);
  if(j>0) cubeBonds.push([n-nx,n,(i+k)%2?1:0]);
  if(k>0) cubeBonds.push([n-nx*ny,n,(i+j)%2?2:0]);
  if(i&&j&&!(mid&&i===2)) cubeBonds.push([n-nx-1,n,(k+j+i)%2?3:2]);
}
const left=serial(1,1,2),right=serial(2,1,2);
const weave=(s,t,group)=>{
  const begin=group===0?6.19+1.33*((s*.618)%1):10.28+(group-1)*2.59+.23*((s*.703)%1);
  return ease(begin,begin+(group===0?.67:.58),t);
};
function thread(draw,C,A,B,width,amp,seed,t,opacity,focus,n=24) {
  if(opacity<=.001)return;
  const {line,ball}=draw;
  const color=between(C.mist,C.blue,focus), shade=between(color,C.ink,.24*focus);
  let last=A;
  const lean=abs(B[0]-A[0])>abs(B[1]-A[1])?1:.31;
  const drift=.27*sin(t*.82+seed);
  for(let j=1;j<=n;j++){
    const f=j/n, h=PI*f, a=amp*sin(h);
    const yz=sin(3*h+seed+drift)+.22*sin(6*h+.84*seed-.13*t);
    const bend=sin(4*h+seed+.47*t);
    const p=move(between(A,B,f),a*(1.2-lean)*bend,a*lean*yz,a*(cos(3*h+seed-.16*t)+.25*bend));
    line(last,p,width,shade,opacity);
    if(j%2===0)ball(p,width*1.31,color,opacity);
    last=p;
  }
}
export function weaveCube(draw,C,face,t,load) {
  const nodes=cubeNodes.map(([x,y,z],i)=>{
    const p=face.place(x,y,z);
    if(i!==left&&i!==right)return p;
    const j=i===left?-2:2;
    return between([j*1.89,.52*sin(j*2.12+.28*t),3.83],p,ease(6.68,7.96,t));
  });
  const appear=ease(6.18,7.44,t);
  const vis=nodes.map(()=>0);
  for(let i=0;i<cubeBonds.length;i++){
    const [a,b,group]=cubeBonds[i], show=weave(i,t,group);
    if(a===left&&b===right||!show)continue;
    const A=nodes[a],B=nodes[b];
    const z=.5*(cubeNodes[a][2]+cubeNodes[b][2]);
    const front=ease(-4.5,4,z), weight=show*(.27+.65*front);
    const carry=ease(1.77,3.51,abs(cubeNodes[a][0]-cubeNodes[b][0]))*load;
    thread(draw,C,A,B,.059+.038*front,.68-.56*carry,i*2.14,t,weight,.18+.59*front+.21*carry);
    vis[a]=max(vis[a],show);vis[b]=max(vis[b],show);
  }
  nodes.forEach((p,i)=>{
    const v=ease(-4.3,3.3,cubeNodes[i][2]);
    draw.ball(p,.234+.103*v,between(C.mist,C.link,.34+.66*v),vis[i]*(.5+.5*v));
  });
  // 첫 가닥은 확대 화면에서 보던 다섯 구슬을 그대로 지나며 양쪽 가교점에 묻힌다.
  const keep=1-ease(6.79,7.85,t);
  const n=48;
  let last;
  for(let k=0;k<=n;k++){
    const f=k/n,h=PI*f,j=f*4-2;
    const p=move(between(nodes[left],nodes[right],f),0,(1-load*.93)*sin(h)*(.92*sin(4*h+.3*t)+.18*sin(9*h)),.36*sin(3*h));
    const a=between(p,[j*1.89,.52*sin(j*2.12+.28*t),3.83],keep);
    if(last)draw.line(last,a,.145,C.ink,appear);
    if(k%2===0)draw.ball(a,.178,C.blue,appear);
    last=a;
  }
}


// 두 시편은 같은 가교점과 같은 길이의 대표 사슬을 쓴다.
// 선택한 두 끝 사이의 거리만 바꾸며, 앞쪽에 힘이 걸리는 가닥을 따로 그린다.
export function strip(draw,C,face,t,limits,open,load,small=false) {
  const [L,Y,Z]=limits, rear=[], fore=[];
  for(let k=0;k<2;k++){
    const row=k?fore:rear;
    for(let i=0;i<6;i++){
      for(let j=0;j<2;j++){
        const a=i*1.72+j*.65;
        const x=L*((i/5-.5)*1.74+.057*sin(a+.59*k));
        const y=Y*((j?1:-1)*(k?.58:.46)+.13*cos(a*3.2+.35*t+k));
        const z=Z*((k?-.093:-.61)+.14*sin(a+.27*t));
        row.push(face.place(x,y,z));
      }
    }
    for(let i=0;i<row.length;i++){
      const p=row[i];
      const dye=between(C.mist,C.link,k?.63:.35);
      draw.ball(p,k?.239:.21,dye,k?.77:.5);
      if(i<10) {
        const bend=1-load*open*.86;
        thread(draw,C,p,row[i+2],.085,.59*bend+.17,3.34*i+k,t,k?.69:.45,.38+.26*k);
      }
      if(k)thread(draw,C,p,rear[i^1],.065,.75,i*1.91,t,.37,.36);
      if(i%2===0||i%3===0&&i<10){
        thread(draw,C,p,row[i+1],.067,.62,i*2.42+k,t,k?.44:.31,.29+.13*k);
      }
    }
  }
  const d=L*mix(.167,.434,open), z=Z*.17;
  const ends=[face.place(-d,0,z),face.place(d,0,z)];
  const N=110;
  const taut=.35+.65*open;
  const strand=arcChain(...ends,1.528*L,t,.14,N,1.52-1.38*open,.72+.37*open,1-.49*open);
  for(let i=0;i<2;i++){
    const base=ends[i];
    draw.ball(base,small?.56:.46,C.link);
    for(let q=0;q<2;q++){
      const far=fore[(i?8:2)+q];
      thread(draw,C,base,far,.102,.56,3.5*i+.82*q,t,.86,.72);
    }
  }
  const dye=between(C.blue,C.ink,.24+.76*taut);
  for(let i=1;i<=N;i++){
    const a=strand[i-1], b=strand[i];
    const c=between(dye,C.mist,ease(.89,-.58,b[2])*.39);
    draw.line(a,b,small?.201:.167,c);
    if(i%2===0)draw.ball(move(b,.055*cos(i),.076*sin(i*1.8),.08),.142,c);
  }
}
