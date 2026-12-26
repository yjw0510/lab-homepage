/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/joints.js by integration/port-topics.mjs. Edit it there. */
// 8T2V의 무릎과 다리 도메인, 2KNC의 막관통 나선. stage_models.py의 bone_index 순서다.
// 각 칸에는 단위 사원수와 평행 이동을 둔다. 두 사슬은 무릎에서 크게 함께 접히고,
// 한 도메인 안에서는 모든 리본 고리가 같은 만큼 회전한다.
import { ease } from "./story.js";
import { swell } from "./membrane.js";
const {sin,cos,hypot}=Math;
export const BONES=12;
export const helixAxes=[[-2.445,-1.638,.054,-.11],[-1.674,-1.587,-.193,.446]];

export function drift(s) {
  const t=s.membraneTime;
  if (s.open<=.001) return;
  const amount=s.open**2;
  for(let i=0;i<s.post.length;i++) {
    const p=s.post[i], a=i*2.39996, u=t*(.56+.11*sin(3.16*i+1.4));
    p.x+=amount*(.34*sin(u+a)+.15*cos(1.83*u+1.1*i)+.06*sin(3.4*u+a));
    p.y+=amount*(.31*cos(.86*u+2.71*i)+.13*sin(1.91*u-a));
    p.yaw+=amount*(.074*sin(2.26*u+a)+.027*cos(4.9*u+1.73*i));
  }
}

