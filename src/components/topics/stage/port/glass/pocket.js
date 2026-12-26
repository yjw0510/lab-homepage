/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/pocket.js by integration/port-topics.mjs. Edit it there. */
import {shake,seed} from "./motion.js";
import {radius} from "./metal.js";
import {friction} from "./dynamics.js";

const ease=x=>(x=Math.min(1,Math.max(0,x)),x*x*(3-2*x));
const between=(a,b,u)=>a+(b-a)*u;
const steel=[.043,.057,.085], red=[.49,.008,.031], blue=[.018,.22,.64];
const speed=.02, duration=7.65;
// 적분한 거리와 미분한 속도를 한 식에서 얻는다. 느려진 뒤에도 조금씩 나아간다.
function pull(s) {
  const l=1.45,h=4.95,r=.035,k=Math.max(0,Math.min(1,(s-l)/(h-l)));
  const offset=t=>t-(1-r)*((h-l)*(k*k*k-.5*k**4)+Math.max(0,t-h));
  return {v:speed*(1-(1-r)*ease(k)), dist:offset(s)/((l+h)/2*(1-r)+duration*r)};
}

export function timing(at,t,temp,fit,touched,still) {
  if(at===2){
    // 같은 사건을 확대해 보는 동안에는 저항을, 그 뒤에는 온도별 변위를 본다.
    const time=still ? 8.6 : t, open=touched || still ? ease((temp-.34)/.33) : 1;
    const gate=ease((time-3.73)/1.96)*open, exit=ease((time-5.20)/3.58)*open;
    const p=-4.18+.79*time/14;
    return {at,t:time,p,gate,exit,heat:ease((temp-.23)/.75),f:0,v:0,fade:1};
  }
  const reset=ease((t-duration)/1.65), s=t<=duration?t:Math.min(duration,Math.max(0,t-duration-1.65));
  const {v,dist}=pull(s), hot=ease((temp-.395)/.37);
  const fraction=t>duration && t<duration+1.65?1-reset:dist;
  const gate=between(ease((s-4.44)/1.18),ease((s-1.38)/1.8),hot);
  const exit=between(.755*ease((s-5.31)/2.3),ease((s-2.61)/2.9),hot);
  let state={at,t:s,p:-5.84+fraction*2.47,gate,exit,heat:hot,v,f:friction(fit,v,temp),fade:1};
  if(t>duration && t<duration+1.65){
    state.repeating=true; state.gate=1-reset; state.exit=(1-reset)*between(.755,1,hot); state.fade=1-ease((t-duration)/.36);state.v=speed*(.035+.965*reset);
    state.f=friction(fit,state.v,temp);
  } else if(t>=duration+1.65) state.fade=ease(s/.4);
  return state;
}

/* 두 우리에 걸쳐 있는 문은 0번과 1번 이웃이다. 원자가 떠날 자리에 있던
   이웃(8번)부터 한 칸 비킨다. 같은 두 이웃 뒤로 새 테가 닫힌다. */
const nodes=[
  [.91,-.50,0], [.86,.52,0], [-.07,1.01,1], [-.91,.49,0], [-.87,-.53,0],[.04,-1.02,1],
  [1.79,-.92,1],[1.84,.94,0],[1.84,-.035,1],[2.73,-.63,0],[2.79,.53,0]
];
const left=[0,1,2,3,4,5],right=[9,10,7,1,0,6];
function point(j,state,t) {
  const {gate,exit,heat,p}=state;
  const delay=seed(j+35)*.087*gate*(1-gate);
  const bend=(gate+delay)*(1-ease((exit-.68)/.32)), shift=ease((exit+.055*gate)/.8);
  const press=ease((p+4.14)/.77);
  let [x,y,c]=nodes[j], side=y<0?-1:1;
  switch(j) {
    case 0:case 1: x+=.09*bend+.075*exit; y+=side*(.57*bend+.042*exit); break;
    case 2:case 5: x+=.06*press; y+=side*(.34*bend+.15*press);break;
    case 3:case 4: x+=.335*press; y+=side*.335*press;break;
    case 6:case 7: x+=.16*bend+.08*exit; y+=side*(.31*bend+.125*exit);break;
    case 8: x+=1.98*shift; y+=.15*Math.sin(Math.PI*shift);break;
    default: x+=.38*bend+.11*exit; y+=side*(.48*bend-.062*exit);
  }
  const a=.022+.035*heat;
  return [x+a*shake(j+5000,t),y+a*shake(j+5000,t,1),.045*Math.sin(j*4.2)+.45*a*shake(j+5000,t,2),c];
}
function center(time,exit,heat) {
  const jitter=(.072+.059*heat)*(1-.79*Math.sin(Math.PI*exit));
  return [.082+exit*1.836+jitter*shake(5020,time),
    .093*Math.sin(Math.PI*exit*2)+jitter*shake(5020,time,1),.052+.054*Math.sin(Math.PI*exit)+.36*jitter*shake(5020,time,2)];
}

