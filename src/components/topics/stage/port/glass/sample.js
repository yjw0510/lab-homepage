/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/sample.js by integration/port-topics.mjs. Edit it there. */
import {mixSets,readSets,pairUp} from "./systems.js";
import {shifts} from "./dynamics.js";
import {shake,drift,sampleTime,seed} from "./motion.js";
import {radius} from "./metal.js";

const clamp=x=>Math.min(1,Math.max(0,x));
const ease=x=>(x=clamp(x),x*x*(3-2*x));
const soften=(a,b)=>.5*(a+b+Math.sqrt((a-b)**2+.0009));
const phase=i=>Math.sin(17.283*i+31.271)*.5+.5;
export const smoothAt=(data,k,u,stride=1,i=0)=>{
  const a=i+stride*k, r=data[a], s=data[a+stride];
  const left=k?data[a-stride]:r, right=data[a+2*stride]??s;
  return r+.5*u*(s-left+u*(2*left-5*r+4*s-right+u*(3*(r-s)+right-left)));
};

/* 비율이 0인 표본은 양쪽 모두 결함 없는 삼각 격자로 만든다.
   구릿빛 원자의 자리는 저장된 혼합물의 한 단면과 격자를 대응시켜 정한다. */
export function specimens(buffer,m) {
  const right=mixSets(buffer,m).find(s=>s.ratio===m.show);
  const coords=right.x.slice(2*m.n,4*m.n);
  for(let i=0;i<coords.length;i++) coords[i]=(coords[i]-m.box[i%2]/2)*1.06;
  const lattice=[];
  for(let j=-7;j<=7;j++) for(let i=-11;i<=11;i++){
    lattice.push(1.044*(i+.5*(j&1)),j*.90413);
  }
  const count=lattice.length/2;
  const matched=pairUp(lattice,count,new Uint8Array(count),coords,m.n,new Uint8Array(m.n),10,7);
  const sites=[];
  for(let i=0;i<count;i++){
    const x=lattice[2*i],y=lattice[2*i+1], id=matched[i];
    if(Math.abs(x)>9 || Math.abs(y)>5.9) continue;
    const a=id<0?x:coords[2*id],b=id<0?y:coords[2*id+1];
    const small=id>=0 && right.kind[id+m.n];
    const rank=small?.025+.303*phase(i+16):.373+.627*phase(i*5+1);
    sites.push({i,x,y,dx:a-x,dy:b-y,rank});
  }
  return sites;
}

export function twins(draw,sites,t,ratio,layout,opacity=1) {
  const {hx,hy,gap}=layout;

  for(const side of [-1,1]) for(const {i,x,y,dx,dy,rank} of sites){
    const rim=(Math.abs(x)/hx)**4+(Math.abs(y)/hy)**4;
    if(rim>1.31) continue;
    const id=(i+(side>0?400:0))*2;
    const hot=(1-ease((t-2.82-.23*x-.13*y-.39*seed(id))/4.46))*ease(ratio/.09);
    const amount=side<0?0:ratio, copper=amount>=rank?1:0;
    const onset=.032*(1+seed(i+571));
    const disorder=side<0?0:ease((amount-onset)/(.324-onset));
    const jit=.022+.092*hot;
    const neighbor=1-ease((Math.hypot(x,y)-1.11)/.71);
    const focus=ease((t-6.14)/1.55)*(1-ease((t-9.45)/1.76))+.82*ease((t-11.56)/2.42);
    const sweepAngle=(Math.atan2(y,x)+Math.PI)/(2*Math.PI);
    const light=neighbor*focus*ease((t-6.29-1.2*sweepAngle)/.65);
    const dim=.25*ease(.96*rim)+.86*(1-neighbor)*focus-.86*light;
    const alpha=opacity*(1-ease((rim-1.015)/.28));
    const sweep=hot*(.31*drift(id,t)+.19*drift(Math.round(2*y)+199,t));
    const local=disorder+(1-disorder)*.41*ease((amount-rank+.023)/.17);
    const a=x+dx*(hot*.72*(1-local)+local)+sweep+jit*shake(id,t);
    const b=y+dy*(hot*.72*(1-local)+local)+hot*.31*drift(id+693,t)+jit*shake(id,t,1);
    const z=hot*.32*drift(id+192,t)+disorder*.082*Math.sin(i)+.51*jit*shake(id,t,2);
    const X=a+side*(hx+gap);
    // 표본이 교체될 때는 고정된 두 구를 서로 다른 깊이에서 교대한다.
    const swap=ease((amount-rank+.024)/.048);
    if(swap===0 || swap===1) draw.atom(X,b,z,copper,0,alpha,dim,id+copper);
    else {
      draw.atom(X-.08*swap,b+.33*swap,z-.43*swap,0,0,alpha*(1-swap),dim,id);
      draw.atom(X+.08*(1-swap),b-.33*(1-swap),z-.43*(1-swap),1,0,alpha*swap,dim,id+1);
    }
  }
}

