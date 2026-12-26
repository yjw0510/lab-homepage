/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/dft/count.js by integration/port.mjs. Edit it there. */
/* 1단계의 적분: 밀도를 왼쪽부터 훑으며 전자 하나만큼씩 떼어 구슬로 만들고, 아래의 판에 모아 센다.
   먼저 원자 번호를 더해 분자의 전자 수만큼 빈자리를 만들고, 구슬이 그 자리를 채운다.
   구슬의 자리는 shared/pc/count.py가 밀도를 전자 하나만큼씩 294칸으로 나누어 구한 무게 중심이고, x가 작은 것부터 놓여 있다. */
const SUM = [["C", 32, 6], ["H", 16, 1], ["N", 8, 7], ["Zn", 1, 30]];
const ROWS = 14, PITCH = 0.76, RADIUS = 0.27, LEFT = -8.6, RIGHT = 8.6;

export function electronCount(ctx, seats, floor) {
  const { T, world, stage, clamp, smooth } = ctx, N = seats.length, cols = Math.ceil(N / ROWS), slot = new Float32Array(N * 3), from = new Float32Array(N * 3), born = new Float32Array(N);
  /* 왼쪽 줄부터 채운다. 한 줄 안에서는 y의 차례를 지켜 구슬의 길이 엇갈리지 않게 한다 */
  for (let c = 0; c < cols; c++) seats.slice(c * ROWS, (c + 1) * ROWS).sort((a, b) => a[1] - b[1]).forEach((s, r) => { const i = c * ROWS + r; from.set(s, i * 3); slot.set([(c - (cols - 1) / 2) * PITCH, (r - (ROWS - 1) / 2) * PITCH, floor + RADIUS], i * 3); born[i] = (s[0] - LEFT) / (RIGHT - LEFT); });
  /* 훑는 데 걸리는 시간을 1로 놓았을 때 구슬이 맺히는 시간과 내려가는 시간 */
  const GROW = 0.07, FALL = 0.26, END = 1 + GROW + FALL;
  const ball = new T.InstancedBufferGeometry().copy(new T.SphereGeometry(RADIUS, 20, 14)); ball.instanceCount = N;
  for (const [name, list, size] of [["seat", from, 3], ["slot", slot, 3], ["born", born, 1]]) ball.setAttribute(name, new T.InstancedBufferAttribute(list, size));
  const U = { t: { value: 0 }, show: { value: 0 }, stay: { value: 0 } }, beads = ctx.watch(new T.Mesh(ball, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, uniforms: U,
    vertexShader: `uniform float t,stay; in vec3 seat,slot; in float born; out vec3 n,p; void main(){ float a=clamp((t-born)/${GROW},0.,1.), f=clamp((t-born-${GROW})/${FALL},0.,1.); if(stay>0.){ a=stay*.36; f=0.; } vec3 c=vec3(mix(seat.xy,slot.xy,f*f*(3.-2.*f)),mix(seat.z,slot.z,f*f)); n=normal; p=c+position*a*(2.-a); gl_Position=t<=born&&stay<=0.?vec4(2,2,2,1):projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `precision highp float; uniform vec3 eye; uniform float show; in vec3 n,p; out vec4 color; ${ctx.glsl.TONE}${ctx.glsl.SKY} void main(){ vec3 N=normalize(n); color=vec4(out8(skin(${ctx.dark ? "vec3(.62,.50,.86)" : "vec3(.455,.325,.60)"},day(N),N,normalize(eye-p))),show); }` })));
  beads.frustumCulled = false; beads.renderOrder = 1; world.add(beads);

  /* 빈자리: 원자 번호를 더한 만큼 왼쪽부터 생긴다 */
  const hole = new T.InstancedBufferGeometry().copy(new T.RingGeometry(0.17, 0.225, 28)); hole.instanceCount = N; hole.setAttribute("slot", new T.InstancedBufferAttribute(slot, 3)); hole.setAttribute("rank", new T.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1));
  const V = { made: { value: 0 }, show: U.show }, holes = new T.Mesh(hole, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: V, vertexShader: `uniform float made; in vec3 slot; in float rank; void main(){ gl_Position=rank>=made?vec4(2,2,2,1):projectionMatrix*modelViewMatrix*vec4(slot+position-vec3(0.,0.,${RADIUS.toFixed(2)}),1.); }`, fragmentShader: `precision highp float; uniform float show; out vec4 color; void main(){ color=vec4(${ctx.dark ? ".72,.60,.85" : ".455,.325,.60"},show*.75); }` }));
  holes.frustumCulled = false; world.add(holes);
  const small = "600 clamp(15px,1.3cqw,18px)/1 var(--font-pretendard,Pretendard),sans-serif", sum = SUM.map(([e, n, z], i) => `<span style="opacity:0;transition:opacity .25s">${i ? " + " : ""}${e} ${n > 1 ? `${n}×${z}` : z}</span>`).join("") + `<span style="opacity:0;transition:opacity .25s"> = ${N}</span>`, steps = SUM.reduce((l, [, n, z]) => [...l, l.at(-1) + n * z], [0]);

  const label = document.createElement("div"), at = new T.Vector3(); label.setAttribute("aria-hidden", "true"); label.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;white-space:nowrap;color:var(--ink);font-variant-numeric:tabular-nums"; stage.append(label); let last = ""; const big = "400 clamp(22px,2.2cqw,30px)/1 'NewCM Math',serif", corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  return {
    left: LEFT, right: RIGHT, end: END,
    /* t는 훑은 정도(0…1)이고, 1을 넘으면 마지막 구슬이 내려앉는다. plan은 원자 번호를 더한 정도(0…1)이다. stay는 2단계에서 구슬이 밀도 속의 제자리에 작게 떠 있는 정도이다 */
    paint(t, show, stay, plan) {
      U.stay.value = stay; holes.visible = stay <= 0 && show > 0.01 && plan > 0; if (stay > 0) { beads.visible = true; U.show.value = 1; label.style.opacity = 0; return; }
      beads.visible = show > 0.01 && t > 0; label.style.opacity = plan > 0 ? show : 0; if (!holes.visible) return;
      const x = plan * SUM.length, c = Math.min(SUM.length - 1, Math.floor(x)); V.made.value = steps[c] + (steps[c + 1] - steps[c]) * smooth(clamp((x - c) / 0.75)); U.t.value = t; U.show.value = show; beads.material.depthWrite = show > 0.99;
      let n = 0; for (let i = 0; i < N; i++) if (t >= born[i] + GROW + FALL - 1e-6) n++;
      if (t > 0) { if (last !== `N${n}`) { last = `N${n}`; label.style.font = big; label.textContent = `𝑁 = ${n}`; } }
      else { if (last !== "sum") { last = "sum"; label.style.font = small; label.innerHTML = sum; } [...label.children].forEach((s, i) => { s.style.opacity = i < SUM.length ? +(x > i) : +(x > SUM.length - 0.3); }); }
      /* 판의 네 귀퉁이 가운데 화면에서 가장 낮은 곳의 바로 아래에 적는다. 장면을 돌려도 판과 겹치지 않는다 */
      const w = stage.clientWidth, h = ctx.renderer.domElement.clientHeight; let low = 0, mid = 0; for (const [a, b] of corners) { at.set(a * cols / 2 * PITCH, b * ROWS / 2 * PITCH, floor).applyMatrix4(world.matrixWorld).project(ctx.camera); low = Math.max(low, (1 - at.y) / 2 * h); mid += (at.x + 1) / 8 * w; }
      label.style.transform = `translate(${mid.toFixed(1)}px,${Math.min(low + 8, h - 34).toFixed(1)}px) translate(-50%,0)`;
    },
    dispose() { label.remove(); },
  };
}
