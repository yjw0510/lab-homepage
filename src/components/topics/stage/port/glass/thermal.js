/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/thermal.js by integration/port-topics.mjs. Edit it there. */
import {clamp,ease,lerp} from "./ka.js";
import {friction} from "./dynamics.js";

export const seconds=[18,15,13,19,18];
export const tempAt=k=>.2+.5*k;
export const speedMax=.02;
const tracks=[
  [[0,1],[9.3,1],[12.6,0],[13.2,0],[17.2,1],[18,1]],
  [],
  [[0,1],[7.5,1],[10.4,0],[13,0]],
  [[0,1],[6.2,1],[11.3,0],[19,0]],
  [[0,1],[3.55,1],[9.8,0],[18,0]]
];
export function sweep(u,at) {
  const timeline=tracks[at];
  if(!timeline?.length)return 0;
  const t=u*seconds[at];
  let j=0;
  while(j+2<timeline.length&&timeline[j+1][0]<t)j++;
  const [a,b]=timeline[j],[c,d]=timeline[j+1];
  const x=clamp((t-a)/(c-a));
  if(at===0 && b!==d){
    const ramp=.17;
    const distance=(v)=>v<ramp?.5*v*v/ramp:v-.5*ramp;
    const progress=distance(Math.min(x,1-x))/(1-ramp);
    return lerp(b,d,x<.5?progress:1-progress);
  }
  return lerp(b,d,ease(x));
}

// 속도별 등속 기록을 견주는 그래프 위에서 점을 왼쪽으로 옮긴다.
// 원자가 밀리는 장면은 탐침까지 함께 늦춰 본다.
export function trial(t,fit,temp) {
  const s=clamp(t/8), start=.25, end=.88, q=clamp((s-start)/(end-start));
  const done=(end-start)*(q**3-.5*q**4)+Math.max(0,s-end);
  const speed=speedMax*(1-.9995*ease(q));
  return {v:speed,progress:(s-.9995*done)/(1-.9995*(1-(start+end)*.5)),
    force:friction(fit,speed,temp)};
}

// 그래프의 가로축은 시간 간격의 로그다. 두 완화의 높이와 시간은 구분한다.
export function correlation(x,host=false) {
  const plateau=host?.68:.55;
  const fast=Math.exp(-Math.exp((x-(host?.15:.122))/.05));
  const slow=Math.exp(-Math.exp((x-(host?.805:.744))/(host?.081:.058)));
  return .955*((1-plateau)*fast+plateau*slow);
}

// 같은 U에서는 미시 점도와 마찰력이 비례한다. 한 봉우리를 유지하는
// 양쪽 정규분포로, 음영이나 특정 원자의 움직임과 무관하게 온도만 쓴다.
export function distribution(knob) {
  const cold=1-knob;
  const peak=.245+.265*cold;
  const left=.068-.01*cold,right=.068+.102*cold**1.45;
  const mean=peak+Math.sqrt(2/Math.PI)*(right-left);
  const density=x=>.128/(left+right)*Math.exp(-.5*((x-peak)/(x<peak?left:right))**2);
  return {mean,peak,density};
}
