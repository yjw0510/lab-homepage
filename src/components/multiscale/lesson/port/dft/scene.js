/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/dft/scene.js by integration/port.mjs. Edit it there. */
import { levelDiagram } from "./levels.js";
import { electronCount } from "./count.js";
import { fieldLines } from "./field.js";
import { STOPS } from "../kit.js";
/* 아연 프탈로사이아닌의 자기일관장 계산: 전자 밀도, 퍼텐셜, 오비탈, 새 전자 밀도, 힘 */
const FLOOR = -9.4, WIDE = 19.2;
/* 원자 하나의 전자 밀도: c exp(-a r)의 합. 분자의 밀도에 맞춘 값이다 */
const ATOM = { Zn: [[0.61, 3.2], [17.8, 7]], N: [[3.45, 4.6]], C: [[0.26, 3.2], [1.79, 4.6]], H: [[0.47, 4.6], [0.05, 7]] };
/* 5단계에서 옮겨 볼 원자(왼쪽 팔의 수소)와 이어진 탄소, 크게 볼 때 그 원자를 놓을 자리 */
const MOVED = [-7.48, -1.235, 0], ROOT = [-6.53, -0.7, 0], STAND = [-4.5, 0.5, 1.7], STRETCH = 0.62, FORCE = "#2f55a4";
/* 2단계에서 전자 하나를 놓아 볼 자리 𝐫과, 지형이 𝐫에서 퍼져 나갈 때 가장자리의 폭 */
const PROBE = [3.7, -2.6, 0], SOFT = 2.6, FAR = 17;