export function joints(T,hinge) {
  const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
  const axis=v(...hinge.axis), origin=hinge.pivot;
  const root=[-2.06,-1.6,-2.15], ankle=[-1.54,-.96,.57];
  const transform=()=>({q:new T.Quaternion(),d:v()});
  const rows=Array.from({length:9},()=>Array.from({length:BONES},transform));
  const one=transform(), aux=transform(), turn=new T.Quaternion();
  const pivot=v(), a=v(), b=v(), r=v(), local=v();
  // 한 도메인을 회전시켜도 그 관절의 위치는 부모 도메인에 고정된다.
  function hingeAt(out,base,point,q,offset=null,weight=0) {
    pivot.set(...point);
    a.copy(pivot).applyQuaternion(q);
    a.subVectors(pivot,a);
    if(offset) a.addScaledVector(b.set(...offset),weight);
    out.d.addVectors(base.d,a.applyQuaternion(base.q));
    out.q.multiplyQuaternions(base.q,q);
  }
  function bend(out,base,point,x,y,z) {
    const angle=hypot(x,y,z);
    r.set(x,y,z).multiplyScalar(1/(angle||1));
    hingeAt(out,base,point,turn.setFromAxisAngle(r,angle));
  }
  // 다리 쪽 이음매를 고정하고, 무릎의 양끝이 벌어지지 않도록 다리의 방향만 돌린다.
  const hingeStart=v(),baseTip=v(),targetTip=v(),correct=new T.Quaternion(),zero=new T.Quaternion();
  function connect(leg,thigh,foot,knee,target) {
    hingeStart.set(...foot).applyQuaternion(leg.q).add(leg.d);
    baseTip.set(...knee).applyQuaternion(leg.q).add(leg.d).sub(hingeStart).normalize();
    targetTip.set(...target).applyQuaternion(thigh.q).add(thigh.d).sub(hingeStart).normalize();
    correct.setFromUnitVectors(baseTip,targetTip).slerp(zero,.27);
    leg.d.sub(hingeStart).applyQuaternion(correct).add(hingeStart);
    leg.q.premultiply(correct);
  }
  function rig(p,i,t,wave) {
    const bones=rows[i], fold=p.fold;
    // 주기가 서로 맞물리지 않는 느린 굽힘에 짧은 국소 진동을 포갠다.
    const seed=2.399963*i, w=1.28+.31*sin(3.77*i+.37);
    const u=t*w+seed, f=.70*fold, energy=1-f;
    const slow=sin(u)+.40*cos(1.71*t-.68*seed);
    const across=cos(.84*u+1.31*i)+.43*sin(1.59*u-1.05);
    const lean=(p.lean||0)/20, c=cos(p.yaw), s=sin(p.yaw);
    const slopeX=wave*(swell(p.x+.5,p.y,t)-swell(p.x-.5,p.y,t));
    const slopeY=wave*(swell(p.x,p.y+.5,t)-swell(p.x,p.y-.5,t));
    const rx=.020*slow+.24*(c*slopeY-s*slopeX);
    const ry=.021*across-.24*(c*slopeX+s*slopeY);
    const fine=(k,g=1)=>g*(sin(t*(2.81+.71*cos(seed+k))+seed+2.27*k)
                       +.38*sin(t*(4.83+.79*sin(i+1.71*k))-.7*seed-1.48*k));
    const bow=fold**4;
    // 접힌 채로 막에 비스듬히 기대 있다가 발목, 무릎, 목이 차례로 선다.
    // 막 속 나선에는 발목의 회전이 전달되지 않는다.
    for(let chain=0;chain<2;chain++) {
      const j=chain*5, k=chain*11;
      bend(bones[j],one,root,rx+fine(k,.008),ry+fine(k+1,.008),fine(k+2,.017));
      bend(bones[j+1],bones[j],ankle,
        -.124*bow+energy*(.056*across+s*lean+fine(k+3,.012)),
        -.064*bow+energy*(.056*slow+c*lean+fine(k+4,.012)),.052*cos(u-.9)+fine(k,.022));
      if(chain) bend(bones[7],bones[6],[.55,.35,3.11],fine(6,.026),fine(7,.025),fine(10,.057));
      const calf=chain?8:2;
      bend(bones[calf],bones[calf-1],chain?[.19,1.25,5.57]:[1.62,-1.28,5.12],
        energy*(.075*sin(u-1.75)+fine(4,.026)+fine(k+5,.019)),
        energy*(.085*cos(u-.16)+fine(3,.031)+fine(k+6,.021)),.069*sin(1.28*u)+fine(k+1,.049));
      if(chain) bend(bones[9],bones[8],[-.94,1.73,8.6],fine(8,.029),fine(9,.023),fine(5,.054));
    }
    // 두 다리가 자유롭게 흔들려도 머리가 양쪽으로 찢어지지 않도록 무릎의 자세를 공유한다.
    // 양쪽 이음매의 이동량을 평균하고, 양 다리의 방향 차이는 관절에서 나누어 받는다.
    aux.q.copy(bones[2].q).slerp(bones[9].q,.5);
    aux.d.addVectors(bones[2].d,bones[9].d).multiplyScalar(.5);
    turn.setFromAxisAngle(axis,hinge.angle*fold);
    hingeAt(bones[3],aux,origin,turn,hinge.offset,fold);
    bend(aux,bones[3],origin,energy*(.087*sin(u-2.83)+fine(13,.041)),
      energy*(.076*cos(1.12*u+1.49)+fine(12,.033)),.093*sin(.97*u-.65)+fine(16,.043));
    for(let chain=0;chain<2;chain++){
      const j=chain?10:3, k=chain*9;
      bend(bones[j],aux,chain?[-.98,2.2,11.1]:origin,
           fine(23+k,.013),fine(20+k,.015),fine(16+k,.026));
      bend(bones[j+1],bones[j],[-.8,.55,14.2],
        .070*sin(1.37*u-.48)+fine(k+14,.027),
        .074*cos(.93*u-1.69)+fine(k+10,.028),.084*sin(u+2.37)+fine(k+18,.036));
    }
    connect(bones[2],bones[3],[1.62,-1.28,5.12],[.24,-.86,10.43],origin);
    connect(bones[9],bones[10],[-.94,1.73,8.6],[-.72,2.82,10.05],[-.98,2.2,11.1]);
    p.bones=bones;
    jointsInWorld(p);
  }
  function at(p,id,x,y,z,radius) {
    const bone=p.bones[id];
    local.set(x,y,z).applyQuaternion(bone.q).add(bone.d);
    const c=cos(p.yaw),s=sin(p.yaw);
    return [p.x+c*local.x-s*local.y,p.y+s*local.x+c*local.y,p.z+local.z,radius];
  }
  function jointsInWorld(p) {
    const headA=at(p,4,-.49,-1.95,17.11,3.88);
    const headB=at(p,11,1.43,1.36,16.87,3.94);
    p.crown=headA.slice(0,3).map((v,i)=>(v+headB[i])*.5);
    p.neck=at(p,3,-.89,.35,12.76,3.12);
    p.shell=[headA,headB,p.neck,at(p,10,-.7,2.74,11.97,2.35),
      at(p,2,.87,-.47,7.9,3.03),at(p,8,.18,1.54,6.91,2.17),
      at(p,1,.84,-1.08,2.67,3.01),at(p,6,-.58,.85,2,2.24)];
  }
  // 가까운 머리는 발목에서 서로 반대 방향으로 비킨다. 높이 차이가 있으면 덜 비킨다.
  function clear(s) {
    const list=s.post.filter(p=>p.bones && p.show>.05);
    for(let n=0;n<3;n++) {
      for(const p of list) {p.dx=0;p.dy=0;}
      for(let i=0;i<list.length;i++) for(let j=0;j<i;j++){
        const p=list[i],q=list[j];
        if(Math.abs(p.x-q.x)>24 || Math.abs(p.y-q.y)>24) continue;
        // 가장 가까운 두 개만 고르면 그 짝이 바뀌는 순간 머리가 튄다.
        let dx=0,dy=0,sum=.001;
        for(let k=0;k<4;k++) for(let l=0;l<4;l++){
          const a=p.shell[k],b=q.shell[l],x=a[0]-b[0],y=a[1]-b[1],z=a[2]-b[2];
          const rr=a[3]+b[3]+.24, d2=x*x+y*y+z*z;
          if(d2>=rr*rr) continue;
          const h=hypot(x,y), m=.48*(Math.sqrt(rr*rr-z*z)-h);
          const weight=m*m;
          const influence=weight*m/Math.sqrt(h*h+.12);
          dx+=influence*x; dy+=influence*y; sum+=weight;
        }
        dx/=sum; dy/=sum;
        p.dx+=dx; p.dy+=dy; q.dx-=dx; q.dy-=dy;
      }
      for(const p of list) {
        if(!p.dx && !p.dy) continue;
        const c=cos(p.yaw),s=sin(p.yaw);
        const gain=.074*ease(.15,.8,p.show)*(1-.84*p.fold);
        const x=gain*(p.dx*c+p.dy*s),y=gain*(p.dy*c-p.dx*s);
        bend(aux,one,ankle,-y,x,0);
        for(let k=0;k<BONES;k++) if(k!==0 && k!==5) {
          const bone=p.bones[k];
          bone.d.applyQuaternion(aux.q).add(aux.d);
          bone.q.premultiply(aux.q);
        }
        jointsInWorld(p);
      }
    }
  }
  return s=>{
    if (s.open<=.001) return;
    s.post.forEach((p,i)=>{if(p.show>=.001) rig(p,i,s.membraneTime,s.wave);});
    clear(s);
    for(const p of s.post) if(p.bones) {
      p.axes=helixAxes.map(([x,y,u,w],k)=>{
        const [X,Y]=at(p,k*5,x,y,-2.15);
        a.set(u,w,1).applyQuaternion(p.bones[k*5].q);
        const c=cos(p.yaw),s=sin(p.yaw);
        return [X,Y,(c*a.x-s*a.y)/a.z,(s*a.x+c*a.y)/a.z];
      });
    }
  };
}
