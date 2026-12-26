/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/mlff/scene.js by integration/port.mjs. Edit it there. */
/* 기계학습 힘장: 나트륨 이온 하나와 물 24분자. 좌표의 단위는 Å이고 z가 위이다 */
const CUT = 3.6, FLOOR = -7.24, HIGH = 1.75, KNEE = 0.46, DISC = 7.3, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };

/* 한 단계에 머무는 시간(초). 네 번째 다음 칸은 되풀이이고 kit이 정한다. 앞의 0.9초는 장면이 바뀌는 시간이다 */
const HOLD = [11, 10, 9.5, 10, undefined, 10];
/* 1단계의 시각표(초): 배치마다 [시작, 분자가 자리를 옮기는 시간]. 이어서 힘이 자라고, 사본이 줄어들며 아래의 빈자리로 간다 */
const TAKES = [[0, 0], [2.0, 0.8], [4.6, 0.8], [7.2, 0.8]], MINI = 0.25, TRAY = -8.45;
const span = (x, a, b) => ease((x - a) / (b - a));

/* 화살표의 옆모습 [반지름, 축 방향 거리, 기준점(0 꼬리, 1 촉 끝)]. 몸통이 촉으로 벌어지는 곳과 촉의 어깨를 곡선으로 잇는다 */
function profile() {
  const r = 0.05, out = [];
  const bez = (a, b, c, d, n, base) => { for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t, q = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t]; out.push([a[1] * q[0] + b[1] * q[1] + c[1] * q[2] + d[1] * q[3], a[0] * q[0] + b[0] * q[1] + c[0] * q[2] + d[0] * q[3], base]); } };
  bez([-r, 0], [-r, r * 0.55], [-r * 0.55, r], [0, r], 3, 0);
  bez([-0.62, r], [-0.49, r], [-0.455, 0.075], [-0.43, 0.118], 7, 1);
  bez([-0.43, 0.118], [-0.415, 0.146], [-0.385, 0.147], [-0.36, 0.137], 5, 1);
  bez([-0.36, 0.137], [-0.24, 0.092], [-0.12, 0.05], [-0.022, 0.017], 2, 1);
  bez([-0.022, 0.017], [-0.008, 0.012], [0, 0.007], [0, 0], 3, 1);
  return out;
}
const SHORT = 0.72, PERIOD = 10;

/* 멀리 있는 것을 바탕색 쪽으로 조금 옅게 해 앞뒤를 가린다 */
const AIR = `float air(vec3 p){ return clamp((distance(eye,p)-length(eye)+1.)/7.,0.,1.)*.34; }`;

/* 모델이 예측한 힘의 색: 화살표와 곡선이 함께 쓴다 */
const FORCE = "#2f55a4";

const ROT = `vec3 rot(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }`;