export function record(buffer,meta) {
  const {x,frames}=readSets(buffer,meta)[0];
  if(meta.force){
    // 0.4초에 걸쳐 앞뒤 기록을 고르게 섞어 한 칸의 튐이 시선을 뺏지 않게 한다.
    const step=2*meta.n, raw=x.slice();
    for(let i=0;i<step;i+=2){
      let closest=Infinity;
      for(let k=0;k<frames;k++){
        const dx=raw[k*step+i]-meta.p[k],dy=raw[k*step+i+1]-meta.y;
        closest=Math.min(closest,dx*dx+dy*dy);
      }
      const amplitude=1-.93*ease((Math.sqrt(closest)-3.42)/3.98);
      for(let j=i;j<=i+1;j++) for(let k=0;k<frames;k++){
        let sum=0;
        for(let z=-3;z<=3;z++) sum+=(4-Math.abs(z))*raw[Math.max(0,Math.min(frames-1,k+z))*step+j];
        x[k*step+j]=raw[j]+amplitude*(sum/16-raw[j]);
      }
    }
  }
  // 한 원자가 상자 경계를 넘더라도 반대쪽에 순간적으로 나타나지 않도록
  // 처음 고른 복제본을 계속 따라간다. 전단은 판 전체와 개별 이동을 분리한다.
  const cx=meta.force?(meta.p[0]+meta.p.at(-1))*.5:meta.box[0]/2;
  const cy=meta.force?meta.y:meta.box[1]/2;
  for(let i=0;i<2*meta.n;i+=2){
    const dx=cx+meta.box[0]*Math.round((x[i]-cx)/meta.box[0]);
    const dy=cy+meta.box[1]*Math.round((x[i+1]-cy)/meta.box[1]);
    for(let k=0;k<frames;k++){
      const j=i+k*2*meta.n;
      if(meta.force){x[j]-=dx; x[j+1]-=dy;}
      else x[j]-=meta.strain[k]*x[j+1];
    }
  }
  if(!meta.force){
    // 전단 자체는 그대로 두고, 이웃과의 상대 이동만 여러 칸에 걸쳐 이어 준다.
    const raw=x.slice(),step=2*meta.n;
    for(let k=0;k<frames;k++)for(let i=0;i<step;i++){
      let a=0;
      for(let j=-3;j<=3;j++)a+=(4-Math.abs(j))*raw[Math.max(0,Math.min(frames-1,k+j))*step+i];
      x[k*step+i]=a/16;
    }
  }
  const shift=meta.force?shifts(x,meta.n,frames,4,4):null;
  return {...meta,x,frames,shift};
}
// 두 앞뒤 칸의 기울기를 함께 쓴다. 각 원자의 시각은 따로 구한다.
export function shear(draw,d,t,opacity) {
  const r=t<2.74?.5*ease((t-.36)/2.38):.5+.5*ease((t-2.74)/2.85);
  const [w,h]=d.box, g=.24*(1-2*Math.abs(r-.5));
  const w0=r*(d.frames-1);
  for(let i=0;i<d.n;i++) {
    const v=sampleTime(i,w0,d.frames-1),k=Math.min(d.frames-2,Math.floor(v));
    const x=smoothAt(d.x,k,v-k,2*d.n,2*i),y=smoothAt(d.x,k,v-k,2*d.n,2*i+1);
    const a=x-w/2,b=y-h/2;
    if(Math.abs(a)>10 || Math.abs(b)>5.8) continue;
    const slip=Math.hypot(x-d.x[2*i],y-d.x[2*i+1]);
    const edge=ease((9.36-Math.abs(a))/.68)*ease((5.2-Math.abs(b))/.5);
    draw.atom(a+1.83*g*b+.032*shake(i,t),b+.032*shake(i,t,1),
      .047*Math.cos(i*2.2)+.018*shake(i,t,2),+(i>=d.big),
      ease((slip-.58)/.36)*ease((t-2.24-.16*seed(i))/1.63),opacity*edge,0,i);
  }
}

export function travel(draw,d,u,time,opacity=1,force=0) {
  const span=d.p.at(-1)-d.p[0],px=span*(u-.5), w=u*(d.frames-1);
  const reach=ease(u*4.8), rx=draw.view.x;
  draw.bead(px,0,.05,opacity);
  for(let i=0;i<d.n;i++) {
    const g=sampleTime(i,w,d.frames-1),k=Math.min(d.frames-2,Math.floor(g));
    const x=smoothAt(d.x,k,g-k,2*d.n,2*i)+.032*shake(i,time);
    const y=smoothAt(d.x,k,g-k,2*d.n,2*i+1)+.032*shake(i,time,1);
    const dx=x-px,r=Math.sqrt(dx*dx+y*y),ux=dx/r,uy=y/r,type=+(i>=d.big);
    const touch=2.45+radius(type);
    const trail=ease((-ux-.23)/.71)*ease((7.57-r)/4.68)*reach;
    const pile=ease((ux-.28)/.72)*ease((5.3-r)/2.36);
    const delta=soften(touch+.008-r,-.153*pile);
    const a=x+delta*ux-.98*trail,b=y+delta*uy+.16*trail*uy;
    const displace=smoothAt(d.shift,k,g-k,d.n,i);
    const moving=ease((displace-.41)/.49)*ease((6.1-r)/2.4)*ease(u/.041);
    const dim=.52*ease((r-3.44)/5);
    draw.atom(a,b,.105*Math.sin(i*3.84)+pile*.13+.019*shake(i,time,2),type,moving,opacity,dim,1800+i);
  }
  if(force>0){
    const length=Math.min(px-rx+(draw.view.cx-8)/draw.view.s-2.24,force*.05);
    if(length>.06) draw.vector(px-2.20,0,1.25,-length,Math.max(.075,2.32/draw.view.s),[.45,.005,.024]);
  }
}
