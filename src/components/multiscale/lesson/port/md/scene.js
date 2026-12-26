/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/md/scene.js by integration/port.mjs. Edit it there. */
/* 전원자 분자동역학: 액체 속의 이온 하나와 둘레의 용매 분자. 자료는 shared/md/의 build.py → export.py → Blender 굽기(bake_open.py) → pack.py가 만든다 */
import * as T from "three";

/* 글과 식이 쓰는 색. 어두운 바탕에서는 page.css의 어두운 변수와 같은 밝기로 올린다.
   지형과 속도의 색은 kit.js의 SHADE를 쓴다. trace는 지형 위의 자취(얕은 곳, 깊은 곳)이다 */
const TONES = {
  light: { paper: "#f4efe6", purple: "#745399", blue: "#2f55a4", green: "#1b5e3c", red: "#a93838", carbon: "#3a3533", ink: "#595249", path: "#9a78c4", far: "#4a2b70", trace: ["#745399", "#ccb8eb"], rim: "#736b66", mute: 0.62, crowd: [0.42, 0.36] },
  dark: { paper: "#1b1b1b", purple: "#b79ad9", blue: "#8aa8e6", green: "#7fc3a0", red: "#e2817c", carbon: "#8f8478", ink: "#a6a398", path: "#876bb0", far: "#bd95ee", trace: ["#b79ad9", "#53347c"], rim: "#6b6661", mute: 0.66, crowd: [0.8, 0.42] },
};
/* 2단계의 시간표: 다섯 항이 차례로 시작하는 때와, 모두 더한 힘이 나오는 때. 견줄 것이 많은 비틀림과 반데르발스에 더 준다 */
const CUT = [0, 0.125, 0.275, 0.46, 0.64, 0.8], SUM = CUT[5], turnOfTerm = (x, i) => (x - CUT[i]) / (CUT[i + 1] - CUT[i]);
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255), mixc = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (x) => x * x * (3 - 2 * x), span = (p, a, b) => smooth(clamp((p - a) / (b - a)));
const V = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b, t = 1) => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t], mul: (a, t) => [a[0] * t, a[1] * t, a[2] * t], dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len: (a) => Math.hypot(a[0], a[1], a[2]), unit: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mid: (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t] };
const SUN = V.unit([-20, -12, 34]), FILL = V.unit([26, 10, 18]), glv = (a) => `vec3(${a.map((x) => x.toFixed(4)).join()})`;

/* 원자 하나에서 결합의 가운데까지를 돌려 만든 면. 공과 원기둥이 만나는 곳은 지수 합집합으로 매끄럽게 잇는다 */
function profile(r, rb, fine) {
  const K = 0.045, rows = [], f = (a, q) => { const s = Math.exp(-(Math.hypot(a, q) - r) / K), c = rb ? Math.exp(-((a > 0 ? q : Math.hypot(a, q)) - rb) / K) : 0; return -K * Math.log(s + c); };
  const nrm = (a, q) => { const e = 1e-3, x = f(a + e, q) - f(a - e, q), y = f(a, q + e) - f(a, Math.max(0, q - e)), l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
  const reach = r + 0.16, end = rb ? Math.atan2(rb, reach) : 0, count = fine || 9;
  for (let i = 0; i <= count; i++) { const th = Math.PI - (Math.PI - end) * i / count, ca = Math.cos(th), sa = Math.sin(th); let lo = 0.01, hi = r + 0.5; for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2; f(ca * m, sa * m) > 0 ? hi = m : lo = m; } const n = i === 0 ? [-1, 0] : !rb && i === count ? [1, 0] : nrm(ca * lo, sa * lo); rows.push([ca * lo, sa * lo, ...n, 0]); }
  if (rb) { const a = rows.at(-1)[0], q = rows.at(-1)[1]; for (let i = 1, m = fine ? 5 : 1; i <= m; i++) rows.push([a, q, 0, 1, i / m]); }
  return rows;
}
function lathe(rows, seg) {
  const a = [], b = [], idx = []; for (const [x, q, nx, nq, t] of rows) for (let j = 0; j <= seg; j++) { const w = j / seg * 2 * Math.PI; a.push(x, q, w); b.push(nx, nq, t); }
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < seg; j++) { const p = i * (seg + 1) + j, q = p + seg + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
  const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(a, 3)); g.setAttribute("shape", new T.Float32BufferAttribute(b, 3)); g.setIndex(idx); return g;
}
const buffer = (g, name, count, size) => { const at = new T.InstancedBufferAttribute(new Float32Array(count * size), size); at.setUsage(T.DynamicDrawUsage); g.setAttribute(name, at); return at; };
const FRAME = `mat3 frame(vec3 u){ vec3 e=normalize(cross(u,abs(u.z)<.8?vec3(0.,0.,1.):vec3(1.,0.,0.))); return mat3(e,cross(u,e),u); }`;

