/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/scene.js by integration/port-topics.mjs. Edit it there. */
import {closeup} from "./lens.js";
import {annotations} from "./annotations.js";
import {opening,introEnd,cover} from "./opening.js";
import {studio} from "./metal.js";
import {decode,ease} from "./ka.js";
import {samples,alloy} from "./specimen.js";
import {seconds,sweep,tempAt} from "./thermal.js";
import {plots} from "./plots.js";
import {x as fraction} from "./notation.js";

export default {
  light:{probe:"#941E34",move:"#2467C4",metal:"#5F7382",grip:"#3D3B4F"},
  dark:{probe:"#F4778B",move:"#7DB4FF",metal:"#A3B4C1",grip:"#B9B6D2"},
  seconds,chart:[0,1,2,3,4],cover,
  hand:{scenes:[0,2,3,4],min:0,max:1,value:1,sweep},
  async setup(ctx) {
    ctx.canvas.getContext?.("webgl2",{alpha:true,antialias:false});
    const {T,scene,camera,renderer}=await ctx.three({fov:22});
    const [asset,info,meta,bytes,plate,behind]=await Promise.all([
      ctx.json("atoms.json"),ctx.json("glass.json"),ctx.json("ka.json"),ctx.bytes("ka.bin"),ctx.json("opening.json"),ctx.json("behind.json")]);
    const tracks=decode(meta,bytes),model=samples(tracks,info.friction.fit,!ctx.hideMobility);
    const intro=opening(ctx,T,plate,asset,renderer,behind);
    const lens=closeup(ctx,T,scene,camera,renderer,intro),marks=annotations(ctx);
    const radius=alloy.radius.slice();
    const metal=studio(ctx,T,lens.sample,camera,{...asset,...alloy,radius});
    const root=ctx.canvas.parentElement, panel=root.querySelector(".panel"), graph=root.querySelector(".graph");
    const hand=root.querySelector(".hand"),input=root.querySelector(".hand input"),label=root.querySelector(".hand label");
    const Tname=label.innerHTML,Tlabel=input.ariaLabel;
    const chart=plots(ctx,graph,model,info);
    let active=0,changed=true,room,limits,ratio,second;
    let lastSlide,manual;
    function measure(){
      const m=ctx.small,r=ctx.room,body=root.querySelector(".say .on");
      if(!body)return;
      const copyArea=root.querySelector(".say");
      copyArea.style.alignItems=m?"end":"";
      if(m){
        const h=ctx.clamp((ctx.H-647)/198);
        const height=(active===0?86:97)+Math.round(40*h);
        if(body.offsetHeight){
          // 숨은 문단까지 들어가는 공통 글 영역은 유지한다. 지금 읽는
          // 문단의 윗줄을 기준으로 그래프와 사진을 바로 위에 붙인다.
          const copy=Math.max(.36*ctx.H,body.offsetHeight+72);
          panel.style.top="calc(100cqh - "+copy+"px - var(--panel))";
        }
        panel.style.setProperty("--panel","calc(var(--handroom) + "+height+"px)");
      }else{panel.style.top="";panel.style.removeProperty("--panel");}
      graph.style.height=m&&active===0?"calc(var(--panel) - var(--handroom) + 18px)":"";
      const box=root.getBoundingClientRect(),a=body.getBoundingClientRect(),b=panel.getBoundingClientRect();
      const x=m?6:r.x,y=m?Math.min(ctx.H<=730?8:14,r.y):r.y,w=m?ctx.W-12:ctx.W-2*r.x;
      // 문단이 나타나는 동안 10px 올라간다. 애니메이션 도중에 잰 윗변이
      // 사진의 배율을 바꾸지 않도록 고정된 글 영역의 밑변에서 높이를 뺀다.
      const baseline=copyArea.getBoundingClientRect().bottom;
      const copyTop=Number.isFinite(baseline-a.height)?Math.round(baseline-a.height-box.top):a.top-box.top;
      const bottom=m?b.top-box.top-7:Math.min(r.y+r.h,copyTop-10);
      const force=active===1||active===3;
      const strip=force?(m?ctx.H<735?38:52:active===1?59:68):0;
      const h=Math.max(58,bottom-y-strip);
      room={x,y,w,h,cx:x+w*.5,cy:y+h*.5,bottom:m||force?y+h:ctx.H*1.12,strip,free:b.left-box.left,
        focal:ctx.H/(2*Math.tan(camera.fov*Math.PI/360))};
      marks.resize(active,room);
      limits=m?[ctx.W+30,copyTop-8,-30,b.top-box.top-4]:[-30,ctx.H*2,ctx.W+30,ctx.H*2];
      ratio=Math.min(ctx.dpr,2);
      if(renderer.getPixelRatio()!==ratio){renderer.setPixelRatio(ratio);renderer.setSize(ctx.W,ctx.H,false);}
    }
    return {
      enter(at){
        active=at;changed=true;chart.reset();manual=lastSlide=undefined;
        label.innerHTML=at===0?fraction:Tname;
        input.ariaLabel=at===0?(ctx.lang==="ko"?"작은 원자의 비율":"Fraction of small atoms"):Tlabel;
        if(at!==0)input.removeAttribute?.("aria-valuetext");
        graph.classList.toggle("own",at!==0);
        hand.style.flexDirection=at>=2?"row":"";
        hand.style.alignItems=at>=2?"center":"";
        input.style.flex=at>=2?"1":"";
        // 맨 왼쪽에서도 세로축이 손잡이 위를 지나지 않게 한다.
        input.style.position=at===0?"relative":"";
        input.style.minWidth="0";
        panel.style.setProperty("--handroom",at>=2?"50px":at===0?"68px":"0px");
        measure();
      },
      resize(){measure();chart.reset();},
      dispose(){intro.dispose();marks.dispose();lens.dispose();metal.dispose();second?.dispose();},
      frame(s){
        const {at,t,total,dt,mix,touched}=s;
        if(!touched&&t===0)s.knob=sweep(0,at);
        const show=at===0&&total<introEnd&&!ctx.still;
        if(at===3&&touched){
          // 임계 온도에서 손잡이를 놓아도 화면이 두 시료 사이에 걸리지 않는다.
          const to=Number(tempAt(s.knob)<info.friction.fit.Tc);
          if(!manual||manual.to!==to)manual={to,from:lastSlide??to,start:t};
          const u=dt>0?ease((t-manual.start)/.72):1;
          s.manualSlide=manual.from+(to-manual.from)*u;
          if(u===1)manual.from=to;
        }
        const state=model.state(s,room,ctx.small);
        intro.frame(total,show,room,ratio,state);
        // 첫 화면이 표지에 가려져 있을 때 뒤쪽 시료의 셰이더와 버퍼도 준비한다.
        if(show&&total>0&&!intro.uniforms.strength.value){
          lens.expose(at,room,ratio,state.goal,s,state.bottom);
          marks.update(s,state);
          return;
        }
        const {goal,slide}=state;
        lastSlide=slide;
        const transition=at===3&&slide>0&&slide<1;
        // 서로 다른 기록으로 넘어가면 앞 장면의 탐침이 새 시료를 가로지르지 않는다.
        metal.start(goal,changed,changed||ctx.still?1:mix,limits,ratio,state.bottom??room.bottom);
        // 작은 원자는 다섯 장면에서 늘 구리색이다.
        metal.U.u_copper.value.fromArray(alloy.copper);
        if(transition){
          second??=studio(ctx,T,lens.sample,camera,{...asset,...alloy});
          second.start(goal,true,1,limits,ratio,room.bottom);
        }else second?.hide();
        // 표지에서 두 시료로 넘어온 뒤에만 작은 원자의 크기 차이를 강조한다.
        radius[1]=state.mixture?.radius??alloy.radius[1];
        if(at===0){
          const value=(state.mixture.x*100).toFixed(1)+"%";
          if(input.ariaValueText!==value)input.ariaValueText=value;
        }
        model.play(metal,s,state,second);
        chart.update(s,state);
        metal.finish();
        if(transition)second.finish();
        lens.expose(at,room,ratio,metal.view,s,state.bottom);
        marks.update(s,state,metal.view);
        changed=false;
      }
    };
  }
};
