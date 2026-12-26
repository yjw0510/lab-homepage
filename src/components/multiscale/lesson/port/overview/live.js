/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/overview/live.js by integration/port.mjs. Edit it there. */
import { fetchLesson as fetch } from "../../read";
/* 개관의 네 장면을 화면에서 바로 그린다. 구도와 박자, 물체의 색은 shared/overview/의 Blender 장면과 같고, 지형의 색은 kit.js의 SHADE이다. 자료는 shared/overview/export.py가 만들고, DFT의 밀도와 퍼텐셜은 네 화면의 자료를 함께 쓴다.
   live(canvas, { base, dark }) → { draw(장면, 초), place(칸 목록), dispose } */
import { T, glsl, watch, relief, slices, clamp, SHADE, STOPS } from "../kit.js";
const R = 9.1, FLOOR = -9.4, DEEP = 2.8, RW = 1, EXT = 19.2, A0 = (-90 - 20.7 - 120) * Math.PI / 180, RESET = 17, BEATS = [20, 15, 11], STEPS = 3, EYE = new T.Vector3(14, -37, 29.8).normalize();
const HEX = {
  dark: { Zn: "#a39ab8", N: "#6b87e0", C: "#8f8478", H: "#efe9df", O: "#cf6358", ion: "#a68fd2", purple: "#a98bd6", red: "#e0807a", blue: "#8aa8e6", inner: "#a387c4", outer: "#74ad88", ink: "#c9c5ba", plate: "#464544", rim: "#8b8780", guide: "#6a5788", old: "#7d66ab", side: "#2a2825" },
  light: { Zn: "#8f86a3", N: "#3f5cb5", C: "#3a3533", H: "#efe9df", O: "#b4483f", ion: "#8f76b8", purple: "#745399", red: "#a93838", blue: "#2f55a4", inner: "#745399", outer: "#669974", ink: "#1b1b1b", plate: "#f4ede2", rim: "#736b66", guide: "#a894bd", old: "#cab8de", side: "#d3cabb" } };
/* 어두운 바탕의 원판은 네 화면보다 밝으므로, 평평하고 얕은 곳의 색 셋을 판에 맞춘다 */
const PLATE = ["#424140", "#43392a", "#523c1c"];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255), blend = (a, b, x) => a.map((v, i) => v + (b[i] - v) * x), ease = (x) => { x = clamp(x); return x * x * x * (10 + x * (6 * x - 15)); }, vec = (a) => `vec3(${a.map((x) => x.toFixed(4)).join()})`;

/* 박자: 들어옴 → 되풀이 세 번 → 쉼. 장 번호는 초당 24장으로 센 값이지만 소수도 받는다 */
function when(f) { if (f < RESET) return [-1, f / RESET]; f -= RESET; for (let k = 0; k < STEPS; k++) { if (f < BEATS[k]) return [k, f / BEATS[k]]; f -= BEATS[k]; } return [STEPS, 0]; }
function between(f, a, b) { const [k, p] = when(f); return k === STEPS ? [STEPS, STEPS, 0] : k < 0 ? [STEPS, 0, ease((p - a * 0.5) / (1 - 0.4 * (1 - a)))] : [k, k + 1, ease((p - a) / (b - a))]; }
const pulse = (f) => { const [k, p] = when(f); return k === STEPS ? 0 : Math.sin(Math.PI * p) ** 2; };

