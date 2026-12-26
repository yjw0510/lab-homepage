/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/overview/overview.js by integration/port.mjs. Edit it there. */
/* 네 스케일의 개관. 네 장면(각 3초)을 live.js가 그리고, 하나의 시계로 차례로 돌린다. 앞 장면의 결과를 다음 장면으로 잇는 선과 길이 눈금을 같은 시계로 움직인다.
   mount(root, { base, dark, still, items: [{ name, href }] }) → { dispose } */
import { live } from "./live.js";
const SCENES = ["dft", "mlff", "md", "meso"];
const CLIP = 3, GAP = 2.75, LOOP = GAP * 4;                 // 장면의 길이, 장면이 시작하는 간격, 한 바퀴(초)
const SEND = [2.05, 2.95];                                  // 이어지는 선이 떠나고 닿는 때(장면이 시작한 뒤의 초)
const RANGE = [[0.1, 1], [1, 10], [1, 100], [10, 1000]];    // 방법마다 다루는 길이(nm)
const MARKS = ["0.1 nm", "1 nm", "10 nm", "100 nm", "1 µm"];
const RING = { x: 0.4986, y: 0.69, rx: 0.418, ry: 0.272 };  // 그림 안에서 눈금 고리의 자리(그림의 폭이 1)
const STRANDS = 5;
const INK = {
  light: { bg: "#f4efe6", ink: "#1b1b1b", soft: "#8d857a", line: "#bfb6a8", purple: "#745399", flow: ["#a93838", "#2f55a4", "#745399"] },
  dark: { bg: "#1b1b1b", ink: "#dbd9cf", soft: "#8b877d", line: "#45423e", purple: "#b79ad9", flow: ["#e2817c", "#8aa8e6", "#b79ad9"] },
};
const clamp = (x) => Math.min(1, Math.max(0, x)), smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const CSS = (c, dark) => `
.scales{container-type:inline-size;position:relative;background:${c.bg};color:${c.ink};word-break:keep-all}
.scales *{box-sizing:border-box}
.scales .in{position:relative;padding:20px 30px 18px}
.scales .row{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.scales a{position:relative;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:subgrid;grid-row:span 2;color:inherit;text-decoration:none;-webkit-tap-highlight-color:transparent}
.scales b{display:flex;align-items:center;justify-content:center;min-height:48px;font-size:21px;font-weight:700;letter-spacing:-.015em;line-height:1.25;text-align:center;text-wrap:balance;text-decoration:underline transparent 2px;text-underline-offset:6px;transition:text-decoration-color .2s}
.scales a:hover b{text-decoration-color:${c.purple}}
.scales a:focus-visible{outline:2px solid ${c.purple};outline-offset:-2px}
.scales .pic{position:relative;min-width:0;mix-blend-mode:${dark ? "lighten" : "darken"};aspect-ratio:1;margin:0 -6%;-webkit-mask-size:100% 100%;mask-size:100% 100%}
.scales .pic{transition:opacity .35s}.scales.on .pic{opacity:0}
.scales img{position:absolute;inset:0;width:100%;height:100%;display:block}
.scales canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;opacity:0;transition:opacity .35s}.scales.on canvas{opacity:1}
.scales .rule{height:100px}
.scales svg.over,.scales svg.under{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;overflow:visible}
.scales .row{position:relative}
.scales text{font-size:15px;font-weight:500;fill:${c.ink};font-family:inherit;font-variant-numeric:tabular-nums}
.scales button{position:absolute;right:20px;bottom:24px;width:44px;height:44px;border-radius:50%;border:1.5px solid ${c.purple};background:${c.bg};color:${c.purple};display:grid;place-items:center;padding:0;cursor:pointer}
.scales button:focus-visible{outline:2px solid ${c.purple};outline-offset:3px}
.scales button svg{width:16px;height:16px}
@container (max-width:760px){
  .scales .in{padding:4px 14px 10px}
  .scales .row{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:8px}
  .scales b{min-height:26px;font-size:16px;align-items:flex-end;padding:0 10px}
  .scales:lang(en) b{font-size:15px;letter-spacing:-.02em}
  .scales .pic{margin:-3% -3% -2%}
  .scales .rule{height:50px}
  .scales text{font-size:13px}
  .scales button{right:12px;bottom:12px}
}
@media(max-height:500px){@container (min-width:761px){.scales .in{padding:4px 30px 6px}.scales b{min-height:32px;font-size:18px}.scales .rule{height:64px}.scales button{bottom:10px}}}`;
const ICON = { pause: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2h3.6v14H4zM10.4 2H14v14h-3.6z" fill="currentColor"/></svg>', play: '<svg viewBox="0 0 18 18" aria-hidden="true"><path d="M4 1.6 16 9 4 16.4z" fill="currentColor"/></svg>' };

export function mount(root, { base = "", dark = false, still = false, items }) {
  const c = INK[dark ? "dark" : "light"], theme = dark ? "dark" : "light", korean = !/^en/.test(document.documentElement.lang);
  const cell = Math.max(140, (root.clientWidth || 1088) / ((root.clientWidth || 1088) > 760 ? 4 : 2)), size = cell * Math.min(devicePixelRatio || 1, 2) > 500 ? 720 : 480;
  const file = (k, kind) => `${base}${SCENES[k]}-${theme}-${size}.${kind}`;
  const box = document.createElement("div"); box.className = "scales";
  box.innerHTML = `<style>${CSS(c, dark)}</style><div class="in"><svg class="under" aria-hidden="true"></svg><canvas aria-hidden="true"></canvas><div class="row">${items.map((it, k) => `<a><b></b><span class="pic" style="display:block;-webkit-mask-image:url(${base}${SCENES[k]}-mask.webp);mask-image:url(${base}${SCENES[k]}-mask.webp)"><img alt="" width="${size}" height="${size}" decoding="async" src="${file(k, "avif")}"></span></a>`).join("")}</div><div class="rule"></div><svg class="over" aria-hidden="true"></svg>${still ? "" : '<button type="button"></button>'}</div>`;
  root.append(box);
  const inner = box.querySelector(".in"), svg = box.querySelector("svg.over"), floor = box.querySelector("svg.under"), links = [...box.querySelectorAll("a")], pics = links.map((a) => a.querySelector(".pic")), canvas = box.querySelector("canvas"), button = box.querySelector("button"), rule = box.querySelector(".rule");
  links.forEach((a, k) => { a.href = items[k].href; a.querySelector("b").textContent = items[k].name; });

  /* 선과 눈금: 놓인 자리를 재어 그린다 */
  let flows = [], cones = [], band, X, axisY = 0, wide = true, W = 0;
  const el = (tag, at, into = svg) => { const e = document.createElementNS("http://www.w3.org/2000/svg", tag); for (const k in at) e.setAttribute(k, at[k]); into.append(e); return e; };
  function layout() {
    const o = inner.getBoundingClientRect(); if (!o.width || o.width === W) return; W = o.width; wide = box.clientWidth > 760; svg.replaceChildren(); floor.replaceChildren(); flows = []; cones = [];
    const at = pics.map((p) => { const r = p.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width }; }), rr = rule.getBoundingClientRect();
    const left = rr.left - o.left + (wide ? 24 : 22), right = rr.right - o.left - (wide ? 88 : 80); axisY = rr.bottom - o.top - (wide ? 40 : 29);
    X = (nm) => left + (right - left) * (Math.log10(nm) + 1) / 4;
    /* 장면의 원판에서 그 방법이 다루는 길이 범위로 내려가는 선 */
    if (wide) at.forEach((p, k) => {
      cones.push([-1, 1].map((s, j) => {
        const f = 0.72, x0 = p.x + (RING.x + s * f * (RING.rx + 0.022)) * p.w, y0 = p.y + (RING.y + 0.014 + Math.sqrt(1 - f * f) * (RING.ry + 0.016)) * p.w, x1 = X(RANGE[k][j]), y1 = axisY - 13;
        return el("path", { d: `M${x0} ${y0}L${x1} ${y1}`, fill: "none", stroke: c.line, "stroke-width": 1.1 }, floor);
      }));
    });
    /* 눈금 */
    const g = el("g", { stroke: c.ink, "stroke-linecap": "butt" }, floor); el("path", { d: `M${X(0.1)} ${axisY}H${X(1000)}`, "stroke-width": 1.2 }, g);
    for (let d = -1; d < 3; d++) for (let m = 2; m < 10; m++) { const x = X(m * 10 ** d); el("path", { d: `M${x} ${axisY}v${m === 5 ? -8 : -5.5}`, "stroke-width": 0.8, stroke: c.soft }, g); }
    MARKS.forEach((s, k) => { const x = X(10 ** (k - 1)); el("path", { d: `M${x} ${axisY + 0.6}v-12`, "stroke-width": 1.8 }, g); if (k % 2 && X(10) - X(1) < 52) return; el("text", { x, y: axisY + (wide ? 24 : 20), "text-anchor": "middle" }, floor).textContent = s; });
    band = el("path", { fill: "none", stroke: c.purple, "stroke-width": wide ? 5 : 4.5, "stroke-linecap": "round" }, floor);
    /* 앞 장면의 고리에서 다음 장면의 물체로 이어지는 선 */
    for (let k = 0; k < 3; k++) {
      const a = at[k], b = at[k + 1], down = b.y > a.y + 10, set = [];
      for (let i = 0; i < STRANDS; i++) {
        const u = i / (STRANDS - 1) - 0.5, f = (down ? 146 + 40 * u : -20 + 34 * u) * Math.PI / 180, x0 = a.x + (RING.x + RING.rx * Math.cos(f)) * a.w, y0 = a.y + (RING.y + RING.ry * Math.sin(f)) * a.w;
        let d;
        if (down) {                                         // 두 줄로 놓인 화면: 두 칸 사이로 내려가 다음 장면의 오른쪽으로 들어간다
          const g = W / 2 - 18 * u, e = x0 - g, n1 = b.y + 2, x1 = b.x + (0.80 - 0.025 * Math.cos(u * 3)) * b.w, y1 = b.y + (0.30 - 0.12 * u) * b.w;
          d = `M${x0} ${y0}C${x0 - 0.6 * e} ${y0 + 0.05 * e} ${g} ${y0 + 0.4 * e} ${g} ${y0 + 1.1 * e}V${n1}C${g} ${n1 + 0.75 * (y1 - n1)} ${g - 0.4 * (g - x1)} ${y1} ${x1} ${y1}`;
        } else {
          const x1 = b.x + (0.20 - 0.025 * Math.cos(u * 3)) * b.w, y1 = b.y + (0.325 + 0.10 * u) * b.w, h = (x1 - x0) * 0.62; d = `M${x0} ${y0}C${x0 + h} ${y0 - 0.02 * a.w} ${x1 - h} ${y1} ${x1} ${y1}`;
        }
        const rail = el("path", { d, fill: "none", stroke: c.flow[k], "stroke-width": 1.1, opacity: 0.34 }), run = el("path", { d, fill: "none", stroke: c.flow[k], "stroke-width": wide ? 1.9 : 1.6, "stroke-linecap": "round", opacity: 0 }), L = rail.getTotalLength();
        const tip = el("path", { d: "M-5.5 -2.7 1.5 0-5.5 2.7-4 0z", fill: c.flow[k], opacity: 0 }); set.push({ rail, run, tip, L, lag: Math.abs(u) * 0.34 });
      }
      flows.push(set);
    }
    seat(); draw(t);
  }
  /* 장면마다 그릴 자리와, 옆 칸을 넘지 않는 범위 */
  let stage = null; const seat = () => { if (!stage) return; const o = inner.getBoundingClientRect(); stage.place(pics.map((p, k) => { const r = p.getBoundingClientRect(), a = links[k].getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, left: Math.max(0, a.left - o.left), right: Math.min(o.width, a.right - o.left) }; }), o.width, o.height); SCENES.forEach((_, k) => paint(k)); };
  const paint = (k) => stage?.draw(k, still ? CLIP : local(t, k));
  /* t초의 모습 */
  const local = (t, k) => ((t - GAP * k) % LOOP + LOOP) % LOOP;
  function draw(t) {
    if (!band) return; const now = Math.floor(t / GAP) % 4, u = still ? 1 : smooth((t - now * GAP) / 0.7), prev = (now + 3) % 4;
    const lerp = (j) => { const a = Math.log10(RANGE[prev][j]), b = Math.log10(RANGE[now][j]); return X(10 ** (a + (b - a) * u)); };
    band.setAttribute("d", still ? "" : `M${lerp(0) + 2.5} ${axisY}H${lerp(1) - 2.5}`);
    cones.forEach((pair, k) => { const v = still ? 0 : k === now ? u : k === prev ? 1 - u : 0; pair.forEach((p) => { p.setAttribute("stroke", v > 0.5 ? c.purple : c.line); p.setAttribute("stroke-width", 1.1 + 0.7 * v); }); });
    flows.forEach((set, k) => set.forEach(({ run, tip, L, lag }) => {
      const p = still ? -1 : (local(t, k) - SEND[0]) / (SEND[1] - SEND[0]), q = clamp((p * 1.34 - lag)), head = smooth(q * 1.5) * L, tail = smooth(q * 2.2 - 1.2) * L, on = q > 0 && q < 1;
      run.setAttribute("opacity", on ? 1 : 0); tip.setAttribute("opacity", on ? 1 : 0); if (!on) return;
      run.setAttribute("stroke-dasharray", `0 ${tail} ${Math.max(0.01, head - tail - 4)} ${L * 2}`); const a = run.getPointAtLength(Math.max(0, head - 1.5)), b = run.getPointAtLength(head); tip.setAttribute("transform", `translate(${b.x} ${b.y}) rotate(${Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI})`);
    }));
  }
  const resize = new ResizeObserver(layout); resize.observe(inner);
  let t = 0, dead = false, raf = 0;
  /* 그리지 못하는 기기에서는 정지 그림이 남는다 */
  live(canvas, { base, dark }).then((made) => { if (dead) return made.dispose(); stage = made; seat(); box.classList.add("on"); }, (e) => console.error(e));
  if (still) { layout(); return { dispose() { dead = true; stage?.dispose(); resize.disconnect(); box.remove(); } }; }

  /* 시계 하나로 장면과 선, 눈금을 함께 돌린다. 움직이는 장면만 다시 그리고, 멈춘 장면은 그려 둔 그대로 둔다 */
  let want = true, seen = false, going = false, before = 0;
  const label = () => { button.innerHTML = want ? ICON.pause : ICON.play; button.ariaLabel = korean ? (want ? "멈춤" : "재생") : want ? "Pause" : "Play"; };
  function tick(now) {
    raf = 0; if (!going) return; const dt = clamp((now - before) / 100) / 10; before = now; const was = t; t = (t + dt) % LOOP;
    SCENES.forEach((_, k) => { if (local(t, k) < CLIP || local(was, k) < CLIP) paint(k); }); draw(t); raf = requestAnimationFrame(tick);
  }
  function sync() { const run = want && seen && !document.hidden && !dead; if (run === going) return; going = run; if (run) { before = performance.now(); raf ||= requestAnimationFrame(tick); } }
  const watch = new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.25 }); watch.observe(inner);
  const click = () => { want = !want; label(); sync(); }; button.addEventListener("click", click); document.addEventListener("visibilitychange", sync); label(); layout();
  return {
    dispose() { dead = true; sync(); cancelAnimationFrame(raf); watch.disconnect(); resize.disconnect(); document.removeEventListener("visibilitychange", sync); stage?.dispose(); box.remove(); },
    /* 확인용: t초의 모습으로 세운다 */
seek(s) { want = false; label(); sync(); t = s; SCENES.forEach((_, k) => paint(k)); draw(t); }, get ready() { return !!stage; },
    get time() { return t; },
  };
}
