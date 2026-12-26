/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/neighbors.js by integration/port-topics.mjs. Edit it there. */
import { createLight } from "../light.js";

// 한 결정의 네 팔은 같은 번호로 묶어서 자기 그림자를 두 번 세지 않는다.
// 고정된 배치에서는 이웃 목록을 재사용하고 색, 반사 방향, 접촉점의 빛은 계속 갱신한다.
export function neighborhood(T, ctx) {
  const sky = createLight(T, { capacity: 2048, small: ctx.small, dark: ctx.dark });
  const group = new Uint16Array(2048),
    previous = [],
    widths = new Float32Array(512);
  const end = [0, 0, 0],
    tint = new T.Color();
  const pale = new T.Color("#CAD6DA"),
    green = new T.Color("#439379");
  const taps = { value: ctx.small ? 1 : 2 };
  let n = 0,
    prev = -1,
    dirty = false;
  function begin() {
    n = 0;
    dirty = false;
    taps.value = ctx.small ? 1 : sky.grid.neighbors / 4;
  }
  function add(p, dye, alpha, width) {
    const row = n++,
      c = p.c;
    const r = Math.fround(0.47 * width * Math.sqrt(alpha));
    if (previous[row] !== p || widths[row] !== r) dirty = true;
    previous[row] = p;
    widths[row] = r;
    tint.copy(pale).lerp(green, dye);
    for (let i = 0; i < 4; i++) {
      const id = row * 4 + i;
      const u = p.a[i];
      group[id] = row + 1;
      if (!u) {
        // 결정마다 네 칸을 두고 막대에서는 뒤 두 칸을 비운다.
        sky.sphere(id, ...c, 0, tint, "glass");
        continue;
      }
      for (let j = 0; j < 3; j++) end[j] = c[j] + u[j] * p.L;
      sky.tube(id, c, end, r, tint, "glass");
    }
    return row;
  }
  function update() {
    dirty ||= prev !== n;
    if (dirty) sky.update(4 * n, group);
    else sky.uniforms.uStudioBodies.value.needsUpdate = true;
    prev = n;
    return dirty;
  }
  return { uniforms: { ...sky.uniforms, taps }, begin, add, update, dispose: sky.dispose };
}
