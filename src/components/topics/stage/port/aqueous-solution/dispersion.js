/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/dispersion.js by integration/port-topics.mjs. Edit it there. */
import {pathThrough,timing} from "./paths.js";
const {sin,cos,PI}=Math;

// 같은 시간에 표시한 네 산소가 각자 다른 이웃과 만난다. 옆걸음과 되돌림,
// 깊이는 각각 따로 정한다. 끝점까지의 변위와 이동한 길이를 구분한다.
const turns=[
  [[.16,.45,.36],[.39,.31,.16],[.29,-.28,-.12],[.53,-.72,.19],
   [.68,-.45,.23],[.59,-.13,.58],[.74,.37,.34],[.92,.46,-.25]],
  [[.14,-.21,.04],[.48,-.59,-.28],[.66,-.37,.32],[.55,.19,.61],
   [.31,.42,.38],[.36,.77,-.20],[.72,.69,-.49],[.95,.11,.29]],
  [[.24,-.17,-.28],[.18,-.65,-.09],[.31,-.81,.44],[.59,-.52,.62],
   [.5,-.07,.28],[.58,.38,-.17],[.85,.71,-.34],[.94,.33,-.22]],
  [[.23,.19,.35],[.39,.57,.24],[.53,.15,-.02],[.48,-.16,-.16],
   [.56,-.95,-.55],[.83,-.91,.13],[.91,-.51,.38],[.78,.12,.51]]
];
export function spreadRoutes(radius,variant){
  return turns.map((_,j)=>{
    const theta=j*PI*.5+[.28,.34,.36,.57][j]+[.04,-.11,.13,-.18,.19,.08,-.08][variant];
    const z=(j%2?1:-1)*1.16;
    const ph=variant*2.31+j*1.87;
    const handed=sin(ph+.3)>0 ? 1:-1;
    const reach=radius*[1.09,.91,1.08,.92][j];
    function local(r,bend,dz){
      return [r*cos(theta)-bend*sin(theta),r*sin(theta)+bend*cos(theta)-.32,z+.44*dz];
    }
    const knots=turns[(j+variant)%4].map(([u,b,dz],k)=>{
      const noise=.19*sin(1.7*k+ph);
      const angle=b*(1+.22*sin(ph*1.21))+.19*sin(.88*k+1.4*ph);
      return local(1.53+u*(reach-1.53)+noise,angle*handed+noise,dz+.24*cos(k+ph));
    });
    const end=local(reach,[.55,-.34,.23,-.64][j]*handed,.12*handed);
    const route=pathThrough([local(1.53,0,0),...knots,end]);
    // 힘을 받아 방향을 바꾸는 때와 머뭇거리는 때가 분자마다 다르다.
    const progress=timing([[0,0],[.21,.19+.091*sin(ph)],[.4,.38+.08*cos(ph)],
      [.62,.59-.086*sin(ph)],[.85,.86-.07*cos(ph)],[1,1]]);
    return (u,out)=>route(progress(u),out);
  });
}

// 휴대 전화에서는 역장 두 개를 위아래로 읽고, 각 역장 안의 비교는 좌우로 유지한다.
export function modelLayout(ctx){
  const {w,h}=ctx.room;
  const stack=ctx.small && w<1.64*h;
  const row=h/(stack?2:1), width=w/(stack?1:2);
  const scale=Math.min(row/(stack?14.9:ctx.small?18.6:16.85),width/(ctx.small?26.1:24.25));
  const pair=stack ? width*.224 : Math.min(6.36*scale,width*(ctx.small?.235:.242));
  return {scale,pair,row,stack,width,center:stack?.56:.5};
}
