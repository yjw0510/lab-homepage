/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/specimen.js by integration/port-topics.mjs. Edit it there. */
import {clamp,ease,lerp,fold,sample,makeMix,mobility,stabilize,contactForces} from "./ka.js";
import {seed} from "./motion.js";
import {seconds,tempAt,trial} from "./thermal.js";
import {introEnd} from "./opening.js";

export const alloy={radius:[.50,.39,2.5],roughness:[.262,.31,.222],
  silver:[.58,.646,.72],copper:[.63,.222,.082],blue:[.022,.235,.665],lighting:[-.26,-.56]};
const zAt=(id,kind)=>.106*seed(id+3301)-.144*kind;
const before=[719,1141,118,1162,954,589],after=[589,1162,1354,587,424,954];
const marker=[1.,.60,.445];
const cooling=[[0,119,0],[2.45,119,0],[3.32,111,-14],[4.8,87,-18],
  [6.2,51,-25],[8.1,9,-15],[8.93,0,0]];

// 시각과 속도를 함께 맞추는 삼차 보간. 드문 자리바꿈을 지나칠 때만 늦춘다.
function clock(times,t){
  let j=0;
  while(j+2<times.length&&t>times[j+1][0])j++;
  const [a,b,c]=times[j],[d,e,f]=times[j+1],u=clamp((t-a)/(d-a));
  return lerp(b,e,ease(u))+(d-a)*u*(1-u)*((1-u)*c-u*f);
}

