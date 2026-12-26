/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/array.js by integration/port-topics.mjs. Edit it there. */
import { reorder, solve, threshold } from "./network.js";

// 32개 상자에서 각기 다른 순서로 결정들을 놓는다. 좌표와 실제로 열린 첫 길을 함께 저장한다.
export function comparison(ctx, { T, scene }, source) {
  const records = [[], [], []],
    append = (layer, a, b, k, start, hit) => records[layer].push(...a, ...b, k, start, hit, layer);
  for (let i = 0; i < 32; i++) {
    const net = reorder(source, (i * 127) % source.n),
      n = threshold(net),
      { rank } = solve(net, n);
    const hit = n * net.unit;
    const remap = ([x, y, z]) => {
      if (i & 8) [y, z] = [z, -y];
      return [i & 1 ? -x : x, i & 2 ? -y : y, i & 4 ? -z : z];
    };
    for (let j = 0; j < n; j++) {
      const p = net.pods[j],
        a = remap(p.c),
        s = (j + 1) * net.unit;
      for (const u of p.a) append(rank[j] >= 0 ? 2 : 0, a, remap(u.map((v, k) => p.c[k] + v * p.L)), i, s, hit);
    }
    for (const c of [-1, 1])
      for (const d of [-1, 1]) {
        append(1, [-36, 24 * c, 24 * d], [36, 24 * c, 24 * d], i, 0, hit);
        append(1, [36 * c, -24, 24 * d], [36 * c, 24, 24 * d], i, 0, hit);
        append(1, [36 * c, 24 * d, -24], [36 * c, 24 * d, 24], i, 0, hit);
      }
  }
  const g = new T.InstancedBufferGeometry();
  g.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 0, 0, 1, 1, 0, -1, 1, 0], 3),
  );
  const buf = new T.InstancedInterleavedBuffer(new Float32Array(records.flat()), 10);
  g.instanceCount = buf.count;
  g.setAttribute("p", new T.InterleavedBufferAttribute(buf, 3, 0));
  g.setAttribute("q", new T.InterleavedBufferAttribute(buf, 3, 3));
  g.setAttribute("state", new T.InterleavedBufferAttribute(buf, 4, 6));
  const rgb = x => new T.Color(x).convertLinearToSRGB();
  const u = {
    grid: { value: new T.Vector2() },
    area: { value: new T.Vector4() },
    size: { value: new T.Vector2() },
    level: { value: 0 },
    alpha: { value: 0 },
    ink: { value: rgb(ctx.dark ? "#abb8bc" : "#455462") },
    path: { value: rgb(ctx.colors.a) },
  };
  const m = new T.Mesh(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms: u,
      vertexShader: `
    uniform vec2 size,grid;
    uniform vec4 area;
    uniform vec3 ink,path;
    uniform float level,alpha;
    attribute vec3 p,q;
    attribute vec4 state;
    varying vec4 C;
    vec2 project(vec3 p){return vec2(.96*p.x+.27*p.y,-p.z*.99-.14*p.y+.038*p.x);}
    void main(){
      float row=floor(state.x/grid.x);
      vec2 cell=area.zw/grid;
      vec2 origin=area.xy+(vec2(state.x-row*grid.x,row)+.5)*cell;
      float k=min(cell.x/92.,cell.y/66.);
      float open=step(state.z,level), frame=1.-abs(state.w-1.), on=step(1.5,state.w)*open;
      vec2 a=project(p),b=project(q), d=normalize(b-a+vec2(.0001));
      float width=mix(max(.32,k*.54),max(.67,k*.92),on);
      width=mix(width,.39,frame);
      vec2 loc=origin+mix(a,b,position.y)*k+(vec2(-d.y,d.x)*position.x+d*(position.y-.5))*width;
      gl_Position=vec4(2.*loc.x/size.x-1.,1.-2.*loc.y/size.y,0.,1.);
      if(level<state.y)gl_Position=vec4(2.,2.,2.,1.);
      float opacity=mix(mix(.23,.058,open)*(.87-p.y*.013),.98,on);
      opacity=mix(opacity,mix(.29,.58,open),frame);
      vec3 color=mix(ink,path,max(on,frame*open*.78));
      color=mix(color,vec3(.31,.87,.67),on*.8*exp(-5.*max(0.,level-state.z)));
      C=vec4(color,alpha*opacity*smoothstep(0.,.13,level-state.y+on*.13));
    }`,
      fragmentShader: `varying vec4 C; void main(){gl_FragColor=C;}`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 5;
  scene.add(m);
  m.visible = false;
  return {
    show(level, alpha) {
      m.visible = alpha > 0.004;
      if (!m.visible) return;
      const r = ctx.room;
      u.area.value.set(r.x, r.y, r.w, r.h);
      const cols = r.w / r.h > 1.39 ? 8 : 4;
      u.size.value.set(ctx.W, ctx.H);
      u.grid.value.set(cols, 32 / cols);
      u.alpha.value = alpha;
      u.level.value = level;
    },
    dispose() {
      g.dispose();
      m.material.dispose();
    },
  };
}
