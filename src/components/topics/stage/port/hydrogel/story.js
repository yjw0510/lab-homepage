/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/story.js by integration/port-topics.mjs. Edit it there. */
// 웹과 Cycles가 함께 쓰는 좌표. 길이는 화면의 모형 단위이고 시각은 초다.
import {mapping,contacts} from "./close.js";
import {mix, ease, between, move, dist} from './fibers.js';
const {PI,sin,cos,abs,min,max,sqrt}=Math;

export const seconds=[12,14,14,13,18];
export const stillTimes=[6.8,10.16,12.7,8.8,17.3];
const key=i=>{const a=sin(38.17*i+3.07)*1021.929;return a-Math.floor(a);};
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const ink=rgb("#105393"), blue=rgb("#3271ae"), pale=rgb("#68b5d1"), mist=rgb("#b4d7dc");
const link=rgb("#ff5c34"), gold=rgb("#f4bd46");
const hydrogen=rgb("#f6f4ed");

// 제어점을 통과하는 곡선을 구한 뒤 같은 길이씩 끊어 굽은 곳에도 마디가 골고루 놓이게 한다.
function arc(ctrl,n){
  const p=[ctrl[0]],d=[0];
  for(let i=0;i<ctrl.length-1;i++){
    const a=ctrl[max(0,i-1)],b=ctrl[i],c=ctrl[i+1],e=ctrl[min(ctrl.length-1,i+2)];
    for(let j=1;j<=9;j++){
      const u=j/9;
      const v=b.map((x,k)=>x+.5*u*(c[k]-a[k]+u*(2*a[k]-5*x+4*c[k]-e[k]+u*(3*(x-c[k])+e[k]-a[k]))));
      d.push(d.at(-1)+dist(p.at(-1),v));p.push(v);
    }
  }
  let k=1;
  return Array.from({length:n+1},(_,i)=>{
    const x=d.at(-1)*i/n;
    while(k<d.length-1&&x>d[k])k++;
    return between(p[k-1],p[k],(x-d[k-1])/max(.00001,d[k]-d[k-1]));
  });
}

function wetStrand(draw,pts,r,dye,alpha,seed,branches=true){
  let last=pts[0];
  for(let i=1;i<pts.length;i++){
    const a=seed+i*2.4,b=pts[i],k=r*(.96+.07*sin(a));
    const c=between(dye,pale,.09+.08*cos(a));
    draw.line(last,b,.71*r,dye,alpha);
    draw.ball(b,k,c,alpha);
    if(branches){
      const q=move(b,cos(a*1.35)*.45*r,sin(a)*1.06*r,cos(a)*1.04*r);
      draw.ball(q,.79*k,between(c,mist,.095),alpha);
    }
    last=b;
  }
}
function junction(draw,p,r,weight,seed){
  for(let j=-2;j<=2;j++){
    const a=j*2.35+seed;
    draw.ball(move(p,.27*r*cos(a)+.11*j*r,r*j*.32,.38*r*sin(a)),r*(j===0?.69:.51),link,weight);
  }
}

// 집게에 가까운 단면은 거의 고정된다. 국소 신장비와 단면적의 곱은 변형 전과 같다.
export function materialPoint(cell,u,y,z){
  const d=cell.stretch-1, k=sqrt(1+d*(1.46-1.38*u*u));
  return [cell.L*u*(1+d*(1.46-.46*u*u)),cell.y+cell.H*y/k,cell.D*z/k];
}

