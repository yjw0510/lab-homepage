/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/scene.js by integration/port-topics.mjs. Edit it there. */
/* 비단순 유체의 구조와 동역학. 두 소금이 물의 빠르기를 반대로 바꾸는 까닭을 여섯 장면으로 푼다.
   수소 결합은 어느 장면에서나 같은 빛의 다리(bridge)로 그리고, 세기는 거리와 각도에서 구한다 */
import {spreadRoutes,modelLayout} from "./dispersion.js";
import { groupAnimation } from "./cooperative.js";
import { layout, measurements } from "./balance.js";
import { timing, arcLength, pathThrough } from "./paths.js";
import {drawingRoom} from "./composition.js";
import { optics, STRIDE as W, MAX } from "./optics.js";
import { i as it, name, math, at as arg } from "../math.js";

const TAN = Math.tan((15.1 * Math.PI) / 360), { exp, min, max, hypot, floor, abs, PI, log, sin, cos, sqrt } = Math;
const RAD = { O: 0.684, H: 0.495, Cl: 0.905, Al: 0.42, N: 0.722, Ar: 1.84 }, ST = 12;   /* 표지와 같은 배율 0.45. ST는 분자마다 두는 좌표의 수 */
const PAINT = { O: [0.847, 0.282, 0.227], Al: [0.56, 0.6, 0.66], N: [0.22, 0.42, 0.74], Ar: [0.45, 0.53, 0.6] };
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), lerp = (a, b, x) => a + (b - a) * x;
const ease = (x, a = 0, b = 1) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const cubic = (a,b,c,d,x) => b + .5*x*(c-a + x*(2*a-5*b+4*c-d+x*(3*(b-c)+d-a)));
const unit = (v) => { const l = hypot(...v) || 1; return v.map((x) => x / l); };
const random = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

const COVER = { hold: .32, fade: .72, text: 2.78, phone: 2.5 };
/* 한 수소가 두 산소에 걸친 순간의 세 산소가 이루는 면을 거의 마주 보는 시선 */
const FORK = { x: -.44, y: -.16, z: 1.12, yaw: .603, pitch: -.368 };
/* 순수한 물을 기준으로 두 용액의 동경 분포 함수가 벗어난 정도. 두 염 모두 첫 봉우리와 둘째 봉우리가 낮아지고 그 사이가 메워진다 */
const SHIFT = [[2.2, 0], [2.4, 0], [2.55, -0.03], [2.65, -0.17], [2.76, -0.32], [2.88, -0.2], [3, 0], [3.12, 0.13], [3.28, 0.21], [3.5, 0.17], [3.75, 0.07], [4, -0.02], [4.3, -0.09], [4.55, -0.1], [4.85, -0.07], [5.2, 0], [5.55, 0.05], [5.85, 0.065], [6.2, 0.045], [6.6, 0.01], [7, -0.012], [7.4, -0.008], [7.8, 0]];
function shift(x) {
  const r = lerp(2.2, 7.8, clamp(x)), i = clamp(SHIFT.findIndex(([q]) => q >= r) - 1, 0, SHIFT.length - 2), n = SHIFT.length - 1;
  const p = (j) => SHIFT[clamp(j, 0, n)], h = p(i + 1)[0] - p(i)[0], u = (r - p(i)[0]) / h;
  const m = (j) => (j <= 0 || j >= n ? 0 : (p(j + 1)[1] - p(j - 1)[1]) / (p(j + 1)[0] - p(j - 1)[0])), a = u * u, b = a * u;
  return (2 * b - 3 * a + 1) * p(i)[1] + (b - 2 * a + u) * h * m(i) + (3 * a - 2 * b) * p(i + 1)[1] + (b - a) * h * m(i + 1);
}

/* 궤적: 장마다 분자 하나에 가운데 원자의 자리(int16 셋)와 수소의 방향(int8 셋씩) */
function decode(buf, meta) {
  const { mols: M, frames: F, bytes: B = 12 } = meta, nh = floor((B - 6) / 3), v = new DataView(buf), O = new Float32Array(F * M * 3), H = Array.from({ length: nh }, () => new Float32Array(F * M * 3));
  for (let k = 0; k < F * M; k++) for (let c = 0; c < 3; c++) {
    O[k * 3 + c] = v.getInt16(k * B + c * 2, true) * 0.002;
    for (let h = 0; h < nh; h++) H[h][k * 3 + c] = v.getInt8(k * B + 6 + h * 3 + c) / 127;
  }
  return { ...meta, M, F, nh, O, H, bond: nh === 3 ? 1.012 : 0.97, ...arrays(M) };
}
const arrays = (M) => ({ P: new Float32Array(M * ST), seen: new Float32Array(M), paint: new Float32Array(M) });
const oxygen = (d, m, f, out) => {
  f = clamp(f, 0, d.F - 1);
  const i = min(floor(f), d.F - 2), x = f - i, M3 = d.M * 3, a = (max(i - 1, 0) * d.M + m) * 3, b = (i * d.M + m) * 3, e = b + M3, g = (min(i + 2, d.F - 1) * d.M + m) * 3;
  for (let c = 0; c < 3; c++) { const p0 = d.O[a + c], p1 = d.O[b + c], p2 = d.O[e + c], p3 = d.O[g + c]; out[c] = p1 + 0.5 * x * (p2 - p0 + x * (2 * p0 - 5 * p1 + 4 * p2 - p3 + x * (3 * (p1 - p2) + p3 - p0))); }
  return out;
};
const tmp = [0, 0, 0];
function pose(d, f, P = d.P) {
  f = clamp(f, 0, d.F - 1);
  const i = min(floor(f), d.F - 2), x = f - i;
  for (let m = 0; m < d.M; m++) {
    const w = m * ST, a = (i * d.M + m) * 3, b = a + d.M * 3;
    oxygen(d, m, f, tmp);
    for (let c = 0; c < 3; c++) P[w + c] = tmp[c];
    if (d.role[m] >= 8) continue;
    for (let h = 0; h < d.nh; h++) {
      const s = d.H[h], before = i ? a - d.M * 3 : a, after = i < d.F - 2 ? b + d.M * 3 : b;
      const u = cubic(s[before], s[a], s[b], s[after], x);
      const v = cubic(s[before+1], s[a+1], s[b+1], s[after+1], x);
      const z = cubic(s[before+2], s[a+2], s[b+2], s[after+2], x);
      const l = d.bond / (hypot(u, v, z) || 1);
      P[w + 3 + h * 3] = tmp[0] + u * l; P[w + 4 + h * 3] = tmp[1] + v * l; P[w + 5 + h * 3] = tmp[2] + z * l;
    }
  }
}
const dist = (P, a, Q, b) => hypot(P[a] - Q[b], P[a + 1] - Q[b + 1], P[a + 2] - Q[b + 2]);

/* 첫 장면의 물. 분자마다 수소로 둘, 고립 전자쌍으로 둘을 잇는 사면체의 그물에서 시작해 바깥으로 갈수록 흐트러뜨린다 */
function tetrahedra() {
  const r = random(11), D = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]].map(unit), sites = [{ p: [0, 0, 0], even: true, depth: 0 }], at = new Map([["0,0,0", 0]]);
  const key = (p) => p.map((x) => Math.round(x * 10)).join();
  for (let i = 0; i < sites.length; i++) {
    const s = sites[i];
    s.to = D.map((d) => {
      const p = s.p.map((x, c) => x + (s.even ? 2.8 : -2.8) * d[c]), k = key(p);
      if (!at.has(k) && hypot(...p) < 10.5) { at.set(k, sites.length); sites.push({ p, even: !s.even, depth: s.depth + 1 }); }
      return at.get(k) ?? -1;
    });
  }
  const M = sites.length, noise = sites.map((s) => D[0].map(() => (r() - 0.5) * [0, 0.25, 0.95, 1.5][min(3, s.depth)])), phase = sites.map(() => [r(), r(), r()].map((x) => x * 2 * PI));
  const home = sites.map((s, i) => s.p.map((x, c) => x + noise[i][c])), out = { M, nh: 2, role: sites.map(() => 0), depth: sites.map((s) => s.depth), order: sites.map((s, i) => i), bond: 0.97, ...arrays(M) };
  const now=home.map(p=>p.slice()), axes=D.map((d,j)=>d.map(x=>j<2?x:-x));
  const ideal=D.map(d=>d.slice());
  /* 짝수 자리는 앞의 두 방향으로, 홀수 자리는 뒤의 두 방향으로 수소를 내어 결합마다 수소가 하나씩 놓인다 */
  out.move = (t, turn) => {
    const {P}=out;
    // 같은 방향을 가진 모든 수소에 한 번 돌린 축을 함께 쓴다.
    for(let j=0;j<4;j++)turn(axes[j],ideal[j]);
    for(let i=0;i<M;i++){
      const a=now[i];
      for(let c=0;c<3;c++)a[c]=home[i][c]+(i?.13:.04)*sin(1.7*t+phase[i][c]);
      turn(a,a);
    }
    for(let i=0;i<M;i++){
      const s=sites[i], a=now[i];
      for(let c=0;c<3;c++)P[i*ST+c]=a[c];
      for(let h=0;h<2;h++){
        const j=(s.even?0:2)+h, b=now[s.to[j]], q=i*ST+3+h*3;
        let [x,y,z]=ideal[j];
        if(b){
          const dx=b[0]-a[0], dy=b[1]-a[1], dz=b[2]-a[2], d=hypot(dx,dy,dz)||1;
          x=lerp(x,dx/d,.85); y=lerp(y,dy/d,.85); z=lerp(z,dz/d,.85);
        }
        const l=hypot(x,y,z)||1;
        P[q]=a[0]+.97*(x/l); P[q+1]=a[1]+.97*(y/l); P[q+2]=a[2]+.97*(z/l);
      }
    }
  };
  return out;
}

