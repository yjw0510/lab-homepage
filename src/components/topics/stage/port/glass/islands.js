/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/islands.js by integration/port-topics.mjs. Edit it there. */
import {shake,seed,drift} from "./motion.js";
import { radius } from "./metal.js";

const ease=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
const hash=i=>{ const k=Math.sin(i*452.175+3)*784.6; return k-Math.floor(k); };
const lerp=(a,b,u)=>a+(b-a)*u;
const norm=(x,y)=>Math.sqrt(x*x+y*y);
const red=[.515,.009,.036];

/* 섬의 모양은 같은 크기의 타원으로 반복하지 않는다. 경계에서 이웃 섬까지
   거리가 같도록 자른 뒤, 모서리를 둥글리고 굽은 길의 길이를 다시 잰다. */
function perimeter(cx,cy,seeds){
  let points=[[-10,-10],[10,-10],[10,10],[-10,10]];
  for(const [x,y] of seeds){
    const dx=x-cx,dy=y-cy,d=norm(dx,dy);
    if(d<.1 || d>21) continue;
    const next=[];
    const level=([a,b])=>(a*dx+b*dy)/d-.5*d+.48;
    points.forEach((a,i)=>{
      const b=points[(i+1)%points.length],p=level(a),q=level(b);
      if(p<=0) next.push(a);
      if((p<0)!==(q<0)) next.push([lerp(a[0],b[0],p/(p-q)),lerp(a[1],b[1],p/(p-q))]);
    });
    points=next;
  }
  for(let k=0;k<4;k++){
    const out=[];
    points.forEach(([x,y],i)=>{
      const b=points[(i+1)%points.length];
      for(const u of [.21,.79]) out.push([lerp(x,b[0],u),lerp(y,b[1],u)]);
    });
    points=out;
  }
  let distance=0;
  const path=[];
  for(let i=0;i<=points.length;i++){
    const [a,b]=points[i%points.length],x=cx+a,y=cy+b;
    const u=x+.44*Math.sin(.86*y+.22*x),v=y+.37*Math.sin(.89*x-.3*y);
    if(i) distance+=norm(u-path.at(-1)[0],v-path.at(-1)[1]);
    path.push([u,v,distance]);
  }
  // 같은 호 길이로 다시 나눈 뒤 네 점에서 접선을 구한다.
  const n=Math.round(distance/.956), xs=[],ys=[];
  for(let k=0,i=0;k<n;k++){
    const d=distance*k/n;
    while(path[i+1][2]<d) i++;
    const a=path[i],b=path[i+1],v=(d-a[2])/(b[2]-a[2]);
    xs.push(lerp(a[0],b[0],v)); ys.push(lerp(a[1],b[1],v));
  }
  return {xs,ys,n,cx,cy};
}
function cubic(a,k,n,f) {
  const p=a[(k+n-1)%n],q=a[k],r=a[(k+1)%n],s=a[(k+2)%n];
  return q+.5*f*(r-p+f*(2*p-5*q+4*r-s+f*(3*(q-r)+s-p)));
}
export function sites(meta) {
  const out=[], [w,h]=meta.box;
  for(let i=0;i<meta.n;i++){
    const x=meta.x[2*i]-w/2,y=meta.x[2*i+1]-h/2;
    for(let a=-1;a<=1;a++) for(let b=-1;b<=1;b++){
      const u=x+w*a,v=y+h*b;
      if(Math.abs(u)<27 && Math.abs(v)<16) out.push([u,v,+(i>=meta.big),i+meta.n*(a+1+3*(b+1))]);
    }
  }
  return out;
}

export function islands(places) {
  const seeds=[],loops=[];
  for(let j=-3;j<=3;j++) for(let i=-4;i<=4;i++){
    const q=i+9*j;
    seeds.push([i*9.4+4.1*(j&1)+2.85*(hash(q)-.5)+.5,j*7.47+3.07*(hash(q+71)-.5)-.33,i+j]);
  }
  for(const [x,y,m] of seeds) if(Math.abs(x)<29&&Math.abs(y)<20){
    const ring=perimeter(x,y,seeds);
    ring.start=1.08+hash(x)*2.48; ring.dir=(m&1)?1:-1;
    ring.vel=.91+.51*hash(y);
    ring.kinds=Array.from({length:ring.n},(_,j)=>+(hash(x+j)<.34));
    loops.push(ring);
  }
  const still=places.filter(([x,y,c])=>{
    for(const r of loops){
      if(Math.abs(x-r.cx)>8 || Math.abs(y-r.cy)>8) continue;
      for(let j=0;j<r.n;j++) {
        const dx=x-r.xs[j],dy=y-r.ys[j];
        if(dx*dx+dy*dy<(c?.51:.66)) return false;
      }
    }
    return true;
  });
  return {still,loops};
}

