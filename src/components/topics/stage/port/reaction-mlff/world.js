/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/world.js by integration/port-topics.mjs. Edit it there. */
import {rotation,cues,progress,pair,ease,mix,travel,sweep,equilibrium,seconds} from './motion.js';
import {getMolecule,extent} from './molecules.js';
import {landscape} from './terrain.js';
import {main,formula,carbon,sightings,positions,trajectory} from './network.js';
import {framing,ringPose} from './lens.js';

const pulse=u=>ease(u,.065,.465)*(1-ease(u,.565,.948));
const gauss=x=>Math.exp(-x*x);
const coord=(r,x,y)=>[r.x+r.w*x,r.y+r.h*y];
const mid=(a,b,x)=>[mix(a[0],b[0],x),mix(a[1],b[1],x)];

const amber=[.855,.525,.03],blue=[.166,.40,.657],hot=[.98,.658,.123];

// 3단계의 마지막에는 물과 암모니아를 옆으로 비켜 놓고 요소의 평면을 정면에서 보인다.
function faceProduct(mol,x,y,u) {
  const {atoms,k}=mol;
  // 요소를 정면으로 돌릴 때도 방향만 보간하고 길이는 따로 맞춘다. 용매는 통째로 이동한다.
  const ref=[[-1.14,.70],[0,0],[0,-1.22],[-3.62,1.05],[-2.02,.20],[-1.12,1.71],
    [-4.26,1.77],[1.14,.70],[1.12,1.71],[2.02,.20],null,[3.66,-1.12],null,null,[-4.11,.22]];
  const prev=atoms.map(a=>a.p.slice());
  const subtract=(a,b)=>a.map((v,i)=>v-b[i]);
  const goal=ref.map(p=>p?[x+p[0]*k,y+p[1]*k,0]:null);
  for(const i of [1,3,11])atoms[i].p=prev[i].map((v,j)=>mix(v,goal[i][j],u));
  for(const [a,b] of [[1,0],[1,2],[1,7],[0,4],[0,5],[7,8],[7,9],[3,6],[3,14],[11,10],[11,12],[11,13]]){
    const d=subtract(prev[b],prev[a]),e=a===11?d:subtract(goal[b],goal[a]);
    const vec=d.map((v,j)=>mix(v,e[j],u));
    const s=mix(Math.hypot(...d),Math.hypot(...e),u)/Math.hypot(...vec);
    atoms[b].p=vec.map((v,j)=>atoms[a].p[j]+v*s);
  }

}