/* 손으로 배치할 때에도 물의 결합 길이와 두 수소 사이 각도를 고정한다. */
function waters(M) {
  return { M, nh: 2, role: Array(M).fill(0), bond: .97, ...arrays(M) };
}
const xyz = [0,1,2];
const dot = (a,b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const plus = (p,d,k=1) => p.map((x,i) => x+k*d[i]);
function water(d,m,p,axis,side,first=false) {
  const u=unit(axis), v=unit(plus(side,u,-dot(side,u))), q=m*ST;
  const a=first ? 0 : -52.25*PI/180, b=a+104.5*PI/180;
  for (const j of xyz) {
    d.P[q+j]=p[j];
    d.P[q+3+j]=p[j]+.97*(cos(a)*u[j]+sin(a)*v[j]);
    d.P[q+6+j]=p[j]+.97*(cos(b)*u[j]+sin(b)*v[j]);
  }
}

const NETWORK=1, DIFFUSION=2, MODELS=3, COLLECTIVE=4, BALANCE=5;
export default {
  light: { time:"#126A80", o: "#BE3729", w: "#4A6E7A", hb: "#2A8544", na: "#856000", k: "#7A5789", cl: "#28707C", grip: "#1A1A1A" }, dark: { time:"#6FD3E1", o: "#EC6A5B", w: "#D6ECF0", hb: "#74E58B", na: "#F0C239", k: "#C6B4D6", cl: "#5AA4AE", grip: "#DBD9CF" },
  seconds: [12, 16, 12, 16, 29, 18], chart: [DIFFUSION], cover: COVER,
  hand: {
    scenes:[COLLECTIVE], min:.15, max:1.85, value:1,
    sweep:()=>.5,
    format:v=>v.toFixed(2)+"×",
  },
  async setup(stageCtx) {
    // 크기, 색, 카메라는 공통 틀에서 읽고 이 장면이 쓸 사각형만 따로 둔다.
    const ctx = Object.create(stageCtx);
    ctx.room=stageCtx.room;
    const { T, renderer, scene, camera } = await ctx.three({ fov: 15.1 });
    const D = await ctx.json("data.json"), J = D.cover.jump, load = async (m) => decode(await ctx.bytes(m.file), m);
    const [cov, argon, na, k] = await Promise.all([D.cover, ...["argon", "na", "k"].map((s) => D.movies[s])].map(load));
    const ice = tetrahedra();
    const GLASS = ctx.dark ? [0.72, 0.84, 0.88] : [0.47, 0.65, 0.73];

    /* 그릴 것을 모아 뒤에서 앞으로 줄 세운다 */
    const stage = new Float32Array(MAX * W), depth = new Float32Array(MAX), order = [];
    let n = 0;
    const shared = { uRatio: { value: 1 }, uDark: { value: ctx.dark ? 1 : 0 }, uPx: { value: 1 }, uM0: { value: new T.Vector4() }, uMask: { value: 0 } };
    shared.uBondContrast={value:0};
    const blend = { glslVersion: T.GLSL3, uniforms: shared, transparent: true, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };
    const [meshes,surfaces,gauges]=await Promise.all([ctx.bytes("models.bin"),ctx.json("surfaces.json"),ctx.json("gauges.json")]);
    const lens = await optics(stageCtx, { T, renderer, camera, scene }, shared, blend, meshes, surfaces, gauges);
    await lens.prepare();
    /* 필요한 화학식과 그래프에서 정의한 거리만 화면에 놓는다. */
    const over = document.createElement("div");
    over.style.cssText = "position:absolute;inset:0;pointer-events:none;z-index:1";
    over.setAttribute("aria-hidden", "true");
    ctx.canvas.after(over);
    const halo = [1, 1, 1.5, 2, 2, 2.8, 4, 6, 8].map((q) => `0 0 ${q}px var(--ground)`).join();
    const tag = (html) => {
      const e = document.createElement("span");
      e.style.cssText = "position:absolute;left:0;top:0;font-weight:760;line-height:1;white-space:nowrap;letter-spacing:-.02em;opacity:0";
      e.innerHTML = html; over.append(e);
      return e;
    };
    const measureGroup=measurements(ctx,tag,lens.marks,halo);
    const heads = [["NaCl","na"],["KCl","k"],["H₂O","w"],["Al³⁺","ink"],["NH₃","ink"],["H₂O","ink"],["Ar","ink"]]
      .map(([x,c])=>{const e=tag(x);e.style.color="var(--"+c+")";e.style.textShadow=halo;return e;});
    const cam = { x: 0, y: 0, z: 0, s: 60, ox: 0, oy: 0, yaw: 0, pitch: 0 }, from = { ...cam }; let right = [1, 0, 0], up = [0, 1, 0], fwd = [0, 0, -1], eye = [0, 0, 50], began = false;
    function aim() {
      const { yaw, pitch, s } = cam, d = ctx.H * camera.zoom / s / (2 * TAN), cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch), back = [sy * cp, sp, cy * cp]; right = [cy, 0, -sy]; up = [-sy * sp, cp, -cy * sp]; fwd = back.map((x) => -x);
      const a = -cam.ox / s, b = cam.oy / s; eye = [cam.x, cam.y, cam.z].map((c, i) => c + back[i] * d + right[i] * a + up[i] * b);
      camera.position.set(...eye); camera.up.set(...up); camera.lookAt(eye[0] + fwd[0], eye[1] + fwd[1], eye[2] + fwd[2]); camera.updateMatrixWorld(); shared.uPx.value = (2 * TAN) / (camera.zoom * ctx.H * renderer.getPixelRatio());
      // 가장 강한 결합의 목 지름은 0.292 Å다. 화면에서 9 CSS 화소보다 작으면
      // 모든 장면에서 같은 비율로 중간 농도를 높인다. 굵기와 색은 바꾸지 않는다.
      shared.uBondContrast.value=.8*(1-ease(.292*s,5,9));
    }
    const far = (x, y, z) => (x - eye[0]) * fwd[0] + (y - eye[1]) * fwd[1] + (z - eye[2]) * fwd[2];
    const screen = (x, y, z) => { const v = [x - eye[0], y - eye[1], z - eye[2]], s = ctx.H * camera.zoom / (2 * TAN * far(x, y, z)); return [ctx.W / 2 + (v[0] * right[0] + v[1] * right[1] + v[2] * right[2]) * s, ctx.H / 2 - (v[0] * up[0] + v[1] * up[1] + v[2] * up[2]) * s, s]; };

    /* 구 하나(이온, 아르곤)나 분자 하나. k는 칠한 정도이고 나머지는 유리이다 */
    function put(P, w, nh, r0, paint, k, glass, alpha, soft = 0, kind = 0, ox = 0, oy = 0, focusFalloff = 1, defocus = 0) {
      if (alpha < 0.015 || n >= MAX) return;
      if (k < .85 && !kind) soft += .29 * focusFalloff * ease(abs(P[w + 2] - cam.z), 1.1, 6.6) * (1-k);
      const q = n * W, S = stage; let bx = P[w] + ox, by = P[w + 1] + oy, bz = P[w + 2], R = r0;
      S.fill(0, q, q + W); S[q] = bx; S[q + 1] = by; S[q + 2] = bz; S[q + 3] = r0;
      if (nh) {
        let hx = 0, hy = 0, hz = 0;
        for (let j = 1; j <= nh; j++) { const e = q + j * 4, h = w + j * 3; hx += S[e] = P[h] + ox; hy += S[e + 1] = P[h + 1] + oy; hz += S[e + 2] = P[h + 2]; S[e + 3] = RAD.H; }
        bx = (bx + hx / nh) / 2; by = (by + hy / nh) / 2; bz = (bz + hz / nh) / 2; R = nh === 3 ? 1.5 : 1.28;
      }
      S[q + 16] = bx; S[q + 17] = by; S[q + 18] = bz; S[q + 19] = R * 1.055 + soft + 2 / cam.s;
      for (let c = 0; c < 3; c++) { S[q + 20 + c] = paint[c]; S[q + 24 + c] = glass[c]; }
      S[q + 23] = k; S[q + 27] = alpha; S[q + 28] = kind; S[q + 29] = soft; S[q + 31] = defocus;
      depth[n] = far(bx, by, bz); order[n] = n; n++;
    }

    /* 수소 결합의 세기(0~1). H···받개의 거리와 꺾임에서 연속으로 구하므로 켜지고 꺼지는 문턱이 없다.
       받개가 산소보다 큰 염화 이온과 질소는 그만큼 먼 자리에서 같은 세기로 본다 */
    const LARGER = { water: 0, ammonia: 0.3, chloride: 0.4 };
    function strength(P, m, h, Q, o, kind, bond) {
      const d = dist(P, m + h, Q, o), r = d - LARGER[kind];
      if (r > 2.85) return 0;
      let c = 0; for (let j = 0; j < 3; j++) c += (P[m + h + j] - P[m + j]) * (Q[o + j] - P[m + h + j]);
      return ease(2.85 - r, 0, 0.98) * ease(c / (bond * d), 0.45, 0.98);
    }
    /* O–H 축과 받개 방향의 사이로 수소 표면을 벗어나고, 고립 전자쌍 쪽으로
       휘어 들어간다. 두 전자쌍의 경계에서는 방향이 갑자기 튀지 않게 섞는다. */
    const HOLD = { water: RAD.O, ammonia: RAD.N, chloride: RAD.Cl };
    // 결합을 하나씩 기록하고 같은 임시 벡터를 다음 결합에서 다시 쓴다.
    const [H,A,back,lone,aSide,bSide,mid,normal,land,leave]=Array.from({length:10},()=>[0,0,0]);
    function normalize(v){
      const d=hypot(v[0],v[1],v[2])||1;
      for(let c=0;c<3;c++)v[c]/=d;
    }
    function bridge(P, m, h, Q, o, kind, bond, s, alpha, ox, oy) {
      if (s * alpha < .025 || n >= MAX) return;
      const q = n * W, S = stage;
      for(let c=0;c<3;c++){
        const offset=c===0?ox:c===1?oy:0;
        H[c]=P[m+h+c]+offset;
        A[c]=Q[o+c]+offset;
      }
      const dist = hypot(H[0]-A[0],H[1]-A[1],H[2]-A[2]);
      for(let c=0;c<3;c++)lone[c]=back[c]=(H[c]-A[c])/dist;
      if (kind !== "chloride") {
        const a=aSide,b=bSide;
        for(let c=0;c<3;c++){
          a[c]=Q[o+3+c]-Q[o+c];
          b[c]=Q[o+6+c]-Q[o+c];
          mid[c]=a[c]+b[c];
        }
        if (kind === "water") {
          normal[0]=a[1]*b[2]-a[2]*b[1];
          normal[1]=a[2]*b[0]-a[0]*b[2];
          normal[2]=a[0]*b[1]-a[1]*b[0];
          normalize(mid); normalize(normal);
          const side=Math.tanh(4*dot(normal,back));
          for(let c=0;c<3;c++)lone[c]=-.57735*mid[c]+.81650*side*normal[c];
        } else {
          for(let c=0;c<3;c++)lone[c]=-(mid[c]+Q[o+9+c]-Q[o+c]);
          normalize(lone);
        }
      }
      for(let c=0;c<3;c++){
        land[c]=lerp(back[c],lone[c],.53);
        leave[c]=lerp(-back[c],(P[m+h+c]-P[m+c])/bond,.38);
      }
      normalize(land); normalize(leave);
      const r = HOLD[kind], handle = .32 * max(.15,dist-.82*RAD.H-.78*r);
      S.fill(0,q,q+W);
      for (let c=0; c<3; ++c) {
        S[q+c]    = H[c]+.82*RAD.H*leave[c];
        S[q+4+c]  = S[q+c]+handle*leave[c];
        S[q+12+c] = A[c]+.78*r*land[c];
        S[q+8+c]  = S[q+12+c]+handle*land[c];
        S[q+16+c] = (A[c]+H[c])*.5;
      }
      S[q+19] = .5*dist;
      S[q+23] = s;
      S[q+27] = alpha * ease(s,.018,.21);
      S[q+28] = 2;
      depth[n]=far(S[q+16],S[q+17],S[q+18]); order[n]=n; n++;
    }
    /* 온 액체의 그물. 짙기는 두 분자 가운데 옅은 쪽을 따르고, 칠한 분자에 닿은 다리는 배경보다 진하다 */
    // 하나의 수소가 여러 받개에 가까울 때와 받개에 빈자리가 없을 때
    // 경쟁하는 접촉을 가늘게 한다. 5장면에서 실제로 갈라지는 수소는 두 갈래를 보존한다.
    const offered = new Float64Array(3*MAX), runner = new Float64Array(3*MAX);
    const top = new Float64Array(MAX), second = new Float64Array(MAX), third = new Float64Array(MAX);
    const contacts = [], active=new Int32Array(MAX);
    function network(d, ox = 0, oy = 0, gain = 1, seen = d.seen, accent = null) {
      const { P, role, paint, M, bond, nh } = d;
      let count=0, size=0;
      // 이웃을 찾기 전에 아직 등장하지 않은 분자를 한 번만 거른다.
      for(let i=0;i<M;i++)if(seen[i]>=.04)active[size++]=i;
      offered.fill(0,0,nh*M); runner.fill(0,0,nh*M);
      top.fill(0,0,M); second.fill(0,0,M); third.fill(0,0,M);
      for (let u=0; u<size; u++) {
        const i=active[u];
        if (role[i]>=8) continue;
        const m = i*ST;
        for (let v=0; v<size; v++) {
          const j=active[v];
          if (i===j || role[j]===8) continue;
          const o=j*ST, dx=P[o]-P[m], dy=P[o+1]-P[m+1], dz=P[o+2]-P[m+2];
          if (dx*dx+dy*dy+dz*dz > 18.25) continue;
          const kind = role[j]===9 ? "chloride" : nh===3 ? "ammonia" : "water";
          for (let k=0; k<nh; k++) {
            const h=(k+1)*3, slot=i*nh+k;
            const s=strength(P,m,h,P,o,kind,bond)*(kind==="ammonia" ? .46 : 1);
            if (s<.035) continue;
            const fork=d===cov && i===J.donor && k===1 && (j===J.old||j===J.new);
            const score=s+.018*(3.4-dist(P,m+h,P,o));
            if (!fork) {
              if(score>offered[slot]) { runner[slot]=offered[slot]; offered[slot]=score; }
              else runner[slot]=max(runner[slot],score);
            }
            // 순서에 따른 깜빡임을 막으려고 양쪽의 후보를 먼저 모은다.
            const item=contacts[count] ??= {};
            item.i=i; item.j=j; item.h=h; item.slot=slot; item.kind=kind;
            item.s=s; item.fork=fork; item.score=score;
            count++;
          }
        }
      }
      for (let q=0; q<count; q++) {
        const { j,slot,score,fork }=contacts[q];
        if (!fork && score<=runner[slot]) continue;
        if (score>top[j]) { third[j]=second[j]; second[j]=top[j]; top[j]=score; }
        else if(score>second[j]) { third[j]=second[j]; second[j]=score; }
        else third[j]=max(third[j],score);
      }
      for(let q=0; q<count; q++) {
        const { i,j,h,slot,kind,s,fork,score }=contacts[q];
        const limit=kind==="chloride" ? 0 : nh===3 ? second[j] : third[j];
        const rival=max(runner[slot],limit);
        const share=fork || !rival ? 1 : ease(score-rival,0,.058);
        const level=accent ? accent(i,j,h) : lerp(.32,1,max(paint[i],paint[j]));
        bridge(P,i*ST,h,P,j*ST,kind,bond,s*share,min(seen[i],seen[j])*gain*level,ox,oy);
      }
    }

    /* 멈춘 채 막대를 움직이면(dt = 0) 곧바로 목표값으로 간다 */
    const near = (cur, to, dt, tau) => (ctx.still || !began || !dt || !tau ? to : cur + (to - cur) * (1 - exp(-dt / tau)));
    const panel = ctx.canvas.parentElement.querySelector(".panel");
    // 그래프를 그리기 전에는 빈 반투명 상자도 보이지 않게 한다.
    function showPanel(at,t) {
      if(!panel)return;
      const hidden=at===DIFFUSION && t<7.5 || at===COLLECTIVE && t<.82;
      const opacity=hidden?"0":"";
      if(panel.style.opacity!==opacity)panel.style.opacity=opacity;
      const visibility=hidden?"hidden":"";
      if(panel.style.visibility!==visibility)panel.style.visibility=visibility;
    }

    /* 나란히 놓는 두 그림. 좁고 높은 화면에서는 위아래로 놓는다 */
    const SPAN = { liquids: [13, 12.8], spread: [12, 12.9], model: [13.46, 10.55], far: [12.48, 11.68] };
    const half = [6, 0], outgoing = [6, 0];
    function pair([w, h]) {
      const r = ctx.room, tall = r.h > (ctx.small ? .85 : .93) * r.w;
      if (w===SPAN.spread[0] && h===SPAN.spread[1]) return { s:min(r.w/(3*w),r.h/h),x:w,y:0 };
      if (!ctx.small && ctx.texts?.length && w!==SPAN.model[0]) {
        const s=min(r.w/(2*w),r.h/h);
        return {s,x:max(w/2,r.w*.198/s),y:0};
      }
      return tall ? { s: min(r.w / w, r.h / (2 * h)), x: 0, y: h / 2 } : { s: min(r.w / (2 * w), r.h / h), x: w / 2, y: 0 };
    }
    const place = (side) => [side * half[0], -side * half[1]];
    /* 한쪽 그림의 분자가 다른 쪽으로 넘어가지 않게 가운데에서 옅게 한다 */
    const inside = (side, x, y) => (half[1] > half[0] ? ease(half[1] - side * y, -0.2, 1.6) : ease(half[0] + side * x, -0.2, 1.6));

    /* 장면마다 쓰는 그림의 짙기 */
    const vis = { cover: 0, liquids: 1, salts: 0, far: 0 }, clock = { liquids: 0, far: 0 };
    let span = SPAN.liquids, leaving=0;

    // 표지에서 보이는 물 다섯 분자는 첫 장면 내내 같은 물이다.
    let openingShot=true;
    const pullBack=t=>ctx.still || !openingShot ? 1 : ease(t,1.13,3.33);
    /* ── 1. 아르곤과 물 ── */
    const spinP = new Float32Array(argon.M * ST);
    function liquids(a, centers = half) {
      const t = clock.liquids, pull=pullBack(t), phi = 0.42 * sin(0.42 * (t - 3.2));
      function turn(yaw,pitch){
        const cy=cos(yaw),sy=sin(yaw),cp=cos(pitch),sp=sin(pitch);
        return ([x,y,z],out=[0,0,0])=>{
          const u=cy*x+sy*z, v=cy*z-sy*x;
          out[0]=u; out[1]=cp*y-sp*v; out[2]=sp*y+cp*v;
          return out;
        };
      }
      /* 아르곤: 이웃 열둘이 차례로 둘러싼다 */
      const spin = turn(.60 * phi, .065); let ox=-centers[0], oy=centers[1], first=0;
      pose(argon, (t * 0.9) % 13);
      for (let m = 0; m < argon.M; m++) {
        const q=m*ST, role=argon.role[m];
        if(!role)continue;
        const p=spin([argon.P[q],argon.P[q+1],argon.P[q+2]]);
        for (let c = 0; c < 3; c++) spinP[q + c] = p[c];
        const grow = role === 2 ? ease(t, 2.32, 3.18) : ease(t, 2.92 + 0.19 * first, 3.65 + 0.19 * first++);
        const seen = a*grow*inside(-1,p[0],p[1]);
        const ar = role===2 ? [.32,.427,.502] : [.64,.745,.804];
        put(spinP,q,0,RAD.Ar*lerp(.68,1,grow),ar,1,GLASS,seen,.01,0,ox,oy);
      }
      // 첫 장면의 8.975초 자세에서 표지를 찍었다. 정지해 있던
      // 물은 서서히 움직이고, 바깥의 맑은 물로 그물이 더 뻗는다.
      const time=8.975+Math.max(0,t-1.10)*ease(t,1.10,1.92)*.72;
      // 세로 표지의 양옆이 먼저 시야에 들어오고 나서 물을 옆으로 옮긴다.
      // 짧은 영어 화면에서는 휴대전화도 좌우로 나뉜다.
      const drift=ctx.small && centers[0]>centers[1]?pull*ease(pull,.31,.79):pull;
      ox=centers[0]*drift; oy=-centers[1]*drift;
      ice.move(time,turn(.02+.1092*sin(.42*(time-3.2)),-.035));
      for (let m = 0; m < ice.M; m++) {
        const q = m * ST, e = ice.depth[m], z = ice.P[q + 2], r = hypot(ice.P[q], ice.P[q + 1]);
        const grow = e <= 1 ? 1 : ease(t,3.19+1.14*e,4.85+1.11*e)
          * ease(r,6.73,5.63)*ease(z,3.86,3.14)*(z>.8?ease(r,2.78,3.84):1)*ease(z,-5.88,-4.4);
        ice.seen[m] = a * grow * inside(1, ice.P[q], ice.P[q + 1]); ice.paint[m] = e < 2 ? 1 : 0;
        put(ice.P, q, 2, RAD.O, PAINT.O, ice.paint[m], GLASS, ice.seen[m], e > 1 ? .092 : 0, 0, ox, oy,.32);
      }
      network(ice, ox, oy, 1, ice.seen, (i,j) => (i===0 || j===0) ? 1.13 : min(i,j)<5 ? .65 : .25);
      return ease(t, 1.7, 2.3);
    }

    /* 3. 가운데 순수한 물을 기준으로 같은 시각의 퍼짐을 본다.
       확대할 때는 두 산소 사이의 거리 r을 표시한다. */
    const salt = { mode: DIFFUSION, t: 0 };
    const origin = [0,0,0];
    const pairO = waters(2), tagged=waters(4);
    const diffusionRadii=[3.13,3.87,4.34];
    // 네 물을 표시하고 같은 시간이 지난 뒤 처음 자리에서 얼마나 떨어져 있는지를 비교한다.
    const tracks=diffusionRadii.map(spreadRoutes);
    const compare = t => ease(t,6.18,8.58);
    const threeX = (i,t=salt.t) => [(i-1)*lerp(SPAN.spread[0],4.18,compare(t)),0];
    const mixture=waters(4+Math.max(k.M,cov.M));
    function pool(d,t,ox,oy,a,weight,tracked=null) {
      pose(d,t/d.dt);
      if(tracked){
        mixture.M=tracked.M;
        mixture.P.set(tracked.P);
        mixture.seen.fill(a,0,mixture.M);
        mixture.paint.fill(1,0,mixture.M);
      }
      for (let m=0; m<d.M; ++m) {
        const q=m*ST, x=d.P[q],y=d.P[q+1],z=d.P[q+2],r=hypot(x,y);
        d.seen[m]=0;
        if (d.role[m]>=8 || r>8.4 || abs(z)>6.8) continue;
        //  화면에 보이는 띠를 넘어가는 동안에만 잠깐 사라진다.
        const v=a*ease(weight(x,y,z,r,m)*ease(abs(z),5,3.68),.4,.74);
        if(v<.015)continue;
        d.paint[m]=0;
        d.seen[m]=v;
        if(tracked){
          // 화면에서는 이웃과 겹쳐도 산소끼리 같은 공간을 차지하지 않는다.
          // 움직이는 물 근처의 이웃은 수소 두 개와 함께 깊이 방향으로만 옮긴다.
          let dz=0;
          for(let i=0;i<tracked.M*ST;i+=ST){
            const lateral=(x-tracked.P[i])**2+(y-tracked.P[i+1])**2;
            // 접촉 직전부터 밀려나기 시작한다. 원의 가장자리에서
            // 깊이와 속도가 갑자기 달라지지 않게 제곱근의 끝을 둥글린다.
            if(lateral<3.33**2){
              const gap=2.67**2-lateral;
              const clearance=sqrt(.5*(gap+sqrt(gap*gap+.17)));
              dz=min(dz,(tracked.P[i+2]-clearance-z)*ease(lateral,3.33**2,2.67**2));
            }
          }
          for(let j=2;j<9;j+=3)d.P[q+j]+=dz;
          const index=mixture.M++;
          mixture.P.set(d.P.subarray(q,q+ST),index*ST);
          mixture.seen[index]=v;
          mixture.paint[index]=0;
        }
        put(d.P,q,2,RAD.O,PAINT.O,0,GLASS,v,.08+.03*ease(abs(d.P[q+2]),1,5),0,ox,oy,.12);
      }
      // 표시한 분자와 지나치는 이웃의 결합도 다른 장면과 같은 거리와 각도로 고른다.
      if(tracked)network(mixture,ox,oy,.86,mixture.seen,
        (i,j)=>i<tracked.M || j<tracked.M ? .69 : .26);
      else network(d,ox,oy,.88);
    }
    function diffusion(t,a) {
      const age=clamp((t-.78)/5.39);
      const detail=compare(t);
      if(t<6.69)measureGroup.diffusivity(t,a*ease(t,1.03,2.17)*(1-ease(t,6.04,6.69)),gaugePoint,cam.s,age);
      for (let i=0; i<3; ++i) {
        const [ox,oy]=threeX(i,t), phase=.48*t+i*1.23;
        const strength=i===1 ? 1-ease(t,5.97,7.13) : 1;
        if(strength<.001)continue;

        const d=[na,cov,k][i];
        const positions=tracks[i].map(route=>route(age));
        pool(d, i===1 ? 1+.09*t : 2+.16*t,ox,oy,a,(x,y,z,r) =>
          strength*.90*ease(r,7.78,4.91)*lerp(ease(z,-1.39,-2.56),ease(r,3.45,5.05),detail)*
          ease(y,-5.87,-4.41)*ease(abs(x),lerp(6.39,4.30,detail),lerp(5.04,3.12,detail))*ease(y,5.7,3.8));
        const tracking=a*strength*(1-ease(t,6.06,7.14));
        for(let j=0;j<4;j++){
          const pos=positions[j], turn=.94*t+.77*j;
          water(tagged,j,pos,[cos(turn),sin(turn),.36],[.32,-.4,1]);
          put(tagged.P,j*ST,2,RAD.O,PAINT.O,1,GLASS,tracking,0,0,ox,oy);
        }
        const dx=.11*sin(phase),dy=.10*cos(phase);
        const split=1.39+dx*.43, tilt=.105*sin(phase);
        const p=[-split,-.36-tilt,.58], q=[split,-.36+tilt,.52+dy];
        water(pairO,0,p,plus(q,p,-1),[-.4,-1,.42],true);
        water(pairO,1,q,[.9,.3,-.38],[-.3,1,.19]);
        for(let j=0;j<2;j++){
          pairO.seen[j] = a*strength*ease(t,6.52,7.78);
          pairO.paint[j] = .88+.12*detail;
          put(pairO.P,j*ST,2,RAD.O,PAINT.O,pairO.paint[j],GLASS,pairO.seen[j],0,0,ox,oy);
        }
        network(pairO,ox,oy);
      }
    }

    /* 4. 3장면에서 보던 네 분자의 퍼짐과 D를 두 역장 안에서 각각 비교한다.
       기준인 순수한 물은 같은 배율로 맞추되 경로는 서로 독립적이다. */
    const modelsTracks=[3.87,2.84,3.87,4.74].map((r,j)=>spreadRoutes(r,j+3));
    function models(t,a){
      const u=clamp((t-.94)/13.68);
      const {row,width,stack,pair,center}=modelLayout(ctx);
      const labelSize=clamp(ctx.W*.0165,17,24);
      const opacity=a*ease(t,.14,1.18), r=ctx.room;
      const rule=ctx.dark?"#94AAB5":"#8197A1", ink=ctx.dark?"#DEECF0":"#345164";
      for(const model of [0,1]){
        const cx=r.x+width*(stack?.5:model+.5);
        const top=r.y+(stack?row*model:0);
        const cy=top+row*center;
        const ox=(cx-ctx.W*.5-cam.ox)/cam.s, oy=(ctx.H*.5+cam.oy-cy)/cam.s;
        measureGroup.label("model"+model,model?"MLFF":"Classical force field",cx,
          top+(stack?9:row*.051),labelSize*1.06,opacity);
        const base=top+row*(stack?.9:.865);
        const show=a*ease(t,8.7,10.43);
        const rad=ctx.small?1.53:2.76;
        const line=(c,x,y,X,Y,th)=>lens.marks.rod(c,gaugePoint(x,y,0),gaugePoint(X,Y,0),th/cam.s,show);
        if(show>.015){
          line(rule,cx-pair*1.55,base,cx+pair*1.55,base,.54*rad);
          measureGroup.label("modelD"+model,math(it("D")),cx,base-labelSize*.81,labelSize,show);
        }
        for(const salt of [0,1]){
          const index=model*2+salt, dx=pair*(salt?1:-1);
          const x0=ox+dx/cam.s;
          const routes=modelsTracks[index];
          const d=salt?k:cov;
          const phase=index*1.63;
          // 위아래로 놓을 때는 이름을 각 무리의 바깥쪽 옆에 붙이고, 비운 높이를 분자에 준다.
          measureGroup.label("ref"+index,salt?"KCl":"H₂O",cx+dx+(stack?(salt?1:-1)*(6.4*cam.s+22):0),stack?cy:top+row*.161,labelSize,opacity,salt?"k":"w");
          for(let j=0;j<4;j++){
            const route=routes[j],p=route(u);
            const turn=.47*t+phase+2.21*j+.52*sin(t*1.54+phase+j);
            water(tagged,j,p,[cos(turn),sin(turn),.38*sin(phase+j+.76*t)],[.21,.17,1]);
            put(tagged.P,j*ST,2,RAD.O,PAINT.O,1,GLASS,a,0,0,x0,oy);
          }
          pool(d,.46+.153*t+.37*index,x0,oy,a,(x,y,z,r)=>
            .96*ease(r,7.65,5.1)*ease(abs(x),6.48,5.18)*ease(abs(y+.32),6.37,4.82)*
            ease(z,-.24,-1.98),tagged);
          if(show>.015){
            const y=base+(salt ? (model?-1:1)*.055*row*ease(t,9.37,14.62):0);
            if(salt)line(ink,cx+dx,base,cx+dx,y,.69*rad);
            lens.marks.bead(ink,gaugePoint(cx+dx,y,.03),rad*2.64/cam.s,show);
          }
        }
      }
    }

    const cooperative=groupAnimation(ctx,measureGroup,{
      waters,water,plus,put,network,RAD,PAINT,GLASS,ST,ease,point:gaugePoint
    });
    function gaugePoint(x,y,z){
        const d=ctx.H/(2*TAN*cam.s), height=4.8+z;
        return [(x-ctx.W*.5)*(1-height/d)/cam.s+eye[0],(ctx.H*.5-y)*(1-height/d)/cam.s+eye[1],height];
    }

    function salts(s,a) {
      if([DIFFUSION,MODELS,BALANCE].includes(s.at)) {
        salt.t=s.t; salt.mode=s.at;
      }
      if(salt.mode===DIFFUSION) diffusion(salt.t,a);
      if(salt.mode===MODELS) models(salt.t,a);
      if(salt.mode===BALANCE) cooperative(salt.t,a,false,carry);
    }

    /* 5. 물 무리를 좇다가 수소 하나가 두 산소에 함께 걸리는 구간을 늘린다.
       이웃과의 상대 위치는 같은 시각의 좌표에서 가져온다. */
    const { donor, old, new: next } = J;
    const exchange = new Set([donor, old, next]);
    // 같은 다섯 물을 따라간다. 13번 물이 0번에서 옆의 물로 돌아서도
    // 2번과 앞선 받개까지 한 그물 안에 있다. 나머지 세 이웃은 접사 때 드러난다.
    const cohort = new Set([donor, old, 0, 2, J.keep]);
    const hydrogen = frame => {
      const P = [0,0,0];
      oxygen(cov,donor,frame,P);
      const i = floor(frame), j = 3 * (i*cov.M+donor);
      return P.map((x,c) => x+cov.bond*lerp(cov.H[1][j+c],cov.H[1][j+c+3*cov.M],frame-i));
    };
    const through = arcLength(60,72,hydrogen);
    const advance = timing([[0,10],[2.6,16],[5,34],[8,52],[10,60],[12,64.4],[15,66.13],[17.6,67.7],[20,72]]);
    let f = 70, fast = 0, slow = 0, groupTime = 0, stepBack = 0, motionTime = 0;
    function focus(s) {
      if (s.at === 0) { fast=slow=stepBack=0; return; }
      if (s.at !== COLLECTIVE) return;
      // 손잡이를 잡은 시각부터 동작, 초점, 시간 표시를 함께 늦추거나 앞당긴다.
      // 일시 정지 중에는 속도를 바꿔도 분자의 위치가 달라지지 않는다.
      if(!s.touched)motionTime=s.t;
      else if(s.dt)motionTime=(motionTime+s.dt*(s.value??1))%29;
      const time=motionTime;
      groupTime=time-20.68;
      stepBack=ease(time,19.06,21.21);
      fast=.36*(1-ease(time,1.4,3.9));
      slow=ease(time,7.1,10.8);
      const frame=advance(time);
      f = frame<60 ? frame : lerp(frame,through((frame-60)/12),.22*ease(frame,60,63));
    }
    const members=[donor,next,2,old,0,109,J.keep];
    const closeGroup=[...members,105];
    function playback(s,a) {
      if(stepBack===1)return cooperative(groupTime,a,true);
      if(a<.01)return;
      const P=cov.P;
      pose(cov,f);
      if(stepBack>0)return cooperative(groupTime,a,true,null,{P,u:stepBack,members});
      // 짧은 구간에서 무리 전체의 변위를 키운다. 산소와 두 수소, 접촉하는
      // 이웃을 함께 옮겨 내부의 거리, 회전, 결합이 교체되는 순간을 보존한다.
      const dx=-1.38+2.76*ease(motionTime,1.05,4.73)-1.38*ease(motionTime,5.17,9.42);
      const dy=-.93+.86*ease(motionTime,1.25,3.62)+.48*ease(motionTime,4.49,6.75)-.41*ease(motionTime,7,10);
      cov.seen.fill(0);
      for(const m of closeGroup){
        const q=m*ST, core=exchange.has(m), selected=cohort.has(m);
        const visible=selected ? a : a*ease(slow,.065,.72);
        const blur=core?0:slow*(.52+.47*ease(abs(P[q+2]-cam.z),.81,3.4));
        cov.paint[m]=1;
        cov.seen[m]=visible;
        put(P,q,2,RAD.O,PAINT.O,1,GLASS,visible,0,0,dx,dy,1,blur);
      }
      network(cov,dx,dy,1,cov.seen,(i,j,h)=>{
        const main=i===donor && h===6 && (j===old||j===next);
        if (main) return 1.2;
        const side = exchange.has(i)&&exchange.has(j);
        const together=cohort.has(i)&&cohort.has(j);
        return lerp(together?1.12:0,side ? .08 : .74,slow);
      });
    }

    /* 2. 암모니아의 반전이 가라앉은 뒤, 물 두 쌍이 연달아 길을 연다. */
    const ammonia = { ...waters(7), nh: 3, bond: 1.012 };
    function umbrella(m,p,axis,angle,height) {
      const up=unit(axis), base=abs(up[0])>.8 ? [0,0,1] : [1,0,0];
      const ex=unit(plus(base,up,-dot(up,base)));
      const ez=[up[1]*ex[2]-up[2]*ex[1],up[2]*ex[0]-up[0]*ex[2],up[0]*ex[1]-up[1]*ex[0]];
      const q=m*ST, P=ammonia.P;
      P.set(p,q);
      for (let j=0;j<3;j++){
        const u=angle+j*2*PI/3;
        for (const c of xyz) P[q+3*j+c+3]=p[c]+ammonia.bond*(height*up[c]+
          sqrt(1-height*height)*(cos(u)*ex[c]+sin(u)*ez[c]));
      }
    }
    function inversion(t,a,[ox,oy]=place(-1)) {
      const flip=ease(t,1.70,3.58);
      const height=.38*(2*flip-1), settle=ease(t,4.35,6.7);
      // 첫 이웃의 밀도가 반전 전에 낮아지고 반전 때 이미 최저점에 가깝다.
      const release=ease(t,1.46,2.59)*(1-ease(t,2.79,4.66));
      const axis=[.035,.985,.17];
      // 뒤집히기 전에는 오른쪽 아래, 뒤집힌 뒤에는 왼쪽 위 이웃을 향한다.
      // 두 수소가 질소 뒤에 숨지 않게 하되 결합은 실제 거리와 방향으로 정한다.
      const before=ease(t,.25,.89)*(1-ease(t,1.48,2.43));
      const after=ease(t,2.98,3.93)*(1-ease(t,4.87,5.56));
      const angle=.15+.07*sin(t*.73)-.64*before+.37*after;
      umbrella(0,[0,-height,0],axis,angle,height);
      for(let j=0;j<6;j++){
        const theta=PI*(.5+j/3)+.04*sin(j*3+.7*t);

        const z=[.36,-1.37,.68,-.33,1.04,-1.42][j];
        const contact=j===4 ? before : j===1 ? after : 0;
        const r=3.29+(.91+.14*cos(j*1.83))*release+.055*sin(t*.8+j)-.08*contact+.24*settle;
        const p=[r*cos(theta),r*sin(theta),z];
        const up=unit([cos(theta+.76),sin(theta+.76),.14+.63*sin(j*2.16+.44*t)]);
        // 아래쪽의 이웃 두 분자 사이에도 약한 수소 결합이 있다.
        if(j===3){
          const d=unit([-.91,.49,.33]);
          const side=unit(plus([0,0,-1],d,d[2]));
          const axis=unit(plus(d,side,Math.sqrt(1-.38**2)/.38));
          const u=unit(plus(d,axis,-dot(axis,d)));
          const basis=unit(plus([1,0,0],axis,-axis[0]));
          const v=[axis[1]*basis[2]-axis[2]*basis[1],axis[2]*basis[0]-axis[0]*basis[2],axis[0]*basis[1]-axis[1]*basis[0]];
          umbrella(j+1,p,axis,Math.atan2(dot(u,v),dot(u,basis))+.54*release+.61*settle,.38);
        }else umbrella(j+1,p,up,j*2.39+.13*sin(.8*t+j),.38);
      }
      for(let m=0;m<7;m++){
        const z=ammonia.P[m*ST+2];
        const blur=m===0 ? .56*settle : .36+.29*abs(z)+.31*settle;
        ammonia.seen[m]=a;
        ammonia.paint[m]=1;
        put(ammonia.P,m*ST,3,RAD.N,PAINT.N,1,GLASS,a,0,0,ox,oy,1,blur);
      }
      network(ammonia,ox,oy,1,ammonia.seen,(i,j)=>i*j===0 ? 1.13 : .89-.53*settle);
    }
    const aquo=waters(8);
    const approach=pathThrough([[-6.08,.36,1.32],[-5.52,.10,.78],[-4.52,-.28,-.33],
      [-3.61,-.41,-1.05],[-2.43,-.16,-1.19],[-1.61,0,-1.03]]);
    function gate(t,a,[X,Y]=place(1)){
      const ox=X+1.81,oy=Y, P=aquo.P;
      const first=ease(t,5.95,7.94),second=ease(t,7.94,10.15),coming=ease(t,10.15,14.3);
      const lit=ease(t,5.02,6.38),follow=ease(t,8.95,10.25);
      const yaw=.735+.044*sin(t*.65),axis=[cos(yaw),0,sin(yaw)];
      const turn=[-sin(yaw),0,cos(yaw)],root=[0,1,0];
      // 5개에서 시작해 마지막에는 서로 직교하는 세 축에 두 개씩 놓인다.
      for(let i=0;i<2;i++){
        const sign=i?1:-1;
        const theta=lerp(.63,.94,first)-(.94-PI/4)*coming;
        const one=plus(plus(origin,turn,1.91*cos(theta)),root,sign*1.91*sin(theta));
        const aim=unit([-1,sign*(.16-.16*first+.52*second),.08]);
        const two=plus(one,aim,2.82+.064*sin(t+i));
        water(aquo,i,one,aim,[0,sign*.9,.56],true);
        if(i) water(aquo,3,two,[-.9,-.46+.81*second,-.11],[.16,.66,-.8],true);
        else water(aquo,2,two,[-.91,.72-.90*second,.08],[.12,-.79,.71],true);
        const opposite=plus(plus(origin,turn,-1.91*Math.SQRT1_2),root,-sign*1.91*Math.SQRT1_2);
        water(aquo,4+i,opposite,opposite,[.93,-sign*.36,.57]);
      }
      water(aquo,6,plus(origin,axis,1.91),axis,[.4,1,.3]);
      const offset=plus(plus(origin,axis,-1.91),approach(1),-1);
      const along=u=>plus(approach(u),offset,ease(u,.67,1));
      const incoming=along(coming);
      water(aquo,7,incoming,incoming,[0,.85,.62]);
      put(origin,0,0,RAD.Al,PAINT.Al,1,GLASS,a,0,0,ox,oy);
      for(let m=0;m<8;m++){
        const focus=m<2 ? lit*(1-.37*follow) : m<4 ? ease(t,7.6,8.74)*(1-.72*ease(t,10.45,13)) :
          m===7 ? ease(t,7.12,8.83) : .69*lit;
        const blur=(1-focus)*(.63+.22*abs(P[m*ST+2]));
        aquo.paint[m]=1;
        aquo.seen[m]=a;
        put(P,m*ST,2,RAD.O,PAINT.O,1,GLASS,a,0,0,ox,oy,1,blur);
      }
      network(aquo,ox,oy,1,aquo.seen,(i,j)=>i<2&&j===i+2 ? .55+.55*lit : (i===2||i===3)&&j===7 ? .53+.48*lit : .51);
    }
    function reachOut(a){
      inversion(clock.far,a);
      gate(clock.far,a);
    }

    // 5장에서 본 물을 한 번만 그리면서 6장의 가운데로 옮긴다.
    let lastRoom=null, carry=null, interrupted=false;
    /* ── 시선 ── */
    function goal(s) {
      const { at, t } = s, { W: w, H: h, small, room: r } = ctx, cx = r.x + r.w / 2 - w / 2, cy = r.y + r.h / 2 - h / 2, sway = sin(motionTime * 0.45);
      const c = { x: 0, y: 0, z: 0, ox: cx, oy: cy, yaw: 0, pitch: 0 };
      if(at===MODELS)return {...c,s:modelLayout(ctx).scale};
      if(at===BALANCE){
        const framing=layout(ctx,false,carry);
        return {...c,s:framing.scale,ox:framing.xMid-w/2,oy:framing.midY-h/2};
      }
      if (at === COLLECTIVE) {
        const wide=small ? min(r.w/15.2,r.h/9.6) : min(r.w/11.2,r.h/9.6);
        const close=small ? min(r.w/10.22,r.h/9.33) : min(r.w/10.6,r.h/10.5);
        const z=1-stepBack, framing=layout(ctx,true);
        // 오른쪽 두 물이 앞뒤로 포개지기 전에 위에서 내려다본다.
        const yaw=.045+.36*ease(motionTime,2.41,6.75)+.03*sway;
        const pitch=.03+.295*ease(motionTime,2.22,4.28);
        return {...c,ox:lerp(cx,framing.xMid-w/2,stepBack),
          x:z*lerp(small?-.1:-.7,FORK.x,slow),y:z*lerp(.56,FORK.y,slow),z:z*FORK.z*slow,
          s:exp(lerp(log(framing.scale),lerp(log(wide),log(close),slow),z)),
          yaw:z*lerp(yaw,FORK.yaw+.021*sway,slow),pitch:z*lerp(pitch,FORK.pitch,slow)};
      }
      const q = pair(span); c.s = q.s;
      // 세로 화면에서 반전을 조금 가까이 보고 물이 벌어지기 전에 원래 구도로 돌아간다.
      if(at===NETWORK && !small)c.oy-=r.h*.024;
      if (at===NETWORK && small && q.y) {
        const close=min(1.14*q.s,(r.y+r.h/2-6)/(q.y+5.2));
        c.s=lerp(max(q.s,close),q.s,ease(t,4.35,5.95));
      }
      if (at === DIFFUSION) {
        const detail=compare(t);
        c.s=lerp(min(q.s,r.h/16.1),min(r.w/16.8,r.h/8.4),detail);
        c.oy-=r.h*(small?.106:.133)*(1-detail);
      }
      if (at === 0) {
        const x=pullBack(t);
        c.s=exp(lerp(log(max(w,1.6*h)/14.2),log(q.s),x));
        c.ox=cx*x;c.oy=cy*x;
      }
      return c;
    }
    // 휴대전화는 글상자가 없으므로 예전처럼 글과 그래프 뒤에서만 흐리게 한다.
    let chapter=0;
    let veilFrom=0,veilTo=0,veil=0;
    function measure() {
      ctx.room=stageCtx.room;
      if(!ctx.small){
        if(chapter===COLLECTIVE)ctx.speedWidth=panel?.offsetWidth||0;
        veilFrom=veilTo=veil=0;
        return;
      }
      const el=ctx.canvas.parentElement,graph=el.querySelector(".panel.on");
      veilTo=graph ? graph.getBoundingClientRect().top-el.getBoundingClientRect().top
        : ctx.texts[chapter].y;
    }

    /* 그림의 이름 뒤에 놓인 분자를 옅게 한다 */
    function clearing(sx, sy, w, h, opacity) {
      for (let q = 0, i = 0; i < n; i++, q += W) {
        const [ax, ay, scale] = screen(stage[q + 16], stage[q + 17], stage[q + 18]);
        stage[q + 27] *= lerp(1, ease(hypot(max(0, abs(ax - sx) - w), max(0, abs(ay - sy) - h)) - scale * stage[q + 19], -0.6 * scale, 0.4 * scale), opacity);
      }
    }
    function overlay(s) {
      const { at,t }=s, r=ctx.room, tall=half[1]>half[0], body=clamp(ctx.W*.0165,18,25);
      const show=heads.map(()=>0);
      if(at===0)show[5]=show[6]=vis.liquids*ease(t,2.86,3.52);
      if(at===DIFFUSION){show[0]=show[1]=vis.salts*ease(t,.48,1.25);show[2]=show[0]*(1-ease(t,5.97,7.13));}
      if(at===NETWORK)show[3]=show[4]=vis.far*ease(t,.46,1.02);
      const side=[-1,1,0,1,-1,1,-1];
      heads.forEach((e,i)=>{
        e.style.opacity=show[i];
        if(show[i]<.01)return;
        const [x,y]=at===DIFFUSION?threeX(side[i]+1):place(side[i]);
        const [sx,sy,sc]=screen(x,y,0);
        const lift=(at===NETWORK?5.51:at===DIFFUSION?lerp(6.1,3.58,compare(t)):6.28)*sc;
        e.style.fontSize=body+"px";
        // 위아래로 놓인 그림에서는 이름을 그 무리의 오른쪽 어깨에 붙인다.
        const beside=tall && [0,0,0,5.1,4.9,3.7,5.7][i]*sc;
        const X=tall ? sx+beside : at===NETWORK?sx+(i===3?1.81:-4.24)*sc:sx;
        const Y=tall ? max(r.y+body*.5,sy-.55*beside) : max(ctx.small?body*.61:body*.68+7,sy-lift);
        const wide=body*.31*e.textContent.length;
        if(at===DIFFUSION || at===0)clearing(tall?X+wide:X,Y,wide,body*.48,show[i]*.85);
        e.style.transform="translate("+X+"px,"+Y+"px) translate("+(tall?0:-50)+"%,-50%)";
      });
      if(at!==DIFFUSION)return;
      for(const j of [0,2]){
        const v=ease(t,7.4,8.5);
        if(!v)continue;
        const [ox]=threeX(j), z=.58, y=1.18;
        const [x,sy,sc]=screen(ox,y,z);
        const width=1.39+.0473*sin(.48*t+j*1.23);
        const ink=ctx.dark?"#E6FBFF":"#293F4A";
        const a=[ox-width,y,z], b=[ox+width,y,z];
        lens.marks.rod(ink,a,b,max(.026,1.23/sc),v);
        for(const p of [a,b])lens.marks.rod(ink,p,plus(p,[0,-.18,0]),max(.026,1.23/sc),v);
        measureGroup.label("distance"+j,math(it("r")),x,sy-body*.75,body,v);
      }
    }

    let lastChart = "", snap = false;
    function charts({ at, t }) {
      if (at !== DIFFUSION) return;
      // 축과 곡선을 먼저 그려 두고 showPanel에서 바탕과 함께 드러낸다.
      // 점이나 이름표가 바뀔 때만 SVG를 다시 그린다.
      const u = ease(t,7.25,11), done=u>.98, last=floor((u+.004)*120);
      const key=u<.01 ? -1 : last+(done?121:0);
      if(key===lastChart)return;
      lastChart=key;
      const line = (size, late) => Array.from({length:last+1},(_,i)=>[i/120, .57+1.55*size*shift(i/120-late)]);
      const c=ctx.colors, w={ d: [[0,.57],[1,.57]], color: c.w, width: 2.6, name: math(name("H₂O")), at: [1, .64] };
      ctx.chart.draw({ own: true, x: math(it("r")), y: math(name("Δ"), it("g"), arg("r")), lines: u < 0.01 ? [w] : [w, { d: line(1,0), color: c.na, width: 3.8, name: done && math(name("NaCl")), at: [0.46, 0.98] }, { d: line(.76,.008), color: c.k, width: 3.8, name: done && math(name("KCl")), at: [0.70, 0.98] }] });
    }

    function drawLayer(key, s, opacity) {
      // 두 칸의 중심을 유지하다가 앞의 물질이 사라진 자리에서 다음 비교를 시작한다.
      const network=s.at===NETWORK && s.prev===0 && !ctx.still;
      const spread=s.at===DIFFUSION && s.prev===NETWORK && !ctx.still;
      if (key==="liquids") {
        if(network) liquids(leaving*(1-ease(s.t,0,ctx.small?.56:.82)),outgoing);
        else liquids(opacity);
      } else if (key==="salts") {
        const retreat=s.at===COLLECTIVE && s.prev===MODELS;
        salts(s,opacity*(spread ? ease(s.t,ctx.small?.28:.51,.94) : retreat ? 1-ease(s.t,.09,.58) : 1));
      } else if (key==="cover") {
        playback(s,opacity);
      } else if(spread) {
        // 그래프 자리만큼 화면이 낮아져도 질소와 이온은 옮기지 않고 그 주변에서 물러난다.
        const zoom=from.s/cam.s, dy=(cam.oy-from.oy)/cam.s;
        const x=outgoing[0]*zoom, y=outgoing[1]*zoom;
        const a=leaving*(1-ease(s.t,0,.85));
        inversion(clock.far,a,[-x,y+dy]);
        gate(clock.far,a,[x+1.81*(zoom-1),-y+dy]);
      } else reachOut(opacity*(network ? ease(s.t,.16,.93) : 1));
    }

    function frame(s) {
      const { at, t, dt } = s; if (!began || (!dt && !t)) snap = true;
      ctx.room=drawingRoom(stageCtx,at,t,ease);
      showPanel(at,t);
      if(!at)openingShot=s.total<12.01;
      if(at===COLLECTIVE)lastRoom=ctx.room;
      if(interrupted && !t && !dt)interrupted=false;
      if(carry){
        if(t>=2.7 || (t===0 && dt===0))carry=null;
        else carry.progress=ease(t,0,2.15);
      }
      const layer = at === 0 ? "liquids" : at === COLLECTIVE ? "cover" : at === NETWORK ? "far" : "salts";
      for (const key in vis) {
        const value=near(vis[key],key===layer ? 1 : 0,dt,.24);
        vis[key]=value>.999 ? 1 : value;
      }
      if (at === 0) clock.liquids = t; if (at === NETWORK) clock.far = t;
      if (at !== COLLECTIVE) span = at === 0 ? SPAN.liquids : at === NETWORK ? SPAN.far : at===MODELS ? SPAN.model : SPAN.spread;
      const p = pair(span); half[0] = near(half[0], p.x, dt, 0.3); half[1] = near(half[1], p.y, dt, 0.3);

      focus(s);
      const moveTime=at===DIFFUSION && s.prev===NETWORK ? (ctx.small?.94:.82) : 1.5;
      // 손잡이로 속도를 바꿔 접사 도중 다음 장에 이르면 기존 시선에서
      // 물을 거둔 뒤 정면에서 세 무리를 불러온다. 두 카메라의 좌표를 섞지 않는다.
      const x = interrupted ? Number(t>=.32) : ctx.still || snap ? 1 :
        ease(t,at===COLLECTIVE && s.prev===MODELS?.36:0,moveTime);
      const g=goal(s);
      for (const c in g) cam[c] = carry ? g[c] : c === "s" ? exp(lerp(log(from.s), log(g.s), x)) : lerp(from[c], g[c], x);
      // object-fit: cover가 자른 양과 원근을 가로세로비에 맞춰 보존한다.
      const gate=at===0?lerp(max(1,ctx.W/(1.6*ctx.H)),1,pullBack(t)):1;
      if(camera.zoom!==gate){camera.zoom=gate;camera.updateProjectionMatrix();}
      aim();
      if(ctx.small){
        const pr=renderer.getPixelRatio();
        veil=veilFrom?lerp(veilFrom,veilTo,x):veilTo;
        const radius=clamp(veil*.34,72,154);
        shared.uM0.value.set(ctx.W*.5*pr,(ctx.H-veil-radius)*pr,ctx.W*1.45*pr,radius*pr);
        shared.uMask.value=at===0 ? ease(pullBack(t),.68,1) : 1;
      }else shared.uMask.value=0;
      lens.field(s,pullBack(t),slow,stepBack,carry,ease);
      lens.clear(); measureGroup.clear();
      n = 0;
      // 사라지는 쪽을 먼저 모은다. 3장과 4장은 같은 층에서 두 그림이 바뀐다.
      if(interrupted){
        if(t<.32)playback(s,1-ease(t,0,.32));
      }else for(const key in vis)if(key!==layer && vis[key]>.01)drawLayer(key,s,vis[key]);
      const fade=at===MODELS && s.prev===DIFFUSION ? 1-s.mix : 0;
      if (fade>.005) diffusion(12,vis.salts*fade);
      const firstCurrent=n;
      drawLayer(layer,s,vis[layer]*(1-fade)*(interrupted?ease(t,.32,.78):1));
      overlay(s); charts(s);

      order.length = n;
      lens.draw(stage, order, depth, firstCurrent, at===NETWORK || (at===COLLECTIVE && stepBack<1),
        cam.s,at===COLLECTIVE?fast:0,at===COLLECTIVE?stepBack:0,at===0 && pullBack(t)===1);
      began = true; snap = x === 1;
    }
    return {
      frame,
      enter(at,prev) {
        chapter=at;
        if(at===COLLECTIVE)motionTime=0;
        carry=null;
        if(at===BALANCE && prev===COLLECTIVE && !ctx.still && lastRoom && groupTime>=6.9 && vis.cover>.97){
          carry={room:lastRoom,progress:0};
          vis.cover=0; vis.salts=1;
        }
        interrupted=at===BALANCE && prev===COLLECTIVE && !ctx.still && !carry && vis.cover>.97;
        // 탭으로 건너뛰면 이전 장의 배치를 새 본문 뒤까지 끌고 가지 않는다.
        snap = at!==prev+1;
        if(snap){
          for(const key in vis)vis[key]=0;
          began=false;
        }
        Object.assign(from, cam);
        outgoing[0]=half[0]; outgoing[1]=half[1]; leaving=prev===NETWORK?vis.far:vis.liquids;
        veilFrom=veil; lastChart=""; measure();
      },
      resize() {
        lastChart=""; measure(); veilFrom=veilTo;
        if(carry)carry.room=ctx.small?{...ctx.room,h:ctx.room.h-64}:ctx.room;
      },
      dispose() { over.remove(); lens.dispose(); },
    };
  },
};
