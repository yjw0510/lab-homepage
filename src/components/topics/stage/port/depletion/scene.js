/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/scene.js by integration/port-topics.mjs. Edit it there. */
/* 고갈 상호작용. 사슬의 뿌리와 막을 같은 좌표계에서 움직인다. */
import { lensPass } from "./lens.js";
import { budget } from "./budget.js";
import { i, math } from "../math.js";
import { bilayer, swell } from "./membrane.js";
import { sculptures } from "./sculpt.js";
import { cuticle } from "./tubes.js";
import { brush } from "./brush.js";
import { resin } from "./resin.js";
import { drift } from "./joints.js";
import { integrins } from "./integrin.js";
import { pressure } from "./pressure.js";
import { studio, tint, viewpoint, look, blend } from "./optics.js";
import { seconds, sweep, describe, ease, force, lengths } from "./story.js";

const variable=(x,key)=>math(`<mrow style="color:var(--${key})">${i(x)}</mrow>`);
const points=lengths.map((h,k)=>[.055+.895*(h-lengths[0])/(lengths.at(-1)-lengths[0]),force[k]]);
// 꼭짓점과 평탄한 구간에서 기울기가 0인 단조 삼차 보간이다.
const slopes=points.slice(1).map(([x,y],k)=>(y-points[k][1])/(x-points[k][0]));
const tangent=points.map((_,i)=>{
  if(!i) return slopes[0];
  const l=slopes[i-1], r=slopes[i];
  return l*r>0 ? 2*l*r/(l+r) : 0;
});
const curve=[points[0]];
for(let i=1;i<points.length;i++) {
  const [x,y]=points[i-1], dx=points[i][0]-x;
  for(let j=1;j<=16;j++){
    const u=j/16,v=1-u;
    curve.push([x+dx*u, y+(points[i][1]-y)*u*u*(1+2*v)+dx*u*v*(tangent[i-1]*v-tangent[i]*u)]);
  }
}
const start=seconds.map((_,j)=>seconds.slice(0,j).reduce((a,b)=>a+b,0));

