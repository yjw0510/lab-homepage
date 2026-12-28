/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/stage.js by integration/port-topics.mjs. Edit it there. */
/* 주제 설명의 틀. 장면은 화면 전체를 채우고 글은 그 위에 놓인다. 쓰는 법은 틀.md에 있다 */
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, x) => a + (b - a) * x, smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const WORD = { ko: { play: "재생", pause: "멈춤" }, en: { play: "Play", pause: "Pause" } };
const ICON = { play: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.2v13.6L16.5 10z" fill="currentColor"/></svg>', pause: '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M5 3.5h3.4v13H5zM11.6 3.5H15v13h-3.4z" fill="currentColor"/></svg>' };
const FADE = 0.9;

export async function mount(root, { scene: def, text, base = "", lang = "ko", dark = false, cover = null, still = matchMedia("(prefers-reduced-motion: reduce)").matches }) {
  const word = WORD[lang] ?? WORD.ko, el = document.createElement("div"); el.className = "tstage"; el.lang = lang;
  /* 바탕은 칠하지 않는다. ground는 뒤에 비치는 페이지의 바탕색이다 */
  const tint = { ground: dark ? "#1b1b1b" : "#f4efe6", ink: dark ? "#dbd9cf" : "#1a1a1a", ...(dark ? def.dark : def.light) };
  for (const [k, v] of Object.entries(tint)) el.style.setProperty(`--${k}`, v);
  el.innerHTML = `<canvas class="view" aria-hidden="true"></canvas>${cover ? `<img class="cover" alt="" src="${cover}">` : ""}
<div class="box" aria-hidden="true"></div><div class="say" aria-live="polite">${text.scenes.map((s) => `<section><h2>${s.title}</h2><p>${s.text.replace(/\)(?=[가-힣])/g, ")\u2060")}</p>${s.math ? `<div class="eq">${s.math}</div>` : ""}</section>`).join("")}</div>
<div class="panel"><div class="graph" aria-hidden="true"><svg class="plot"></svg><div class="axis"></div></div><div class="hand"><label>${text.hand?.symbol ?? text.hand?.label ?? ""}</label><input type="range" min="0" max="1" step="0.001" aria-label="${text.hand?.label ?? ""}"></div></div>
<div class="tabs"><button type="button" class="play" aria-label="${still ? word.play : word.pause}">${still ? ICON.play : ICON.pause}</button><div class="track">${text.scenes.map((s, i) => `<button type="button" aria-label="${s.title}" style="flex-grow:${def.seconds[i]}"></button>`).join("")}<i class="head"></i></div></div>`;
  /* 식 아래에 달린 작은 이름표를 떼고, 이름표의 색을 항에 옮긴다. 항의 뜻은 글에서 같은 색의 낱말이 말한다 */
  for (const m of [...el.querySelectorAll(".eq munder")]) { const tag = m.lastElementChild; if (tag?.localName !== "mtext" || !tag.classList.contains("ko")) continue; const term = m.firstElementChild.firstElementChild; term.style.color = tag.style.color; m.replaceWith(term); }
  root.append(el);
  const $ = (q) => el.querySelector(q), canvas = $("canvas"), plot = $(".plot"), graph = $(".graph"), axis = $(".axis"), panel = $(".panel"), hand = $(".hand"), slider = $("input"), play = $(".play"), tabs = [...el.querySelectorAll(".tabs button")].slice(1), pages = [...el.querySelectorAll(".say section")], img = $(".cover");
  const N = text.scenes.length, seconds = def.seconds, h = def.hand ?? null;

  /* 진행 막대. 선은 장면마다 끊기고, 동그라미가 지금의 자리이다 */
  const track = $(".track"), head = $(".head"); let boxes = [];
  const measure = () => { boxes = tabs.map((b) => [b.offsetLeft, b.offsetWidth]); };
  const ctx = { canvas, lang, still, base, dark, colors: tint, clamp, lerp, smooth, W: 0, H: 0, dpr: 1, small: false, room: { x: 0, y: 0, w: 0, h: 0 }, texts: [],
    json: async (f) => (await fetch(base + f)).json(), bytes: async (f) => (await fetch(base + f)).arrayBuffer(),
    /* 2D: 매 프레임 투명하게 지운 뒤 CSS 화소 단위로 그린다 */
    get g() { return (ctx._g ??= canvas.getContext("2d")); },
    /* Three.js: { T, renderer, scene, camera, orbit }. 원하는 때에 한 번 부른다 */
    three: async ({ fov = 28, orbit = false } = {}) => { const T = await import("three"), renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.setClearColor(0, 0); renderer.toneMapping = T.NoToneMapping; const scene = new T.Scene(), camera = new T.PerspectiveCamera(fov, 1, 0.1, 500); ctx._gl = { T, renderer, scene, camera, orbit: null }; if (orbit) { const { OrbitControls } = await import("three/addons/controls/OrbitControls.js"); const o = (ctx._gl.orbit = new OrbitControls(camera, canvas)); o.enableZoom = o.enablePan = false; canvas.style.touchAction = "pan-y"; } return ctx._gl; },
    /* 그래프. 축과 표시의 이름은 변수나 식, 영어로만 쓴다(한글이 든 이름은 그리지 않는다). 이름은 math.js로 만든 식의 문자열이다.
       x, y: 축의 이름. lines: [{ d: [[x,y],…], color, width?, dash?, name?, at? }], dots: [{ x, y, color }], marks: [{ x, name?, color? }]. 좌표는 0…1이고, 슬라이더가 있는 장면에서는 슬라이더의 줄이 가로축이다. 가로축이 슬라이더와 다른 양이면 own: true를 넣어 축을 따로 그린다 */
    chart: { draw: ({ lines = [], dots = [], marks = [], x = "", y = "", own = !h?.scenes.includes(at) }) => { if (graph.classList.contains("own") !== own) graph.classList.toggle("own", own); if (!panel.classList.contains("filled") && (dots.length || lines.some((l) => l.d.length > 1))) panel.classList.add("filled"); const { width: w, height: b } = plot.getBoundingClientRect(); if (!w) return; const U = 38, D = own ? 38 : 0, X = (v) => (15 + v * (w - 30)).toFixed(1), Y = (v) => (U + (1 - v) * (b - U - D)).toFixed(1), ok = (t) => t && !/[가-힣]/.test(t);
      plot.innerHTML = `<path d="M15 ${U - 8}V${b - D}${own ? `H${w - 15}` : ""}" fill="none" stroke="currentColor" stroke-width="1.8"/>` + marks.map((m) => `<path d="M${X(m.x)} ${U}V${b - D}" stroke="${m.color ?? "currentColor"}" stroke-width="1.8" stroke-dasharray="6 5"/>`).join("") + lines.map((l) => `<path d="M${l.d.map((p) => `${X(p[0])} ${Y(p[1])}`).join("L")}" fill="none" stroke="${l.color}" stroke-width="${l.width ?? 3.5}" stroke-linejoin="round" stroke-linecap="round"${l.dash ? ` stroke-dasharray="${l.dash}"` : ""}/>`).join("") + dots.map((p) => `<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="8" fill="${p.color}" stroke="${tint.ground}" stroke-width="2.5"/>`).join("");
      const put = (t, c, css) => (ok(t) ? `<span style="color:${c ?? "inherit"};${css}">${t}</span>` : ""), names = put(y, 0, "left:0;top:0") + (own ? put(x, 0, "right:15px;bottom:0") : "") + marks.map((m) => put(m.name, m.color, `left:${X(m.x)}px;top:2px;translate:-50%`)).join("") + lines.map((l) => { const [u, v] = l.at ?? l.d.at(-1); return put(l.name, l.color, `left:${X(u)}px;top:${Y(v)}px;translate:-100% -110%`); }).join("");
      if (names !== ctx._names) axis.innerHTML = ctx._names = names; } } };

  /* 휴대폰에서 그래프가 차지하는 높이. 손잡이 위의 표시 하나처럼 낮은 그래프는 def.low = { 장면: 높이 }로 줄여, 남는 자리를 그림에 돌린다 */
  const plotted = (i) => def.low?.[i] ?? 130;
  let at = 0, prev = 0, t = 0, total = 0, auto = !still, playing = !still, touched = false, knob = h ? clamp((h.value - h.min) / (h.max - h.min)) : 0, gone = false, view = null, seen = true, frozen = false;
  const value = () => (h ? lerp(h.min, h.max, knob) : 0);
  const showKnob = () => { if (!h) return; slider.value = knob; if (h.format) slider.setAttribute("aria-valuetext", h.format(value(), lang)); };
  let spare = 0;
  function face() {
    const handed = h?.scenes.includes(at), charted = def.chart?.includes(at), shelf = (charted ? plotted(at) : 0) + (handed ? 68 : 0); give();
    /* 휴대폰에서 그림의 자리가 줄어들 때는 앞 그림이 비켜난 다음에 글을 낸다. 글이 켜지기 전에 정해야 그 장면부터 늦어진다 */
    const left = -copy - shelf; if (ctx.small && left !== spare) { el.classList.toggle("late", left < spare - 8); spare = left; }
    pages.forEach((p, i) => p.classList.toggle("on", i === at)); tabs.forEach((b, i) => { b.classList.toggle("on", i === at); b.ariaCurrent = i === at ? "step" : null; });
    panel.classList.toggle("on", !!(charted || handed)); panel.classList.toggle("filled", !!handed); hand.classList.toggle("on", !!handed); graph.style.display = charted ? "" : "none"; ctx._names = null;
    el.style.setProperty("--panel", `${shelf}px`); el.style.setProperty("--handroom", handed ? "68px" : "0px"); play.innerHTML = playing ? ICON.pause : ICON.play; play.ariaLabel = playing ? word.pause : word.play; $(".say").ariaLive = auto ? "off" : "polite"; layout();
  }
  let moved = -99; function go(i, by = "hand") { prev = at; at = (i + N) % N; t = 0; if (by === "hand") auto = false; else touched = false; if (still) t = seconds[at]; face(); view?.enter?.(at, prev); }
  /* 글이 덮지 않는 자리. 장면의 주인공은 이 안에 둔다 */
  function layout() { const { W, H, small } = ctx, p = panel.classList.contains("on"); const top = clamp(12 + (H - 600) * 0.355, 12, 56); ctx.room = small ? { x: 12, y: top, w: W - 24, h: H - copy - top - (p ? parseFloat(el.style.getPropertyValue("--panel")) + 6 : 10) } : { x: 28, y: 14, w: W - 56 - (p && def.chart?.includes(at) ? panel.offsetWidth - 12 : 0), h: H - deck - 24 }; }
  /* 휴대폰에서는 글을 막대 바로 위에 붙이고, 장면마다 제 글의 높이만 쓴다. 남는 높이는 모두 그림의 자리이다 */
  /* 휴대폰에서 글이 자리보다 길면 글자를 13px까지 줄여 맞춘다 */
  let copy = 0, deck = 0; const give = () => { copy = ctx.small ? Math.min(ctx.H * 0.6, pages[at].offsetHeight + 72) : 0; el.style.setProperty("--copy", ctx.small ? `${copy}px` : ""); };
  const fit = () => { const tall = () => Math.max(...pages.map((p) => p.offsetHeight)) + 72, letter = (f) => el.style.setProperty("--letter", f ? `${f}px` : ""); letter(ctx.small ? 17 : 0); if (ctx.small) for (let f = 16.5; f >= 13 && tall() > ctx.H * 0.59; f -= 0.5) letter(f);
    /* 넓은 화면의 글상자는 화면 아래에 붙는다. 가장 긴 글도 높이의 3분의 1 안에 들게 글자를 15px까지 줄인다 */
    else { const rows = () => Math.ceil(Math.max(...pages.map((p) => { const [h, body, eq] = p.children; return h.offsetHeight + Math.max(body.offsetHeight, eq?.offsetHeight ?? 0); })) + 62); for (let f = Math.floor(parseFloat(getComputedStyle(pages[0].querySelector("p")).fontSize) * 2) / 2; f >= 15 && rows() > ctx.H * 0.33; f -= 0.5) letter(f); deck = rows(); }
    el.style.setProperty("--deck", `${deck}px`);
    give();
    /* 장면마다 글이 놓이는 자리. 그림이 글 밑에 깔리지 않게 장면이 읽어 쓴다 */
    const say = $(".say"); ctx.texts = pages.map((p) => (ctx.small ? { x: say.offsetLeft, y: say.offsetTop + p.offsetTop, w: p.offsetWidth, h: p.offsetHeight } : { x: 0, y: ctx.H - deck, w: ctx.W, h: deck })); };
  function size() { const { width, height } = el.getBoundingClientRect(); if (!width || !height) return; ctx.W = width; ctx.H = height; ctx.small = width <= 900; ctx.dpr = Math.min(devicePixelRatio, 2); fit(); layout(); measure(); if (ctx._gl) { ctx._gl.renderer.setPixelRatio(ctx.dpr); ctx._gl.renderer.setSize(width, height, false); ctx._gl.camera.aspect = width / height; ctx._gl.camera.updateProjectionMatrix(); } else { canvas.width = width * ctx.dpr; canvas.height = height * ctx.dpr; } view?.resize?.(); if (view && (!playing || frozen)) step(0); }
  function step(dt, draw = true) {
    if (!view) return;
    if (h && !touched && h.scenes.includes(at) && !frozen) { const u = clamp(t / seconds[at]); knob = h.sweep ? h.sweep(u, at) : 0.5 - 0.5 * Math.cos(u * 2 * Math.PI); showKnob(); }
    if (ctx._g) { ctx._g.setTransform(ctx.dpr, 0, 0, ctx.dpr, 0, 0); ctx._g.globalAlpha = 1; ctx._g.clearRect(0, 0, ctx.W, ctx.H); }
    view.frame({ at, prev, u: clamp(t / seconds[at]), t, total, dt, mix: still ? 1 : smooth(t / FADE), knob, value: value(), touched }); if (!draw) return; if (ctx._gl) ctx._gl.renderer.render(ctx._gl.scene, ctx._gl.camera);
    /* 글은 표지의 그림이 글자리를 비울 때 나온다. 휴대폰에서는 그때가 다르므로 phone에 따로 적는다. 되돌아올 때마다 표지의 그림에서 다시 시작하는 장면은 replay를 켠다 */
    const quiet = !still && at === 0 && (def.cover?.replay ? t : total) < ((ctx.small && def.cover?.phone) || (def.cover?.text ?? 0)); if (el.classList.contains("quiet") !== quiet) el.classList.toggle("quiet", quiet);
    if (img) { const o = still ? 0 : at ? 0 : 1 - smooth((total - (def.cover?.hold ?? 1)) / (def.cover?.fade ?? 1.1)); if (img.style.opacity !== String(o)) img.style.opacity = o; const z = def.cover?.zoom; if (z && !still) { const hold = def.cover.hold ?? 1, k = clamp((total - hold * 0.35) / (hold * 0.65 + (def.cover.fade ?? 1.1))); img.style.transformOrigin = `${z[0]}% ${z[1]}%`; img.style.transform = `scale(${1 + (z[2] - 1) * k * k * k})`; canvas.style.opacity = o ? 1 - o : ""; } if (!o && !img.hidden) img.hidden = true; }
  }
  /* 장면의 가운데로 옮긴다. lead초 앞에서부터 그리지 않고 따라가 상태를 맞춘 다음 한 번만 그린다 */
  function seek(i, u, lead = Infinity, d = 1 / 40) { const end = clamp(u, 0, 0.995) * seconds[i], back = i !== at || end < t; total = Math.max(total, 99); if (img) img.hidden = true; if (back) { const other = i !== at; prev = at = i; t = Math.max(0, end - lead); touched = false; if (other) face(); view?.enter?.(at, prev); } while (t + d < end) { t += d; total += d; step(d, false); } const rest = Math.max(0, end - t); t = end; total += rest; step(rest); }
  function tick(dt) { t += dt; total += dt; if (t >= seconds[at]) { if (auto && total - moved > 8) go(at + 1, "clock"); else if (!def.endless?.includes(at)) t = Math.max(FADE, t - seconds[at] + FADE); } step(dt); }
  /* 막대를 누르거나 끌면 그 순간으로 간다. 장면의 시작 가까이에서는 시작점에 달라붙는다 */
  let drag = null, want = null; const place = (e) => { const x = e.clientX - track.getBoundingClientRect().left, near = boxes.findIndex(([l]) => Math.abs(x - l) <= 11); if (near >= 0) return [near, 0]; const i = Math.max(0, boxes.findLastIndex(([l]) => x >= l)); return [i, clamp((x - boxes[i][0]) / boxes[i][1])]; };
  const drop = () => { if (drag === null) return; playing = drag; if (playing) auto = true; moved = -99; drag = null; track.classList.remove("held"); if (want) { seek(...want, 1, 1 / 20); want = null; } };
  track.addEventListener("pointerdown", (e) => { if (still || e.button) return; e.preventDefault(); track.setPointerCapture(e.pointerId); drag = playing; want = place(e); track.classList.add("held"); });
  track.addEventListener("pointermove", (e) => { if (drag !== null) want = place(e); }); track.addEventListener("pointerup", drop); track.addEventListener("pointercancel", drop);
  let last = performance.now(); function loop(now) { if (gone) return; requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (want) { seek(...want, 0, 1); want = null; } else if (seen && playing && !frozen && drag === null) tick(dt); if (!boxes[at]) return; const u = clamp(t / seconds[at]); head.style.transform = `translate(${(boxes[at][0] + u * boxes[at][1]).toFixed(1)}px,-50%)`; }
  tabs.forEach((b, i) => b.addEventListener("click", (e) => { if (e.detail && !still) return; playing = auto = !still; moved = -99; go(i, "tab"); if (still) step(0); }));
  play.addEventListener("click", () => { playing = !playing; if (playing) auto = true; face(); });
  /* 손잡이를 만지는 동안은 그 장면에 머물고, 손을 뗀 지 8초가 지나면 장면이 끝날 때 다음으로 넘어간다 */
  slider.addEventListener("input", () => { touched = true; moved = total; knob = +slider.value; showKnob(); if (!playing) step(0); });
  const eye = new IntersectionObserver(([e]) => { seen = e.isIntersecting; }), ruler = new ResizeObserver(size), hide = () => { seen = !document.hidden; }; document.addEventListener("visibilitychange", hide);
  { const { width, height } = el.getBoundingClientRect(); Object.assign(ctx, { W: width, H: height, small: width <= 900, dpr: Math.min(devicePixelRatio, 2) }); fit(); measure(); }
  view = await def.setup(ctx); face(); size(); showKnob(); view.enter?.(at, at); if (still) t = seconds[at]; step(0); eye.observe(el); ruler.observe(el); document.fonts?.ready.then(() => gone || size()); requestAnimationFrame(loop);
  const api = (el.stage = { N, el, seconds, go, seek, get state() { return { at, t, auto, playing, knob }; }, stop() { playing = auto = false; face(); }, play() { playing = auto = true; face(); },
    /* 촬영용: 장면 i의 진행 u(0…1)까지 정해진 걸음으로 계산하고 멈춘다 */
    hold(i, u, k = null) { frozen = false; playing = true; auto = false; if (img) img.hidden = true; total = 99; go(i); if (k !== null) { touched = true; knob = k; showKnob(); } const end = u * seconds[i], d = 1 / 40; while (t + d < end) { t += d; total += d; step(d); } frozen = true; step(0); },
    /* 동영상 촬영용: hold로 멈춘 자리에서 d초만큼 나아가 한 프레임을 그린다 */
    roll(d) { frozen = false; t += d; total += d; step(d); frozen = true; },
    dispose() { gone = true; eye.disconnect(); ruler.disconnect(); document.removeEventListener("visibilitychange", hide); view?.dispose?.(); if (ctx._gl) { ctx._gl.orbit?.dispose(); ctx._gl.renderer.dispose(); ctx._gl.renderer.forceContextLoss(); } el.remove(); } });
  return api;
}
