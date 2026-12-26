/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/network.js by integration/port-topics.mjs. Edit it there. */
/* 길이의 단위는 팔의 굵기 D. 저장된 좌표를 그대로 쓰고, 시작 순서를 바꿔 다른 배치를 꺼낸다. */
import { clamp, lerp, smooth } from "../stage.js";

export const VOLUME = 72 * 48 * 48;
export const add = (a, b, t = 1) => a.map((x, i) => x + b[i] * t);
export const sub = (a, b) => add(a, b, -1);
export const mix = (a, b, t) => a.map((x, i) => lerp(x, b[i], t));
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const norm = a => Math.hypot(...a);
export const unit = a => {
  const n = norm(a) || 1;
  return a.map(x => x / n);
};
export const cross = ([x, y, z], [a, b, c]) => [y * c - z * b, z * a - x * c, x * b - y * a];
export const tetra = [
  [0, 0, 1],
  [Math.sqrt(8) / 3, 0, -1 / 3],
  [-Math.sqrt(2) / 3, Math.sqrt(2 / 3), -1 / 3],
  [-Math.sqrt(2) / 3, -Math.sqrt(2 / 3), -1 / 3],
];
export const rotate = (b, a) => b[0].map((_, i) => b[0][i] * a[0] + b[1][i] * a[1] + b[2][i] * a[2]);
export const basis = (z, side) => {
  const w = unit(z),
    v = unit(cross(w, side));
  return [cross(v, w), v, w];
};
export function crystal(c, b, L) {
  return { c, b, L, a: tetra.map(v => rotate(b, v)) };
}
// 막대의 두 팔은 같은 중심에서 서로 반대 방향으로 길이 L만큼 뻗는다.
export function rod(c, b, L) {
  return { c, b, L, a: [b[2], b[2].map(x => -x)] };
}
function fromQuat(q) {
  const [w, ...r] = unit(q);
  const turn = v => add(v, cross(r, add(cross(r, v), v, w)), 2);
  return basis(turn(unit([1, 1, 1])), turn(unit([1, -1, -1])));
}

// 두 팔의 축 위에서 가장 가까운 점을 구한다. 끝에 닿으면 남은 축에 다시 투영한다.
export function closest(p, q) {
  const d = sub(p.c, q.c),
    L = p.L;
  let d2 = Infinity,
    i = 0,
    j = 0,
    s = 0,
    t = 0;
  for (let a = 0; a < p.a.length; a++)
    for (let b = 0; b < q.a.length; b++) {
      const u = p.a[a],
        v = q.a[b],
        m = dot(u, v),
        x = dot(u, d),
        y = dot(v, d),
        det = 1 - m * m;
      let h = det < 1e-9 ? 0 : clamp((m * y - x) / det, 0, L);
      const k = clamp(m * h + y, 0, L);
      h = clamp(m * k - x, 0, L);
      const r = dot(d, d) + h * (2 * x + h) + k * (k - 2 * y - 2 * m * h);
      if (r < d2) {
        d2 = r;
        i = a;
        j = b;
        s = h;
        t = k;
      }
    }
  return { d2, a: add(p.c, p.a[i], s), b: add(q.c, q.a[j], t) };
}
function face(p, sign, edge) {
  const u = p.a.reduce((v, u) => (sign * (u[0] - v[0]) > 0 ? u : v));
  if ((p.c[0] + p.L * u[0]) * sign < edge - 0.5) return null;
  return add(p.c, u, clamp((edge * sign - p.c[0]) / u[0], 0, p.L));
}
export function network(pods, edge = 36, distance = 2) {
  const n = pods.length,
    L = pods[0].L,
    adj = pods.map(() => []);
  const left = pods.map(p => face(p, -1, edge)),
    right = pods.map(p => face(p, 1, edge));
  for (let i = 1; i < n; i++)
    for (let j = 0; j < i; j++) {
      const p = pods[i].c,
        q = pods[j].c;
      if ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2 > (2 * L + 2) ** 2) continue;
      const { d2, a, b } = closest(pods[i], pods[j]);
      if (d2 > distance * distance) continue;
      adj[i].push({ j, a, b });
      adj[j].push({ j: i, a: b, b: a });
    }
  return { pods, left, right, adj, edge, L, n };
}
export function sample(s) {
  const pods = Array.from({ length: s.c.length / 3 }, (_, i) =>
    crystal(
      s.c.slice(i * 3, i * 3 + 3).map((x, j) => x / 1000 - (j === 0 ? 36 : 24)),
      fromQuat(s.q.slice(4 * i, 4 * i + 4)),
      s.arm,
    ),
  );
  // p는 누적분포. 각 구간의 확률을 그 중점에 놓아 평균을 구한다.
  const mean = s.p.reduce((m, v, i) => (i ? m + (v - s.p[i - 1]) * (i - 0.5) * 0.1 : m), 0);
  return { ...network(pods), unit: (100 * s.volume) / VOLUME, mean, prob: s.p };
}
export function reorder(net, offset) {
  if (!offset) return net;
  const { n } = net,
    turn = a => a.slice(offset).concat(a.slice(0, offset));
  return {
    ...net,
    pods: turn(net.pods),
    left: turn(net.left),
    right: turn(net.right),
    adj: turn(net.adj).map(list => list.map(e => ({ ...e, j: (e.j + n - offset) % n }))),
  };
}
export function solve(net, n) {
  const { adj, left, right } = net,
    parent = new Int32Array(n).fill(-1),
    hops = new Int32Array(n).fill(-1);
  const queue = [],
    path = [];
  for (let i = 0; i < n; i++)
    if (left[i]) {
      queue.push(i);
      hops[i] = 0;
    }
  let first = -1;
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    if (first < 0 && right[p]) first = p;
    for (const e of adj[p])
      if (e.j < n && hops[e.j] < 0) {
        parent[e.j] = p;
        hops[e.j] = hops[p] + 1;
        queue.push(e.j);
      }
  }
  for (let p = first; p >= 0; p = parent[p]) path.unshift(p);
  const rank = new Int32Array(n).fill(-1);
  path.forEach((p, i) => (rank[p] = i));
  return { n, path, hops, rank };
}
export function threshold(net) {
  let a = 0,
    b = net.n;
  while (b - a > 1) {
    const m = (a + b) >> 1;
    if (solve(net, m).path.length) b = m;
    else a = m;
  }
  return b;
}