// 측정하는 동안 카메라를 고정한다. 수평축은 거리와 같은 비율로 늘어난다.
export function route(t,span) {
  const u=Math.max(0,Math.min(1,(t-4.8)/15.2));
  return {u,px:(u-.5)*span};
}
export function archipelago(draw,field,t,temp,pass,strength,manual=false) {
  const {px,u}=pass, mobile=ease((temp-.21)/.21);
  const elapsed=manual?(pass.age??t):t;
  draw.bead(px,0,.2);
  function place(x,y,c,blue,id){
    const dx=x-px, d=norm(dx,y);
    let z=.047*Math.sin(id*3.77)+.016*shake(id,t,2);
    if(d<7.5){
      const r=2.45+radius(c);
      // 탐침의 중심을 정면으로 만나는 원자는 뒤로 비켜 보이지 않는 동안에도
      // 계속 같은 곡선을 따른다. 반대편으로 한 프레임 만에 넘어가지 않는다.
      const depth=1.21*ease((2.7-Math.abs(y))/2.39)*ease((6.9-d)/3.3);
      const l=Math.sqrt(d*d+depth*depth),next=Math.sqrt(l*l+r*r*ease((7.5-d)/3.9));
      const front=ease((dx+.68)/1.91), behind=ease((-dx-.27)/1.37);
      const k=Math.max(r+.012,next-.19*front*ease((7.5-d)/2))/l;
      x=px+k*dx-behind*.86*ease((6.-d)/4.8)*ease(u*5);
      y*=k;
      z+=.13*front*ease((5-d)/3)-k*depth;

    }
    draw.atom(x,y,z,c,blue,1,.18*ease((Math.abs(y)-4.8)/6),id);
  }
  for(const [x,y,c,i] of field.still){
    const q=.021+.053*ease((temp-.56)/.37);
    place(x+q*shake(i,t),y+q*shake(i,t,1),c,0,i);
  }
  let atomId=5000;
  for(const {start,dir,vel,kinds,n,xs,ys,cx} of field.loops) {
    const chain=atomId;
    for(let j=0;j<n;j++){
      // 가까운 원자의 빠른 움직임은 이어지되 시작 시각과 굽이에서의 속도는 다르다.
      const age=Math.max(0,elapsed-start-.23*seed(atomId)),ramp=ease(age/1.57);
      const advance=dir*vel*ramp*(.91*age+.18*drift(chain,elapsed*.82)+.135*drift(atomId,elapsed*1.64));
      const w=(j+advance+2*n)%n,k=Math.floor(w),a=w-k;
      const x=cubic(xs,k,n,a),y=cubic(ys,k,n,a);
      const jitter=.021+.029*mobile;
      place(x+jitter*shake(atomId,t),y+jitter*shake(atomId,t,1),kinds[j],ramp*mobile,atomId++);
    }
  }
  const l=(2.3*strength+.42)*ease(u*18);
  if(l>.03) draw.vector(px-2.16,0,1.33,-l,Math.max(.133,2.12/draw.view.s),red);

}

/* 탐침 앞쪽의 폭 안에서 제자리를 지키는 원자와 띠에 속한 원자를 센다.
   각 원자는 중심에서 멀수록 적게 센다. 같은 표본의 서로 다른 출발점에서
   수평으로 500번 끈다. 그중 첫 번째 경로를 화면에 그린다. */
export function resistance(field) {
  const pitch=.125, width=409, rows=49;
  const still=new Float32Array(rows*width),moving=new Float32Array(rows*width);
  function add(xs,x,y,c) {
    const ix=(x+25.5)/pitch,jy=y*3+24;
    for(let j=Math.max(0,Math.ceil(jy-3.8));j<=Math.min(rows-1,jy+3.8);j++){
      const w=(1-((j-jy)/3.8)**2)**2;
      for(let i=Math.max(0,Math.ceil(ix-5.5));i<=Math.min(width-1,ix+5.5);i++){
        xs[j*width+i]+=(c?.6:1)*w*(1-((i-ix)/5.5)**2)**2;
      }
    }
  }
  for(const [x,y,c] of field.still)add(still,x,y,c);
  for(const {xs,ys,kinds} of field.loops)xs.forEach((x,j)=>add(moving,x,ys[j],kinds[j]));
  return (x,row)=>{
    const u=(x+25.5)/pitch,i=Math.floor(u),j=row*width+i;
    const a=lerp(still[j],still[j+1],u-i),b=lerp(moving[j],moving[j+1],u-i);
    // 밀집도와 정지한 원자의 비율이 커질수록 저항이 커진다.
    return .105+.26*a/(a+b+.04)+.355*(a+.34*b);
  };
}
export function traces(span,sample) {
  const paths=Array.from({length:500},(_,j)=>{
    const row=j?(j*31)%49:24, shift=j?((j*107)%499/498-.5)*18.8:0;
    return Array.from({length:81},(_,k)=>{
      const u=k/80;
      return [u,sample(span*(u-.5)+2.8+shift,row)];
    });
  });
  const average=paths[0].map(([x],i)=>[x,paths.reduce((s,path)=>s+path[i][1],0)/paths.length]);
  return {one:paths[0],others:paths.slice(1,5),average};
}
