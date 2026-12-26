/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/annotations.js by integration/port-topics.mjs. Edit it there. */
import {math,i,sub} from "../math.js";
import {F,U} from "./notation.js";
import {ease} from "./ka.js";
import {speedMax} from "./thermal.js";

const fi=math(sub(i("f"),i("i")));

// 접점에서는 원자마다 힘의 방향과 크기를 읽는다. 같은 항들을 사진 아래에서
// 머리와 꼬리가 이어지도록 놓고, 되돌아오는 길이를 뺀 결과를 바로 밑에 보인다.
export function annotations(ctx){
  const root=ctx.canvas.parentElement;
  if(!root.ownerDocument)return {update(){},resize(){},dispose(){}};
  function add(tag,css){
    const el=root.ownerDocument.createElement(tag);
    el.style.cssText="position:absolute;pointer-events:none;z-index:1;"+css;
    root.append(el);return el;
  }
  const names=add("div","inset:0 0 auto;display:flex;color:#fff;text-align:center;line-height:1.06;font-weight:630;letter-spacing:-.02em;text-shadow:0 1px 4px #000,0 0 16px #0009");
  for(const title of ["Monodisperse metal","Kob–Andersen mixture"]){
    const e=root.ownerDocument.createElement("span");
    e.style.cssText="width:50%;text-wrap:balance;padding-inline:6px";
    e.textContent=title;
    names.append(e);
  }
  // 개별 힘의 기호는 아래에서 화살표를 이어 놓은 줄에 한 번만 붙인다.
  const strip=add("canvas","left:50%;translate:-50% 0");
  const g=strip.getContext("2d");
  strip.setAttribute("aria-hidden","true");
  const labels=[fi,F,U].map(str=>{
    const el=add("span","translate:-50% -50%;line-height:1");
    el.innerHTML=str;return el;
  });
  labels[0].style.color="var(--probe)";
  let height,width,axis,unit,first,last;
  function resize(at,room){
    const m=ctx.small,active=at===1||at===3;
    names.style.display=at===0?"flex":"none";
    names.style.top=Math.min(m?16:26,room.bottom*.075)+"px";
    names.style.fontSize=(m?Math.min(18,ctx.W*.044):Math.min(28,ctx.W*.019))+"px";
    strip.style.display=active?"block":"none";
    labels.forEach((el,j)=>el.style.display=active&&(at===3?j>0:j<2)?"block":"none");
    if(!active)return;
    const scale=Math.min(ctx.dpr,2);
    // 넓은 화면에서는 오른쪽 아래의 그래프에 닿지 않게 그 왼쪽에 놓는다.
    const free=m?ctx.W:room.free;
    width=Math.floor(Math.min(free-20,m?460:650));
    height=room.strip;
    strip.width=Math.round(width*scale);strip.height=Math.round(height*scale);
    strip.style.width=width+"px";strip.style.height=height+"px";
    strip.style.top=room.bottom+"px";strip.style.left=free/2+"px";
    g.setTransform(scale,0,0,scale,0,0);
    first=.29*height;last=.76*height;
    const gap=m?28:36;
    axis=width*(at===3?.603:.803);
    unit=(axis-8)/(at===3?71:68);
    for(let j=0;j<3;j++){
      const el=labels[j];
      el.style.left=free/2+axis+(j===2?width*.192:gap*.59)-width*.5+"px";
      el.style.top=room.bottom+(j===0?first+.06*height:j===1?last:.52*height)+"px";
      el.style.fontSize=(m?18:23)+"px";
    }

  }
  function arrow(x,y,length,r,palette){
    const k=Math.sign(length),d=Math.abs(length);
    if(d<.24)return;
    r=Math.min(r,d*.32);
    const tip=Math.min(d*.6,r*2.85),edge=x+length,base=edge-k*tip;
    const color=g.createLinearGradient(0,y-r*1.35,0,y+r*1.35);
    palette.forEach((c,j)=>color.addColorStop([0,.28,.53,1][j],c));
    g.fillStyle=color;g.beginPath();
    g.moveTo(x,y-r*.67);g.lineTo(base,y-r*.67);g.lineTo(base,y-1.35*r);
    g.lineTo(edge,y);g.lineTo(base,y+1.35*r);g.lineTo(base,y+r*.67);g.lineTo(x,y+r*.67);
    g.closePath();g.fill();
  }
  const front=ctx.dark?["#bc435c","#ffd1ce","#f47583","#b52a45"]:["#630e20","#e24d5c","#a42039","#670918"];
  const back=ctx.dark?["#a74854","#ffdbd3","#db8887","#aa4e59"]:["#833f4a","#edaba2","#c16a65","#8a3244"];
  const chrome=ctx.dark?["#8693a3","#f6fcff","#c6d6e6","#718496"]:["#384651","#aebdcd","#596b80","#243448"];
  function update(s,state,cam){
    const {at,total}=s;
    if(at===0){names.style.opacity=ctx.still?"1":String(ease((total-3.55)/.55));return;}
    if(at!==1&&at!==3)return;
    const {run,other,slide}=state;
    const current=other&&slide>=.5?other:run;
    const weight=other?ease((Math.abs(slide-.5)-.1)/.36):1;
    strip.style.opacity=String(weight);
    // 힘이나 속도가 0에 가까워 화살표가 없으면 이름표도 숨긴다.
    const seen=[1,ease((Math.abs(current.force*unit)-6)/12),at===3?ease((width*.16*current.v/speedMax-6)/12):0];
    labels.forEach((e,j)=>{e.style.opacity=String(weight*seen[j]);});
    const terms=current.terms.filter(a=>a.angle!==undefined);
    terms.sort((a,b)=>a.angle-b.angle);
    g.clearRect(0,0,width,height);
    const r=height*.060;
    const positive=terms.reduce((v,a)=>v+Math.max(0,a.f),0);
    const scale=Math.min(unit,(axis-6)/positive);
    let x=axis;
    const advance=(term,y,palette)=>{
      const dx=-term.f*scale;
      arrow(x,y,dx,r*(1+.28*(term.emphasis??0)),palette);
      x+=dx;
    };
    // 4장면의 글은 개별 힘을 다루지 않으므로 합한 힘만 그린다.
    if(at===1){
      for(const term of terms)if(term.f>0)advance(term,first-r*1.28,front);
      for(const term of terms)if(term.f<0)advance(term,first+r*1.65,back);
    }
    const end=axis-current.force*scale;
    arrow(axis,last,end-axis,r*1.98,front);
    if(at===3)arrow(axis+width*.235,height*.52,width*.16*current.v/speedMax,r*1.91,chrome);
  }
  return {resize,update,dispose(){for(const e of [names,strip,...labels])e.remove();}};
}