function network(draw,cell,t,load,open,hero,phase){
  const {H}=cell;
  const node=(x,y,z)=>materialPoint(cell,x,y,z);
  const paint=(p,q,s,r,bend,alpha,dye,n)=>{
    const mostlyX=abs(p[0]-q[0])>abs(p[1]-q[1]);
    const tug=load*(mostlyX?.82:.19);
    const u=1-.66*tug;
    const vertices=[];
    const m=6;
    for(let j=0;j<=m;j++){
      const f=j/m,a=PI*f,b=a*(3.3+.65*cos(s))+s+.41*sin(.76*t+s);
      const w=sin(a)*bend;
      vertices.push(move(between(p,q,f),
        w*(mostlyX?.21:.66)*sin(4*a+s+t*.32)*u,
        w*(mostlyX?1:.22)*(sin(b)+.25*sin(b*2.6))*u,
        w*.64*cos(3*a-s+.38*t)*u));
    }
    wetStrand(draw,arc(vertices,n),r,dye,alpha,s,false);
  };
  const span=mix(.198,.482,open);
  const A=node(-span,.073,.51),B=node(span,-.095,.48);
  const s=sin(t*.83+phase),e=.93-.57*load;
  const knots=[A];
  const fold=[[-.93,.34],[-.30,.41],[.05,.15],[-.34,-.21],[-.63,-.02],[-.23,.08],[.47,-.28],
              [.75,-.07],[.46,.22],[.17,.02],[.36,-.33],[.87,-.29]];
  for(let i=0;i<fold.length;i++){
    const [x,y]=fold[i],f=(i+1)/(fold.length+1),a=f*PI;
    const u=mix(x,2*f-1,open)+.027*sin(3*a+t*.73)*sin(a);
    const v=mix(y*(1-.27*load),(.21*sin(5*a+.38*s)+.05*cos(13*a-.66*t))*e,open);
    knots.push(node(span*u,v+.046*sin(5*a+t*.68),.49+.113*sin(3*a+s)+.064*cos(6*a)));
  }
  knots.push(B);
  const n=hero?58:43;
  wetStrand(draw,arc(knots,n),H*(hero?.049:.062),between(blue,ink,.78),1,.83,true);
  // 단면 둘레에 놓인 각 가교점은 이웃 단면의 두 점과 같은 단면의 두 점에 닿는다.
  // 앞 열 가운데의 연결은 위에서 그린 대표 사슬이다. 양끝 네 가닥은 집게 안까지 이어진다.
  const xs=[-1,-.75,-.45,-.142,.142,.45,.75,1];
  const bands=[];
  for(let j=0;j<xs.length;j++){
    const edge=j===0||j===xs.length-1;
    const band=[];
    for(let k=0;k<4;k++){
      const seed=phase*13.46+j*2.41+k*5.62;
      const q=k*PI*.5+.38*sin(seed+.36*t);
      const u=edge?xs[j]:xs[j]+.112*sin(seed+1.45);
      const rad=.45+.07*cos(seed+.25*t)+.094*u*u;
      let p=node(u,rad*sin(q),rad*cos(q));
      if(k===0){
        const front=[-1,-.825,-.45-span*.42,-span,span,.45+span*.42,.825,1];
        p=j===3?A:j===4?B:node(front[j],.145*sin(seed+.58*t),.404);
      }
      band.push(p);
      const opacity=[1,.91,.75,.87][k];
      const tint=between(mist,ink,[.91,.66,.49,.7][k]);
      if(!edge)junction(draw,p,H*((k===0&&(j===3||j===4))?.119:.081),opacity,seed);
      if(j&&!(k===0&&j===4)){
        const bend=k===0?.268:.203;
        paint(bands[j-1][k],p,seed,H*(k===0?.038:.026),H*bend*(1.23-.41*open),opacity,tint,hero?21:15);
      }
    }
    if(!edge)for(let k=0;k<4;k++){
      const a=k===1||k===2?.69:.84;
      paint(band[k],band[(k+1)%4],j*.8+k+phase,H*.024,H*.231,a,between(mist,blue,a),hero?15:11);
    }
    bands.push(band);
  }
  for(let i=0;i<(hero?67:37);i++){
    const u=key(3*i)*1.92-.96;
    const y=.63*(2*key(3*i+1)-1)+.029*cos(i*2+t*.7);
    const z=.63*(2*key(3*i+2)-1);
    draw.water(node(u,y,z),(.021+.03*key(i+.3))*H,.85);
  }
}