export function samples(tracks,fit,showMobility=true){
  const pure=tracks["melt-pure"],glass=tracks["melt-glass"],mix=tracks.mix;
  const hot=tracks["pull-0.8"],cold=tracks["pull-0.35"];
  const warm=tracks["rest-0.5"],fluid=stabilize(warm,2),rest=stabilize(tracks["rest-0.35"],8);
  const {rank,shape,composition}=makeMix(tracks);
  // 1장면의 각 시료에서 냉각과 조성 조절이 만나는 배치는 한 번만 읽는다.
  // 표지와 단면을 동시에 그릴 때에는 가열 기록의 끝점도 그대로 쓸 수 있다.
  function sheet(src,end){
    const base=2*mix.n*end;
    return {src,end,reference:mix.x.subarray(base,base+2*mix.n),
      molten:src.x.subarray((src.frames-1)*2*src.n)};
  }
  const crystal=sheet(pure,2),binary=sheet(glass,mix.frames-1);
  const focal=1294;
  function behind(draw,x,y,id,type,probe=Infinity){
    const r=Math.hypot(x-probe,y);
    const z=-1.04-.1*seed(id+2700)-2.05*ease((4.15-r)/2.12);
    draw.atom(x,y,z,type,0,1,2,id+2300);
  }

  function bed(draw,layout){
    for(let i=0;i<glass.n;i++){
      const x=glass.x[2*i],y=glass.x[2*i+1];
      if(Math.abs(y)>layout.hy+2||Math.abs(x)>layout.hx+2)continue;
      draw.atom(x,y,-3.63,glass.kind[i],0,1,2,i+4100);
    }
  }
  // 두 시료가 만나는 곳에서 표면이 뒤로 말려 들어간다. 카메라 기울기만큼
  // 높이를 보정해 깊이만 바꾸고, 가장자리에서도 온전한 구를 그린다.
  function rim(draw,layout,sign,axis=0){
    const {tilt,s}=layout.goal,rad=tilt*Math.PI/180,slope=Math.tan(rad);
    const dx=axis*s/layout.focal,dy=dx*Math.sin(rad),dz=dx*Math.cos(rad);
    return {view:draw.view,vector:draw.vector,bead:draw.bead,
      atom(x,y,z,kind,blue,alpha,quiet,id,side,load){
        const line=axis+dy*y-dz*z,gap=sign*(x-line);
        if(gap<-.92)return;
        if(gap<1.17){
          const r=.55+.065*Math.sin(2.2*y+sign)+.026*seed(id);
          const arc=1.17-gap,angle=Math.min(Math.PI/2,arc/r);
          const depth=r*(1-Math.cos(angle))+Math.max(0,arc-Math.PI*r/2);
          x=line+depth*(dy*slope+dz)+sign*(1.17-r*Math.sin(angle));
          y+=depth*slope;z-=depth;
          alpha*=ease((gap+.92)/.82);
          if(quiet<1.5)quiet=Math.min(1.4,quiet+depth);
        }
        draw.atom(x,y,z,kind,blue,alpha,quiet,id,sign,load);
      }};
  }
  function twins(draw,s,view){
    const {t,knob,touched}=s,{hx,hy,pan,mixture}=view;
    // 표지가 열린 직후 뜨거운 두 단면이 함께 움직이기 시작한다.
    const melt=touched?0:1-ease((t-8.26)/.95);
    const time=lerp(5.5*(1+Math.sin(1.7*t)),clock(cooling,t),melt);
    const {frame,amount,width}=mixture;
    for(const sign of [-1,1]){
      const surface=rim(draw,view,sign);
      const right=sign>0,{src,end,reference,molten}=right?binary:crystal;
      const fr=right?frame:end,a=fr===end?reference:sample(mix,fr);
      const cool=time===src.frames-1?molten:sample(src,time);
      // 양쪽 시야가 함께 움직이다가 작은 원자가 가운데에도 남는 곳에서 멈춘다.
      // 작은 원자를 강조한 만큼 혼합물의 간격과 앞면의 높이 차이도 줄인다.
      const unit=right?lerp(1,.958-.011*knob,pan):.946;
      const angle=right?.175+.315*pan:-.122,cs=Math.cos(angle),sn=Math.sin(angle);
      const shift=pan*(1-.075*knob);
      const sx=right?5.1*shift:10.4+4.07*pan,sy=right?-.26*shift:2.7+2.48*pan;
      const box=mix.boxes[Math.round(fr)],w=lerp(box[0],src.box[0],melt),h=lerp(box[1],src.box[1],melt);
      const vibration=lerp(.105,1,melt);
      function coord(v,axis,center,period){
        return fold(a[v]+vibration*fold(cool[v]-reference[v],axis)-center,period)*unit;
      }
      for(let i=0;i<mix.n;i++){
        const j=i*2;
        const dx=coord(j,src.box[0],sx,w),dy=coord(j+1,src.box[1],sy,h);
        const x=cs*dx-sn*dy,y=sn*dx+cs*dy;
        if(Math.abs(x)>hx+2.3||Math.abs(y)>hy+2.6)continue;
        const kind=right?(fr===end?glass.kind[i]:ease(.5+(amount-rank[i])/width)):0;
        const id=i+(right?1024:0),xx=sign*hx+x;
        if(sign*xx< -1.34)continue;
        const quiet=.12+.6*ease((Math.abs(y)-1)/2)-.54*kind*pan;
        surface.atom(xx+.38,y+.18,-1.03-.08*seed(id),kind,0,1,2,id+2300);
        surface.atom(xx-.33,y-.05,-2.07-.1*seed(id+5),kind,0,1,2,id+4600);
        surface.atom(xx,y,zAt(id,kind)+.082*kind*pan,kind,0,1,quiet,id);
      }
    }
  }

  // 두 기록 모두 탐침을 등속으로 끌었다. 속도별 평균을 비교하는 4장면은
  // 양쪽이 서로 상쇄하는 부분을 남기고, 앞쪽에서 더 미는 양만 F(U,T)에 맞춘다.
  function load(src,fr,target,thermal=0){
    // U가 거의 0이 되어도 열운동은 이어진다. 기록에서 조금 더 나아간
    // 배치를 읽고 모든 원점을 함께 옮겨 탐침의 실제 진행 거리만 맞춘다.
    const index=2*(src.n-1);
    const px=thermal?sample(src,fr)[index]:0;
    const xy=sample(src,fr+thermal);
    if(thermal){
      const dx=px-xy[index];
      for(let i=0;i<=index;i+=2)xy[i]+=dx;
    }
    const {terms,front,rear}=contactForces(src,xy);
    if(target!==undefined){
      const scale=(target+rear)/front;
      for(const term of terms)if(term.f>0)term.f*=scale;
    }
    return {terms,force:target??front-rear,fr,xy};
  }
  const signal=Array.from({length:177},(_,k)=>load(cold,29+k/4).force);
  function pull(draw,s,layout,run,hotSide,offset=0){
    const close=s.at===3,src=hotSide?hot:cold;
    const start=close?(hotSide?29:76):29;
    const xy=run.xy;
    const probe=(src.n-1)*2,stride=2*src.n;
    const center=close?src.x[stride*start+probe]+3.13:
      lerp(src.x[stride*29+probe],src.x[stride*156+probe],.5);
    const px=xy[probe]-center+offset;
    draw.bead(px,0,.015,1);
    const active=new Map(run.terms.map(term=>[term.id,term]));
    for(let i=0;i<src.n-1;i++){
      const j=2*i,type=src.kind[i];
      let x=fold(xy[j]-center,src.box[0])+offset,y=fold(xy[j+1],src.box[1]);
      if(Math.abs(x)>layout.hx+2||Math.abs(y)>layout.hy+2)continue;
      const dx=x-px,d=Math.hypot(dx,y),min=2.5+alloy.radius[type];
      if(d<min){x=px+dx*min/d;y*=min/d;}
      behind(draw,x-.36,y+.06,i,type,px);
      const z=zAt(i,type),term=active.get(i);
      let blue=0,quiet=.43+.48*ease((d-3.3)/3);
      if(term){
        term.x=x;term.y=y;term.z=z;
        term.angle=Math.atan2(y,dx);
        quiet-=.85*ease(Math.abs(term.f)/12);
      }
      draw.atom(x,y,z,type,blue,1,quiet,i,0,term?.f??0);
    }
    // 끄는 축으로 투영한 힘은 탐침의 가장자리에서 안쪽을 향한다.
    // 시선 방향으로 충분히 띄워 두어 어떤 원자도 관통하지 않는다.
    const a=draw.view.tilt*Math.PI/180,sn=Math.sin(a),cs=Math.cos(a);
    const lift=2.82,dist=layout.focal/draw.view.s,parallax=1-lift/dist;
    for(const term of run.terms){
      if(term.x===undefined||Math.abs(term.f)<.35)continue;
      const dx=term.x-px,y=term.y,d=Math.hypot(dx,y);
      const len=Math.abs(term.f)*(close?.068:.063);
      const sign=Math.sign(term.f),r=Math.min(len*.154,Math.max(.063,1.7/draw.view.s));
      const x0=px+2.44*dx/d,y0=2.44*y/d;
      // 관찰 시점의 원근을 보정해 꼬리를 접점 바로 위에 둔다.
      const scale=parallax*dist/(dist+sn*y0);
      term.tipX=x0-sign*len;term.tipY=cs*y0;term.length=len;
      draw.vector(draw.view.x+(x0-draw.view.x)*scale,-sn*lift+cs*cs*y0*scale,cs*lift+sn*cs*y0*scale,
        -sign*len*scale,r,marker,ease(Math.abs(term.f)/3.5));
    }
    // 탐침 정면에서 세게 미는 원자의 화살표는 아래 합산 그림에서도 약간 굵게 그린다.
    for(const term of run.terms){
      if(!term.length||term.f<=0)continue;
      term.emphasis=ease((term.length-.21)/.45)*(1-ease((Math.abs(term.tipY)-.77)/.82));
    }
    run.px=px;
  }

  function trapped(draw,s,layout){
    const {t,knob,touched}=s;
    const time=clock([[0,60,4.85],[2.75,73,4.4],[3.7,77,3.3],[5.15,81,3.6],
      [6.7,90,5.9],[8.25,99,6],[10.5,113,6.1],[13,128,6]],t);
    const fr=touched?lerp(60+5*(1+Math.sin(2.2*t)),time,ease((knob-.1)/.6)):time;
    const xy=sample(warm,fr),angle=-.48,cs=Math.cos(angle),sn=Math.sin(angle);
    const tx=xy[2*focal],ty=xy[2*focal+1];
    for(let i=0;i<warm.n-1;i++){
      const j=i*2,type=warm.kind[i],dx=fold(xy[j]-4.4,46),dy=fold(xy[j+1]-7.98,27);
      const x=cs*dx-sn*dy,y=sn*dx+cs*dy;
      if(Math.abs(x)>layout.hx+1.4||Math.abs(y)>layout.hy+1.5)continue;
      const gap=Math.hypot(xy[j]-tx,xy[j+1]-ty)-.5-alloy.radius[type];
      const shell=Math.max(before.includes(i)?1-ease((fr-90)/13):0,after.includes(i)?ease((fr-90)/13):0);
      const weight=shell*(1-ease((gap-.14)/.28));
      behind(draw,x-.35,y+.25,i,type);
      draw.atom(x,y,zAt(i,type),type,i===focal?1:0,1,i===focal?-.94:1.13-1.71*weight,i);
    }
  }

  function domains(draw,s,layout){
    const {t,knob,touched}=s;
    // 두 정지 기록은 같은 시작 구조를 따로 평형화했다. 공통 출발점에
    // 가까운 짧은 구간에서만 잇고, 먼 시점의 원자들을 서로 섞지 않는다.
    const heat=ease((knob-.405)/.265);
    const coldClock=clock([[0,0,0],[6.02,0,0],[7.6,36,23],[9.16,55,9],[10.65,73,18],[11.92,103,16],
        [13.52,125,13],[14.78,152,15],[16.28,168,9],[18,187,9]],t);
    // 손잡이를 두 기록의 중간에 놓아도 두 시계가 모두 멎지 않게 한다.
    const nearStart=3.3+2.7*Math.sin(t*1.72);
    const warmTime=touched?lerp(nearStart,Math.hypot(3,128-17.8*t),ease((knob-.54)/.36)):
      Math.max(0,128-19.7*t);
    const coldManual=lerp(4+4.1*t,coldClock,ease((t-6.6)/1.3));
    const coolTime=touched?lerp(nearStart,coldManual,ease((.54-knob)/.31)):coldClock;
    const hotFrame=warmTime*heat,coldFrame=coolTime*(1-heat);
    const a=sample(fluid,hotFrame),b=sample(rest,coldFrame),travel=mobility(rest,coldFrame);
    const angle=layout.small?-.154:.105,cs=Math.cos(angle),sn=Math.sin(angle);
    for(let i=0;i<rest.n-1;i++){
      const j=2*i,type=rest.kind[i];
      const dx=fold(b[j]+heat*fold(a[j]-b[j],46)+16.14,46);
      const dy=fold(b[j+1]+heat*fold(a[j+1]-b[j+1],27)-7.57,27);
      const x=cs*dx-sn*dy,y=cs*dy+sn*dx;
      if(Math.abs(x)>layout.hx+1.6||Math.abs(y)>layout.hy+1.8)continue;
      // 온도는 이동한 원자와 배경을 구별하는 대비만 바꾼다.
      const distance=travel(i),tint=showMobility?ease((distance-.117)/.472)*ease((.68-knob)/.48):0;
      behind(draw,x-.39,y+.1,i,type);
      draw.atom(x,y,zAt(i,type),type,tint,1,.4-.96*tint,i);
    }
  }

  function state(s,room,small){
    const {at,knob,t}=s,{w,h,cx,cy}=room,temp=tempAt(knob);
    const goal={x:0,y:0,s:0,cx,cy,tilt:17,bank:0};
    const scale=(a,b)=>Math.min(w/a,h/b);
    let hx,hy,run,slide,other,pan,mixture;
    if(at===0){
      // 손으로 조성을 고르면 냉각이 끝난 단면을 바로 비교한다.
      pan=s.touched?1:ease((t-introEnd)/4.65);
      mixture=composition(knob);
      mixture.radius=lerp(alloy.radius[1],.31,pan);
      goal.s=scale(small?10.1:16.2,small?4.4:5.42);
      goal.s*=1-(small?.17:.15)*pan;
      goal.tilt=26-6*ease(t/10);
      hx=(w+(small?12:80))/goal.s/4;hy=Math.max(4,.62*h/goal.s);
    }else if(at===1){
      goal.tilt=10;
      goal.s=scale(small?10.2:14.4,6.02);
      const u=clamp(t/seconds[1]);
      goal.x=lerp(-3.52,3.52,u);
      run={progress:u,...load(cold,29+u*127)};
    }else if(at===2){
      goal.s=lerp(scale(10.5,6.2),scale(small?5.45:6.74,3.73),ease(t/3.5));
      goal.tilt=21;goal.bank=.024;
    }else if(at===3){
      goal.s=scale(small?12.5:15.2,6.26);goal.tilt=15;
      slide=s.touched?(s.manualSlide??Number(temp<fit.Tc)):ease((t-8)/3);
      const trialAt=(time,hotSide)=>{
        const r=trial(time,fit,temp);
        const thermal=2.55*ease((time-5.6)/2.6);
        return {...r,...load(hotSide?hot:cold,(hotSide?29:76)+49*r.progress,r.force,thermal)};
      };
      const elapsed=t<9.55?t:t<11?8*(1-ease((t-9.55)/1.45)):t-11;
      if(slide>0&&slide<1){
        run=trialAt(s.touched?elapsed:8,true);
        other=trialAt(s.touched?elapsed:0,false);
      }else run=trialAt(elapsed,slide===0);
    }else{
      goal.s=lerp(scale(13.65,6.2),scale(small?14.2:18.85,7.23),ease(t/3.55));
      goal.tilt=19;goal.bank=.025;
    }
    hx??=Math.max(6,w/goal.s*.66+Math.abs(goal.x));
    hy??=Math.min(11,Math.max(5,h/goal.s*.85));
    return {goal,hx,hy,run,slide,other,temp,small,focal:room.focal??2315,pan,mixture};
  }
  function play(draw,s,layout,second){
    const {run,other,slide,hx}=layout;
    if(s.at===3){
      const axis=hx*(1-2*slide);
      draw=rim(draw,layout,slide===1?1:-1,axis);
      if(other)second=rim(second,layout,1,axis);
    }
    if(s.at>0)bed(draw,layout);
    switch(s.at){
      case 0:twins(draw,s,layout);break;
      case 1:pull(draw,s,layout,run,false);break;
      case 2:trapped(draw,s,layout);break;
      case 3:
        if(!other)pull(draw,s,layout,run,slide===0);
        else{
          pull(draw,s,layout,run,true,-2*hx*slide);
          bed(second,layout);
          pull(second,s,layout,other,false,2*hx*(1-slide));
        }
        break;
      case 4:domains(draw,s,layout);break;
    }
  }
  return {state,play,shape,signal};
}
