/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/composition.js by integration/port-topics.mjs. Edit it there. */
// 넓은 화면에서 그래프가 아직 보이지 않는 동안에는 세 시료를 화면 전체에 놓는다.
// 두 산소를 확대하면서 공통 틀이 잰 그래프 왼쪽 자리로 옮긴다.
export function drawingRoom(ctx, at, t, ease) {
  const r=ctx.room;
  if(at!==2 || t>=7.48)return r;
  // 휴대폰에서는 그래프가 그림 아래에 놓이므로 그 높이를 쓴다.
  if(ctx.small)return {...r,h:r.h+136*(1-ease(t,5.92,7.48))};
  const width=ctx.W-2*r.x;
  return {...r,w:width+(r.w-width)*ease(t,5.92,7.48)};
}
