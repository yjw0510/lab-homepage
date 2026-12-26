/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/chains.js by integration/port-topics.mjs. Edit it there. */
import {mix, ease, between, move} from "./fibers.js";

const {sin,cos,PI,sqrt,abs,max,min}=Math;
const scatter=i=>.5+.5*sin(17.71*i+cos(i*.91));
const sites=[
  [-3.12,2.37,-.15],[-.38,3.21,.6],[3.24,2.09,-.65],
  [-3.76,-.37,.54],[.81,.34,1],[3.66,-.48,.47],
  [-2.86,-2.91,-.54],[-.08,-2.05,.42],[3.4,-2.78,-.32]
];
const groups=[0,0,1,0,1,1,2,2,2];
const three=[[-2.54,1.75,.3],[2.45,.62,.48],[-.55,-2.25,-.1]];
const two=[[-2.72,-.97,-.36],[2.66,1.16,.73]];
const bridges=[[4,5],[3,4],[4,1],[7,4],[0,1],[1,2],[2,5],[3,0],[5,8],[6,3],[8,7],[7,6],[0,4],[8,4],[6,4]];
const coils=[0,1,2,3,4,5,6,7,8,1,5,7];
const unit=(v)=>{const d=Math.hypot(...v)||1;return v.map(x=>x/d);};

