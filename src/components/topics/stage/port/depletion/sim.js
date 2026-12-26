/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/sim.js by integration/port-topics.mjs. Edit it there. */
/* 원통과 사슬의 계산. 길이는 nm, 에너지는 kT. 브라우저와 노드에서 같이 쓴다 */
export const D = 10, HIGH = 20, BOX = [160, 90], M = 40, LIMIT = [7, 153, 5.1, 82];
export const spacing = (value) => Math.sqrt(1e4 / value);
export const random = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const TAU = 2 * Math.PI;

/* 원 i의 둘레 가운데 다른 원에 덮이지 않은 호 */
export function arcs(p, i, a) {
  const [x, y] = p[i], cut = [], out = [];
  for (let j = 0; j < p.length; j++) { if (j === i) continue; const u = p[j][0] - x, v = p[j][1] - y, d = Math.hypot(u, v); if (d >= 2 * a) continue; const w = Math.acos(d / 2 / a), s = (((Math.atan2(v, u) - w) % TAU) + TAU) % TAU, e = s + 2 * w; if (e > TAU) cut.push([s, TAU], [0, e - TAU]); else cut.push([s, e]); }
  cut.sort((m, n) => m[0] - n[0]); let c = 0; for (const [s, e] of cut) { if (s > c) out.push([c, s]); if (e > c) c = e; } if (c < TAU) out.push([c, TAU]);
  return out;
}
/* 겹친 원을 모두 합친 넓이 */
export function union(p, a) { let A = 0; for (let i = 0; i < p.length; i++) for (const [s, e] of arcs(p, i, a)) A += 0.5 * a * (a * (e - s) + p[i][0] * (Math.sin(e) - Math.sin(s)) - p[i][1] * (Math.cos(e) - Math.cos(s))); return A; }
export const energy = (p, xi) => (HIGH * union(p, (D + xi) / 2)) / xi ** 3;
/* 원통을 하나씩 조금 옮겨 본다. hold는 옮기지 않을 원통 */
export function sweep(p, xi, step, R, hold = -1) {
  const a = (D + xi) / 2, n = p.length;
  for (let k = 0; k < n; k++) {
    const i = (R() * n) | 0, q = [p[i][0] + (R() - 0.5) * 2 * step, p[i][1] + (R() - 0.5) * 2 * step]; if (i === hold || q[0] < LIMIT[0] || q[0] > LIMIT[1] || q[1] < LIMIT[2] || q[1] > LIMIT[3]) continue;
    const was = [p[i]], now = [q]; let hit = false;
    for (let j = 0; j < n; j++) { if (j === i) continue; const d = Math.hypot(p[j][0] - q[0], p[j][1] - q[1]); if (d < D + 0.25) { hit = true; break; } if (d < 2 * a) now.push(p[j]); if (Math.hypot(p[j][0] - p[i][0], p[j][1] - p[i][1]) < 2 * a) was.push(p[j]); }
    if (hit) continue; const dA = union(now, a) - union(now.slice(1), a) - union(was, a) + union(was.slice(1), a); if (dA <= 0 || R() < Math.exp((-HIGH * dA) / xi ** 3)) p[i] = q;
  }
}
/* 중심 사이 13 nm 안으로 이어진 무리. 원통마다 무리의 크기 */
export const REACH = 13;
export function groups(p, reach = REACH) { const n = p.length, l = p.map((_, i) => i), f = (i) => (l[i] === i ? i : (l[i] = f(l[i]))); for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) if (Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1]) < reach) l[f(i)] = f(j); const c = new Array(n).fill(0); for (let i = 0; i < n; i++) c[f(i)]++; return p.map((_, i) => c[f(i)]); }

