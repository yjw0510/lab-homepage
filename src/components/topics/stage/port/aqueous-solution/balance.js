/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/balance.js by integration/port-topics.mjs. Edit it there. */
import {math, i, sub, name, o, frac} from "../math.js";

/* 016 Fig. 5. 가장 묽은 두 점을 제외한 방향을 눈으로 구분할 수 있게 벌렸다.
   모식도에서도 두 효과는 별개의 입력이다. D는 두 양의 비에서 구한다. */
export const samples=[
  {label:"NaCl", tint:"na", count:7, span:1.24, duration:1.98},
  {label:"H₂O",  tint:"w",  count:5, span:1,    duration:1},
  {label:"KCl",  tint:"k",  count:3, span:.76,  duration:.46}
];
export const effects=({span,duration})=>{
  const size=span*span, ratio=size/duration;
  return {size:size-1, time:ratio-size, net:ratio-1};
};
export const startClock=2.7, interval=4.2;
const {min,max}=Math;
const ease=(t,a,b)=>{const u=min(1,max(0,(t-a)/(b-a)));return u*u*(3-2*u);};
export const sideEntry=t=>ease(t,1.75,2.55);
const clockTime=math(sub(i("t"),name("relax")));
const length=math(i("ξ"));
const equation=math(i("D"),o("∼"),frac(
  '<mstyle style="color:var(--o)"><msup>'+i("ξ")+'<mn>2</mn></msup></mstyle>',
  '<mstyle style="color:var(--time)">'+sub(i("t"),name("relax"))+'</mstyle>'));

/* 세 그림의 배율은 항상 같다. 위치는 CSS 화소, 높이와 방향은 장면 안에서 위가 양수다. */
const mix=(a,b,f)=>a+(b-a)*f;
export function layout(ctx,single,carry=null){
  if(carry){
    const start=layout({room:carry.room,small:ctx.small,W:ctx.W,speedWidth:ctx.speedWidth},true), end=layout(ctx,false);
    for(const key of ["scale","cy","ySize","yTime","xMid","midY","axis"])
      end[key]=mix(start[key],end[key],carry.progress);
    return end;
  }
  const {w,h,x,y}=ctx.room, small=ctx.small;
  const short=small&&h<297;
  const margin=small?0:min(65,ctx.W*.044);
  const col=(w-margin)/(single?1:3);
  const scale=single ? min(col/10.55,h/(small?7.25:8.75)) : min(col/11.95,h/14.2);
  const cy=single?y+h*(short?.302:small?.337:.36):y+h*(small?.238:.262);
  const ySize=single?y+(short?min(h*.758,h*.927-32):h*(small?.784:.73)):y+h*(small?.433:.511);
  const yTime=single?y+h*(small?.927:.87):y+h*(small?.563:.62);
  const center=x+w/2;
  const xMid=single&&!small ? min(center,ctx.W-(ctx.speedWidth??0)-4.11*scale-23) : center+margin/2;
  const yD=y+(small?min(h*.832,h-52):h*.766);
  const axis=single?xMid-4.32*scale-16:x+margin-9;
  return {col,scale,cy,ySize,yTime,xMid,midY:y+h*.5,yD,axis};
}
export function clockState(t,sample){
  const stop=sample.duration*interval, elapsed=min(stop,max(0,t-startClock));
  return {elapsed,loosen:ease(elapsed,0,stop)};
}

