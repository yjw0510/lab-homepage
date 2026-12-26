/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/md.js by integration/port-topics.mjs. Edit it there. */
/* 2차원 Kob–Andersen 65:35 유리와 그 속의 탐침. 길이 σ, 에너지 ε, 시간 τ, 질량 1.
   퍼텐셜은 2.5σ에서 값과 기울기가 0이 되도록 다듬은 레너드-존스이고, 탐침은 중심에서 2σ 안쪽이 단단한 반발 퍼텐셜이다 */
export const glass = ({ x, big, Lx, Ly, probe, T = 0.2, seed = 7, dt = 0.008, gamma = 0.2, skin = 0.5 }) => {
  const n = x.length / 2, e = [1, 1.5, 0.5], s = [1, 0.8, 0.88], q = 1 / 2.5, A = e.map((v, t) => 48 * v * s[t] ** 12), B = e.map((v, t) => 24 * v * s[t] ** 6), C = e.map((v, t) => 8 * v * (6 * q ** 14 - 3 * q ** 8) / s[t] ** 2), R2 = s.map((v) => (2.5 * v) ** 2), Q2 = s.map((v) => (2.5 * v + skin) ** 2);
  const kind = Uint8Array.from({ length: n }, (_, i) => (i < big ? 0 : 1)), v = new Float64Array(2 * n), f = new Float64Array(2 * n), x0 = new Float64Array(2 * n), head = new Int32Array(n + 1), list = new Int32Array(n * 60), nx = Math.floor(Lx / (2.5 + skin)), ny = Math.floor(Ly / (2.5 + skin)), first = new Int32Array(nx * ny), next = new Int32Array(n), cx = new Int32Array(n), cy = new Int32Array(n), F = [0, 0];
  let a = seed, spare = 0, has = false, steps = 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const gauss = () => { if (has) { has = false; return spare; } const u = Math.sqrt(-2 * Math.log(1 - rnd())), w = 6.283185307 * rnd(); spare = u * Math.sin(w); has = true; return u * Math.cos(w); };
  for (let i = 0; i < 2 * n; i++) v[i] = Math.sqrt(T) * gauss();
  function pairs() {
    first.fill(-1); for (let i = 0; i < n; i++) { const u = x[2 * i] / Lx, w = x[2 * i + 1] / Ly; cx[i] = Math.min(nx - 1, Math.floor((u - Math.floor(u)) * nx)); cy[i] = Math.min(ny - 1, Math.floor((w - Math.floor(w)) * ny)); const c = cx[i] + nx * cy[i]; next[i] = first[c]; first[c] = i; }
    let m = 0; for (let i = 0; i < n; i++) { head[i] = m; for (let p = -1; p < 2; p++) for (let r = -1; r < 2; r++) for (let j = first[(cx[i] + p + nx) % nx + nx * ((cy[i] + r + ny) % ny)]; j >= 0; j = next[j]) if (j > i) { let dx = x[2 * i] - x[2 * j], dy = x[2 * i + 1] - x[2 * j + 1]; dx -= Lx * Math.round(dx / Lx); dy -= Ly * Math.round(dy / Ly); if (dx * dx + dy * dy < Q2[kind[i] + kind[j]]) list[m++] = j; } }
    head[n] = m; x0.set(x);
  }
  function force() {
    f.fill(0); F[0] = F[1] = 0;
    for (let i = 0; i < n; i++) { const xi = x[2 * i], yi = x[2 * i + 1], k = kind[i]; let fx = 0, fy = 0;
      for (let z = head[i], end = head[i + 1]; z < end; z++) { const j = list[z]; let dx = xi - x[2 * j], dy = yi - x[2 * j + 1]; dx -= Lx * Math.round(dx / Lx); dy -= Ly * Math.round(dy / Ly); const r2 = dx * dx + dy * dy, t = k + kind[j]; if (r2 < R2[t]) { const u = 1 / r2, u3 = u * u * u, g = (A[t] * u3 - B[t]) * u3 * u - C[t]; fx += g * dx; fy += g * dy; f[2 * j] -= g * dx; f[2 * j + 1] -= g * dy; } }
      f[2 * i] += fx; f[2 * i + 1] += fy;
      let dx = xi - probe[0], dy = yi - probe[1]; dx -= Lx * Math.round(dx / Lx); dy -= Ly * Math.round(dy / Ly); const r2 = dx * dx + dy * dy; if (r2 < 9.749769) { const r = Math.sqrt(r2), u = 1 / Math.max(r - 2, 0.7), u6 = u ** 6, g = (48 * u6 - 24) * u6 * u / r; f[2 * i] += g * dx; f[2 * i + 1] += g * dy; F[0] -= g * dx; F[1] -= g * dy; } }
  }
  pairs(); force();
  /* count걸음을 가고 그동안 탐침이 받은 힘의 평균을 돌려준다. 매질 전체가 떠밀리지 않게 걸음마다 평균 속도를 뺀다 */
  return { x, probe, step(count, temp, ux = 0, uy = 0) { const c1 = Math.exp(-gamma * dt * 10), c2 = Math.sqrt((1 - c1 * c1) * temp); let ax = 0, ay = 0;
    for (let z = 0; z < count; z++, steps++) { if (steps % 10 === 0) for (let i = 0; i < 2 * n; i++) v[i] = c1 * v[i] + c2 * gauss(); let far = 0;
      for (let p = 0; p < 2 * n; p += 2) { v[p] += 0.5 * dt * f[p]; v[p + 1] += 0.5 * dt * f[p + 1]; x[p] += dt * v[p]; x[p + 1] += dt * v[p + 1]; const dx = x[p] - x0[p], dy = x[p + 1] - x0[p + 1], d = dx * dx + dy * dy; if (d > far) far = d; }
      probe[0] += ux * dt; probe[1] += uy * dt; if (far > 0.25 * skin * skin) pairs(); force(); ax += F[0]; ay += F[1]; let mx = 0, my = 0;
      for (let i = 0; i < 2 * n; i += 2) { v[i] += 0.5 * dt * f[i]; v[i + 1] += 0.5 * dt * f[i + 1]; mx += v[i]; my += v[i + 1]; } mx /= n; my /= n; for (let i = 0; i < 2 * n; i += 2) { v[i] -= mx; v[i + 1] -= my; } }
    return [ax / count, ay / count]; } };
};
