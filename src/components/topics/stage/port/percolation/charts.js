/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/charts.js by integration/port-topics.mjs. Edit it there. */
import { i, math, name, sub } from "../math.js";
import { thresholds } from "./shapes.js";

export const sigma = [0.36, 0.47, 0.8];
const L = math(i("L")),
  n = math(i("n")),
  s = math(i("σ")),
  threshold = math(sub(i("φ"), i("c")));
const X = x => 0.16 + 0.68 * x;
const curve = (fn, x = X) => Array.from({ length: 33 }, (_, i) => [x(i / 32), fn(i / 32)]);
const inv = u => 0.88 / (1 + 2 * u);
export function charts(ctx, films) {
  const graph = ctx.canvas.parentElement.querySelector(".graph");
  const { a: green, b: slate, ink } = ctx.colors;
  const panel = graph.parentElement;
  let key = "", width = 0, height = 0, scene = -1;
  function plot(id, build, opacity = 1) {
    if (panel && !ctx.small) panel.style.visibility = opacity || scene === 2 ? "" : "hidden";
    graph.style.opacity = String(opacity);
    if (!opacity) {
      key = "";
      return;
    }
    const now = id + "-" + ctx.W + "-" + ctx.H;
    if (key === now) return false;
    key = now;
    ctx.chart.draw(build());
    return true;
  }
  const hide = () => plot("", null, 0);
  function conductivity(seen, opacity = 1) {
    if (!seen) return hide();
    plot(
      "s" + seen,
      () => ({
        x: L,
        y: s,
        lines:
          seen > 1 ? [{ d: sigma.slice(0, seen).map((y, i) => [X(i / 2), y]), color: slate, width: 2.8 }] : [],
        dots: sigma.slice(0, seen).map((y, i) => ({ x: X(i / 2), y, color: green })),
      }),
      opacity,
    );
  }
  const shortCount=films[0].road.doors.length, longCount=films[2].road.doors.length;
  function contacts(a, b) {
    if (!a) return hide();
    plot("n" + a + "-" + b, () => ({
      x: L,
      y: n,
      lines: b === longCount ? [{ d: curve(inv), color: slate, width: 2.7 }] : [],
      dots: [
        { x: X(0), y: (a * inv(0)) / shortCount, color: green },
        ...(b ? [{ x: X(1), y: (b * inv(1)) / longCount, color: green }] : []),
      ],
    }));
  }
  function marks(ticks) {
    if (!ticks.length) return hide();
    const mark = ctx.small ? .26 : .84;
    const changed = plot("t" + ticks.join("-"), () => ({
      lines: ticks.map((x, i) => ({
        d: [
          [x, 0],
          [x, mark],
        ],
        color: i === ticks.length - 1 ? green : slate,
        width: 3,
      })),
      dots: ticks.map((x,i)=>({x,y:mark,color:i===ticks.length-1?green:slate})),
    }));
    // 슬라이더 위의 기억점이다. 세로축에 나타낼 양이 없다.
    if(changed) graph.querySelector?.(".plot path")?.setAttribute("display","none");
  }
  // 길이가 같으면 두 점의 가로 좌표도 같다. 높이에는 004의 여섯 점만 쓴다.
  function shapes(seen, level, alpha) {
    if (!seen || !alpha) return hide();
    const small = graph.clientHeight < 160;
    const height = v => small ? (v - .021) / .055 : v / .08;
    const pos = k => .10 + .26 * k;
    const redraw = plot("shape" + seen + "-" + Math.round(level * 3000), () => {
      const lines = [], dots = [];
      if (height(level) > 0) {
        const y = height(level);
        lines.push({ d: [[0, y], [.67, y]], color: ink, width: 1.55, dash: "4 5" });
      }
      thresholds.forEach((values, index) => {
        const color = index ? green : slate;
        const d = values.slice(0, seen).map((v, j) => [pos(j), height(v)]);
        // 모바일에서는 두 이름을 세로로 벌리고 작은 점을 써서 모든 쌍을 구별한다.
        const y = small ? (index ? .09 : .65) : height(values[2]) + (index ? -.15 : -.06);
        lines.push({ d, color, width: 2.9, name: math(name(index ? "Tetrapod" : "Rod")), at: [1.01, y] });
        for (const [x, y] of d) dots.push({ x, y, color });
      });
      return { x: L, y: threshold, lines, dots };
    }, alpha);
    if (small && redraw) for (const dot of graph.querySelectorAll?.(".plot circle") || []) {
      dot.setAttribute("r", "4.6");
      dot.setAttribute("stroke-width", "1.4");
    }
  }

  // 양쪽이 이미 이어진 세 박막의 비교. 경로에 남은 접촉 수를 가로축에 쓴다.
  // 전도도와 접촉 수에 정확한 반비례 관계를 가정하지 않는다.
  function transport(seen, alpha) {
    if (!seen || !alpha) return hide();
    plot("transfer" + seen, () => {
      const count = films.map(f => f.road.doors.length);
      const dots = count.slice(0, seen).map((v, j) => ({
        x: .16 + .68 * (v - count[2]) / (count[0] - count[2]),
        y: sigma[j],
        color: j === seen - 1 ? green : slate,
      }));
      const last = dots.at(-1);
      const lines = [
        { d: [[last.x, 0], [last.x, last.y], [0, last.y]], color: green, width: 1.7, dash: "4 5" },
      ];
      return { x: n, y: s, dots, lines };
    }, alpha);
  }
  return {
    hide,
    conductivity,
    contacts,
    marks,
    shapes,
    transport,
    get width() { return width; },
    get height() { return height; },
    reset(at) {
      scene = at;
      // 손잡이가 있는 장면에서는 막대가 그래프의 가로축이다.
      graph.classList?.toggle("own", at !== 2);
      if (panel) {
        panel.style.width = ctx.small || at === 3 ? "" : "clamp(252px,25cqw,392px)";
        graph.style.height = !ctx.small && at === 2 ? "70px" : "";
        panel.style.visibility = "";
        width = panel.offsetWidth;
        height = panel.offsetHeight;
      }
      key = "";
    },
  };
}