export default {
  loop: [4, 2],
  camera: { position: [15, 24.5, 38], target: [0, -3.4, 0], min: 16, max: 110 },
  /* 자리마다 머무는 시간(초): 1, 2, 3, 4, 되풀이(kit이 정한다), 5 */
  pace: { hold: [8.5, 14, 10, 10, undefined, 11],
    /* 재생 막대의 구간: [시작, 식의 몇째 항인지]. 3단계는 네 걸음이다 */
    parts: [[[0], [0.51, 0]], [[0, 0], [0.125, 1], [0.275, 2], [0.46, 3], [0.64, 4], [0.8]], [[0], [0.4], [0.6], [0.8]], [[0, 2], [0.48, 0]], undefined, [[0, 0], [0.7, 1]]] },
  views: [
    { fill: 0, far: 1, box: 1, zoom: 0.62, pot: 0, vel: 1, force: 0, ghost: 0, fade: 0, trail: 0, end: 0 },
    ({ auto }) => ({ fill: 1, far: 0, box: 0, zoom: 1, pot: 1, vel: 0, force: 1, ghost: 0, fade: 0, trail: auto ? 1 : 0.001, end: 0 }),
    ({ auto }) => ({ fill: 1, far: 0, box: 0, zoom: 1, pot: 1, vel: 1, force: 1, ghost: auto ? 0 : 1, fade: 0, trail: 1, end: 0 }),
    ({ k, auto }) => { const q = auto && k > 1; return { fill: 1, far: 0, box: 0, zoom: 1, pot: 1, vel: q ? 0 : 1, force: q ? 0 : 1, ghost: 0, fade: 0, trail: 1, end: 0 }; },
    { fill: 1, far: 0.6, box: 1, zoom: 0.62, pot: 0, vel: 0, force: 0, ghost: 0, fade: 1, trail: 1, end: 1 },
  ],

  async load(ctx) {
    const [meta, path, far] = await Promise.all([ctx.json("meta.json"), ctx.bytes("path.bin"), ctx.bytes("far.bin")]), last = meta.time.at(-1);
    return { n: meta.n, meta, path: new Uint16Array(path), far: new Uint16Array(far),
      curve: { at: meta.time.map((t) => t / last), ticks: [0, 5, 10, 15, 20, 25].map((t) => ({ at: t / last, label: String(t) })), range: [0, 6], series: [{ color: "#745399", values: meta.msd }] } };
  },

  async build(ctx, { meta, path, far }) {
    const { world, camera, glsl, dark, still } = ctx, C = { ...ctx.shade, ...TONES[dark ? "dark" : "light"] }, [PURPLE, BLUE, TEAL, GREEN, RED] = [C.purple, C.blue, C.teal, C.green, C.red].map(hex);
    const TERM = [PURPLE, BLUE, TEAL, GREEN, RED];         // 결합, 각, 비틀림, 반데르발스, 전하. 식의 중괄호와 같은 색이다
    const FINE = globalThis.matchMedia?.("(pointer: coarse)").matches ? 16 : 26, root = new T.Group(); world.add(root);
    const A = meta.el.length, ION = A - 1, n = meta.n, paper = hex(C.paper), paint = Object.fromEntries(Object.entries({ ...meta.col, C: C.carbon }).map(([e, c]) => [e, hex(c)]));
    const own = []; const keep = (m, order = 0) => { m.frustumCulled = false; m.renderOrder = order; root.add(m); own.push(m); return m; };

    /* ---------- 자리: 0.15 ps마다 저장한 좌표를 3차 곡선으로 잇는다 ---------- */
    const S = Float32Array.from(path, (x) => x / 65535 * 24 - 12), D0 = meta.d0, start = meta.frames[0];
    const at = (t, i, o = []) => { const f = Math.floor(t), u = t - f, u2 = u * u, u3 = u2 * u, a = -0.5 * u3 + u2 - 0.5 * u, b = 1.5 * u3 - 2.5 * u2 + 1, c = -1.5 * u3 + 2 * u2 + 0.5 * u, d = 0.5 * u3 - 0.5 * u2, C = meta.count - 1, g = (j) => clamp(j, 0, C) * A * 3 + i * 3, p = g(f - 1), q = g(f), r = g(f + 1), s = g(f + 2); for (let x = 0; x < 3; x++) o[x] = a * S[p + x] + b * S[q + x] + c * S[r + x] + d * S[s + x]; return o; };
    /* 속도 베를레의 두 화살표: x(t+Δt) = x(t) + v + f 가 정확히 맞는 v(속도에 따른 이동)와 f(힘에 따른 이동) */
    const vec = (t, i) => { const p = at(t - D0, i), q = at(t, i), r = at(t + D0, i); return [V.mul(V.sub(r, p), 0.5), [0, 1, 2].map((x) => (r[x] - 2 * q[x] + p[x]) / 2)]; };
    const P = Array.from({ length: A }, () => [0, 0, 0]), G = P.map(() => [0, 0, 0]), rad = meta.el.map((e) => meta.r[e]), col = meta.el.map((e) => paint[e]);

    /* ---------- 분자: 결합의 반쪽마다 하나씩 그린다. 빛은 Cycles로 구운 값에 맞춘 식이고, 다른 원자가 가리는 몫은 꼭짓점마다 구한다 ---------- */
    const occ = { value: P.map(() => new T.Vector4()) };
    const LIVE = `uniform vec4 occ[${A}]; vec3 lit(vec3 p,vec3 n){ float ao=1.,sh=1.; for(int i=0;i<${A};i++){ vec3 d=occ[i].xyz-p; float r=occ[i].w,l=length(d); if(l<r*1.12+.02) continue; ao*=1.-clamp((dot(n,d)/l+.15)/1.15*r*r/(l*l),0.,.9); float t=dot(d,${glv(SUN)}); if(t>0.){ float h=sqrt(max(l*l-t*t,0.)),w=.17*t+.03; sh*=clamp((h-r+w)/(2.*w),0.,1.); } }
  return ao*(vec3(.705,.694,.646)+n.z*vec3(.073,.031,.059)+vec3(.067,.08,.109)*max(dot(n,${glv(FILL)}),0.))+vec3(.984,.962,.899)*max(dot(n,${glv(SUN)}),0.)*sh; }`;
    function sticks(el, bonds, { fine, live, order, tone = null, skip = () => false }) {
      const groups = new Map(), put = (i, j, h) => { const e = el[i], k = `${e}|${h}`; if (!groups.has(k)) groups.set(k, { e, h, list: [] }); groups.get(k).list.push([i, j]); }, has = new Set(bonds.flat());
      for (const [i, j] of bonds) { const h = el[i] === "H" || el[j] === "H" ? 0.105 : 0.13; put(i, j, h); put(j, i, h); } el.forEach((_, i) => has.has(i) || skip(i) || put(i, i, 0));
      const U = { size: { value: 1 }, alpha: { value: 1 }, pale: { value: 0 }, bg: { value: new T.Vector3(...paper) }, occ }, parts = [];
      const vertexShader = `uniform float size; in vec3 shape,iA,iD; in vec4 iC; out vec3 vn,vp,vc,vl; ${FRAME} ${glsl.TONE}${glsl.SKY} ${live ? LIVE : "vec3 lit(vec3 p,vec3 n){ return day(n); }"}
void main(){ float L=length(iD); mat3 B=frame(L>1e-4?iD/L:vec3(0.,0.,1.)); float s=iC.w,a=position.x*s+shape.z*(L-position.x*s); vec3 r=B[0]*cos(position.z)+B[1]*sin(position.z);
  if(L<1e-4) a*=size; vp=iA+B[2]*a+r*position.y*s*(L<1e-4?size:1.); vn=normalize(B[2]*shape.x+r*shape.y); vc=iC.rgb; vl=lit(vp,vn); gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.); }`;
      const fragmentShader = `precision highp float; uniform vec3 eye,bg; uniform float alpha,pale; in vec3 vn,vp,vc,vl; out vec4 color; ${glsl.TONE}${glsl.SKY}
void main(){ color=vec4(out8(skin(mix(vc,bg,pale),vl,normalize(vn),normalize(eye-vp))),alpha); }`;
      for (const { e, h, list } of groups.values()) {
        const g = lathe(profile(meta.r[e], h, fine), fine ? Math.round(fine * 1.15) : 10); g.instanceCount = list.length; const a = buffer(g, "iA", list.length, 3), d = buffer(g, "iD", list.length, 3), c = buffer(g, "iC", list.length, 4);
        const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...U }, vertexShader, fragmentShader, transparent: tone !== null }), m = ctx.watch(keep(new T.Mesh(g, mat), order));
        const pre = keep(new T.Mesh(g, mat.clone()), order - 0.1); pre.material.uniforms = mat.uniforms; pre.material.colorWrite = false; pre.material.transparent = true;
        parts.push({ list, a, d, c, m, pre });
      }
      return { U, parts, set(Q, color, big = () => 1) { for (const { list, a, d, c } of parts) { list.forEach(([i, j], s) => { const p = Q[i], q = Q[j], k = color(i, j); for (let x = 0; x < 3; x++) { a.array[s * 3 + x] = p[x]; d.array[s * 3 + x] = (q[x] - p[x]) / 2; c.array[s * 4 + x] = k[x]; } c.array[s * 4 + 3] = big(i); }); a.needsUpdate = d.needsUpdate = c.needsUpdate = true; } },
        show(alpha, pale = 0) { U.alpha.value = alpha; U.pale.value = pale; for (const { m, pre } of parts) { m.visible = alpha > 0.01; pre.visible = m.visible && alpha < 0.995; m.material.transparent = alpha < 0.995 || m.renderOrder > 8; } },
        /* 5단계에서는 옅은 분자를 모두 그린 뒤에 그린다 */
        lift(on, size) { U.size.value = size; for (const { m, pre } of parts) { m.renderOrder = on ? 8.5 : order; pre.renderOrder = m.renderOrder - 0.1; } } };
    }
    const body = sticks(meta.el, meta.bonds, { fine: FINE, live: true, order: 2, skip: (i) => i === ION }), core = sticks(["Li"], [], { fine: FINE, live: true, order: 2 }), peers = sticks(meta.tr.map(() => "Li"), [], { fine: FINE, live: false, order: 4.5, tone: 1 }), origin = sticks(["Li", ...meta.tr.map(() => "Li")], [], { fine: FINE, live: false, order: 8.4, tone: 1 }), ghost = sticks(meta.el, meta.bonds, { fine: FINE, live: false, order: 3, tone: 1 }), crowd = sticks(meta.fel, meta.fb, { fine: 0, live: false, order: 5, tone: 1, skip: (i) => meta.fel[i] === "Li" });

    /* ---------- 화살표: 길이가 바뀌어도 촉의 크기는 그대로이다 ---------- */
    const HEAD = 0.36, MAXA = 1000;
    const arrow = (() => {
      const rows = [[0, 0, -1, 0, 0], [0, 0.045, -1, 0, 0], [0, 0.045, 0, 1, 0], [0, 0.045, 0, 1, 1], [0, 0.045, -1, 0, 1], [0, 0.125, -1, 0, 1], [0, 0.125, 0.33, 0.944, 1], [HEAD, 0, 0.33, 0.944, 1]], g = lathe(rows, 18), a = buffer(g, "iA", MAXA, 3), d = buffer(g, "iD", MAXA, 4), c = buffer(g, "iC", MAXA, 4);
      const mat = new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: {}, transparent: true, vertexShader: `in vec3 shape,iA; in vec4 iD,iC; out vec3 vn,vp; out vec4 vc; ${FRAME}
void main(){ float L=length(iD.xyz),s=min(iD.w,L/${(HEAD * 1.35).toFixed(3)}); mat3 B=frame(L>1e-5?iD.xyz/L:vec3(0.,0.,1.)); vec3 r=B[0]*cos(position.z)+B[1]*sin(position.z);
  vp=iA+B[2]*(shape.z*(L-${HEAD}*s)+position.x*s)+r*position.y*s; vn=normalize(B[2]*shape.x+r*shape.y); vc=iC; gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.); }`,
        fragmentShader: `precision highp float; uniform vec3 eye; in vec3 vn,vp; in vec4 vc; out vec4 color; ${glsl.TONE}${glsl.SKY} void main(){ vec3 n=normalize(vn),v=normalize(eye-vp); if(dot(n,v)<0.) n=-n; color=vec4(out8(skin(vc.rgb,day(n),n,v)),vc.a); }` });
      const mesh = ctx.watch(keep(new T.Mesh(g, mat), 4)); let k = 0;
      return { mesh, begin() { k = 0; }, add(p, v, color, alpha = 1, size = 1) { if (k >= MAXA || alpha < 0.02 || V.len(v) < 0.02) return; a.array.set(p, k * 3); d.array.set([...v, size], k * 4); c.array.set([...color, alpha], k * 4); k++; }, end() { g.instanceCount = k; a.needsUpdate = d.needsUpdate = c.needsUpdate = true; } };
    })();

    /* ---------- 선과 채운 면 ---------- */
    const MAXL = 1500;
    const line = (() => {
      const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const a = buffer(g, "iA", MAXL, 3), b = buffer(g, "iB", MAXL, 3), c = buffer(g, "iC", MAXL, 4), w = buffer(g, "iW", MAXL, 2);
      const make = (gain, test) => new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, depthTest: test, side: T.DoubleSide, uniforms: { gain: { value: gain } },
        vertexShader: `in vec3 iA,iB; in vec4 iC; in vec2 iW; out vec4 vc; out float s,e; out float dash; void main(){ vec4 a=modelViewMatrix*vec4(iA,1.),b=modelViewMatrix*vec4(iB,1.); vec2 d=b.xy-a.xy; float l=length(d); d=l>1e-5?d/l:vec2(1.,0.); vec4 p=mix(a,b,position.x); p.xy+=(vec2(-d.y,d.x)*position.y+d*(position.x*2.-1.)*.5)*iW.x; vc=iC; s=position.x*distance(iA,iB); e=position.y; dash=iW.y; gl_Position=projectionMatrix*p; }`,
        fragmentShader: `precision highp float; uniform float gain; in vec4 vc; in float s,e,dash; out vec4 color; void main(){ float k=dash>0.?smoothstep(.02,.10,.32-abs(fract(s/dash)-.5)):1.; float a=vc.a*gain*k*(1.-smoothstep(.75,1.,abs(e))); if(a<.004) discard; color=vec4(vc.rgb,a); }` });
      keep(new T.Mesh(g, make(1, true)), 6); keep(new T.Mesh(g, make(0.28, false)), 7); let k = 0;
      return { begin() { k = 0; }, add(p, q, color, alpha = 1, width = 0.03, dash = 0) { if (k >= MAXL || alpha < 0.01) return; a.array.set(p, k * 3); b.array.set(q, k * 3); c.array.set([...color, alpha], k * 4); w.array.set([width, dash], k * 2); k++; }, end() { g.instanceCount = k; a.needsUpdate = b.needsUpdate = c.needsUpdate = w.needsUpdate = true; } };
    })();
    const MAXF = 900, fill = (() => {
      const g = new T.BufferGeometry(), p = new T.Float32BufferAttribute(new Float32Array(MAXF * 3), 3), c = new T.Float32BufferAttribute(new Float32Array(MAXF * 4), 4); p.setUsage(T.DynamicDrawUsage); c.setUsage(T.DynamicDrawUsage); g.setAttribute("position", p); g.setAttribute("tone", c);
      keep(new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: {}, vertexShader: `in vec4 tone; out vec4 vc; void main(){ vc=tone; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `precision highp float; in vec4 vc; out vec4 color; void main(){ color=vc; }` })), 5); let k = 0;
      return { begin() { k = 0; }, tri(a, b, d, color, alpha) { if (k + 3 > MAXF || alpha < 0.01) return; for (const q of [a, b, d]) { p.array.set(q, k * 3); c.array.set([...color, alpha], k * 4); k++; } }, end() { g.setDrawRange(0, k); p.needsUpdate = c.needsUpdate = true; } };
    })();
    /* 반데르발스 항에서 두 원자가 차지하는 크기 */
    const shells = [0, 1].map(() => { const m = ctx.watch(keep(new T.Mesh(new T.SphereGeometry(1, 48, 32), new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: { alpha: { value: 0 } }, vertexShader: `out vec3 vp; void main(){ vp=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp float; uniform vec3 eye; uniform float alpha; in vec3 vp; out vec4 color; void main(){ float f=1.-max(dot(normalize(vp),normalize(eye-vp)),0.); color=vec4(${glv(GREEN)},alpha*(.10+.62*pow(f,2.4))); }` })), 6)); return m; });

    /* ---------- 지형: 이온의 높이에서 자른 퍼텐셜 에너지의 단면 ---------- */
    const m = meta.grid, W = meta.half * 2, R = meta.rad, FLOOR = meta.floor, blank = new T.DataTexture(new Uint8Array(4), 1, 1); blank.needsUpdate = true;
    let height = null, wells = [], lights = [], gone = false, risen = 0;
    /* 1단계에는 지형이 없으므로 분자를 먼저 그리고 지형은 이어서 받는다 */
    ctx.later(async () => {
      const [a, b] = await Promise.all([ctx.bytes("well.bin"), ctx.bytes("light.bin")]); if (gone) return; const well = new Uint16Array(a), light = new Uint8Array(b); height = Float32Array.from(well, T.DataUtils.fromHalfFloat); wells = ctx.slices(well, m, n);
      lights = Array.from({ length: n }, (_, k) => { const t = new T.DataTexture(light.subarray(k * m * m, (k + 1) * m * m), m, m, T.RedFormat, T.UnsignedByteType); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
    });
    const surf = (k, x, y) => { if (!height) return 0; const u = clamp((x / W + 0.5) * (m - 1), 0, m - 1.001), v = clamp((y / W + 0.5) * (m - 1), 0, m - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, o = Math.min(k, n - 1) * m * m + j * m + i; return (height[o] * (1 - a) + height[o + 1] * a) * (1 - b) + (height[o + m] * (1 - a) + height[o + m + 1] * a) * b; };
    const DM = 192, stay = new Float32Array(DM * DM), stayTex = new T.DataTexture(stay, DM, DM, T.RedFormat, T.FloatType); stayTex.minFilter = stayTex.magFilter = ctx.renderer.extensions.get("OES_texture_float_linear") ? T.LinearFilter : T.NearestFilter;
    const Z = { a: { value: blank }, b: { value: blank }, la: { value: blank }, lb: { value: blank }, w: { value: 0 }, grow: { value: 0 }, show: { value: 0 }, stay: { value: stayTex }, mark: { value: new T.Vector3() } };
    const HGT = `uniform sampler2D a,b; uniform float w,grow; vec2 grid(vec2 p){ return p/${W.toFixed(3)}*(1.-1./${m}.)+.5; } float H(vec2 p){ vec2 c=grid(p); return mix(texture(a,c).r,texture(b,c).r,w)*grow; }`;
    const rings = 150, seg = 300, pos = [0, 0, 0], idx = []; for (let i = 1; i <= rings; i++) for (let j = 0; j < seg; j++) pos.push(R * i / rings * Math.cos(j / seg * 2 * Math.PI), R * i / rings * Math.sin(j / seg * 2 * Math.PI), 0);
    for (let j = 0; j < seg; j++) idx.push(0, 1 + j, 1 + (j + 1) % seg); for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const a = 1 + i * seg + j, b = 1 + i * seg + (j + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
    const disc = new T.BufferGeometry(); disc.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); disc.setIndex(idx);
    const land = keep(new T.Mesh(disc, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, side: T.DoubleSide, uniforms: Z,
      vertexShader: `precision highp float; out vec2 xy; out float z; ${HGT} void main(){ xy=position.xy; z=H(xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(xy,z,1.); }`,
      fragmentShader: `precision highp float; ${HGT} uniform sampler2D la,lb,stay; uniform float show; uniform vec3 mark; in vec2 xy; in float z; out vec4 color; ${glsl.TONE}
void main(){ vec3 c=${glv(hex(C.down[0]))}; ${C.down.slice(1).map((h, i) => `c=mix(c,${glv(hex(h))},smoothstep(${[0, -0.28, -0.784, -1.4, -2.1][i].toFixed(3)},${[-0.28, -0.784, -1.4, -2.1, -2.8][i].toFixed(3)},z));`).join(" ")} c=mix(c,${glv(hex(C.up[1]))},smoothstep(0.,.5,z));
  float f=z/.18,g=fwidth(f),k=1.-smoothstep(.9,1.9,(.5-abs(fract(f)-.5))/max(g,1e-4)); if(abs(f)>.5) c=mix(c,z<0.?${glv(hex(C.line[0]))}:${glv(hex(C.line[1]))},k*(z<0.?.8:.7)*(1.-smoothstep(.35,.7,g)));
  float deep=smoothstep(-.7,-1.9,z),q=texture(stay,grid(xy)).r; vec3 trace=mix(${glv(hex(C.trace[0]))},${glv(hex(C.trace[1]))},deep*.9); c=mix(c,trace,.80*(1.-exp(-q)));
  float d=length(xy-mark.xy),e=fwidth(d); c=mix(c,trace,mark.z*max(1.-smoothstep(.13-e,.13+e,d),1.-smoothstep(.035-e,.035+e,abs(d-.30))));
  vec2 u=grid(xy); float s=mix(texture(la,u).r,texture(lb,u).r,w); vec3 l=mix(vec3(1.14),s*s*2.5*vec3(1.025,1.013,.962),grow); c=out8(lin(c)*l*.86); c=mix(${glv(hex(C.rim))},c,1.-smoothstep(${(R - 0.08).toFixed(3)},${(R - 0.02).toFixed(3)},length(xy))); color=vec4(c,show); }` })), 0); land.position.z = FLOOR;

    /* ---------- 자취 ---------- */
    const width = { value: 0.036 }, SUB = 6, count = (meta.frames[n - 1] - start) * SUB + 1;
    function ribbon(point, color, flat, gain, test) {
      const p = [], q = [], s = [], id = []; for (let i = 0; i < count; i++) { const a = point(Math.max(0, i - 1)), b = point(i), c = point(Math.min(count - 1, i + 1)), d = V.sub(c, a); for (const e of [-1, 1]) { p.push(...b); q.push(...d); s.push(e, start + i / SUB); } if (i) id.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); }
      const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("dir", new T.Float32BufferAttribute(q, 3)); g.setAttribute("side", new T.Float32BufferAttribute(s, 2)); g.setIndex(id);
      const U = { now: { value: 0 }, show: { value: 0 }, width, tint: { value: new T.Vector3(...color) }, ...(flat ? { a: Z.a, b: Z.b, w: Z.w, grow: Z.grow } : {}) };
      const mesh = keep(new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, depthTest: test, side: T.DoubleSide, uniforms: U,
        vertexShader: `precision highp float; uniform float width; in vec3 dir; in vec2 side; out float s,e,h; ${flat ? HGT : ""} void main(){ vec3 p=position,d=dir; h=0.; ${flat ? `h=H(p.xy); d.z=H(p.xy+dir.xy)-h; p.z=${FLOOR.toFixed(2)}+h+.035;` : ""} vec4 v=modelViewMatrix*vec4(p,1.); vec2 t=(modelViewMatrix*vec4(d,0.)).xy; float l=length(t); t=l>1e-6?t/l:vec2(1.,0.); v.xy+=vec2(-t.y,t.x)*side.x*width; s=side.y; e=side.x; gl_Position=projectionMatrix*v; }`,
        fragmentShader: `precision highp float; uniform float now,show; uniform vec3 tint; in float s,e,h; out vec4 color; void main(){ if(s>now) discard; float a=min(1.,show*${gain.toFixed(2)})*(1.-smoothstep(.6,1.,abs(e))); color=vec4(mix(tint,${glv(hex(C.trace[1]))},smoothstep(-.7,-1.9,h)*.9),a); }` })), flat ? 1 : 3.5);
      return { ...U, mesh };
    }
    const mine = Array.from({ length: count }, (_, i) => at(start + i / SUB, ION)), space = (i) => mine[i], others = meta.tr.map((tr) => Array.from({ length: count }, (_, i) => { const t = start + i / SUB, f = Math.min(tr.length - 2, Math.floor(t)); return V.mid(tr[f], tr[f + 1], t - f); }));
    const trail = [ribbon(space, PURPLE, false, 0.7, true), ribbon(space, PURPLE, false, 0.32, false), ribbon(space, PURPLE, true, 0.85, true)], kin = others.map((o) => ribbon((i) => o[i], PURPLE, false, 0.6, true));
    /* 오래 머문 자리일수록 짙다: 지나온 자리마다 작은 가우스 함수를 더한다 */
    let done = start; const cell = W / (DM - 1);
    function dwell(t) {
      if (t < done - 1e-6) { stay.fill(0); done = start; } let moved = false; const s = 0.24, reach = Math.ceil(3 * s / cell);
      for (; done + 0.25 <= t; done += 0.25) { const [x, y] = at(done, ION), i0 = Math.round((x + W / 2) / cell), j0 = Math.round((y + W / 2) / cell); moved = true; for (let j = j0 - reach; j <= j0 + reach; j++) for (let i = i0 - reach; i <= i0 + reach; i++) if (i >= 0 && j >= 0 && i < DM && j < DM) stay[j * DM + i] += 0.011 * Math.exp(-(((i * cell - W / 2 - x) ** 2 + (j * cell - W / 2 - y) ** 2) / (2 * s * s))); }
      if (moved || t <= start + 1e-6) stayTex.needsUpdate = true;
    }

    /* ---------- 2단계에서 고른 분자(에틸 메틸 탄산염)의 다섯 항 ---------- */
    const [C0, C1, O2, C3, O4, O5, C6] = [0, 1, 2, 3, 4, 5, 6], pick = (i) => meta.group[i] === meta.group[0], near = meta.el.map(() => []); for (const [i, j] of meta.bonds) { near[i].push(j); near[j].push(i); }
    const inner = meta.bonds.filter(([i]) => pick(i)), size = { H: 1.2, C: 1.7, O: 1.52, Li: 1.0 }, corners = near.flatMap((v, j) => (pick(j) ? v.flatMap((a, x) => v.slice(x + 1).map((b) => [a, j, b])) : [])).filter((t) => t.every((i) => meta.el[i] !== "H"));
    const arc = (o, a, b, r, k) => { const u = V.unit(a), w = V.unit(V.sub(b, V.mul(u, V.dot(b, u)))), th = Math.acos(clamp(V.dot(u, V.unit(b)), -1, 1)) * k, N = 20; return Array.from({ length: N + 1 }, (_, i) => V.add(V.add(o, u, r * Math.cos(th * i / N)), w, r * Math.sin(th * i / N))); };
    const poly = (pts, c, a, w) => pts.slice(1).forEach((p, i) => line.add(pts[i], p, c, a, w)), fan = (o, pts, c, a) => pts.slice(1).forEach((p, i) => fill.tri(o, pts[i], p, c, a));
    const push = (i, d, len, c, a) => { const u = V.unit(d); arrow.add(V.add(P[i], u, rad[i] * 0.92), V.mul(u, len), c, a, 1.15); };
    const view = new T.Vector3(), eye = [0, 0, 1], hs = (i) => near[i].filter((j) => meta.el[j] === "H"), H0 = hs(C0), H1 = hs(C1), H6 = hs(C6); let sway = 0;
    const spin = (ids, o, axis, th) => { const c = Math.cos(th), q = Math.sin(th); for (const i of ids) { const d = V.sub(P[i], o), x = V.cross(axis, d), k = V.dot(axis, d) * (1 - c); for (let n = 0; n < 3; n++) P[i][n] = o[n] + d[n] * c + x[n] * q + axis[n] * k; } }, shift = (ids, d) => { for (const i of ids) for (let n = 0; n < 3; n++) P[i][n] += d[n]; };
    const flex = [
      () => shift([O4], V.mul(V.unit(V.sub(P[O4], P[C3])), 0.26 * sway)),
      () => spin([C6, ...H6], P[O5], V.unit(V.cross(V.sub(P[C3], P[O5]), V.sub(P[C6], P[O5]))), 0.34 * sway),
      () => { const u = V.unit(V.sub(P[O2], P[C1])), e = (p, o) => { const d = V.sub(p, o); return V.sub(d, V.mul(u, V.dot(d, u))); }; spin([C0, ...H0, ...H1], P[C1], u, (V.dot(V.cross(e(P[C0], P[C1]), e(P[C3], P[O2])), u) > 0 ? -0.62 : 0.62) * sway); },
      () => { if (vdw.pair) { const [, i, j] = vdw.pair; shift(clan[meta.group[j]], V.mul(V.unit(V.sub(P[j], P[i])), 0.45 * sway)); } },
      () => shift([ION], V.mul(V.unit(V.sub(P[ION], P[O4])), 0.38 * sway)),
    ];
    const terms = [
      (a, g, live) => { /* 결합 길이: 두 원자의 중심에서 나란히 뽑은 치수선 */
        const c = TERM[0], [i, j] = [C3, O4], u = V.unit(V.sub(P[j], P[i])); let s = V.unit(V.cross(u, eye)); if (V.dot(s, V.sub(P[O5], P[i])) < 0) s = V.mul(s, -1); const o = 0.56, p = V.add(P[i], s, o), q = V.add(P[j], s, o), k = V.mid(p, q);
        line.add(V.add(P[i], s, 0.27), V.add(p, s, 0.13), c, a, 0.02); line.add(V.add(P[j], s, 0.27), V.add(q, s, 0.13), c, a, 0.02); line.add(V.mid(k, p, g), V.mid(k, q, g), c, a, 0.042); for (const e of [p, q]) line.add(V.add(V.add(e, s, -0.1), u, -0.07), V.add(V.add(e, s, 0.1), u, 0.07), c, a * g, 0.042);
        const l = 0.95 * Math.abs(sway); for (const [n, w] of [[i, u], [j, V.mul(u, -1)]]) arrow.add(V.add(P[n], w, -rad[n] - 0.06 - (sway > 0 ? l : 0)), V.mul(w, sway > 0 ? l : -l), c, live, 1.25); },
      (a, g, live) => { /* 결합각: 두 결합 사이의 부채꼴 */
        const c = TERM[1], [i, j, k] = [C3, O5, C6], x = V.sub(P[i], P[j]), y = V.sub(P[k], P[j]), pts = arc(P[j], x, y, 0.92, g); fan(P[j], pts, c, 0.34 * a); poly(pts, c, a, 0.042); line.add(P[j], V.add(P[j], V.unit(x), 1.12), c, a, 0.024); line.add(P[j], V.add(P[j], V.unit(y), 1.12), c, a, 0.024);
        const nn = V.cross(x, y), fi = V.mul(V.unit(V.cross(x, nn)), -1 / V.len(x)), fk = V.mul(V.unit(V.cross(nn, y)), -1 / V.len(y)), t = 1.5 * Math.abs(sway), open = V.dot(V.cross(x, fi), nn) > 0 ? -1 : 1, turn = open * Math.sign(sway) * -1; for (const [n, v] of [[i, fi], [k, fk], [j, V.mul(V.add(fi, fk), -1)]]) push(n, V.mul(v, turn), t * V.len(v), c, live);
        for (const [p, q, r] of corners) if (live > 0.01 && q !== j) poly(arc(P[q], V.sub(P[p], P[q]), V.sub(P[r], P[q]), 0.5, g), c, 0.75 * live, 0.026); },
      (a, g, live) => { /* 비틀림각: 가운데 결합을 함께 지나는 두 면과 그 사이의 각 */
        const c = TERM[2], [i, j, k, l] = [C0, C1, O2, C3], u = V.unit(V.sub(P[k], P[j])), perp = (p, o) => { const d = V.sub(p, o); return V.sub(d, V.mul(u, V.dot(d, u))); }, e1 = perp(P[i], P[j]), e2 = perp(P[l], P[k]), A0 = V.add(P[j], u, -0.55), B0 = V.add(P[k], u, 0.55);
        for (const e of [e1, e2]) { const d = V.mul(V.unit(e), 1.55 * g), p = V.add(A0, d), q = V.add(B0, d); fill.tri(A0, B0, q, c, 0.26 * a); fill.tri(A0, q, p, c, 0.26 * a); poly([A0, p, q, B0], c, 0.8 * a, 0.022); } line.add(A0, B0, c, a, 0.03);
        const o = V.mid(P[j], P[k]), pts = arc(o, e1, e2, 0.86, g); fan(o, pts, c, 0.30 * a); poly(pts, c, a, 0.046); const n1 = V.unit(V.cross(V.sub(P[j], P[i]), u)), n2 = V.unit(V.cross(u, V.sub(P[l], P[k]))), s = V.dot(V.cross(e1, e2), u) > 0 ? 1 : -1; const f = s * Math.sign(sway), m = Math.abs(sway); push(i, V.mul(V.unit(V.cross(u, e1)), f), m, c, live); push(l, V.mul(V.unit(V.cross(u, e2)), -f), m, c, live); },
      (a, g, live, big) => { /* 반데르발스: 결합하지 않은 두 원자의 거리 */
        const c = TERM[3], pairs = []; for (let i = 0; i < A; i++) if (pick(i)) for (let j = 0; j < ION; j++) if (!pick(j)) { const d = V.len(V.sub(P[i], P[j])); if (d < 4.2) pairs.push([d - size[meta.el[i]] - size[meta.el[j]], i, j]); } pairs.sort((x, y) => x[0] - y[0]); if (!pairs.length) return; const [, i, j] = big.pair ?? (big.pair = pairs[0]), u = V.unit(V.sub(P[j], P[i])), s = V.add(P[i], u, rad[i]), e = V.add(P[j], u, -rad[j]);
        line.add(V.mid(s, e, 0.5 - g / 2), V.mid(s, e, 0.5 + g / 2), c, a, 0.044); [i, j].forEach((x, q) => { shells[q].position.set(...P[x]); shells[q].scale.setScalar(size[meta.el[x]] * (0.35 + 0.65 * g)); shells[q].material.uniforms.alpha.value = Math.max(live, 0.42 * a); });
        const l = Math.abs(sway); push(i, V.mul(u, sway < 0 ? -1 : 1), l, c, live); push(j, V.mul(u, sway < 0 ? 1 : -1), l, c, live); if (live > 0.01) for (const [, x, y] of pairs.slice(1, 26)) line.add(P[x], P[y], c, 0.55 * live * g, 0.018, 0.2); },
      (a, g, live) => { /* 전하: 산소와 이온의 거리, 그리고 이온이 다른 부분 전하와 주고받는 인력과 반발 */
        const c = TERM[4], u = V.unit(V.sub(P[ION], P[O4])), s = V.add(P[O4], u, rad[O4]), e = V.add(P[ION], u, -rad[ION]); line.add(V.mid(s, e, 0.5 - g / 2), V.mid(s, e, 0.5 + g / 2), c, a, 0.05); const l = g * 0.62 * (1 - 0.45 * sway); push(O4, u, l, c, live); push(ION, V.mul(u, -1), l, c, live);
        const rx = V.unit([view.y, -view.x, 0]), ru = V.unit(V.cross(eye, V.mul(rx, -1))), sign = (i, plus, k) => { const o = V.add(V.add(P[i], eye, rad[i] + 0.25), [0, 0, 0]), h = 0.15 * k; line.add(V.add(o, rx, -h), V.add(o, rx, h), [1, 1, 1], Math.max(live, a * 0.7), 0.045); if (plus) line.add(V.add(o, ru, -h), V.add(o, ru, h), [1, 1, 1], Math.max(live, a * 0.7), 0.045); }; sign(O4, false, 0.8); sign(ION, true, 1.3);
        if (live > 0.01) meta.el.forEach((x, i) => { if (i !== ION && i !== O4 && x !== "H" && V.len(V.sub(P[i], P[ION])) < 5) line.add(V.add(P[i], V.unit(V.sub(P[ION], P[i])), rad[i]), P[ION], c, (x === "O" ? 0.65 : 0.4) * live * g, 0.02, x === "O" ? 0 : 0.2); }); },
    ];

    /* 5단계의 자취와 변위는 옅은 분자에 가리지 않게, 깊이를 지우고 마지막에 그린다 */
    const TRACE = hex(C.path), DEEP = hex(C.far), curtain = keep(new T.Mesh(new T.PlaneGeometry(0.001, 0.001), new T.MeshBasicMaterial({ transparent: true, colorWrite: false, depthWrite: false })), 8); curtain.onBeforeRender = (q) => { q.state.buffers.depth.setMask(true); q.clearDepth(); };

    /* ---------- 상자와 먼 분자 ---------- */
    const lo = [-R, -R, FLOOR], hi = [R, R, FLOOR + 2 * R], corner = (i) => [i & 1 ? hi[0] : lo[0], i & 2 ? hi[1] : lo[1], i & 4 ? hi[2] : lo[2]], edges = []; for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) edges.push([corner(i), corner(i | b)]);
    const F = meta.fel.length, crowdAt = Array.from({ length: F }, () => [0, 0, 0]), pale = meta.fel.map((e) => mixc(paper, paint[e], e === "H" ? C.crowd[0] * 1.25 : C.crowd[0])), INK = hex(C.ink);
    let ghostKey = "", vdw = { k: -1 }, shot = null, rise = 1, shown = null, slide = null, was = -1, local = 0, pulse = 0; const settled = new Map();
    /* 1단계에서 분자가 들어오는 차례. 먼 분자가 먼저, 이온 둘레의 분자와 이온이 나중이다 */
    const M = Math.max(...meta.fres) + 1, queue = Array.from({ length: M }, (_, i) => 0.44 * ((i * 17) % M) / M), flock = Array.from({ length: M }, (_, g) => meta.fres.flatMap((q, i) => (q === g ? [i] : []))), clan = Array.from({ length: 7 }, (_, g) => meta.group.flatMap((q, i) => (q === g ? [i] : [])));
    const luck = (i) => ((i * 0.61803) % 1), hop = far.length / 3 / F > 1 ? Array.from({ length: F }, (_, i) => [0, 1, 2].map((x) => (far[(F + i) * 3 + x] - far[i * 3 + x]) / 65535 * 32)) : [], mild = mixc(TEAL, paper, 0.3), last = meta.frames[n - 1];
    /* 분자 하나를 가운데로 줄여 위로 들어 올린다. e가 1이면 제자리이다 */
    const enter = (Q, ids, e) => { if (e > 0.9999) return; const c = ids.reduce((a, i) => V.add(a, Q[i], 1 / ids.length), [0, 0, 0]); for (const i of ids) { for (let x = 0; x < 3; x++) Q[i][x] = c[x] + (Q[i][x] - c[x]) * e; Q[i][2] += 5 * (1 - e) ** 2; } };
    const arrowLength = (v, s, top) => { const l = V.len(v); return l < 1e-5 ? [0, 0, 0] : V.mul(v, (0.26 + (top - 0.26) * Math.tanh(s * l / top)) / l * Math.min(1, l / 0.02)); }, tone = (i) => col[i], scaleV = meta.el.map((e) => (e === "H" ? 3.4 : 2.6)), scaleF = meta.el.map((e) => (e === "H" ? 3 : 5.5));

    function update({ now, k, step, p, lap = null, auto, dt }) {
      risen = height ? (still ? 1 : Math.min(1, risen + dt * 1.6)) : 0;
      const quick = auto && k > 0, a = meta.frames[k], b = meta.frames[Math.min(n - 1, k + 1)], walk = clamp(p < 0.4 ? p / 0.4 : 1 + (p - 0.4) / 0.2, 0, 3.9999), leg = Math.floor(walk), pace = walk - leg, stride = span(pace, 0.12, 0.8);
      /* 시각: 3단계는 네 걸음을 잇고, 되풀이는 끊임없이 흐르고, 5단계는 처음부터 끝까지 다시 본다 */
      ctx.trace(step === 4 ? clamp(p / 0.95) : null); // 자취와 곡선이 함께 자란다
      const goalT = step === 0 ? a : step === 4 ? start + (last - start) * clamp(p / 0.95) : lap !== null ? a + (b - a) * lap : quick ? (step === 1 ? a : step === 2 ? a + (b - a) * smooth(p) : b) : step === 2 ? a + D0 * (leg + stride) : step === 3 ? b : a;
      if (shown === null || still) shown = goalT; if (!slide && Math.abs(goalT - shown) > 25) slide = { from: shown, x: 0 }; if (slide) { slide.x += dt / 0.8; shown = slide.from + (goalT - slide.from) * smooth(clamp(slide.x)); if (slide.x >= 1) slide = null; } else shown = goalT;
      const t = shown; let j = 0; while (j < n - 2 && t >= meta.frames[j + 1]) j++; const u = clamp((t - meta.frames[j]) / (meta.frames[j + 1] - meta.frames[j]));
      /* 1단계는 화면이 바뀌는 동안에도 분자가 들어온다. early는 그 시간까지 넣은 진행이다 */
      if (step !== was) { was = step; local = 0; } local += dt; const early = still ? 1 : p > 0 ? 0.106 + 0.894 * p : 0.106 * clamp(local / 0.9);
      const fillIn = (key, from) => { const e = Math.max(step === 0 ? span(early, from, from + 0.12) : settled.get(key) ?? 0, now.fill); settled.set(key, e); return e; }, into = clan.map((_, g) => fillIn("a" + g, g === 6 ? 0.5 : 0.34 + 0.03 * g)), big = (i) => into[meta.group[i]];
      for (let i = 0; i < A; i++) at(t, i, P[i]); clan.forEach((ids, g) => enter(P, ids, into[g]));

      /* 시점: 2단계에서 항을 보일 때는 고른 분자로, 4단계에서는 이온 쪽으로 다가간다 */
      const reveal = step === 1 && !quick ? (still ? 2 : p) : -1, active = reveal >= 0 && reveal < SUM ? CUT.findLastIndex((c) => reveal >= c) : -1, turning = step === 3 && !quick && !still && p < 0.86, near = active >= 0 || turning ? 1 : 0, hush = turning ? Math.max(0.0001, span(p, 0, 0.05)) : 0;
      const heart = P.slice(0, 7).reduce((a, q) => V.add(a, q, 1 / 7), [0, 0, 0]), aim = active === 3 && vdw.pair ? V.mid(heart, V.mid(P[vdw.pair[1]], P[vdw.pair[2]]), 0.7) : active === 4 ? V.mid(heart, P[ION], 0.55) : heart, ease = still ? 1 : 1 - Math.exp(-dt * 4.2);
      const goal = turning ? [1.75, ...V.add(V.mid(heart, P[ION], 0.42), [0, 0, 1])] : near ? [[1.8, 1.8, 1.8, 1.75, 1.65][active], aim[0], aim[1], aim[2] + (active < 3 ? 1.5 : 0.95)] : [now.zoom, 0, 0, -3.4 + 3.7 * clamp((1 - now.zoom) / 0.38)]; if (!shot) shot = goal; shot = shot.map((x, i) => x + (goal[i] - x) * (near || shot[0] > 1.01 ? ease : 1));
      rise += ((near ? 0 : 1) - rise) * ease; const pot = now.pot * rise * smooth(risen); root.scale.setScalar(shot[0]); root.position.set(-shot[0] * shot[1], -shot[0] * shot[2], -3.4 - shot[0] * shot[3]);
      root.updateMatrixWorld(); view.copy(camera.position); root.worldToLocal(view).sub(new T.Vector3(...P[C1])).normalize(); eye[0] = view.x; eye[1] = view.y; eye[2] = view.z;

      /* 항을 보이는 동안 그 항의 변수(길이, 각, 비틀림각, 거리)를 늘렸다 줄인다. 힘은 늘 제자리로 되돌리는 쪽이다 */
      sway = active < 0 ? 0 : Math.sin(2 * Math.PI * clamp((turnOfTerm(reveal, active) - 0.22) / 0.74)); if (sway) flex[active]();
      for (let i = 0; i < A; i++) occ.value[i].set(P[i][0], P[i][1], P[i][2], rad[i] * big(i));

      body.set(P, active >= 0 ? (i) => (pick(i) || (active === 3 && vdw.pair?.[2] === i) || (active >= 4 && (i === ION || meta.el[i] === "O")) ? col[i] : mixc(col[i], paper, C.mute * Math.min(1, reveal / 0.03))) : hush ? (i) => (pick(i) ? col[i] : mixc(col[i], paper, C.mute * hush)) : tone, big); body.show(1 - 0.68 * now.fade, 0.3 * now.fade);
      core.set([P[ION]], () => (active >= 0 && active !== 4 && !(active === 3 && vdw.pair?.[2] === ION) ? mixc(col[ION], paper, 0.5) : col[ION]), () => into[6]); core.show(1);
      const seen = Math.max(now.far * (step === 4 ? 1 : 0.55), now.end); if (seen > 0.01) { const f = clamp((t - start) * SUB, 0, count - 1.001), i = Math.floor(f), Q = others.map((o) => V.mid(o[i], o[i + 1], f - i)); Q.forEach((_, g) => enter(Q, [g], fillIn("b" + g, 0.04 + 0.13 * g))); peers.set(Q, () => col[ION], (g) => settled.get("b" + g)); } peers.show(seen);
      const old = now.ghost > 0.01 && step === 2 && !quick && t > a + 0.05; if (old && ghostKey !== `${k}`) { ghostKey = `${k}`; for (let i = 0; i < A; i++) at(a, i, G[i]); ghost.set(G, (i) => mixc(col[i], paper, dark ? 0 : 0.35)); } ghost.show(old ? 0.5 * now.ghost : 0);

      const room = queue.map((q, g) => fillIn("c" + g, 0.9 * q)); if (now.far > 0.01) { const w = (i, x) => { const q = far[(j * F + i) * 3 + x], r = far[((j + 1) * F + i) * 3 + x]; return (q + (r - q) * u) / 65535 * 32 - 16; }; for (let i = 0; i < F; i++) for (let x = 0; x < 3; x++) crowdAt[i][x] = w(i, x); flock.forEach((ids, g) => enter(crowdAt, ids, room[g])); crowd.set(crowdAt, (i) => pale[i], (i) => room[meta.fres[i]]); } crowd.show(now.far > 0.01 ? C.crowd[1] * now.far : 0);

      line.begin(); fill.begin(); arrow.begin(); for (const q of shells) q.material.uniforms.alpha.value = 0;
      for (const [q, r] of edges) line.add(q, r, INK, 0.5 * now.box, 0.022);

      /* 속도(청록)와 힘(파랑) */
      const lift = (i, d) => V.add(P[i], V.unit(d), rad[i] * 0.94), lengthV = (v, i) => arrowLength(v, scaleV[i], 1.5), lengthF = (f, i) => arrowLength(f, scaleF[i], 1.5), wide = (i) => (i === ION ? 1.5 : meta.el[i] === "H" ? 0.85 : 1), sum = reveal < 0 ? 1 : span(reveal, SUM, SUM + 0.1);
      const before = step === 2 && !quick ? a + D0 * leg : step === 3 && k === 0 ? b - D0 : a, after = step === 2 && !quick ? before + D0 : b, next = step === 2 && !quick && leg < 3 ? span(walk - leg, 0.8, 1) : 0;
      if ((now.vel > 0.02 || now.force > 0.02) && lap === null && step < 4) for (let i = 0; i < A; i++) {
        const [v0, f0] = vec(before, i), [v1, f1] = vec(after, i), H = meta.el[i] === "H", size = wide(i);
        if (step === 3 && !quick) {
          /* 4단계: 새 위치의 힘이 그려지고, 옛 힘과 새 힘을 합한 만큼 속도가 돌아간다 */
          const o = lengthV(v0, i), w = lengthV(v1, i), from = lift(i, o), tip = V.add(from, o), to = V.add(lift(i, w), w), turn = span(p, 0.50, 0.76), g = lengthF(f0, i), h = lengthF(f1, i), d = V.sub(to, tip), bold = pick(i) || i === ION ? 1 : 1 - 0.82 * hush, gone = 1 - span(p, 0.78, 0.88);
          if (!H || pick(i)) { arrow.add(lift(i, g), g, mixc(BLUE, paper, 0.5), bold * now.force * (1 - span(p, 0.24, 0.34)), size); arrow.add(lift(i, h), V.mul(h, span(p, 0.02, 0.22)), BLUE, bold * now.force, size); if (V.len(d) > 0.12) arrow.add(tip, V.mul(d, span(p, 0.28, 0.46)), BLUE, bold * now.force * gone, 0.8 * size); }
          if (turn > 0 && (!H || pick(i))) arrow.add(from, o, mixc(TEAL, paper, 0.55), 0.7 * bold * now.vel * gone, size); arrow.add(V.mid(from, lift(i, w), turn), V.mid(o, w, turn), TEAL, bold * now.vel, size); continue;
        }
        const turn = quick && step === 3 ? smooth(p) : next, va = lengthV(V.mid(v0, v1, turn), i), fa = lengthF(V.mid(f0, f1, turn), i), born = step === 0 ? span(early, 0.58 + 0.32 * luck(i), 0.66 + 0.32 * luck(i)) : 1;
        if (V.len(va) > 0.03) arrow.add(lift(i, va), V.mul(va, born), TEAL, now.vel, size);
        if (V.len(fa) > 0.03 && (step === 1 || !H)) arrow.add(lift(i, fa), V.mul(fa, sum), BLUE, now.force * sum, size);
        if (old) { let q = G[i]; const m = Math.ceil((t - a) / 1.5); for (let x = 1; x <= m; x++) { const r = at(a + (t - a) * x / m, i); line.add(q, r, PURPLE, 0.9 * now.ghost, 0.03); q = r; } for (let x = 1; x <= leg; x++) { const r = at(a + D0 * x, i); line.add(V.add(r, eye, 0.01), V.add(r, [0.002, 0, 0]), PURPLE, now.ghost, H ? 0.05 : 0.075); } }
      }
      if (step === 0 && early > 0.55) hop.forEach((d, i) => { const l = luck(i + 40), e = span(early, 0.56 + 0.34 * l, 0.64 + 0.34 * l), v = arrowLength(d, 0.8, 1.5); if (e > 0) arrow.add(V.add(crowdAt[i], V.unit(v), meta.r[meta.fel[i]]), V.mul(v, e), mild, 0.9 * now.far, 1.05); });
      /* 식의 항도 그림과 같은 때에 빛나고, 모두 더할 때는 다섯이 함께 빛난다 */
      if (step === 1) ctx.beat(reveal >= 0 && !still ? terms.map((_, i) => (reveal < SUM ? turnOfTerm(reveal, i) : (reveal - SUM) / 0.16)) : undefined);
      /* 1: 속도가 생길 때 운동 에너지. 3: 걸음마다 지금 위치, 속도, 힘, 새 위치의 차례. 4: 새 힘과 두 힘의 합, 이어서 새 속도. 5: 변위가 자랄 때 평균제곱변위, 이어서 확산 계수 */
      const turnOf = (x, a, b) => (x - a) / (b - a), again = (x) => (leg && x <= 0 ? 1 : x); pulse = quick ? pulse + dt : 0;
      if (step !== 1 || quick) ctx.beat(still ? undefined : quick ? (k === n - 1 ? [1, 1, 1] : [1, ...Array(2).fill(0.1 + 0.88 * (0.5 - 0.5 * Math.cos(pulse * 2 * Math.PI / 1.3)))])
        : step === 0 ? [turnOf(early, 0.56, 0.98)] : step === 2 ? [turnOf(pace, 0.70, 0.98), turnOf(pace, -0.04, 0.20), turnOf(pace, 0.10, 0.48), turnOf(pace, 0.42, 0.80)].map(again)
        : step === 3 ? [turnOf(p, 0.48, 0.84), undefined, turnOf(p, 0.01, 0.48)] : [turnOf(p, 0.01, 0.72), turnOf(p, 0.68, 0.98)]);
      if (reveal >= 0) { if (vdw.k !== k) { vdw.k = k; vdw.pair = null; } terms.forEach((f, i) => { const from = CUT[i], g = span(reveal, from, from + 0.05), out = 1 - span(reveal, CUT[i + 1] - 0.012, CUT[i + 1] + 0.02), rest = 1 - 0.35 * (1 - out); if (g > 0) f(g * rest * Math.min(1, now.pot * 1.2), g, still ? 0 : g * out, vdw); }); }

      /* 이온에서 지형으로 내린 선과, 지형 위의 자리 */
      const [x, y, z] = P[ION], h0 = surf(j, x, y), h1 = surf(j + 1, x, y), floor = FLOOR + (h0 + (h1 - h0) * u) * pot; line.add([x, y, z - rad[ION]], [x, y, floor], PURPLE, 0.6 * pot, 0.02); Z.mark.value.set(x, y, pot);
      if (height) { Z.a.value = wells[j]; Z.b.value = wells[j + 1]; Z.la.value = lights[j]; Z.lb.value = lights[j + 1]; } Z.w.value = u; Z.grow.value = pot; Z.show.value = Math.min(1, pot * 1.6); land.visible = pot > 0.01;
      width.value = 0.036 + 0.018 * now.end; trail.forEach((q, i) => { q.now.value = t; q.show.value = now.trail * (i === 2 ? pot : i ? 1 - now.end : 1 + 0.4 * now.end); }); for (const q of kin) { q.now.value = t; q.show.value = 1.7 * now.end; } for (const q of [...trail, ...kin]) q.tint.value.set(...mixc(PURPLE, TRACE, now.end)); if (pot > 0.01) dwell(t);

      /* 결과: 이온이 움직이는 동안 시작 자리와 지금 자리를 곧은 화살표로 잇는다 */
      const top = now.end > 0.5, trim = 1 - 0.42 * now.end; core.lift(top, trim); peers.lift(top, trim); origin.lift(true, 0.42); arrow.mesh.renderOrder = top ? 8.8 : 4; curtain.visible = top; for (const q of [trail[0], ...kin]) q.mesh.renderOrder = top ? 8.7 : 3.5;
      const lines = [mine, ...others]; if (now.end > 0.02) { origin.set(lines.map((o) => o[0]), () => mixc(PURPLE, paper, 0.45)); const f = clamp((t - start) * SUB, 0, count - 1.001), i = Math.floor(f); lines.forEach((o) => { const d = V.sub(V.mid(o[i], o[i + 1], f - i), o[0]), l = V.len(d) - 0.2 - rad[ION] * trim, w = V.unit(d); if (l > 0.05) arrow.add(V.add(o[0], w, 0.2), V.mul(w, l), DEEP, now.end, 2.7); }); } origin.show(now.end > 0.02 ? now.end : 0);
      line.end(); fill.end(); arrow.end();
    }
    /* 지형이 다 오기 전에는 2단계부터의 시계를 세워 둔다 */
    return { update, ready: (k, step) => step === 0 || !!height, dispose() { gone = true; for (const q of [...wells, ...lights, stayTex, blank]) q.dispose(); } };
  },
};