function tensile(out,draw,t,s){
  const {at,knob,touched}=s;
  const single=at===2;
  let load=0,amount=0;
  if(single){
    // 실험과 계산의 짝을 하나씩 보인다. 같은 하중에서 작은 초기 변형만 견준다.
    for(let j=0;j<4;j++){
      const u=t-3.13*j;
      const k=ease(.24,2.12,u)*(1-(j===3?.49*ease(2.72,4.72,u):ease(2.16,3.24,u)));
      load+=k;
      amount+=k*[.133,.104,.056,.034][j];
      if(u>1.98)out.count=j+1;
    }
  }else load=touched?1:ease(1.65,6.34,t)-.93*ease(7.11,11.96,t);
  const mobile=out.small;
  const H=single?(mobile?4.25:3.79):(mobile?3.42:2.13);
  const L=single?10.75:10;
  const gap=single?0:1.45*H;
  const yaw=single?.249*sin(t*.31-.88)+.074:.055*sin(t*.39-.78),pitch=single?.243+.063*sin(t*.41-.53):.167+.023*sin(.56*t);
  const intro=s.intro?1-ease(1.14,3.5,t):0;
  const zoom=single?1+.087*ease(0,3.3,t)-.075*ease(4,7.2,t)+.067*ease(9.2,14,t):1;
  out.aim(2*(L*1.14+H*1.22)*1.055,(single?2.98:5.72)*H,yaw,pitch,
    single?-.047+.047*sin(.46*t):0,zoom*(1+2.7*intro),[0,gap*intro,0]);
  out.focus=H*.27;
  for(let i=0;i<(single?1:2);i++){
    const open=single?.82:i===0?1:(touched?knob:0);
    const stretch=1+(single?amount:.132*load/(1+.64*open));
    const cell={L,H,D:H*.79,y:i===0?gap:-gap,stretch};
    out.cells.push(cell);
    network(draw,cell,t,load,open,single,i*2);
    if(!single){
      for(const side of [-1,1]){
        const center=[side*(L*stretch+.18*H),cell.y,.975*H];
        out.label("F",center,load*(1-intro),"force");
      }
    }
  }
  out.pull=load;
}

export function compose(ctx,s,camera,draw){
  const {at,t}=s,room=ctx.room,small=ctx.small;
  const out={small,aspect:room.w/room.h,cells:[],labels:[],focus:0,count:0,fit:0,alpha:1,
    cx:room.x+room.w*.5,cy:room.y+room.h*.5,
    label(text,p,opacity=1,style='name'){
      if(opacity>.002)this.labels.push({text,p,opacity,style});
    },
    aim(w,h,yaw,pitch,roll,zoom=1,center=[0,0,0]){
      const {W,H}=ctx;
      if(s.intro)this.cy=mix(this.cy,H*.5,1-ease(1.14,3.5,t));
      this.px=max(.01,min(room.w/w,room.h/h))*zoom;
      this.scale=w*.5;
      const d=this.distance=H*.5/Math.tan(PI/24)/this.px;
      camera.position.set(center[0]+d*sin(yaw)*cos(pitch),center[1]+d*sin(pitch),center[2]+d*cos(yaw)*cos(pitch));
      camera.up.set(-sin(roll),cos(roll),0);
      camera.lookAt(...center);
      camera.near=max(.1,d-36);
      camera.far=d+36;
      camera.setViewOffset(W,H,W*.5-this.cx,H*.5-this.cy,W,H);
      camera.updateMatrixWorld();
    }};
  if(at===0||at===2)tensile(out,draw,t,s);
  if(at===1)mapping(out,draw,t,ctx.close);
  if(at===3)contacts(out,draw,t,ctx.close);
  if(at===4)micellar(out,draw,t);
  return out;
}