// 미셀 안의 소수성 말단. 미셀끼리 합쳐지면 같은 중심과 반지름으로 수렴한다.
function core(draw,C,pos,r,seed,weight,mixed=false,focus=1) {
  const {ball}=draw;
  const tone=between(C.mist,C.link,focus);
  const color=between(C.mist,C.gold,focus);
  const N=mixed?22:16;
  ball(pos,r*.83,between(tone,C.shade,.26),weight);
  for(let i=0;i<N;i++){
    const a=(i+.3)*2.4+seed, z=2*(i+.5)/N-1;
    const s=sqrt(1-z*z), v=.61+.14*scatter(i*3+.031*seed);
    const dir=[s*cos(a),s*sin(a),z];
    const p=move(pos,dir[0]*r*v,dir[1]*r*v,z*r*v);
    const c=mixed?(i%4===1?color:tone):(z<.14&&i%2===0?color:tone);
    ball(p,r*(.31+.095*scatter(i+.039*seed)),between(c,C.shade,.18*(1-z)),weight);
  }
}
export function micelles(draw,C,t,{gap=6.12,tall=1,size=1,offset=[0,0],mini=false,stroke=1}={}){
  const {line,ball}=draw;
  const bind=ease(1.68,4.45,t), merge=ease(5.45,8.58,t), unite=ease(9.13,11.94,t);
  for (let side=0;side<2;side++){
    const shift=(side?1:-1)*gap;
    const point=([x,y,z])=>[shift+x*size,offset[side]+size*tall*y,size*z];
    const groupsAt=sites.map((site,i)=>{
      const g=groups[i], h=g===1?1:0;
      const v=side?site:between(between(site,three[g],merge),two[h],unite);
      const seed=side?i:mix(mix(i,.66*g+3.1,merge),.96*h+3.3,unite);
      const extra=side?0:merge*(.23+(1-h)*.18*unite);
      const p=move(v,.10*sin(t*.69+seed*2),.081*cos(t*.51+seed*1.21),.08*sin(seed+.41*t));
      const r=(side?.441:.485)+extra;
      return {p,r,seed,front:p[2]};
    });
    // 왼쪽에서는 합쳐진 중심마다 한 번만 그린다.
    for(let i=0;i<9;i++){
      const {p,r,seed,front}=groupsAt[i];
      const first=[0,2,6].includes(i);
      const visible=side?1:((first?1:1-ease(.77,.998,merge))*(i===6?1-ease(.78,.996,unite):1));
      if(visible*bind>.002)core(draw,C,point(p),size*r*(.35+.65*bind),seed*.82+.066*t,visible*bind,!side,.88+.105*front);
    }
    const count=27;
    for(let j=0;j<count;j++){
      const link=side&&j<bridges.length, idx=link?bridges[j][0]:side?coils[j-bridges.length]:j%9;
      const A=groupsAt[idx], B=link?groupsAt[bridges[j][1]]:A;
      const seed=j*2.4+.45*side, guide=link&&j===0;
      const arrival=ease(1.3+.85*scatter(j+3),3.64+.8*scatter(j),t);
      const depart=guide?4.72:7.58+(j-1)*.249;
      const span=link?ease(depart,depart+(guide?2.7:2.12),t):0;
      const toB=unit(B.p.map((x,k)=>x-A.p[k]));
      const angle=seed+.23*sin(.64*t+j)+.56*sin(seed*5.7);
      // 말단이 떠나며 만드는 활 모양과 같은 미셀로 돌아오는 고리를 보간한다.
      const dir=side&&j===20?angle+1.56:angle+(.4*merge+.37*unite)*(1-side);
      const tilt=sin(j*1.73+2.4);
      const center=move(between(A.p,B.p,span),-.11*sin(PI*span),.44*sin(PI*span),.75*sin(PI*span));
      const r=mix(A.r,B.r,span);
      const w=side?1:1+.195*merge+.125*unite;
      const reach=w*(1.13+.37*scatter(7*j))*(.98+.105*sin(.57*t+seed));
      const hx=side?.52:.65;
      const slope=.61*sin(seed*3.8)+.42*cos(seed*1.91);
      const depth=sin(seed*2.1+.45*cos(t*.52));
      const bendDir=unit([-toB[1],toB[0],.33*tilt]);
      const freeAngle=seed*1.9+.29*t;
      const free=move(sites[idx],.52*cos(seed),.6*sin(seed),.35*cos(j));
      const gamma=guide?1:clampFocus(A.front,tilt,span);
      const dye=between(C.mist,guide?C.ink:C.blue,gamma);
      const brush=stroke*(mini?.105:guide?.083:link?.061:.051)*size;
      const K=mini?34:68;
      let last;
      for(let k=0;k<=K;k++){
        const f=k/K, m=sin(PI*f), e=cos(PI*f), u=f-.5, v=PI*f;
        const root=mix(A.r,r,f)*.34;
        const along=reach*m*(.63+.46*m+.096*sin(2*v+seed)+.049*cos(4*v+seed+.44*t))*(1+.14*depth);
        const width=hx*w*sin(2*v)*cos(.84*depth)+tilt*m*(.22+.14*cos(.62*t+seed));
        const orient=dir+.5*slope*m+.131*cos(2*v+seed+.29*t);
        const flick=(guide?.028:.066)*m*(sin(5*v+.68*t+seed)+.19*sin(9*v-.64*t+seed));
        const loop=[cos(orient)*(along+root)-sin(orient)*width,
          sin(orient)*(along+root)+cos(orient)*width,.96*tilt*m+depth*sin(2*v)];
        const sw=(.45+.14*sin(.7*t+j*1.4))*sin((guide?2.28:2)*v+seed)*m;
        const dx=mix(loop[0],-sw*bendDir[0]+toB[0]*e*root,span);
        const dy=mix(loop[1],-sw*bendDir[1]+toB[1]*e*root,span);
        const dz=mix(loop[2],m*(.65*cos(2*v+j)+.28),span);
        const terminal=min(k-.5,K-k+.5)*50/K;
        const tail=terminal<7;
        let x=mix(A.p[0],center[0],f)+dx+flick*cos(angle+v*2);
        const y=mix(A.p[1],center[1],f)+dy+flick*sin(angle+v*2);
        const z=mix(A.p[2],center[2],f)+dz+.064*sin(5*v+seed)*m+(guide?.55*m:0);
        const loose=move(free,2.43*u*cos(freeAngle)+.28*sin(4*v+seed),1.79*u*sin(freeAngle)+.46*cos(3*v+seed),.51*sin(2*v+.42*t));
        // 두 미셀 사이의 빈 공간으로 왼쪽 고리가 넘어가지 않게 한다.
        if(!side&&unite>0){
          const sign=groups[idx]===1?1:-1;
          x+=sign*unite*.44*Math.log1p(Math.exp((.73-sign*x)/.44));
        }
        const P=point(between(loose,[x,y,z],arrival));
        const unit=Math.floor(terminal);
        const end=side?(unit>=5?C.gold:C.link):(unit===(j%2?2:1)||unit===4?C.gold:C.link);
        const color=tail?between(end,C.shade,.09*arrival):between(dye,C.mist,ease(.18,-1.4,z)*.67);
        if(last) line(last,P,brush*(tail?1.28:1),color,(.68+.32*gamma)*(1-.54*ease(-.05,-1.51,z)));
        if(k===0||k===K)ball(P,brush*1.61,C.link);
        last=P;
      }
    }
  }
}
function clampFocus(z,a,b) {return min(1,.56+.22*z+.15*a+.24*b);}

