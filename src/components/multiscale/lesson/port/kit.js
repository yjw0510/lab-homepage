/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/kit.js by integration/port.mjs. Edit it there. */
import { fetchLesson as fetch } from "../read";
/* 네 화면이 함께 쓰는 판면과 무대. 쓰는 법은 TEAM.md의 「kit 쓰는 법」에 있다 */
import * as T from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export const palette = { paper: "#f4efe6", ink: "#1b1b1b", purple: "#745399", mint: "#b8d2c0", green: "#1b5e3c", red: "#a93838", blue: "#2f55a4", gold: "#925b00", teal: "#1f7674",
  atom: { C: "#3a3533", H: "#efe9df", N: "#3f5cb5", O: "#b4483f", Na: "#8f76b8", Li: "#8f76b8", Zn: "#8f86a3" } };
/* 테마마다의 색. gold는 에너지와 퍼텐셜, teal은 그 밖의 항이고 page.css의 --gold, --teal과 같다.
   나머지는 네 화면과 개관이 함께 쓰는 에너지 지형의 색이다. down은 골의 깊이 여섯(STOPS의 자리), pit은 그보다 깊은 곳, up은 평평한 곳에서 언덕까지, line은 골과 언덕의 등고선이다. 평평한 곳은 바탕에 가깝고 높거나 깊을수록 바탕에서 멀어진다 */
export const STOPS = [0, 0.10, 0.28, 0.50, 0.75, 1], SHADE = {
  light: { gold: "#925b00", teal: "#1f7674", down: ["#fbf7ee", "#faebc6", "#f4cc68", "#e2a434", "#734514", "#4a2c1a"], pit: "#26160a", up: ["#fbf7ee", "#d5dde0", "#758a99"], line: ["#3f2513", "#50616d"] },
  dark: { gold: "#f0c239", teal: "#85ced1", down: ["#1f1e1c", "#2c2118", "#4a2e14", "#85501a", "#df962f", "#f9dda2"], pit: "#fdf3cf", up: ["#1f1e1c", "#2a3036", "#50616d"], line: ["#f2bd5c", "#a9bcc8"] } };
/* 화면의 글과 곡선에 쓰는 색은 CSS 변수로 바꾸어, 사이트가 어두운 바탕에 맞는 값을 줄 수 있게 한다 */
const inks = Object.fromEntries(["ink", "purple", "green", "red", "blue", "gold", "teal"].map((n) => [palette[n], `var(--${n})`])), css = (s) => s.replace(/#[0-9a-f]{6}/gi, (c) => inks[c.toLowerCase()] ?? c);
const smooth = (x) => x * x * (3 - 2 * x), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/* 빛의 방향(위쪽이 z). Blender에서 구울 때의 조명과 같은 자리이다 */
const SUN = [-20, -12, 34], FILL = [26, 10, 18], vec = (a) => `vec3(${a.map((x) => x.toFixed(4)).join()})`, unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); };
const rgb = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255)), num = (x) => Number(x).toFixed(4);

export const glsl = {
  /* lin: sRGB → 선형, out8: 선형 → 화면(밝은 곳을 눌러 준 sRGB) */
  TONE: `
vec3 lin(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }
vec3 out8(vec3 c){ float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04; c-=o; float p=max(c.r,max(c.g,c.b)); if(p>.76){ float q=1.-.0576/(p-.52); c*=q/p; c=mix(c,vec3(q),1.-1./(.15*(p-q)+1.)); }
  c=max(c,0.); return mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); }
`,
  /* sky: 비치는 하늘, day: 굽지 않은 물체가 받는 확산광(구운 값에 맞춘 식), skin: 분자 재질. c는 sRGB, l은 확산광, n과 v는 단위 벡터이고 결과는 선형이다 */
  SKY: `
vec3 sky(vec3 r){ float k=dot(r,${vec(unit(SUN))}),f=dot(r,${vec(unit(FILL))}); return vec3(1.,.97,.93)*(.30+.22*r.z)+vec3(1.,.97,.92)*smoothstep(.945,.985,k)*3.6+vec3(.92,.95,1.)*smoothstep(.72,.97,f)*.55; }
vec3 day(vec3 n){ return vec3(.62,.60,.575)+vec3(1.07,1.03,.965)*max(dot(n,${vec(unit(SUN))}),0.)+vec3(.185,.20,.215)*max(dot(n,${vec(unit(FILL))}),0.); }
vec3 skin(vec3 c,vec3 l,vec3 n,vec3 v){ float a=max(dot(n,v),0.),F=.045+.955*pow(1.-a,5.)*.55,o=smoothstep(.10,.75,l.g); return lin(c)*l*.92*(1.-F)+sky(reflect(-v,n))*F*o; }
`,
};

/* 그릴 때마다 카메라의 자리를 그 물체의 좌표로 옮겨 eye에 넣는다 */
const inv = new T.Matrix4();
export { T, OrbitControls, css, smooth, clamp, SUN, ICON, relief, slices };
export const watch = (mesh, eye = { value: new T.Vector3() }) => { mesh.material.uniforms.eye = eye; mesh.onBeforeRender = (r, s, cam) => { eye.value.copy(cam.position).applyMatrix4(inv.copy(mesh.matrixWorld).invert()); }; return mesh; };

