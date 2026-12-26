/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/systems.js by integration/port-topics.mjs. Edit it there. */
/* 장면마다 쓰는 유리의 자료. 첫 프레임은 상자에 대한 비율(Uint16), 나머지는 앞 프레임과의 차이(Int8)로 적혀 있다 */
export function readSets(buffer, { n, box, sets }) {
  let at = 0;
  return sets.map(({ frames, scale, ...rest }) => {
    const v = new DataView(buffer, at, n * (4 + 2 * (frames - 1))), x = new Float32Array(frames * 2 * n); at += v.byteLength;
    for (let i = 0; i < 2 * n; i++) x[i] = v.getUint16(2 * i, true) / 65535 * box[i % 2];
    for (let k = 1; k < frames; k++) for (let i = 0; i < 2 * n; i++) x[k * 2 * n + i] = x[(k - 1) * 2 * n + i] + v.getInt8(4 * n + (k - 1) * 2 * n + i) / scale;
    return { ...rest, frames, x };
  });
}

/* 원자의 종류. 큰 원자 A가 먼저, 작은 원자 B가 뒤에 적혀 있다 */
export const kinds = (n, big) => Uint8Array.from({ length: n }, (_, i) => (i < big ? 0 : 1));

/* 장면 1의 두 판. 왼쪽은 큰 원자만, 오른쪽은 작은 원자를 비율 x로 섞은 금속이다.
   첫 자료는 두 판이 함께 식는 과정이고, 나머지는 비율마다 식힌 뒤의 배열이다. 자리는 판 안의 좌표이고 원점은 화면의 짜임에 따라 나중에 더한다 */
export function mixSets(buffer, m) {
  const movie = (at, frames, scale) => readSets(buffer.slice(at, at + m.n * (4 + 2 * (frames - 1))), { n: m.n, box: m.box, sets: [{ frames, scale }] })[0].x, size = m.n * (4 + 2 * (m.frames - 1)), pure = movie(0, m.frames, m.scale[0]), mixed = movie(size, m.frames, m.scale[1]), n = m.n;
  const join = (a, b, frames) => { const x = new Float32Array(frames * 4 * n); for (let k = 0; k < frames; k++) { x.set(a.subarray(k * 2 * n, (k + 1) * 2 * n), k * 4 * n); x.set(b.subarray(k * 2 * n, (k + 1) * 2 * n), k * 4 * n + 2 * n); } return x; };
  const kind = (big) => { const k = new Uint8Array(2 * n); k.set(kinds(n, big), n); return k; }, last = pure.slice(-2 * n), still = new Float32Array([...last, ...last]);
  const sets = [{ frames: m.frames, x: join(pure, mixed, m.frames), kind: kind(m.finals.find((f) => f.x === m.show).big) }];
  m.finals.forEach((f, j) => { const at = 2 * size + j * 4 * n, x = readSets(buffer.slice(at, at + 4 * n), { n, box: m.box, sets: [{ frames: 1, scale: 1 }] })[0].x; sets.push({ frames: 2, ratio: f.x, x: join(still, new Float32Array([...x, ...x]), 2), kind: kind(f.big) }); });
  return sets;
}

/* 장면 5. 앞의 기록 A는 탐침을 세워 둔 동안의 모든 원자, 뒤의 기록 B는 탐침이 지나는 길에서 가까운 원자만 담는다 */
export function walkSets(buffer, { n, box, frames: [na, nb], sets }) {
  let at = 0;
  return sets.map(({ T, near, scale: [a, b] }) => {
    const size = n * (4 + 2 * (na - 1)), x = readSets(buffer.slice(at, at + size), { n, box, sets: [{ frames: na, scale: a }] })[0].x; at += size;
    const ids = Uint16Array.from(new Uint16Array(buffer.slice(at, at + 2 * near))), d = new Int8Array(buffer.slice(at + 2 * near, at + 2 * near * nb)), y = new Float32Array(nb * 2 * near); at += 2 * near * nb;
    ids.forEach((id, k) => { for (const c of [0, 1]) { y[2 * k + c] = x[(na - 1) * 2 * n + 2 * id + c]; for (let f = 1; f < nb; f++) y[f * 2 * near + 2 * k + c] = y[(f - 1) * 2 * near + 2 * k + c] + d[(f - 1) * 2 * near + 2 * k + c] / b; } });
    return { T, x, ids, y, frames: na };
  });
}

/* 다른 유리로 넘어갈 때 화면의 원자가 조금씩만 움직이도록 짝을 짓는다. 같은 크기의 원자끼리, 거리의 제곱을 값으로 치르는 경매로 정한다.
   a는 새 유리, b는 지금 화면의 원자이고 좌표는 카메라에서 잰 것이다. 화면 밖의 원자는 짝을 짓지 않는다. 짝이 없으면 -1을 돌려준다 */
export function pairUp(a, na, kindA, b, nb, kindB, halfW, halfH) {
  const cw = 2 * halfW + 4, ch = 2 * halfH + 4, nx = Math.ceil(cw / 2), ny = Math.ceil(ch / 2), cells = new Map(), inside = (p, i) => Math.abs(p[2 * i]) < halfW + 2 && Math.abs(p[2 * i + 1]) < halfH + 2;
  const cell = (p, i) => [Math.floor((p[2 * i] + cw / 2) / 2), Math.floor((p[2 * i + 1] + ch / 2) / 2)];
  for (let s = 0; s < nb; s++) if (inside(b, s)) { const [cx, cy] = cell(b, s), key = cx + nx * cy + kindB[s] * 1e6; if (!cells.has(key)) cells.set(key, []); cells.get(key).push(s); }
  const price = new Float64Array(nb), owner = new Int32Array(nb).fill(-1), pair = new Int32Array(na).fill(-1), line = [], choice = [];
  for (let i = 0; i < na; i++) { choice.push(null); if (!inside(a, i)) continue; const o = [], [cx, cy] = cell(a, i); for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) for (const s of cells.get(cx + u + nx * (cy + v) + kindA[i] * 1e6) ?? []) { const dx = b[2 * s] - a[2 * i], dy = b[2 * s + 1] - a[2 * i + 1], d = dx * dx + dy * dy; if (d < 4) o.push(s, d); } choice[i] = o; line.push(i); }
  for (let h = 0, bids = 0, most = 40 * line.length; h < line.length && bids < most; h++) { const i = line[h], o = choice[i]; let best = -1, v1 = 1e9, v2 = 1e9; for (let k = 0; k < o.length; k += 2) { const v = o[k + 1] + price[o[k]]; if (v < v1) { v2 = v1; v1 = v; best = o[k]; } else if (v < v2) v2 = v; } if (best < 0 || v1 > 6) continue; bids++; price[best] += Math.min(v2 - v1, 3) + 0.03; if (owner[best] >= 0) line.push(owner[best]); owner[best] = i; }
  for (let s = 0; s < nb; s++) if (owner[s] >= 0) pair[owner[s]] = s; return pair;
}
