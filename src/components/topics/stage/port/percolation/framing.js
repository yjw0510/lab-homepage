/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/framing.js by integration/port-topics.mjs. Edit it there. */
import { smooth } from "../stage.js";

// 첫 접사와 외접구에서는 아직 그래프를 그리지 않는다.
// 박막에 첫 점을 찍기 직전에야 그래프에 가로 자리를 내준다.
export function framing(ctx, at, t, chart) {
  const { W, small, room: r } = ctx;
  // 휴대폰에서는 그래프가 그려지기 전까지 그 자리도 그림이 쓴다.
  if (small) {
    const wait = at === 0 ? 1 - smooth((t - 8.1) / 1.28) : at === 4 ? 1 - smooth((t - 10.2) / 1.56) : 0;
    return wait ? { ...r, h: r.h + chart.height * wait } : r;
  }
  if (!chart.width) return r;
  if (at === 3) {
    const left = { ...r, w: W - chart.width - r.x - 16 };
    if (t < 7.78) return left;
    // 두 표본을 그래프 위에 나란히 놓거나, 왼쪽에 위아래로 놓는다.
    // 각 경우에 한 기판을 같은 비율로 얼마나 크게 볼 수 있는지 비교한다.
    const deck = ctx.texts?.[at]?.y ?? r.y + r.h + 10;
    const above = { x: 18, y: 10, w: W - 36, h: deck - chart.height - 20 };
    const across = Math.min(above.w / 208, above.h / 50);
    const down = Math.min(left.w / 104, left.h / 100);
    return across > down ? { ...above, stacked: false } : { ...left, stacked: true };
  }
  // 세로로 긴 창에서는 손잡이 위쪽에 기판 한 장을 더 크게 놓을 수 있다.
  // 앞 장면에서 같은 기판을 넘겨받으면 우선 위로 올린 다음 가운데로 옮긴다.
  if (at === 2 && (r.h - chart.height) / 53 > (W - chart.width) / 104) {
    const h = r.h - chart.height * smooth(t / .48);
    const w = W - chart.width * (1 - smooth((t - .28) / .57));
    return { x: 0, y: r.y, w, h };
  }
  const reserve = at === 0 ? smooth((t - 8.1) / 1.28)
                : at === 4 ? smooth((t - 10.2) / 1.56) : 1;
  const w = W - chart.width * reserve;
  const inset = at === 0 ? r.h * .086 * (1 - smooth((t - 4.1) / 1.25)) : 0;
  const extra = Math.max(0, W - chart.width - r.h * 104 / 53);
  const x = Math.min(chart.width / 2, extra * .42) * reserve;
  return { x, y: r.y + inset, w, h: r.h - inset };
}