/* 매끄러운 분자. shared/pc/pack.py가 쓴 형식의 버퍼를 읽는다. vertex에는 꼭짓점의 자리 p와 법선 n을 옮기는 GLSL을 넣을 수 있다 */
function solid(buffer, [verts, faces], { extent = 20, head = "", vertex = "", uniforms = {} } = {}) {
  const g = new T.BufferGeometry(), put = (name, A, offset) => g.setAttribute(name, new T.BufferAttribute(new A(buffer, offset * verts, verts * 4), 4, true));
  put("position", Uint16Array, 0); put("normal", Int8Array, 8); put("tint", Uint8Array, 12); put("bake", Uint8Array, 16); g.setIndex(new T.BufferAttribute(new Uint32Array(buffer, verts * 20, faces * 3), 1));
  const m = watch(new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms,
    vertexShader: `in vec4 tint,bake; out vec3 vn,vp,vc,vl; ${head}
void main(){ vec3 p=position.xyz*${num(extent)}-${num(extent / 2)},n=normal; vec3 c=tint.rgb,l=bake.rgb*bake.rgb*2.5; ${vertex}
  vn=n; vp=p; vc=c; vl=l; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `precision highp float; uniform vec3 eye; in vec3 vn,vp,vc,vl; out vec4 color; ${glsl.TONE}${glsl.SKY}
void main(){ color=vec4(out8(skin(vc,vl,normalize(vn),normalize(eye-vp))),1.); }` })));
  m.frustumCulled = false; return m;
}

/* 등고선이 있는 원판 지형. maps는 2차원 텍스처의 목록이고 k와 k+1을 w로 잇는다 */
function relief({ maps, extent, radius = 9.1, z = 0, rings = 150, seg = 300, height = "v", ramp, step = 0.2, line = SHADE.light.line[0], light, shade = "grow", head = "", wash = "", uniforms = {} }) {
  const pos = [0, 0, 0], idx = [], count = 1 + rings * seg;
  for (let i = 1; i <= rings; i++) for (let j = 0; j < seg; j++) { const r = radius * i / rings, a = j / seg * 2 * Math.PI; pos.push(r * Math.cos(a), r * Math.sin(a), 0); }
  for (let j = 0; j < seg; j++) idx.push(0, 1 + j, 1 + (j + 1) % seg);
  for (let i = 0; i < rings - 1; i++) for (let j = 0; j < seg; j++) { const a = 1 + i * seg + j, b = 1 + i * seg + (j + 1) % seg; idx.push(a, a + seg, b, b, a + seg, b + seg); }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  const baked = light ? light.byteLength / (count * 4) : 0; for (let i = 0; i < baked; i++) g.setAttribute("l" + i, new T.BufferAttribute(new Uint8Array(light, i * count * 4, count * 4), 4, true));
  const [low, high] = Array.isArray(line) ? line : [line, line], R = num(radius), stops = [...ramp].sort((a, b) => a[0] - b[0]);
  const U = { a: { value: maps[0] }, b: { value: maps[Math.min(1, maps.length - 1)] }, w: { value: 0 }, grow: { value: 0 }, show: { value: 0 }, lean: { value: 0 }, ...uniforms };
  /* H는 표를 이웃한 네 칸으로, Hc는 열여섯 칸으로 이어 읽은 높이이다. 자리와 등고선에는 매끄러운 Hc를 쓴다 */
  const read = (name, tex) => `float ${name}(vec2 p){ vec2 c=p/${num(extent)}*(1.-1./vec2(textureSize(a,0)))+.5; float v=mix(${tex}(a,c).r,${tex}(b,c).r,w); return (${height})*grow; }`;
  const H = `uniform sampler2D a,b; uniform float w,grow; ${head}
vec4 cub(sampler2D t,vec2 c){ vec2 s=vec2(textureSize(t,0)),q=c*s-.5,i=floor(q),f=q-i,f2=f*f,f3=f2*f,w0=(1.-3.*f+3.*f2-f3)/6.,w1=(4.-6.*f2+3.*f3)/6.,w2=(1.+3.*f+3.*f2-3.*f3)/6.,w3=f3/6.,g0=w0+w1,g1=w2+w3,h0=(i-.5+w1/g0)/s,h1=(i+1.5+w3/g1)/s;
  return g0.y*(g0.x*texture(t,h0)+g1.x*texture(t,vec2(h1.x,h0.y)))+g1.y*(g0.x*texture(t,vec2(h0.x,h1.y))+g1.x*texture(t,h1)); }
${read("H", "texture")} ${read("Hc", "cub")}`;
  /* 구운 빛이 없으면 꼭짓점마다 지형이 하늘과 해를 얼마나 가리는지 재서 빛을 구한다. 되풀이에 따라 지형이 바뀌어도 맞는다 */
  const open = `
vec3 lay(vec2 p,float h){ float o=0.; for(int i=0;i<10;i++){ float t=.6283*(float(i)+.5),r=.16,m=0.; vec2 d=vec2(cos(t),sin(t)); for(int j=0;j<5;j++){ m=max(m,(H(p+d*r)-h)/r); r*=1.75; } o+=1.-m/sqrt(1.+m*m); } o*=.1;
  vec2 s=normalize(${vec(SUN)}.xy); float m=0.,r=.14; for(int j=0;j<9;j++){ m=max(m,(H(p+s*r)-h)/r); r*=1.45; } float up=${num(SUN[2] / Math.hypot(SUN[0], SUN[1]))}, sun=1.-smoothstep(up*.55,up*1.35,m);
  const float e=.06; vec3 n=normalize(vec3(H(p-vec2(e,0))-H(p+vec2(e,0)),H(p-vec2(0,e))-H(p+vec2(0,e)),2.*e));
  return vec3(1.,.985,.96)*(.10+.40*o)+vec3(1.,.97,.93)*.80*max(dot(n,${vec(unit(SUN))}),0.)*sun; }`;
  const lit = baked === 3 ? `vec3 x=l0.rgb*l0.rgb,y=l1.rgb*l1.rgb,q=l2.rgb*l2.rgb; lit=mix(vec3(1.14),(y+lean*(q-x)*.5+lean*lean*((x+q)*.5-y))*2.5,${shade});` : baked ? "lit=mix(vec3(1.14),l0.rgb*l0.rgb*2.5,grow);" : "lit=lay(xy,z);";
  const mesh = new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: U, transparent: true, side: T.DoubleSide,
    vertexShader: `precision highp float; uniform float lean; ${baked ? `in vec4 ${Array.from({ length: baked }, (_, i) => "l" + i).join()};` : ""} out vec2 xy; centroid out float z; out vec3 lit; ${H}${baked ? "" : open}
void main(){ xy=position.xy; z=Hc(xy); ${lit} gl_Position=projectionMatrix*modelViewMatrix*vec4(xy,z,1.); }`,
    fragmentShader: `precision highp float; uniform float show; ${H} in vec2 xy; centroid in float z; in vec3 lit; out vec4 color; ${glsl.TONE}
void main(){ vec3 c=${vec(rgb(stops[0][1]))}; ${stops.slice(1).map(([h, col], i) => `c=mix(c,${vec(rgb(col))},smoothstep(${num(stops[i][0])},${num(h)},z));`).join(" ")}
  /* 등고선. 골의 가장자리에서 xy가 면 밖으로 벗어난 화소는 z와 어긋나므로 긋지 않는다 */
  float e=Hc(xy), f=e/${num(step)}, g=max(length(vec2(dFdx(f),dFdy(f))),1e-4), k=1.-smoothstep(.9,2.,(.5-abs(fract(f)-.5))/g); if(abs(e)>${num(step / 4)}) c=mix(c,e<0.?${vec(rgb(low))}:${vec(rgb(high))},k*.8*(1.-smoothstep(.3,.6,g))*(1.-smoothstep(.03,.08,abs(e-z))));
  ${wash} c=out8(lin(c)*lit*.86); c=mix(vec3(.45,.42,.40),c,1.-smoothstep(${R}-.08,${R}-.02,length(xy))); color=vec4(c,show); }` }));
  mesh.position.z = z; mesh.frustumCulled = false;
  /* grow는 솟은 정도(0이면 평평하다), show는 불투명도, lean은 구운 빛 세 벌 사이의 자리(-1…1) */
  const set = ({ k = 0, w = 0, grow = 1, show = Math.min(1, grow * 1.6), lean = 0 }) => { U.a.value = maps[clamp(k, 0, maps.length - 1)]; U.b.value = maps[clamp(k + 1, 0, maps.length - 1)]; U.w.value = w; U.grow.value = grow; U.show.value = show; U.lean.value = lean; mesh.visible = show > 0.01; };
  return { mesh, uniforms: U, set };
}

/* 원자와 지형을 수직으로 잇는 가는 안내선. points는 [x, y]나 [x, y, 윗끝]의 목록이다 */
function guides(points, top, bottom, color = palette.purple) {
  const g = new T.BufferGeometry().setFromPoints(points.flatMap(([x, y, z]) => [new T.Vector3(x, y, z ?? top), new T.Vector3(x, y, bottom)])), mesh = new T.LineSegments(g, new T.LineBasicMaterial({ color, transparent: true, opacity: 0 }));
  return { mesh, set: (opacity) => { mesh.material.opacity = opacity; mesh.visible = opacity > 0.003; } };
}

/* 자료 하나에 이어 적은 여러 장의 2차원 표를 텍스처로 나눈다 */
function slices(raw, size, count = raw.length / (size * size)) {
  return Array.from({ length: count }, (_, k) => { const t = new T.DataTexture(raw.subarray(k * size * size, (k + 1) * size * size), size, size, T.RedFormat, raw instanceof Uint16Array ? T.HalfFloatType : T.FloatType); t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; });
}

const ICON = { pause: '<svg viewBox="0 0 18 18"><path d="M4 2h3.6v14H4zM10.4 2H14v14h-3.6z" fill="currentColor"/></svg>', play: '<svg viewBox="0 0 18 18"><path d="M4 1.6 16 9 4 16.4z" fill="currentColor"/></svg>' };
const ARROW = (d) => `<svg viewBox="0 0 18 18"><path d="${d}" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>`, AGAIN = ARROW("M4.2 6.2A6 6 0 1 1 3 10M4 2.4v4h4");
const WORD = { ko: { repeat: "반복 계산", first: "처음부터 재생", play: "재생", pause: "멈춤", bar: "재생 위치", fail: "3D 그림을 불러오지 못했습니다.", again: "다시 불러오기" }, en: { repeat: "Iterate", first: "Start over", play: "Play", pause: "Pause", bar: "Playback position", fail: "The 3D view did not load.", again: "Load again" } };
const sup = (n) => String(n).replace(/./g, (c) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[c] ?? "⁻");

export async function mount(root, { scene: def, text, base = "", dark = false, lang = "ko", bail = false, still = matchMedia("(prefers-reduced-motion: reduce)").matches }) {
  /* ---------- 판면 ---------- */
  root.classList.add("lesson");
  const notes = [...text.steps, text.repeat], word = WORD[lang] ?? WORD.ko;
  const board = document.createElement("div"); board.className = "board"; root.append(board);
  board.innerHTML = `<div class="stage"></div>
<aside><h1>${text.title}</h1><p class="lead">${css(text.lead)}</p>
<div class="steps"><ol>${text.steps.map((s, i) => `<li><button type="button" aria-label="${i + 1}. ${s.tab}"><i>${i < 4 ? i + 1 : ""}</i><span>${s.tab}</span></button></li>`).join("")}</ol><button type="button" class="again">${AGAIN}<span>${word.repeat}</span></button><svg aria-hidden="true"><path/><path/><circle pathLength="1"/></svg></div>
<div class="detail" aria-live="off"><button type="button" class="play" aria-live="off"></button><div class="bar" role="slider" tabindex="0" aria-label="${word.bar}" aria-valuemin="0" aria-valuemax="100"></div>${notes.map((s) => `<section><h2>${s.title}</h2><p>${css(s.text)}</p><div class="eq"></div></section>`).join("")}</div></aside>
<div class="curve"><svg class="plot" role="slider" tabindex="0" aria-label="${text.curve.x}" aria-valuemin="1"></svg></div>`;
  const $ = (s) => board.querySelector(s), stage = $(".stage"), aside = $("aside"), items = [...board.querySelectorAll(".steps li")], dots = items.map((li) => li.querySelector("i")), pages = [...board.querySelectorAll(".detail section")], plot = $(".plot"), track = $(".steps"), again = $(".again"), play = $(".play"), bar = $(".bar"), ring = $(".steps circle");

  /* 수식: 칸보다 넓으면 등호와 덧셈 기호 앞에서 줄을 바꾼다. 조금 넘칠 때는 글자를 살짝 줄인다. 한 조각이 칸보다 넓으면 그 칸 안에서만 옆으로 민다 */
  const eqs = [...board.querySelectorAll(".eq")]; let stacked = false;
  function fit() {
    eqs.forEach((e, i) => {
      const span = () => Math.max(0, ...[...e.children].map((m) => m.getBoundingClientRect().width)), room = e.clientWidth;
      e.innerHTML = css(notes[i].math); e.style.fontSize = ""; e.classList.remove("wide"); const wide = span(); if (wide <= room) return;
      if (!stacked && room / wide > 0.86) { e.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(e).fontSize) * room / wide * 9.8) / 10}px`; if (span() <= room) return; e.style.fontSize = ""; }
      for (const m of [...e.querySelectorAll("math")]) { const parts = [[]]; for (const c of [...m.firstElementChild.children]) { if (c.localName === "mo" && !c.hasAttribute("form") && parts.at(-1).length) { parts.push([]); c.setAttribute("form", "infix"); c.setAttribute("rspace", "0.28em"); } parts.at(-1).push(c); }
        m.replaceWith(...parts.map((p) => { const line = m.cloneNode(false), row = m.firstElementChild.cloneNode(false); row.append(...p); line.append(row); return line; })); }
      e.classList.toggle("wide", span() > room + 1);
    });
  }

  /* 단계 사이의 화살표와 되돌아가는 화살표 */
  const last = def.loop[0] - 1, first = def.loop[1] - 1; let spots = [0, 0, 0, 0, 0], lift = 0;
  function arrows() {
    const { left: o, top: rise } = track.getBoundingClientRect(), R = dots[0].offsetWidth / 2, c = dots.map((d) => d.getBoundingClientRect().left - o + R), [line, head] = board.querySelectorAll(".steps > svg path"), a = c[first], b = c[last]; spots = c; lift = dots[0].getBoundingClientRect().top - rise + R; again.style.left = stacked ? "" : `${(a + b) / 2}px`; ring.setAttribute("r", R + 4.5);
    let l = `M${b} -5V-12a10 10 0 0 0-10-10H${a + 10}a10 10 0 0 0-10 10V-5`, h = `M${a - 5} -11l5 6 5-6`;
    for (let i = 0; i < 4; i++) { l += `M${c[i] + R + 8} ${R}H${c[i + 1] - R - 8}`; h += `M${c[i + 1] - R - 14} ${R - 5}l6 5-6 5`; }
    line.setAttribute("d", l); head.setAttribute("d", h);
  }
  /* 자리는 여섯이다: 0…3은 단계 1…4, 4는 되풀이, 5는 5단계. told는 설명 칸에 보이는 글이다 */
  let step = 0, k = 0, seat = 0, all = false;
  function mark() {
    items.forEach((li, i) => { const on = all ? i >= first && i <= last : i === step; li.classList.toggle("on", on); li.firstElementChild.ariaCurrent = i === step ? "step" : null; });
    const told = seat === 4 ? 5 : seat === 5 ? 4 : seat; pages.forEach((p, i) => p.classList.toggle("on", i === told)); again.classList.toggle("on", seat === 4); again.ariaCurrent = seat === 4 ? "step" : null;
  }
  /* 장면이 오기 전에는 글만 넘긴다 */
  let visit = (i) => { seat = i; step = i === 5 ? 4 : Math.min(i, last); all = i === 4; mark(); };
  items.forEach((li, i) => li.firstElementChild.addEventListener("click", () => visit(i === 4 ? 5 : i)));
  again.addEventListener("click", () => visit(4));
  const place = () => { stacked = getComputedStyle(board).display === "block"; const home = stacked ? stage : $(".detail"); if (bar.parentElement !== home) { home.prepend(play, bar); if (stacked) stage.append(track); else $(".detail").before(track); } fit(); arrows(); };
  place(); mark();

  /* ---------- 무대 ---------- */
  /* 자료를 받지 못하거나 WebGL을 켜지 못해도 글은 읽을 수 있고, 무대에는 다시 불러오는 단추를 둔다. bail이면 부른 쪽이 처리하도록 오류를 넘긴다 */
  let gone = false;
  const retry = async (f, quit = bail) => { for (;;) try { return await f(); } catch (e) { if (quit) throw e; if (gone) return; console.error(e); const box = document.createElement("p"); box.className = "fail"; box.innerHTML = `${word.fail} <button type="button">${word.again}</button>`; stage.append(box); await new Promise((ok) => box.lastElementChild.addEventListener("click", ok)); box.remove(); } };
  const renderer = await retry(() => new T.WebGLRenderer({ antialias: true, alpha: true })); let ratio = Math.min(devicePixelRatio, 2); renderer.setPixelRatio(ratio); renderer.toneMapping = T.NeutralToneMapping; stage.append(renderer.domElement);
  const cam = { position: [14, 25.5, 37], target: [0, -4.3, 0], min: 16, max: 110, fov: 24, shift: 74, ...def.camera };
  const space = new T.Scene(), camera = new T.PerspectiveCamera(cam.fov, 1, 1, 300), controls = new OrbitControls(camera, renderer.domElement);
  camera.position.set(...cam.position); controls.target.set(...cam.target); controls.minDistance = cam.min; controls.maxDistance = cam.max; controls.enablePan = false; controls.enableDamping = !still;
  space.add(new T.HemisphereLight(0xffffff, 0xe6dccb, 1.7)); for (const [c, i, [x, y, z]] of [[0xffffff, 2.6, SUN], [0xfff1e0, 1.1, [18, 16, 8]]]) { const l = new T.DirectionalLight(c, i); l.position.set(x, z, -y); space.add(l); }
  const world = new T.Group(); world.rotation.x = -Math.PI / 2; space.add(world);
  let quiet = 0, hand = null;
  const shown = () => [...board.querySelectorAll(".detail .on .eq munder:has(> mtext.ko)")];
  const ctx = { T, renderer, scene: space, camera, controls, world, stage, base, palette, shade: SHADE[dark ? "dark" : "light"], vec3: (c) => vec(rgb(c)), glsl, dark, still, lang, sun: new T.Vector3(...SUN).normalize(), solid, relief, guides, slices, watch, smooth, clamp,
    json: async (f) => (await fetch(base + f)).json(), bytes: async (f) => { const r = await fetch(base + f); if (!r.ok) throw new Error(`${r.status} ${f}`); return r.arrayBuffer(); },
    /* 보이는 식의 항마다 짙기(0…1)를 준다. 순서는 중괄호의 순서이고, 인수 없이 부르면 모두 제 색으로 돌아온다 */
    terms: (list) => { shown().forEach((m, i) => { const v = String(list?.[i] ?? 1); if (m.style.opacity !== v) m.style.opacity = v; }); },
    /* 그림이 어떤 항을 보여 주는 동안 식의 그 항도 함께 빛난다. list[i]는 i째 항의 차례가 얼마나 지났는지(0…1)이다. 0보다 작으면 아직이라 옅고, 1을 넘으면 끝난 항이다 */
    beat: (list) => { shown().forEach((m, i) => { const x = list?.[i], on = x > 0 && x < 1, g = on && !still ? smooth(clamp(x / 0.12)) * smooth(clamp((1 - x) / 0.18)) * (0.8 + 0.2 * Math.cos(x * 4 * Math.PI)) : 0, o = (x === undefined ? 1 : x <= 0 ? 0.3 : 0.3 + 0.7 * clamp(x / 0.1)).toFixed(2), v = g.toFixed(2);
      if (m.style.opacity !== String(+o)) m.style.opacity = +o; if (m.dataset.g !== v) { m.dataset.g = v; m.style.setProperty("--g", v); } }); },
    /* 곡선을 그림의 진행에 맞춰 x(가로축의 0…1)까지만 짙게 그린다. null이면 지금 반복까지 그린다 */
    trace: (x) => { const i = x == null ? null : Math.max(0, at.findLastIndex((a) => a <= x + 1e-6)); if (i !== hand) { hand = i; draw(); } },
    /* 장면을 먼저 보인 뒤 이어서 받을 자료: await later(async () => { 받아서 장면에 넣기 }). 끝나면 다시 그리고, 받지 못하면 다시 불러오는 단추를 보인다 */
    later: async (f) => { await retry(async () => gone || f(), false); quiet = 0; } };

  const [data, view] = await retry(async () => { const d = await def.load(ctx); return [d, await def.build(ctx, d)]; }), N = data.n;

  /* ---------- 진행 (PACING.md) ---------- */
  const SHIFT = 0.8, REST = 0.1, pace = { move: [], endless: [], period: 7, ...def.pace }, endless = pace.endless.includes(5);
  /* 되풀이의 시각표: 둘째 바퀴는 단계마다 1.3초, 셋째부터는 비교 화면에 두고 값만 바꾼다 */
  const floor = N - 2 > 5 ? Math.min(0.6, 4.5 / (N - 7)) : 0.6, laps = []; let lapEnd = 0;
  if (N > 1) for (let s = first; s <= last; s++) { laps.push({ from: lapEnd, long: 1.3, k: 1, step: s }); lapEnd += 1.3; }
  for (let i = 2; i < N; i++) { const long = floor + (1.2 - floor) * 0.8 ** (i - 2); laps.push({ from: lapEnd, long, k: i, step: last, lap: true }); lapEnd += long; }
  /* 한 자리에 머무는 시간(초). 장면이 pace.hold로 자리마다 정하고, 없으면 9초이다. 단계의 움직임은 머무는 동안 내내 이어진다 */
  const hold = (i) => (i === 4 ? lapEnd + 1.5 : pace.hold?.[i] ?? 9), motion = (s) => hold(s === 4 ? 5 : s) - SHIFT - REST, length = () => (seat === 4 ? lapEnd + 1.5 : seat === 5 && endless ? SHIFT + REST + Math.ceil(hold(5) / pace.period) * pace.period : SHIFT + REST + motion(step));

  let clock = 0, stay = 0, time = 0, auto = false, paused = false, held = false, cell = null, seen = true, told = true, parked = false;
  const want = {}, from = {}, now = {}; let since = 9, span = SHIFT;
  /* 이름이 w이거나 w로 시작해 대문자가 이어지는 값(w, wPot, wForce)은 k와 k+1 사이의 보간값이라, k가 바뀌면 0에서 다시 시작한다 */
  const tween = (n) => /^w([A-Z]|$)/.test(n), live = () => !paused && clock < length(), busy = () => !paused && (auto || live());
  /* p는 그 단계의 움직임이 어디까지 갔는지(0…1)이다 */
  const part = () => (cell ? clamp((clock - cell.from) / cell.long) : clamp((clock - SHIFT - REST) / motion(step)));
  function load(i) { k = clamp(i, 0, N - 1); for (const n in now) if (tween(n)) now[n] = from[n] = want[n] = 0; quiet = 0; draw(); }
  /* 지금 값에서 그 단계의 목표값까지 seconds초에 걸쳐 옮긴다 */
  function aim(seconds) { const v = def.views[step]; Object.assign(want, { w: 0 }, typeof v === "function" ? v({ k, N, auto: seat === 4 }) : v); for (const n in want) { now[n] ??= tween(n) ? 0 : want[n]; from[n] = now[n]; } since = 0; span = still ? 0 : seconds; quiet = 0; }
  function face() {
    const on = busy(), name = on ? word.pause : seat === 5 && !paused ? word.first : word.play; if (play.ariaLabel !== name) { play.ariaLabel = name; play.innerHTML = on ? ICON.pause : name === word.first ? AGAIN : ICON.play; }
    /* 저절로 넘어가는 동안에는 낭독기가 단계마다 글을 읽지 않는다 */
    const say = auto && !paused ? "off" : "polite"; if ($(".detail").ariaLive !== say) $(".detail").ariaLive = say;
    const share = still ? 0 : auto ? clamp(stay / hold(seat)) : clock < length() ? clock / length() : 0; ring.style.strokeDasharray = `${share} 2`; ring.style.opacity = share ? 1 : 0; if (share) ring.setAttribute("transform", `translate(${spots[step]} ${lift}) rotate(-90)`);
    if (cut !== seat) carve(); const x = where().toFixed(4); if (bar.dataset.x !== x) { bar.dataset.x = x; bar.style.setProperty("--at", x); const n = String(Math.round(x * 100)); if (bar.ariaValueNow !== n) bar.ariaValueNow = n; }
  }
  /* 재생 막대: 그 자리에 머무는 시간 전체이고, 장면이 바뀌는 곳(pace.parts)에서 나뉜다. 구간의 색은 그때 빛나는 항의 색이다. 되풀이에서는 한 바퀴가 한 구간이다 */
  let cut = -1; const where = () => clamp(auto && !still ? Math.max(stay / hold(seat), 0) : clock / length());
  function carve() {
    cut = seat; const whole = length(), terms = [...pages[seat === 4 ? 5 : seat === 5 ? 4 : seat].querySelectorAll(".eq munder:has(> mtext.ko)")].map((m) => m.lastElementChild.style.color);
    const list = seat === 4 ? laps.filter((c, i) => c.lap || !i).map((c) => [c.from / whole]) : (pace.parts?.[seat] ?? [[0]]).map(([p, term], i) => [i ? (SHIFT + REST + p * motion(step)) / whole : 0, terms[term]]);
    bar.innerHTML = list.map(([a, color], i) => `<i style="--a:${a.toFixed(4)};--b:${(list[i + 1]?.[0] ?? 1).toFixed(4)}${color ? `;--c:${color}` : ""}"></i>`).join("") + "<b></b>";
  }
  /* 그 자리의 x(0…1) 지점으로 가서 멈춘다. 재생하면 거기서부터 이어진다 */
  function seek(x) {
    x = clamp(x); auto = parked = false; paused = true; stay = x * hold(seat); clock = x * length();
    if (seat === 4) { const c = laps.findLast((l) => clock >= l.from) ?? laps[0]; if (c && c !== cell) enter(c); }
    since = clock - (cell?.from ?? 0); quiet = 0;
  }
  /* 되풀이의 한 칸으로 들어간다 */
  function enter(c) { cell = c; all = !!c.lap; step = c.step; if (c.k !== k) load(c.k); aim(c.lap ? c.long * (floor < 0.33 ? 1 : 0.8) : 0.7); mark(); }
  visit = (i) => {
    seat = i; clock = stay = 0; paused = false; cell = null; all = false; quiet = 0;
    if (i === 4) { if (still || !laps.length) { step = last; load(N - 1); aim(0); clock = length(); all = true; } else return enter(laps[0]); }
    else { step = i === 5 ? 4 : i; const at = i === 5 ? N - 1 : 0; if (k !== at) load(at); aim(SHIFT); if (still) clock = length(); }
    mark();
  };
  /* 좁은 화면에서 자리를 옮기면 새 글을 무대 바로 아래로 데려온다. 제목과 여섯 줄이 이미 보이면 움직이지 않는다 */
  function bring() {
    hush = performance.now() + 300; if (!stacked) return; const h = $(".detail .on h2").getBoundingClientRect(), s = stage.getBoundingClientRect(), beside = s.right <= h.left + 1, top = parseFloat(getComputedStyle(stage).top) || 0, edge = beside ? top : top + s.height;
    if (h.top < (beside ? top : s.bottom) || h.bottom + 8 + 6 * 28 > innerHeight) scrollBy({ top: h.top - edge - 14, behavior: still ? "auto" : "smooth" });
    hush = performance.now() + 1200;
  }
  /* 좁은 화면에서 글을 만지거나 넘겨 읽기 시작하면 저절로 넘기지 않는다. 그 단계의 움직임은 끝까지 나온다. 단추가 일으킨 스크롤(hush까지)은 세지 않는다 */
  let hush = performance.now() + 1500; const settle = () => { if (stacked && told && auto && performance.now() > hush) auto = false; };
  aside.addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) settle(); }); addEventListener("scroll", settle, { passive: true });
  /* 단계 s(0…4)의 p 지점으로 바로 간다. k가 0보다 크면 되풀이의 그 바퀴로 간다 */
  function go(s, p = 1) {
    seat = s === 4 ? 5 : k ? 4 : s; stay = 0; step = s; cell = seat === 4 ? laps.find((c) => c.k === k && (c.lap || c.step === s)) ?? laps.at(-1) : null; all = false;
    clock = cell ? cell.from + (still ? 1 : p) * cell.long * 0.999 : still || p >= 1 ? SHIFT + REST + motion(s) : SHIFT + REST + p * motion(s); aim(SHIFT); mark();
  }
  function advance(dt) {
    since += dt; if (paused || !(view.ready?.(k, step) ?? true)) return;
    if (!held) stay += dt;
    if (live()) { const was = clock; clock += dt; time += dt; if (seat === 4) { const c = laps.findLast((x) => clock >= x.from); if (c && c !== cell && (was >= c.from - 0.1 || cell)) enter(c); } }
    if (auto && stay >= hold(seat) && clock >= length()) { if (seat < 5) visit(seat + 1); else auto = false; }
  }
  play.addEventListener("click", () => { parked = false; if (busy()) { paused = true; return; } if (seat === 5 && !paused) visit(0); else if (!paused) stay = Math.min(stay, hold(seat) - 1); paused = false; auto = true; });
  /* 재생 중에 누르면 그 자리부터 이어서 재생하고, 멈춘 동안에 누르면 그 자리의 움직임만 보여 준다 */
  for (const b of [again, ...items.map((li) => li.firstElementChild)]) { b.addEventListener("click", () => { auto &&= !paused; parked = false; }, { capture: true }); b.addEventListener("click", () => bring()); }
  controls.addEventListener("start", () => { held = true; }); controls.addEventListener("end", () => { held = false; stay = Math.min(stay, Math.max(0, hold(seat) - 3)); });
  if (still) play.hidden = true;
  { let grip = false; const to = (e) => { const r = bar.getBoundingClientRect(); seek((e.clientX - r.left) / r.width); };
    bar.addEventListener("pointerdown", (e) => { grip = true; bar.setPointerCapture(e.pointerId); to(e); }); bar.addEventListener("pointermove", (e) => { if (grip) to(e); }); for (const n of ["pointerup", "pointercancel"]) bar.addEventListener(n, () => { grip = false; });
    bar.addEventListener("keydown", (e) => { const d = { ArrowRight: 0.5, ArrowUp: 0.5, ArrowLeft: -0.5, ArrowDown: -0.5, Home: -1e3, End: 1e3 }[e.key]; if (d) { e.preventDefault(); seek(where() + d / hold(seat)); } }); }

  /* ---------- 곡선 ---------- */
  const { at, ticks, series } = data.curve, sums = series.flatMap((s) => s.values.filter((v) => v != null && isFinite(v))), log = series.every((s) => s.log);
  const range = data.curve.range ?? [Math.min(...sums), Math.max(...sums)]; let marks;
  if (log) { const a = Math.floor(Math.log10(range[0]) + 1e-6), b = Math.ceil(Math.log10(range[1]) - 1e-6); marks = Array.from({ length: b - a + 1 }, (_, i) => [a + i, "10" + sup(a + i)]); }
  else { const raw = (range[1] - Math.min(0, range[0])) / 4, e = 10 ** Math.floor(Math.log10(raw)), d = [1, 2, 2.5, 5, 10].find((m) => m * e >= raw) * e, a = Math.floor(Math.min(0, range[0]) / d), b = Math.ceil(range[1] / d - 1e-6); marks = Array.from({ length: b - a + 1 }, (_, i) => [(a + i) * d, String(+((a + i) * d).toPrecision(6))]); }
  const bot = marks[0][0], top = marks.at(-1)[0], box = { l: 46, r: 14, t: 30, b: 46, W: 1, H: 1 };
  const X = (i) => box.l + (box.W - box.l - box.r) * at[i], Y = (v) => box.t + (box.H - box.t - box.b) * (top - (log ? Math.log10(v) : v)) / (top - bot);
  const turnNow = () => k;
  function draw() {
    const { width, height } = plot.getBoundingClientRect(); if (!width) return; const k = hand ?? turnNow(); box.W = width; box.H = height; box.l = 46; box.r = 14;
    const y0 = box.H - box.b, x1 = box.W - box.r, every = Math.ceil(marks.length / 6), row = (v) => (log ? 10 ** v : v), roomy = series.length * N > 0 && (x1 - box.l) / N > 13; let s = "";
    marks.forEach(([v, name], i) => { if (i % every) return; const y = Y(row(v)); s += `<line x1="${box.l}" x2="${x1}" y1="${y}" y2="${y}" style="stroke:var(--${i ? "grid" : "ink"})"/><text x="${box.l - 10}" y="${y + 5}" text-anchor="end">${name}</text>`; });
    const nearest = ticks.reduce((m, t, i) => (Math.abs(t.at - at[k]) < Math.abs(ticks[m].at - at[k]) ? i : m), 0);
    /* 눈금의 글자가 겹치면 고르게 건너뛴다 */
    const spot = (t) => box.l + (x1 - box.l) * t.at, tight = (n) => ticks.some((t, i) => i >= n && i % n === 0 && spot(t) - spot(ticks[i - n]) < 4.5 * (String(t.label).length + String(ticks[i - n].label).length) + 5); let skip = 1; while (skip < ticks.length && tight(skip)) skip++;
    ticks.forEach((t, i) => { if (i % skip) return; const x = spot(t); s += `<text x="${x}" y="${y0 + 20}" text-anchor="middle"${i === nearest && Math.abs(t.at - at[k]) < 1e-6 ? ' font-weight="700"' : ""}>${t.label}</text>`; });
    series.forEach((c, j) => {
      const color = css(c.color), pts = c.values.map((v, i) => (v == null || !isFinite(v) ? null : [X(i), Y(v)])), path = (a) => a.filter(Boolean).map((p) => p.map((q) => q.toFixed(1)).join()).join(" ");
      s += `<polyline points="${path(pts)}" fill="none" style="stroke:${color}" stroke-opacity=".3" stroke-width="2"/><polyline points="${path(pts.slice(0, k + 1))}" fill="none" style="stroke:${color}" stroke-width="2.5" stroke-linejoin="round"/>`;
      pts.forEach((p, i) => { if (p && (roomy || i === k)) s += `<circle cx="${p[0]}" cy="${p[1]}" r="${i === k ? 8 : 4}" style="fill:${i <= k ? color : "var(--bg)"};stroke:${color}" stroke-width="1.5"/>`; });
      if (series.length > 1) { /* 이름은 다른 선과 가장 멀리 떨어진 자리에 붙인다 */
        const others = series.filter((o) => o !== c); let best = [-1, 0, 1]; pts.forEach((p, i) => { if (!p || at[i] < 0.12 || at[i] > 0.88) return; const g = others.map((o) => o.values[i] == null ? 1e3 : Y(o.values[i]) - p[1]), d = Math.min(...g.map(Math.abs)); if (d > best[0]) best = [d, i, g.every((q) => q > 0) ? -1 : 1]; });
        const p = pts[best[1]]; if (p) s += `<text x="${p[0]}" y="${p[1] + (best[2] < 0 ? -14 : 24)}" text-anchor="middle" font-weight="650" style="fill:${color}">${text.curve.series[j]}</text>`; }
    });
    s += `<text x="${(box.l + x1) / 2}" y="${box.H - 4}" text-anchor="middle">${text.curve.x}</text><text x="${box.l}" y="14">${text.curve.y}</text>`;
    plot.innerHTML = s; plot.ariaValueMax = N; plot.ariaValueNow = k + 1;
  }
  /* 끌면 재생을 멈추고 그 반복의 비교 화면을 바로 보여 준다 */
  let dragging = false;
  const hop = (i) => { i = clamp(i, 0, N - 1); const same = step === last && !live() && !auto; auto = paused = false; if (i !== k) load(i); seat = i ? 4 : 3; step = last; cell = i ? laps.findLast((c) => c.k === i) : null; clock = length(); stay = 0; all = false; if (!same) aim(0.3); const v = def.views[last], to = typeof v === "function" ? v({ k, N, auto: true }) : v; for (const n in now) if (tween(n)) now[n] = from[n] = want[n] = to[n] ?? 0; quiet = 0; mark(); };
  const pick = (e) => { const x = (e.clientX - plot.getBoundingClientRect().left - box.l) / (box.W - box.l - box.r); hop(at.reduce((m, a, i) => (Math.abs(a - x) < Math.abs(at[m] - x) ? i : m), 0)); };
  /* 손가락으로는 누르거나 옆으로 끌 때만 바뀐다. 위아래로 쓸면 페이지가 움직인다 */
  let press = null;
  plot.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") { press = [e.clientX, e.clientY]; return; } dragging = true; plot.setPointerCapture(e.pointerId); pick(e); });
  plot.addEventListener("pointermove", (e) => { if (press && !dragging) { const x = Math.abs(e.clientX - press[0]); dragging = x > 6 && x > Math.abs(e.clientY - press[1]); } if (dragging) pick(e); });
  plot.addEventListener("pointerup", (e) => { if (press && !dragging) pick(e); dragging = false; press = null; }); plot.addEventListener("pointercancel", () => { dragging = false; press = null; });
  plot.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, Home: -N, End: N }[e.key]; if (d) { e.preventDefault(); hop(k + d); } });

  /* ---------- 그리기 ---------- */
  const canvas = renderer.domElement; let before = performance.now(), ticket = 0, gaps = [];
  controls.addEventListener("change", () => { quiet = 0; });
  /* 그림을 누르면 멈추고 다시 누르면 이어진다. 끌어서 돌린 것은 세지 않는다 */
  let down = null; canvas.addEventListener("pointerdown", (e) => { down = [e.clientX, e.clientY, performance.now()]; }); canvas.addEventListener("click", (e) => {
    if (still || !down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5 || performance.now() - down[2] > 500) return; const on = busy(); play.click();
    const sign = document.createElement("div"); sign.className = "sign"; sign.setAttribute("aria-hidden", "true"); sign.innerHTML = on ? ICON.pause : ICON.play; sign.addEventListener("animationend", () => sign.remove()); stage.append(sign); });
  /* 세로로 쌓인 화면에서는 바퀴와 위아래 끌기를 페이지 스크롤에 넘긴다. 돌리기는 옆으로 끌기, 확대는 두 손가락이다 */
  canvas.addEventListener("wheel", (e) => { if (stacked && !e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true });
  /* 손가락으로는 좌우로만 돌리고, 옆으로 밀기 시작했을 때만 돌린다. 위아래로 밀면 페이지가 움직이고 구도는 그대로이다 */
  const fingers = new Map(); let turning = false;
  const touch = { pointerdown: (e) => { if (e.target === canvas) { const tilt = e.pointerType === "touch" ? controls.getPolarAngle() : null; controls.minPolarAngle = tilt ?? 0; controls.maxPolarAngle = tilt ?? Math.PI; fingers.set(e.pointerId, [e.clientX, e.clientY]); turning = fingers.size > 1; } }, pointermove: (e) => { const s = fingers.get(e.pointerId); if (!s || turning || !stacked || e.pointerType !== "touch") return; const x = Math.abs(e.clientX - s[0]), y = Math.abs(e.clientY - s[1]); if (x > 6 && x > y) turning = true; else e.stopImmediatePropagation(); }, pointerup: (e) => { fingers.delete(e.pointerId); }, pointercancel: (e) => { fingers.delete(e.pointerId); } };
  for (const n in touch) addEventListener(n, touch[n], { capture: true });
  /* 그리는 간격을 40장씩 모아, 느리거나 들쭉날쭉하면 화소를 줄인다. 33ms로 고르면 기기가 초당 30장으로 묶어 둔 것이므로 그대로 둔다 */
  function tune(gap) {
    if (gap > 0.25 || ratio <= 1) return; gaps.push(gap); if (gaps.length < 40) return;
    const mean = gaps.reduce((a, b) => a + b) / 40, rough = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / 40); gaps = []; if (mean < 0.024 || (mean < 0.036 && rough < 0.005)) return;
    ratio = Math.max(1, ratio * 0.8); renderer.setPixelRatio(ratio);
  }
  function frame(t) {
    if (gone) return; ticket = requestAnimationFrame(frame); const gap = (t - before) / 1000, dt = clamp(gap, 0, 0.05); before = t; if (!seen && !told) return;
    advance(dt); face(); if (!seen) return; controls.update();
    /* 움직임이 끝나면 그리지 않는다 */
    if (since < span || live() || !(view.ready?.(k, step) ?? true)) quiet = 0; else quiet += dt; if (quiet > 1.2) { gaps = []; return; }
    if (quiet === 0) tune(gap);
    const x = span ? clamp(since / span) : 1, e = cell?.lap && floor < 0.33 ? x : smooth(x); for (const n in want) now[n] = from[n] + (want[n] - from[n]) * e;
    const lap = cell?.lap ? part() : null, rate = still ? 1 : 1 - Math.exp(-dt * (lap === null ? 5.2 : 14));
    space.updateMatrixWorld(); view.update({ now, k, w: now.w, step, p: part(), lap, t: time, dt, rate, playing: live(), auto: seat === 4 }); renderer.render(space, camera);
  }
  function size() {
    place(); controls.rotateSpeed = stacked ? 0.55 : 1; const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; const half = Math.tan(cam.fov * Math.PI / 360); camera.fov = 2 * Math.atan(Math.max(half, half * 1.07 / camera.aspect)) * 180 / Math.PI;
    const shift = stacked ? 0 : Math.min(cam.shift, w * cam.shift / 822); camera.setViewOffset(w, h, -shift, 0, w, h); camera.updateProjectionMatrix(); quiet = 0; draw();
  }
  /* 무대가 화면 밖이면 그리지 않는다. 무대와 설명이 모두 화면 밖이거나 탭이 가려지면 재생을 멈추었다가 돌아오면 잇는다 */
  const away = () => { const off = (!seen && !told) || document.hidden; if (off && busy()) paused = parked = true; else if (!off && parked) paused = parked = false; };
  const sizer = new ResizeObserver(size), eye = new IntersectionObserver((list) => { for (const e of list) if (e.target === stage) { seen = e.isIntersecting; quiet = 0; } else told = e.isIntersecting; away(); }); sizer.observe(stage); sizer.observe(aside); eye.observe(stage); eye.observe($(".detail")); document.addEventListener("visibilitychange", away);
  canvas.addEventListener("webglcontextrestored", () => { quiet = 0; }); document.fonts.ready.then(() => gone || size());
  const start = seat; k = -1; visit(start); auto = !still; now.w ??= 0; size(); stage.classList.add("ready"); ticket = requestAnimationFrame(frame);

  return { N, now, camera, controls, load, go, visit, seek, stop: () => { auto = false; paused = true; }, play: () => { paused = false; auto = true; }, get state() { return { k, step, seat, p: part(), moving: busy(), auto }; },
    dispose() {
      gone = true; cancelAnimationFrame(ticket); sizer.disconnect(); eye.disconnect(); document.removeEventListener("visibilitychange", away); removeEventListener("scroll", settle); for (const n in touch) removeEventListener(n, touch[n], { capture: true }); view.dispose?.(); controls.dispose();
      space.traverse((o) => { o.geometry?.dispose(); for (const m of [o.material ?? []].flat()) { for (const u of Object.values(m.uniforms ?? {})) u.value?.isTexture && u.value.dispose(); m.map?.dispose(); m.dispose(); } });
      renderer.dispose(); renderer.forceContextLoss(); board.remove(); if (!root.querySelector(".board")) root.classList.remove("lesson");
    } };
}

