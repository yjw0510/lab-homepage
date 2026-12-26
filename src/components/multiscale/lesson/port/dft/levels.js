/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/dft/levels.js by integration/port.mjs. Edit it there. */
/* 3단계의 에너지 준위도. 고유 상태 하나가 짧은 선 하나이고, 에너지가 가까운 상태는 옆으로 나란히 놓는다.
   그래서 상태가 몰린 에너지일수록 줄이 길다. 오른쪽에는 고른 상태의 오비탈을 위에서 본 모양으로 둔다. pick의 마지막은 비어 있는 LUMO이다. */
const LOW = -26, HIGH = 0.4, DASH = 8, GAP = 2.5, UP = "M0 8.500V-8l-3.600 4.600", DOWN = "M0-8.500V8l3.600-4.600", NS = "font-family:'NewCM Math',serif";

export function levelDiagram(stage, { levels, pick, shape, frame }, { lang, smooth, clamp, renderer }) {
  const TOP = pick.length - 2, LU = TOP + 1, box = document.createElement("div"); box.setAttribute("aria-hidden", "true"); box.style.cssText = "position:absolute;left:min(40px,3cqw);top:50%;transform:translateY(-50%);pointer-events:none"; stage.append(box);
  const homo = levels.findLastIndex((l) => l[1]), chosen = pick.map((k) => levels.findIndex((l) => l[2] === k));
  let marks = [], cards = [], shown = "";

  function draw() {
    const small = stage.clientWidth < 600, tall = renderer.domElement.clientHeight || stage.clientHeight; if (tall < 90) return; const H = small ? Math.min(250, tall - 20) : Math.min(520, tall - 70), top = 34, base = H - 10, Y = (e) => base - (e - LOW) / (HIGH - LOW) * (base - top), X0 = 40, lanes = [];
    /* 아래에서부터, 이미 놓인 선과 3px쯤 떨어진 가장 왼쪽 자리에 놓는다 */
    const seat = levels.map(([e]) => { const y = Y(e); let i = lanes.findIndex((last) => last - y > (small ? 2.2 : 3.1)); if (i < 0) i = lanes.length; lanes[i] = y; return [X0 + i * (DASH + GAP), y]; });
    const edge = X0 + lanes.length * (DASH + GAP), CARD = Math.min(72, (H - 26) / pick.length), cx = edge + 50 + CARD / 2, W = small ? edge + 4 : cx + CARD / 2 + 2, cy = (i) => H - 14 - CARD * (i + 0.5);
    const line = (y) => Math.max(...seat.filter(([, v]) => Math.abs(v - y) < 3).map(([x]) => x)) + DASH + 4, ink = "style=\"fill:var(--ink)\"";
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="display:block;overflow:visible;font:500 14px var(--font-pretendard,Pretendard),sans-serif">
<text x="0" y="13" ${ink} font-size="14" font-weight="600">${lang === "en" ? "Energy" : "에너지"} <tspan style="${NS}" font-size="18" font-weight="400">𝜀</tspan><tspan style="${NS}" font-size="13" font-weight="400" dy="4">𝑖</tspan><tspan dy="-4"> (eV)</tspan></text>
<path d="M30 ${base + 8}V${top - 9}m-4 7.500 4-7.500 4 7.500" fill="none" style="stroke:var(--ink)" stroke-width="1.300" stroke-linecap="round" stroke-linejoin="round"/>
${[-25, -20, -15, -10, -5, 0].map((e) => `<path d="M25 ${Y(e).toFixed(1)}h5" style="stroke:var(--ink)" stroke-width="1.300"/><text x="21" y="${(Y(e) + 4.5).toFixed(1)}" text-anchor="end" ${ink}>${e < 0 ? "−" + -e : e}</text>`).join("")}
${small ? "" : [[homo, "HOMO"], [homo + 1, "LUMO"]].map(([i, t]) => `<text class="tag" x="${(line(seat[i][1]) + 2).toFixed(1)}" y="${(seat[i][1] + 4.5).toFixed(1)}" ${ink}>${t}</text>`).join("")}
${small ? "" : pick.map((_, i) => { const [x, y] = seat[chosen[i]], from = line(y) + (i >= TOP ? 46 : 0), bar = edge + 10; return `<g class="card"><path d="M${from.toFixed(1)} ${y.toFixed(1)}L${bar} ${cy(i).toFixed(1)}" fill="none" style="stroke:var(--purple)" stroke-width=".8" stroke-opacity=".55"/><path d="M${bar} ${cy(i).toFixed(1)}h34" style="stroke:var(--purple)" stroke-width="2.200" stroke-linecap="round"/>
${i === LU ? "" : `<g fill="none" style="stroke:var(--ink)" stroke-width="1.500" stroke-linecap="round" stroke-linejoin="round"><path class="spin" d="${UP}"/><path class="spin" d="${DOWN}"/></g>`}
<circle class="halo" cx="${cx}" cy="${cy(i).toFixed(1)}" r="${CARD * 0.58}" fill="url(#spark)"/><g transform="translate(${cx} ${cy(i).toFixed(1)}) scale(${(CARD / 172).toFixed(4)})"><path d="${frame}" fill="none" style="stroke:var(--soft)" stroke-width="2.200" stroke-linecap="round" stroke-opacity=".75"/>${shape[i].map((d, j) => `<path d="${d}" style="fill:var(${j < 2 ? "--purple" : "--green"});stroke:var(${j < 2 ? "--purple" : "--green"})" fill-opacity="${j % 2 ? 0.75 : 0.42}" stroke-width="1.800" fill-rule="evenodd"/>`).join("")}</g></g>`; }).join("")}
${seat.map(([x, y], j) => `<path class="mark" d="M${x.toFixed(1)} ${y.toFixed(1)}h${DASH}" stroke-width="${small ? 1.4 : 2}" ${levels[j][1] ? "" : 'stroke-dasharray="2 1.500"'} style="stroke:var(${levels[j][1] ? "--purple" : "--soft"});transition:opacity .25s"/>`).join("")}
<defs><radialGradient id="spark"><stop offset=".2" style="stop-color:var(--spark)" stop-opacity=".34"/><stop offset="1" style="stop-color:var(--spark)" stop-opacity="0"/></radialGradient></defs></svg>`;
    box.style.top = `${tall / 2}px`; marks = [...box.querySelectorAll(".mark")]; const tags = [...box.querySelectorAll(".tag")];
    cards = [...box.querySelectorAll(".card")].map((g, i) => ({ g, tag: i >= TOP ? tags[i - TOP] : null, halo: g.querySelector(".halo"), spin: [...g.querySelectorAll(".spin")], x: edge + 10, y: cy(i) })); shown = "";
  }
  const watch = new ResizeObserver(() => { const was = shown; draw(); if (was) paint(...JSON.parse(was)); }); draw(); watch.observe(stage);

  /* o는 채운 곳(0…TOP), tail은 빈 준위와 LUMO가 드러난 정도, drop은 전자 한 쌍이 들어온 정도 */
  function paint(o, tail, drop, alpha, rest) {
    box.style.opacity = alpha; if (alpha < 0.01) return; const key = JSON.stringify([+o.toFixed(3), +tail.toFixed(3), +drop.toFixed(3), alpha, rest]); if (key === shown) return; shown = key;
    const at = Math.min(TOP, Math.ceil(o - 1e-3)), i = Math.floor(o), e = levels[chosen[i]][0] + (levels[chosen[Math.min(TOP, i + 1)]][0] - levels[chosen[i]][0]) * smooth(o - i);
    marks.forEach((m, j) => { m.style.opacity = levels[j][1] ? (levels[j][0] <= e + 0.01 ? 1 : 0.13) : 0.13 + 0.87 * tail; });
    cards.forEach((c, j) => {
      const now = tail > 0 ? j === LU : j === at, on = j === LU ? tail : j < at ? 1 : j === at ? clamp(drop * 1.6) : 0; c.g.style.opacity = on * (now || rest ? 1 : 0.75); c.halo.style.opacity = now && !rest ? (j === LU ? tail : drop) : 0; if (c.tag) c.tag.style.opacity = on;
      c.spin.forEach((s, q) => { const d = j < at ? 1 : smooth(clamp((drop - 0.3 * q) / 0.7)); s.setAttribute("transform", `translate(${(c.x + 11 + 12 * q + 18 * (1 - d)).toFixed(1)} ${c.y.toFixed(1)})`); s.style.opacity = d; });
    });
  }
  return { paint, dispose() { watch.disconnect(); box.remove(); } };
}
