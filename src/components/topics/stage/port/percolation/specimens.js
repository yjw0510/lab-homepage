/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/specimens.js by integration/port-topics.mjs. Edit it there. */
import { rod, crystal } from "./network.js";

// 웹과 Cycles에 같은 결정 무리를 쓴다. 두 표본의 팔 끝 사이로 배경의 팔이 끼지 않게 한다.
export function border(cover, compare, L = 11.25) {
  const scale = L / 11.25;
  return cover.slice(4).map(p => {
    const [x,y,z] = p.c, sign = Math.sign(x) || 1;
    const side = sign * ((compare ? 35 + (1-scale)*6 : 30) + Math.abs(x) * .86);
    const shape = compare && sign < 0 ? rod : crystal;
    return shape([side * scale, (y + (compare ? 12 : 7)) * scale, z * 1.42 * scale],p.b,L);
  });
}

// 표지에 쓰인 결정의 자세와 두께를 유지하면서 시야 아래에 뒷줄을 더 둔다.
// 카메라가 기운 첫 장면에서는 표본의 좌표계에서 대각선으로 이어진다.
export function lowerRow(cover, opening = false, compare = false) {
  const angle = opening ? .75 : 0;
  const cos = Math.cos(angle), sin = Math.sin(angle);
  return cover.slice(4).map(p => {
    const [x,y,z] = p.c;
    const a = x * (opening ? 1.18 : 1.4);
    const b = opening ? z - 46 : 1.12 * z - 50;
    const shape = compare && x < 0 ? rod : crystal;
    return shape([cos*a - sin*b, y + (opening ? 5 : 11), sin*a + cos*b], p.b, opening ? 7.5 : 11.25);
  });
}
