/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/scene.js by integration/port-topics.mjs. Edit it there. */
/* 퍼콜레이션 · 각 장면의 시작부터 초 단위로 잰다. */
import { clamp, lerp, smooth } from "../stage.js";
import {
  add,
  mix,
  crystal,
  rod,
  basis,
  journey,
  ride,
} from "./network.js";
import { framing } from "./framing.js";
import { border, lowerRow } from "./specimens.js";
import { makeStudio } from "./glass.js";
import { loading, compareFilms } from "./comparison.js";
import { charts, sigma } from "./charts.js";
import { specimens, comparison, fraction, nMax, hits, approach } from "./beds.js";

const seconds = [15, 14, 18, 19, 18];
const step = (t, a, b) => smooth((t - a) / (b - a));
const windowed = (t, a, b, c, d) => step(t, a, b) * (1 - step(t, c, d));
const ORIGIN = [0, 0, 0],
  FOV = 24;
const sampleTimes = [
  [8, 10.12, 12.3],
  [10.2, 12.49, 14.63],
];
const exchange = 7.7;
function additions(t) {
  const [a,b] = hits;
  if (t < 1.4) return 104 - 80 * step(t, 0, 1.4);
  if (t < 4.75) return 24 + (a-29) * step(t, 1.4, 4.75);
  if (t < 5.9) return a-5 + 4 * step(t, 4.75, 5.9);
  if (t < 9.25) return a-1 + step(t, 5.9, 6.42);
  if (t < 10.3) return a * (1 - step(t, 9.25, 10.3));
  if (t < 13.4) return (b-2) * step(t, 10.3, 13.4);
  if (t < 14.25) return b-2 + step(t, 13.4, 14.25);
  return b-1 + step(t, 14.25, 14.76);
}
function pose(at, width, height, yaw = 0, pitch = 0, roll = 0) {
  return { at, width, height, yaw, pitch, roll };
}
const interpolate = (a, b, t) =>
  pose(mix(a.at, b.at, t), ...["width", "height", "yaw", "pitch", "roll"].map(k => lerp(a[k], b[k], t)));
const filmPose = (t, reveal = false) => {
  const turn = step(t, reveal ? 9.66 : 7.3, reveal ? 18 : 15);
  const yaw=.23-.104*turn;
  return pose([0,0,-10],104,52.4,yaw,1.38+.048*turn,-yaw-.056);
};
const whole = (angle = .033) => pose([0,0,-10],104,53,angle,1.40,-.045);
const gapPose = (at, angle) => pose(at, 34, 17.6, angle, 1.18, -.025);

const coverTiming = { hold: 1, fade: 1.1, text: 3, phone: 2.55 };