// 두 사슬의 전체 길이는 같다. 양 끝을 먼저 놓고, 길이를 만족할 때까지 굽이의 크기를 찾는다.
export function arcChain(A,B,L,t,phase,n,fold=0,depth=1,rise=1) {
  const H=Array(n+1), D=new Float32Array(n+1), P=Array(n+1);
  for(let j=0;j<=n;j++){
    const u=j/n, a=PI*u, s=sin(a), q=phase+.36*t;
    H[j]=[
      fold*.43*sin(4*a)*s+.12*sin(6*a+.41*q)*s,
      rise*(sin(4*a+.54*sin(q))*s+.36*sin(7*a-.16*q)*s+.12*sin(11*a+.5*q)*s+.18*sin(2*a)),
      depth*(.73*sin(3*a+.53*q)+.57*sin(6*a-.33*q)+.39*cos(9*a+.18*t))*s
    ];
  }
  const d=B.map((v,k)=>(v-A[k])/n);
  let lo=0,hi=L*.33;
  for(let it=0;it<14;it++){
    const amp=.5*(lo+hi);
    for(let j=1;j<=n;j++){
      const p=H[j],q=H[j-1];
      const x=d[0]+amp*(p[0]-q[0]),y=d[1]+amp*(p[1]-q[1]),z=d[2]+amp*(p[2]-q[2]);
      D[j]=D[j-1]+sqrt(x*x+y*y+z*z);
    }
    if(D[n]<L)lo=amp;else hi=amp;
  }
  for(let j=0;j<=n;j++)P[j]=move(between(A,B,j/n),...H[j].map(v=>v*lo));
  // 구슬을 호의 길이에 따라 놓아 당겨도 한쪽에 몰리지 않는다.
  let q=1;
  const samples=P.map((_,i)=>{
    const d=D[n]*i/n;
    while(q<n&&D[q]<d)q++;
    return between(P[q-1],P[q],(d-D[q-1])/max(.00001,D[q]-D[q-1]));
  });
  // 굽은 구간을 같은 간격으로 다시 이으면 현의 길이만큼 짧아진다.
  // 양 끝을 둔 채 굽이의 크기를 미세 조정해 원래의 호 길이를 회복한다.
  for(let it=0;it<2;it++){
    let length=0,change=0;
    for(let i=1;i<=n;i++){
      const p=samples[i],q=samples[i-1],x=p[0]-q[0],y=p[1]-q[1],z=p[2]-q[2];
      const h=sqrt(x*x+y*y+z*z);
      length+=h;
      change+=h-(x*d[0]+y*d[1]+z*d[2])/max(h,.00001);
    }
    if(abs(L-length)<.0001||change<.0001)break;
    const correction=(L-length)/change;
    for(let i=1;i<n;i++){
      const p=samples[i];
      for(let k=0;k<3;k++)p[k]+=(p[k]-A[k]-d[k]*i)*correction;
    }
  }
  return samples;
}
export function comparison(draw,C,t,pull,space) {
  const {line,ball}=draw;
  const R=12.4*(1+.477*pull);
  for(const side of [0,1]){
    const dist=R*(side?.41:1), y=(side?-1:1)*space;
    const ends=[[-dist*.5,y,0],[dist*.5,y,0]];
    const chain=arcChain(...ends,18.55,t,side?4.1:1.5,122,side?1.6:.25);
    const dye=side?between(C.blue,C.mist,.24):between(C.blue,C.ink,.61*pull);
    for(let k=1;k<chain.length;k++){
      const p=chain[k], tip=min(k,chain.length-k);
      const c=tip<7?between(C.gold,C.link,ease(5,1,tip)):between(dye,C.mist,.45*ease(.04,2.45,-p[2]));
      const r=.132+.009*cos(k*1.69);
      line(chain[k-1],p,r,c);
      if(! (k%2)) ball(move(p,.027*cos(k),.074*sin(k*2.21),.082*cos(k*2.21)),.111,c);
    }
    ends.forEach((p,i)=>{
      core(draw,C,p,.659,i+side*3+.06*t,1);
      // 주변 두 가닥은 같은 가교점에 묻혀 화면 뒤로 이어진다.
      for(const j of [-1,1]){
        let last=p;
        const flip=i?1:-1;
        for(let k=1;k<=60;k++){
          const f=k/60, g=.5*t+5*i+side+2*j;
          const q=move(p,flip*(f*(6.2+side*3)+.36*sin(13*f)*sin(g+3*f)),
            j*(2.78*f+.84*sin(PI*f))+.41*sin(f*12+g)*sin(PI*f),-6*f+.29*sin(f*9));
          const a=1-ease(.12,.89,f);
          line(last,q,.097,between(C.blue,C.mist,.32+.63*f),a*.79);
          last=q;
        }
      }
    });
  }
}
