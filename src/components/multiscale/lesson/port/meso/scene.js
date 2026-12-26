/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/meso/scene.js by integration/port.mjs. Edit it there. */
/* 메조스케일: 원자 110개로 된 블록 공중합체 사슬 하나를 비드 10개로 묶고, 사슬 100가닥을 모은다.
   길이는 nm로 두고 무대의 단위로는 배율 S를 곱한다. 카메라가 물러나는 일은 S를 줄이는 것으로 대신한다 */
const FLOOR = -9.4, DISC = 9.1, NB = 10, PIVOT = 3, HALF = 9.6, RB = 0.2, RN = 0.128;
/* 3단계에 머무는 시간과 그 안에서 움직임이 이어지는 시간(초). 천천히 재는 것 셋 4초, 빠르게 재는 것 열다섯 4초, 골이 되는 일 2초, 비드로 바뀌는 일 2초, 마지막 모습 1초이다. 0.9초는 kit이 화면을 바꾸는 데 쓴다 */
const HOLD3 = 14, SPAN3 = HOLD3 - 0.9;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, step01 = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

/* 이웃한 비드 사이의 거리 b의 분포 P(b) ∝ b² exp(−w). w는 포물선이고, 전원자와 처음 비드 모형의 곡률과 가운데를 섞는다. shared/meso/build.py와 같은 식이다.
   m은 분포에서 KEEP^k, 퍼텐셜에서 KEEP^k−1이다 */
const A1 = 1 / 0.032 ** 2, C1 = 0.465, A0 = 1 / 0.056 ** 2, C0 = 0.446, valley = (m) => { const a = A1 + m * (A0 - A1); return (A1 * C1 + m * (A0 * C0 - A1 * C1)) / a; };
const PAIR = `
vec2 quad(float m){ float a=${A1.toFixed(3)}+m*(${(A0 - A1).toFixed(3)}); return vec2(a,(${(A1 * C1).toFixed(4)}+m*(${(A0 * C0 - A1 * C1).toFixed(4)}))/a); }
float hill(float r,float s){ vec2 q=quad(-s); r-=q.y; return -2.7*(1.-tanh(min(q.x*r*r/12.,9.))); }
float prob(float r,float m){ vec2 q=quad(m); float d=r-q.y; return r*r*sqrt(q.x)*exp(-.5*q.x*d*d)/(${(C1 * C1 * Math.sqrt(A1)).toFixed(5)}); }
float lift(float g){ return .05+4.8*g; }`;

/* 비드 10개를 지나는 자연 3차 스플라인. 두 번 미분한 값이 비드의 자리에 비례하므로 행렬을 한 번만 푼다 */
const SPLINE = (() => {
  const n = NB - 2, A = Array.from({ length: n }, (_, i) => Array.from({ length: n + NB }, (_, j) => (j < n ? (i === j ? 4 : Math.abs(i - j) === 1 ? 1 : 0) : [6, -12, 6][j - n - i] ?? 0)));
  for (let i = 0; i < n; i++) { const d = A[i][i]; for (let j = 0; j < n + NB; j++) A[i][j] /= d; for (let m = 0; m < n; m++) if (m !== i) { const f = A[m][i]; for (let j = 0; j < n + NB; j++) A[m][j] -= f * A[i][j]; } }
  return (i, b) => (i < 1 || i > n ? 0 : A[i - 1][n + b]);
})();
/* 매개변수 u에서 자리와 접선을 만드는 비드 10개의 가중치 */
function weights(u, W, D) {
  const c = clamp(u, 0, NB - 1), i = Math.min(NB - 2, Math.floor(c)), t = c - i, s = 1 - t;
  for (let b = 0; b < NB; b++) { const a = SPLINE(i, b), d = SPLINE(i + 1, b), v = (b === i ? s : b === i + 1 ? t : 0) + ((s ** 3 - s) * a + (t ** 3 - t) * d) / 6, g = (b === i + 1) - (b === i) + ((1 - 3 * s * s) * a + (3 * t * t - 1) * d) / 6; D[b] = g; W[b] = v + g * (u - c); }
}

