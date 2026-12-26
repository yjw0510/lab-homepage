/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/neighbors.js by integration/port-topics.mjs. Edit it there. */
// 모든 좌표와 반지름은 직교 카메라 앞의 CSS 화소 단위다.
// 구 속에 파묻힌 관의 끝은 제외하고 두 원자 사이에 드러난 부분만 이웃으로 등록한다.
export function registerBond(light,id,a,b,r,offset,color){
  const dx=b.p[0]-a.p[0],dy=b.p[1]-a.p[1],dz=b.p[2]-a.p[2];
  const length=Math.hypot(dx,dy,dz)||.01,scale=offset/(Math.hypot(dx,dy)||.01);
  const start=Math.sqrt(Math.max(.01,a.r*a.r-offset*offset));
  const end=Math.sqrt(Math.max(.01,b.r*b.r-offset*offset));
  const middle=.5+.5*(start-end)/length;
  const half=.5*Math.max(0,1-(start+end)/length);
  function at(t){return [a.p[0]+dx*t-dy*scale,a.p[1]+dy*t+dx*scale,a.p[2]+dz*t];}
  return light.tube(id,at(middle-half),at(middle+half),r,color,'glass');
}