export function measurements(ctx,tag,marks,halo){
  const labels=new Map();
  const red=ctx.dark?"#FA796A":"#CB3F32", blue=ctx.dark?"#55C9DF":"#15758C";
  const ink=ctx.dark?"#DEECF0":"#345164", steel=ctx.dark?"#94AAB5":"#8197A1";
  function label(key,html,x,y,size,alpha,color="ink",justify=50){
    if(alpha<.015)return;
    let el=labels.get(key);
    if(!el){
      el=tag(html);
      el.style.textShadow=halo;
      el.style.color="var(--"+color+")";
      el.style.display="flex";
      el.style.alignItems="center";
      el.style.gap=".44em";
      if(html.includes("math"))el.style.webkitTextStroke=".32px currentColor";
      labels.set(key,el);
    }
    el.style.fontSize=size+"px";
    el.style.opacity=alpha;
    el.style.transform="translate("+x+"px,"+y+"px) translate(-"+justify+"%,-50%)";
  }
  function clear(){for(const el of labels.values())el.style.opacity=0;}
  function draw(single,t,opacity,point,carry=null){
    const spread=single ? 0 : carry?.progress??1;
    const sides=carry?sideEntry(t):1;
    const r=ctx.room, mobile=ctx.small;
    const {col,scale,ySize,yTime,yD,xMid,axis}=layout(ctx,single,carry);
    const text=mobile?17:min(26,max(19,ctx.W*.0165));
    const size=mobile?19:text*1.18;
    const unit=mix(min(2.3,r.w/210),min(2.45,max(1.35,col/119)),spread);
    const caption=carry?1:ease(t,.43,1.62), clock=carry?1:ease(t,2.02,startClock);
    const stroke=(c,x,y,X,Y,w,a,z=0)=>marks.rod(c,point(x,y,z),point(X,Y,z),w/scale,a);
    const pin=(c,x,y,w,a,z=0)=>marks.bead(c,point(x,y,z),w/scale,a);
    const lengthUnit=scale*8.22, timeUnit=mix(lengthUnit,scale*4.84,spread);
    // 빨간 괄호의 두 끝은 출발할 때 한 무리로 움직인 산소들의 양 끝에 맞춘다.
    // 파란 점은 세 칸에서 같은 속도로 간다. 재배열이 끝나는 순간에만 멈춘다.
    for(const k of single?[1]:[0,1,2]){
      const sample=samples[k], x=xMid+(k-1)*col;
      const alpha=opacity*(k===1?1:sides);
      if(alpha<.015)continue;
      if(!single)label("sample"+k,sample.label,x,r.y+max(text*.61,(mobile?.074:.04)*r.h),text,opacity*sides,sample.tint);
      const half=lengthUnit*.5*sample.span;
      const cap=unit*3.5;
      const lengthAlpha=caption*alpha;
      stroke(red,x-half,ySize,x+half,ySize,unit,lengthAlpha);
      for(const edge of [x-half,x+half])
        stroke(red,edge,ySize-cap,edge,ySize+cap,unit,lengthAlpha);
      // 가운데의 지난 기록이 지워지면 세 점을 동시에 출발선에 놓는다.
      const ref=carry && k===1 && t<1.75;
      const elapsed=ref ? interval : clockState(t,sample).elapsed;
      const start=x-mix(lengthUnit*.5,scale*4.78,spread);
      const end=start+timeUnit*elapsed/interval;
      const a=alpha*clock*(ref?1-ease(t,.88,1.7):carry&&k===1?sides:1);
      stroke(blue,start,yTime,end,yTime,unit*1.25,a);
      pin(blue,end,yTime,unit*2.45,a);
    }
    const x=mobile?xMid:axis;
    const raise=mobile?min(17,.05*r.h):0;
    label("xi",length,x,ySize-raise,mobile?size:size*1.2,caption*opacity,"o",mobile?50:100);
    label("relax",clockTime,x,yTime-raise,size,clock*opacity,"time",mobile?50:100);
    if(single)return;
    // 시간 비교가 끝난 다음에만 D를 보인다. 3, 4장면처럼 가운데 물이 기준이다.
    const show=ease(t,11.05,12.26)*opacity;
    if(show<.015)return;
    const span=col*1.31;
    stroke(steel,xMid-span,yD,xMid+span,yD,unit*.63,show,-.1);
    if(!mobile)label("D",math(i("D")),axis,yD,size,show,"ink",100);
    label("formula",equation,xMid,yD+(mobile?max(29,.098*r.h):.135*r.h),size,show);
    for(const k of [0,1,2]){
      const sample=samples[k],x=xMid+(k-1)*col;
      const y=yD-effects(sample).net*r.h*(mobile?.27:.36)*ease(t,12.44,15.43);
      if(k!==1)stroke(ink,x,yD,x,y,unit*.79,show);
      pin(ink,x,y,unit*3.03,show,.024);
    }
  }
  // 앞에서 본 확산의 기준선을 마지막 장면에서도 같은 높이와 방향으로 읽는다.
  // 이때는 두 용액의 측정 경향만 보여 주며 6장면에서 쓸 시간과 길이를 끌어오지 않는다.
  function diffusivity(t,opacity,point,scale,progress){
    if(opacity<.015)return;
    const {w,h,x,y}=ctx.room, c=x+w*.5, base=y+h*.831;
    const d=scale*12, radius=ctx.small?1.53:2.74;
    const width=Math.min(w*.464,d*1.45);
    marks.rod(steel,point(c-width,base,-.2),point(c+width,base,-.2),radius*.52/scale,.75*opacity);
    label("diff",math(i("D")),c,base+Math.min(h*.102,38),ctx.small?17:23,opacity);
    for(const k of [-1,0,1]){
      const x=c+k*d;
      const y=base-(k===-1?-.096:k===1?.062:0)*h*progress;
      if(k)marks.rod(ink,point(x,base,-.06),point(x,y,-.06),radius*.64/scale,opacity);
      marks.bead(ink,point(x,y,0),radius*2.79/scale,opacity);
    }
  }
  return {draw,clear,label,diffusivity};
}