export default {
  loop: [4, 3],
  camera: { position: [14.4, 25.8, 38], target: [0, -4.7, 0], min: 16, max: 110 },
  /* 자리마다 머무는 시간(초). 단계의 움직임은 p(0…1)에 맞춰 한 번 이어진다 */
  pace: { hold: [8, 11, HOLD3, 11, undefined, 11.5],
    /* 재생 막대의 구간: [시작, 식의 몇째 항인지] */
    parts: [undefined, [[0, 2], [0.42, 1], [0.55, 0]], [[0, 2], [0.65, 1], [0.76, 0]], [[0, 1], [0.62, 2], [0.84, 0]]] },
  views: [
    { size: Math.log(5.6), near: 0, atomic: 1, field: 0, pair: 0, mark: 0, many: 0, solid: 0, up: 0, back: 1 },
    { size: Math.log(5.6), near: 0, atomic: 1, field: 0, pair: 0, mark: 0, many: 0, solid: 0, up: 0, back: 1 },
    ({ k }) => ({ size: Math.log(12), near: 1, atomic: 0, field: 1, pair: k > 0 ? 1 : 0, mark: 1, many: 0, solid: 0, up: 0.1, back: 0.94 }),
    { size: Math.log(12), near: 1, atomic: 0, field: 1, pair: 1, mark: 1, many: 0, solid: 0, up: 0.1, back: 0.94 },
    { size: Math.log(1.22), near: 1, atomic: 0, field: 0, pair: 0, mark: 0, many: 1, solid: 1, up: 0, back: 0.94 },
  ],

  async load(ctx) {
    const [meta, chain, light] = await Promise.all([ctx.json("meta.json"), ctx.bytes("chain.bin"), ctx.bytes("light.bin")]), film = ctx.bytes("film.bin"), gather = film.then(() => ctx.bytes("gather.bin")); /* 원자 사슬을 먼저 그리고, 막과 궤적은 이어서 받는다 */
    const n = meta.moved.length;
    return { n, meta, chain, film, light, gather, curve: { at: meta.moved.map((_, i) => i / (n - 1)), ticks: meta.moved.map((_, i) => ({ at: i / (n - 1), label: String(i) })), series: [{ color: "#745399", values: meta.moved, log: true }] } };
  },

  async build(ctx, { meta, chain, film, light, gather }) {
    const { T, renderer, glsl, still, dark } = ctx, [S1] = meta.scale, NA = meta.atoms.length, INNER = "vec3(.455,.325,.600)", OUTER = "vec3(.40,.60,.455)", BRIGHT = dark ? "vec3(.640,.530,.770)" : INNER, MODEL = dark ? "vec3(.718,.604,.851)" : INNER, TRUTH = dark ? "vec3(.878,.502,.478)" : "vec3(.663,.220,.220)", WELL = ctx.vec3(ctx.shade.gold), ink = dark ? "#e9e2d6" : "#1b1b1b";
    const wake = () => ctx.controls.dispatchEvent({ type: "change" }), own = [], keep = (x) => (own.push(x), x), nearest = (t) => { t.minFilter = t.magFilter = T.NearestFilter; t.needsUpdate = true; return keep(t); };
    const lamp = meta.lamp, v3 = (a) => `vec3(${a.map((x) => x.toFixed(4)).join()})`;
    /* 움직이는 물체의 빛: 하늘빛에는 방향별 가림을, 해에는 그쪽이 트인 정도를 곱한다. 계수는 Cycles에서 구운 구로 맞추었다 */
    const LIVE = `${glsl.TONE}${glsl.SKY}
vec3 live(vec3 n,vec4 open,float sun,vec3 tint){ float a=clamp(open.x+dot(open.yzw,n)*.66,0.,1.); vec3 b=a/(1.-tint*(1.-a)*.75); return ${v3(lamp.sky)}*b+${v3(lamp.key)}*max(dot(n,${v3(lamp.l1)}),0.)*sun+${v3(lamp.fill)}*max(dot(n,${v3(lamp.l2)}),0.)*a; }
vec3 block(float t,vec3 inner){ return mix(inner,${OUTER},smoothstep(3.12,3.88,t)); }`;
    /* 지형의 색은 평평한 곳이 바탕에 가깝고, 깊거나 높을수록 바탕에서 멀어진다. 퍼텐셜의 골은 네 화면이 함께 쓰는 색이고, 밀도의 봉우리는 블록의 색이다 */
    const glv = (h) => `vec3(${[1, 3, 5].map((i) => (parseInt(h.slice(i, i + 2), 16) / 255).toFixed(4)).join()})`, RAMP = (name, cols) => `vec3 ${name}(float t){ const float s[6]=float[6](0.,.10,.28,.50,.75,1.); vec3 c[6]=vec3[6](${cols.map(glv).join()}),o=c[0]; for(int i=0;i<5;i++) o=mix(o,c[i+1],smoothstep(s[i],s[i+1],t)); return o; }`;
    const SOIL = dark ? { flat: "#403f41", rim: "vec3(.42,.40,.38)", outer: ["#403f41", "#3a4742", "#1e4031", "#21654a", "#3f9a70", "#a5e0bf"], inner: ["#403f41", "#433e4f", "#3a2c52", "#5f4690", "#9477c4", "#c3aee6"], line: ["#c9b5ec", "#8ecfac"] } : { flat: "#fbf7ee", rim: "vec3(.45,.42,.40)", line: ["#381f59", "#0f3624"] };

    const world = new T.Group(); ctx.world.add(world); /* back만큼 줄이면 카메라를 그만큼 물린 것과 같다 */
    /* ---------- 원자 사슬 ---------- */
    const pose = nearest(new T.DataTexture(new Float32Array(NA * 4 * 4), NA, 4, T.RGBAFormat, T.FloatType));
    meta.atoms.forEach((x, i) => { for (let c = 0; c < 3; c++) pose.image.data[(NA + i) * 4 + c] = x[c] * S1; });
    const plain = ctx.solid(chain, meta.mol), body = ctx.watch(new T.Mesh(plain.geometry, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, uniforms: { pose: { value: pose } },
      vertexShader: `in vec4 tint,bake,lean; out vec3 vn,vp,vc,vl; out vec2 vk; uniform highp sampler2D pose; ${glsl.TONE}${glsl.SKY} vec3 spin(vec4 q,vec3 v){ return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v); }
void main(){ int a=int(tint.w*255.+.5),b=int(bake.w*255.+.5); vec4 A=texelFetch(pose,ivec2(a,0),0),B=texelFetch(pose,ivec2(b,0),0),qa=texelFetch(pose,ivec2(a,2),0),qb=texelFetch(pose,ivec2(b,2),0); vec3 q=position.xyz*20.-10.;
  vp=mix(B.xyz+spin(qb,q-texelFetch(pose,ivec2(b,1),0).xyz)*B.w,A.xyz+spin(qa,q-texelFetch(pose,ivec2(a,1),0).xyz)*A.w,lean.w); vn=normalize(mix(spin(qb,normal),spin(qa,normal),lean.w)); vl=bake.rgb*bake.rgb*2.5*day(vn)/day(normalize(normal)); vc=tint.rgb${dark ? "*.80+.17" : ""};
  vk=mix(texelFetch(pose,ivec2(b,3),0).xy,texelFetch(pose,ivec2(a,3),0).xy,lean.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.); }`,
      /* vk.x는 거리를 잴 때 붉게 물든 정도, vk.y는 짙기이다 */
      fragmentShader: `precision highp float; uniform vec3 eye; in vec3 vn,vp,vc,vl; in vec2 vk; out vec4 color; ${glsl.TONE}${glsl.SKY}
void main(){ if(vk.y<.004) discard; vec3 c=mix(vc,${TRUTH},vk.x*.92),l=mix(vl,vec3(1.25),vk.x*.6); color=vec4(out8(skin(c,l,normalize(vn),normalize(eye-vp))),vk.y); }` }))); plain.material.dispose(); body.frustumCulled = false; body.renderOrder = 4.5;
    body.geometry.setAttribute("lean", new T.BufferAttribute(new Uint16Array(chain, 0, meta.mol[0] * 4), 4, true)); /* 넷째 값이 두 원자 사이의 비중이다 */
    const single = new T.Group(), atomic = new T.Group(); atomic.add(body); single.add(atomic); world.add(single);

    /* ---------- 사슬의 표면: 고리마다 자리와 두 축을 텍스처로 넘긴다 ---------- */
    const [RT, TH] = meta.film, RINGS = NB * RT, line = new Float32Array(RINGS * 4 * 4), lineTex = nearest(new T.DataTexture(line, RINGS, 4, T.RGBAFormat, T.FloatType));
    let wrapped = false; const filmTex = keep(new T.DataTexture(new Uint8Array(TH * RINGS * 4), TH, RINGS, T.RGBAFormat, T.UnsignedByteType)); filmTex.wrapS = T.RepeatWrapping; filmTex.minFilter = filmTex.magFilter = T.NearestFilter; filmTex.needsUpdate = true; film.then((b) => { filmTex.image.data.set(new Uint8Array(b)); filmTex.needsUpdate = true; wrapped = true; wake(); });
    const tube = (rings, around, breaks, copies = 1) => {
      const id = [], ix = []; for (let c = 0; c < copies; c++) for (let i = 0; i < rings; i++) for (let j = 0; j <= around; j++) id.push(i, j, c, j / around * 2 * Math.PI);
      const row = around + 1; for (let c = 0; c < copies; c++) for (let i = 0; i < rings - 1; i++) { if (breaks && (i + 1) % breaks === 0 && breaks < 0) continue; for (let j = 0; j < around; j++) { const a = (c * rings + i) * row + j, b = a + row; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
      const g = new T.BufferGeometry(); g.setAttribute("id", new T.Float32BufferAttribute(id, 4)); g.setAttribute("position", new T.Float32BufferAttribute(new Float32Array(id.length / 4 * 3), 3)); g.setIndex(ix); return g;
    };
    const HU = { line: { value: lineTex }, film: { value: filmTex }, solid: { value: 0 }, open: { value: new T.Vector4(1, 0, 0, 0) }, sunny: { value: 1 }, dim: { value: 0.6 }, faint: { value: 0 } };
    const heroVertex = `precision highp float; uniform sampler2D line,film; in vec4 id; out vec3 vn,vp; out vec4 vk;
void main(){ int i=int(id.x); vec4 a=texelFetch(line,ivec2(i,0),0),b=texelFetch(line,ivec2(i,1),0),c=texelFetch(line,ivec2(i,2),0),d=texelFetch(line,ivec2(i,3),0);
  vec4 f=texelFetch(film,ivec2(int(id.y)%${TH},i),0); float m=d.x, r=mix(f.r*${meta.filmMax.toFixed(3)}*d.y,a.w,m); vec3 N=c.xyz,T=b.xyz,B=cross(T,N),e=cos(id.w)*N+sin(id.w)*B,g=f.gba*2.-1.;
  vn=normalize(mix(normalize(g.x*T+g.y*N+g.z*B),normalize(e-b.w*T),m)); vp=a.xyz+r*e; vk=vec4(c.w,m,d.z,d.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.); }`;
    /* 막은 가장자리만 짙은 얇은 면이고, 비드로 합쳐지면서 짙어진다 */
    const heroFragment = `precision highp float; uniform vec3 eye; uniform vec4 open; uniform float solid,sunny,dim,faint; in vec3 vn,vp; in vec4 vk; out vec4 color; ${LIVE}
void main(){ vec3 n=normalize(vn),v=normalize(eye-vp); if(dot(n,v)<0.) n=-n; vec3 c=block(vk.x,mix(${BRIGHT},${INNER},solid)), t=lin(c); float crease=mix(1.,mix(.62,1.,vk.w),vk.y); vec3 l=live(n,open*crease,sunny,t);
  float f=pow(1.-max(dot(n,v),0.),2.); float a=mix(mix(.13,.80,f)*mix(1.,.34,faint),mix(dim,.97,f),vk.y); a=mix(a,1.,solid)*vk.z; color=vec4(out8(skin(c,l,n,v)),a); }`;
    const heroGeo = tube(RINGS, TH), heroPre = new T.Mesh(heroGeo, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: HU, vertexShader: heroVertex, fragmentShader: "precision highp float; in vec4 vk; out vec4 color; void main(){ if(vk.z<.97) discard; color=vec4(0.); }", colorWrite: false, transparent: true }));
    const hero = ctx.watch(new T.Mesh(heroGeo, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: HU, vertexShader: heroVertex, fragmentShader: heroFragment, transparent: true, depthWrite: false })));
    heroPre.renderOrder = 6; hero.renderOrder = 7; heroPre.frustumCulled = hero.frustumCulled = false; single.add(heroPre, hero);

    /* 질량 중심: 비드 안에 놓인 작은 점 */
    const dots = new T.InstancedMesh(new T.SphereGeometry(1, 24, 16), new T.MeshBasicMaterial({ color: dark ? "#f4efe6" : "#2a1b42" }), NB); dots.frustumCulled = false; dots.renderOrder = 5; single.add(dots); const place = new T.Matrix4();

    /* ---------- 나머지 사슬 99가닥 ---------- */
    const SEG = 91, OTHERS = 99, wide = new Float32Array(SEG * OTHERS * 4 * 4), wideTex = nearest(new T.DataTexture(wide, SEG, OTHERS * 4, T.RGBAFormat, T.FloatType));
    const WU = { line: { value: wideTex }, show: { value: 0 } };
    const manyVertex = `precision highp float; uniform sampler2D line; in vec4 id; out vec3 vn,vp; out vec4 vo; out vec2 vk;
void main(){ int i=int(id.x),j=int(id.z)*4; vec4 a=texelFetch(line,ivec2(i,j),0),b=texelFetch(line,ivec2(i,j+1),0),c=texelFetch(line,ivec2(i,j+2),0); vo=texelFetch(line,ivec2(i,j+3),0);
  vec3 N=c.xyz,T=b.xyz,B=cross(T,N),e=cos(id.w)*N+sin(id.w)*B; vn=normalize(e-b.w*T); vp=a.xyz+a.w*e; vk=vec2(id.x/${(SEG - 1).toFixed(1)}*9.6-.3,c.w); gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.); }`;
    const manyFragment = `precision highp float; uniform vec3 eye; uniform float show; in vec3 vn,vp; in vec4 vo; in vec2 vk; out vec4 color; ${LIVE}
void main(){ vec3 n=normalize(vn),v=normalize(eye-vp),c=block(vk.x,${INNER}); vec3 l=live(n,vo,vk.y,lin(c)); color=vec4(out8(skin(c,l,n,v)),show); }`;
    const manyGeo = tube(SEG, 12, 0, OTHERS), manyPre = new T.Mesh(manyGeo, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: WU, vertexShader: manyVertex, fragmentShader: "precision highp float; out vec4 color; void main(){ color=vec4(0.); }", colorWrite: false, transparent: true }));
    const many = ctx.watch(new T.Mesh(manyGeo, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: WU, vertexShader: manyVertex, fragmentShader: manyFragment, transparent: true })));
    manyPre.renderOrder = 8; many.renderOrder = 9; manyPre.frustumCulled = many.frustumCulled = false; const crowd = new T.Group(); crowd.add(manyPre, many); world.add(crowd);
    const FR = meta.frames, GO = meta.assemble, raw = new Int16Array(FR * 4000), shade = new Uint8Array(FR * 4000); let ready = false; gather.then((b) => { raw.set(new Int16Array(b, 0, FR * 4000)); shade.set(new Uint8Array(b, FR * 8000, FR * 4000)); ready = true; wake(); });
    const bead = new Float32Array(3000), cover = new Float32Array(5000), W = new Float64Array(NB), D = new Float64Array(NB), basis = Array.from({ length: SEG }, (_, i) => { const u = i / (SEG - 1) * 9.6 - 0.3; weights(u, W, D); return { u, W: Float64Array.from(W), D: Float64Array.from(D) }; });

    /* 고리의 반지름: 묶인 직후에는 구이고, 목이 자라면 비드에서 비드로 물결처럼 이어진다. d는 가장 가까운 비드에서 잰 거리(nm), neck은 목이 자란 정도 */
    const ball = (d) => Math.sqrt(Math.max(0, RB * RB - d * d)), flow = (d) => { const c = Math.cos(2 * Math.PI * Math.min(0.5, Math.abs(d) / 0.465)) * 0.5 + 0.5; return Math.sqrt(RN * RN + (RB * RB - RN * RN) * c); };
    const capped = (d, neck, end) => (end || neck < 1e-3 ? ball(d) : mix(ball(d), flow(d), neck));
    const thin = 0.72; /* 100가닥이 함께 보일 때는 사슬을 조금 가늘게 그린다 */

    /* ---------- 바닥: 투영한 질량 밀도(실시간)와 퍼텐셜(식) ---------- */
    const SIZE = 384, target = keep(new T.WebGLRenderTarget(SIZE, SIZE, { type: T.HalfFloatType, format: T.RGBAFormat, depthBuffer: false, minFilter: T.LinearFilter, magFilter: T.LinearFilter }));
    const COUNT = NA + 1000, spot = new Float32Array(COUNT * 3), load = new Float32Array(COUNT * 2), spotGeo = new T.BufferGeometry(); spotGeo.setAttribute("position", new T.BufferAttribute(spot, 3)); spotGeo.setAttribute("load", new T.BufferAttribute(load, 2));
    const splat = new T.Points(spotGeo, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendEquation: T.AddEquation,
      vertexShader: `in vec2 load; out vec2 k; void main(){ k=load; float s=position.z; gl_Position=vec4(position.xy/${HALF.toFixed(1)},0.,1.); gl_PointSize=s*${(7.6 * SIZE / (2 * HALF)).toFixed(3)}; k.x/=6.28319*s*s; if(abs(k.x)<1e-7) gl_Position=vec4(9.,9.,9.,1.); }`,
      fragmentShader: `precision highp float; in vec2 k; out vec4 color; void main(){ vec2 d=(gl_PointCoord-.5)*7.6; float g=dot(d,d); if(g>14.4) discard; g=k.x*(exp(-.5*g)-.00075); color=vec4(g*(1.-k.y),g*k.y,0.,0.); }` })), splats = new T.Scene(), flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); splat.frustumCulled = false; splats.add(splat);
    const baked = keep(new T.DataArrayTexture(new Uint8Array(light), 300, 151, 6)); baked.format = T.RGBAFormat; baked.wrapS = T.RepeatWrapping; baked.minFilter = baked.magFilter = T.LinearFilter; baked.needsUpdate = true;
    const FU = { mass: { value: target.texture }, baked: { value: baked }, gain: { value: 1 }, high: { value: 1 }, field: { value: 0 }, dense: { value: 1 }, S: { value: 12 }, part: { value: 0 }, calm: { value: new T.Vector3() }, show: { value: 1 } };
    const FIELD = `uniform sampler2D mass; uniform float gain,high,field,dense,S,part; ${PAIR}
float D(vec2 p){ vec2 m=texture(mass,p/${(2 * HALF).toFixed(1)}+.5).rg; return high*(1.-exp(-gain*(m.r+m.g)))*dense; }
float H(vec2 p){ return D(p)+(field>.001?hill(length(p)/S,part)*field:0.); }`;
    const disc = (() => { const pos = [0, 0, 0], idx = [], R = 190, A = 320; for (let i = 1; i <= R; i++) for (let j = 0; j < A; j++) { const r = DISC * i / R, a = j / A * 2 * Math.PI; pos.push(r * Math.cos(a), r * Math.sin(a), 0); } for (let j = 0; j < A; j++) idx.push(0, 1 + j, 1 + (j + 1) % A); for (let i = 0; i < R - 1; i++) for (let j = 0; j < A; j++) { const a = 1 + i * A + j, b = 1 + i * A + (j + 1) % A; idx.push(a, a + A, b, b, a + A, b + A); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g; })();
    const relief = new T.Mesh(disc, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: FU, side: T.DoubleSide,
      vertexShader: `precision highp float; out vec2 xy; out float z; ${FIELD} void main(){ xy=position.xy; z=H(xy); gl_Position=projectionMatrix*modelViewMatrix*vec4(xy,z,1.); }`,
      fragmentShader: `precision highp float; precision highp sampler2DArray; uniform sampler2DArray baked; uniform vec3 calm; in vec2 xy; in float z; out vec4 color; ${FIELD}${LIVE}
vec3 L(float k){ float r=length(xy)/${DISC.toFixed(1)}, a=atan(xy.y,xy.x)/6.283185; vec3 c=texture(baked,vec3(a+.5/300.,(r*150.+.5)/151.,k)).rgb; return c*c*2.5; }
${RAMP("ramp", ctx.shade.down)}${dark ? RAMP("rampIn", SOIL.inner) + RAMP("rampOut", SOIL.outer) : ""}
float ring(float f){ float g=fwidth(f); return (1.-smoothstep(.9,1.9,(.5-abs(fract(f)-.5))/max(g,.012)))*(1.-smoothstep(.35,.7,g)); }
void main(){ const float e=.06; float d=D(xy); vec2 m=texture(mass,xy/${(2 * HALF).toFixed(1)}+.5).rg; float u=hill(length(xy)/S,part)*field;
  vec3 n=normalize(vec3(H(xy-vec2(e,0))-H(xy+vec2(e,0)),H(xy-vec2(0,e))-H(xy+vec2(0,e)),2.*e));
  float far=0.; for(int i=0;i<8;i++){ float t=.7854*float(i); far+=max(0.,H(xy+vec2(cos(t),sin(t))*.7)-z); } float hold=calm.x+calm.y+calm.z; vec3 l=live(n,vec4(clamp(1.-far*.11,0.,1.),0,0,0),1.,vec3(.5))*.80*(1.-min(hold,1.));
  float s=part; vec3 a=L(2.),b=L(3.),c3=L(4.); s=s*2.-1.; l+=calm.x*L(0.)+calm.y*L(1.)+calm.z*mix(vec3(1.2,1.18,1.13),L(5.),.62); l=mix(l,b+s*(c3-a)*.5+s*s*((c3+a)*.5-b),field);
  float share=m.g/max(m.r+m.g,1e-5), t=clamp(d/high,0.,1.); vec3 c=${dark ? "mix(rampIn(t),rampOut(t),smoothstep(.22,.78,share))" : `mix(${glv(SOIL.flat)},mix(vec3(.455,.325,.600),vec3(.36,.60,.45),smoothstep(.22,.78,share)),smoothstep(0.,.95,t)*.92)`};
  vec3 lineD=mix(${glv(SOIL.line[0])},${glv(SOIL.line[1])},smoothstep(.3,.7,share)); c=mix(c,lineD,ring(d/.2)*.72*smoothstep(.05,.12,d)*smoothstep(.0,.5,dense));
  vec3 g=ramp(clamp(-u/2.7,0.,1.)); g=mix(g,${glv(ctx.shade.line[0])},ring(u/.27)*.8*smoothstep(.04,.09,abs(u))); c=mix(c,g,field);
  c=out8(lin(c)*l*.86); c=mix(${SOIL.rim},c,1.-smoothstep(9.02,9.08,length(xy))); color=vec4(c,1.); }` }));
    relief.position.z = FLOOR; relief.frustumCulled = false; world.add(relief);

    /* ---------- 거리의 분포: 퍼텐셜의 골 바로 위에 선 면. 뒤쪽 절반만 그려 잘린 자리의 곡선이 보이게 한다 ---------- */
    const BINS = 512, FAR = 0.8, heap = new Uint16Array(BINS * 2), heapTex = keep(new T.DataTexture(heap, BINS, 2, T.RedFormat, T.HalfFloatType)); heapTex.minFilter = heapTex.magFilter = T.LinearFilter; heapTex.unpackAlignment = 1; heapTex.needsUpdate = true;
    /* firm은 쌓은 값에서 매끄러운 곡선으로 넘어간 정도, rise는 솟은 정도이다(x: 전원자, y: 비드 모형). flip은 전원자 분포가 뒤집혀 골이 된 정도이다 */
    const PU = { arms: { value: new T.Vector2() }, S: FU.S, part: FU.part, keep: { value: 1 }, heap: { value: heapTex }, firm: { value: new T.Vector2(1, 1) }, rise: { value: new T.Vector2(1, 1) }, flip: { value: 0 }, reveal: { value: 1 }, pour: { value: 1 } }, seen = { aa: { value: 0 }, cg: { value: 0 }, gap: { value: 0 }, axis: { value: 0 }, veil: { value: 1 }, count: { value: 0 }, turn: { value: 0 } }, pairs = new T.Group(); pairs.position.z = FLOOR; world.add(pairs);
    const HEIGHT = `uniform float S,keep,part,flip,reveal,pour; uniform vec2 firm,rise; uniform sampler2D heap; uniform vec2 arms; vec2 along(float x){ float a=x>0.?arms.x:arms.y; return vec2(cos(a),sin(a)); } ${PAIR} float gAA(float r){ return rise.x*mix(texture(heap,vec2(r/${FAR.toFixed(2)},.25)).r,prob(r,0.),firm.x); } float two(float r){ return rise.y*mix(texture(heap,vec2(r/${FAR.toFixed(2)},.75)).r,prob(r,keep),firm.y); }
float zA(float r){ return lift(gAA(r)); } float zF(float r){ return mix(lift(prob(r,0.)),hill(r,part)+.05,flip); } float zB(float r){ return lift(two(r)); }`;
    const sheetGeo = (nr, na) => { const p = [], ix = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) p.push(i / nr, j / na, 0); for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); } const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); return g; };
    const wave = (which, color, alpha, show) => { const m = ctx.watch(new T.Mesh(sheetGeo(260, 120), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...PU, show, which: { value: which } }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `precision highp float; uniform float which; out vec3 vp; out float g,r; ${HEIGHT} void main(){ r=position.x*${DISC.toFixed(1)}; float a=mix(arms.x,arms.y,position.y); g=which>1.5?mix(prob(r/S,0.),-hill(r/S,part)/2.7,flip):which>.5?gAA(r/S):two(r/S); vp=vec3(r*cos(a),r*sin(a),which>1.5?zF(r/S):which>.5?zA(r/S):zB(r/S)); gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.); }`,
      fragmentShader: `precision highp float; uniform float show,which; uniform vec3 eye; in vec3 vp; in float g,r; out vec4 color; ${HEIGHT}${glsl.TONE}
void main(){ float q=which>1.5?zF(r/S+.002)-zF(r/S-.002):which>.5?zA(r/S+.002)-zA(r/S-.002):zB(r/S+.002)-zB(r/S-.002); vec2 o=vp.xy/max(r,1e-3); vec3 n=normalize(vec3(-o*q/(.004*S),1.)),v=normalize(eye-vp); if(dot(n,v)<0.) n=-n; float f=pow(1.-max(dot(n,v),0.),2.4), k=g/.1, w=fwidth(k), l=(1.-smoothstep(.8,1.7,(.5-abs(fract(k)-.5))/max(w,1e-4)))*(1.-smoothstep(.3,.6,w));
  vec3 c=lin(mix(${color},${WELL},flip*step(1.5,which))); c*=.75+.35*max(dot(n,normalize(vec3(-20.,-12.,34.))),0.); float a=(${alpha}+.42*f)*smoothstep(.01,.10,g); a=max(a,l*.40*step(.05,g)); color=vec4(out8(c),a*show*(1.-smoothstep(8.7,9.1,r)*.6)); }` }))); m.frustumCulled = false; m.renderOrder = 3; pairs.add(m); return m; };
    wave(1, TRUTH, ".10", seen.veil); wave(0, MODEL, ".28", seen.cg); wave(2, TRUTH, ".22", seen.turn); /* 전원자 분포의 사본이 뒤집혀 골이 된다. 원본은 제자리에 남는다 */
    /* 두 곡선 사이의 차이: 비드 모형에 더 많은 거리는 보라, 모자란 거리는 빨강 */
    const gapMesh = new T.Mesh(sheetGeo(420, 1), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...PU, show: seen.gap }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `precision highp float; out float d,far; ${HEIGHT} void main(){ float x=position.x*2.-1.,r=abs(x)*${DISC.toFixed(1)}/S,a=gAA(r),b=two(r); d=b-a; far=abs(r-.462); gl_Position=projectionMatrix*modelViewMatrix*vec4(along(x)*abs(x)*${DISC.toFixed(1)},mix(lift(a),lift(b),position.y),1.); }`,
      fragmentShader: `precision highp float; uniform float show,reveal; in float d,far; out vec4 color; void main(){ color=vec4(d>0.?${MODEL}:${TRUTH},.72*show*smoothstep(.0,.03,abs(d))*(1.-smoothstep(reveal*.24-.02,reveal*.24,far))); }` })); gapMesh.frustumCulled = false; gapMesh.renderOrder = 4; pairs.add(gapMesh);
    /* 곡선 아래를 채운 면: 잰 값이 쌓인 만큼 넓어진다 */
    for (const [which, color, show] of [[1, TRUTH, seen.count], [0, MODEL, seen.cg]]) { const m = new T.Mesh(gapMesh.geometry, new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...PU, show, which: { value: which } }, transparent: true, depthWrite: false, side: T.DoubleSide,
      vertexShader: `precision highp float; uniform float which; out float g; ${HEIGHT} void main(){ float x=position.x*2.-1.,r=abs(x)*${DISC.toFixed(1)}/S; g=which>.5?gAA(r):two(r); gl_Position=projectionMatrix*modelViewMatrix*vec4(along(x)*abs(x)*${DISC.toFixed(1)},mix(lift(0.),which>.5?zA(r):mix(lift(0.),zB(r),pour),position.y),1.); }`,
      fragmentShader: `precision highp float; uniform float show; in float g; out vec4 color; void main(){ color=vec4(${color},.58*show*smoothstep(.0,.04,g)); }` })); m.frustumCulled = false; m.renderOrder = 3.5; pairs.add(m); }
    const wire = (which, color, radius, front, show) => { const m = ctx.watch(new T.Mesh(sheetGeo(900, 10), new T.ShaderMaterial({ glslVersion: T.GLSL3, uniforms: { ...PU, show, which: { value: which }, front: { value: front } }, transparent: true,
      vertexShader: `precision highp float; uniform float which,front; out vec3 vp,vn; ${HEIGHT} float Z(float x){ float r=abs(x)/S; return which>2.5?zF(r):which>1.5?lift(0.):which>.5?zA(r):zB(r); }
void main(){ float x=(position.x*2.-1.)*${DISC.toFixed(1)}, a=position.y*6.2831853, r=abs(x), s=(Z(r+.01)-Z(r-.01))/.02; vec2 o=along(x); vec3 u=normalize(vec3(-s*o,1.)), side=vec3(-o.y,o.x,0.)*(x>0.?-1.:1.); vn=cos(a)*u+sin(a)*side; vp=vec3(o*r,Z(r))+side*front+vn*${radius}; gl_Position=projectionMatrix*modelViewMatrix*vec4(vp,1.); }`,
      fragmentShader: `precision highp float; uniform vec3 eye; uniform float show,flip; in vec3 vp,vn; out vec4 color; ${glsl.TONE} void main(){ vec3 n=normalize(vn),v=normalize(eye-vp); color=vec4(out8(lin(${which === 3 ? `mix(${color},${WELL},flip)` : color})*(.86+.30*max(dot(n,v),0.))),show); }` }))); m.frustumCulled = false; m.renderOrder = 4; pairs.add(m); return m; };
    wire(2, dark ? "vec3(.8,.77,.72)" : "vec3(.30,.27,.25)", ".030", 0, seen.axis); wire(1, dark ? TRUTH : "vec3(.700,.200,.200)", ".088", 0, seen.aa); wire(0, MODEL, ".068", 0.055, seen.cg); wire(3, TRUTH, ".075", 0.02, seen.turn);

    /* 떨어지는 점: 붉은 것은 원자 묶음의 질량 중심에서, 보라색은 속이 찬 비드의 중심에서 나온다 */
    const TRY = 18, hue = [TRUTH, MODEL].map((v) => new T.Color().setRGB(...v.match(/[\d.]+/g).slice(1).map(Number), T.SRGBColorSpace)), grains = new T.InstancedMesh(new T.SphereGeometry(1, 20, 14), new T.MeshBasicMaterial({ color: hue[0], transparent: true, depthTest: false }), TRY * 3); grains.frustumCulled = false; grains.renderOrder = 5; world.add(grains);
    /* 원자에서 질량 중심으로 모이는 붉은빛 */
    const TRIO = [PIVOT - 1, PIVOT + 1, PIVOT], members = TRIO.map((g) => meta.group.flatMap((x, i) => (x === g ? [i] : []))), GLOW = 3 * members.reduce((a, m) => a + m.length, 0), glows = new T.InstancedMesh(new T.SphereGeometry(1, 16, 12), new T.MeshBasicMaterial({ color: hue[0], transparent: true, opacity: 0.8 }), GLOW); glows.frustumCulled = false; glows.renderOrder = 5; world.add(glows);
    /* 정규분포를 고르게 나눈 값 열여덟을, 거리가 늘었다 줄기를 되풀이하도록 늘어놓는다 */
    const SPREAD = [0.0697, 0.2104, 0.3555, 0.5085, 0.6745, 0.8616, 1.0853, 1.383, 1.9145], ORDER = [14, 3, 9, 6, 11, 1, 15, 8, 4, 12, 16, 2, 10, 5, 13, 0, 17, 7], SCORE = ORDER.map((i) => (i < 9 ? -SPREAD[8 - i] : SPREAD[i - 9])), LAST = SCORE.map((_, i) => SCORE[TRY - 1 - i]);
    const TRIAL = [[0.469, 0.032, 0.013], [0.460, 0.056, 0.022]].map(([m, w, kernel]) => ({ kernel, sides: [SCORE, LAST].map((v) => v.map((z) => m + w * z)) }));

    /* 3단계의 시각표(초): 처음 셋은 천천히, 나머지는 빠르게 잰다. 물들기, 질량 중심으로 모이기, 떨어지기의 순서이고, 천천히 잴 때는 가운데 묶음이 late초 먼저 시작한다 */
    const EVENTS = Array.from({ length: TRY }, (_, i) => (i < 3 ? { t: 1.5 * i, late: 0.28, heat: 0.36, meet: 0.42, wait: 0.14, fall: 0.46 } : { t: 4.55 + 0.25 * (i - 3), late: 0, heat: 0.17, meet: 0.17, wait: 0, fall: 0.28 })).map((e) => { const seen = e.t + e.late + e.heat, joined = seen + e.meet, off = joined + e.wait; return { ...e, seen, joined, off, end: off + e.fall }; }), COUNTED = EVENTS.at(-1).end / SPAN3;

    /* ---------- 안내선과 거리 표시 ---------- */
    const guide = new Float32Array(NB * 6), fade = new Float32Array(NB * 2), guideGeo = new T.BufferGeometry(); guideGeo.setAttribute("position", new T.BufferAttribute(guide, 3)); guideGeo.setAttribute("fade", new T.BufferAttribute(fade, 1));
    const guides = new T.LineSegments(guideGeo, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, vertexShader: "in float fade; out float f; void main(){ f=fade; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }", fragmentShader: `precision highp float; in float f; out vec4 color; void main(){ color=vec4(${dark ? ".72,.62,.84" : ".455,.325,.600"},f); }` })); guides.frustumCulled = false; guides.renderOrder = 2; world.add(guides);
    const rule = new T.Group(), inkMat = keep(new T.MeshBasicMaterial({ color: ink, transparent: true })), rod = keep(new T.CylinderGeometry(1, 1, 1, 10)), tip = keep(new T.ConeGeometry(1, 1, 20)), bar = new T.Mesh(rod, inkMat), ends = [0, 1].map(() => new T.Mesh(tip, inkMat)), posts = [0, 1].map(() => new T.Mesh(rod, inkMat)); rule.add(bar, ...ends, ...posts); rule.renderOrder = 10; rule.children.forEach((m) => { m.renderOrder = 10; }); world.add(rule);
    await document.fonts.load('64px "NewCM Math"').catch(() => {});
    const pad = document.createElement("canvas"); pad.width = pad.height = 128; { const g = pad.getContext("2d"); g.font = '92px "NewCM Math", serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillStyle = ink; g.fillText("𝑏", 64, 62); }
    const label = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(pad), transparent: true, depthTest: false })); label.material.map.colorSpace = T.SRGBColorSpace; label.scale.setScalar(1.75); label.renderOrder = 11; rule.add(label);
    const UP = new T.Vector3(0, 1, 0), p0 = new T.Vector3(), p1 = new T.Vector3(), dir = new T.Vector3(), rodAt = (m, a, b, r) => { dir.subVectors(b, a); const l = dir.length(); m.position.addVectors(a, b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(UP, dir.divideScalar(l || 1)); m.scale.set(r, l, r); };

    /* ---------- 움직임 ---------- */
    const rest = meta.bead, share = meta.share, group = meta.group, X = meta.atoms, light1 = meta.element.map((e) => (e === "H" ? 1 : 0.5)), seed = (i, c) => { const x = Math.sin(i * 127.1 + c * 311.7) * 43758.5453; return x - Math.floor(x); };
    const phase = X.map((_, i) => [0, 1, 2].map((c) => [seed(i, c) * 6.28, 5.5 + 3.5 * seed(i, c + 5), seed(i, c + 9) * 6.28, 9 + 5 * seed(i, c + 13)]));
    /* 사슬 전체의 잔물결에 원자마다의 빠른 떨림을 더한다 */
    const sway = (s, t, c) => 0.012 * Math.sin(3.1 * s + 0.9 * c + 0.83 * t) * Math.cos(0.41 * t + 2.1 * c) + 0.009 * Math.sin(6.4 * s + 1.7 * c - 1.27 * t);
    const wander = (i, t) => 0.55 * Math.sin(1.13 * t + 2.1 * i) + 0.35 * Math.sin(2.31 * t + 4.4 * i + 1.3) + 0.25 * Math.sin(3.7 * t + 0.7 * i);
    const now3 = new Float64Array(NA * 3), com = new Float64Array(NB * 3), beads = new Float64Array(NB * 3), curl = new Float64Array(NB * 3), P = new Float64Array(3), T1 = new Float64Array(3), N1 = new Float64Array(3);
    let warm = still ? 0 : 3, done = 0, frameAt = 0, lag = 0, part = 0, limber = 1, pose1 = 0, told = 1, atoms3 = 0, free = 1; const V = { aa: 0, cg: 0, gap: 0, firmA: 1, firmC: 1, riseA: 1, flip: 0, carve: 1, reveal: 1, veil: 1 }, gapNow = [C1, C1];
    const parent = X.map((x, i) => (i < 40 ? i : [...Array(40).keys()].reduce((m, j) => (Math.hypot(...x.map((v, c) => v - X[j][c])) < Math.hypot(...x.map((v, c) => v - X[m][c])) ? j : m), 0))), middle = [0, 1, 2].map((c) => X.slice(0, 40).reduce((a, x) => a + x[c], 0) / 40), spun = new Float64Array(NA * 4), PI2 = 2 * Math.PI;
    /* 사슬이 굽고 펴지는 움직임: 주사슬을 따라 방향을 조금씩 더 돌린다. 결합의 길이와 각은 그대로이고, 처음과 끝의 모양이 같다. 떨어져 있는 주사슬 원자는 0.49 nm보다 가까워지지 않는다 */
    const bends = (q) => { const a = Math.sin(Math.PI * q) ** 2, b = Math.sin(1.5 * PI2 * q), c = b * b; return [-0.17 * a * (1 - c) + (b > 0 ? 0.22 : 0.15) * c, (b > 0 ? 0.85 : 0.62) * b, 0.34 * b]; };
    function flex(q, amount, open) {
      const [a, b, l] = bends(q).map((x) => x * amount), f = [], g = []; for (let i = 0; i < 40; i++) { const w = PI2 * (1.12 * i / 39 - 0.21), y = clamp((i - 1.5) / 4 - 0.5, 0, NB - 2), e = Math.min(NB - 3, Math.floor(y)); f.push(a * Math.sin(w) + b * Math.cos(w) + open * mix(UNROLL[e], UNROLL[e + 1], step01(0, 1, y - e))); g.push(l * Math.sin(PI2 * (1.3 * i / 39 + 0.1))); }
      const at = new Float64Array(120); const turn = (v, i, j, out, o) => { const yaw = (f[i] + f[j]) / 2, tip = (g[i] + g[j]) / 2, h = Math.hypot(v[0], v[1]) || 1, x = v[0] - v[2] * v[0] / h * tip, y = v[1] - v[2] * v[1] / h * tip, z = v[2] + h * tip, k = Math.hypot(...v) / Math.hypot(x, y, z), c = Math.cos(yaw), s = Math.sin(yaw); out[o] = k * (c * x - s * y); out[o + 1] = k * (s * x + c * y); out[o + 2] = k * z; };
      const d = [0, 0, 0], m = [0, 0, 0]; for (let i = 0; i < 39; i++) { turn([0, 1, 2].map((c) => X[i + 1][c] - X[i][c]), i, i + 1, d, 0); for (let c = 0; c < 3; c++) at[i * 3 + 3 + c] = at[i * 3 + c] + d[c]; } for (let i = 0; i < 40; i++) for (let c = 0; c < 3; c++) m[c] += at[i * 3 + c] / 40;
      for (let i = 0; i < NA; i++) { const j = parent[i], o = i * 3; if (i < 40) d[0] = d[1] = d[2] = 0; else { const v = [0, 1, 2].map((c) => X[i][c] - X[j][c]); const c = Math.cos(f[j]), s = Math.sin(f[j]); d[0] = c * v[0] - s * v[1]; d[1] = s * v[0] + c * v[1]; d[2] = v[2]; } for (let c = 0; c < 3; c++) now3[o + c] = at[j * 3 + c] - m[c] + middle[c] + d[c]; spun[i * 4 + 2] = Math.sin(f[j] / 2); spun[i * 4 + 3] = Math.cos(f[j] / 2); }
    }
    /* 3단계의 자세에서 결합마다의 방향(화면 오른쪽에서 잰 각): 사슬이 무대를 가로질러 펴진다 */
    const OPEN = [-12, 13, -9, 11, -14, 10, -12, 12, -10].map((a) => (a + 20.7) * Math.PI / 180);
    const UNROLL = OPEN.map((to, b) => { const from = Math.atan2(rest[b + 1][1] - rest[b][1], rest[b + 1][0] - rest[b][0]); return to - from + Math.round((from - to) / (2 * Math.PI)) * 2 * Math.PI; });
    const settle = () => { for (let n = 0; n < 4; n++) { flex(0, 0, 1); const m = new Float64Array(NB * 3); for (let i = 0; i < NA; i++) for (let c = 0; c < 3; c++) m[group[i] * 3 + c] += share[i] * now3[i * 3 + c]; UNROLL.forEach((_, b) => { let d = OPEN[b] - Math.atan2(m[b * 3 + 4] - m[b * 3 + 1], m[b * 3 + 3] - m[b * 3]); d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; UNROLL[b] += 0.9 * d; }); } };
    const bond = (() => { const o = []; for (let i = 0; i < NB - 1; i++) { const d = [0, 1, 2].map((c) => rest[i + 1][c] - rest[i][c]), l = Math.hypot(...d); o.push(d.map((x) => x / l)); } return o; })();
    const dt3 = (a, b, c, d, t) => { const u = t * t, v = u * t; return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * u + (3 * b - a - 3 * c + d) * v); };

    function sample(f) { /* 비드 1000개의 자리와 가림을 저장된 장 사이에서 부드럽게 잇는다 */
      const i = Math.min(FR - 2, Math.floor(f)), t = f - i, a = Math.max(0, i - 1) * 4000, b = i * 4000, c = (i + 1) * 4000, d = Math.min(FR - 1, i + 2) * 4000, q = 8 / 32767;
      for (let n = 0; n < 1000; n++) { const o = n * 4; for (let e = 0; e < 3; e++) bead[n * 3 + e] = q * dt3(raw[a + o + e], raw[b + o + e], raw[c + o + e], raw[d + o + e], t);
        cover[n * 5] = mix(shade[b + o], shade[c + o], t) / 255; for (let e = 1; e < 4; e++) cover[n * 5 + e] = mix(shade[b + o + e], shade[c + o + e], t) / 127.5 - 1; cover[n * 5 + 4] = mix(raw[b + o + 3], raw[c + o + 3], t) / 32767; }
    }
    function crowdLines() {
      for (let c = 0; c < OTHERS; c++) { const base = (c + 1) * NB * 3, shadeAt = (c + 1) * NB * 5; let nx = 0, ny = 0, nz = 0;
        for (let i = 0; i < SEG; i++) { const { u, W, D } = basis[i]; let x = 0, y = 0, z = 0, tx = 0, ty = 0, tz = 0; for (let b = 0; b < NB; b++) { const q = base + b * 3; x += W[b] * bead[q]; y += W[b] * bead[q + 1]; z += W[b] * bead[q + 2]; tx += D[b] * bead[q]; ty += D[b] * bead[q + 1]; tz += D[b] * bead[q + 2]; }
          const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l; if (!i) { if (Math.abs(tz) < 0.8) { nx = -ty; ny = tx; nz = 0; } else { nx = 0; ny = -tz; nz = ty; } }
          const e = nx * tx + ny * ty + nz * tz; nx -= e * tx; ny -= e * ty; nz -= e * tz; const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
          const b0 = clamp(Math.floor(u), 0, NB - 2), t = clamp(u - b0), tail = u < 0 || u > NB - 1, d = (u - Math.round(clamp(u, 0, NB - 1))) * 0.465, r = capped(d, 1, tail) * thin * (tail ? 1 : 1), h = 0.002, r2 = (capped(d + h, 1, tail) - capped(d - h, 1, tail)) / (2 * h) * thin;
          const o = (c * 4 * SEG + i) * 4, o1 = o + SEG * 4, o2 = o1 + SEG * 4, o3 = o2 + SEG * 4; wide[o] = x; wide[o + 1] = y; wide[o + 2] = z; wide[o + 3] = i === 0 || i === SEG - 1 ? 0 : r; wide[o1] = tx; wide[o1 + 1] = ty; wide[o1 + 2] = tz; wide[o1 + 3] = clamp(r2, -6, 6); wide[o2] = nx; wide[o2 + 1] = ny; wide[o2 + 2] = nz;
          const s0 = shadeAt + b0 * 5; wide[o2 + 3] = mix(cover[s0 + 4], cover[s0 + 9], t); for (let e = 0; e < 4; e++) wide[o3 + e] = mix(cover[s0 + e], cover[s0 + 5 + e], t); } }
      wideTex.needsUpdate = true;
    }

    /* 3단계에서 원자 사슬을 무대에 맞춘다: 기준 묶음의 질량 중심을 가운데 두고, 두 이웃 묶음까지의 거리가 재려는 값이 되게 사슬을 조금 늘이거나 줄인다 */
    const center = (g, out) => { out.fill(0); for (const i of members[TRIO.indexOf(g)]) for (let c = 0; c < 3; c++) out[c] += share[i] * now3[i * 3 + c]; return out; }, c0 = [0, 0, 0], c1 = [0, 0, 0];
    function stretch(near) {
      for (const [e, g, way] of [[0, PIVOT - 1, -1], [1, PIVOT + 1, 1]]) for (let turn = 0; turn < 2; turn++) {
        center(PIVOT, c0); center(g, c1); const d = c1.map((v, c) => v - c0[c]), l = Math.hypot(...d), ease = (i) => step01(0.12, 0.88, way * ((parent[i] - 1.5) / 4 - PIVOT)); let gain = 0; for (const i of members[e]) gain += share[i] * ease(i); for (const i of members[2]) gain -= share[i] * ease(i);
        const a = near * (gapNow[e] - l) / gain / l; for (let i = 0; i < NA; i++) { const w = a * ease(i); if (w) for (let c = 0; c < 3; c++) now3[i * 3 + c] += w * d[c]; } }
      center(PIVOT, c0); for (let i = 0; i < NA; i++) for (let c = 0; c < 3; c++) now3[i * 3 + c] += near * (rest[PIVOT][c] - c0[c]);
    }
    settle();
    /* 잰 값의 자리: 재는 순간마다 그 값에 닿고, 처음 셋은 점이 모일 때까지 머문다 */
    const gauge = (list, t) => { let v = C1, from = 0, i = 0; for (; i < TRY && EVENTS[i].seen <= t; i++) { v = list[i]; from = i < 3 ? EVENTS[i].off : EVENTS[i].seen; } if (i === TRY) return v; return mix(v, list[i], step01(from, EVENTS[i].seen, t)); };
    /* 거리를 재는 일(4단계): 열여덟 번 늘었다 줄고, 잴 때마다 점이 떨어져 분포에 쌓인다. x는 0…1의 진행이고 at(i)는 i번째 값을 잰 때이다 */
    const FALL = 0.10, at = (i) => (i + 0.72) / TRY * (1 - FALL - 0.02), reach = (list, x) => { const w = (1 - FALL - 0.02) / TRY, i = Math.min(TRY - 1, Math.floor(x / w)); return mix(i ? list[i - 1] : C1, list[i], step01(0, 0.72, x / w - i)); };
    function pile(row, trial, landed) {
      const n = trial.kernel, scale = 0.032 / n / (2 * TRY), got = []; trial.sides.forEach((list) => list.forEach((b, i) => { const w = landed(i); if (w > 0) got.push([b, w * scale]); }));
      for (let j = 0; j < BINS; j++) { const r = (j + 0.5) / BINS * FAR; let h = 0; for (const [b, w] of got) { const d = (r - b) / n; if (d * d < 18) h += w * Math.exp(-0.5 * d * d); } heap[row * BINS + j] = T.DataUtils.toHalfFloat(h); }
      heapTex.needsUpdate = true;
    }

    function update({ now, k, step, p, lap, t, rate, auto }) {
      /* 묶기의 진행: 2단계에서는 시간에 따라, 그 뒤로는 다 묶인 채로 */
      const goal = step === 0 ? 0 : step === 1 ? p : 1; done = still || (step === 1 && Math.abs(goal - done) < 0.08) ? goal : done + (goal - done) * rate; const shown = still && step === 1 ? 0.58 : done;
      /* 퍼텐셜(part)은 4단계의 끝에서 한 번 고친 값으로 바뀌고, 비드의 분포(told)는 다음 되풀이에서 비드를 다시 움직인 뒤에 바뀐다 */
      const first = k === 0 && !auto && lap == null; const T3 = p * SPAN3; part += ((first ? (step === 3 ? (1 - meta.keep) * step01(0.84, 0.98, p) : 0) : 1 - meta.keep ** k) - part) * rate; told += (meta.keep ** k - told) * rate; lag += (k - lag) * rate;
      world.scale.setScalar(now.back); world.position.z = -9 * (1 - now.back); const S = Math.exp(now.size), near = now.near, tt = still ? 1.7 : t;

      /* 되풀이에 들어가기 전의 3단계에서는 원자 사슬에서, 4단계에서는 비드 모형에서 거리를 재어 분포를 쌓는다 */
      const loop = !first, count3 = step === 2 && !loop, count4 = step === 3 && !loop, x = count4 ? clamp(p / 0.62) : 1, counting = !still && (count3 ? p < COUNTED : count4 && x < 1);
      if (count3) pile(0, TRIAL[0], (i) => (still ? 1 : step01(EVENTS[i].end - 0.06, EVENTS[i].end + 0.14, T3))); if (count4) pile(1, TRIAL[1], (i) => step01(at(i) + FALL * 0.9, at(i) + FALL * 0.9 + 0.05, x));
      const r1 = valley(-part), wide1 = 0.014 * mix(1.5, 1, part); for (let e = 0; e < 2; e++) { const b = PIVOT - 1 + e, idle = r1 + wide1 * wander(b * 3 + (e ? 1 : -1), tt * 1.4), aim = !counting ? idle : count3 ? gauge(TRIAL[0].sides[e], T3) : reach(TRIAL[1].sides[e], x); gapNow[e] += (aim - gapNow[e]) * (still ? 1 : counting ? Math.min(1, rate * 7) : rate); }
      /* 원자가 보이는 정도: 3단계에서 거리를 재고 골이 파일 때까지 원자 사슬이 주인공이고, 그 뒤에 비드로 바뀐다 */
      atoms3 = step < 2 ? 0 : atoms3 + ((count3 && !still ? 1 - step01(0.82, 0.93, p) : 0) - atoms3) * Math.min(1, rate * 1.6);

      /* 원자와 질량 중심: 1단계에서는 사슬이 굽고 펴지고, 3단계에서는 무대를 가로질러 펴진다 */
      if (step === 0) pose1 = still ? 0 : p; limber += ((step === 0 ? 1 : 0) - limber) * rate; flex(pose1, limber, near); if (near > 0.001) stretch(near); const bent = clamp(Math.hypot(...bends(pose1)) * limber * 3);
      com.fill(0);
      for (let i = 0; i < NA; i++) { const s = group[i] / 9; for (let c = 0; c < 3; c++) { const [a, w, b, z] = phase[i][c]; const v = now3[i * 3 + c] + sway(s * 3.2, tt, c) + 0.0052 * light1[i] * (Math.sin(w * tt + a) + Math.sin(z * tt + b)); now3[i * 3 + c] = v; com[group[i] * 3 + c] += share[i] * v; } }
      const u = Array.from({ length: NB }, (_, i) => mix(clamp((shown - 0.56 * i / 9) / 0.43), 0.34, atoms3)), wrap = u.map((x) => step01(0.0, 0.26, x)), merge = u.map((x) => step01(0.42, 0.92, x)), pull = u.map((x) => step01(0.36, 0.86, x));
      const pd = pose.image.data; for (let i = 0; i < NA; i++) { const g = group[i] * 3, q = 1 - pull[group[i]]; for (let c = 0; c < 3; c++) pd[i * 4 + c] = (com[g + c] + (now3[i * 3 + c] - com[g + c]) * q) * S1; pd[i * 4 + 3] = q; for (let c = 0; c < 4; c++) pd[(NA * 2 + i) * 4 + c] = spun[i * 4 + c]; } pose.needsUpdate = true;
      atomic.scale.setScalar(1 / S1); atomic.visible = (shown < 0.999 && now.atomic > 0.02) || atoms3 > 0.002;
      { const heat = TRIO.map(() => 0); if (count3 && counting) for (const e of EVENTS) { for (let g = 0; g < 3; g++) { const t = T3 + (g === 2 ? e.late : 0); heat[g] = Math.max(heat[g], step01(e.seen - e.heat, e.seen, t) * (1 - step01(e.seen + 0.25 * e.meet, e.joined, t))); } }
        for (let i = 0; i < NA; i++) { const o = (NA * 3 + i) * 4, g = TRIO.indexOf(group[i]), d = S * Math.hypot(now3[i * 3] - rest[PIVOT][0] * near, now3[i * 3 + 1] - rest[PIVOT][1] * near); pd[o] = g < 0 ? 0 : heat[g]; pd[o + 1] = 1 - now.mark * step01(8.0, 9.8, d); } }

      /* 비드의 자리: 원자 무리의 질량 중심 → 짝의 거리를 재는 자세 → 미셀로 가는 궤적 */
      for (let c = 0; c < 3; c++) curl[PIVOT * 3 + c] = rest[PIVOT][c];
      for (const s of [1, -1]) for (let i = PIVOT; s > 0 ? i < NB - 1 : i > 0; i += s) { const b = s > 0 ? i : i - 1, l = b === PIVOT - 1 ? gapNow[0] : b === PIVOT ? gapNow[1] : r1 + wide1 * wander(b * 3 + s, tt * 1.4), v = bond[b], up = v[2] * mix(1, 0.3, near), from = Math.atan2(v[1], v[0]), to = OPEN[b] + Math.round((from - OPEN[b]) / (2 * Math.PI)) * 2 * Math.PI, a = mix(from, to, near) + 0.05 * wander(b + 11, tt * 0.8) + 0.07 * Math.sin(2.4 * lag + b * 1.9), f = Math.sqrt(1 - up * up); curl[(i + s) * 3] = curl[i * 3] + s * l * f * Math.cos(a); curl[(i + s) * 3 + 1] = curl[i * 3 + 1] + s * l * f * Math.sin(a); curl[(i + s) * 3 + 2] = curl[i * 3 + 2] + s * l * up; }
      free += ((count3 && !still ? step01(0.84, 0.94, p) : 1) - free) * (near < 0.02 ? 1 : Math.min(1, rate * 1.6)); const model = step01(0, 0.35, near) * free; for (let i = 0; i < NB * 3; i++) beads[i] = mix(com[i], curl[i], model);

      /* 큰 구조: 흩어진 사슬이 모인다. 덩어리가 하나로 합쳐지는 때가 끝 가까이에 오도록 앞쪽을 천천히 돌린다 */
      const many5 = ready ? now.many : 0; if (ready) if (step === 4 || many5 > 0.004) {
        if (step === 4) frameAt = GO * (p < 0.8 ? 0.72 * p / 0.8 : mix(0.72, 1, (p - 0.8) / 0.2));
        sample(clamp(frameAt, 0, FR - 1.001)); crowdLines();
      }
      /* 미셀의 궤적은 기준 비드를 원점에 둔 좌표이다 */
      const gone = step01(0.02, 0.6, many5); if (gone > 0) for (let i = 0; i < NB; i++) for (let c = 0; c < 3; c++) beads[i * 3 + c] = mix(beads[i * 3 + c], bead[i * 3 + c] + rest[PIVOT][c], gone);
      const cx = rest[PIVOT][0] * near, cy = rest[PIVOT][1] * near, cz = rest[PIVOT][2] * near; single.scale.setScalar(S); single.position.set(-S * cx, -S * cy, -S * cz + now.up);
      const put = (out, o, i) => { out[o] = S * (beads[i * 3] - cx); out[o + 1] = S * (beads[i * 3 + 1] - cy); out[o + 2] = S * (beads[i * 3 + 2] - cz) + now.up; };

      /* 사슬의 표면 */
      const slim = mix(1, thin, gone);
      for (let i = 0; i < NB; i++) { const m = merge[i], left = i ? Math.min(m, merge[i - 1]) : 0, right = i < NB - 1 ? Math.min(m, merge[i + 1]) : 0, a0 = i ? mix(meta.ext[i][0], -0.5, m) : mix(meta.ext[i][0], -RB / 0.465, m), a1 = i < NB - 1 ? mix(meta.ext[i][1], 0.5, m) : mix(meta.ext[i][1], RB / 0.465, m);
        for (let j = 0; j < RT; j++) { const s = j / (RT - 1), d = a0 + (a1 - a0) * (1 - Math.cos(Math.PI * s)) / 2, uu = i + d; weights(uu, W, D); P.fill(0); T1.fill(0); for (let b = 0; b < NB; b++) for (let c = 0; c < 3; c++) { P[c] += W[b] * beads[b * 3 + c]; T1[c] += D[b] * beads[b * 3 + c]; }
          const l = Math.hypot(...T1); T1[0] /= l; T1[1] /= l; T1[2] /= l;
          if (gone > 0.5) { if (i + j === 0) { N1[0] = -T1[1]; N1[1] = T1[0]; N1[2] = 0.01; } } else { N1[0] = 0; N1[1] = 0; N1[2] = 1; }
          const e = N1[0] * T1[0] + N1[1] * T1[1] + N1[2] * T1[2]; for (let c = 0; c < 3; c++) N1[c] -= e * T1[c]; const nl = Math.hypot(...N1) || 1; for (let c = 0; c < 3; c++) N1[c] /= nl;
          const nm = d * 0.465, neck = step01(0, 1, d < 0 ? left : right), end = (i === 0 && d < 0) || (i === NB - 1 && d > 0), h = 0.0015, r = capped(nm, neck, end), dr = (capped(nm + h, neck, end) - capped(nm - h, neck, end)) / (2 * h);
          const o = (i * RT + j) * 4, o1 = o + RINGS * 4, o2 = o1 + RINGS * 4, o3 = o2 + RINGS * 4; line[o] = P[0]; line[o + 1] = P[1]; line[o + 2] = P[2]; line[o + 3] = r * slim; line[o1] = T1[0]; line[o1 + 1] = T1[1]; line[o1 + 2] = T1[2]; line[o1 + 3] = clamp(dr * slim, -8, 8); line[o2] = N1[0]; line[o2 + 1] = N1[1]; line[o2 + 2] = N1[2]; line[o2 + 3] = uu;
          line[o3] = m; line[o3 + 1] = mix(0.62, 1, wrap[i]); line[o3 + 2] = wrap[i] * (1 - now.mark * (1 - gone) * step01(8.0, 9.8, S * Math.hypot(P[0] - cx, P[1] - cy))); line[o3 + 3] = step01(RN, RB * 0.93, r); } }
      lineTex.needsUpdate = true; hero.visible = heroPre.visible = shown > 0.004; HU.solid.value = now.solid; HU.dim.value = mix(0.60, 0.72, near); HU.faint.value = atoms3;
      if (gone > 0) { let a = 0, x = 0, y = 0, z = 0, s = 0; for (let i = 0; i < NB; i++) { a += cover[i * 5]; x += cover[i * 5 + 1]; y += cover[i * 5 + 2]; z += cover[i * 5 + 3]; s += cover[i * 5 + 4]; } HU.open.value.set(mix(1, a / NB, gone), gone * x / NB, gone * y / NB, gone * z / NB); HU.sunny.value = mix(1, s / NB, gone); } else { HU.open.value.set(1, 0, 0, 0); HU.sunny.value = 1; }
      for (let i = 0; i < NB; i++) { const s = Math.min(0.034, 0.27 / S) * step01(0.18, 0.42, u[i]) * (1 - atoms3) * (1 - now.solid) * (1 - now.mark * (1 - gone) * step01(8.0, 9.4, S * Math.hypot(beads[i * 3] - cx, beads[i * 3 + 1] - cy))); place.makeScale(s, s, s).setPosition(beads[i * 3], beads[i * 3 + 1], beads[i * 3 + 2]); dots.setMatrixAt(i, place); } dots.instanceMatrix.needsUpdate = true; dots.visible = shown > 0.02 && now.solid < 0.98;
      crowd.scale.setScalar(S); crowd.position.set(0, 0, now.up); WU.show.value = step01(0.25, 0.85, many5) * (S < 5.5 ? 1 : 0); crowd.visible = WU.show.value > 0.01; many.material.depthWrite = false;

      /* 바닥에 떨어뜨린 질량 밀도 */
      const T0 = meta.terrain, soft = shown; let n = 0; const drop = (x, y, s, w, outer) => { spot[n * 3] = x; spot[n * 3 + 1] = y; spot[n * 3 + 2] = s; load[n * 2] = w; load[n * 2 + 1] = outer; n++; }, a3 = [0, 0, 0], single1 = 1 - gone;
      for (let i = 0; i < NA; i++) { const g = group[i], q = pull[g], x = mix(now3[i * 3], com[g * 3], q), y = mix(now3[i * 3 + 1], com[g * 3 + 1], q), dx = x - cx, dy = y - cy; drop(S * dx, S * dy, mix(T0.atom.s, T0.bead.s, q), share[i] * (now.atomic > 0.01 ? 1 : 0) * mix(1, T0.bead.gain / T0.atom.gain, q), g < 4 ? 0 : 1); }
      const crowdW = WU.show.value; for (let i = 0; i < 1000; i++) { if (crowdW < 0.01) { drop(0, 0, 1, 0, 0); continue; } drop(S * bead[i * 3], S * bead[i * 3 + 1], T0.mic.s, i < 10 ? 1 : crowdW, i % 10 < 4 ? 0 : 1); }
      spotGeo.attributes.position.needsUpdate = spotGeo.attributes.load.needsUpdate = true;
      const old = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(); renderer.setRenderTarget(target); renderer.setClearAlpha(0); renderer.clear(); renderer.render(splats, flat); renderer.setRenderTarget(old); renderer.setClearAlpha(alpha);
      const big = crowdW > 0.01 && now.atomic < 0.5; FU.gain.value = big ? T0.mic.gain : T0.atom.gain; FU.high.value = big ? T0.mic.high : mix(T0.atom.high, T0.bead.high, soft); FU.dense.value = big ? 1 : now.atomic; FU.field.value = now.field * V.carve; FU.S.value = Math.max(S, 4); FU.part.value = part;
      const settled = step === 4 ? step01(0.70 * GO, GO, frameAt) * step01(0.9, 1, many5) : 0; FU.calm.value.set(now.atomic * (1 - soft) * (1 - many5) * (1 - bent), now.atomic * step01(0.75, 1, soft) * (1 - many5), settled);

      /* 식의 항은 그림에서 그 일이 일어나는 동안 빛난다 */
      const span = (a, b) => (p - a) / (b - a) || 1e-4; if (still) ctx.beat(); else if (!first && step < 4) ctx.beat(auto ? [0, 1].map(() => clamp((k - 1 + (lap ?? p)) / (meta.moved.length - 1), 0.02, 1)) : undefined);
      else ctx.beat([() => [span(-0.02, 1)], () => [span(0.40, 1), span(0.22, 0.55), span(-0.02, 0.42)], () => [span(0.67, 0.84), span(0.65, 0.76), span(-0.02, 0.67)], () => [span(0.82, 1), span(-0.02, 0.62), span(0.62, 0.84)], () => [undefined, span(0.06, 1), span(-0.02, 0.94)]][step]());

      /* 분포와 거리 표시 */
      { const turned = count3 && !still ? step01(0.68, 0.80, p) : 1, aim = { aa: now.mark, cg: count3 ? 0 : now.pair, gap: count4 ? step01(0.64, 0.68, p) * now.pair : now.pair, firmA: count3 && !still ? step01(COUNTED, 0.68, p) : 1, firmC: count4 ? step01(0.60, 0.67, p) : 1, riseA: 1, flip: turned, carve: turned, reveal: count4 ? step01(0.64, 0.82, p) : 1, veil: count3 ? mix(1, 0.3, turned) : count4 ? 0.16 : 0.45 }; /* 전원자 분포는 3단계에서 쌓인 뒤로 기준이 되어 그 자리에 남는다 */
        if (V.aa < 0.02) V.firmA = aim.firmA; if (V.cg < 0.02) V.firmC = aim.firmC; if (now.field < 0.02) { V.carve = aim.carve; V.flip = aim.flip; }
        const quick = still ? 1 : Math.min(1, rate * 2.5); for (const n in V) V[n] += (aim[n] - V[n]) * quick; }
      /* 되풀이에서는 한 바퀴마다 보라색 분포만 비우고 새로 쌓는다 */
      const again = auto && !still && (lap != null || step === 3) ? lap ?? p : 1; PU.pour.value = step01(0.02, 0.62, again); seen.turn.value = count3 && !still ? now.mark * step01(0.665, 0.69, p) * (1 - step01(0.80, 0.84, p)) : 0;
      PU.keep.value = told; seen.aa.value = V.aa; seen.veil.value = V.aa * V.veil; seen.count.value = count3 ? V.aa * (1 - 0.75 * V.flip) : 0; seen.cg.value = V.cg; seen.gap.value = V.gap; seen.axis.value = now.mark; PU.firm.value.set(V.firmA, V.firmC); PU.rise.value.set(V.riseA, 1); PU.flip.value = V.flip; PU.reveal.value = V.reveal; pairs.visible = now.mark > 0.01; const q0 = [0, 0, 0], q1 = [0, 0, 0], q2 = [0, 0, 0]; put(q0, 0, PIVOT); put(q1, 0, PIVOT - 1); put(q2, 0, PIVOT + 1); { const a = Math.atan2(q2[1] - q0[1], q2[0] - q0[0]); let b = Math.atan2(q1[1] - q0[1], q1[0] - q0[0]); while (b < a) b += 2 * Math.PI; PU.arms.value.set(a, b); }
      let used = 0, lit = 0; const spot3 = [q1, q2, q0], drip = (x, y, z, r) => { if (used >= TRY * 3 || r < 1e-3) return; place.makeScale(r, r, r).setPosition(x, y, z); grains.setMatrixAt(used++, place); }, land = (e, b) => { const w = e ? PU.arms.value.x : PU.arms.value.y; return [b * S * Math.cos(w), b * S * Math.sin(w)]; };
      if (count3 && counting && now.mark > 0.3) { /* 원자의 붉은빛이 질량 중심으로 모여 점이 되고, 두 이웃의 점이 바닥으로 떨어진다 */
        for (let i = 0; i < TRY; i++) { const e = EVENTS[i]; if (T3 < e.seen - e.late || T3 > e.end + 0.12) continue; const f = clamp((T3 - e.off) / e.fall);
          for (let g = 0; g < 3; g++) { const c = spot3[g], t = T3 + (g === 2 ? e.late : 0), met = step01(e.seen, e.joined, t); if (t < e.seen) continue; if (met < 1) for (const a of members[g]) { if (lit >= GLOW) break; const o = a * 3, r = (light1[a] === 1 ? 0.30 : 0.42) * mix(1, 0.42, met) * step01(0, 0.12, (t - e.seen) / e.meet); place.makeScale(r, r, r).setPosition(mix(S * (now3[o] - cx), c[0], met), mix(S * (now3[o + 1] - cy), c[1], met), mix(S * (now3[o + 2] - cz) + now.up, c[2], met)); glows.setMatrixAt(lit++, place); }
            const grown = step01(0.45, 1, met) * 0.42; if (g === 2) drip(c[0], c[1], c[2], grown * (1 - f)); else { const [lx, ly] = land(g, TRIAL[0].sides[g][i]); drip(f > 0 ? lx : c[0], f > 0 ? ly : c[1], mix(c[2], FLOOR + 0.2, f * f), grown * mix(1, 0.46, f) * (1 - step01(e.end, e.end + 0.12, T3))); } } } }
      if (count4 && counting && now.mark > 0.5) for (let e = 0; e < 2; e++) for (let i = 0; i < TRY; i++) { const f = (x - at(i)) / FALL; if (f <= 0 || f >= 1.35) continue; const [lx, ly] = land(e, TRIAL[1].sides[e][i]); drip(lx, ly, mix(spot3[e][2], FLOOR + 0.2, clamp(f) ** 2), mix(0.27, 0.19, clamp(f)) * (1 - step01(1, 1.35, f))); }
      if (again < 1) for (let e = 0; e < 2; e++) for (let i = 0; i < 5; i++) { const f = (again - 0.09 * i) / 0.30; if (f <= 0 || f >= 1.2) continue; const [lx, ly] = land(e, C1 + mix(0.036, 0.026, part) * SCORE[(i * 3 + k * 5 + e * 7) % TRY] * 0.8); drip(lx, ly, mix(spot3[e][2], FLOOR + 0.2, clamp(f) ** 2), 0.22 * (1 - step01(1, 1.2, f))); }
      grains.count = used; glows.count = lit; grains.visible = used > 0; glows.visible = lit > 0; if (used) { grains.material.color.copy(hue[count3 ? 0 : 1]); grains.instanceMatrix.needsUpdate = true; } if (lit) glows.instanceMatrix.needsUpdate = true;
      const top = 3.05, clear = count3 && counting && T3 < EVENTS[3].t ? 0.28 + 0.72 * Math.max(...EVENTS.slice(0, 3).map((e) => step01(e.joined - 0.14, e.joined, T3) * (1 - step01(e.end - 0.1, e.end + 0.1, T3)))) : 1; inkMat.opacity = label.material.opacity = now.mark * clear; rule.visible = now.mark > 0.02;
      if (rule.visible) { p0.set(q0[0], q0[1], q0[2] + top); p1.set(q1[0], q1[1], q0[2] + top); const h = 0.42; dir.subVectors(p1, p0).normalize(); const ax = dir.x, ay = dir.y; label.position.set((p0.x + p1.x) / 2, (p0.y + p1.y) / 2, p0.z + 0.85); [p0, p1].forEach((e, i) => { const s = i ? 1 : -1; ends[i].position.set(e.x - s * ax * h / 2, e.y - s * ay * h / 2, e.z); ends[i].quaternion.setFromUnitVectors(UP, dir.set(s * ax, s * ay, 0)); ends[i].scale.set(0.13, h, 0.13); rodAt(posts[i], new T.Vector3(e.x, e.y, (i ? q1 : q0)[2]), new T.Vector3(e.x, e.y, e.z + 0.3), 0.022); }); rodAt(bar, p0, p1, 0.030); }
      const veil = Math.max(now.atomic, now.mark) * (1 - gone);
      for (let i = 0; i < NB; i++) { const o = i * 6; put(guide, o, i); guide[o + 3] = guide[o]; guide[o + 4] = guide[o + 1]; guide[o + 5] = mix(guide[o + 2], FLOOR - 2.7, step01(0.24, 0.60, u[i])); const r = Math.hypot(guide[o], guide[o + 1]); fade[i * 2] = fade[i * 2 + 1] = 0.5 * veil * (1 - step01(8.6, 9.1, r)) * mix(step01(0.2, 0.5, u[i]), Math.abs(i - PIVOT) < 2 ? 1 : 0.35, now.mark); }
      guideGeo.attributes.position.needsUpdate = guideGeo.attributes.fade.needsUpdate = true; guides.visible = veil > 0.01;
      /* 첫 세 장에서는 아직 투명한 물체도 모두 한 번 그려 둔다. 나중에 처음 나타날 때 멈칫하지 않는다 */
      if (warm > 0) { warm--; for (const m of [hero, heroPre, dots, crowd, pairs, grains, glows, rule, guides, atomic]) m.visible = true; }
    }
    return { update, ready: (k, step) => (step === 1 ? wrapped : step === 4 ? ready : true), dispose() { own.forEach((x) => x.dispose()); splat.geometry.dispose(); splat.material.dispose(); } };
  },
};