function hydration(draw,t,halfW,halfH,count,opacity,x,y){
  for(let i=0;i<count;i++){
    const u=key(i+.122)*2-1,v=key(i+.299)*2-1;
    const dx=.29*cos(i+t*.53),dy=.257*sin(i*2.27-t*.48);
    const p=[x+halfW*u+dx,y+halfH*v+dy,-1.32-4.16*key(i+.33)+.51*sin(i+t*.4)];
    const r=.13+.28*key(i+.5);
    draw.water(p,r,opacity*(.58+.33*cos(u*v*PI)));
  }
}

// 미셀 겔은 별개의 고분자다. 비교하는 두 서열에서 LA와 GL의 개수는 같다.
const centers=[[-4.92,1.19,.1],[-2.79,2.34,-.26],[-.23,1.53,.33],[2.58,2.23,.04],
  [4.88,.97,-.2],[-3.44,-1.94,.06],[-1.48,-.74,.4],[.85,-2.06,-.26],[3.38,-1.34,.4]];
const edges=[[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[2,6],[6,7],[7,8],[4,8],[3,8]];
function micellar(out,draw,t){
  const stacked=out.small&&out.aspect<1.6;
  const blend=ease(4.52,6.34,t),phi=ease(5.43,17.98,t);
  const scale=.975+.053*sin(.34*t);
  out.aim(stacked?14:26.6,stacked?20.36:10.71,.08*sin(.41*t)*blend,.067*cos(.52*t)*blend,0,scale);
  out.focus=.33;
  out.concentration=phi;
  out.micelle=blend;
  for(let k=0;k<2;k++){
    const x=stacked?0:(k?6.55:-6.55), y=stacked?(k?-4.64:4.64):0;
    const offset=(a,b,c)=>[x+a,y+b,c];
    const alpha=1-ease(4.27,5.57,t);
    out.label(k?'Random-rich':'Block-rich',offset(0,2.84,0),alpha);
    out.label(k?'Random':'Block',offset(0,3.89,0),ease(5.1,6.58,t));
    if(alpha>.002){
      // 양쪽 끝에서 GL의 위치만 바꾼다.
      let prev;
      for(let j=0;j<74;j++){
        const f=j/73,a=PI*f,b=min(j,73-j);
        const p=offset((f-.5)*10.8,.27+.92*sin(a*3.32+.63*t)+.51*cos(a*1.27+t*.32),.57*cos(3.21*a+.65*t));
        const gl=k?[2,4,5,11,14,17].includes(b):[8,15,16,17,18,19].includes(b);
        const c=b>=21?blue:gl?gold:link;
        if(prev)draw.line(prev,p,.109,c,alpha);
        const r=b>=21?.145:.174;
        draw.ball(p,r,c,alpha);
        draw.ball(move(p,r*.25*cos(j*2.1),r*.89*sin(j*2.4),r*.84*cos(j*2.4)),.81*r,between(c,hydrogen,.13),alpha);
        prev=p;
      }
    }
    if(blend<.001)continue;
    const nodes=centers.map(([a,b,c],i)=>{
      const wobble=.193-.061*phi;
      const grow=k?1-.082*phi:1;
      return offset(grow*a+wobble*cos(i*2.48+.69*t),grow*b+wobble*sin(i*2.83+.54*t),c+.21*cos(t*.5+1.61*i));
    });
        const core=(p,size,seed,opacity,n=29)=>{
      if(size<.005)return;
      const hue=between(link,gold,.106*key(seed+1));
      draw.ball(p,.864*size,hue,opacity);
      // LA가 많은 안쪽은 조밀하다. 블록형의 GL은 PEG가 닿는 바깥쪽에 드러난다.
      for(let j=0;j<n;j++){
        const u=(j+.5)/n,v=2*u-1,a=2.4*j+seed+.13*t;
        const gl=k?key(j+seed)<.24:j%3===1;
        const r=size*((gl&&!k?.886:.787)+.082*sin(j*2.88+t*.36));
        const h=sqrt(1-v*v);
        const q=move(p,r*h*cos(a),r*v,r*h*sin(a));
        draw.ball(q,(.219+.04*sin(a))*size,gl?gold:between(link,gold,.23*key(j+seed)),opacity);
      }
    };
    const r=(.547+.161*phi)*(k?1+.25*phi:1);
    nodes.forEach((p,i)=>{
      core(p,r,i,blend);
      // PEG 코로나가 코어 밖을 감싼다. 같은 코어에 두 끝이 들어간 가닥도 남긴다.
      for(let j=0;j<5;j++){
        const a=t*.082+j*2.4+i*1.38;
        const reach=r+.52+.21*cos(j*3+i+t*.5);
        const tilt=.49+.42*cos(j*2.51+i);
        const path=[];
        for(let m=0;m<=12;m++){
          const u=m/12, b=PI*u, d=sin(b), h=a+(u-.5)*1.31+.07*sin(5*b+t*.7);
          const l=.56*r+(reach-.56*r)*d+.041*sin(6*b+t*.66)*d;
          path.push(move(p,l*cos(h),l*sin(h)*(.79+.25*tilt),.66*l*cos(b+i+j)));
        }
        wetStrand(draw,arc(path,15),.056,between(pale,blue,.35),blend*(.67+.31*tilt),a,false);
      }
    });
    edges.forEach(([a,b],i)=>{
      const p=nodes[a],q=nodes[b];
      if(k===0){
        const start=5.91+key(i*.819)*3.24;
        const u=ease(start,start+2.44,t);
        const mid=between(p,q,.5);
        const dest=move(between(move(p,.11,-.03,.07),q,u),.15*sin(PI*u),.12*sin(PI*u),.45*sin(PI*u));
        const bend=.21+.31*cos(2.4*i+.56*t);
        const angle=i*2.39+.22*cos(t*.73+i);
        const head=move(p,.87*cos(angle),.87*sin(angle),.63);
        const turn=move(p,1.23*cos(angle+.62),1.23*sin(angle+.62),.52);
        const tail=move(p,.83*cos(angle+1.32),.83*sin(angle+1.32),.36);
        const path=arc([p,between(head,move(p,.31,.2,.59),u),
          between(turn,move(mid,0,bend,.68+.19*sin(i+t*.8)),u),
          between(tail,move(dest,-.21,-.25+.49*cos(i+.44*t),.62),u),dest],23);
        wetStrand(draw,path,.086,ink,blend,2.21*i,false);
        draw.ball(move(dest,0,0,.31),.182,link,blend);
        draw.ball(move(dest,-.051,.084,.49),.127,gold,blend);
      }else{
        // 먼저 두세 미셀이 합쳐진다. 뒤이어 서로 다른 무리가 융합한다.
        const early=[0,3,5,8].includes(i);
        const start=early?7.49+key(i)*2.24:11.62+key(i)*2.15;
        const u=ease(start,start+(early?3.24:3.06),t);
        if(u<.002)return;
        for(const side of [-1,1]){
          const start=side===1?p:q;
          const far=side===1?q:p;
          let prev=start;
          for(let n=1;n<=3;n++){
            const f=u*(n/6);
            const v=between(start,far,f);
            const h=.25*sin(PI*f)*cos(i*1.47+t*.47);
            const s=r*(.858-.073*n)*ease(.04,.66,u);
            const point=move(v,h,-.51*h,.22*h);
            // 폴리에틸렌글리콜 가교 없이 양쪽 코어가 넓어져 하나의 상이 된다.
            draw.line(prev,point,.789*s,link,blend);
            core(point,s,2.11*i+n*1.2,blend,7);
            prev=point;
          }
        }
      }
    });
    hydration(draw,t,5.96,3.46,54,blend*.74,x,y);
  }
}
