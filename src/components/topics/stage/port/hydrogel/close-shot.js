/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/close-shot.js by integration/port-topics.mjs. Edit it there. */
// 두 접사는 시편이나 미셀보다 작은 길이 척도에서 카메라를 맞춘다.
import {mapping,contacts} from "./close.js";
const {PI,sin,cos,min,max}=Math;

export function compose(ctx,s,camera,draw){
  const {at,t}=s,room=ctx.room,small=ctx.small;
  const out={small,aspect:room.w/room.h,cells:[],labels:[],focus:0,count:0,fit:0,alpha:1,
    cx:room.x+room.w*.5,cy:room.y+room.h*.5,
    label(text,p,opacity=1,style='name'){
      if(opacity>.002)this.labels.push({text,p,opacity,style});
    },
    aim(w,h,yaw,pitch,roll,zoom=1,center=[0,0,0]){
      const {W,H}=ctx;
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
  if(at===1)mapping(out,draw,t,ctx.close);
  if(at===3)contacts(out,draw,t,ctx.close);
  return out;
}

