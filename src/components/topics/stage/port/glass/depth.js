/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/depth.js by integration/port-topics.mjs. Edit it there. */
import {shake} from "./motion.js";

/* 초점 뒤 단면. 같은 은과 구리 원자를 한 층 더 놓고, 초점에서 벗어난 만큼
   입사광과 외곽의 폭을 넓힌다. 카메라가 물러나면 두 층의 시차도 변한다. */
export function rearSites(points,t,pose,probeX=Infinity){
  for(let j=0;j<points.length;j++){
    const a=points[j];
    pose[4*j]=-a[0]+.31+.034*shake(j+8100,t);
    pose[4*j+1]=a[1]-.18+.034*shake(j+8100,t,1);
    const dx=pose[4*j]-probeX, y=pose[4*j+1], d2=dx*dx+y*y;
    const w=d2<22?Math.min(1,(22-d2)/21):0;
    pose[4*j+2]=-1.23-.23*Math.cos(a[3]*93)-2.17*w*w*(3-2*w);
  }
  return pose;
}

export function backing(metal,points){
  const pose=new Float32Array(points.length*4);
  points.forEach(([, ,c,i],j)=>{
    pose[4*j+2]=-1.23-.23*Math.cos(i*93);
    pose[4*j+3]=c;
  });
  return (alpha,t,probeX)=>{
    if(alpha<=.005)return;
    rearSites(points,t,pose,probeX);
    for(let i=0;i<pose.length;i+=4)
      metal.atom(pose[i],pose[i+1],pose[i+2],pose[i+3],0,alpha,2);
  };
}