// 팔이 바뀌는 뿌리만 이차 곡선으로 돈다. 호의 길이를 기준으로 보간한다.
function bend(a, c, b) {
  const u = sub(a, c),
    v = sub(b, c),
    points = [a],
    dist = [0];
  const push = p => {
    const ds = norm(sub(p, points.at(-1)));
    if (ds < 1e-7) return;
    points.push(p);
    dist.push(dist.at(-1) + ds);
  };
  if (dot(u, v) < 0.995 * norm(u) * norm(v)) {
    const r = Math.min(0.72, norm(u), norm(v)),
      e = add(c, unit(u), r),
      f = add(c, unit(v), r);
    push(e);
    for (let i = 1; i <= 16; i++) {
      const x = i / 16;
      push(mix(mix(e, c, x), mix(c, f, x), x));
    }
  }
  push(b);
  const len = dist.at(-1);
  return {
    len,
    at: f => {
      if (!len) return a;
      const x = clamp(f) * len;
      let i = 1;
      while (i < dist.length - 1 && x > dist[i]) i++;
      return mix(points[i - 1], points[i], (x - dist[i - 1]) / (dist[i] - dist[i - 1]));
    },
  };
}
export function route(net, sol) {
  const ids = sol.path;
  if (!ids.length) return null;
  const doors = ids.slice(1).map((j, i) => net.adj[ids[i]].find(e => e.j === j));
  return journey(
    ids.map(i => net.pods[i]),
    doors,
    net.left[ids[0]],
    net.right[ids.at(-1)],
  );
}
export function journey(pods, doors, from, to) {
  const parts = pods.map((p, i) => bend(i ? doors[i - 1].b : from, p.c, i < doors.length ? doors[i].a : to));
  const total = parts.reduce((m, s) => m + s.len, 0);
  return { parts, doors, total };
}
export function ride(road, f, hold = 0.46, jump = 0.17) {
  const { parts, doors, total } = road,
    count = doors.length;
  let t = clamp(f);
  for (let i = 0; i < parts.length; i++) {
    const s = parts[i],
      d = (1 - hold - jump) * ((0.78 * s.len) / total + 0.22 / parts.length);
    if (t < d || i === count) {
      const u = smooth(t / d);
      return { p: s.at(u), tail: s.at(u - 1.2 / Math.max(1, s.len)), i, load: 0, cross: 0, passed: i };
    }
    t -= d;
    if (t < (hold + jump) / count) {
      const q = t * count,
        x = smooth((q - hold) / jump),
        j = doors[i];
      const rest = smooth(q / hold);
      const trail = s.at(1 - ((1 - rest) * 1.2) / Math.max(1, s.len));
      return {
        p: mix(j.a, j.b, x),
        tail: mix(trail, j.b, x * x),
        i,
        load: rest * (1 - smooth(x)),
        cross: x,
        passed: i + (x >= 0.5 ? 1 : 0),
      };
    }
    t -= (hold + jump) / count;
  }
}
