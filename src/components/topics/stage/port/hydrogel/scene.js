/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/scene.js by integration/port-topics.mjs. Edit it there. */
import {createLight} from "../light.js";
import {loadModels} from "./models.js";
import {specimen} from "./specimen.js";
import {ease} from "./fibers.js";
import {micelles} from "./micelle.js";
import {dissolve} from "./light.js";
import {compose} from "./close-shot.js";
import {makeMicroscope} from "./microscope.js";
import {legend} from "./legend.js";

const seconds=[12,14,14,13,18];
const stillTimes=[6.8,10.16,12.7,8.8,17.3];

// 데스크톱의 글은 아래에서 위로 길어진다. 글과 공통 틀은 그대로 두고 장면이 쓸 높이만 줄인다.
export function modelRoom(room,small,root){
  const panel=root?.querySelector(".say"),page=panel?.querySelector("section.on");
  if(small||!page||!page.offsetHeight)return room;
  const bottom=panel.offsetTop+panel.offsetHeight-page.offsetHeight-14;
  if(bottom>=room.y+room.h)return room;
  const y=Math.min(room.y,22);
  return {...room,y,h:Math.max(80,Math.min(room.h,bottom-y))};
}

export default {
  light:{chain:"#3271ae",link:"#ff5c34",apricot:"#efb83b",gel:"#5aa4ae",chainInk:"#2a639c",linkInk:"#bb3914",gelInk:"#28707b",grip:"#3271ae",soft:"#839594"},
  dark:{chain:"#4391d6",link:"#ff704b",apricot:"#f2c84b",gel:"#5aa4ae",chainInk:"#7db4e6",linkInk:"#ff8460",gelInk:"#84c8d0",grip:"#539cdf",soft:"#728887"},
  seconds,chart:[2],cover:{hold:.4,fade:.61,text:3.14,phone:2.75},
  hand:{scenes:[0],min:0,max:1,value:0,sweep:u=>ease(2.91,7.59,12*u)-.77*ease(8.1,11.8,12*u),
    format:(v,lang)=>lang==="en"?(v<.35?"folded":v>.65?"extended":"partly extended"):(v<.35?"접힘":v>.65?"펴짐":"조금 펴짐")},
  async setup(ctx){
    // 입체와 깊이는 각 렌더 타깃에서 처리한다. 최종 캔버스에는 화면 크기의 평면만 그린다.
    // 같은 화소를 여러 번 저장하지 않도록 공통 렌더러가 쓸 문맥의 속성을 먼저 정한다.
    ctx.canvas.getContext("webgl2",{alpha:true,antialias:false,depth:false,stencil:false});
    const {T,scene,renderer,camera}=await ctx.three({fov:15});
    const plane=new T.PlaneGeometry(2,2);
    const studio=createLight(T,{capacity:16,small:ctx.small,dark:ctx.dark,shadows:true,reflections:true});
    const blend={transparent:true,depthTest:false,depthWrite:false,premultipliedAlpha:true,
      blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor};
    const materials=[plane,studio];
    const screen=Object.create(ctx);
    const fit=()=>{screen.room=modelRoom(ctx.room,ctx.small,ctx.canvas.parentElement);};
    const env={ctx:screen,T,renderer,scene,camera,plane,materials,studio,blend};
    const [sample,bath,models,close]=await Promise.all([
      specimen(env),micelles(env),loadModels(env,"bead.bin"),ctx.json("close.json")]);
    env.models=models;
    screen.close=close;
    const lens=makeMicroscope(env,screen.close);
    const bridge=dissolve(env),names=legend(screen,T,camera);
    let previous=-1,previousT=0,cross=false,separate=false,intro=false;
    let warm=false;
    // 화면용 프로그램과 앞 장면을 저장할 때 쓰는 프로그램의 출력 형식이 다르다.
    // 첫 재생 전에 둘 다 준비한다. 마지막에는 공통 틀이 이 프레임을 지우고 첫 장면을 그린다.
    function prepare(){
      if(warm||!screen.room?.w||ctx.still)return;
      warm=true;
      names.prepare();
      const target=renderer.getRenderTarget();
      const scissor=renderer.getScissor(new T.Vector4()),clip=renderer.getScissorTest();
      function develop(){
        // 작은 영역에 한 번 그려 화면용 프로그램도 미리 연결한다.
        renderer.setScissor(0,0,8,8);renderer.setScissorTest(true);
        renderer.render(scene,camera);
        renderer.setScissor(scissor);renderer.setScissorTest(clip);
      }
      try{
        lens.finish(compose(screen,{at:1,t:0},camera,lens),0,1);
        bridge.remember(.5,.5);
        bridge.fade(.5);
        develop();
        lens.hide();
        bath.frame(7.9,1);
        bridge.remember(.5,.5);
        develop();
        bath.hide();
        bridge.fade(1);
        sample.frame({at:0,t:0,intro:false,knob:0},1);
        bridge.remember(.5,.5);
        develop();
        sample.hide();
      }finally{
        renderer.setScissor(scissor);renderer.setScissorTest(clip);
        renderer.setRenderTarget(target);
      }
    }
    const cover=ctx.canvas.parentElement?.querySelector(".cover");
    return {
      enter(at,prev){
        // 서로 다른 시료를 바꿀 때에는 확대를 멈추고 초점을 넘긴다.
        cross=!ctx.still&&previousT>.4&&previous===prev&&prev!==at;
        separate=prev===4||at===4;
        if(cross)bridge.remember(.5,1-(screen.room.y+.5*screen.room.h)/ctx.H);
        fit();
        if(at===1)names.prepare();
        intro=at===0&&!ctx.still&&!!cover&&!cover.hidden;
      },
      frame(s){
        const at=s.at;
        const t=ctx.still?stillTimes[at]:s.t;
        const state={...s,t,intro:(intro&&s.total<4.6)||s.openingTest};
        const macro=at===1||at===3;
        const bulk=at===0||at===2;
        let out;
        const alpha=cross?(separate?ease(.02,.83,t):s.mix):1;
        const inward=(at===3&&s.prev===2)||(at===1&&s.prev===0);
        bridge.fade(alpha,inward ? -.54 : 0);
        if(alpha>=1)cross=false;
        if(!bulk)sample.hide();
        if(!macro)lens.hide();
        if(at!==4)bath.hide();
        // 경계를 넘는 첫 순간은 저장한 앞 장면만 보인다.
        if(cross&&alpha===0){
          sample.hide();lens.hide();bath.hide();
          names.show({labels:[],count:0,cx:0,cy:0,rowHeight:0,h:0,unfold:0,concentration:0,energy:0},state,0);
          previous=at;previousT=t;
          return;
        }
        if(bulk){
          out=sample.frame(state,alpha);
        }else if(macro){
          out=compose(screen,state,camera,lens);
          lens.finish(out,t,alpha);
        }else{
          out=bath.frame(t,alpha);
        }
        names.show(out,state,alpha);
        previous=at;previousT=t;
      },
      resize(){
        fit();
        lens.resize();
        sample.resize();
        bath.resize();
        prepare();
      },
      dispose(){names.dispose();for(const item of materials)item.dispose();}
    };
  }
};
