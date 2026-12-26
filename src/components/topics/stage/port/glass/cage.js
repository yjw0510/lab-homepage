/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/cage.js by integration/port-topics.mjs. Edit it there. */
/* 장면 3의 기록. 원자들이 천천히 옮겨 간 자리(slow)와 그 둘레에서 떤 몫(fast)을 나누어 담았다.
   떠는 폭은 온도에 맞추어 줄이고, 천천히 옮겨 가는 일은 뜨거울 때만 나아가게 한다 */
export function readCage(buffer, { n, box, frames: [ns, nf], scale: [a, b] }) {
  const v = new DataView(buffer), slow = new Float32Array(ns * 2 * n), at = 4 * n + (ns - 1) * 2 * n, fast = Float32Array.from(new Int8Array(buffer, at, nf * 2 * n), (q) => q / b);
  for (let i = 0; i < 2 * n; i++) slow[i] = v.getUint16(2 * i, true) / 65535 * box[i % 2];
  for (let k = 1; k < ns; k++) for (let i = 0; i < 2 * n; i++) slow[k * 2 * n + i] = slow[(k - 1) * 2 * n + i] + v.getInt8(4 * n + (k - 1) * 2 * n + i) / a;
  const mix = (d, count, f, i) => { const k = Math.min(count - 2, Math.floor(f)), w = f - k; return d[k * 2 * n + i] * (1 - w) + d[(k + 1) * 2 * n + i] * w; }, swing = (f, count) => { const m = 2 * (count - 1), q = f % m; return q < count - 1 ? q : m - q; };
  return { /* s: 옮겨 간 정도(0~1), beat: 떤 횟수, wide: 떠는 폭 */ write(x, s, beat, wide) { const f = Math.min(1, Math.max(0, s)) * (ns - 1), g = swing(beat, nf); for (let i = 0; i < 2 * n; i++) x[i] = mix(slow, ns, f, i) + wide * mix(fast, nf, g, i); } };
}

/* 케이지의 둘레. 가운데 원자를 둘러싼 첫 이웃을 각도 순서로 세우고 옆 이웃끼리만 잇는다.
   한번 정한 이웃을 끝까지 따라가고, 케이지가 열려 원자가 나간 뒤에는 같은 이웃이 오래 머물 때 비로소 새 케이지로 받아들인다. */
export function makeRing(x, center, Lx, Ly) {
  const n = x.length / 2, near = (d, L) => d - L * Math.round(d / L), dist = (i, j) => { const dx = near(x[2 * i] - x[2 * j], Lx), dy = near(x[2 * i + 1] - x[2 * j + 1], Ly); return Math.sqrt(dx * dx + dy * dy); };
  const around = () => { const o = []; for (let i = 0; i < n; i++) if (i !== center && dist(i, center) < 1.62) o.push([Math.atan2(near(x[2 * i + 1] - x[2 * center + 1], Ly), near(x[2 * i] - x[2 * center], Lx)), i]); return o.sort((a, b) => a[0] - b[0]).map((p) => p[1]); };
  const closed = (ids) => ids.length > 3 && ids.every((i, k) => dist(i, ids[(k + 1) % ids.length]) < 1.75);
  const ring = { ids: around(), old: [], age: 1, free: false, wait: "", stay: 0,
    update(time) { ring.age += time; const c = ring.ids, open = c.filter((i, k) => dist(i, c[(k + 1) % c.length]) > 1.85).length, gone = c.filter((i) => dist(i, center) > 2).length; if (!ring.free && open && gone >= c.length / 2) { ring.free = true; ring.stay = 0; ring.wait = ""; }
      if (!ring.free) return; const next = around(), key = [...next].sort((a, b) => a - b).join(); ring.stay = key === ring.wait && closed(next) ? ring.stay + time : 0; ring.wait = key; if (ring.stay > 6) { ring.old = c; ring.ids = next; ring.age = 0; ring.free = false; } },
    reset() { ring.old = []; ring.ids = around(); ring.age = 0; ring.free = false; } };
  return ring;
}
