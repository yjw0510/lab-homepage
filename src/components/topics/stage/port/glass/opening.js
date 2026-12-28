/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/opening.js by integration/port-topics.mjs. Edit it there. */
import {studio} from "./metal.js";
import {shake} from "./motion.js";
import {ease,lerp} from "./ka.js";

// 표지와 같은 투영을 유지하다가 표지 사진이 걷힌 뒤에만 카메라를 내린다.
export const cover={hold:.32,fade:1.08,text:3.86,phone:3};
const depart=1.44;
export const introEnd=4.12;
export function travel(pose,W,H,room,goal,t){
  const k=Math.max(W,1.6*H),s0=k/pose.field;
  const cx0=W*.5+(pose.cx-.5)*k,cy0=H*.5+(pose.cy-.5)*k/1.6;
  const u=ease((t-depart)/(introEnd-depart));
  const pull=ease((t-depart-.08)/(introEnd-depart-.08));
  const s=lerp(s0,goal.s,pull),cy=lerp(cy0,-5*goal.s,u);
  // 카메라가 가까운 면을 지날 때 그 뒤의 원자가 조금 더 천천히 지나간다.
  const y=-3.4*u, x=.62*u;
  const front={s,x,y,tilt:0,bank:0,cx:cx0,cy:cy-y*s};
  const next={...goal,s:lerp(.91*s0,goal.s,pull),cx:goal.cx+.62*goal.s*(1-u),
    cy:goal.cy+.76*(cy0+5*goal.s)*(1-u)};
  const bottom=lerp(H,room.bottom,ease((t-1.6)/2.16));
  return {front,next,bottom,focal:k*pose.lens/pose.sensor};
}

export function openingAtoms(draw,pose,t){
  const elapsed=Math.max(0,t-depart);
  const amount=.021*ease(elapsed/.38);

  draw.bead(...pose.probe,1);
  let id=8400;
  for(const [x,y,z,c,blue,,depth] of pose.atoms){
    const i=id++;
    const far=ease((depth-.65)/4.2);
    const a=amount*(1+.36*blue);
    const slip=blue?.11*ease(elapsed/1.28):0;
    const qx=x+a*shake(i,elapsed)+slip;
    const qy=y+a*shake(i,elapsed,1)+slip*.37;
    const qz=z+a*.6*shake(i,elapsed,2);
    const quiet=depth>2.45?2:.54*far+.17*ease((Math.abs(z-1.15)-.9)/2.4);
    draw.atom(qx,qy,qz,c,blue,1,quiet,i);
  }
}

export function opening(ctx,T,pose,model,renderer,behind){
  const group=new T.Scene(),eye=new T.PerspectiveCamera();
  // 표지시야.mjs로 찾은 가려진 원자도 주변 금속에 비치므로 재질과 위치를 넘긴다.
  const hidden=new Set(behind.map(i=>8400+i));
  const layer=studio(ctx,T,group,eye,{...model,hidden},true);
  const target=new T.WebGLRenderTarget(1,1,{
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
  });
  const coverImage=ctx.canvas.parentElement.querySelector(".cover");
  const orient=new T.Matrix4(),azimuth=new T.Matrix4();
  const uniforms={strength:{value:1},coat:{value:null},coatDepth:{value:null},nearPlane:{value:new T.Vector4()},
    film:{value:new T.Vector2()},develop:{value:0},focus:{value:0},image:{value:0},hasCoat:{value:false}};
  let frozen=false;
  function frame(t,show,room,ratio,state){
    uniforms.hasCoat.value=show;
    uniforms.strength.value=show?ease((t-1.83)/.42):1;
    if(!show){
      if(uniforms.coat.value){
        uniforms.coat.value=uniforms.coatDepth.value=null;
        target.dispose();
        frozen=false;
      }
      return;
    }
    const {W,H}=ctx;
    const {front,next,bottom,focal}=travel(pose,W,H,room,state.goal,t);
    state.goal=next;
    state.hy=Math.max(state.hy,Math.min(10,next.cy/next.s*1.18));
    state.bottom=bottom;
    // 사진이 덮고 있는 동안에는 고정한 입체 모형도 한 번만 그린다.
    const k=Math.max(W,1.6*H);
    const sensor=Math.min(ratio,Math.sqrt(1520000/(W*H)));
    const w=Math.floor(W*sensor),h=Math.floor(H*sensor);
    uniforms.film.value.set(W/k,1.6*H/k);
    uniforms.image.value=coverImage&&!coverImage.hidden?1-ease((t-cover.hold)/cover.fade):0;
    uniforms.develop.value=ease((t-1.32)/.76);
    if(frozen&&t<=depart&&target.width===w&&target.height===h)return;
    frozen=t<=depart;
    eye.fov=360/Math.PI*Math.atan(.5*H/focal);
    layer.start(front,false,1,[-W,2*H,2*W,2*H],sensor,bottom);
    const rack=ease((t-1.98)/1.05);
    const turn=ease((t-depart)/1.38);
    const {near,far}=eye;
    uniforms.nearPlane.value.set(near*far/(far-near),far/(far-near),near/.28-1.85,sensor*front.s);
    uniforms.focus.value=rack;
    layer.U.uBasis.value.setFromMatrix4(orient.makeRotationX(-.26*turn).multiply(azimuth.makeRotationZ(-.56*turn)));
    layer.U.uTravel.value=turn;
    openingAtoms(layer,pose,t);
    layer.finish();
    const previous=renderer.getRenderTarget();
    target.setSize(w,h);
    uniforms.coat.value=target.texture;
    uniforms.coatDepth.value=target.depthTexture;
    renderer.setRenderTarget(target);
    try{renderer.render(group,eye);}finally{renderer.setRenderTarget(previous);}
  }
  return {frame,uniforms,dispose(){target.dispose();layer.dispose();}};
}
