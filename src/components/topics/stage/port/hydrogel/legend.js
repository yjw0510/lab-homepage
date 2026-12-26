/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/legend.js by integration/port-topics.mjs. Edit it there. */
import {comparison} from "./distribution.js";
import { math, sub, i, name } from "../math.js";
import { ease } from "./fibers.js";

// 모형 안에는 이름과 변수만 둔다. 두 비교 막대는 공통 눈금 없이 각 항의 변화 방향을 보인다.
export function legend(ctx,T,camera){
  const el=ctx.canvas.parentElement;
  if(!el)return {show(){},prepare(){},dispose(){}};
  const layer=document.createElement("div");
  layer.setAttribute("aria-hidden","true");
  layer.style.cssText="position:absolute;inset:0;pointer-events:none;overflow:hidden";
  el.append(layer);
  const compare=comparison(layer,ctx);
  const graph=el.querySelector(".graph"),position=new T.Vector3();
  const labels=[];
  let count=0,oldKey;
  function label(html,x,y,opacity=1,c="var(--ink)",type="name",scale=1){
    if(opacity<.002)return;
    let obj=labels[count];
    if(!obj){
      obj=document.createElement("div");labels.push(obj);layer.append(obj);
      obj.style.cssText="position:absolute;left:0;top:0;translate:-50% -50%;white-space:nowrap;line-height:1.2;text-align:center";
    }
    count++;
    if(obj.source!==html){
      obj.innerHTML=html;
      obj.source=html;
    }
    const w=ctx.small?17:Math.min(24,Math.max(19,.015*ctx.W));
    const style=obj.style;
    style.fontSize=(type==="force"?w*1.13:w)+"px";
    style.color=c;
    style.fontWeight=type==="name"?"610":"480";
    style.opacity=opacity;
    style.transform="translate("+x+"px,"+y+"px)";
    style.textShadow=type==="force"?"0 1px 3px #071925":"0 0 5px var(--ground),0 0 3px var(--ground)";
    const bar=obj.lastElementChild;
    if(type==="bar")bar.style.transform="scaleX("+scale+")";
  }
  function bar(title,x,y,c,fill,opacity=1,width=148){
    label(title+'<div style="height:4px;margin:6px auto 0;transform-origin:left;width:'+width+'px;background:currentColor"></div>',
      x,y,opacity,c,"bar",fill);
  }
  function show(out,s,opacity){
    count=0;
    const {at,t}=s, {small,W,H,room:r}=ctx;
    const {cx,cy}=out;
    const blue="var(--chainInk)",coral="var(--linkInk)",green="var(--gelInk)";
    const fade=ctx.still?1:opacity;
    compare(out,fade);
    for(const p of out.labels){
      position.set(...p.p).project(camera);
      const x=W*(.5+.5*position.x),y=H*(.5-.5*position.y);
      const c={chain:blue,reference:green,force:"#e0eff7",variable:green}[p.style]||"var(--ink)";
      label(p.style==="force"||p.style==="variable"?math(i(p.text)):p.text,x,y,fade*p.opacity,c,p.style);
    }
    if(at===2){
      const key=out.count+"-"+W+"-"+H;
      if(graph)graph.style.visibility=out.count?"":"hidden";
      if(out.count&&oldKey!==key){
        // 017 그림 2a의 가장 느린 계산과 실험. 두 축의 눈금은 같다.
        const exp=[87,111,208,341],sim=[205,310,420,650];
        const norm=x=>Math.log(x/60)/Math.log(13);
        ctx.chart.draw({own:true,x:math(sub(i("E"),name("exp"))),y:math(sub(i("E"),name("sim"))),
          lines:[{d:[[0,0],[1,1]],color:ctx.colors.soft,width:1.9,dash:"6 7"}],
          dots:exp.slice(0,out.count).map((e,j)=>({x:norm(e),y:norm(sim[j]),color:ctx.colors.link}))});
      }
      oldKey=key;
    }else oldKey="";
    if(at===3){
      const deck=small?0:ctx.texts[at].h,x=small?cx:W-160,y=small?r.y+r.h-31:H-deck-102;
      const gap=small?Math.min(93,r.w*.251):0;
      const w=small?Math.min(139,r.w*.38):238;
      if(!small)label('<div style="width:320px;height:124px;background:color-mix(in srgb,var(--ground) 80%,transparent)"></div>',x,H-deck-62,fade);
      bar("Entropic energy",x-gap,y,blue,.27+.71*out.energy,fade,w);
      bar("Interaction energy",x+gap,y+(small?0:52),ctx.dark?"#f2c84b":"#926112",.9-.55*out.energy,fade,w);
    }
    if(at===4){
      const {stack,rowHeight,h,unfold,concentration}=out;
      const edge=small?17:25;
      const shift=stack?0:W*.25;
      // 두 재료의 이름은 처음부터 끝까지 같다. 한 번에 비교할 성질 하나만 덧붙인다.
      const width=stack?W:W*.5;
      const gap=stack?rowHeight:0;
      const barW=Math.min(155,width*.36);
      for(let j=0;j<2;j++){
        const x=cx+(j?1:-1)*shift,y=edge+j*gap;
        label(j?"Random":"Block",x-unfold*(width*.5-(small?52:77)),y,fade);
        const strength=j?.54:.925;
        const visible=fade*(1-ease(2.43,3.38,t));
        const len=barW*strength*(.52+.48*ease(.08,2,t));
        if(visible>.001){
          label('<div style="height:4px;width:'+barW+'px;background:currentColor;box-shadow:0 0 3px var(--ground);transform-origin:left"></div>',
            x,stack?y+rowHeight*.69:h-edge-15,visible,green,"bar",len/barW);
        }
      }
      if(unfold<.7)label("Hydrophobicity",cx,h-edge-(stack?0:15),fade*(1-ease(2.43,3.38,t)),green);
      bar("Concentration",cx,h-edge-(small?4:0),blue,.16+.84*concentration,fade*unfold,small?134:214);
    }
    for(let j=count;j<labels.length;j++)labels[j].style.opacity=0;
  }
  // 원자들이 합쳐지는 도중에 캔버스와 글꼴을 처음 준비하는 비용을 피한다.
  function prepare(){
    const {room:r,small}=ctx;
    compare({cx:r.x+r.w*.5,cy:r.y+r.h*.5,
      compare:{narrow:small&&r.w/r.h<1.67,fit:0,lengthFit:0,angleFit:0,phase:0}},0);
  }
  return {show,prepare,dispose(){layer.remove();if(graph)graph.style.visibility="";}};
}