/* 양 끝의 굵기와 색이 다른 캡슐을 한꺼번에 그린다. 공은 길이가 0인 캡슐이다. 굵기가 음수이면 그 끝을 평평하게 자른다(화살촉) */
const SHAPE = (() => { const n = 16, cap = 5, pos = [], idx = []; for (let e = 0; e < 2; e++) for (let i = 0; i <= cap; i++) { const a = (e ? i : cap - i) / cap * Math.PI / 2; for (let j = 0; j <= n; j++) pos.push(j / n * 2 * Math.PI, (e ? 1 : -1) * a, e); } for (let i = 0; i < 2 * cap + 1; i++) for (let j = 0; j < n; j++) { const p = i * (n + 1) + j, q = p + n + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); } return { pos, idx }; })();
class Batch {
  constructor(scene, max) {
    this.n = 0; this.max = max; const g = this.g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(SHAPE.pos, 3)); g.setIndex(SHAPE.idx);
    this.buf = ["A", "B", "P", "Q"].map((name) => { const a = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; });
    const m = this.mesh = watch(new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: {},
      vertexShader: `in vec4 A,B,P,Q; out vec3 n,p; out vec4 c; void main(){ vec3 d=B.xyz-A.xyz; float L=length(d); vec3 u=L>1e-4?d/L:vec3(0.,0.,1.), s=normalize(cross(u,abs(u.z)<.9?vec3(0.,0.,1.):vec3(1.,0.,0.))), t=cross(u,s); float e=position.z, k=mix(A.w,B.w,e), r=abs(k), cy=cos(position.y), sy=sin(position.y), sl=L>1e-4?(abs(A.w)-abs(B.w))/L:0.; vec3 o=s*cos(position.x)+t*sin(position.x);
  n=normalize(o*cy+u*(sy+sl*cy)); if(k<0.) { n=position.y<-.01?-u:n; sy=0.; } p=mix(A.xyz,B.xyz,e)+(o*cy+u*sy)*r; c=mix(P,Q,e); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; uniform vec3 eye; in vec3 n,p; in vec4 c; out vec4 color; ${glsl.TONE}${glsl.SKY} void main(){ vec3 N=normalize(n); color=vec4(out8(skin(c.rgb,day(N)*c.a,N,normalize(eye-p))),1.); }` }))); m.frustumCulled = false; scene.add(m);
  }
  start() { this.n = 0; return this; }
  add(a, b, ra, rb, ca, cb = ca, ao = 1, bo = ao) { if (this.n >= this.max) return; const i = 4 * this.n++, [A, B, P, Q] = this.buf.map((x) => x.array); A[i] = a[0]; A[i + 1] = a[1]; A[i + 2] = a[2]; A[i + 3] = ra; B[i] = b[0]; B[i + 1] = b[1]; B[i + 2] = b[2]; B[i + 3] = rb; P[i] = ca[0]; P[i + 1] = ca[1]; P[i + 2] = ca[2]; P[i + 3] = ao; Q[i] = cb[0]; Q[i + 1] = cb[1]; Q[i + 2] = cb[2]; Q[i + 3] = bo; }
  ball(p, r, c, ao = 1) { this.add(p, p, r, r, c, c, ao); }
  arrow(p, d, r, c) { const l = Math.hypot(...d); if (l < 0.02) return; r *= Math.min(1, l / 0.55); const h = Math.min(l * 0.5, 5.2 * r), at = (s) => p.map((v, i) => v + d[i] * s / l); this.add(p, at(l - h), r, r, c); this.add(at(l - h), at(l), -2.7 * r, 0.03 * r, c); }
  end() { this.g.instanceCount = this.n; this.mesh.visible = this.n > 0; for (const a of this.buf) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; } }
}

