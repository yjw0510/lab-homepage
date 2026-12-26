/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/crystal.js by integration/port-topics.mjs. Edit it there. */
import { depthOfField } from "./focus.js";
import { spacing } from "./contact.js";
import { Gold } from "./metal.js";
import { Brush, samples } from "./lattice.js";

const {sin,cos,PI,sqrt}=Math;
const mix=(x,y,u)=>x+(y-x)*u;
export const ease=(t,a=0,b=1)=>{const x=Math.max(0,Math.min(1,(t-a)/(b-a)));return x*x*(3-2*x);};
export const lerpScale=(a,b,x)=>Math.exp(mix(Math.log(a),Math.log(b),x));

// 모서리의 절반이 한 단위다. 두 격자 모두 처음 여덟 자리가 꼭짓점이다.
export function sites(fcc){
  const vertices=Array.from({length:8},(_,i)=>[1,2,4].map(bit=>i&bit?1:-1));
  return vertices.concat(fcc?[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]:[[0,0,0]]);
}

// The opening looks at the front face of this same FCC cell. No background
// particle dissolves away to reveal a second, independently framed cell.
export function crystal(ctx,T,scene,light,rods,renderer,camera){
  const V=(...args)=>new T.Vector3(...args), Q=()=>new T.Quaternion();
  const C=h=>new T.Color(h);
  const {dark}=ctx;
  const paths=samples(T,light.model);
  light.common.uSpine={value:paths.texture};
  function pack(cap,gold,lod){
    const metal=new Gold(T,light,cap,gold), coat=new Brush(T,light,metal,cap,lod);
    scene.add(metal.mesh,coat.mesh);
    return coat;
  }
  const close=pack(48,4,"far"),front=pack(16,3,"medium"),back=pack(16,6,"far");
  const layers=[close,front,back];
  const depth=depthOfField(T,ctx,renderer,camera,scene,light,back);
  const half=7.6/Math.SQRT2;
  const coverView=Q().setFromEuler(new T.Euler(.36,-.105,.598));
  // Extend the (001) plane. Its five central sites stay in the original unit cell.
  const surround=[];
  for(let j=-1;j<=1;j++)for(let i=-2;i<=2;i++){
    if(Math.abs(i)+Math.abs(j)<=1)continue;
    const n=surround.length;
    surround.push({unit:V(i+j,j-i,0),spin:Q().setFromEuler(new T.Euler(n*2.3,.71*n,n*1.84)),
      delay:.38*sin(4.61*n),id:5*n%42});
  }
  let radius=4;
  const rotation=t=>Q().setFromEuler(new T.Euler(
    .244+.038*sin(.55*t),-.316+.055*cos(.57*t),-.051+.037*sin(.51*t)));
  const sides=[0,1].map(side=>{
    const view=rotation(0);
    const list=sites(side).map(([x,y,z],i)=>{
      const unit=V(x,y,z), home=unit.clone().applyQuaternion(view);
      return {i,unit,home,location:V(),coat:(i*11+side*7+6)%42,
        angle:Math.atan2(home.y,home.x),latency:.5+.5*sin(i*32.8+side*6.1)};
    });
    const edges=[];
    for(let i=0;i<8;i++)for(const bit of [1,2,4])if(!(i&bit))edges.push([list[i],list[i|bit]]);
    const starts=side?
      [[-13,8],[-6.4,12],[3,9.7],[11.8,12.6],[-8.4,4],[8.1,2.4],[-14,-3.7],
       [-5.5,-5.9],[2.6,-6.3],[13,-4.5],[-10.7,-13],[7.5,-12.7],[-.4,1],[-2,-13.8]]:
      [[-11.6,10.9],[-1.2,11.6],[10.2,9.3],[-8.3,2],[14.1,-1.5],[-12.1,-9.2],[-2.2,-12.1],[9.4,-10.7]];
    starts.sort((p,q)=>Math.atan2(p[1],p[0])-Math.atan2(q[1],q[0]));
    const sorted=list.filter(e=>side||e.i<8).sort((p,q)=>p.angle-q.angle);
    if(!side){starts.push([1.8,-1.5]);sorted.push(list[8]);}
    sorted.forEach((e,j)=>{
      const [x,y]=starts[j],from=V(x,y,9*e.home.z+3*sin(e.i*4.31+side*3.13));
      const to=e.home.clone().multiplyScalar(side?half:9.25/sqrt(3));
      const control=from.clone().lerp(to,.53).add(V(-y*.17,x*.17,.97*cos(j)));
      e.path=new T.QuadraticBezierCurve3(from,control,to);
      e.spin=Q().setFromEuler(new T.Euler(j*1.46,2.4*j+.2,3.4*j));
      e.start=1.12+e.latency*2.35;
      e.end=6.4+e.latency*3.72;
    });
    return {list,edges,side};
  });
  const edgeF=C(dark?"#c7d8e5":"#496274"),edgeB=C(dark?"#c8b9db":"#745f8d");
  const p=V(), q=Q(), tmp=V(), start=V();
  function cell(group,center,k,rot,extent,alpha,lines,focus,time,assemble=false,count=46,weight=1,opening=false,sparse=false,progress=group.side){
    if(alpha<.002)return;
    const {side,list,edges}=group;
    const variant=assemble&&side?2:!assemble&&count<=21&&sparse?1:0;
    const exhibit=focus*(assemble?ease(time,7.15,10.75):1);
    for(const e of list){
      const dir=tmp.copy(e.unit).applyQuaternion(rot);
      const out=e.location.copy(dir).multiplyScalar(extent);
      let ready=1;
      if(assemble && time<10.3){
        ready=ease(time,e.start,e.end);
        e.path.getPointAt(ready,start);
        start.x+=.59*(1-ready)*sin(.87*time+e.i);
        start.y+=.69*(1-ready)*sin(.59*time+4.6*e.i);
        out.add(start).addScaledVector(e.home,-extent*ready).addScaledVector(dir,-extent*(1-ready));
      }
      out.multiplyScalar(k).add(center);
      const point=!opening&&!assemble&&e.i<8&&!sparse?sides[0].list[e.i]:e;
      q.copy(rot).multiply(point.spin);
      if(ready<1)q.slerp(e.spin,1-ready);
      const middle=e.i>=8;
      const level=middle?weight:1;
      if(level<.003)continue;
      const lit=ease(dir.z,-1.35,1.02);
      const glow=mix(.55,1.28,lit)*mix(1,middle?1.23:.85,exhibit);
      const width=mix(1.13,(middle?1.09:1.04)+.085*(1-ease(count,23,57)),exhibit);
      const layer=opening?(e.unit.z===1?front:back):close;
      layer.add(out,q,k*level,point.coat,glow,alpha,variant,width,exhibit,count,middle?exhibit:0);
    }
    const color=edgeB.clone().lerp(edgeF,progress);
    for(const [a,b] of edges){
      const u=a.location,v=b.location;
      const front=ease((u.z+v.z-2*center.z)/(2*k*extent),-.96,.96);
      const w=(ctx.small?1.2:1)*mix(.13,.17,front)*k;
      rods.add(u,v,Math.max(ctx.small?.82:1.1,w),color,alpha*lines);
    }
  }

  function framing(r) {
    if(!ctx.small){
      const size=Math.min(r.h-34,r.w*.442);
      const dx=Math.min(r.w*.25,size*.689);
      const mid=V(0,ctx.H/2-r.y-r.h*.5-13,0);
      return {stack:false,mid,left:mid.clone().add(V(-dx)),right:mid.clone().add(V(dx)),size};
    }
    const stack=r.h>r.w*.88;
    const title=25;
    const size=stack?Math.min(r.h*.484,r.w*.70):Math.min((r.h-title)*.913,r.w*.454);
    const dx=stack?Math.min(.168*r.w,size*.33):Math.min(r.w*.254,size*.59);
    const dy=stack?size*.469:0;
    const mid=V(r.x+r.w*.5-ctx.W/2,ctx.H/2-r.y-r.h*.5-(stack?0:title*.5),0);
    return {stack,mid,left:mid.clone().add(V(-dx,dy)),right:mid.clone().add(V(dx,-dy)),size};
  }

  function bookend(r,t,ending,alpha,duration) {
    const {stack,mid,left,right,size}=framing(r);
    const focus=ending?1:ease(t,1.86,6.34);
    const split=ending?1:ease(t,7.43,10.85);
    const full=ending?ease(t,6.63,11.34):1;
    const sideSize=size*(ctx.small?mix(.505,1,full):ending?
      .632+.268*ease(t,1.8,8.73)+.10*ease(t,7.86,10.88):1);
    const A=mid.clone().lerp(right,split),D=left.clone();
    // Before the labels appear the lone FCC cell can use their top margin.
    // The cover stays at the optical centre while focus is zero.
    if(!ctx.small&&!ending)A.y+=15*(1-split);
    if(ending){
      D.lerp(mid,.045*(1-full));A.lerp(mid,.045*(1-full));
    }else{
      const off=1-ease(t,8.18,11.83);
      if(r.h>r.w*.88)D.y+=off*(ctx.H*.5+size*.72);
      else D.x-=off*(ctx.W*.5+size*.66);
    }
    const k0=Math.max(ctx.W/45.6,ctx.H/28.5);
    const k1=mix(Math.min(r.w,r.h*(ctx.small?.93:1.015))/(ctx.small?21.85:24.05),sideSize/(ctx.small?22.45:23.48),split);
    const k=lerpScale(k0,k1,focus);
    const view=rotation(ending?t:Math.max(0,t-1.85));
    if(!ending)view.slerp(coverView,1-focus);
    const target=V(0,0,-half).applyQuaternion(view).multiplyScalar(k).lerp(A,focus);
    const line=ending?ease(t,8.63,10.7):ease(t,6.46,7.79);
    radius=ctx.small?1.7:2.15;
    if(!ending)radius=mix(Math.max(ctx.W/1440,ctx.H/900)*8,.87,focus);
    cell(sides[1],target,k,view,half,alpha,line,focus,t,ending,ending?46:59,1,!ending);
    if(!ending&&t<6.5){
      for(const {unit,spin,delay,id} of surround){
        const away=ease(t,2.25+delay,6+delay);
        p.copy(unit).multiplyScalar(1+4.86*away);p.z=1;
        p.applyQuaternion(view);
        const glow=mix(.55,1.28,ease(p.z,-1.35,1.02));
        p.multiplyScalar(k*half).add(target);
        // At the cover time even sites outside a phone crop contribute to
        // the lighting. Do not let its narrow viewport change the gold.
        if(away>.1&&(Math.abs(p.x)>ctx.W*.65+8*k||Math.abs(p.y)>ctx.H*.65+8*k))continue;
        front.add(p,q.copy(view).multiply(spin),k,id,glow,alpha,0,1.13,focus,59);
      }
    }
    if(ending||t>8.18)cell(sides[0],D,sideSize/(ctx.small?22.45:ending?23.52:20.83),rotation(ending?t:Math.max(0,t-1.85)),ending?9.25/sqrt(3):half,
      alpha,ending?line:ease(t,10.32,11.95),1,t,ending,ending?46:21,1,false,true);
    return {left:D,right:target,size,stack};
  }
  function experiment(p,k,f,u,t,a) {
    // 두 시료 모두 같은 정육면체를 쓴다. 꼭짓점은 유지하고 체심과 면심을 차례로 바꾼다.
    const side=Number(u>=.5), extent=spacing(f)*mix(1/sqrt(3),1/sqrt(2),u);
    const zoom=10.62/(1.26*extent+4.1);
    cell(sides[side],p,k*zoom,rotation(t),extent,a,1,1,t,false,f,ease(Math.abs(2*u-1),0,.85),false,false,u);
  }
  return {bookend,experiment,
    flush(){
      const variants=front.variants|back.variants|close.variants;
      if(variants)paths.update(light.common.uTime.value,variants);
      for(const unit of layers)unit.flush();
    },
    attach:depth.attach,
    background(detail,body,k){depth.render(radius,detail,body,k);},
    prewarm:depth.prewarm,
    dispose(){for(const unit of layers)unit.dispose();paths.dispose();depth.dispose();}
  };
}