export default {
  loop: [4, 2],
  camera: { position: [0, 19.6, 43], target: [0, -1.5, 0], min: 16, max: 110 },
  /* 되풀이하는 동안에는 두 화살표와 지형을 남겨 두고 이웃의 구만 켰다 끈다 */
  views: [
    { truth: 1, net: 0, disc: 0, pred: 0, move: 0, tray: 1 },
    ({ k, auto }) => ({ truth: auto && k ? 1 : 0, net: auto && k ? 0.8 : 1, disc: k ? 1 : 0, pred: auto && k ? 1 : 0, move: 0, tray: 0 }),
    ({ k, auto }) => ({ truth: auto && k ? 1 : 0, net: 0, disc: 1, pred: auto && k ? 1 : 0, move: 0, tray: 0 }),
    { truth: 1, net: 0, disc: 1, pred: 1, move: 0, tray: 0 },
    { truth: 0, net: 0, disc: 1, pred: 1, move: 1, tray: 0 },
  ],
  pace: { hold: HOLD, endless: [5], period: PERIOD,
    /* 재생 막대의 구간: [시작, 식의 몇째 항인지] */
    parts: [TAKES.map(([t]) => [t / (HOLD[0] - 0.9)]), [[0, 2], [0.41, 0], [0.5, 2], [0.85, 0]], [[0, 1], [0.88, 0]], [[0, 1], [0.6, 0]], undefined, [0, 1, 2, 3].map((i) => [i / 4 * PERIOD / (HOLD[5] - 0.9)])] },

  async load({ json, bytes, palette }) {
    const [meta, mol] = await Promise.all([json("meta.json"), bytes("molecule.bin")]);
    const s = meta.step, n = s.length, x = (v) => Math.log(v / s[0]) / Math.log(s[n - 1] / s[0]);
    return { n, meta, mol, curve: { at: s.map(x), ticks: [10, 100, 1000].map((v) => ({ at: x(v), label: String(v) })), series: [{ color: FORCE, values: meta.force, log: true }, { color: palette.gold, values: meta.energy, log: true }] } };
  },

  async build(ctx, { meta, mol, n }) {
    const { T, camera, world, still, dark, glsl, shade, vec3 } = ctx, atoms = meta.x.length, trash = [];
    const own = (x) => (trash.push(x), x), V3 = (h) => { const c = parseInt(h.slice(1), 16); return new T.Vector3(c >> 16, (c >> 8) & 255, c & 255).divideScalar(255); };
    const PAPER = V3(dark ? "#1b1b1b" : "#f4efe6"), eye = { value: new T.Vector3() }, paper = { value: PAPER };
    const add = (geo, mat, order = 0) => { const m = new T.Mesh(own(geo), own(mat)); m.frustumCulled = false; m.renderOrder = order; world.add(m); return m; };
    const shader = (o) => new T.ShaderMaterial({ glslVersion: T.GLSL3, ...o });

    /* 컷오프의 선은 어느 양의 색도 아닌 회청색이다 */
    const RIM = dark ? "vec3(.68,.75,.80)" : "vec3(.31,.38,.43)";

    /* 물과 이온. 분자마다 회전과 이동을 따로 주고, 확산광은 Cycles에서 구운 값을 쓴다 */
    const turn = Array.from({ length: 25 }, () => new T.Vector4(0, 0, 0, 1)), shift = Array.from({ length: 25 }, () => new T.Vector3()), lit = new Float32Array(atoms), hop = Float32Array.from(meta.hops);
    const [vn, fn] = meta.mol, geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(new Uint16Array(mol, 0, vn * 4), 4, true));
    geo.setAttribute("normal", new T.BufferAttribute(new Int8Array(mol, vn * 8, vn * 4), 4, true));
    geo.setAttribute("tint", new T.BufferAttribute(new Uint8Array(mol, vn * 12, vn * 4), 4, true));
    geo.setAttribute("bake", new T.BufferAttribute(new Uint8Array(mol, vn * 16, vn * 4), 4, true));
    geo.setIndex(new T.BufferAttribute(new Uint32Array(mol, vn * 20, fn * 3), 1));
    const B = { eye, paper, turn: { value: turn }, shift: { value: shift }, lit: { value: lit }, hop: { value: hop }, net: { value: 0 }, calm: { value: 0 }, ball: { value: 1 }, live: { value: 0 } };
    add(geo, shader({ uniforms: B,
      vertexShader: `uniform vec4 turn[25]; uniform vec3 shift[25]; uniform float lit[${atoms}],hop[${atoms}]; in vec4 tint,bake; out vec3 n,p,c,l; out vec3 s; ${ROT}
void main(){ int a=int(tint.a*255.+.5),g=int(bake.a*255.+.5); p=rot(turn[g],position*20.-10.)+shift[g]; n=rot(turn[g],normal); c=tint.rgb; l=bake.rgb*bake.rgb*2.5; s=vec3(lit[a],step(1.5,hop[a]),a==0?.4:1.); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; uniform vec3 eye,paper; uniform float net,calm,ball,live; in vec3 n,p,c,l; in vec3 s; out vec4 color; ${glsl.TONE} ${glsl.SKY} ${AIR}
void main(){ vec3 N=normalize(n),v=normalize(eye-p),d8=mix(l,day(N),live); float a=max(dot(N,v),0.),F=.045+.955*pow(1.-a,5.)*.55,o=smoothstep(.10,.75,d8.g);
  vec3 k=mix(lin(c),lin(vec3(.40,.27,.58)),s.x*.86); vec3 q=out8(k*d8*.92*(1.-F)+sky(reflect(-v,N))*F*o);
  q=mix(q,paper,max(net*s.y*(1.-s.x),calm*s.z)*.52);
  float d=length(p)-${CUT.toFixed(1)}*ball; q=mix(q,${RIM},net*.9*(1.-smoothstep(.6,1.5,abs(d)/fwidth(d))));
  color=vec4(mix(q,paper,air(p)),1.); }` }));

    /* 이온 둘레에 모이는 빛 */
    const H = { at: { value: new T.Vector3() }, glow: { value: 0 } };
    add(new T.PlaneGeometry(2, 2), shader({ uniforms: H, transparent: true, depthWrite: false,
      vertexShader: `uniform vec3 at; out vec2 u; void main(){ u=position.xy; vec4 c=modelViewMatrix*vec4(at,1.); c.xy+=u*1.9; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `precision highp float; uniform float glow; in vec2 u; out vec4 color; void main(){ float r=length(u); color=vec4(.455,.325,.60,glow*.62*pow(max(1.-r,0.),1.7)); }` }), 1);

    /* 컷오프 구: 가장자리로 갈수록 짙어지는 막과 큰 원 셋 */
    const S = { eye, net: B.net, at: H.at, ball: B.ball };
    for (const side of [T.BackSide, T.FrontSide]) add(new T.SphereGeometry(CUT, 96, 64), shader({ uniforms: S, transparent: true, depthWrite: false, side,
      vertexShader: `uniform vec3 at; uniform float ball; out vec3 p,o; void main(){ o=position; p=position*ball+at; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; uniform vec3 eye; uniform float net; in vec3 p,o; out vec4 color;
float ring(vec3 u,vec3 a){ float d=dot(u,normalize(a)); return 1.-smoothstep(.55,1.45,abs(d)/fwidth(d)); }
void main(){ vec3 N=normalize(o); float f=1.-abs(dot(N,normalize(eye-p))); const float back=${side === T.BackSide ? "1." : "0."};
  float g=max(ring(N,vec3(.10,-.16,1.)),max(ring(N,vec3(1.,.42,-.10)),ring(N,vec3(-.36,1.,.22))));
  float a=mix(.10,.05,back)+mix(.50,.16,back)*pow(f,3.2); vec3 c=mix(vec3(.70,.75,.79),vec3(.40,.47,.53),smoothstep(.55,1.,f));
  float k=g*mix(.85,.34,back); color=vec4(mix(c,${RIM},k),max(a,k)*net); }` }), side === T.BackSide ? 2 : 5);

    /* 가는 관과 안내선 */
    const paths = meta.paths, rods = paths.length + atoms, SIDE = 12, CUTS = 28, rod = new T.InstancedBufferGeometry(), rp = [], ri = [];
    for (let i = 0; i <= CUTS; i++) for (let j = 0; j < SIDE; j++) rp.push(Math.cos(j / SIDE * TAU), Math.sin(j / SIDE * TAU), i / CUTS);
    for (let i = 0; i < CUTS; i++) for (let j = 0; j < SIDE; j++) { const a = i * SIDE + j, b = i * SIDE + (j + 1) % SIDE; ri.push(a, b, a + SIDE, b, b + SIDE, a + SIDE); }
    rod.setAttribute("position", new T.Float32BufferAttribute(rp, 3)); rod.setIndex(ri); rod.instanceCount = rods;
    const inst = (g, name, k, size) => { const a = new T.InstancedBufferAttribute(new Float32Array(k * size), size); a.setUsage(T.DynamicDrawUsage); g.setAttribute(name, a); return a; };
    const rA = inst(rod, "a", rods, 3), rB = inst(rod, "b", rods, 3), rL = inst(rod, "look", rods, 4); // look: 반지름, 빛의 자리, 종류(0 관, 2 빛이 지나간 관, -1과 1 안내선, 3 힘의 신호가 오르는 안내선), 짙기
    add(rod, shader({ uniforms: { eye, paper, mine: { value: V3(dark ? "#8aa8e6" : FORCE) } }, transparent: true,
      vertexShader: `in vec3 a,b; in vec4 look; out vec3 n,p; out vec3 q;
void main(){ vec3 w=b-a; float L=max(length(w),1e-4); w/=L; vec3 u=normalize(abs(w.z)<.9?cross(w,vec3(0,0,1)):cross(w,vec3(1,0,0))),v=cross(w,u),d=u*position.x+v*position.y;
  float t=position.z,s=look.y,tube=look.z==0.||look.z==2.?1.:0.,run=step(0.,s)*step(s,1.)*smoothstep(0.,.08,s)*(1.-smoothstep(.94,1.,s)),e=(t-s)*L/mix(.42,.30,tube),pulse=run*exp(-e*e),r=look.x*(1.+pulse*(look.z==3.?6.:mix(3.4,1.9,tube)));
  if(tube<.5){ float h=(1.-t)*L; r=max(r,sqrt(max(0.,.0049-h*h))); }
  p=a+w*t*L+d*r; n=d; q=vec3(pulse,look.z==2.?1.:look.z==3.?smoothstep(s-.02,s+.02,t):tube*step(t,s),tube>.5?0.:look.z); gl_Position=look.w<.004?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); ink=look.w; }`.replace("out vec3 q;", "out vec3 q; out float ink;"),
      fragmentShader: `precision highp float; uniform vec3 eye,paper,mine; in vec3 n,p,q; in float ink; out vec4 color; ${glsl.TONE} ${glsl.SKY}
void main(){ vec3 N=normalize(n),l=day(N); vec3 c=q.z==0.?mix(mix(${dark ? "vec3(.46,.50,.54)" : "vec3(.66,.70,.73)"},${dark ? "vec3(.31,.55,.57)" : "vec3(.45,.70,.70)"},q.y*.9),${vec3(shade.teal)},q.x):q.z<0.?${vec3(shade.gold)}:${vec3(shade.line[1])};
  if(q.z>2.) c=mix(${vec3(shade.gold)},mine,max(q.y,smoothstep(.05,.5,q.x))); color=vec4(out8(lin(c)*l),q.z>2.?mix(ink*mix(.55,1.5,q.y),1.,q.x):ink*(q.z==0.?1.:mix(.55,1.,q.x))); }` }), 3);

    /* 화살표: 길이가 달라져도 촉은 그대로이고, 아주 짧을 때만 전체가 함께 작아진다 */
    const pr = profile(), ring = 16, ag = new T.InstancedBufferGeometry(), ap = [], an = [], aa = [], ai = [];
    pr.forEach(([r, z, b], i) => { const p = pr[Math.max(0, i - 1)][2] === b && i ? pr[i - 1] : pr[i], q = pr[i + 1]?.[2] === b ? pr[i + 1] : pr[i]; let nr = q[1] - p[1], nz = p[0] - q[0]; const l = Math.hypot(nr, nz) || 1; nr /= l; nz /= l; if (i === pr.length - 1) { nr = 0; nz = 1; } for (let j = 0; j < ring; j++) { ap.push(r, z, b); an.push(nr, nz); aa.push(j / ring * TAU); } });
    for (let i = 0; i < pr.length - 1; i++) for (let j = 0; j < ring; j++) { const a = i * ring + j, b = i * ring + (j + 1) % ring; ai.push(a, b, a + ring, b, b + ring, a + ring); }
    ag.setAttribute("position", new T.Float32BufferAttribute(ap, 3)); ag.setAttribute("slope", new T.Float32BufferAttribute(an, 2)); ag.setAttribute("ang", new T.Float32BufferAttribute(aa, 1)); ag.setIndex(ai); ag.instanceCount = atoms * 2;
    const aF = inst(ag, "from", atoms * 2, 3), aV = inst(ag, "vec", atoms * 2, 3), aL = inst(ag, "look", atoms * 2, 3); // look: 굵기, 짙기, 종류(0 정답, 1 예측)
    /* 바탕색 테두리를 한 겹 둘러, 뒤에 있는 원자나 화살표와 겹쳐도 윤곽이 남게 한다 */
    const arrow = (edge, head = "", tail = "") => `in vec2 slope; in float ang; in vec3 from,vec,look; out vec3 n,p; out vec2 q; ${head}
void main(){ float L=length(vec); vec3 w=vec/max(L,1e-5),u=normalize(abs(w.z)<.9?cross(w,vec3(0,0,1)):cross(w,vec3(1,0,0))),v=cross(w,u),d=u*cos(ang)+v*sin(ang); float s=min(look.x,L/${SHORT.toFixed(2)})${tail ? "*mix(2.1,1.,place[int(slot+.5)].w)" : ""};
  n=d*slope.x+w*slope.y; p=from+w*(position.z*L+position.y*s)+d*position.x*s+n*${edge}*min(1.,s*1.2); q=look.yz; ${tail} gl_Position=L<.10?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
    const A = { eye, paper, mine: { value: V3(dark ? "#8aa8e6" : FORCE) }, truth: { value: V3(dark ? "#e0807a" : "#a93838") } };
    add(ag, shader({ uniforms: A, vertexShader: arrow("0."), fragmentShader: `precision highp float; uniform vec3 eye,paper,mine,truth; in vec3 n,p; in vec2 q; out vec4 color; ${glsl.TONE} ${glsl.SKY} ${AIR}
void main(){ vec3 N=normalize(n),v=normalize(eye-p); float F=.04+.5*pow(1.-max(dot(N,v),0.),5.); vec3 c=q.y<.5?truth:mine;
  color=vec4(mix(paper,out8(lin(c)*day(N)*(1.-F)+sky(reflect(-v,N))*F*.7),q.x*(1.-air(p))),1.); }` }));
    add(ag, shader({ uniforms: A, side: T.BackSide, vertexShader: arrow(".034"), fragmentShader: `precision highp float; uniform vec3 paper; out vec4 color; void main(){ color=vec4(paper,1.); }` }));

    /* 어긋난 만큼 벌어진 면: 정답 화살표와 예측 화살표 사이 */
    const wg = new T.BufferGeometry(), wP = new T.BufferAttribute(new Float32Array(atoms * 12), 3), wA = new T.BufferAttribute(new Float32Array(atoms * 4), 1), wi = [];
    for (let i = 0; i < atoms; i++) { const a = i * 4; wi.push(a, a + 1, a + 2, a, a + 2, a + 3); }
    wg.setAttribute("position", wP); wg.setAttribute("ink", wA); wg.setIndex(wi);
    add(wg, shader({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: `in float ink; out float a; void main(){ a=ink; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `precision highp float; in float a; out vec4 color; void main(){ if(a<.004) discard; color=vec4(.663,.22,.22,a); }` }), 4);

    /* 어긋난 크기를 지름으로 하는 원: 두 화살표의 촉 사이에 놓는다 */
    const cg = new T.InstancedBufferGeometry(); cg.setAttribute("position", new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3]); cg.instanceCount = atoms;
    const cC = inst(cg, "mid", atoms, 4), cI = inst(cg, "ink", atoms, 1);
    add(cg, shader({ uniforms: { tone: A.truth }, transparent: true, depthWrite: false, vertexShader: `in vec4 mid; in float ink; out vec2 u; out float a; void main(){ u=position.xy*1.6; a=ink; vec4 c=modelViewMatrix*vec4(mid.xyz,1.); c.xy+=u*mid.w*length(modelViewMatrix[0].xyz); c.z+=.1; gl_Position=ink<.004?vec4(2.,2.,2.,1.):projectionMatrix*c; }`,
      fragmentShader: `precision highp float; uniform vec3 tone; in vec2 u; in float a; out vec4 color; void main(){ float r=length(u),w=fwidth(r),rim=1.-smoothstep(.7*w,1.7*w,abs(r-1.)),fill=1.-smoothstep(1.-w,1.+w,r); color=vec4(tone,a*max(rim*.55,fill*.17)); }` }), 4);

    /* 에너지 지형: 원자별 에너지를 저마다의 자리에 번지게 놓고 더한 면 */
    const M = meta.field, W = meta.half, sig = meta.sigma, cell = 2 * W / (M - 1), F = new Float32Array(M * M), bits = new Uint16Array(M * M), gy = new Float32Array(M);
    const tex = own(new T.DataTexture(bits, M, M, T.RedFormat, T.HalfFloatType)); tex.minFilter = tex.magFilter = T.LinearFilter; tex.unpackAlignment = 1;
    const sheets = (bytes, size, count) => { const t = own(new T.DataArrayTexture(bytes, size, size, count)); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; return t; }, side = meta.light;
    const RINGS = 150, SEG = 300, dp = [0, 0, 0], di = [];
    for (let i = 1; i <= RINGS; i++) for (let j = 0; j < SEG; j++) dp.push(DISC * i / RINGS * Math.cos(j / SEG * TAU), DISC * i / RINGS * Math.sin(j / SEG * TAU), 0);
    for (let j = 0; j < SEG; j++) di.push(0, 1 + j, 1 + (j + 1) % SEG);
    for (let i = 0; i < RINGS - 1; i++) for (let j = 0; j < SEG; j++) { const a = 1 + i * SEG + j, b = 1 + i * SEG + (j + 1) % SEG; di.push(a, a + SEG, b, b, a + SEG, b + SEG); }
    const dg = new T.BufferGeometry(); dg.setAttribute("position", new T.Float32BufferAttribute(dp, 3)); dg.setIndex(di);
    const L = { f: { value: tex }, bake: { value: sheets(new Uint8Array(4).fill(172), 1, 1) }, layer: { value: new T.Vector3() }, show: { value: 0 }, wave: { value: 99 }, flash: { value: 0 }, paper };
    const HGT = `float H(vec2 p){ return ${HIGH}*tanh(texture(f,p/${(2 * W).toFixed(2)}*(1.-1./${M}.)+.5).r/${KNEE}); }`;
    const land = add(dg, shader({ uniforms: L, transparent: true, side: T.DoubleSide,
      vertexShader: `precision highp float; uniform sampler2D f; out vec2 xy; out float z; ${HGT} void main(){ xy=position.xy; z=H(xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(xy,z+${FLOOR.toFixed(2)},1.); }`,
      fragmentShader: `precision highp float; precision highp sampler2DArray; uniform sampler2DArray bake; uniform vec3 layer,paper; uniform float show,wave,flash; in vec2 xy; in float z; out vec4 color; ${glsl.TONE}
vec3 down(float t){ vec3 c[6]=vec3[6](${shade.down.map(vec3)}); float s[6]=float[6](0.,.10,.28,.50,.75,1.); vec3 o=c[0]; for(int i=0;i<5;i++) o=mix(o,c[i+1],smoothstep(s[i],s[i+1],t)); return o; }
vec3 up(float t){ return mix(mix(${shade.up.slice(0, 2).map(vec3)},smoothstep(0.,.22,t)),${vec3(shade.up[2])},smoothstep(.18,.62,t)); }
void main(){ vec2 u=xy/${(2 * W).toFixed(2)}*(1.-1./${side}.)+.5; vec3 a=texture(bake,vec3(u,layer.x)).rgb,b=texture(bake,vec3(u,layer.y)).rgb,l=mix(vec3(1.40,1.37,1.32),mix(a*a,b*b,layer.z)*2.5,1.-smoothstep(wave,wave+1.6,length(xy)));
  float d=z/${HIGH}; vec3 c=d<0.?down(-d):up(d); float f=z/.16,g=fwidth(f),h=abs(fract(f+.5)-.5)/max(g,1e-4),k=(1.-smoothstep(.75,1.7,h))*(1.-smoothstep(.35,.7,g))*step(.5,abs(f))*smoothstep(.02,.06,g*.16/max(length(fwidth(xy)),1e-5));
  c=mix(c,z<0.?${vec3(shade.line[0])}:${vec3(shade.line[1])},k*(z<0.?.8:.7)); c=out8(lin(c)*l*.86); c=mix(c,${dark ? "vec3(.99,.93,.76)" : "vec3(1.,.97,.86)"},flash*.58*(1.-.6*k)); float edge=mix(.07,.19,flash),rim=1.-smoothstep(${DISC.toFixed(2)}-edge,${(DISC + 0.05).toFixed(2)}-edge,length(xy)); color=vec4(mix(mix(${dark ? "vec3(.42,.40,.38)" : "vec3(.45,.42,.40)"},${vec3(shade.gold)},flash),c,rim),show); }` }));
    /* 지형의 빛은 3단계에서 처음 쓰므로 원자를 그린 뒤에 받는다 */
    let baked = false; ctx.later(async () => { L.bake.value = sheets(new Uint8Array(await ctx.bytes("light.bin")), side, n); baked = true; });
    const reach = Math.ceil(3.4 * sig / cell);
    function terrain(e) {
      F.fill(0); const q = 1 / (TAU * sig * sig), z = 1 / (2 * sig * sig);
      for (let i = 0; i < atoms; i++) {
        const cx = (pos[i].x + W) / cell, cy = (pos[i].y + W) / cell, x0 = Math.max(0, Math.round(cx) - reach), x1 = Math.min(M - 1, Math.round(cx) + reach), y0 = Math.max(0, Math.round(cy) - reach), y1 = Math.min(M - 1, Math.round(cy) + reach);
        for (let x = x0; x <= x1; x++) gy[x] = Math.exp(-(((x - cx) * cell) ** 2) * z);
        for (let y = y0; y <= y1; y++) { const v = e[i] * q * Math.exp(-(((y - cy) * cell) ** 2) * z); for (let x = x0; x <= x1; x++) F[y * M + x] += v * gy[x]; }
      }
      for (let i = 0; i < F.length; i++) bits[i] = T.DataUtils.toHalfFloat(F[i]);
      tex.needsUpdate = true;
    }
    const height = (x, y) => { const i = clamp(Math.round((x + W) / cell), 0, M - 1), j = clamp(Math.round((y + W) / cell), 0, M - 1); return HIGH * Math.tanh(F[j * M + i] / KNEE); };

    /* 분자마다 질량 중심의 이동과 회전을 사인 셋씩 더해 만든 움직임. 회전이 이동보다 빠르고, PERIOD초마다 처음 자리로 돌아온다 */
    const seed = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
    const waves = Array.from({ length: 25 }, (_, g) => Array.from({ length: 6 }, (_, c) => [0, 1, 2].map((j) => ({ a: (c < 3 ? 0.30 : 0.20) / (1 + 0.55 * j) * (0.7 + 0.6 * seed(g * 41 + c * 7 + j)), w: TAU / PERIOD * ((c < 3 ? 2 : 4) + j + (seed(g * 17 + c * 5 + j + 300) > 0.6 ? 1 : 0)), p: TAU * seed(g * 29 + c * 3 + j + 700) }))));
    const MASS = { Na: 23, O: 16, H: 1 }, mass = meta.type.map((t) => MASS[t]), home = meta.x.map((p) => new T.Vector3(...p)), pos = home.map((p) => p.clone()), quat = Array.from({ length: 25 }, () => new T.Quaternion());
    const centre = quat.map((_, g) => { const c = new T.Vector3(); let m = 0; meta.group.forEach((q, i) => { if (q === g) { c.addScaledVector(home[i], mass[i]); m += mass[i]; } }); return c.divideScalar(m); });
    const v = new T.Vector3(), axis = new T.Vector3(), fT = home.map(() => new T.Vector3()), fP = home.map(() => new T.Vector3()), fM = home.map(() => new T.Vector3());
    /* DFT의 힘이 작은 3분의 1은 화살표를 그리지 않는다. 5단계에서는 모두 그린다 */
    const strong = (f) => { const l = f.map((x) => Math.hypot(...x)), cut = [...l].sort((a, b) => a - b)[Math.round(atoms / 3)]; return l.map((x) => (x >= cut ? 1 : 0)); }, keep = strong(meta.dft);
    let tau = 0, key = "", eAt = 0, fAt = 0, cfg = 3, ready = false; const energy = new Float32Array(atoms);

    /* 학습 데이터의 배치 넷. 마지막은 다음 단계부터 쓰는 배치이다 */
    const takes = [...meta.conf.map((c) => ({ q: c.q.map((q) => new T.Quaternion(...q)), s: c.s.map((d) => new T.Vector3(...d)), f: c.f.map((f) => new T.Vector3(...f)), keep: strong(c.f) })), { q: quat.map(() => new T.Quaternion()), s: quat.map(() => new T.Vector3()), f: meta.dft.map((f) => new T.Vector3(...f)), keep }];
    const spinQ = new T.Quaternion(), spinS = new T.Vector3();
    function pose(move, t) {
      const c0 = takes[Math.floor(cfg)], c1 = takes[Math.min(3, Math.floor(cfg) + 1)], cw = cfg - Math.floor(cfg);
      for (let g = 0; g < 25; g++) {
        const c = waves[g].map((w) => (move ? w.reduce((y, q) => y + q.a * Math.sin(q.w * t + q.p), 0) * move : 0)), o = centre[g];
        axis.set(c[3], c[4], c[5]); const th = axis.length(); quat[g].setFromAxisAngle(th ? axis.divideScalar(th) : axis.set(0, 0, 1), th);
        if (cfg < 3) { quat[g].multiply(spinQ.slerpQuaternions(c0.q[g], c1.q[g], cw)); spinS.lerpVectors(c0.s[g], c1.s[g], cw); } else spinS.set(0, 0, 0);
        v.copy(o).applyQuaternion(quat[g]); shift[g].set(o.x + c[0] + spinS.x - v.x, o.y + c[1] + spinS.y - v.y, o.z + c[2] + spinS.z - v.z); turn[g].copy(quat[g]);
      }
      for (let i = 0; i < atoms; i++) { const g = meta.group[i]; pos[i].copy(home[i]).applyQuaternion(quat[g]).add(shift[g]); }
    }
    /* 움직이는 동안의 힘은 질량 × 가속도이다. 앞뒤 순간의 자리에서 가속도를 구한다 */
    function newton(t) {
      const h = 0.02; for (const f of fM) f.set(0, 0, 0);
      for (const [d, c] of [[-h, 1], [h, 1], [0, -2]]) { pose(1, t + d); fM.forEach((f, i) => f.addScaledVector(pos[i], c)); }
      fM.forEach((f, i) => f.multiplyScalar(mass[i] / (h * h)));
    }
    let sum = 0; for (let t = 0; t < 40; t++) { newton(t * 1.7); fM.forEach((f, i) => { if (mass[i] === 16) sum += f.length() / (24 * 40); }); }

    /* 모은 자료: 배치마다 만든 작은 사본. 자리와 크기는 place가 정하고, 처음에는 큰 분자와 겹쳐 있다가 줄어들며 빈자리로 간다 */
    const place = { value: Array.from({ length: 4 }, () => new T.Vector4()) }, slots = [-6.15, -2.05, 2.05, 6.15].map((x) => new T.Vector3(x, 0, TRAY + 1.05)), heart = new T.Vector3(0, 0, 1.4), copies = 4 * atoms;
    const HEAD = `in float slot; uniform vec4 place[4];`, MOVE = `p=place[int(slot+.5)].xyz+(p-vec3(0.,0.,1.4))*place[int(slot+.5)].w;`, gone = "place[int(slot+.5)].w<.01";
    const bg = new T.InstancedBufferGeometry().copy(new T.SphereGeometry(1, 16, 11)), sg = new T.InstancedBufferGeometry(), sp = [], si = [], bonds = []; meta.group.forEach((g, i) => { if (g && meta.type[i] === "O") bonds.push([i, i + 1], [i, i + 2]); });
    for (let i = 0; i < 2; i++) for (let j = 0; j < 10; j++) sp.push(Math.cos(j / 10 * TAU), Math.sin(j / 10 * TAU), i); for (let j = 0; j < 10; j++) { const b = (j + 1) % 10; si.push(j, b, j + 10, b, b + 10, j + 10); }
    sg.setAttribute("position", new T.Float32BufferAttribute(sp, 3)); sg.setIndex(si); bg.instanceCount = copies; sg.instanceCount = 4 * bonds.length;
    const mg = new T.InstancedBufferGeometry(); for (const name of ["position", "slope", "ang"]) mg.setAttribute(name, ag.getAttribute(name)); mg.setIndex(ag.index); mg.instanceCount = copies;
    const bC = inst(bg, "ball", copies, 4), bK = inst(bg, "hue", copies, 3), bS = inst(bg, "slot", copies, 1), sA = inst(sg, "a", 4 * bonds.length, 3), sB = inst(sg, "b", 4 * bonds.length, 3), sS = inst(sg, "slot", 4 * bonds.length, 1), mF = inst(mg, "from", copies, 3), mV = inst(mg, "vec", copies, 3), mL = inst(mg, "look", copies, 3), mS = inst(mg, "slot", copies, 1);
    const HUE = { Na: V3("#8f76b8"), O: V3("#b4483f"), H: V3("#f3ede3") };
    for (let j = 0; j < 4; j++) {
      cfg = j; pose(0, 0);
      for (let i = 0; i < atoms; i++) { const o = j * atoms + i, p = pos[i], f = takes[j].f[i], l = f.length(), r = (meta.r[i] - 0.04) / l; bC.setXYZW(o, p.x, p.y, p.z, meta.r[i]); bK.setXYZ(o, ...HUE[meta.type[i]].toArray()); bS.setX(o, j); mF.setXYZ(o, p.x + f.x * r, p.y + f.y * r, p.z + f.z * r); mV.setXYZ(o, ...f.clone().multiplyScalar(takes[j].keep[i]).toArray()); mL.setXYZ(o, 1, 1, 0); mS.setX(o, j); }
      bonds.forEach(([a, b], i) => { const o = j * bonds.length + i; sA.setXYZ(o, ...pos[a].toArray()); sB.setXYZ(o, ...pos[b].toArray()); sS.setX(o, j); });
    }
    const PALE = `precision highp float; uniform vec3 eye,paper; in vec3 n,p,c; in float w; out vec4 color; ${glsl.TONE} ${glsl.SKY} void main(){ vec3 N=normalize(n); color=vec4(mix(out8(skin(c,day(N),N,normalize(eye-p))),paper,.52*w),1.); }`, tiny = [
      add(bg, shader({ uniforms: { eye, paper, place }, vertexShader: `in vec4 ball; in vec3 hue; ${HEAD} out vec3 n,p,c; out float w; void main(){ n=position; p=ball.xyz+position*ball.w*(ball.w>.5?mix(1.8,1.,place[int(slot+.5)].w):1.); c=hue; w=ball.w>.5?.4:1.; ${MOVE} gl_Position=${gone}?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: PALE })),
      add(sg, shader({ uniforms: { eye, paper, place }, vertexShader: `in vec3 a,b; ${HEAD} out vec3 n,p,c; out float w; void main(){ vec3 z=normalize(b-a),u=normalize(abs(z.z)<.9?cross(z,vec3(0,0,1)):cross(z,vec3(1,0,0))),v=cross(z,u); n=u*position.x+v*position.y; p=mix(a,b,position.z)+n*.135; c=mix(vec3(.706,.282,.247),vec3(.953,.929,.890),position.z); w=1.; ${MOVE} gl_Position=${gone}?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`, fragmentShader: PALE })),
      add(mg, shader({ uniforms: { ...A, place }, vertexShader: arrow("0.", HEAD, MOVE), fragmentShader: `precision highp float; uniform vec3 truth; in vec3 n,p; in vec2 q; out vec4 color; ${glsl.TONE} ${glsl.SKY} void main(){ color=vec4(out8(lin(truth)*day(normalize(n))*.96),1.); }` })),
    ];
    /* 자료가 놓일 빈자리 넷 */
    const dish = { show: { value: 0 }, full: { value: 0 } }, plate = own(new T.CircleGeometry(1.86, 72)), glaze = own(shader({ uniforms: dish, transparent: true, side: T.DoubleSide, depthWrite: false, vertexShader: `out vec2 u; void main(){ u=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp float; uniform float show,full; in vec2 u; out vec4 color; void main(){ float r=length(u),w=fwidth(r)*(1.+full),k=1.-smoothstep(.5*w,1.5*w,abs(r-1.77)); color=vec4(mix(${dark ? "vec3(.122,.118,.110),vec3(.50,.48,.45)" : "vec3(.985,.97,.935),vec3(.45,.42,.40)"},k),show*(r<1.77?1.:k)); color.rgb=mix(color.rgb,${dark ? "vec3(.72,.60,.85)" : "vec3(.455,.325,.60)"},full*mix(.10,1.,k)*step(.001,color.a)); }` })), plates = slots.map((c) => { const m = new T.Mesh(plate, glaze); m.position.set(c.x, c.y, TRAY); m.renderOrder = -1; world.add(m); return m; });

    /* 5단계의 자취: 산소와 이온이 지나온 길 */
    const TRAIL = 110, tg = new T.InstancedBufferGeometry(); tg.setAttribute("position", sg.getAttribute("position")); tg.setIndex(sg.index); tg.instanceCount = 25 * TRAIL;
    const tA = inst(tg, "a", 25 * TRAIL, 3), tB = inst(tg, "b", 25 * TRAIL, 3), tW = inst(tg, "when", 25 * TRAIL, 1), trail = { now: { value: 0 }, ink: { value: 0 }, eye, paper };
    const path = (g, t) => waves[g].slice(0, 3).map((w, c) => centre[g].getComponent(c) + w.reduce((y, q) => y + q.a * Math.sin(q.w * t + q.p), 0));
    for (let g = 0; g < 25; g++) for (let i = 0; i < TRAIL; i++) { const o = g * TRAIL + i; tA.setXYZ(o, ...path(g, i / TRAIL * PERIOD)); tB.setXYZ(o, ...path(g, (i + 1) / TRAIL * PERIOD)); tW.setX(o, (i + 1) / TRAIL * PERIOD); }
    const wake = add(tg, shader({ uniforms: trail, transparent: true, vertexShader: `in vec3 a,b; in float when; uniform float now; out vec3 n,p; void main(){ vec3 z=normalize(b-a),u=normalize(abs(z.z)<.9?cross(z,vec3(0,0,1)):cross(z,vec3(1,0,0))),v=cross(z,u); n=u*position.x+v*position.y; p=mix(a,b,position.z)+n*.030; gl_Position=when>now?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; uniform vec3 eye,paper; uniform float ink; in vec3 n,p; out vec4 color; ${glsl.TONE} ${glsl.SKY} void main(){ color=vec4(out8(lin(${dark ? "vec3(.72,.60,.85)" : "vec3(.455,.325,.60)"})*day(normalize(n))),ink); }` }), 3);

    /* 차례: 이온에서 가까운 원자부터(3단계), 왼쪽부터(4단계의 힘), 많이 어긋난 것부터(4단계의 비교) */
    const rank = (list, by) => { const out = new Float32Array(atoms); list.sort((a, b) => by(a) - by(b)).forEach((i, r) => { out[i] = r / (list.length - 1); }); return out; }, every = home.map((_, i) => i), kept = every.filter((i) => keep[i]);
    const flat = home.map((p) => Math.hypot(p.x, p.y)), radius = home.map((p) => p.length()), nearRank = rank([...every], (i) => flat[i]), leftRank = rank([...kept], (i) => home[i].x), missRank = rank([...kept], (i) => -Math.hypot(...meta.f[0][i].map((x, c) => x - meta.dft[i][c]))), ring1 = [...flat].sort((a, b) => a - b);
    const fall = new Float32Array(atoms), dent = new Float32Array(atoms), blue = new Float32Array(atoms), mark = new Float32Array(atoms), settle = (a, i, goal, r) => { a[i] += (goal - a[i]) * r; if (Math.abs(goal - a[i]) < 1e-3) a[i] = goal; return a[i]; };
    const plop = (x) => { x = clamp(x); return x >= 1 ? 1 : 1 - Math.exp(-5 * x) * Math.cos(x * 6.6) * (1 - x); };
    cfg = still ? 3 : 0; pose(0, 0);
    /* 식의 항을 그림과 함께 비춘다. again은 되풀이해 비추는 항이 다시 시작할 때 꺼지지 않게 한다. */
    const again = (x, first) => (first ? x : x <= 0 || x >= 1 ? 1 : 0.1 + 0.9 * x);
    function shine({ step, p, lap, k, quick, sec, take, u, wait, truth, playing }) {
      if (still) return ctx.beat();
      if (quick) {
        const x = lap ?? (step - 1 + p) / 3, first = lap === null; return ctx.beat([again((x - 0.45) / 0.5, first), , , again(x / 0.5, first)]);
      }
      if (step === 0) ctx.beat([again(take ? u / wait : sec / 0.6, !take), again((u - wait + 0.12) / 1.3, !take)]);
      else if (step === 1) ctx.beat([p < 0.6 ? (p - 0.41) / 0.12 : again((p - 0.85) / 0.13), , p < 0.47 ? (p - 0.28) / 0.18 : again((p - 0.50) / 0.38)]);
      else if (step === 2) ctx.beat([(p - 0.88) / 0.12, (p - 0.08) / 0.80]);
      else if (step === 3) ctx.beat([(p - 0.60) / 0.36, (p - 0.09) / 0.50, p > 0 ? 0.5 + p / 0.24 : 0.5 * truth]);
      else { const x = tau / PERIOD * 4, c = Math.floor(x); if (!playing && !tau) ctx.beat(); else ctx.beat([, again((x - c - 0.45) / 0.5, !c), again((x - c) / 0.5, !c)]); }
    }

    return {
      ready: (k, step) => step < 2 || baked,
      update({ now, k, step, p, lap, dt, rate, playing, auto }) {
        const quick = auto && k > 0, swift = still || !ready ? 1 : 1 - Math.exp(-dt * 20);
        /* 계산하는 순서대로 바뀐다: 지형은 3에서, 예측한 힘은 4에서 새 값이 된다. 빠른 바퀴에서는 지형이 먼저, 힘이 뒤따라 바뀐다 */
        const eTo = !quick ? k : lap !== null ? k - 1 + ease(lap / 0.6) : k - 1 + (step < 2 ? 0 : step === 2 ? ease(p) : 1), fTo = !quick ? k : lap !== null ? k - 1 + ease((lap - 0.3) / 0.7) : k - 1 + (step < 3 ? 0 : ease(p));
        const slide = ready ? rate : 1; eAt += (eTo - eAt) * slide; fAt += (fTo - fAt) * slide; if (Math.abs(eTo - eAt) < 1e-3) eAt = eTo; if (Math.abs(fTo - fAt) < 1e-3) fAt = fTo;
        const { truth, net, disc, pred, move, tray } = now, moving = move > 0.001; if (!moving) tau = 0; else if (step === 4 && playing && p > 0) tau += dt;

        /* 1단계: 배치 넷을 차례로 만든다. sec는 이 단계의 시계(초), take는 지금 배치, u는 그 배치의 시계이다 */
        const sec = p * (HOLD[0] - 0.9), take = step === 0 ? TAKES.findLastIndex(([t]) => sec >= t) : 3, u = step === 0 ? sec - TAKES[take][0] : 9, wait = TAKES[take][1];
        const goal = take && u < wait ? take - 1 + ease(u / wait) : take; if (step === 0 && p > 0) cfg = goal; else cfg += (goal - cfg) * (still || !ready ? 1 : 1 - Math.exp(-dt * 9)); if (Math.abs(goal - cfg) < 1e-3) cfg = goal; ready = true;
        /* 지형이 없는 단계에서는 분자를 키워 무대 가운데에 두고, 1단계에서는 아래에 자료의 자리를 남긴다 */
        const close = 1 - ease(disc); world.scale.setScalar(1 + close * (0.32 - 0.24 * tray)); world.position.y = close * (-3.4 + 2.59 * tray); world.updateMatrixWorld(); world.worldToLocal(eye.value.copy(camera.position));
        dish.show.value = ease(tray); dish.full.value = step === 0 ? span(sec, 9.4, 9.9) : 1; plates.forEach((m) => { m.visible = tray > 0.01; }); tiny.forEach((m) => { m.visible = tray > 0.01; });
        slots.forEach((c, j) => { const f = step === 0 && p > 0 ? span(sec - TAKES[j][0] - TAKES[j][1], 0.75, 1.55) : step === 0 ? 0 : 1, size = f <= 0 ? 0 : (1 + (MINI - 1) * f) * ease(tray); place.value[j].set(c.x * f, c.y * f, heart.z + (c.z - heart.z) * f, size); });

        /* 3단계: 가까운 원자부터 선이 내려와 닿고, 닿은 자리의 지형이 바뀐다 */
        const alone = step === 2 && !quick, none = step < 2 && !quick; let landed = 0;
        for (let i = 0; i < atoms; i++) { const t = p - 0.68 * nearRank[i]; settle(fall, i, alone ? span(t, 0, 0.12) : none ? 0 : 1, swift); settle(dent, i, alone ? plop((t - 0.11) / 0.13) : none ? 0 : 1, swift); if (dent[i] > 0.4) landed++; }
        L.wave.value = landed === atoms ? 99 : landed ? ring1[landed - 1] : -2; L.flash.value = alone ? Math.sin(Math.PI * clamp((p - 0.88) / 0.12)) : 0;

        const e0 = Math.floor(eAt), e1 = Math.min(n - 1, e0 + 1), ew = eAt - e0, f0 = Math.floor(fAt), f1 = Math.min(n - 1, f0 + 1), fw = fAt - f0, id = `${eAt} ${fAt} ${move} ${tau} ${cfg} ${take} ${dent.reduce((a, b) => a + b, 0)}`;
        if (key !== id) {
          if (moving) { newton(tau); for (const f of fM) { const l = 1.35 * f.length() / sum; if (l) f.multiplyScalar(1.8 * Math.tanh(l / 1.8) / l * 1.35 / sum); } }
          pose(move, tau); const held = takes[take].f;
          for (let i = 0; i < atoms; i++) { energy[i] = (meta.e[e0][i] + (meta.e[e1][i] - meta.e[e0][i]) * ew) * dent[i]; const g = meta.group[i], q = meta.f[f0][i], r = meta.f[f1][i];
            fT[i].copy(held[i]); if (moving) fT[i].applyQuaternion(quat[g]); fP[i].set(q[0] + (r[0] - q[0]) * fw, q[1] + (r[1] - q[1]) * fw, q[2] + (r[2] - q[2]) * fw); if (moving) fP[i].applyQuaternion(quat[g]).lerp(fM[i], move); }
          if (disc > 0.01) terrain(energy); key = id;
        }
        L.layer.value.set(e0, e1, ew); L.show.value = Math.min(1, disc * 1.6); land.visible = disc > 0.01;
        trail.now.value = tau; trail.ink.value = 0.85 * ease(move); wake.visible = moving && tau > 0;

        /* 2단계: 구가 커지며 안에 든 이웃이 켜지고, 첫 신호는 이웃에서, 둘째 신호는 구 밖에서 이웃을 거쳐 이온으로 온다 */
        const w = quick ? 0.28 + 0.72 * p : p, ball = step !== 1 || quick ? 1 : 1 - (1 - clamp(w / 0.24)) ** 2, second = w > 0.62;
        B.net.value = net; B.calm.value = truth; B.live.value = clamp((3 - cfg) * 4); B.ball.value = ball; H.at.value.copy(pos[0]);
        for (let i = 0; i < atoms; i++) {
          const h = hop[i], on = h === 1 ? ease((CUT * ball - radius[i]) / 0.22 + 1) : 0;
          lit[i] = net * (h === 0 ? 0.55 * span(w, 0.41, 0.46) + 0.45 * span(w, 0.85, 0.90) : h === 1 ? on * (0.95 - 0.60 * span(w, 0.32, 0.45) + 0.65 * span(w, 0.62, 0.69) - 0.60 * span(w, 0.76, 0.89)) : h === 2 ? 0.95 * span(w, 0.45, 0.50) - 0.60 * span(w, 0.58, 0.70) : 0);
        }
        H.glow.value = net * (0.30 * span(w, 0.42, 0.47) + 0.70 * span(w, 0.86, 0.92));
        paths.forEach(([c, q], i) => { const d = v.copy(pos[q]).sub(pos[c]), l = d.length(), rc = meta.r[c] * 0.9, rq = meta.r[q] * 0.9, h = hop[c], jit = 0.2 * seed(i + 90); d.divideScalar(l);
          const s1 = (w - 0.28) / 0.16 * 1.2 - jit, s2 = (w - 0.50) / 0.17 * 1.2 - jit, s3 = (w - 0.72) / 0.16 * 1.2 - jit, seen = h === 1 ? ease((CUT * ball - radius[c]) / 0.22) : h === 2 ? 0.85 * span(w, 0.44, 0.50) : 0, reach = l - rc - (l - rc - rq) * (1 - seen);
          rA.setXYZ(i, pos[c].x + d.x * rc, pos[c].y + d.y * rc, pos[c].z + d.z * rc); rB.setXYZ(i, pos[c].x + d.x * reach, pos[c].y + d.y * reach, pos[c].z + d.z * reach);
          rL.setXYZW(i, 0.036, clamp(h === 2 ? s2 : second ? s3 : s1, -0.01, 1.01), h === 1 && second ? 2 : 0, seen > 0.01 && step < 2 ? net * Math.min(1, seen * 2) : 0); });

        /* 안내선. 4단계에서는 에너지에서 원자로 신호가 올라가고, 닿은 원자에서 예측한 힘이 자란다 */
        const judge = step === 3 && !quick;
        for (let i = 0; i < atoms; i++) {
          const o = i + paths.length, up = (p - 0.44 * leftRank[i]) / 0.11, s = alone ? fall[i] * 0.93 : judge && keep[i] ? 1 - clamp(up, -0.01, 1.01) : -1, top = pos[i].z - meta.r[i] * 0.9, foot = FLOOR + height(pos[i].x, pos[i].y);
          rA.setXYZ(o, pos[i].x, pos[i].y, top); rB.setXYZ(o, pos[i].x, pos[i].y, top + (foot - top) * fall[i]); rL.setXYZW(o, i ? 0.013 : 0.02, fall[i] >= 1 && alone ? -1 : s, judge && keep[i] && mark[i] < 0.5 ? 3 : energy[i] < 0 ? -1 : 1, fall[i] < 0.01 ? 0 : disc * (alone ? 0.9 : 0.42));
          settle(blue, i, judge ? ease(up - 0.85) : 1, swift); settle(mark, i, judge ? ease((p - 0.60 - 0.29 * missRank[i]) / 0.09) : 1, swift);
        }
        rA.needsUpdate = rB.needsUpdate = rL.needsUpdate = true;

        /* 힘: 정답은 붉은색, 예측은 파란색. 어긋날수록 굵고 짙다 */
        const both = Math.min(truth, pred);
        for (let i = 0; i < atoms; i++) {
          const gap = v.copy(fP[i]).sub(fT[i]).length(), miss = clamp(gap / 0.42), last = 1 - 0.34 * (1 - ease(miss)) * both, e = 1 + (last - 1) * mark[i], eT = 1 - 0.62 * both * blue[i] * (1 - mark[i]) + (last - 1) * mark[i], o = i + atoms, r = meta.r[i] - 0.04;
          const lt = fT[i].length() || 1e-6, lp = fP[i].length() || 1e-6, T0 = r / lt, P0 = r / lp;
          const born = step === 0 ? ease((u - wait + 0.10 - 0.30 * radius[i] / 7) / 0.32) * (take < 3 ? 1 - span(sec, TAKES[take + 1][0] - 0.22, TAKES[take + 1][0]) : 1) * (p > 0 ? 1 : 0) : 1, gt = takes[take].keep[i] * ease(truth) * born, gp = ease(pred) * (moving ? Math.max(keep[i], move) : keep[i]) * blue[i];
          /* 어긋난 두 화살표는 화면에서 나란히 벌려 놓고, 맞아 갈수록 하나로 모은다 */
          v.copy(eye.value).sub(pos[i]).cross(fT[i]).normalize().multiplyScalar(0.075 * both * (1 - Math.exp(-4 * miss)));
          const tx = pos[i].x + v.x, ty = pos[i].y + v.y, tz = pos[i].z + v.z, px = pos[i].x - v.x, py = pos[i].y - v.y, pz = pos[i].z - v.z, T1 = T0 + gt, P1 = P0 + gp, ink = keep[i] * both * both * mark[i];
          aF.setXYZ(i, tx + fT[i].x * T0, ty + fT[i].y * T0, tz + fT[i].z * T0); aV.setXYZ(i, fT[i].x * gt, fT[i].y * gt, fT[i].z * gt); aL.setXYZ(i, 1 + 0.12 * both * miss * mark[i], eT, 0);
          aF.setXYZ(o, px + fP[i].x * P0, py + fP[i].y * P0, pz + fP[i].z * P0); aV.setXYZ(o, fP[i].x * gp, fP[i].y * gp, fP[i].z * gp); aL.setXYZ(o, 1.12 + 0.5 * both * (1 - mark[i]), e, 1);
          const q = i * 4; for (const [m, f, x, y, z, s] of [[0, fT[i], tx, ty, tz, T0], [1, fT[i], tx, ty, tz, T1], [2, fP[i], px, py, pz, P1], [3, fP[i], px, py, pz, P0]]) wP.setXYZ(q + m, x + f.x * s, y + f.y * s, z + f.z * s), wA.setX(q + m, 0.30 * ink * ease(miss));
          cC.setXYZW(i, (tx + px + fT[i].x * T1 + fP[i].x * P1) / 2, (ty + py + fT[i].y * T1 + fP[i].y * P1) / 2, (tz + pz + fT[i].z * T1 + fP[i].z * P1) / 2, (gap / 2 + 0.03) * (1 + 0.9 * (1 - mark[i]))); cI.setX(i, ink * ease((miss - 0.14) * 1.7));
        }
        shine({ step, p, lap, k, quick, sec, take, u, wait, truth, playing });
        aF.needsUpdate = aV.needsUpdate = aL.needsUpdate = wP.needsUpdate = wA.needsUpdate = cC.needsUpdate = cI.needsUpdate = true;
      },
      dispose() { trash.forEach((x) => x.dispose()); },
    };
  },
};