const cover={hold:.31,fade:.76,text:3.47,phone:2.8};
const release=cover.hold+cover.fade;
export default {
  light:{pillar:"#785506",chain:"#815D91",zone:"#206864",grip:"#815D91"},
  dark:{pillar:"#E6B32E",chain:"#C6B4D6",zone:"#7BCFA6",grip:"#C6B4D6"},
  seconds, chart:[3], endless:[0,1,2,3,4],
  hand:{scenes:[1],min:0,max:1,value:1,sweep},
  cover,
  async setup(ctx) {
    // 초점 처리가 끝난 평면에 다시 멀티샘플을 적용할 필요가 없다.
    ctx.canvas.getContext?.("webgl2",{alpha:true,antialias:false});
    const { T,scene,renderer,camera }=await ctx.three({fov:15});
    const [fats, coils, forms, hinge, folds, lobes]=await Promise.all([
      ctx.bytes("lipids.bin"),ctx.bytes("cover-coils.bin"),ctx.bytes("sculpt.bin"),ctx.json("hinge.json"),ctx.bytes("folds-4.bin"),ctx.bytes("lobes-4.bin"),
    ]);
    camera.near=25; camera.far=520;
    const options=studio(ctx,T,renderer,scene), { U }=options;
    const speed=budget(ctx,renderer);
    if(ctx.gpuProbe)ctx.gpuProbe.read=speed.read;
    const focus=lensPass(ctx,T,renderer,scene,speed);
    options.sculpt=sculptures(T,forms,ctx.small);
    const lipids=bilayer({...options,bytes:fats,box:[160,90],tint,tintUniforms:{}});
    const protein=integrins({...options,hinge});
    options.cuticle=cuticle(T,lobes);
    const chains=brush(options,coils,folds), rods=resin(options), push=pressure(options);
    await focus?.prepare(camera,()=>{
      // 원경과 근경의 사슬을 한꺼번에 쓰는 시각이다. 실제 첫 프레임에서 모두 다시 배치한다.
      previewPose(2,9.8);
      previewPose(4,10.85);
      previewPose(2,1.65);
    });
    function previewPose(at,t){
      const s=describe(at,t);
      s.clock=s.membraneTime=start[at]+s.t;
      const p=viewpoint({W:ctx.W,H:ctx.H,small:ctx.small,room:{x:0,y:0,w:ctx.W,h:.6*ctx.H}},s);
      U.uBorder.value.set(p.x,47,66);
      U.uFog.value.set(p.near,p.far);
      U.uSize.value.set(s.radius,s.height);
      chains.update(s,()=>s.cut,p);
    }
    const chart=ctx.canvas.parentElement.querySelector(".graph");
    const panel=chart?.parentElement;
    let plotted=-1, from=null, lens=null, prior=-1, held=null;
    function plot(n) {
      if (plotted===n) return;
      plotted=n;
      if (chart) chart.style.opacity=n ? "" : "0";
      if (!n) return;
      const d=points.slice(0,n);
      ctx.chart.draw({
        own:true, x:variable("H","chain"), y:variable("F","ink"),
        lines:n>1 ? [{d:curve.slice(0,1+16*(n-1)),color:ctx.colors.ink}] : [],
        dots:d.map(([x,y],j)=>({x,y,color:j===n-1 ? ctx.colors.chain : ctx.colors.ink})),
      });
    }
    return {
      enter(at,prev) {
        held=null;
        plotted=-1;
        from=!ctx.still && !lens?.mask && at!==prev ? lens : null;
        prior=prev;
        if (chart) chart.style.opacity=at===3 ? "0" : "";
      },
      frame({at,t,knob,touched,total}) {
        if (ctx.still) { t=[9,19.6,10.2,31.9,20.4][at]; if (!touched) knob=1; }
        const first=at===0 && !ctx.still && total<t+.5 && prior<=0;
        // 표지와 겹칠 때는 관절, 빛, 막, 카메라가 모두 같은 한 시각에 머문다.
        if(first)t*=ease(release,3.48,t);
        // 표지에서 달라지는 것은 투명도뿐이다. 정지한 가닥과 지질을 다시 전송하지 않는다.
        if(first && !t && held){speed.update(true);return held;}
        const s=describe(at,t,knob,touched && at===1);
        held=first && !t ? s : null;
        s.clock=start[at]+t;
        // 마지막 무리에서 첫 장면으로 돌아올 때에는 표지의 원통을 다시 씌우지 않는다.
        s.membraneTime=at===4 ? t-seconds[4] : s.clock;
        // 글을 이미 읽을 수 있는 상태에서 1장을 다시 고르면 그림은 글 위에 둔다.
        if (at===0 && !first) s.t=Math.max(4.18,t);
        if (at===0 && prior>0) {
          s.resin=0; s.post[8].show=0;
          s.load+=1-ease(0,1.3,t);
          if(prior===4) {
            s.reprise=1-ease(0,1.72,t);
            s.arrows=1-ease(0,.65,t);
          }
        }
        drift(s);
        // 휴대폰에서는 첫 점을 찍기 전까지 그래프의 자리도 그림이 쓴다.
        const wait=ctx.small && at===3 ? 1-ease(2.30,3.70,t) : 0;
        const frame=wait ? {W:ctx.W,H:ctx.H,small:true,canvas:ctx.canvas,dpr:ctx.dpr,room:{...ctx.room,h:ctx.room.h+136*wait}} : ctx;
        const target=viewpoint(frame,s);
        // 그래프가 사라지면 양쪽 사슬이 다시 보이고 두 원통은 가운데로 돌아온다.
        const duration=!ctx.small && prior===3 && at===4 ? 1.38 : .85;
        lens=from && !(touched && at===1) && t<duration ? blend(from,target,ease(0,duration,t)) : target;
        speed.update(lens.mask>0 || ctx.still);
        look(frame,renderer,camera,U,lens);
        U.uDeck.value=options.dense && (at===1 || at===2) && !s.wave ?
          Math.max(0,ctx.H-(ctx.texts?.[at]?.y ?? ctx.H))*renderer.getPixelRatio() : 0;
        if(panel && !ctx.small && at===3)panel.style.opacity=s.samples ? "" : "0";
        else if(panel && panel.style.opacity)panel.style.opacity="";
        focus?.update(lens,s);
        U.uTime.value=s.membraneTime; U.uCut.value=s.cut;
        U.uSection.value=s.section; U.uWave.value=s.wave;
        U.uResin.value=s.resin; U.uSolid.value=1-s.open;
        U.uZone.value=s.zone; U.uRoof.value=s.roof;
        U.uSize.value.set(s.radius,s.height);
        s.post.forEach((p,j)=>{
          p.z=s.wave*swell(p.x,p.y,s.membraneTime);
          U.uPosts.value[j].set(p.x,p.y,p.z,p.show);
        });
        protein.pose(s);
        const reach=Math.min(ctx.W/lens.k*.5+6,U.uBorder.value.z+1.6);
        // 위에서 보는 막은 글상자 밑으로도 이어진다. 옆에서 보는 단면의
        // 절단 위치와 가까운 막에 심은 인테그린의 위치는 유지한다.
        const reachFront=ctx.small ? 0 : s.at===1 ? s.travel : s.at===2 ? 1 :
          s.at===3 ? ease(32,61,lens.angle) : 0;
        lipids.update({cut:s.cut-46*reachFront,section:s.section,post:s.post.map(p=>[p.x,p.y]),
          theta:s.post.map(p=>p.yaw),axes:s.post.map(p=>p.axes),edge:s.post.map(p=>p.edge),grain:U.uPx.value,from:lens.x-reach,to:lens.x+reach});
        options.illuminate?.(s);
        protein.update(s);
        s.viewportW=Math.floor(ctx.W*renderer.getPixelRatio()); s.viewportH=Math.floor(ctx.H*renderer.getPixelRatio());
        rods.update(s,camera);
        chains.update(s,lipids.coastAt,lens);
        push(s);
        if (at===3) plot(s.samples);
        return s;
      },
      resize() {
        // 리본 폭이 한 화소에 가까운 보통 화면은 한 번 더 촘촘히 그린다.
        // 높은 배율에서는 글과 그래프를 그대로 두고 3차원 그림의 표본 수에만 상한을 둔다.
        held=null;
        speed.resize();
        plotted=-1;
      },
      dispose() {
        speed.dispose(); focus?.dispose(); lipids.dispose(); chains.dispose(); options.cuticle.dispose(); rods.dispose(); protein.dispose(); options.light?.dispose();
        scene.traverse(o=>{o.geometry?.dispose(); o.material?.dispose?.(); o.shadow?.dispose?.();});
      },
    };
  },
};
