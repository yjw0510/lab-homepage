/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/scene.js by integration/port-topics.mjs. Edit it there. */
import {math,i} from "../math.js";
import {temp,energy} from './symbols.js';
import {ease,seconds,sweep,models} from './motion.js';
import {lacquer} from './lacquer.js';
import {drawWorld} from './molecules.js';
import {topography} from './terrain.js';
import {studio} from './studio.js';
import {compose} from './world.js';
import {captions} from './captions.js';

async function load(ctx,materials){
  const [rx,c,bin,frames,urea,monomer]=await Promise.all([ctx.json('reactions.json'),ctx.json('cycle.json'),
    ctx.bytes('cycle.bin'),ctx.json('keyframes.json'),ctx.json('urea.json'),ctx.json('monomer.json')]);
  if(bin.byteLength!==2*(120*c.no+228*c.na)||c.ts!==frames.ring.frames[4])throw Error('고리 자료를 확인하세요.');
  Object.assign(rx.species,{urea,monomer});
  return models(rx,c,bin,frames,materials);
}

const formula={G:math(energy),T:math(temp),Y:math(i('Y'))};
function lettering(canvas,colors){
  const box=document.createElement('div'),pool=[];
  box.style.cssText='position:absolute;inset:0;overflow:hidden;pointer-events:none;z-index:1';
  box.setAttribute('aria-hidden','true');
  canvas.after(box);
  const palette={lower:colors.at,other:colors.b,teal:colors.yld,ion:'#fff',charge:'#fff'};
  return {
    draw(labels,alpha){
      while(pool.length<labels.length){
        const e=document.createElement('span');
        e.style.cssText='position:absolute;top:0;left:0;line-height:1;white-space:nowrap;font-weight:625;letter-spacing:-.015em';
        box.append(e);pool.push(e);
      }
      pool.forEach((e,j)=>{
        const l=labels[j];
        if(!l){e.hidden=true;return;}
        if(e.hidden)e.hidden=false;
        const key=l.text+'|'+l.style;
        if(e.dataset.txt!==key){
          e.dataset.txt=key;
          if(formula[l.text])e.innerHTML=formula[l.text];
          else e.textContent=l.text;
          const onAtom=l.style==='ion'||l.style==='charge';
          e.style.fontSize=l.text==='δ⁻'?'clamp(var(--letter,17px),1.42cqw,22px)':formula[l.text]?'clamp(19px,1.78cqw,29px)':'clamp(17px,1.54cqw,25px)';
          e.style.textShadow=onAtom?'0 1px 2px #1b1b1b,0 0 3px #1b1b1bc9':
            '0 0 3px '+colors.ground+',0 0 7px '+colors.ground;
          e.style.color=palette[l.style]??'inherit';
        }
        e.style.transform='translate('+l.x.toFixed(2)+'px,'+l.y.toFixed(2)+'px) translate(-50%,-50%)';
        e.style.opacity=(l.op*alpha).toFixed(3);
      });
    },
    dispose(){box.remove();}
  };
}

export default {
  light:{a:'#DA8608',at:'#995600',m:'#995600',b:'#26659F',yld:'#156963',grip:'#DA8608'},
  dark:{a:'#F5A22A',at:'#F5A22A',m:'#F5A22A',b:'#8DBAE8',yld:'#81CCC4',grip:'#F5A22A'},
  seconds,cover:{hold:.47,fade:1.12,text:2.78,replay:true},
  hand:{scenes:[1],min:0,max:1,value:0,sweep,
    format:(v,lang)=>lang==='ko'?(v<.5?'칼륨 이온':'바륨 이온'):(v<.5?'Potassium ion':'Barium ion')},
  async setup(ctx){
    const [gl,catalog,bytes,relief,solvation]=await Promise.all([ctx.three({fov:26}),ctx.json('studio-model.json'),ctx.bytes('studio-mesh.bin'),ctx.bytes('relief.bin'),ctx.json('bath.json')]);
    const source=studio(gl.T,catalog,bytes),data=await load(ctx,source.materials);
    Object.assign(source,{relief,solvation});
    const paint=lacquer(ctx,gl,source),land=topography(ctx,gl,source,paint.light);
    await Promise.all([gl.renderer.compileAsync(gl.scene,gl.camera),paint.compile()]);
    const tags=lettering(ctx.canvas,ctx.colors),attach=captions(ctx),root=ctx.canvas.parentElement;
    const copy=root.querySelector('.say');
    let last='',layout=null,view,copyEdge=0,copyRight=0;
    function available(at){
      if(layout!==ctx.room||view?.at!==at){
        layout=ctx.room;
        const room={...layout};
        if(!ctx.small&&copy){
          // 짧은 창에서는 여러 줄의 본문 위로 제목이 올라온다. 장면을 열거나 크기가 바뀔 때만 잰다.
          const top=copy.offsetTop+copy.children[at].offsetTop;
          // 2장면의 손잡이는 글상자의 오른쪽 위에 놓인다. 생성물의 양이온이 그 뒤로 들어가지 않게 자리를 줄인다.
          room.h=Math.max(132,Math.min(room.h,(top-room.y-14)/.966)-(at===1?64:0));
        }
        copyEdge=ctx.small?room.y+room.h+10:copy.offsetTop+copy.children[at].offsetTop;
        copyRight=copy.offsetLeft+copy.offsetWidth;
        view={room,at,W:ctx.W,H:ctx.H,small:ctx.small,dark:ctx.dark};
      }
      return view;
    }
    function render(s) {
      const {at}=s;
      if(ctx.room.h<=0||ctx.room.w<=0)return;
      const t=ctx.still?[14.6,4.51,30.8,30.6,15.1][at]:s.t;
      // 직접 고를 때에는 두 이온의 계산값 중 하나를 보인다.
      const w=compose(data,available(at),at,t,s.touched?+(s.knob>=.5):s.knob);
      const opacity=ctx.still?1:(at===0?1:ease(t,0,.36))*(1-ease(t,seconds[at]-.36,seconds[at]));
      ctx.canvas.style.opacity=String(opacity);
      // 접사가 끝나기 전 글 아래로 지나가는 곁사슬만 부드럽게 가린다.
      // 넓은 화면의 글은 아래의 글상자에 있으므로 분자를 어둡게 가리지 않는다.
      const mask=ctx.small&&!at&&!ctx.still&&t>2.42&&t<11.35;
      if(mask){
        const edge=copyEdge+(ctx.small?1:0);
        const shade=ease(t,2.42,3.15)*(1-ease(t,9.33,11.35));
        const veil=(1-shade*.959).toFixed(4);
        const above='linear-gradient(black '+(edge-(ctx.small?42:86))+'px,rgba(0,0,0,'+veil+') '+(edge+8)+'px)';
        const side=',linear-gradient(90deg,transparent '+(copyRight-16)+'px,black '+(copyRight+47)+'px)';
        ctx.canvas.style.maskImage=above+(ctx.small?'':side);
      }else if(ctx.canvas.style.maskImage)ctx.canvas.style.maskImage='';
      if(at!==last){
        root.style.setProperty('--at',at===2?ctx.colors.yld:ctx.colors.at);
        last=at;
      }
      drawWorld(w,paint,land,ctx.H);
      tags.draw([...w.labels,...attach(w,s.dt,copyEdge-(ctx.small?2:6))],opacity);
    }
    return {frame:render,dispose(){tags.dispose();paint.dispose();land.dispose();}};
  }
};
