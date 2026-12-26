/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/cooperative.js by integration/port-topics.mjs. Edit it there. */
import {samples,clockState,layout,sideEntry} from "./balance.js";
const {sin,cos,abs}=Math;
export function groupAnimation(ctx,measureGroup,{waters,water,plus,put,network,RAD,PAINT,GLASS,ST,ease,point}){
    /* 5장면에서 본 집단 운동을 6장면의 세 칸에 같은 배율로 놓는다.
       빨간색은 변위가 서로 관련된 물을 추적한다. 수소 결합은 별도로 거리와 각도로 찾는다.
       이온과 껍질, 껍질을 떠나는 사건은 이 비교에 들어가지 않는다. */
    const joint=waters(7);
    const sites=[
      [0,.76,0],[-2.09,-.83,.98],[2.08,-.85,-1.02],
      [-3.54,1.31,2.12],[3.55,1.27,-2.07],[-4.56,-1.38,-.19],[4.48,-.96,.42]
    ];
    const bank=[
      [-4.88,2.73,-1.78],[.43,2.51,-4.78],[-2.72,-.21,-4.76],
    ];
    const surround=waters(bank.length);
    // 카메라가 물러나는 동안 첫 자세로 부드럽게 이행한다. 각도와 O–H 길이는
    // 보간한 두 방향으로 다시 맞춰서, 분자가 움츠러들지 않도록 한다.
    function align(d,j,previous,f){
      if(!previous || f>=1)return;
      const q=j*ST;
      const point=k=>[0,1,2].map(i=>previous[q+k+i]*(1-f)+d.P[q+k+i]*f);
      const p=point(0);
      water(d,j,p,plus(point(3),p,-1),plus(point(6),p,-1),true);
    }
    // 같은 배율을 쓰되 세 집단을 비스듬히 바라보는 방향을 달리한다.
    // 원자 세 개에 같은 회전을 적용한 다음 결합을 판정한다.
    function lensPose(d,j,one,k){
      const X=one?.21:[.19,.21,-.15][k],Y=one?-.038:[.035,-.038,-.105][k];
      const Z=one?-.07:[.02,-.07,.05][k],P=d.P;
      for(let q=ST*j;q<ST*j+9;q+=3){
        const y=P[q+1]*cos(X)-P[q+2]*sin(X),z=P[q+1]*sin(X)+P[q+2]*cos(X);
        const x=P[q]*cos(Y)+z*sin(Y);
        P[q+2]=-P[q]*sin(Y)+z*cos(Y);
        P[q]=x*cos(Z)-y*sin(Z);P[q+1]=x*sin(Z)+y*cos(Z);
      }
    }
    // 수소 결합을 바꾼 물과 이웃은 같은 순서로 따라간다. 집단을 재는 동안
    // 분자마다 한 벌의 표면만 보이도록 자세와 수소 방향을 이어 준다.
    function follow(d,j,origin,source,oy){
      const p=origin.P,u=origin.u,q=j*ST;
      const mixed=k=>[0,1,2].map(i=>{
        const v=p[source*ST+k+i]-(i===1?oy:0);
        return v+(d.P[q+k+i]-v)*u;
      });
      const o=mixed(0);
      const a=plus(mixed(3),o,-1),b=plus(mixed(6),o,-1);
      water(d,j,o,a,b,true);
    }
    // 카메라가 돌아갈 때 두 산소가 직선으로 서로를 가로지르지 않게
    // 가장 가까워지는 구간에서 두 궤적을 같은 양만큼 반대 방향으로 굽힌다.
    function clearance(P,count,weight){
      for(let i=0;i<count;i++)for(let j=0;j<i;j++){
        const u=i*ST,v=j*ST;
        const gap=Math.hypot(P[u]-P[v],P[u+1]-P[v+1],P[u+2]-P[v+2]);
        if(gap>2.65)continue;
        const shift=weight*(gap<2.45?(2.55-gap):2.5*(2.65-gap)**2)*.5/gap;
        for(let c=0;c<3;c++){
          const amount=shift*(P[u+c]-P[v+c]);
          for(let h=0;h<9;h+=3){P[u+h+c]+=amount;P[v+h+c]-=amount;}
        }
      }
    }
    // O–H 축 둘레로 다른 수소를 돌린다. 결합각은 water에서 다시 맞춘다.
    function swivel(axis,v,angle){
      const [x,y,z]=axis, [a,b,c]=v;
      return plus(v.map(x=>x*cos(angle)),[y*c-z*b,z*a-x*c,x*b-y*a],sin(angle)/Math.hypot(x,y,z));
    }
    const target=[1,5,6,1,2,1,2];
    function groupPose(sample,t,ox,oy,a,one,carry,origin){
      const {loosen:u}=clockState(t,sample), active=sample.count;
      // 같은 박자에 자리를 옮기고, 바깥 물은 그 박자를 따르지 않는다.
      // 가운데 물이 먼저 돌아서면 이웃의 수소가 빈 곳으로 들어온다.
      const arc=sin(Math.PI*u);
      const travel=one?1:.63;
      const points=sites.map(([x,y,z],j)=>{
        const ph=1.67*j, move=j<active;
        const lean=move ? -.088+.178*u+.052*arc*cos(ph) : .024*sin(t*.57+ph);
        const dx=move ? travel*(-.49+1.11*u+.54*arc)+.14*u*sin(ph) : .11*sin(ph+.56*t);
        const dy=move ? .22-.74*arc-.29*u+.19*u*cos(ph) : .13*cos(ph+.46*t);
        return [x*cos(lean)-y*sin(lean)+dx+.044*sin(.81*t+ph),
          x*sin(lean)+y*cos(lean)+dy+.045*cos(.68*t+ph),
          z+.062*sin(.61*t+ph)+(move?.31*u*sin(ph+.71):-4.4)];
      });
      for(let j=0;j<7;j++){
        const p=points[j], w=1.76*j+.85*t;
        const joined=j<active;
        const facing=plus(points[target[j]],p,-1);
        if(j===0){
          const right=plus(points[2],p,-1);
          water(joint,j,p,facing,swivel(facing,right,1.69*ease(u,.14,.62)),true);
        }else if(j===2){
          const out=active>6?facing:[2.40,-.11,1.44];
          const center=plus(points[0],p,-1);
          water(joint,j,p,out,swivel(out,center,1.78*(1-ease(u,.46,.93))),true);
        }else if(j<5){
          const out=j===1&&active<6?[-2.47,-.55,-1.17]:facing;
          water(joint,j,p,out,swivel(out,[.19*cos(w),j===1?-1:1,.51],.14*sin(w)+.95*u),true);
        }else water(joint,j,p,[(j===5?-.79:.73),-.74+.29*u,.32*sin(w)],[0,1,1]);
        lensPose(joint,j,one,samples.indexOf(sample));
        if(carry)align(joint,j,carry.central,carry.progress);
        if(origin)follow(joint,j,origin,origin.members[j],oy);
        joint.paint[j]=joined?1:origin?1-ease(origin.u,.07,.55):0;
        joint.seen[j]=a*(joined?1:.47+.53*joint.paint[j]);
      }
      if(origin){
        const weight=ease(origin.u,0,.17)*ease(origin.u,1,.77);
        for(let i=0;i<3;i++)clearance(joint.P,7,weight);
      }
      for(let j=0;j<7;j++)
        put(joint.P,j*ST,2,RAD.O,PAINT.O,joint.paint[j],GLASS,joint.seen[j],j<active?0:.093,0,ox,oy);
      network(joint,ox,oy,1,joint.seen,(i,j)=>i<active&&j<active ? 1.11 : .16);
      bank.forEach(([x,y,z],j)=>{
        const phase=.42*t+1.83*j;
        water(surround,j,[x+.17*sin(phase),y+.13*cos(phase),z],[sin(phase),-.6,cos(phase)],[1,.35,.34]);
        lensPose(surround,j,one,samples.indexOf(sample));
        if(carry)align(surround,j,carry.bank,carry.progress);
        if(origin && j===0)follow(surround,j,origin,105,oy);
        const gain=origin&&j!==0?ease(origin.u,.4,.985):1;
        const pigment=origin&&j===0?1-ease(origin.u,.03,.58):0;
        put(surround.P,j*ST,2,RAD.O,PAINT.O,pigment,GLASS,a*gain*(.52+.48*pigment),.105+.009*abs(z),0,ox,oy,.48);
      });
    }
    function cooperative(t,a,single,carry=null,origin=null){
      if(a<.01)return;
      const l=layout(ctx,single,carry),oy=(l.midY-l.cy)/l.scale;
      if(carry&&!carry.central){
        carry.central=joint.P.slice();
        carry.bank=surround.P.slice();
      }
      for(const k of single ? [1] : [0,1,2]){
        const visible=(carry&&k!==1 ? sideEntry(t):1)*a;
        if(visible>.001)groupPose(samples[k],t,(k-1)*l.col/l.scale,oy,visible,single,k===1?carry:null,origin);
      }
      measureGroup.draw(single,t,a,point,carry);
    }
    return cooperative;
}
