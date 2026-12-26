/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/dynamics.js by integration/port-topics.mjs. Edit it there. */
/* 온도가 바뀌어도 두 축의 범위는 유지한다. 온도 사이에서는 같은 시각의 로그값을 보간한다. */
export function makeMsdCurve({ T, t, y }, first = 0) {
  const times = t.slice(first).map(Math.log10), rows = y.map((r) => r.slice(first).map(Math.log10));
  const lo = Math.min(...rows.flat()), hi = Math.max(...rows.flat());
  const x = times.map((v) => (v - times[0]) / (times.at(-1) - times[0]));
  return (temperature) => {
    let j = 0;
    while (j + 2 < T.length && T[j + 1] > temperature) j++;
    const w = Math.max(0, Math.min(1, (T[j] - temperature) / (T[j] - T[j + 1])));
    return x.map((u, k) => {
      const v = rows[j][k] + (rows[j + 1][k] - rows[j][k]) * w;
      return [u, 0.05 + 0.9 * (v - lo) / (hi - lo)];
    });
  };
}

/* 유리에서는 속도가 0으로 갈 때 F₀가 남는다. 액체에서는 느리게 끌수록 속도에 비례한다. */
export function friction({ F0, k, n, Z, Tc, g }, speed, temperature) {
  // 저온의 절편은 임계점에서 연속적으로 생긴다. 정규화한 온도 차는
  // 가장 차가운 표본에서 1이다. 임계점에서는 속도의 거듭제곱 항만 남는다.
  const delta = Math.max(0, (Tc-temperature)/(Tc-.2));
  const critical = k * speed ** n;
  // 유체에서 F/U ∝ (T−Tc)^(−g), 임계점에서 F ∝ U^n.
  // 두 극한을 같은 축척으로 그리려면 Γ/Δ=n, Δ−Γ=g이다.
  const gamma = n * g / (1 - n);
  if (temperature <= Tc) return F0 * delta ** gamma + critical;
  if (speed === 0) return 0;
  return critical / (1 + critical * (temperature - Tc) ** g / (Z * speed));
}

/* 속도를 0으로 보내는 구간은 점선으로 구분한다. */
export function makeDragCurve({ U, fit }, fastest) {
  const min = Math.min(...U), max = fastest / 0.92;
  const top = 1.08 * (fit.F0 + fit.k * max ** fit.n);
  const start = min / max;
  return (temperature, speed) => {
    const point = (x) => [x, friction(fit, x * max, temperature) / top];
    return {
      extrapolated: Array.from({ length: 17 }, (_, k) => point(start * (k / 16) ** 2)),
      fitted: Array.from({ length: 55 }, (_, k) => point(start + (1 - start) * k / 54)),
      current: point(speed / max),
    };
  };
}

/* 프레임마다 원자가 얼마나 자리를 옮기는 중인지. 색이 늦지 않도록 앞뒤 프레임을 함께 본다. */
export function shifts(x, n, frames, before, after) {
  const out = new Float32Array(n * frames);
  for (let k = 0; k < frames; k++) {
    const a = Math.max(0, k - before) * 2 * n, b = Math.min(frames - 1, k + after) * 2 * n;
    for (let i = 0; i < n; i++) out[k * n + i] = Math.hypot(x[b + 2 * i] - x[a + 2 * i], x[b + 2 * i + 1] - x[a + 2 * i + 1]);
  }
  return out;
}

/* 재생 중에는 범위를 바꾸지 않는다. 점과 전체 기록에 같은 축척을 쓴다. */
export function makeForceCurve({ force }) {
  /* 장면 4와 같은 힘이므로 세로축은 어느 화면에서나 0에서 시작한다. */
  const top = 1.08 * Math.max(...force);
  const y = (value) => value / top;
  const line = force.map((f, k) => [k / (force.length - 1), y(f)]);
  return { line, y };
}

/* 계산한 온도들을 지나며 오르내림을 보태지 않는 매끈한 곡선. 가로축은 슬라이더의 자리(0~1)이다. */
export function overKnob(temps, values, low, high) {
  const clamp = (v) => Math.min(1, Math.max(0, v)), K = temps.map((q, k) => [(q - low) / (high - low), values[k]]).sort((a, b) => a[0] - b[0]);
  const rise = K.slice(1).map((p, k) => (p[1] - K[k][1]) / (p[0] - K[k][0]));
  const slope = K.map((_, k) => (k === 0 ? rise[0] : k === K.length - 1 ? rise.at(-1) : rise[k - 1] * rise[k] <= 0 ? 0 : 2 * rise[k - 1] * rise[k] / (rise[k - 1] + rise[k])));
  const f = (x) => {
    let k = 0; while (k < K.length - 2 && K[k + 1][0] < x) k++;
    const [a, b] = [K[k], K[k + 1]], g = b[0] - a[0], s = clamp((x - a[0]) / g), r = 1 - s;
    return a[1] * (1 + 2 * s) * r * r + slope[k] * g * s * r * r + b[1] * s * s * (3 - 2 * s) - slope[k + 1] * g * s * s * r;
  };
  return { f, d: Array.from({ length: 65 }, (_, k) => [k / 64, f(k / 64)]) };
}