export async function live(canvas, { base = "", dark = false }) {
  const col = Object.fromEntries(Object.entries(HEX[dark ? "dark" : "light"]).map(([k, h]) => [k, rgb(h)])), shade = SHADE[dark ? "dark" : "light"], ramp = STOPS.map((s, i) => [-s * DEEP, (dark && PLATE[i]) || shade.down[i]]);
  const file = async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${r.status} ${f}`); return r; }, [J, bin, meta, rho, flat, pot] = await Promise.all([file("live.json").then((r) => r.json()), ...["live.bin", "../dft/meta.json", "../dft/rho-1.bin", "../dft/flat-1.bin", "../dft/v.bin"].map((f, i) => file(f).then((r) => (i === 1 ? r.json() : r.arrayBuffer())))]);
  const i16 = ([o, n]) => Float32Array.from(new Int16Array(bin, o, n), (v) => v / 1000), u16 = ([o, n]) => new Uint16Array(bin, o, n), half = T.DataUtils.fromHalfFloat, left = J.left;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); renderer.autoClear = false; renderer.setClearColor(0, 0); renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setScissorTest(true);
  const camera = new T.PerspectiveCamera(2 * Math.atan(11.6 / 62) * 180 / Math.PI, 1, 20, 120); camera.up.set(0, 0, 1); camera.position.set(0, 0, -4.55).addScaledVector(EYE, 62); camera.lookAt(0, 0, -4.55); camera.updateMatrixWorld();
  const P3 = (a, i) => [a[3 * i], a[3 * i + 1], a[3 * i + 2]], mixed = (a, b, x) => [a[0] + (b[0] - a[0]) * x, a[1] + (b[1] - a[1]) * x, a[2] + (b[2] - a[2]) * x], trash = [];

  /* 원판의 테: 눈금 예순 개와, 되풀이가 나아간 만큼 차는 호 */
  function dial(scene) {
    const U = { arc: { value: new T.Vector2(0, 0) } }, top = new T.Mesh(new T.RingGeometry(R - 0.12, R + RW, 240, 1), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, vertexShader: "out vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `precision highp float; uniform vec2 arc; in vec2 q; out vec4 color; ${glsl.TONE} float band(float d,float w){ float g=max(fwidth(d),1e-4); return clamp((w-abs(d))/g+.5,0.,1.); }
void main(){ float r=length(q), a=mod(atan(q.y,q.x)-(${A0.toFixed(5)}),6.283185), s=a/.1047198, i=floor(s+.5), d=(s-i)*.1047198*r, big=mod(i,5.)<.5?1.:0., in_=step(${(R + 0.26).toFixed(2)}+.14*(1.-big),r)*step(r,${(R + 0.72).toFixed(2)});
  vec3 c=${vec(col.plate)}; c=mix(c,big>.5?${vec(col.ink)}:${vec(col.rim)},band(d,big>.5?.055:.026)*in_); c=mix(c,${vec(col.rim)},band(r-${R.toFixed(2)},.035)); float on=arc.y-arc.x>1e-3&&a>=arc.x&&a<=arc.y?1.:0.; c=mix(c,${vec(col.purple)},band(r-${(R + 0.5).toFixed(2)},.085)*on); color=vec4(out8(lin(c)*.98),1.); }` }));
    top.position.z = FLOOR + 0.004; scene.add(top);
    const side = new T.Mesh(new T.CylinderGeometry(R + RW, R + RW - 0.12, 0.34, 200, 1, true), new T.MeshBasicMaterial({ color: HEX[dark ? "dark" : "light"].side })); side.rotation.x = Math.PI / 2; side.position.z = FLOOR - 0.17; scene.add(side);
    return (f, batch) => { const [k, p] = when(f), st = 2 * Math.PI / STEPS, [a, b] = k === STEPS ? [0, 2 * Math.PI] : k < 0 ? [ease(p) * 2 * Math.PI, 2 * Math.PI] : [0, (k + ease(p / 0.8)) * st]; U.arc.value.set(a, b); batch.ball([(R + 0.5) * Math.cos(A0 + b), (R + 0.5) * Math.sin(A0 + b), FLOOR + 0.2], 0.3, col.purple); };
  }
  /* 129×129 깊이표 네 장으로 된 지형. height는 점 아래의 높이를 돌려준다 */
  function ground(scene, maps, extra = {}) {
    const well = relief({ maps, extent: EXT, z: FLOOR, rings: 120, seg: 240, line: shade.line[0], ramp, step: 0.35, height: `-${DEEP.toFixed(1)}*v`, ...extra }); scene.add(well.mesh); return well;
  }
  const tables = (ref) => { const raw = u16(ref), n = 129, all = slices(raw, n); trash.push(...all); return { maps: all, at: (k, x, y) => half(raw[k * n * n + Math.round((y / EXT + 0.5) * (n - 1)) * n + Math.round((x / EXT + 0.5) * (n - 1))]) }; };
  const drop = (b, p, z, top) => { b.add([p[0], p[1], p[2] - top], [p[0], p[1], z], 0.024, 0.024, col.guide); b.ball([p[0], p[1], z + 0.02], 0.085, col.purple); };

  const scenes = [
    /* DFT: 전자가 가운데 고리와 바깥 고리 사이를 오가며 수렴한다. 밀도는 로그에서 두 벌 사이를 잇는다(s = 1과 −0.5의 밀도) */
    () => {
      const scene = new T.Scene(), still = new Batch(scene, 260), b = new Batch(scene, 40), ring = dial(scene), [nx, ny, nz] = meta.grid, size = nx * ny * nz, raw = new Uint16Array(rho), S = [left[0], -left[1], left[2], -left[3]].map((v) => v);
      const rad = { Zn: 0.44, N: 0.25, C: 0.235, H: 0.165 }, at = meta.atoms; still.start(); at.forEach(([e, x, y, z]) => still.ball([x, y, z], rad[e], col[e])); at.forEach(([e, x, y], i) => at.slice(i + 1).forEach(([h, u, v]) => { const d = Math.hypot(x - u, y - v), H = e === "H" || h === "H"; if (d < (e === "Zn" || h === "Zn" ? 2.1 : H ? 1.25 : 1.6)) { const m = [(x + u) / 2, (y + v) / 2, 0], r = H ? 0.11 : 0.135; still.add([x, y, 0], m, r, r, col[e]); still.add(m, [u, v, 0], r, r, col[h]); } })); still.end();
      const vol = [0, 1].map((k) => { const t = new T.Data3DTexture(raw.subarray(k * size, (k + 1) * size), nx, ny, nz); t.format = T.RedFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; trash.push(t); return t; }), sheets = slices(new Uint16Array(flat), meta.flat, 2); trash.push(...sheets);
      const U = { a: { value: vol[0] }, b: { value: vol[1] }, k: { value: 0 }, tint: { value: 0 }, flip: { value: 1 }, fa: { value: sheets[0] }, fb: { value: sheets[1] } }, bright = dark ? "vec3(.62,.50,.84),vec3(.66,.44,.98)" : "vec3(.50,.39,.67),vec3(.36,.20,.58)";
      const film = watch(new T.Mesh(new T.BoxGeometry(16.6, 16.6, 3.2), new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.BackSide, uniforms: U, vertexShader: "out vec3 at; void main(){ at=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `precision highp float; precision highp sampler3D; uniform sampler3D a,b; uniform float k,tint,flip; uniform vec3 eye; in vec3 at; out vec4 color; ${glsl.TONE}${glsl.SKY}
float R(vec3 x){ vec3 c=x/vec3(19.2,19.2,6.4)*(1.-1./vec3(textureSize(a,0)))+.5; return pow(max(texture(a,c).r,1e-3),k)*pow(max(texture(b,c).r,1e-3),1.-k)-.3037; }
void main(){ vec3 d=normalize(at-eye), room=vec3(8.3,8.3,1.6), t0=(-room-eye)/d, t1=(room-eye)/d, m=min(t0,t1), M=max(t0,t1); float s=max(max(m.x,m.y),m.z), e=min(M.x,min(M.y,M.z)); if(e<=s) discard; float t=s, r0=R(eye+d*s); vec4 o=vec4(0.);
  for(int i=0;i<70;i++){ if(t>=e) break; float h=clamp(abs(r0)*1.6,.07,.8), n=min(t+h,e); float r=R(eye+d*n); if(r*r0<0.){ float u=t,v=n,fu=r0; for(int q=0;q<5;q++){ float w=.5*(u+v),f=R(eye+d*w); if(f*fu<0.) v=w; else { u=w; fu=f; } } vec3 y=eye+d*v; const float E=.13; vec3 N=-normalize(vec3(R(y+vec3(E,0,0))-R(y-vec3(E,0,0)),R(y+vec3(0,E,0))-R(y-vec3(0,E,0)),R(y+vec3(0,0,E))-R(y-vec3(0,0,E)))); if(dot(N,d)>0.) N=-N;
      float g=tanh((15.21-dot(y.xy,y.xy))/10.14)*flip, z=tint*smoothstep(.05,.5,abs(g)); vec3 c=mix(mix(${bright},tint*.5),g>0.?${dark ? "vec3(.70,.50,1.)" : "vec3(.36,.20,.58)"}:${vec(col.red)},z); float F=pow(1.-abs(dot(N,d)),1.9), al=mix(.12+.24*z,.78,F); vec3 q=out8(skin(c,day(N),N,-d)); o.rgb+=(1.-o.a)*al*q; o.a+=(1.-o.a)*al; } r0=r; t=n; if(o.a>.97) break; }
  if(o.a<.004) discard; color=vec4(o.rgb/o.a,o.a); }` }))); film.renderOrder = 1; scene.add(film);
      const sheet = new T.Mesh(new T.CircleGeometry(9.4, 120), new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: U, vertexShader: "out vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
        fragmentShader: `precision highp float; uniform sampler2D fa,fb; uniform float k; in vec2 q; out vec4 color;
/* 표의 열여섯 칸으로 매끄럽게 읽는다. 네 칸만 읽으면 로그를 씌운 등고선이 칸마다 꺾인다 */
float cub(sampler2D t,vec2 c){ vec2 s=vec2(textureSize(t,0)),x=c*s-.5,i=floor(x),f=x-i,f2=f*f,f3=f2*f,w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w3=f3/6.,g0=w0+w1,g1=1.-g0,h0=(i-.5+w1/g0)/s,h1=(i+1.5+w3/g1)/s; return g0.y*(g0.x*texture(t,h0).r+g1.x*texture(t,vec2(h1.x,h0.y)).r)+g1.y*(g0.x*texture(t,vec2(h0.x,h1.y)).r+g1.x*texture(t,h1).r); }
void main(){ vec2 c=q/19.2*(1.-1./vec2(textureSize(fa,0)))+.5; float r=3.*(k*log(max(cub(fa,c),1e-3))+(1.-k)*log(max(cub(fb,c),1e-3))), f=(r-log(.0022))/log(1.85), g=max(length(vec2(dFdx(f),dFdy(f))),1e-4), d=abs(fract(f+.5)-.5)/g, big=abs(mod(floor(f+.5),4.))<.5?1.:0., w=mix(.30,.62,big);
  float l=(1.-smoothstep(w,w+.85,d))*(1.-smoothstep(.34,.50,g))*smoothstep(-.6,.1,f), t=clamp(f/9.,0.,1.); color=vec4(mix(${vec(col.purple)},${dark ? "vec3(.86,.78,.99)" : "vec3(.22,.12,.35)"},t),l*.92); }` })); sheet.renderOrder = 2; scene.add(sheet);
      const v = slices(new Uint16Array(pot), meta.vgrid); trash.push(...v); const raw2 = new Uint16Array(pot, (v.length - 1) * meta.vgrid ** 2 * 2), slosh = { value: 0 }, well = ground(scene, [v.at(-1)], { rings: 150, seg: 300, head: "uniform float slosh;", uniforms: { slosh }, height: `${DEEP.toFixed(1)}*tanh(v*(1.-slosh*tanh((15.21-dot(p,p))/10.14))/9.)*smoothstep(9.1,8.2,length(p))` });
      const poles = at.filter(([e]) => e === "Zn" || e === "N"), g0 = (x, y) => Math.tanh((15.21 - x * x - y * y) / 10.14), n = meta.vgrid;
      return { scene, frame(f) { let [i, j, x] = between(f, 0, 0.62); const s = S[i] + (S[j] - S[i]) * x; U.k.value = (s + 0.5) / 1.5; U.tint.value = pulse(f) * (Math.abs(S[j] - S[i]) / 1.48) ** 0.8; U.flip.value = Math.sign(S[j] - S[i]) || 1; [i, j, x] = between(f, 0.32, 1); slosh.value = 0.38 * Math.tanh(1.7 * (S[i] + (S[j] - S[i]) * x)); well.set({}); b.start(); ring(f, b);
        for (const [, X, Y] of poles) { const w = half(raw2[Math.round((Y / EXT + 0.5) * (n - 1)) * n + Math.round((X / EXT + 0.5) * (n - 1))]); drop(b, [X, Y, 0], FLOOR + DEEP * Math.tanh(w * (1 - slosh.value * g0(X, Y)) / 9), 0.45); } b.end(); } };
    },
    /* MLFF: 이웃의 정보가 안쪽으로 모이고, 예측한 힘(파랑)이 기준값(빨강)에 겹쳐 간다 */
    () => {
      const scene = new T.Scene(), still = new Batch(scene, 400), b = new Batch(scene, 2600), ring = dial(scene), m = J.mlff, X = i16(m.x), n = m.t.length, rad = { N: 0.7, O: 0.39, H: 0.25 }, ink = { N: col.ion, O: col.O, H: col.H }, r = [...m.t].map((e) => rad[e]), F = i16(m.f), Q = i16(m.ref), land = tables(m.land), well = ground(scene, land.maps);
      still.start(); for (let i = 0; i < n; i++) still.ball(P3(X, i), r[i], ink[m.t[i]]); for (let i = 0; i < m.bonds.length; i += 2) { const [p, q] = [m.bonds[i], m.bonds[i + 1]], a = P3(X, p), c = P3(X, q), h = mixed(a, c, 0.5); still.add(a, h, 0.165, 0.165, ink[m.t[p]]); still.add(h, c, 0.165, 0.165, ink[m.t[q]]); }
      const z0 = X[2]; for (let i = 0; i < 120; i++) { const p = (k) => [m.cut * Math.cos(k / 60 * Math.PI), m.cut * Math.sin(k / 60 * Math.PI), z0]; still.add(p(i), p(i + 1), 0.03, 0.03, col.purple); } still.end();
      const shell = watch(new T.Mesh(new T.SphereGeometry(m.cut, 96, 48), new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, uniforms: {}, vertexShader: "out vec3 n,p; void main(){ n=normal; p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `precision highp float; uniform vec3 eye; in vec3 n,p; out vec4 color; void main(){ float f=pow(1.-max(dot(normalize(n),normalize(eye-p)),0.),1.9); color=vec4(${vec(blend(col.purple, dark ? [0.75, 0.68, 0.9] : [0.72, 0.66, 0.82], 0.5))},.02+.36*f); }` }))); shell.position.z = z0; shell.renderOrder = 2; scene.add(shell);
      const paths = m.paths.map(([i, j, late]) => { let a = P3(X, i), c = P3(X, j); const l = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]); return { a: mixed(a, c, r[i] * 0.9 / l), c: mixed(a, c, 1 - r[j] * 0.9 / l), late }; }), seg = 12;
      return { scene, frame(f) { b.start(); ring(f, b); const [k, p] = when(f), on = k >= 0 && k < STEPS, g = left[clamp(k, 0, STEPS)] ** 0.25;
        for (const { a, c, late } of paths) { const x = (p / 0.5) * 3 - late, z = (s) => (on ? Math.exp(-(((s - (x * 1.5 - 0.25)) / 0.17) ** 2)) : 0); for (let i = 0; i < seg; i++) { const s = i / seg, u = (i + 1) / seg, e = z(s), h = z(u); b.add(mixed(a, c, s), mixed(a, c, u), 0.038 + 0.085 * e * g, 0.038 + 0.085 * h * g, blend(col.rim, col.purple, e), blend(col.rim, col.purple, h)); } }
        const [i, j, x] = between(f, 0.45, 1); for (let q = 0; q < n; q++) { const v = [0, 1, 2].map((c) => F[(i * n + q) * 3 + c] + (F[(j * n + q) * 3 + c] - F[(i * n + q) * 3 + c]) * x), w = P3(Q, q), at = P3(X, q), from = (d) => { const l = Math.hypot(...d) || 1; return at.map((c, h) => c + d[h] / l * r[q] * 0.92); }; b.arrow(from(v), v, 0.098, col.blue); if (Math.hypot(v[0] - w[0], v[1] - w[1], v[2] - w[2]) > 0.08) b.arrow(from(w), w, 0.072, col.red); }
        const [s, e, y] = between(f, 0.28, 0.82); well.set({ k: s, w: y }); well.uniforms.b.value = land.maps[e]; for (const q of m.inner) { const a = P3(X, q); drop(b, a, FLOOR - DEEP * (land.at(s, a[0], a[1]) * (1 - y) + land.at(e, a[0], a[1]) * y), 0.3); } b.end(); } };
    },
    /* 전원자: 짧은 시간만큼 옮기는 일을 되풀이하면 자취가 쌓이고 지형이 자리를 잡는다 */
    () => {
      const scene = new T.Scene(), b = new Batch(scene, 2400), ring = dial(scene), m = J.md, n = m.n, com = i16(m.com), quat = i16(m.quat), ion = i16(m.ion), ions = ion.length / n / 3, S = 0.665, rad = { C: 0.225 * S, O: 0.31 * S, H: 0.155 * S }, land = tables(m.land), well = ground(scene, land.maps), body = m.mol.map((o) => ({ x: i16(o.x), e: [...o.e], b: o.b })), key = (a, who, t, w) => { const i = Math.min(n - 2, Math.floor(t)), f = t - i, at = (who * n + i) * w, o = []; for (let c = 0; c < w; c++) o.push(a[at + c] + (a[at + w + c] - a[at + c]) * f); return o; };
      /* 자취는 각지지 않게 네 자리를 지나는 곡선(캣멀·롬)으로 읽는다 */
      const spot = (w, i) => P3(ion, w * n + clamp(i, 0, n - 1)), arc = (w, u) => { const i = Math.min(n - 2, Math.floor(u)), f = u - i, [a, c, d, e] = [spot(w, i - 1), spot(w, i), spot(w, i + 1), spot(w, i + 2)]; return a.map((_, k) => 0.5 * (2 * c[k] + (d[k] - a[k]) * f + (2 * a[k] - 5 * c[k] + 4 * d[k] - e[k]) * f * f + (3 * c[k] - a[k] - 3 * d[k] + e[k]) * f * f * f)); };
      const T_ = m.stop.map((v) => v * (n - 1.001)), V = new T.Vector3(), q0 = new T.Quaternion(), q1 = new T.Quaternion();
      return { scene, frame(f) { b.start(); ring(f, b); const [k, ph] = when(f), [i, j, x] = between(f, 0, 0.8), back = k < 0 ? x : 0, t = k < 0 ? n - 1.001 : T_[i] + (T_[j] - T_[i]) * x;
        body.forEach((o, w) => { let p = key(com, w, t, 3); q0.fromArray(key(quat, w, t, 4)).normalize(); if (back) { p = mixed(p, key(com, w, 0, 3), back); q0.slerp(q1.fromArray(key(quat, w, 0, 4)).normalize(), back); } const pts = o.e.map((_, a) => V.fromArray(o.x, a * 3).applyQuaternion(q0).toArray().map((v, c) => v + p[c])); pts.forEach((a, h) => b.ball(a, rad[o.e[h]], col[o.e[h]])); for (let h = 0; h < o.b.length; h += 2) { const [a, c] = [o.b[h], o.b[h + 1]], mid = mixed(pts[a], pts[c], 0.5); b.add(pts[a], mid, 0.135 * S, 0.135 * S, col[o.e[a]]); b.add(mid, pts[c], 0.135 * S, 0.135 * S, col[o.e[c]]); } });
        const [s, e, y] = between(f, 0.32, 1); well.set({ k: s, w: y }); well.uniforms.b.value = land.maps[e]; const tail = k < 0 ? ease((ph - 0.15) / 0.85) * (n - 1.001) : 0;
        for (let w = 0; w < ions; w++) { const at = (u) => arc(w, u), end = at(t), head = back ? mixed(end, at(0), back) : end; if (t - tail > 0.6) { const N = Math.max(6, Math.round((t - tail) * 3)); let a = at(tail); for (let h = 1; h <= N; h++) { const z = h / N, c = at(tail + (t - tail) * z), y0 = (h - 1) / N; b.add(a, c, 0.08 + 0.055 * y0 ** 1.5, 0.08 + 0.055 * z ** 1.5, blend(col.old, col.purple, y0 ** 0.9), blend(col.old, col.purple, z ** 0.9)); a = c; } } b.ball(head, 0.66, col.purple); drop(b, head, FLOOR - DEEP * (land.at(s, head[0], head[1]) * (1 - y) + land.at(e, head[0], head[1]) * y), 0.5); } b.end(); } };
    },
    /* 메조스케일: 원자 사슬이 비드로 묶이고, 비드 사슬이 모여 미셀이 된다 */
    () => {
      const scene = new T.Scene(), b = new Batch(scene, 7000), ring = dial(scene), m = J.meso, X = i16(m.x), n = m.n, L = m.L, count = X.length / n / 3, land = tables(m.land), well = ground(scene, land.maps), RB = m.r, RL = 0.17 * m.s, amp = 0.115 * m.s, eye = EYE.toArray(), cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];
      return { scene, frame(f) { b.start(); ring(f, b); const [k, p] = when(f), g = k > 0 ? 1 : k < 0 ? 1 - ease(p / 0.75) : ease((p - 0.08) / 0.62), [i, j, x] = between(f, 0, 0.62), t = Math.min(n - 1.001, (m.stop[i] + (m.stop[j] - m.stop[i]) * x) * (n - 1)), a = Math.floor(t), y = t - a, pts = [];
        for (let w = 0; w < count; w++) { const o = (s) => P3(X, s * count + w); pts.push(k < 0 ? mixed(o(n - 1), o(0), x) : mixed(o(a), o(a + 1), y)); }
        /* 안쪽 비드는 바깥 비드에 가려 어둡다 */
        const shade = pts.map((q) => 0.5 + 0.5 * clamp((Math.hypot(...q) - 0.6) / 4.2)); for (let w = 0; w < count; w++) { const h = w % L, c = h < m.inner ? col.inner : col.outer; if (g > 0.03) { b.ball(pts[w], RB * g, c, shade[w]); if (h < L - 1) b.add(pts[w], pts[w + 1], RL * g, RL * g, c, h + 1 < m.inner ? col.inner : col.outer, shade[w], shade[w + 1]); }
          if (g < 0.97 && h < L - 1) { const q = pts[w], r = pts[w + 1], u = cross(r.map((v, d) => v - q[d]), eye), l = Math.hypot(...u) || 1, at = (s, sign) => q.map((v, d) => v + (r[d] - v) * s + u[d] / l * amp * sign); let e = at(0, 1); for (let s = 1; s <= 4; s++) { const o = at(s / 4, s % 2 ? -1 : 1), red = h >= m.inner && s === 2; b.add(e, o, 0.075 * m.s, 0.075 * m.s, col.C); b.ball(o, (red ? 0.15 : 0.115) * m.s, red ? col.O : col.C); e = o; } } }
        const [s, e, z] = between(f, 0.32, 1); well.set({ k: s, w: z }); well.uniforms.b.value = land.maps[e]; b.end(); } };
    },
  ].map((make) => make());

  let boxes = [], W = 0, H = 0;
  return {
    /* 칸마다 그림의 자리 { x, y, w }와 옆 칸을 넘지 않는 범위 { left, right }. 모두 canvas 안의 CSS px이다 */
    place(list, width, height) { boxes = list; if (width !== W || height !== H) { W = width; H = height; renderer.setSize(W, H, false); renderer.setScissor(0, 0, W, H); renderer.clear(); } },
    draw(k, t) { const o = boxes[k]; if (!o) return; const bottom = H - o.y - o.w; renderer.setViewport(o.x, bottom, o.w, o.w); renderer.setScissor(o.left, bottom, o.right - o.left, o.w); renderer.clear(); scenes[k].frame(clamp(t, 0, 2.999) * 24); renderer.render(scenes[k].scene, camera); },
    dispose() { for (const { scene } of scenes) scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); trash.forEach((t) => t.dispose()); renderer.dispose(); renderer.forceContextLoss(); },
  };
}