export function pocket(draw,field,state,time) {
  const {gate,exit,heat,t,p,at,fade,v,f}=state, close=at===2;
  const ring=nodes.map((_,j)=>point(j,state,time));
  const fresh=ease((exit-.78)/.22), old=1-ease((exit-.62)/.36);
  const writing=close?ease((t-.62)/2.26):ease(t/1.1);
  const focus=close?.74:.47;
  draw.bead(p,0);
  const press=ease((p+4.14)/.77);
  for(const [x0,y0,c,id] of field){
    let x=x0, y=y0;
    const dx=x-p, h=Math.hypot(dx,y);
    if(h<4.6) {
      const min=2.47+radius(c);
      const dist=Math.max(min,h+.28*ease((4.58-h)/1.65));
      x=p+(dist/h)*dx; y*=dist/h;
    }
    const near=Math.hypot(x-1.21,y);
    y+=Math.sign(y)*(.18*press+.23*gate)*ease((3.8-near)/1.76);
    x+=.37*exit*ease((5.85-x)/2.8)*ease((x-2.5)/1.1)*ease((2.46-Math.abs(y))/1.45);
    const amp=.026+.061*heat;
    x+=amp*shake(id,time);y+=amp*shake(id,time,1);
    const dim=Math.min(1,focus+.32*ease((near-1.9)/2.8));
    draw.atom(x,y,-.13+.11*Math.sin(id*2.59)+amp*.57*shake(id,time,2),c,0,1,dim,id);
  }
  for(let j=0;j<ring.length;j++) {
    const [x,y,z,c]=ring[j], light=Math.max(left.includes(j)?old:0,right.includes(j)?fresh:0);
    draw.atom(x,y,z,c,j===8&&!state.repeating?.84*ease((exit+.055*gate)/.1)*(1-ease((exit-.59)/.2)):0,1,(1-light)*focus*.72,5000+j);
  }
  const hero=center(time,exit,heat), moving=state.repeating?0:ease((exit+.01)/.087)*(1-fresh);
  draw.atom(...hero,0,moving,1,0,5020);
  /* 가는 테가 원자의 표면을 따라 올라왔다가 접점에서는 낮아진다. 두 이웃이
     떨어지는 만큼 두께를 줄여 열린 부분을 따라 그리지 않는다. */
  function rim(ids,strength,reveal) {
    const w=close?.032:.046;
    const angle=draw.view.tilt*Math.PI/180, sine=Math.sin(angle), cosine=Math.cos(angle);
    for(let k=0;k<ids.length;k++){
      const a=ring[ids[k]], b=ring[ids[(k+1)%ids.length]];
      const mouth=(ids[k]+ids[(k+1)%ids.length]===1);
      const span=Math.hypot(a[0]-b[0],a[1]-b[1]),part=ease(reveal*ids.length-k);
      const alpha=strength*(mouth?1-ease((span-1.09)/.47):1);
      if(alpha<.015 || part<.01) continue;
      const path=[];
      for(let i=0;i<=14;i++){
        const u=i*part/14;
        const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2];
        const length2=dx*dx+(dy*cosine+dz*sine)**2;
        const da=Math.sqrt(Math.max(.016,radius(a[3])**2-length2*u*u));
        const db=Math.sqrt(Math.max(.016,radius(b[3])**2-length2*(1-u)**2));
        const lift=Math.max(da+u*(dy*sine-dz*cosine),db-(1-u)*(dy*sine-dz*cosine))+.024;
        const z=between(a[2],b[2],u)+lift*cosine;
        path.push([between(a[0],b[0],u),between(a[1],b[1],u)-lift*sine,z,w*(.34+.66*alpha),alpha]);
      }
      draw.tube(path,steel);
    }
  }
  rim(left,old,writing); rim(right,fresh,1);
  if(close && t>1){
    const trail=[], span=Math.min(4.6,t);
    for(let i=0;i<=96;i++){
      const u=i/96, ago=span*(1-u), r=Math.min(exit,ease((t-ago-5.20)/3.58));
      const [x,y]=center(time-ago,r,heat);
      const height=.19+.05*Math.sin(r*Math.PI)+.027*Math.sin(ago*3.7);
      trail.push([x,y,height,(.011+.021*u)*(.45+.55*gate),u**.65*(.36+.63*moving)]);
    }
    draw.tube(trail,steel.map((c,i)=>between(c,blue[i],ease(exit/.075)*(1-ease((t-9.1)/1.2)))));
  }
  if(!close){
    const m=draw.view.s,w=Math.max(.082,2.48/m);
    draw.vector(p-2.25,0,1.13,-2.17*f/37,w,red,fade*ease(f/2));
    draw.vector(p+1.74,1.03,1.54,1.74*v/speed,w,steel,fade);
  }
}

export function surround(sites) {
  return sites.filter(([x,y])=>Math.abs(x)<22 && Math.abs(y)<9 &&
    (Math.abs(y)>1.79 || x< -1.67 || x>3.72) && (Math.hypot(x+4.32,y)>2.39));
}
