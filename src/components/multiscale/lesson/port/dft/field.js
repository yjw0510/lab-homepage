/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/dft/field.js by integration/port.mjs. Edit it there. */
/* 2단계의 두 합: 위치 𝐫에 놓은 전자 하나로 모든 원자핵과 모든 전자 밀도의 영향이 모인다.
   선 하나가 합의 한 항이고, 굵기는 전하를 거리로 나눈 값에 맞춘다. */
export function fieldLines(ctx, atoms, seats, probe, floor) {
  const { T, world, stage, clamp, smooth } = ctx, Z = { Zn: 30, N: 7, C: 6, H: 1 }, INK = { pull: ctx.vec3(ctx.shade.gold), push: ctx.dark ? "vec3(.76,.64,.92)" : "vec3(.42,.28,.60)" };
  function fan(from, thick, ink) {
    const n = from.length, far = from.map((s) => Math.hypot(s[0] - probe[0], s[1] - probe[1], s[2])), order = far.map((_, i) => i).sort((a, b) => far[a] - far[b]), rank = []; order.forEach((i, r) => { rank[i] = r / Math.max(1, n - 1); });
    const g = new T.InstancedBufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
    g.setAttribute("from", new T.InstancedBufferAttribute(new Float32Array(from.flat()), 3)); g.setAttribute("thick", new T.InstancedBufferAttribute(new Float32Array(far.map((d, i) => thick(i, d))), 1)); g.setAttribute("rank", new T.InstancedBufferAttribute(new Float32Array(rank), 1));
    const U = { t: { value: 0 }, show: { value: 0 }, time: { value: 0 }, probe: { value: new T.Vector3(...probe) } }, m = ctx.watch(new T.Mesh(g, new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: U,
      /* 가까운 것부터 이어진다. 선은 근원에서 𝐫 쪽으로 자란다 */
      vertexShader: `uniform float t; uniform vec3 probe,eye; in vec3 from; in float thick,rank; out vec2 uv0; out float grown,wide; void main(){ grown=clamp((t-rank*.72)/.28,0.,1.); vec3 a=from,d=probe-from,p=a+d*position.x*grown,s=normalize(cross(d,eye-p)); uv0=vec2(position.x*grown*length(d),position.y); wide=thick; gl_Position=grown<=0.?vec4(2,2,2,1):projectionMatrix*modelViewMatrix*vec4(p+s*position.y*(thick+.02),1.); }`,
      fragmentShader: `precision highp float; uniform float show,time; in vec2 uv0; in float grown,wide; out vec4 color; void main(){ float edge=1.-smoothstep(.55,1.,abs(uv0.y)), run=.5+.5*cos(6.2832*(uv0.x*.42-time*1.1)); color=vec4(${ink},show*edge*mix(.34,.95,run*run)*smoothstep(0.,.06,wide+.03)); }` })));
    m.frustumCulled = false; m.renderOrder = 4; world.add(m); return { n, rank, set(t, show, time) { m.visible = show > 0.01 && t > 0; U.t.value = t; U.show.value = show; U.time.value = time; } };
  }
  const pull = fan(atoms.map(([, x, y]) => [x, y, 0]), (i, d) => 0.028 + 0.030 * Z[atoms[i][0]] / d / 1.6, INK.pull), push = fan(seats, (_, d) => 0.030 / Math.max(0.8, d), INK.push);

  /* 𝐫에 놓은 전자와 그 아래 지형 위의 점, 둘을 잇는 선 */
  const paint = new T.MeshBasicMaterial({ color: ctx.dark ? "#d6ecf0" : "#1b1b1b", transparent: true, depthTest: false }), ball = new T.Mesh(new T.SphereGeometry(0.24, 24, 16), paint), foot = new T.Mesh(new T.SphereGeometry(0.2, 24, 16), paint);
  const line = new T.Line(new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3(0, 0, -1)]), new T.LineBasicMaterial({ color: ctx.dark ? "#dbd9cf" : "#1b1b1b", transparent: true, depthTest: false }));
  /* 교환 상관: 𝐫 둘레의 밀도만 빛난다 */
  const halo = new T.Mesh(new T.RingGeometry(0.02, 1.25, 64, 8), new T.ShaderMaterial({ glslVersion: T.GLSL3, transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, uniforms: { show: { value: 0 } }, vertexShader: `out vec2 q; void main(){ q=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: `precision highp float; uniform float show; in vec2 q; out vec4 color; void main(){ float r=length(q)/1.25; color=vec4(${ctx.vec3(ctx.shade.teal)},show*(.62*(1.-r*r)+.5*smoothstep(.86,.93,r)*(1.-smoothstep(.95,1.,r)))); }` }));
  ball.position.set(...probe); halo.position.set(...probe); line.position.set(...probe); for (const [m, o] of [[halo, 4], [line, 5], [foot, 6], [ball, 6]]) { m.renderOrder = o; world.add(m); }
  const name = document.createElement("div"), at = new T.Vector3(); name.setAttribute("aria-hidden", "true"); name.textContent = "𝐫"; name.style.cssText = "position:absolute;left:0;top:0;pointer-events:none;color:var(--ink);font:400 24px/1 'NewCM Math',serif"; stage.append(name);
  return {
    /* p가 이 단계의 시각일 때 두 부채의 진행과, 지형이 𝐫에서 퍼져 나간 거리 셋을 돌려준다 */
    paint({ a, b, c, fadeA, fadeB, show, time, height }) {
      pull.set(a, fadeA * show, time); push.set(b, fadeB * show, time); halo.visible = c * show > 0.01; halo.material.uniforms.show.value = c * show; halo.scale.setScalar(0.8 + 0.2 * c);
      const on = show > 0.01; ball.visible = foot.visible = line.visible = on; name.style.opacity = show; if (!on) return; paint.opacity = show; line.material.opacity = 0.55 * show; const z = floor + height; foot.position.set(probe[0], probe[1], z + 0.05); line.scale.z = probe[2] - z;
      at.set(...probe).applyMatrix4(world.matrixWorld).project(ctx.camera); name.style.transform = `translate(${((at.x + 1) / 2 * stage.clientWidth + 12).toFixed(1)}px,${((1 - at.y) / 2 * ctx.renderer.domElement.clientHeight - 2).toFixed(1)}px)`;
    },
    dispose() { name.remove(); },
  };
}
