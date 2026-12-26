/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/lens.js by integration/port-topics.mjs. Edit it there. */
import {rotation,POSE} from './motion.js';

// 첫 프레임은 Blender의 16:10 직교 카메라와 object-fit: cover의 교집합이다.
export const negative={width:7.66,cx:-.146,cy:-1.87};
export function framing(W,H){
  const k=Math.max(W,H*1.6)/negative.width;
  return [W/2-negative.cx*k,H/2-negative.cy*k,k];
}
export function ringPose(turn=0){
  const a=rotation(-.265+.10*turn,.36-.24*turn,-.208+.18*turn);
  const b=rotation(...POSE.ring);
  return a.map((_,i)=>{
    const j=i-i%3,l=i%3;
    return a[j]*b[l]+a[j+1]*b[3+l]+a[j+2]*b[6+l];
  });
}
export const radius=(i,e,side,mono)=>
  side?(e==='H'?.163:e==='O'?.297:.242):!mono&&i===4?.549:e==='O'?.513:.464;
export function glass(e,i,side){
  const salt=Math.sin((i+1)*3.1+4.2)*.5+.5;
  const c={C:[.345,.409,.499],O:[.904,.229,.146],N:[.195,.523,.793],H:[.958,.966,.971]}[e];
  return c?.map((x,j)=>Math.min(.997,x*(.90+.145*salt)*(side&&e==='C'?1.09:1)));
}