/* 사슬 숲. 구슬 40개를 용수철로 이은 사슬이 밀도의 기울기와 원통의 벽에 밀리며 열운동을 한다 */
export class Brush {
  constructor(x, seed = 5) {
    const n = (this.n = x.length / 3 / M); this.x = x; this.u = new Float32Array(x.length); this.f = new Float32Array(x.length); this.weight = new Float32Array(n).fill(1); this.near = new Float32Array(n * M).fill(99); this.front = 0; this.shown = new Uint8Array(n).fill(1); this.R = random(seed);
    this.c = 2.5; this.nx = Math.ceil(BOX[0] / this.c) + 8; this.ny = Math.ceil(BOX[1] / this.c) + 8; this.nz = 34; this.rho = new Float32Array(this.nx * this.ny * this.nz);
    const g = (this.g = new Float32Array(4096)); let m = 0, v = 0; for (let i = 0; i < 4096; i++) m += (g[i] = Math.sqrt(-2 * Math.log(this.R() || 1e-9)) * Math.cos(TAU * this.R())) / 4096; for (let i = 0; i < 4096; i++) v += (g[i] -= m) ** 2 / 4096; for (let i = 0; i < 4096; i++) g[i] /= Math.sqrt(v);
  }
  step(post, wall, { v = 20, k = 6, b = 2.6, bend = 1, dt = 0.15, drag = 0.15, kw = 4 } = {}) {
    const { n, x, u, f, rho, nx, ny, nz, c, weight, near, g } = this, N = n * M, ic = 1 / c, w0 = ic ** 3, S = ny * nz, vv = v * ic, off = 4; rho.fill(0); f.fill(0);
    for (let i = 0; i < N; i++) {
      const w = w0 * weight[(i / M) | 0]; if (w < 1e-6) continue; const X = x[3 * i] * ic + off, Y = x[3 * i + 1] * ic + off, Z = x[3 * i + 2] * ic + 1; let a = X | 0, d = Y | 0, e = Z | 0; a = a < 0 ? 0 : a > nx - 2 ? nx - 2 : a; d = d < 0 ? 0 : d > ny - 2 ? ny - 2 : d; e = e < 0 ? 0 : e > nz - 2 ? nz - 2 : e;
      const fx = X - a, fy = Y - d, fz = Z - e, q = (a * ny + d) * nz + e, p = q + S, A = w * (1 - fx), B = w * fx, gy = 1 - fy, gz = 1 - fz;
      rho[q] += A * gy * gz; rho[q + 1] += A * gy * fz; rho[q + nz] += A * fy * gz; rho[q + nz + 1] += A * fy * fz; rho[p] += B * gy * gz; rho[p + 1] += B * gy * fz; rho[p + nz] += B * fy * gz; rho[p + nz + 1] += B * fy * fz;
    }
    /* 상자의 옆면에서 밀도를 거울처럼 되비춰, 가장자리로 사슬이 몰리지 않게 한다 */
    const mx = Math.round(BOX[0] * ic) + 2 * off - 1, my = Math.round(BOX[1] * ic) + 2 * off - 1;
    for (let h = 0; h < off - 1; h++) { for (let d = 0; d < ny; d++) for (let e = 0; e < nz; e++) { rho[(h * ny + d) * nz + e] = rho[((2 * off - 3 - h) * ny + d) * nz + e]; const o = mx - h; if (o < nx) rho[(o * ny + d) * nz + e] = rho[((mx - 2 * off + 3 + h) * ny + d) * nz + e]; } for (let a = 0; a < nx; a++) for (let e = 0; e < nz; e++) { rho[(a * ny + h) * nz + e] = rho[(a * ny + 2 * off - 3 - h) * nz + e]; const o = my - h; if (o < ny) rho[(a * ny + o) * nz + e] = rho[(a * ny + my - 2 * off + 3 + h) * nz + e]; } }
    const np = post.length, top = HIGH + 2.4, w2 = (wall + 6) ** 2, tight = Math.min(wall, 6.8);
    for (let i = 0; i < N; i++) {
      const j = 3 * i, foot = i % M === 0, x0 = x[j], x1 = x[j + 1], x2 = x[j + 2], X = x0 * ic + off, Y = x1 * ic + off, Z = x2 * ic + 1; let a = X | 0, d = Y | 0, e = Z | 0; a = a < 0 ? 0 : a > nx - 2 ? nx - 2 : a; d = d < 0 ? 0 : d > ny - 2 ? ny - 2 : d; e = e < 0 ? 0 : e > nz - 2 ? nz - 2 : e;
      const fx = X - a, fy = Y - d, fz = Z - e, q = (a * ny + d) * nz + e, p = q + S, gx = 1 - fx, gy = 1 - fy, gz = 1 - fz, r0 = rho[q], r1 = rho[q + 1], r2 = rho[q + nz], r3 = rho[q + nz + 1], r4 = rho[p], r5 = rho[p + 1], r6 = rho[p + nz], r7 = rho[p + nz + 1];
      let f0 = -vv * (gy * (gz * (r4 - r0) + fz * (r5 - r1)) + fy * (gz * (r6 - r2) + fz * (r7 - r3))), f1 = -vv * (gx * (gz * (r2 - r0) + fz * (r3 - r1)) + fx * (gz * (r6 - r4) + fz * (r7 - r5))), f2 = -vv * (gx * (gy * (r1 - r0) + fy * (r3 - r2)) + fx * (gy * (r5 - r4) + fy * (r7 - r6)));
      const rim = foot ? 0.5 : -2.5; if (x0 < rim) f0 += Math.min(5, kw * (rim - x0)); else if (x0 > BOX[0] - rim) f0 -= Math.min(5, kw * (x0 - BOX[0] + rim)); const low = foot && this.shown[(i / M) | 0] ? rim + this.front : rim; if (x1 < low) f1 += Math.min(5, kw * (low - x1)); else if (x1 > BOX[1] - rim) f1 -= Math.min(5, kw * (x1 - BOX[1] + rim)); if (!foot && x2 < 1.1) f2 -= kw * (x2 - 1.1);
      let least = 99; const W = weight[(i / M) | 0] < 0.02 ? tight : wall; /* 숨은 사슬은 원통 가까이에서 기다린다 */
      if (x2 < top) for (let s = 0; s < np; s++) { const dx = x0 - post[s][0], dy = x1 - post[s][1], r2 = dx * dx + dy * dy; if (r2 > w2) continue; const r = Math.sqrt(r2) + 1e-6; if (r - 5 < least) least = r - 5; if (r < W) { const over = W - r, up = top - x2; if (up < over && !foot) f2 += kw * up; else { const F = Math.min(kw * over, 14) / r; f0 += F * dx; f1 += F * dy; } } }
      near[i] = least; f[j] += f0; f[j + 1] += f1; f[j + 2] += f2;
    }
    const cb = bend / (b * b);
    for (let i = 0; i < n; i++) for (let m = 0; m < M - 1; m++) {
      const j = 3 * (i * M + m), dx = x[j + 3] - x[j], dy = x[j + 4] - x[j + 1], dz = x[j + 5] - x[j + 2], r = Math.sqrt(dx * dx + dy * dy + dz * dz) + 1e-6, F = (k * (r - b)) / r; f[j] += F * dx; f[j + 1] += F * dy; f[j + 2] += F * dz; f[j + 3] -= F * dx; f[j + 4] -= F * dy; f[j + 5] -= F * dz;
      if (m < M - 2) for (let q = j; q < j + 3; q++) { const a = cb * (x[q] - 2 * x[q + 3] + x[q + 6]); f[q] -= a; f[q + 3] += 2 * a; f[q + 6] -= a; }
    }
    const c1 = Math.exp(-drag * dt), c2 = Math.sqrt(1 - c1 * c1); let r = (this.R() * 4096) | 0; const skip = ((this.R() * 2047) | 0) * 2 + 1;
    for (let j = 0; j < 3 * N; j++) { let q = c1 * (u[j] + dt * f[j]) + c2 * g[r]; r = (r + skip) & 4095; if (j % 997 === 0) r = (this.R() * 4096) | 0; if (j % (3 * M) === 2) q = 0; u[j] = q > 6 ? 6 : q < -6 ? -6 : q; x[j] += dt * u[j]; }
  }
}