export default {
  light: { a: "#176d5a", b: "#607578", r: "#815d91", grip: "#2f8f74" },
  dark: { a: "#72dbaf", b: "#a3b5bb", r: "#c6b4d6", grip: "#4fae8b" },
  seconds,
  cover: coverTiming,
  chart: [0, 1, 2, 3, 4],
  low: { 2: 60 },
  hand: {
    scenes: [2],
    min: 0,
    max: nMax * fraction,
    value: 3.5,
    sweep: u => additions(u * seconds[2]) / nMax,
    format: v => v.toFixed(1) + "%",
  },
  async setup(ctx) {
    const [gl, data, meta, raw, prism, die, rows] = await Promise.all([
      ctx.three({ fov: FOV }),
      ctx.json("particles.json"),
      ctx.json("poses.json"),
      ctx.bytes("cast.bin"),
      ctx.bytes("prism.bin"),
      ctx.bytes("die.bin"),
      ctx.json("bed.json"),
    ]);
    const { camera } = gl;
    // 반투명한 표지의 뒷줄 밑에 같은 결정이 한 번 더 보이지 않게 한다.
    // 두 그림의 미리 곱한 색과 알파를 합친 다음 페이지 바탕이 비친다.
    const image = ctx.canvas.parentElement.querySelector("img.cover");
    const entering = image?.tagName === "IMG" && !ctx.still;
    if (entering) {
      ctx.canvas.parentElement.style.isolation = "isolate";
      image.style.mixBlendMode = "plus-lighter";
      await image.decode().catch(()=>{});
    }
    camera.near = 0.5;
    camera.far = 2400;
    camera.up.set(0, 0, 1);
    const studio = makeStudio(ctx, gl, raw, meta, prism, die);
    const { field, heroes, near, put, shell, vessel, illuminate, uniforms } = studio;
    if (entering && image.naturalWidth) {
      const source=new gl.T.Texture(image);
      source.needsUpdate=true;
      uniforms.firstView.value=source;
      uniforms.firstDistance.value=data.cover.distance;
    }
    const {films,trials,pair} = specimens(rows);
    const chart = charts(ctx,films);
    const pairs=[comparison(pair,false),comparison(pair,true)];
    const cover = meta.centers.map((c, i) => crystal(c, meta.bases[i], 7.5));
    const horizon = border(cover, false);
    const lowerIntro = lowerRow(cover, true);
    const lowerShapes = lowerRow(cover, false, true);
    const lowerPair = lowerRow(cover);
    const doors = meta.contacts.map(([a, b]) => ({ a, b }));
    const titlePath = journey(
      cover.slice(0, 4),
      doors,
      add(cover[0].c, cover[0].a[2], 5.45),
      add(cover[3].c, cover[3].a[2], 6),
    );
    const lead = basis([-0.45, -0.87, 0.082], [1, 0, 0.15]),
      follow = basis([0.05, -0.917, -0.383], [1, 0, -0.05]);
    let room, fromRoom, previous,
      view,
      opening = 0;
    // 원고와 그래프 위에 가로로 긴 자리만 남으면, 결정들을 덜 기울여 더 크게 본다.
    const shallow = () => (ctx.small ? step(room.w / Math.max(1, room.h), 1.38, 1.86) : 0);
    function place(v, full) {
      const { W, H } = ctx;
      const r = room;
      const a = 2 * Math.tan((FOV * Math.PI) / 360) * (r.lens ?? 1);
      const fit = H / a / Math.min(r.w / v.width, r.h / v.height);
      const span = 36 / 85 / Math.max(W / H, 1.6);
      const dist = lerp(a * fit, span * data.cover.distance, full) / lerp(a, span, full);
      const {
        yaw,
        pitch,
        roll,
        at: [x, y, z],
      } = v;
      uniforms.focal.value = dist + (z - 1.24) * uniforms.solid.value * Math.sin(pitch);
      // 전경이 글 위에서 끝나는 장치에서는 기판의 밑변까지 살린다.
      if (ctx.small && uniforms.solid.value) {
        const floor=(r.y+r.h)/H;
        const fadeHeight=Math.min(r.h*.34/H,.157);
        const wide=step(v.height/(uniforms.panes.value.y>0?2:1),26,48);
        studio.mask.x=floor-fadeHeight*lerp(.68,.05,wide);
        studio.mask.y=floor+fadeHeight*lerp(.32,.22,wide);
      }
      camera.position.set(
        x + dist * Math.sin(yaw) * Math.cos(pitch),
        y - dist * Math.cos(yaw) * Math.cos(pitch),
        z + dist * Math.sin(pitch),
      );
      camera.lookAt(x, y, z);
      camera.rotateZ(roll);
      camera.fov = (2 * Math.atan(lerp(a, span, full) / 2) * 180) / Math.PI;
      camera.updateProjectionMatrix();
      camera.projectionMatrix.elements[8] -= ((2 * r.x + r.w) / W - 1) * (1 - full);
      camera.projectionMatrix.elements[9] -= (1 - (2 * r.y + r.h) / H) * (1 - full);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
      camera.updateMatrixWorld();
      // 표지에서 물러나는 동안에는 흐려지는 범위도 렌즈와 함께 위로 올라온다.
      // 중간 프레임에서 알파가 남은 그림을 수평으로 자르지 않는다.
      if (ctx.small && full>0) {
        studio.mask.x=lerp(studio.mask.x,1.03,full);
        studio.mask.y=lerp(studio.mask.y,1.20,full);
      }
    }
    // 주고받는 두 결정만 밝히고, 지난 접촉의 두 면에 잔광을 남긴다.
    function highlight(batch, p, i, road, r, alpha, shade, flash, width = 1, passed = r?.passed ?? 0) {
      const inDoor = road.doors[i - 1],
        out = road.doors[i];
      let lamp = 0;
      const charge = batch === heroes ? 0.32 : 0;
      if (r && i === r.i) lamp = 1.24 - r.cross * 1.15 + charge * r.load;
      if (r && i === r.i + 1) lamp = r.cross + (0.13 + charge) * r.load;
      put(
        batch,
        p,
        shade,
        alpha,
        lamp,
        flash,
        1,
        width,
        inDoor?.b,
        out?.a,
        i > 0 && i <= passed ? 1 : 0,
        i < passed ? 1 : 0,
      );
    }
    function introduction(t, full) {
      if (t >= 7.32) {
        view = filmPose(t);
        film(t, false, 1);
        chart.conductivity([9.4, 11.52, 13.7].filter(x => t >= x).length);
        return;
      }
      const f = clamp((t - 1.9) / 5.2);
      const r = ride(titlePath, f, 0.37, 0.155);
      opening = full ? 1 - step(t, 2.11, 3.2) : 0;
      uniforms.entry.value = full ? 1-step(t, 2.12, 3.75) : 0;
      const close = pose(
        [0.75, -1.3, ctx.small ? -4.8 : -3.85],
        ctx.small ? 25.1 : 24,
        ctx.small ? lerp(21, 18.75, shallow()) : 17.6,
        0,
        0,
        ctx.small ? lerp(0.12, 0.42, shallow()) : 0.48,
      );
      const start = full ? 0 : 1 - step(t, 0, 2.18);
      const still = pose(ORIGIN, 41.25 + 2.4 * start, 33 + 2 * start, -.058 * start, .034 * start, -.055 * start);
      const chase = pose(
        mix([0.4, 0, -0.23], [0.68, 0, 1.16], step(t, 3.5, 6.48)),
        ctx.small ? 30 : 36,
        ctx.small ? lerp(34.4, 25.9, shallow()) : 24.7,
        0.055 * step(t, 2, 6),
        0.01,
        ctx.small ? lerp(0.14, 0.8, shallow()) : 0.8,
      );
      view = interpolate(interpolate(still, close, step(t, 2.11, 3.2)), chase, step(t, 3.28, 4.58));
      illuminate(r, .88 + .14 * r.load);
      uniforms.fog.value = 2.15;
      for (let i = 0; i < 4; i++) {
        let opacity = 1;
        if (i === 2) opacity -= windowed(t, 2.14, 2.74, 3.72, 3.95);
        if (i === 3) opacity -= windowed(t, 2.12, 2.58, 4.27, 4.81);
        highlight(near[i], cover[i], i, titlePath, t < 1.88 ? null : r, opacity, 1, 0);
      }
      for (const p of cover.slice(4)) put(field, p, 0, 1);
      if (!ctx.small) for (const p of lowerIntro) put(field, p, 0, full ? step(t, 2.11, 3.18) : 1);
      chart.conductivity(0);
    }
    function film(t, reveal, out) {
      const starts = sampleTimes[+reveal],
        k = t < starts[1] ? 0 : t < starts[2] ? 1 : 2;
      const local = t - starts[k];
      slab(k, out * (k ? step(local, 0, 0.38) : 1), local, reveal, step(local, 0.07, k === 2 ? 2.34 : 1.56), out);
    }
    function slab(k, a, t, reveal, f, support) {
      const net = films[k],
        { road, sol } = net;
      const r = reveal && k === 2 ? ride(road, f, 0.34, 0.18) : null;
      const input = windowed(t, 0.12, 0.54, 0.75, 1.1),
        output =
          (reveal && k === 2 ? windowed(t, 2.11, 2.43, 2.89, 3.6) : windowed(t, 1.08, 1.47, 1.74, 2.58)) *
          sigma[k];
      vessel(support, input * 1.05, output * 1.51, road);
      uniforms.solid.value = 1;
      uniforms.fog.value = 1.03;
      if (r) illuminate(r, 1.69);
      for (const [i, p] of net.pods.entries()) {
        const j = sol.rank[i];
        if (reveal && j >= 0) {
          const front = f * sol.path.length;
          const flash = r ? 0 : Math.exp(-((front - j) ** 2));
          const passed = r ? r.passed : Math.min(road.doors.length, Math.floor(front));
          highlight(heroes, p, j, road, r, a, 1, 0.74 * flash, 1, passed);
        } else {
          const light = input * step(-p.c[0], 23, 33) + output * step(p.c[0], 22, 33);
          put(field, p, .045, support, 0, .16 * light);
        }
      }
    }
    function countContacts(t) {
      const second = t >= exchange,
        k = second ? 2 : 0,
        net = films[k],
        { sol, road } = net;
      const local = second ? t - 8.08 : t,
        a = second ? step(t, exchange, 8.07) : 1;
      const f = clamp((local - (second ? 0.87 : 1.29)) / (second ? 4.06 : 5.8));
      const r = ride(road, f, 0.39, 0.2);
      const zoom = second ? windowed(local, 0.24, 1.42, 3.62, 5.18) : windowed(t, 0.38, 2, 5.44, 7.46);
      const wide = whole(.036 - .06 * step(t, 8, 14));
      const aim = pose(
        [lerp(second ? -22 : -25, 24, f), (second ? 3.27 : 5.62)*(1-2*step(f,.21,.76)), 1.15],
        second ? 42 : 28,
        second ? 24 : 16.2,
        -.12+.215*f,
        1.34+.105*f,
        ctx.small ? .17 : .057,
      );
      view = interpolate(wide, aim, zoom);
      const channel = step(local, 0.02, second ? 0.8 : 1.18);
      vessel(1, a*windowed(f,0,.01,.06,.16), a*step(f,.97,1), road);
      uniforms.solid.value = 1;
      uniforms.fog.value = 1.32 + 1.34 * zoom;
      illuminate(r, .91 + .26 * r.load);
      for (let i = 0; i < net.n; i++) {
        const p = net.pods[i],
          j = sol.rank[i];
        if (j >= 0) {
          const heat = step(channel * 1.22, j / sol.path.length, j / sol.path.length + 0.24);
          highlight(
            heroes,
            p,
            j,
            road,
            local < (second ? 0.87 : 1.29) ? null : r,
            a,
            lerp(0.03, 1, heat),
            0.52 * heat * (1 - heat),
            1,
          );
        } else {
          put(field, p, .018, 1);
        }
      }
      chart.contacts(second ? films[0].road.doors.length : r.passed, second ? r.passed : 0);
    }

    const bins = [],
      manual = { index: 0, used: false, time: 0, opened: false };
    function resetControl() {
      bins.length = 0;
      Object.assign(manual, { index: 0, time: 0, used: false, opened: false });
    }
    function placing(t,value,hand,dt) {
      const count = hand ? value / fraction : additions(t);
      if (hand) {
        if (count < .5 && manual.used) {
          manual.used = manual.opened = false;
          manual.index = (manual.index+1) % trials.length;
        }
        if (count>1) manual.used=true;
      } else manual.index = +(t >= 10.3);
      const idx=manual.index, net=trials[idx], {hit,road,sol}=net;
      const n=clamp(Math.round(count),0,net.n);
      const appear=idx ? 14.505 : 6.16;
      const joined=n>=hit;
      if (hand) {
        if (joined && !manual.opened) {
          if (!bins.includes(hit/nMax)) bins.push(hit/nMax);
          manual.opened=true;
        }
        manual.time=joined ? (dt>0 ? manual.time+dt : Math.max(manual.time,2.6)) : 0;
      } else {
        bins.length=0;
        if(t>=6.16) bins.push(hits[0]/nMax);
        if(t>=14.505) bins.push(hits[1]/nMax);
        manual.opened=joined;
        manual.time=Math.max(0,t-appear);
        manual.used=n>1;
      }
      const age=hand ? (joined ? manual.time : -1) : t-appear;
      const last=hit-1, focus=net.pods[last].c;
      const nearGap = hand
        ? windowed(count,hit-8,hit,hit+1,hit+12)*(1-step(age,.55,2.15))
        : windowed(t,idx?12.37:3.73,appear-.8,appear+.53,appear+1.69);
      // 기판이 화면을 채우면 손잡이 위에 따로 비워 둔 높이도 다시 쓴다.
      if (!ctx.small && room.h < ctx.room.h) room.y += .5 * (ctx.room.h - room.h) * nearGap;
      const angle=.064*Math.sin(.47*t);
      view=interpolate(whole(angle),gapPose(focus,idx?-.14:.10),nearGap);
      const wave=joined ? step(age,.24,1.56) : 0;
      const launch=idx?1.67:1.47;
      const pulse=joined && age>=launch ? ride(road,(age-launch)/1.57,.24,.16) : null;
      if(pulse) illuminate(pulse,1.28);
      vessel(1,joined ? .5*(1-wave) : 0,pulse ? step(pulse.p[0],31,33) : 0,road);
      uniforms.solid.value=1;
      uniforms.fog.value=1.05+nearGap*1.12;
      const mark=sol.rank[last];
      for(let i=0; i<net.n; i++){
        const touch=i===last;
        // 이 결정이 양쪽에 닿은 다음에만 경로 전체에 빛이 흐른다.
        const alpha=hand ? +(i<n) : touch ? windowed(t,appear-1.12,appear-.78,idx?19:9.25,idx?20:9.43) :
          step(count,i+.01,i+.88);
        if(!alpha)continue;
        const p=net.pods[i],j=sol.rank[i]??-1;
        if(j<0){ put(field,p,0,alpha); continue; }
        const moving=touch && !hand && age<0;
        const dz=moving ? 11.3*(1-step(age,-1.04,0)) : 0;
        const where=moving ? {...p,c:add(p.c,approach[idx],dz)} : p;
        const onset=.065+.124*Math.abs(mark-j);
        const signal=joined ? step(age,onset,onset+.31) : 0;
        const flash=windowed(age,onset-.045,onset+.06,onset+.12,onset+.48);
        const shade=touch ? 1 : lerp(j<mark?.74:.38,1,signal);
        const meeting=touch ? windowed(age,0,.055,.23,.6) : 0;
        if (meeting > 0) {
          put(heroes,where,shade,alpha,0,.22*flash,1,1,
            road.doors[j-1].b,road.doors[j].a,meeting,meeting);
        } else highlight(heroes,where,j,road,pulse,alpha,shade,.22*flash);
      }
      chart.marks(bins);
    }
    // 첫 비교는 한쪽 팔이 가리키는 방향과 길이를 맞춘다. 뒤에서는 길이는 고정하고 밀도를 바꾼다.
    function shapes(t) {
      room = framing(ctx, 3, t, chart);
      const grow = step(t,1.28,3.52)+step(t,4.45,6.98);
      const L = 3.75*(1+grow);
      const rack=+(t>=7.78);
      const angle=.39+.18*Math.sin(.47*t);
      const b=basis([Math.cos(angle),-.44,Math.sin(angle)],[.25,.32+.35*Math.sin(.76*t+.35),-.86]);
      const pull=step(t,1.2,6.94);
      const close=pose([0,0,0],25.9+26.7*pull,15.8+10.1*pull,.07*Math.sin(t*.6),.06);
      // 글과 그래프가 차지하는 높이를 뺀 뒤, 한 표본이 더 크게 보이는 쪽을 택한다.
      const stacked=room.stacked ?? (room.h/110 > room.w/214);
      const duo=pairs[+stacked];
      const go=windowed(t,9.1,11.57,16.87,18.83);
      const zoom=(1-Math.pow(30/104,go))/(1-30/104);
      let w=lerp(104,30,zoom), h=lerp(50,18,zoom);
      if (rack && !ctx.small && room.stacked === false) {
        // 왼쪽 막대의 위 접점과 오른쪽 테트라포드의 아래 접점이 세로로
        // 약 10D 떨어져 있다. 그래프 위에 두 점을 남기고 기판 끝까지 당긴다.
        const scale = Math.min(room.w / 47, (room.h - 2) / 10.55, ctx.H / 27.8);
        w = lerp(104, room.w / (2 * scale), zoom);
        h = lerp(50, room.h / scale, zoom);
        room.y += .068 * room.h * go;
        room.lens = lerp(1, .305, go);
      } else if (rack && room.stacked === true) {
        h = lerp(50, 16.1, zoom);
      }
      // 두 접점을 동시에 들여다본다. 줌의 배율과 조리개, 촬영 방향은 같다.
      view=rack ? pose([0,0,lerp(-9,1,zoom)],stacked?w:2*w,stacked?2*h:h,
          .024*Math.sin(.53*t),1.43-.048*zoom,-.018) : close;
      if (!rack) {
        const h=L*1.04+1.4;
        const left=rod([-h,0,0],b,L), right=crystal([h,0,0],b,L);

        // 빛이 두 모양에서 동시에 중심을 떠나 같은 길이의 팔 끝에 닿는다.
        const f=step(t,6.51,7.19);
        const a=windowed(t,6.51,6.67,7.28,7.62);
        for(const [k,p] of [left,right].entries()){
          put(near[k],p,k?1:.015,1,0,0,1,1,add(p.c,b[2],f*L),undefined,a);
        }
        uniforms.fog.value=2.1;
        for(const p of border(cover,true,L)) put(field,p,0,1);
        if (!ctx.small) for (const p of lowerShapes) {
          put(field, {...p, c:p.c.map(x => x * L / p.L), L}, 0, 1);
        }
      }
      const level=loading(t,duo);
      if (rack) {
        uniforms.solid.value=1;
        uniforms.fog.value=.97+1.53*zoom;
        uniforms.panes.value.set(stacked?0:.5*room.w/ctx.W, stacked ? .5*room.h/ctx.H : 0);
        compareFilms(studio,duo,t,level);
      }
      const seen=t<3.36?1:t<6.81?2:3;
      chart.shapes(seen,level,step(t,.10,.55));
    }

    // 서로의 외접구 안에 있는 두 팔을 옆으로 돌아 본다. 어느 쪽도 전하를 건네지 않는다.
    function pairView(t) {
      const turn=step(t,.32,6.95), into=step(t,.9,5.12);
      const dist=lerp(24.1,14.7,into);
      const left=crystal([-dist/2,0,-.6],lead,11.25);
      const right=crystal([dist/2,0,.6],follow,11.25);
      const alpha=windowed(t,.36,1.78,5.44,7.03);
      const yaw=lerp(-.24,.135,turn);
      const roll=ctx.small?lerp(.52,.015,shallow()):.092;
      view=pose(ORIGIN,dist+(ctx.small?23:25.3),ctx.small?lerp(33,26.1,shallow()):26.7,yaw,.105-.16*turn,roll);
      for (const p of horizon) {
        const c = add(p.c,[Math.sign(p.c[0]),0,0],(dist-14.7)*.77);
        put(field,{...p,c},0,1);
      }
      if (!ctx.small) for (const p of lowerPair) put(field, p, 0, 1);
      uniforms.fog.value=2.03;
      put(near[0],left,1,1);
      put(near[1],right,.08,1);
      shell(left.c,left.L,alpha,right);
      shell(right.c,right.L,alpha,left);
    }
    function returnToFilm(t) {
      if (t<8.35) pairView(t);
      else {
        view=interpolate(whole(.16),filmPose(t,true),step(t,8.35,10.36));
        film(t,true,1);
      }
      // 전도가 시작되는 조건과, 이미 이어진 경로의 전도도를 같은 축에 놓지 않는다.
      const seen=[11.78,14.05,16.98].filter(x=>t>=x).length;
      chart.transport(seen,step(t,11.78,12.08));
    }
    // 같은 받침판에서 길이가 다른 두 막을 교체한다. 판의 구멍으로 배경이 새지 않게
    // 앞 표본과 뒤 표본의 깊이 검사를 각각 끝내고 나서 두 그림을 겹친다.
    function overlap(at, t) {
      const reuse = cut => canReuse && at === lastAt && was < cut && was >= cut - .035;
      if (at === 0 && t >= 7.32 && t < 8.27) {
        studio.hold("intro", 1 - step(t, 7.32, 8.27), () => {
          introduction(7.31, false);
          place(view, 0);
        }, reuse(7.32));
        return true;
      }
      if (at === 1 && t >= exchange && t < 8.42) {
        studio.hold("contacts", 1 - step(t, exchange, 8.42), () => {
          countContacts(exchange - .01);
          place(view, 0);
        }, reuse(exchange));
        return true;
      }
      if (at === 3 && t >= 7.78 && t < 8.69) {
        studio.hold("pair", 1 - step(t, 7.78, 8.69), () => {
          shapes(7.77);
          place(view, 0);
        }, reuse(7.78));
        return true;
      }
      if (at === 4 && t >= 8.35 && t < 9.44) {
        studio.hold("reach",1-step(t,8.35,9.44),()=>{
          pairView(8.35);
          place(view,0);
        }, reuse(8.35));
        return true;
      }
      if (at !== 0 && at !== 4) return false;
      const reveal = at === 4,
        starts = sampleTimes[+reveal];
      for (let i = 1; i < starts.length; i++) {
        const age = t - starts[i];
        if (age < 0 || age >= 0.45) continue;
        studio.hold(at + "-" + i, 1 - step(age, 0, 0.45), () => {
          slab(i - 1, 1, starts[i] - starts[i - 1], reveal, 1, 1);
          place(filmPose(starts[i], reveal), 0);
        }, reuse(starts[i]));
        return true;
      }
      return false;
    }
    let canReuse = false,
      from = null,
      lastAt = -1,
      was = -1;
    function frame({ at, t, dt, total, touched, value }) {
      if (entering && (!image.hidden || ctx.canvas.style.opacity)) {
        const {hold,fade}=coverTiming;
        ctx.canvas.style.opacity = at || total>=hold+fade ? "" : String(step(total,hold,hold+fade));
      }
      if (t < was - 0.5 || at !== lastAt) {
        if (at === 2 && !touched) resetControl();
        chart.reset(at);
      }
      if (ctx.still) t = at === 4 ? 4.36 : at === 3 ? 14.22 : seconds[at];
      if (at !== 3) room = framing(ctx, at, t, chart);
      // 휴대폰에서는 장면마다 그림의 자리가 다르므로 앞 장면의 자리에서 이어서 옮긴다.
      if (ctx.small && from && t < 0.85) room = { ...room, y: lerp(fromRoom.y, room.y, step(t, 0, 0.85)), h: lerp(fromRoom.h, room.h, step(t, 0, 0.85)) };
      studio.begin(!ctx.still && overlap(at, t), at === 3 ? ctx.room : room);
      lastAt = at;
      was = t;
      opening = 0;
      if (at === 0) introduction(t, total < 15.01 && !ctx.still);
      if (at === 1) countContacts(t);
      if (at === 2) placing(t, value, touched, dt);
      if (at === 3) shapes(t);
      if (at === 4) returnToFilm(t);
      if (from && t < 0.85 && !ctx.still) view = interpolate(from, view, step(t, 0, 0.85));
      if (t >= 0.85) from = null;
      previous = view;
      place(view, opening);
      studio.finish();
      canReuse = !ctx.small;
    }
    return {
      frame,
      enter(at, prev) {
        from = prev === at || at === 0 || at === 3 || at === 4 || was < seconds[prev] - 0.08 ? null : previous;
        fromRoom = room;
        if (at === 2) resetControl();
      },
      resize() {
        chart.reset(lastAt);
        canReuse = false;
        studio.invalidate();
      },
      dispose() {
        uniforms.firstView.value?.dispose();
        studio.dispose();
      },
    };
  },
};