export default {
  loop: [4, 1],
  camera: { position: [14.4, 25.8, 38], target: [0, -4.7, 0], min: 16, max: 110 },
  pace: { hold: [10.5, 13, 15, 10.5, undefined, 11],
    /* 단계 안의 장면이 바뀌는 자리. [시작, 식의 몇째 항인지]이고, 재생 막대가 이 자리에서 나뉜다 */
    parts: [[[0], [0.44, 0], [0.86, 1]], [[0, 0], [0.33, 1], [0.73, 2]], [[0], [0.8]], [[0, 1], [0.48, 0]], undefined, [[0, 1], [0.48, 0]]] },
  /* w는 밀도가 k에서 k+1로, wPot은 퍼텐셜이 k-1에서 k로 넘어간 정도이다. 퍼텐셜은 2단계에서 구하므로 그때 바뀐다 */
  views: [
    ({ k }) => ({ w: 0, wPot: 0, rho: 1, sheet: 1, psi: 0, pot: k ? 1 : 0, diff: 0, push: 0 }),
    { w: 0, wPot: 1, rho: 0.45, sheet: 0.7, psi: 0, pot: 1, diff: 0, push: 0 },
    { w: 0, wPot: 1, rho: 0, sheet: 0, psi: 1, pot: 1, diff: 0, push: 0 },
    { w: 1, wPot: 1, rho: 1, sheet: 1, psi: 0, pot: 1, diff: 1, push: 0 },
    { w: 1, wPot: 1, rho: 0.14, sheet: 0.5, psi: 0, pot: 1, diff: 0, push: 1 },
  ],

  /* 분자를 먼저 받아 보여 주고, 첫 반복의 밀도와 퍼텐셜, 오비탈, 나머지 반복의 밀도를 차례로 받는다. rho와 flat은 shared/pc/split.py가 앞의 두 벌과 나머지로 나눈 것이다 */
  async load(ctx) {
    const [meta, ladder, seats, molecule] = await Promise.all([ctx.json("meta.json"), ctx.json("levels.json"), ctx.json("count.json"), ctx.bytes("molecule.bin")]), n = meta.n;
    return { n, meta, ladder, seats, molecule,
      /* moved는 전자 하나당 넣은 밀도와 나온 밀도의 차이이다 */
      curve: { at: Array.from({ length: n }, (_, i) => i / (n - 1)), ticks: Array.from({ length: n }, (_, i) => ({ at: i / (n - 1), label: i + 1 })), series: [{ color: ctx.palette.purple, log: true, values: meta.moved }] } };
  },

  async build(ctx, data) {
    const { T, world, palette, clamp, smooth } = ctx, { meta, ladder } = data, [nx, ny, nz] = meta.grid, voxels = nx * ny * nz, N = meta.n, ramp = (p, a, b) => smooth(clamp((p - a) / (b - a)));
    const volume = (raw, k = 0) => { const t = new T.Data3DTexture(raw.subarray(k * voxels, (k + 1) * voxels), nx, ny, nz); t.format = T.RedFormat; t.type = T.HalfFloatType; t.minFilter = t.magFilter = T.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; };
    const rho = [], psi = [], flat = [], pot = [], TOP = ladder.pick.length - 2, u16 = async (f) => new Uint16Array(await ctx.bytes(f)), blank = new T.Data3DTexture(new Uint16Array(1), 1, 1, 1); blank.format = T.RedFormat; blank.type = T.HalfFloatType; blank.needsUpdate = true;
    const volumes = (raw) => Array.from({ length: raw.length / voxels }, (_, k) => volume(raw, k)); let gone = false, well = null;

    /* 겹치기 전의 밀도: 자리마다 가장 가까운 원자 하나의 밀도만 남긴다. 분자가 x와 y의 부호를 바꾸어도 같으므로 한 귀퉁이만 계산한다 */
    const half = T.DataUtils.toHalfFloat, corner = meta.atoms.filter(([, x, y]) => x > -3 && y > -3), alone = (x, y, z) => { let m = 0; for (const [e, ax, ay] of corner) { const d2 = (x - ax) ** 2 + (y - ay) ** 2 + z * z; if (d2 > 14) continue; const d = Math.sqrt(d2); let v = 0; for (const [c, a] of ATOM[e]) v += c * Math.exp(-a * d); if (v > m) m = v; } return half(Math.cbrt(m)); };
    const single = new Uint16Array(voxels), step3 = 2 * meta.half[0] / (nx - 1); for (let k = 0; k <= nz >> 1; k++) for (let j = 0; j <= ny >> 1; j++) for (let i = 0; i <= nx >> 1; i++) { const v = alone(meta.half[0] - i * step3, meta.half[1] - j * step3, meta.half[2] - k * step3); for (const c of [k, nz - 1 - k]) for (const b of [j, ny - 1 - j]) { single[(c * ny + b) * nx + i] = v; single[(c * ny + b) * nx + nx - 1 - i] = v; } }
    const q = meta.flat, plane = new Uint16Array(q * q), step2 = WIDE / (q - 1); for (let j = 0; j <= q >> 1; j++) for (let i = 0; i <= q >> 1; i++) { const v = alone(WIDE / 2 - i * step2, WIDE / 2 - j * step2, 0); for (const b of [j, q - 1 - j]) { plane[b * q + i] = v; plane[b * q + q - 1 - i] = v; } }
    const apart = volume(single), [apartFlat] = ctx.slices(plane, q);

    /* 분자. 5단계에서는 고른 수소 하나가 결합 방향으로 움직인다 */
    const along = new T.Vector3(...MOVED).sub(new T.Vector3(...ROOT)), bond = along.length(), pull = { value: new T.Vector3() }; along.normalize();
    world.add(ctx.solid(data.molecule, meta.mol, { uniforms: { pull }, head: "uniform vec3 pull;", vertex: `vec3 g=p-vec3(${ROOT.map((x) => x.toFixed(3)).join()}), u=vec3(${along.toArray().map((x) => x.toFixed(4)).join()}); float s=dot(g,u); if(length(g-u*s)<.42&&s>0.&&s<1.6) p+=pull*smoothstep(.15,${(bond - 0.12).toFixed(3)},s);` }));

    /* 전자 밀도와 오비탈: 3차원 격자에서 등치면을 바로 찾는다. grow는 등치면이 퍼진 정도(x는 원자마다 따로, y는 모두 함께), amp는 밀도가 쌓인 정도, gain은 늘어난 곳과 줄어든 곳의 색이다 */
    const U = { a: { value: blank }, b: { value: blank }, da: { value: blank }, db: { value: blank }, w: { value: 0 }, p: { value: blank }, q: { value: blank }, pw: { value: 0 }, ext: { value: new T.Vector3(...meta.half) }, room: { value: new T.Vector3(8.2, 8.2, 1.6) }, light: { value: ctx.sun }, iso: { value: Math.cbrt(0.03) }, pIso: { value: 0.018 },
      showRho: { value: 1 }, showPsi: { value: 0 }, diff: { value: 0 }, gain: { value: new T.Vector2(1, 1) }, grow: { value: new T.Vector2(1, 1) }, amp: { value: 1 }, swept: { value: -20 }, near: { value: 0.07 }, mvp: { value: new T.Matrix4() } };
    const cloud = ctx.watch(new T.Mesh(new T.BoxGeometry(16.4, 16.4, 3.2), new T.ShaderMaterial({
      glslVersion: T.GLSL3, transparent: true, side: T.BackSide, depthTest: true, depthWrite: false, uniforms: U,
      vertexShader: `out vec3 at; void main(){ at=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `
precision highp float; precision highp sampler3D;
uniform sampler3D a,b,p,q,da,db; uniform float w,pw,iso,pIso,showRho,showPsi,diff,near,amp,swept; uniform vec2 gain,grow; uniform vec3 ext,room,eye,light; uniform mat4 mvp;
in vec3 at; out vec4 color;
vec3 tc(vec3 x){ return x/(2.*ext)*(1.-1./vec3(textureSize(a,0)))+.5; }
float level(vec3 x){ float e=clamp(grow.x*1.6-.6*length(x.xy)/8.2,0.,1.); return grow.y>=1.?iso:mix(mix(1.02,.50,e*(2.-e)),iso,grow.y); }
float R(vec3 x){ vec3 c=tc(x); return amp*(w<.002?texture(a,c).r:w>.998?texture(b,c).r:mix(texture(a,c).r,texture(b,c).r,w))-level(x)-1.2*(1.-smoothstep(swept,swept+.5,x.x)); }
float S(vec3 x){ vec3 c=tc(x); return pw<.002?texture(p,c).r:mix(texture(p,c).r,texture(q,c).r,pw); }
float D(vec3 x){ vec3 c=tc(x); float u=texture(da,c).r,v=texture(db,c).r; return v*v*v-u*u*u; }
vec3 gR(vec3 x){ const float e=.14; return vec3(R(x+vec3(e,0,0))-R(x-vec3(e,0,0)),R(x+vec3(0,e,0))-R(x-vec3(0,e,0)),R(x+vec3(0,0,e))-R(x-vec3(0,0,e))); }
vec3 gS(vec3 x){ const float e=.14; return vec3(S(x+vec3(e,0,0))-S(x-vec3(e,0,0)),S(x+vec3(0,e,0))-S(x-vec3(0,e,0)),S(x+vec3(0,0,e))-S(x-vec3(0,0,e))); }
vec4 shade(vec3 n,vec3 v,vec3 c,float lo,float hi){
  if(dot(n,v)<0.) n=-n; vec3 l=normalize(light),h=normalize(l+v); float f=pow(1.-max(dot(n,v),0.),2.2);
  float d=.62+.38*max(dot(n,l),0.); return vec4(c*d+pow(max(dot(n,h),0.),60.)*.22,mix(lo,hi,f)); }
void put(inout vec4 o,vec4 s){ o.rgb+=(1.-o.a)*s.a*s.rgb; o.a+=(1.-o.a)*s.a; }
void main(){
  vec3 d=normalize(at-eye), t0=(-room-eye)/d, t1=(room-eye)/d, m=min(t0,t1), M=max(t0,t1);
  float s=max(max(m.x,m.y),max(m.z,0.)), e=min(M.x,min(M.y,M.z)); if(e<=s) discard;
  bool see=showRho>.003&&amp>.01, orb=showPsi>.003; if(!see&&!orb) discard; vec4 o=vec4(0.); float first=-1.;
  vec3 x=eye+d*s; float r0=see?R(x):0., p0=orb?S(x):0.;
  /* 다음 걸음은 값이 면에서 떨어진 만큼 멀리 간다. 빈 곳은 성큼 건너뛰고 면 가까이에서는 촘촘히 살핀다 */
  float t=s;
  for(int i=0;i<110;i++){
    float h=.9; if(see) h=min(h,abs(r0)*(r0<0.?1.9:1.1)); if(orb){ float g=abs(p0)-pIso; h=min(h,abs(g)*(g<0.?7.:3.)); } h=max(h,near); if(t>=e) break; h=min(h,e-t+1e-3); t+=h; x=eye+d*t; float r=see?R(x):0., ps=orb?S(x):0.;
    if(see && r*r0<0.){ float u=t-h,v=t,fu=r0; for(int k=0;k<6;k++){ float c=.5*(u+v),fc=R(eye+d*c); if(fc*fu<0.) v=c; else { u=c; fu=fc; } }
      vec3 y=eye+d*v; float z=D(y); vec3 c=${ctx.dark ? "vec3(.50,.39,.74)" : "vec3(.40,.30,.57)"}; float k=diff*(z>0.?gain.x:gain.y)*(1.-exp(-abs(z)*160.)); c=mix(c,z>0.?vec3(.174,.087,.36):vec3(.45,.045,.045),k);
      vec4 q4=shade(-normalize(gR(y)),-d,c,mix(mix(.20,.06,diff),.40,k),mix(.80,.62,diff)); q4.a*=showRho; put(o,q4); if(first<0.) first=v; }
    if(orb){ float g0=abs(p0)-pIso,g1=abs(ps)-pIso; if(g0*g1<0. && g1>g0){ float u=t-h,v=t; for(int k=0;k<6;k++){ float c=.5*(u+v); if(abs(S(eye+d*c))>pIso) v=c; else u=c; }
      vec3 y=eye+d*v; float z=S(y); vec4 q4=shade(-normalize(gS(y)*sign(z)),-d,z>0.?vec3(.174,.087,.335):vec3(.47,.66,.53),.93,1.); q4.a*=showPsi; put(o,q4); if(first<0.) first=v; } }
    r0=r; p0=ps; if(o.a>.985) break;
  }
  if(o.a<.004) discard; vec4 c=mvp*vec4(eye+d*first,1.); gl_FragDepth=c.z/c.w*.5+.5;
  color=vec4(o.rgb/o.a,o.a);
  color.rgb=mix(color.rgb*12.92,1.055*pow(max(color.rgb,0.),vec3(1./2.4))-.055,step(.0031308,color.rgb));
}` })));
    const face = cloud.onBeforeRender; cloud.onBeforeRender = (r, s, cam) => { face(r, s, cam); U.mvp.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse).multiply(cloud.matrixWorld); };
    cloud.renderOrder = 2; world.add(cloud);

    /* 분자 평면의 전자 밀도: 값이 1.6배씩 커지는 등고선. 퍼지는 동안에는 가장 바깥 선을 짙게 긋는다 */
    const F = { a: { value: null }, b: { value: null }, da: { value: null }, db: { value: null }, w: U.w, show: { value: 1 }, diff: U.diff, gain: U.gain, grow: U.grow, amp: U.amp, swept: U.swept };
    const sheet = new T.Mesh(new T.CircleGeometry(9.1, 160), new T.ShaderMaterial({
      glslVersion: T.GLSL3, transparent: true, side: T.DoubleSide, depthWrite: false, uniforms: F,
      vertexShader: `out vec2 xy; void main(){ xy=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `precision highp float; uniform sampler2D a,b,da,db; uniform float w,show,diff,amp,swept; uniform vec2 gain,grow; in vec2 xy; out vec4 color;
void main(){ vec2 c=xy/${WIDE.toFixed(1)}*(1.-1./vec2(textureSize(a,0)))+.5; float u=texture(a,c).r,v=texture(b,c).r, r=mix(u,v,w)*amp; r=max(r*r*r,1e-6);
  float f=log(r/.0022)/log(1.6), e=clamp(grow.x*1.6-.6*length(xy)/8.2,0.,1.), cut=grow.y>=1.?-.4:mix(mix(12.8,8.7,e*(2.-e)),-.4,grow.y), g=max(length(vec2(dFdx(f),dFdy(f))),1e-4), l=abs(fract(f+.5)-.5)/g, l2=abs(fract(f*.5+.5)-.5)*2./g, t=clamp(f/13.,0.,1.), in_=smoothstep(cut,cut+.25,f);
  /* 선이 촘촘해지는 곳에서는 하나 걸러 하나를 지우고, 더 촘촘하면 모두 흐린다 */
  float line=max((1.-smoothstep(.55,1.45,l))*(1.-smoothstep(.13,.24,g)),(1.-smoothstep(.55,1.45,l2))*(1.-smoothstep(.24,.46,g)))*step(cut,f), rim=grow.y>=1.?0.:(1.-smoothstep(1.,2.2,abs(f-cut)/g));
  vec3 ink=mix(${ctx.dark ? "vec3(.52,.43,.68),vec3(.88,.81,.98)" : "vec3(.64,.55,.77),vec3(.22,.12,.35)"},max(smoothstep(0.,.7,t),rim)); float wash=smoothstep(0.,1.,t)*mix(.5,.08,diff)*step(0.,f)*in_;
  float du=texture(da,c).r,dv=texture(db,c).r,z=dv*dv*dv-du*du*du, k=diff*(z>0.?gain.x:gain.y)*smoothstep(.0008,.020,abs(z)); vec3 d=z>0.?vec3(.455,.325,.60):vec3(.70,.245,.24); line=max(line,rim);
  vec3 fill=mix(vec3(.56,.45,.72),d,k); float af=mix(wash,.78,k); float al=max(af,line*mix(.95,.5,diff)); color=vec4(mix(fill,ink,line*mix(1.,.55,k)),al*show*smoothstep(swept,swept+.35,xy.x)); }` }));
    sheet.renderOrder = 1; world.add(sheet);

    /* 퍼텐셜: 분자 바로 아래에 놓인 면. 원자핵의 인력, 전자 사이의 반발, 교환·상관의 세 항으로 나누어 더할 수 있다. share의 두 칸은 반발이 메우는 높이와 교환·상관이 낮추는 깊이, act는 지금 더해지는 정도이다 */
    const term = { value: new T.Vector3(FAR, FAR, FAR) }, act = { value: new T.Vector2() }, share = { value: null }, m = 129, parts = new Uint16Array(m * m * 2), charge = { Zn: 3, N: 1.3, C: 1.1, H: 0.35 };
    { const bump = (x, y) => meta.atoms.reduce((v, [e, ax, ay]) => v + charge[e] / Math.sqrt((x - ax) ** 2 + (y - ay) ** 2 + 5), 0), edge = bump(9.1, 0), top = bump(0, 0) - edge;
      for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const x = WIDE * (i / (m - 1) - 0.5), y = WIDE * (j / (m - 1) - 0.5), r = Math.hypot(x, y), n = (r > 4 ? 1 : 0.9); parts[2 * (j * m + i)] = half(1.9 * n * Math.max(0, bump(x, y) - edge) / top * smooth(clamp((9.1 - r) / 2.4))); let d = 0; for (const [e, ax, ay] of meta.atoms) for (const [c, a] of ATOM[e]) d += c * Math.exp(-a * Math.hypot(x - ax, y - ay, 0.45)); parts[2 * (j * m + i) + 1] = half(0.95 * Math.min(1, 1.5 * Math.cbrt(d))); }
      const t = new T.DataTexture(parts, m, m, T.RGFormat, T.HalfFloatType); t.minFilter = t.magFilter = T.LinearFilter; t.needsUpdate = true; share.value = t; }
    const lay = (light) => { well = ctx.relief({ maps: pot, extent: WIDE, z: FLOOR, light, line: ctx.shade.line[0], ramp: [...ctx.shade.down.map((c, i) => [-2.8 * STOPS[i], c]), [-4.2, ctx.shade.pit]], uniforms: { term, share, act }, head: `uniform sampler2D share; uniform vec3 term; uniform vec2 act; vec3 got(vec2 p){ return smoothstep(vec3(0.),vec3(${SOFT.toFixed(1)}),term-length(p-vec2(${PROBE[0]},${PROBE[1]}))); }`,
      shade: "grow*got(xy).x",
      /* 더해지는 동안에는 그 항의 색(반발은 보라, 교환·상관은 청록)이 지형에 비친다 */
      wash: `vec2 q=texture(share,xy/${WIDE.toFixed(1)}*(1.-1./vec2(textureSize(share,0)))+.5).rg; c=mix(c,vec3(.455,.325,.60),act.x*.42*clamp(q.r/1.5,0.,1.)); c=mix(c,${ctx.vec3(ctx.shade.teal)},act.y*.06*clamp(q.g/.8,0.,1.));`,
      height: "term.z>=17.?2.8*tanh(v/9.):dot(got(p),vec3(2.8*tanh(v/9.)-texture(share,c).r+texture(share,c).g,texture(share,c).r,-texture(share,c).g))" }); world.add(well.mesh); };
    const threads = ctx.guides(meta.atoms.filter(([e]) => e === "Zn" || e === "N").map(([, x, y]) => [x, y]), -0.45, FLOOR - 1.6); world.add(threads.mesh);

    /* 원자가 받는 힘: 원자의 중심에서 바로 뻗는 화살표. 결합과 나란해도 묻히지 않게 결합(반지름 0.11)보다 굵다. 자리와 벡터를 원자마다 준다 */
    const side = []; for (const [a, r, tip] of [[0, 0.0, 0], [0, 0.132, 0], [1, 0.132, 0], [0, 0.132, 1], [0, 0.29, 1], [1, 0, 1]]) side.push([a, r, tip]);
    const ring = 20, tube = new T.InstancedBufferGeometry(), prof = [], nor = [], faces = [];
    side.forEach(([a, r, tip], i) => { for (let j = 0; j <= ring; j++) { const f = j / ring * 2 * Math.PI; prof.push(a, r, f); const cone = tip && i >= 4; nor.push(cone ? 0.42 : i === 0 || i === 3 ? -1 : 0, cone ? 0.9 : i === 0 || i === 3 ? 0 : 1, tip); } });
    for (const i of [0, 1, 3, 4]) for (let j = 0; j < ring; j++) { const a = i * (ring + 1) + j, b = a + ring + 1; faces.push(a, b, a + 1, a + 1, b, b + 1); }
    tube.setAttribute("position", new T.Float32BufferAttribute(prof, 3)); tube.setAttribute("side", new T.Float32BufferAttribute(nor, 3)); tube.setIndex(faces);
    const spin = (x, y) => [-y, x], strong = { Zn: 0, N: 0.95, C: 1.05, H: 0.8 };
    /* 네 팔의 대칭을 지키는 힘의 개형. 고리마다 안팎의 방향이 번갈아 바뀌고, 모두 더하면 0이다 */
    const forces = meta.atoms.map(([e, x, y]) => { const r = Math.hypot(x, y); if (!r) return [0, 0, 0]; const s = strong[e] * (0.75 + 0.35 * Math.sin(r * 2.1)) * (Math.cos(r * 2.6) > 0 ? 1 : -1), twist = 0.35 * Math.sin(4 * Math.atan2(y, x)) * Math.sin(r), [tx, ty] = spin(x, y); return [(x * s + tx * twist) / r, (y * s + ty * twist) / r, 0]; });
    const n = meta.atoms.length, seatOf = new T.InstancedBufferAttribute(new Float32Array(meta.atoms.flatMap(([, x, y]) => [x, y, 0])), 3), force = new T.InstancedBufferAttribute(new Float32Array(n * 3), 3); tube.setAttribute("seat", seatOf); tube.setAttribute("force", force); tube.instanceCount = n;
    const arrows = ctx.watch(new T.Mesh(tube, new T.ShaderMaterial({ glslVersion: T.GLSL3, side: T.DoubleSide, uniforms: {},
      vertexShader: `in vec3 side,seat,force; out vec3 n,p; void main(){ float L=length(force); vec3 u=L>1e-4?force/L:vec3(1,0,0), a=normalize(cross(u,vec3(.13,.21,1.))), b=cross(u,a), d=a*cos(position.z)+b*sin(position.z); float s=min(1.,L/.75), H=.52*s, along=side.z>.5?L-H*(1.-position.x):position.x*max(L-H,0.);
  n=u*side.x+d*side.y; p=seat+u*(along+.16)+d*position.y*s; gl_Position=L<.02?vec4(2,2,2,1):projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `precision highp float; uniform vec3 eye; in vec3 n,p; out vec4 color; ${ctx.glsl.TONE}${ctx.glsl.SKY} void main(){ vec3 N=normalize(n); if(!gl_FrontFacing&&dot(N,eye-p)<0.) N=-N; color=vec4(out8(skin(${ctx.dark ? "vec3(.45,.60,.92)" : "vec3(.184,.333,.643)"},day(N),N,normalize(eye-p))),1.); }` })));
    arrows.frustumCulled = false; arrows.renderOrder = 3; world.add(arrows); const mine = meta.atoms.findIndex(([, x, y]) => Math.hypot(x - MOVED[0], y - MOVED[1]) < 0.01);

    /* 옮기기 전의 자리를 나타내는 고리 */
    const mark = new T.LineLoop(new T.BufferGeometry().setFromPoints(Array.from({ length: 48 }, (_, i) => new T.Vector3(MOVED[0] + 0.34 * Math.cos(i / 24 * Math.PI), MOVED[1] + 0.34 * Math.sin(i / 24 * Math.PI), 0.2))), new T.LineBasicMaterial({ color: ctx.dark ? "#b79ad9" : palette.purple, transparent: true, opacity: 0 })); mark.renderOrder = 3; world.add(mark);

    const tally = electronCount(ctx, data.seats, FLOOR), lines = fieldLines(ctx, meta.atoms, data.seats, PROBE, FLOOR);
    /* 𝐫 아래 지형의 높이를 이루는 세 값: 인력, 반발, 교환 상관 */
    let own3 = [0, 0, 0]; const probeAt = (v) => { const at = (n) => PROBE.slice(0, 2).map((x) => Math.round((x / WIDE + 0.5) * (n - 1))), num = T.DataUtils.fromHalfFloat, [i, j] = at(meta.vgrid), [a, b] = at(m), all = 2.8 * Math.tanh(num(v[j * meta.vgrid + i]) / 9), r = num(parts[2 * (b * m + a)]), g = num(parts[2 * (b * m + a) + 1]); own3 = [all - r + g, r, -g]; };

    /* 무대 왼쪽의 그림: 3단계의 에너지 준위와 5단계의 에너지 곡선 */
    const rack = levelDiagram(ctx.stage, ladder, ctx), curve = document.createElement("div"), box = "position:absolute;left:min(48px,3cqw);top:50%;transform:translateY(-50%);height:auto;pointer-events:none;overflow:visible;";
    /* 에너지는 원자의 자리 x에 대한 포물선이고, 접선의 기울기에 음의 부호를 붙인 것이 힘이다 */
    const cx = (x) => 74 + 92 * x, cy = (x) => 150 - 330 * x * x, bowl = Array.from({ length: 41 }, (_, i) => (i / 40 - 0.5) * 1.3).map((x) => `${cx(x).toFixed(1)} ${cy(x).toFixed(1)}`).join("L");
    const [rise, run] = ctx.lang === "en" ? ["Energy", "Nuclear position"] : ["에너지", "원자핵의 위치"];
    curve.innerHTML = `<svg viewBox="0 -14 164 226" aria-hidden="true" style="${box.replace("top:50%", "top:36%")}width:172px;max-width:34%"><g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M10 166V8m-4.5 8 4.5-8 4.5 8M10 166H152m-8-4.5 8 4.5-8 4.5" style="stroke:var(--ink)" stroke-width="1.5"/><path d="M${bowl}" style="stroke:var(--gold)" stroke-opacity=".5" stroke-width="2.2"/><path class="slope" style="stroke:var(--gold)" stroke-width="3.4"/></g><circle class="ball" r="6.5" style="fill:var(--purple)"/><g style="fill:var(--ink);font-size:16px;font-weight:600"><text x="0" y="-1">${rise} <tspan class="v" font-size="19" font-weight="400">𝐸</tspan></text><text x="164" y="192" text-anchor="end">${run} <tspan class="v" font-size="19" font-weight="400">𝐑<tspan font-size="16" dy="4">𝐴</tspan></tspan></text></g></svg>`;
    ctx.stage.append(curve); const ball = curve.querySelector(".ball"), slope = curve.querySelector(".slope");
    function energy(x, tangent, alpha) {
      curve.style.opacity = alpha; if (alpha < 0.01) return; ball.setAttribute("cx", cx(x)); ball.setAttribute("cy", cy(x)); const g = -660 * x / 92, l = 34 * tangent / Math.hypot(1, g); slope.setAttribute("d", `M${cx(x) - l} ${cy(x) - g * l}L${cx(x) + l} ${cy(x) + g * l}`); slope.style.opacity = tangent;
    }

    (async () => {
      await ctx.later(async () => { const [r, f, v, light] = await Promise.all([u16("rho-1.bin"), u16("flat-1.bin"), u16("v.bin"), ctx.bytes("light.bin")]); if (gone) return; rho.push(...volumes(r)); flat.push(...ctx.slices(f, meta.flat)); pot.push(...ctx.slices(v, meta.vgrid)); lay(light); probeAt(v); });
      await ctx.later(async () => { const o = await u16("orb.bin"); if (!gone) psi.push(...volumes(o)); });
      await ctx.later(async () => { const [r, f] = await Promise.all([u16("rho-2.bin"), u16("flat-2.bin")]); if (gone) return; flat.push(...ctx.slices(f, meta.flat)); rho.push(...volumes(r)); });
    })();

    const biggest = Math.max(...meta.moved), least = Math.min(...meta.moved), take = (list, k) => list[Math.min(k, list.length - 1)], BEATS = TOP + 1, vec = new T.Vector3(); let here = 0, gain = 1;
    return {
      /* 그 단계에 쓸 자료가 왔는지. 오지 않았으면 kit이 그 자리에서 기다린다 */
      ready: (k, step) => rho.length > k + 1 && (step !== 2 && step !== 3 || psi.length > 0),
      update({ now, k, step, p, lap, rate, w, auto, t: time }) {
        const dense = rho.length > 0, filled = psi.length > 0, once = k === 0; here += ((dense ? 1 : 0) - here) * rate; cloud.visible = dense;

        /* 1단계: 원자마다 등고선이 안쪽 원자부터 퍼지고, 이웃과 닿은 뒤에 하나의 밀도로 겹친다. 이어서 밀도를 왼쪽부터 전자 하나만큼씩 떼어 세고, 다 세면 밀도가 다시 나타난다 */
        const first = step === 0 && once; U.grow.value.set(first ? clamp(p / 0.21) : 1, first ? ramp(p, 0.25, 0.42) : 1);
        const swept = first ? clamp((p - 0.45) / 0.4) * tally.end : tally.end, again = first ? ramp(p, 0.87, 0.97) : 1; U.swept.value = first && p < 0.87 && swept > 0 ? tally.left + swept * (tally.right - tally.left) : -20; tally.paint(first ? swept : 0, clamp(1 - now.pot * 3) * here, step === 1 && once ? ramp(p, 0.32, 0.38) * (1 - ramp(p, 0.68, 0.73)) : 0, first ? clamp((p - 0.03) / 0.33) : 1);
        if (dense) { U.a.value = first ? apart : take(rho, k); U.b.value = first ? rho[0] : take(rho, k + 1); F.a.value = first ? apartFlat : take(flat, k); F.b.value = first ? flat[0] : take(flat, k + 1); }
        U.w.value = first ? ramp(p, 0.24, 0.38) : w;
        /* 두 밀도의 차이는 바퀴마다 부호가 바뀌며 같은 모양으로 줄어든다. 넷째 바퀴부터는 값이 작아 16비트 자료로는 거칠어지므로, 부호가 같은 앞 바퀴의 모양을 쓰고 세기만 낮춘다 */
        if (dense) { const j = k < 4 ? k : 2 + k % 2; U.da.value = take(rho, j); U.db.value = take(rho, j + 1); F.da.value = take(flat, j); F.db.value = take(flat, j + 1); }

        /* 2단계: 𝐫에 전자를 하나 놓고, 원자핵의 인력과 전자 사이의 반발을 𝐫으로 모아 더한다. 다 더하면 다른 자리에서도 같은 일을 한 것처럼 지형이 𝐫에서 퍼져 나간다. 교환 상관은 𝐫 둘레의 밀도로 정해진다 */
        const second = step === 1 && once && p < 1, sumA = ramp(p, 0.03, 0.19), sumB = ramp(p, 0.39, 0.56), near = ramp(p, 0.73, 0.79), t = second ? [sumA * SOFT + ramp(p, 0.18, 0.31) * FAR, sumB * SOFT + ramp(p, 0.55, 0.69) * FAR, near * SOFT + ramp(p, 0.81, 0.94) * FAR] : [FAR, FAR, FAR]; term.value.set(...t);
        const got = t.map((x) => smooth(clamp(x / SOFT))), shown = second ? clamp(now.pot * 1.6 - 0.4) * here * (1 - ramp(p, 0.95, 1)) : 0, reach = second ? ramp(p, 0, 0.05) * (1 - ramp(p, 0.26, 0.32)) : 0, inside = second ? ramp(p, 0.32, 0.38) * (1 - ramp(p, 0.68, 0.73)) : 0;
        lines.paint({ a: clamp((p - 0.02) / 0.17), b: clamp((p - 0.385) / 0.175), c: second ? near * (1 - ramp(p, 0.88, 0.96)) : 0, fadeA: 1 - ramp(p, 0.25, 0.32), fadeB: 1 - ramp(p, 0.62, 0.7), show: shown, time: time, height: own3[0] * got[0] + own3[1] * got[1] + own3[2] * got[2] }); const glow = (a, b) => (second ? Math.sin(Math.PI * clamp((p - a) / (b - a))) ** 0.7 : 0); act.value.set(glow(0.54, 0.74), glow(0.8, 0.98));

        /* 3단계: 준위가 아래에서부터 나타나고, 전자 한 쌍이 들어갈 때마다 그 오비탈의 모양이 분자 위에 피어난다. HOMO까지 채운 뒤에는 비어 있는 LUMO가 나타난다 */
        const third = step === 2 && once, at = third ? clamp(p / 0.8) * BEATS : BEATS, empty = third ? ramp(p, 0.81, 0.9) : 0, j = Math.min(TOP, Math.floor(at)), f = Math.min(1, at - j), bloom = third ? ramp(p, 0, 0.09) : 1;

        /* 4단계: 오비탈의 밀도가 하나씩 쌓여 새 밀도가 되고, 이어서 늘어난 곳과 줄어든 곳이 드러난다 */
        const fourth = step === 3 && once, sum = fourth ? clamp(p / 0.5) * BEATS : BEATS, js = Math.min(TOP, Math.floor(sum)), fs = Math.min(1, sum - js), stack = fourth ? clamp((js + ramp(fs, 0.35, 1)) / BEATS) : 1, pulse = fourth && p < 0.5 ? Math.sin(Math.PI * clamp(fs)) ** 0.8 : 0;
        U.amp.value = Math.min(1, stack * 12) * (0.36 + 0.64 * stack); U.diff.value = now.diff * (fourth ? ramp(p, 0.48, 0.56) : 1);
        gain += (Math.log(meta.moved[k] / least) / Math.log(biggest / least) - gain) * rate;
        /* 빠르게 되풀이할 때는 두 색이 갑자기 뒤바뀌지 않게, 바퀴마다 색이 올라왔다가 가라앉는다 */
        const tide = gain * (lap === null || k === N - 1 ? 1 : Math.sin(Math.PI * clamp(lap)) ** 0.7); U.gain.value.set(tide * (fourth ? ramp(p, 0.5, 0.64) : 1), tide * (fourth ? ramp(p, 0.74, 0.92) : 1));

        const wait = (step === 2 || fourth) && !filled, bright = fourth ? 0.95 * pulse : now.psi * bloom ** 0.5;
        U.showRho.value = here * (wait ? 1 : now.rho) * (1 - 0.75 * Math.max(inside, 0.8 * reach)) * (p < 0.87 && first ? 1 : again); F.show.value = here * (wait ? 1 : now.sheet) * (p < 0.87 && first ? 1 : again); sheet.visible = dense && F.show.value > 0.01; U.showPsi.value = filled ? bright : 0; U.pIso.value = fourth ? 0.018 + 0.03 * (1 - pulse) : 0.018 / Math.max(0.12, bloom);
        if (filled) { U.p.value = psi[fourth ? js : third ? Math.max(0, j - 1) : j]; U.q.value = psi[fourth ? js : j]; } U.pw.value = third ? ramp(f, 0, 0.45) : 0; if (filled && empty > 0) { U.p.value = psi[TOP]; U.q.value = psi[TOP + 1]; U.pw.value = empty; }
        rack.paint(third ? Math.max(0, j - 1 + ramp(f, 0, 0.3)) : TOP, third ? empty : 1, third ? ramp(f, 0.15, 0.5) : 1, now.psi, !third || p > 0.985);

        if (well) { const i = Math.max(0, k - 1), grow = second ? here : now.pot * here; well.set({ k: k ? i : 0, w: k ? now.wPot : 0, grow, show: Math.min(1, now.pot * 1.6) * here, lean: meta.slosh[i] + (meta.slosh[k] - meta.slosh[i]) * now.wPot }); threads.set(0.35 * now.pot * here * (second ? ramp(p, 0.95, 1) : 1)); }

        /* 5단계: 수소 하나를 결합 방향으로 옮기면 에너지가 포물선을 따라 달라지고, 그 기울기에서 힘이 나온다. 이어서 모든 원자의 힘이 드러난다 */
        const fifth = step === 4, s = fifth ? p : 0, back = ramp(s, 0.62, 0.74), x = STRETCH * (ramp(s, 0.05, 0.17) - 1.7 * ramp(s, 0.19, 0.33) + 1.7 * ramp(s, 0.35, 0.48) - back), own = ramp(s, 0.48, 0.57) * (1 - back) * now.push;
        pull.value.copy(along).multiplyScalar(x * now.push); energy(x, ramp(s, 0.4, 0.48) * (1 - back), now.push);
        mark.material.opacity = now.push * ramp(s, 0.02, 0.08) * (1 - back); mark.visible = mark.material.opacity > 0.01;
        arrows.visible = now.push > 0.01 && s > 0.46; if (arrows.visible) { forces.forEach((v, i) => { const [, ax, ay] = meta.atoms[i], late = 0.012 * Math.hypot(ax, ay), g = ramp(s, 0.66 + late, 0.8 + late) * now.push * 1.7; force.setXYZ(i, v[0] * g, v[1] * g, 0); }); vec.copy(along).multiplyScalar(-2.2 * x / STRETCH * own); if (own > 0.01) force.setXYZ(mine, force.getX(mine) + vec.x, force.getY(mine) + vec.y, 0); force.needsUpdate = true; }
        seatOf.setXYZ(mine, MOVED[0] + pull.value.x, MOVED[1] + pull.value.y, 0); seatOf.needsUpdate = true;
        /* 움직이는 원자를 크게 보여 주었다가, 모든 원자의 힘이 드러날 때 물러난다 */
        const close = ramp(s, 0, 0.13) * (1 - ramp(s, 0.62, 0.78)) * now.push, size = 1 + 1.5 * close; world.scale.setScalar(size); world.position.set(MOVED[0] + (STAND[0] - MOVED[0]) * close - size * MOVED[0], STAND[1] * close, -MOVED[1] + (STAND[2] + MOVED[1]) * close + size * MOVED[1]);
        /* 준위도와 에너지 곡선이 설 자리를 내어 준다 */
        const aside = Math.max(now.psi, now.push); if (aside > 0.001) { const small = ctx.stage.clientWidth < 600; world.scale.multiplyScalar(1 - (small ? 0.16 : 0.11) * aside * (1 - close)); world.position.addScaledVector(vec.setFromMatrixColumn(ctx.camera.matrixWorld, 0), (small ? 3.4 : 1.75) * aside * (1 - (small ? 0 : 0.6) * close)); }
        world.updateMatrixWorld(true);

        /* 그림에서 차례가 된 항을 식에서도 빛나게 한다 */
        const turn = (a, b) => (p - a) / (b - a);
        ctx.beat(auto ? (k ? [1, 1, 1, (k - 1 + (lap ?? 0)) / (N - 1)] : undefined) : p >= 1 ? undefined
          : [[turn(0.42, 0.86), turn(0.78, 1)], [turn(0, 0.32), turn(0.33, 0.72), turn(0.73, 0.98)], [1, turn(0, 0.14), turn(0.08, 1), turn(0.14, 1)], [turn(0.42, 1), turn(0, 0.5), turn(0, 0.5)], [turn(0.46, 1), turn(0.02, 0.5)]][step]);
      },
      dispose() { gone = true; world.scale.setScalar(1); world.position.set(0, 0, 0); rack.dispose(); tally.dispose(); lines.dispose(); curve.remove(); for (const t of [blank, apart, apartFlat, share.value, ...rho, ...psi, ...flat, ...pot]) t.dispose(); },
    };
  },
};