export function compose(data,ctx,at,t,knob=sweep(t/seconds[1])){
  const {small:S,room:r}=ctx;
  const {x:X,y:Y,w:W,h:H}=r;
  const items=[],lines=[],beads=[],labels=[];
  const world={items,lines,beads,labels,central:false};
  const ink=ctx.dark?[.68,.72,.79]:[.235,.265,.315], gold=ctx.dark?hot:amber, cool=ctx.dark?[.47,.687,.92]:blue;
  const jade=ctx.dark?[.38,.77,.74]:[.09,.48,.44];
  const pos=(x,y)=>coord(r,x,y);
  function react(cue){
    const u=progress(t,cue);
    if(u>=.25&&u<=.75)world.central=true;
    return u;
  }
  function mol(key,id,x,y,k,op,opt={}){
    if(op<.001)return;
    const obj=getMolecule(data[key],id,x,y,k,op,t,opt);
    items.push(obj);
    return obj;
  }
  function label(text,x,y,op,style=''){
    if(op>.01)labels.push({text,x,y,op,style});
  }
  function wire(a,b,c,width,color,opacity,grow=1,head=0){
    if(opacity>.005&&grow>.002)lines.push({a,b,c,width,color,opacity,grow,head});
  }
  function line(a,b,w,col,op){
    if(Math.hypot(a[0]-b[0],a[1]-b[1])>.05)wire(a,mid(a,b,.5),b,w,col,op);
  }
  function curve(P,width,color,op,stop=1){
    for(let j=0;j<12;j++){
      const a=j/12,b=Math.min((j+1)/12,stop);
      if(b-a<.0001)break;
      const A=P(a),C=P(b);
      wire(A,mid(mid(A,C,.5),P((a+b)*.5),2),C,width,color,op);
    }
  }
  // 장벽을 비교하는 두 곡선은 각 반응물의 기준에서 출발해 전이 상태까지만 간다.
  // 생성물의 에너지를 모르는 경로에는 내리막을 그리지 않는다.
  function ridges(x,y,w,h,heights,op,symbol,step=[],opposite=false){
    if(op<.001)return;
    world.comparison=heights;
    const dx=S?13:21;
    if(symbol)label(symbol,x-dx,y-h*.71,op);
    line([x,y],[x+w,y],S?.75:1.05,ink,.40*op);
    for(let j=0;j<2;j++){
      const col=j?cool:gold;
      const start=opposite?j:0;
      const end=opposite?(j?.59:.41):(j?.94:.71);
      const P=u=>[x+w*mix(start,end,u),y-h*heights[j]*.5*(1-Math.cos(Math.PI*u))];
      curve(P,S?1.8:2.81,col,op);
      if(step[j]!=null){
        const v=step[j],p=P(Math.min(1,2*v));
        if(v<=.54)beads.push({p,r:S?4.4:7,c:col,op:op*ease(v,0,.12)*(1-ease(v,.5,.54))});
      }
    }
  }

  function ion(m){
    const a=m.atoms.at(-1),[x,y]=a.p;
    const outside=a.r<(m.ba?21:14);
    label(m.ba?'Ba²⁺':'K⁺',x-(outside?a.r+22:0),y,m.op,outside?'':'ion');
    // 한 단위의 음전하가 두 산소에 나뉜다. 양끝에서만 특정 산소에 붙인다.
    const before=m.atoms[0],after=m.atoms[m.m.name==='HK'?4:5];
    const v=extent(m.m.name,m.u);
    // 끝에서는 형식 전하 하나, 옮겨 가는 동안에는 두 산소에 부분 전하를 표시한다.
    const shared=ease(v,.025,.148)*(1-ease(v,.852,.975));
    for(const [a,q] of [[before,1-v],[after,v]]){
      if(shared>.5)label('δ⁻',a.p[0],a.p[1],m.op*shared*(.54+.46*q),'charge');
      else if(q>.5)label('−',a.p[0],a.p[1],m.op*(1-shared),'charge');
    }
  }

  function liquid(water,op=1){
    if(op<.001)return;
    world.liquid={t,water,op,room:r,oh:data.H2O.q,nh:data.NH3.q,
      land:at===2?1-ease(t,21.95,24.39):0,graph:at===2?ease(t,25,26):0};
  }

  if(at===0){
    const u=react(cues.opening),move=travel((t-1.62)/9.73,.10,.105);
    const [fx,fy,scale]=framing(ctx.W??W+2*X,ctx.H??H/.60);
    const k=Math.min(S?W/11.99:W/17.8,H/(S?12.6:8.94));
    const [cx,cy]=pos(S?.536:.396,S?.343:.493);
    const clock=Math.max(0,t-1.62);
    const ring=mol('ring','opening',mix(fx,cx,move),mix(fy,cy,move),mix(scale,k,move),1,{
      u,pose:ringPose(),jig:.005*move,heat:mix(.92,.41,move)+.59*pulse(u)});
    ring.t=clock;
    world.framing=move;
    if(S)ridges(...pos(.33,.948),W*.45,H*.18,[14.7/28.7,1],ease(t,11.23,12.26),'G',[u]);
    else ridges(...pos(.747,.646),.204*W,H*.328,[14.7/28.7,1],ease(t,11.23,12.26),'G',[u]);
  }

  if(at===1){
    const cycle=world.pair=pair(t,knob);
    world.central=cycle.coords.some(u=>u>=.25&&u<=.75);
    const k=Math.min(W/(S?14.73:16.93),H/(S?9.41:6.64),85);
    const y=Y+(S?.385:.506)*H-.981*k;
    for(let j=0;j<2;j++){
      const u=cycle.coords[j],x=X+W*(j?(S?.747:.755):(S?.252:.24));
      const m=mol(j?'MeBa':'HK','pair-'+j,x,y,k,1,{
        u,seed:j,barium:knob>=.5,hue:j,heat:pulse(u),
        change(a){
          if(a.i===(j?3:7)){a.rim=j?-.98:.98;}
        }
      });
      ion(m);
    }
    const heights=cycle.profiles.map(([a,b])=>(b-a)/.76);
    const w=W*(S?.53:.283),h=H*(S?.225:.38);
    const foot=Y+H*(S?.952:.899);
    ridges(X+(W-w)/2,foot,w,h,heights,1,'G',cycle.coords);
  }

  if(at===2){
    const peel=travel((t-21.94)/3.12,.09,.13),fade=ease(t,25.16,25.92);
    liquid(false);
    if(fade<1){
      const u=react(cues.add),v=react(cues.split);
      const land=world.terrain=landscape(r,t,u,v);
      const k=Math.min(W/10.56,H/10.18,53);
      const [x,y]=[mix(land.px,pos(.5,.5)[0],peel),mix(land.py-3.12*k,pos(.5,.46)[1],peel)];
      const second=t>11.9,p=second?v:u;
      const m=mol(second?'ureaC':'ureaA','urea',x,y,k,1-fade,{u:p,heat:pulse(p)});
      if(m){
        // 두 반응에 공통으로 남는 N–H의 끝점을 골짜기 바닥에 맞춘다.
        const foot=m.atoms[5],dx=land.px-foot.p[0],dy=land.py-foot.p[1]-foot.r-.04*k;
        for(const a of m.atoms){
          a.p[0]+=dx*(1-peel);
          a.p[1]+=dy*(1-peel);
        }
        if(peel>0)faceProduct(m,x,y,peel);
        land.molecule=m;
      }
      if(peel>.05){
        label('CO(NH₂)₂',x,y+2.66*k+9,ease(peel,.52,.86)*(1-ease(t,25.2,25.56)));
        label('H₂O',x-3.65*k,y+2.66*k+9,ease(peel,.52,.86)*(1-ease(t,25.2,25.56)));
      }
    }
    if(fade>.001){
      const tau=world.tau=.25*travel((t-26.11)/6.18)+.75*travel((t-32.29)/6.72,.29,.24);
      const eq=world.equilibrium=equilibrium(tau);
      const h=react(cues.proton),out=travel((t-31.1)/5.81);
      const k=Math.min(W/(S?10.5:15.9),H/7.72,72);
      const [x,y]=pos(S?.534:.416,S?.338:.461);
      const m=mol('proton','donor',x,y,k,fade,{pose:rotation(-.24,-.12,.076),u:h,heat:pulse(h)});
      for(const a of m.atoms){
        if(a.i>=7){
          a.p[0]+=out*k*(S?1.03:1.57);
          a.p[1]-=out*k*.79;
          a.p[2]-=out*k*3.0;
        }
        if(a.i===3||a.i===7)label(a.i===3?'−':'+',a.p[0],a.p[1],fade*(1-extent('proton',h)),'charge');
      }
      // 곁에 있던 암모니아가 분자 단위로 멀어진다. 마지막 한 분자는 남는다.
      for(let j=0;j<4;j++){
        const drop=j===0?0:ease(1-eq.shell,(j-1)*.124+.01,.51+.15*(j-1));
        const [dx,dy]=[[-1.86,-2.55],[.95,-2.04],[-3.25,2.01],[.82,1.93]][j];
        const move=1+.40*drop;
        const nk=k*(.55-.25*drop);
        mol('NH3','shell'+j,x+k*(dx*move+.083*Math.sin(.78*t+j)),y+k*(dy*move+.065*Math.cos(.75*t+2*j)),nk,fade,{
          pose:rotation(j*.79+.25*t,.35*Math.sin(j-t*.38),j*.64-.15*t),z:-2.73*k-drop*4*k});
      }
      const [x0,y0]=pos(S?.26:.731,S?.966:.714);
      const w=W*(S?.535:.213),bh=H*(S?.166:.344);
      const P=f=>[x0+w*f,y0-bh*equilibrium(f).yield];
      // Y(T)는 온도별 평형을 연결한 선이다. 에너지 그림의 움직이는 점을 쓰지 않는다.
      const appear=fade*ease(t,26.07,27.05);
      label('Y',x0-(S?14:23),y0-bh*.89,appear,'teal');
      label('T',x0+w+(S?14:23),y0,appear);
      line([x0,y0],[x0+w,y0],S?.78:1.13,ink,.53*appear);
      curve(P,S?1.85:3.0,jade,.33*appear);
      curve(P,S?2:3.14,jade,appear,tau);
      const [tx,ty]=P(tau);
      line([tx,y0+6],[tx,ty],S?1:1.36,jade,appear);
      const acid=h>.5?'NH₂COOH':'NH₂COO⁻';
      label(acid,x-1.37*k,y+(S?2.89:3.34)*k,ease(t,25.93,26.21)*(1-4*h*(1-h)));
    }
  }

  if(at===3){
    liquid(true,1);
    const wide=S&&H>.965*W;
    const transfer=travel((t-14.12)/5.01,.29,.33);
    
    for(const j of [0,1]){
      const u=react(j?cues.acid:cues.methyl);
      const [x,y]=wide?pos(j?.46:.5,j?.731:.233):pos(j?.668:.212,j?.524:.438);
      const k=wide?Math.min(H/(j?10.5:14.6),W/8.9):Math.min(W/(j?14.35:12.83),H/(j?5.93:8.31),75);
      const m=mol(j?'acetB':'acetA',j?'carboxyl':'methyl',x,y,k,1,{
        u,seed:j,heat:Math.max(pulse(u),j?gauss((u-.729)/.137):0),jig:.005
      });
      const initial=m.atoms[0].p.slice();

      const site=pos(...positions(S)[j?2:1]);
      // 둘째 표본에서 떨어진 메틸 라디칼 자체가 다음 노출의 기준점이 된다.
      if(transfer>0){
        const s=mix(1,Math.min(W/(S?15.9:21.7),H/10.32)/k,transfer);
        for(const a of m.atoms){
          const methyl=j&&[0,4,5,6].includes(a.i);
          const recede=j?!methyl:a.i===4||a.i>=8;
          if(recede){
            // 떨어져 나간 물과 이산화 탄소는 같은 덩어리로 초점면에서 멀어진다.
            const origin=m.atoms[j&&a.i<4?1:8];
            const centre=origin.before??origin.p;
            a.before=a.p.slice();
            const factor=1-.72*transfer;
            a.p[0]=centre[0]+(a.p[0]-centre[0])*factor+k*transfer*(j?.86:-.46);
            a.p[1]=centre[1]+(a.p[1]-centre[1])*factor+k*transfer*(j?-1.82:.65);
            a.p[2]=centre[2]+(a.p[2]-centre[2])*factor-transfer*640;
            a.r*=factor;
            a.retreat=transfer;
            a.op*=1-ease(transfer,.012,.79);
            a.rodScale=factor/s;
          }else{
            // 탈탄산이 끝난 뒤 메틸기 평면을 돌려 세 수소를 모두 보여 준다.
            const turn=j?transfer*1.36:0;
            const dx=a.p[0]-initial[0],dz=a.p[2]-initial[2];
            a.p[0]=mix(initial[0],site[0],transfer)+s*(Math.cos(turn)*dx+Math.sin(turn)*dz);
            a.p[1]=mix(initial[1],site[1],transfer)+s*(a.p[1]-initial[1]);
            a.p[2]=s*(initial[2]-Math.sin(turn)*dx+Math.cos(turn)*dz);
            a.r*=s;
          }
        }
        m.k*=s;
      }
      m.atoms[0].rim=.59+.36*transfer-(j?.62:.29)*ease(t,19.37,21.64);
      const oh=m.atoms[8].p;
      const short=1-ease(t,14.24,14.76);
      const below=wide&&!j;
      const atWater=[oh[0]+(below?1.99*k:0),oh[1]+(below?0:(j?-1:1)*(.84*k+10))];
      label('•OH',...atWater,1-ease(u,.26,.46));
      label('H₂O',...atWater,short*ease(u,j?.624:.79,j?.731:.95));
      const c=m.atoms[0].p;
      if(!j){
        label('•CH₂COOH',mix(x,c[0]+.83*m.k,transfer),Math.min(...m.atoms.slice(0,4).map(a=>a.p[1]-a.r))-17,ease(u,.67,.93)*(1-ease(t,17.72,19.63)));
      }else{
        label('CH₃COO•',x-.76*k,y-2.06*k-8,ease(u,.558,.604)*(1-ease(u,.67,.714)));
        label('CO₂',m.atoms[1].p[0],y+1.86*k+10,short*ease(u,.83,.97));
        label('•CH₃',c[0],c[1]+1.88*m.k+9,ease(u,.83,.97)*(1-ease(t,19.17,19.83)));
      }
    }
    traceCarbon(t);
  }

  function traceCarbon(t){
    if(t<14.45)return;
    const k=Math.min(W/(S?15.9:21.7),H/10.32);
    const [root,above,start,...pts]=positions(S).map(q=>pos(...q));
    const trails=world.trails=[];
    function expose(from,to,index,progress,opacity,focus=0){
      if(opacity<.002||progress<.002)return;
      trails.push({from,to,index,progress,opacity,focus,r:k*.50});
    }
    const alpha=ease(t,16.93,19.14);
    if(alpha>.001){
      const acid=mol('CH3COOH','sample',...root,k*.82,alpha,{pose:rotation(-.51,-.25,.16)});
      const [x,y]=acid.atoms[0].p;
      for(const a of acid.atoms){a.p[0]+=root[0]-x;a.p[1]+=root[1]-y;}
      acid.atoms[0].rim=.77;
    }
    expose(root,above,0,alpha,.74*alpha,alpha*(1-ease(t,19.12,20.2)));
    expose(root,start,1,alpha,.83*alpha,alpha*(1-ease(t,19.37,21.2)));
    let prev=start;
    for(let j=0;j<pts.length;j++){
      const key=main[j+2],i=carbon(key),when=sightings[j+1],next=sightings[j+2]??47;
      const begin=sightings[j]+.18;
      const a=travel((t-begin)/(when-begin),.24,.24);
      if(a<=.0001)break;
      const q=pts[j],head=trajectory(prev,q,j+2,a);
      const focus=ease(t,begin,when-.23)*(1-ease(t,when+.21,next-.42));
      expose(prev,q,j+2,a,1-.39*ease(t,when+.75,when+3.18),focus);
      // 산화가 진행되어도 빛나는 원자는 같은 탄소다.
      const exposure=ease(a,.064,.376);
      const old=(S?[.82,.69,.80,.66,.74,.86]:[1.08,.88,1.02,.86,.92,1.1])[j];
      const scale=k*mix(old,S?1.30:[1.75,1.64,1.88,1.65,1.70,2.06][j],focus)*(.85+.15*exposure);
      const m=mol(key,'net'+key,head[0],head[1],scale,exposure,{
        pose:rotation(-.22+.15*Math.cos(.57*t+j),.37+.17*Math.sin(.42*t),.34*Math.cos(j-.27*t)),seed:j});
      if(!m)break;
      const c=m.atoms[i].p.slice();
      for(const atom of m.atoms) {
        atom.p[0]+=head[0]-c[0]; atom.p[1]+=head[1]-c[1];atom.p[2]+=focus*148+head[2]-74;
        if(!S&&j<5)atom.c=atom.c.map((x,c)=>mix(x,[.44,.57,.62][c],.27*(1-focus)));
      }
      m.atoms[i].rim=.28+.72*focus;
      if(key==='CO')for(const atom of m.atoms)label(atom.e==='C'?'−':'+',...atom.p.slice(0,2),m.op*ease(a,.35,.56),'charge');
      const d=j===0||j===2||j===4||j===5?-1:1;
      const edge=d<0?Math.min(...m.atoms.map(a=>a.p[1]-a.r)):Math.max(...m.atoms.map(a=>a.p[1]+a.r));
      const stay=j===5?1:1-ease(t,when+.58,when+1.27);
      if(S&&j<5)label(formula[key],X+.50*W,Y+.95*H,ease(a,.76,1)*stay);
      else label(formula[key],q[0],edge+d*(S?12:16),ease(a,.84,1)*stay);
      prev=q;
    }
  }
  if(at===4){
    // 앞 장면의 요소 합성을 되풀이하던 도입부를 빼고 고리 열림에서 시작한다.
    t+=3.5;
    if(t>3.56){
      const show=ease(t,3.56,4.42);
      const lock=travel((t-4.55)/7.0,.25,.34),loss=ease(t,8.38,12.14);
      const leave=travel((t-12.39)/3.32,.25,.27),release=travel((t-13.29)/3.53,.25,.26),drift=1-lock;
      const [cx,cy]=pos(S?.496:.409,S?.365:.49);
      const k=Math.min(W/(S?22:27.4),H/(S?14.8:12.84),40);
      const target=Math.min(W/(S?12.22:17.14),H/(S?11.86:9.14));
      const ka=mix(k,target,release);
      const a=mol('ring','radical',cx,cy,ka,show,{u:react(cues.close),
        pose:release===1?ringPose():rotation(mix(.12,.35408746,release),mix(Math.PI+.89,3.23984347,release),mix(.44-.28*drift,-.09777593,release)),
        heat:.28*(1-release)+pulse(progress(t,cues.close))});
      if(a){
        const ref=a.atoms[14].p.slice();
        const dist=3.37+4.59*drift;
        const pivot=[cx-k*dist*.5,cy+k*(.23-.69*drift*Math.sin((t-4.4)*1.43)),-k*.95];
        for(const atom of a.atoms){
          for(let i=0;i<3;i++)atom.p[i]+=(pivot[i]-ref[i])*(1-release);
          if(atom.i===14)atom.rim=-(.41+.44*lock)*(1-release);
        }
        if(leave<1){
          const b=mol('monomer','partner',cx,cy,k,show,{pose:rotation(.08+.32*drift,.04-.74*drift,-.20+.59*drift)});
          b.k*=1-leave*.42;const ref=b.atoms[11].p.slice();
          for(const atom of b.atoms){
            atom.p[0]=cx+k*dist*.5+leave*W*.168+(atom.p[0]-ref[0])*(1-leave*.42);
            atom.p[1]=cy+k*(-.23+.69*drift*Math.sin((t-4.4)*1.43))-leave*H*.215+(atom.p[1]-ref[1])*(1-leave*.42);
            atom.p[2]+=-ref[2]+k*.95-330*leave;atom.r*=1-leave*.42;atom.op*=1-ease(leave,.50,.98);
            if(atom.i===11)atom.rim=-.73*lock;
          }
          // 단량체가 향할 수 있는 각도의 폭을 단량체와 같은 중심에서 좁힌다.
          const c=b.atoms[11].p;
          const fan=.575*drift+.07;
          const range=k*(1.45+1.9*drift);
          world.approach={x:c[0],y:c[1],radius:range,angle:fan,op:show*(1-leave)};
          for(const sign of [-1,1]){
            const P=v=>[c[0]-range*Math.cos(fan*v),c[1]+sign*range*Math.sin(fan*v)];
            curve(P,S?1.05:1.47,cool,show*(1-leave)*.81);

          }
        }
      }
      const heights=[14.7/28.7,mix(.34,1,loss)];
      const [x,y]=pos(S?.31:.788,S?.94:.638);
      const span=W*(S?.455:.181),h=H*(S?.165:.297);
      ridges(x,y,span,h,heights,show,'',[progress(t,cues.close)]);
      label('Enthalpy',x+span*.51,y-h-9,show*(1-ease(t,8.06,9.17)));
      label('G',x-(S?14:21),y-h*.84,show*ease(t,9.17,10.08));
    }
  }
  return world;
}
