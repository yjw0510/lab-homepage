/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/plots.js by integration/port-topics.mjs. Edit it there. */
import {F,F0,U,meanF,psi,t as timeLabel,logTime,logMsd} from "./notation.js";
import {math,i,tight} from "../math.js";
import {makeMsdCurve,makeDragCurve,overKnob} from "./dynamics.js";
import {correlation,distribution,speedMax} from "./thermal.js";
import {clamp,ease,lerp} from "./ka.js";

const probability=math(i("P"),tight("(","prefix"),i("F"),tight(")","postfix"));
const trace=(fn,x=1,n=120)=>Array.from({length:n+1},(_,j)=>[x*j/n,fn(x*j/n)]);
const alpha=(hex,a)=>hex+Math.round(clamp(a)*255).toString(16).padStart(2,"0");

export function plots(ctx,graph,model,info) {
  const {colors:c}=ctx;
  const msd=makeMsdCurve(info.msd),drag=makeDragCurve(info.friction,speedMax);
  // 점은 현재의 합이다. 선도 같은 함수로 기록 한 칸을 네 번 나누어 그린다.
  const top=1.10*Math.max(...model.signal);
  const signal=model.signal.map((f,j)=>[j/(model.signal.length-1),f/top]);
  const draw=ctx.chart.draw;
  let key="",guide,profile;
  function update({at,t,knob},{run,other,slide,temp}) {
    const running=at===1||at===3;
    const next=[at,knob.toFixed(4),running?Math.round(t*120):""].join("/");
    if(next===key)return;
    key=next;
    graph.style.opacity="";
    if(at===0){
      if(!profile){
        // 그래프 윗부분의 변수 자리를 제외하고 손잡이의 테두리와 점 사이를 띄운다.
        const span=(graph.clientHeight||150)-38;
        guide=19/span;
        const base=Math.max(.18,32/span);
        profile=overKnob(model.shape.xs,model.shape.curve.map(v=>lerp(base,.89,v)),0,1);
      }
      const y=profile.f(knob);
      const copper=ctx.dark?"#f9a45b":"#a44813";
      draw({y:psi,lines:[{d:[[knob,guide],[knob,y]],color:alpha(copper,.74),width:1.8,dash:"4 4"},
        {d:profile.d,color:c.grip,width:3.8}],dots:[{x:knob,y,color:copper}]});
    }else if(at===1&&t<5.15){
      graph.style.opacity=String(1-ease((t-4.82)/.33));
      const x=clamp(t*127/(15*44)),y=run.force/top,k=Math.floor((signal.length-1)*x);
      draw({own:true,x:timeLabel,y:F,lines:[{d:[...signal.slice(0,k+1),[x,y]],color:c.probe,width:3.3}],
        dots:[{x,y,color:c.probe}]});
    }else if(at===1){
      graph.style.opacity=String(ease((t-5.15)/.34));
      const x=clamp(.045+(t-5.15)/8.15);
      const host=ease((t-5.3)/1.21);
      const legend='<span style="position:static;color:var(--probe)">Force correlation</span> &nbsp; '+
        '<span style="position:static;color:var(--move)">Structure</span>';
      const lines=[{d:trace(z=>correlation(z,true),x),color:alpha(c.move,host),width:3.35,dash:"7 5"},
        {d:trace(correlation,x),color:c.probe,width:3.8}];
      const dots=x<1?[{x,y:correlation(x),color:c.probe}]:[];
      draw({own:true,x:logTime,y:legend,lines,dots});
    }else if(at===2){
      draw({own:true,x:logTime,y:logMsd,lines:[{d:msd(temp),color:c.move,width:3.7}]});
    }else if(at===3){
      const speed=other?lerp(run.v,other.v,ease((slide-.4)/.2)):run.v;
      const {extrapolated,fitted,current:[x,y]}=drag(temp,speed);
      const residual=extrapolated[0][1];
      const lines=[{d:extrapolated,color:c.probe,width:3,dash:"3 5"},
        {d:fitted,color:c.probe,width:4}];
      if(residual>.005)lines.push({d:[[0,0],[0,residual]],color:c.probe,width:4.6,
        name:F0,at:[.085,Math.min(.85,residual+.11)]});
      draw({own:true,x:U,y:F,lines,dots:[{x,y,color:c.probe}]});
    }else{
      const {mean,density}=distribution(knob);
      draw({own:true,x:F,y:probability,lines:[{d:trace(density),color:c.probe,width:4}],
        marks:[{x:mean,name:meanF,color:c.ink}]});
    }
  }
  return {update,reset:()=>{key="";profile=null;}};
}
