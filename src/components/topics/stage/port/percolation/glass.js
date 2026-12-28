/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/glass.js by integration/port-topics.mjs. Edit it there. */
import { readCast } from "./cast.js";
import { neighborhood } from "./neighbors.js";
import { defocus, grainTexture, focusFront } from "./lens.js";
import { passes } from "./passes.js";
import { keyDepth, reflection, front, rear, depthPass, composite, membrane, metal } from "./optics.js";

const far = [500, 500, 500];
export function makeStudio(ctx, gl, raw, meta, prism, die) {
  const { T, camera, scene, renderer } = gl,
    distant = new T.Scene();
  const target = new T.WebGLRenderTarget(1, 1, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  target.samples = ctx.small || renderer.getPixelRatio() > 1.15 ? 2 : 4;
  target.texture.generateMipmaps = true;
  target.texture.minFilter = T.LinearMipmapLinearFilter;
  target.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType);
  const grain = grainTexture(T);
  const focus = new T.WebGLRenderTarget(1,1,{
    depthBuffer:false, minFilter:T.LinearMipmapLinearFilter, generateMipmaps:true,
  });
  const rgb = color => new T.Color(color).convertLinearToSRGB(),
    uni = value => ({ value });
  const screen = new T.Vector2(),
    mask = new T.Vector3(),
    bounds = new T.Vector3(),
    pulse = new T.Vector3(),
    tail = new T.Vector3();
  const groups = [];
  const [pale, path, sphere, , ...fine] = readCast(T, raw, meta);
  const [slender, prismPath] = readCast(T, prism, meta, true);
  const chip = readCast(T, die, meta, false, 8);
  const local = neighborhood(T, ctx);
  const uniforms = {
    ...local.uniforms,
    screen: uni(screen),
    mask: uni(mask),
    bounds: uni(bounds),
    rows: uni(0),
    shift: uni(new T.Vector2()),
    panes: uni(new T.Vector2()),
    pulse: uni(pulse),
    tail: uni(tail),
    depthMap: uni(target.depthTexture),
    circles: uni(focus.texture),
    grains: uni(grain),
    entry: uni(0),
    firstView: uni(null),
    firstDistance: uni(0),
    clipPlane: uni(new T.Vector2(camera.near, camera.far)),
    night: uni(+ctx.dark),
    ground: uni(rgb(ctx.colors.ground)),
    layer: uni(target.texture),
    pressure: uni(0),
    spread: uni(1),
    fog: uni(1),
    focal: uni(0),
    magnification: uni(1),
    solid: uni(0),
  };
  const effects = passes(ctx, gl, [pale, slender], groups, uniforms, keyDepth, reflection);
  const meshes = [];
  function mesh(geo, shader, order = 0, extra = {}, options = {}, root = scene) {
    const material = new T.ShaderMaterial({ ...shader, uniforms: { ...uniforms, ...extra }, ...options });
    const m = new T.Mesh(geo, material);
    m.frustumCulled = false;
    m.renderOrder = order;
    root.add(m);
    meshes.push(m);
    return m;
  }
  const sheet = mesh(
    new T.PlaneGeometry(2, 2),
    composite,
    -8,
    {},
    { depthTest: false, depthWrite: false, transparent: true },
  );
  // 화면의 앞줄은 별도 층에서 깊이까지 기록한다. 공통 무대가 그리는 마지막
  // 화면에는 배경, 초점을 맞춘 앞줄, 박막이 바뀔 때의 잔상만 차례로 남는다.
  const film = new T.WebGLRenderTarget(1,1,{
    minFilter:T.LinearMipmapLinearFilter, generateMipmaps:true,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    samples:ctx.small || ctx.dpr>1.6 ? 2 : 4,
  });
  const frontSheet=mesh(sheet.geometry,focusFront,3,
    {pathColor:uni(film.texture),pathDepth:uni(film.depthTexture)},
    {transparent:true,premultipliedAlpha:true,depthWrite:false,depthTest:false});
  const pupil = new T.Scene();
  mesh(sheet.geometry, defocus, 0, {}, {depthWrite:false,depthTest:false}, pupil);
  // 막을 바꿀 때만 이전 막의 마지막 모습을 한 번 저장한다.
  const still = new T.WebGLRenderTarget(1, 1, { minFilter: T.LinearFilter, magFilter: T.LinearFilter });
  const sheet2 = mesh(
    sheet.geometry,
    {
      vertexShader: composite.vertexShader,
      fragmentShader: `
      uniform sampler2D lastImage;
      uniform vec2 screen;
      uniform float opacity;
      void main(){
        vec4 p=texture2D(lastImage,gl_FragCoord.xy/screen);
        gl_FragColor=vec4(p.rgb/max(.001,p.a),p.a*opacity);
      }`,
    },
    9,
    { lastImage: uni(still.texture), opacity: uni(0) },
    { transparent: true, depthTest: false, depthWrite: false },
  );
  // 고밀도 화면에서는 앞줄과 같은 간격으로 심도를 합성하고 완성된 색만 화면에 보간한다.
  // 반투명 가장자리도 알파를 곱한 상태로 옮긴다.
  const resolved = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const present = mesh(sheet.geometry, {
    vertexShader: defocus.vertexShader,
    fragmentShader: `varying vec2 tc;
      uniform sampler2D result;
      void main(){gl_FragColor=texture2D(result,tc);}`,
  }, 0, {result:uni(resolved.texture)}, {depthTest:false,depthWrite:false,blending:T.NoBlending});
  present.visible = false;
  let lastKey;
  function hold(key, opacity, draw, reuse = false) {
    const w = Math.round(ctx.W),
      h = Math.round(ctx.H);
    if (key !== lastKey || still.width !== w || still.height !== h) {
      // 연속 재생 중에는 방금 그린 마지막 모습이 각 층에 남아 있다.
      // 건너뛰거나 창 크기가 달라졌을 때만 이전 표본을 처음부터 다시 그린다.
      if (!reuse) {
        begin();
        draw();
        finish();
      }
      still.setSize(w, h);
      // 이전 막은 CSS 화소 크기로 그려 전환 중 메모리 사용을 줄인다.
      screen.set(w, h);
      uniforms.fog.value /= ratio;
      renderer.setRenderTarget(still);
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      lastKey = key;
    }
    sheet2.material.uniforms.opacity.value = opacity;
  }

  function instanced(g, max, back = false, rod = false) {
    const buf = new T.InstancedInterleavedBuffer(new Float32Array(max * 24), 24);
    buf.setUsage(T.DynamicDrawUsage);
    ["ex", "ez", "center", "tone", "before", "after"].forEach((name, i) =>
      g.setAttribute(name, new T.InterleavedBufferAttribute(buf, 4, 4 * i)),
    );
    const layers = back
      ? [
          // 전극의 색은 남기고 그 앞의 결정 중 가장 가까운 면 한 겹을 포갠다.
          mesh(g, depthPass, 0, {}, { colorWrite: false }, distant),
          mesh(g, rear, 1, {}, { transparent: true, premultipliedAlpha: true, depthWrite: false }, distant),
        ]
      : [
          mesh(g, depthPass, 0, {}, { colorWrite: false }),
          mesh(g, front, 2, {}, { transparent: true, depthWrite: false }),
        ];
    const rows = new T.InstancedBufferAttribute(new Float32Array(max), 1);
    g.setAttribute("rowID", rows);
    const batch = { g, layers, buf, rows, rod, count: 0 };
    for (const m of layers) {
      m.userData.rod = rod;
      if (!back) m.layers.set(1);
    }
    groups.push(batch);
    return batch;
  }

  // 윗층에 있는 회색 결정은 초점이 맞을 때도 끝의 모따기와 뿌리가 보인다.
  // 카메라와 무관하게 결정의 높이로 고르므로 확대 도중 메시가 바뀌지 않는다.
  const top=instanced(path.clone(),128,true);
  const topRod=instanced(prismPath.clone(),32,true,true);
  const field = instanced(pale, 512, true),
    heroes = instanced(path, 110);
  const near = fine.map(g => instanced(g, 5));
  const rods = instanced(slender, 240, true, true);
  const sticks = instanced(prismPath, 32, false, true);
  function put(
    k,
    p,
    shade,
    alpha,
    spark = 0,
    flash = 0,
    scale = 1,
    width = 1,
    prev = far,
    next = far,
    litA = 0,
    litB = 0,
    L = p.L,
  ) {
    if (alpha < 0.003 || scale < 0.005) return;
    const rod=p.a.length===2;
    if (k===field && uniforms.solid.value && p.c[2]+p.L*.53 > -3.53) {
      k=rod?topRod:top;
    } else if (rod) k=k===field?rods:sticks;
    k.rows.array[k.count] = local.add(p, shade, alpha, width);
    const buf = k.buf.array,
      i = k.count++ * 24;
    buf.set(p.b[0], i);
    buf[i + 3] = L;
    buf.set(p.b[2], i + 4);
    buf[i + 7] = shade;
    buf.set(p.c, i + 8);
    buf[i + 11] = alpha;
    buf[i + 12] = spark;
    buf[i + 13] = flash;
    buf[i + 14] = scale;
    buf[i + 15] = width;
    buf.set(prev, i + 16);
    buf[i + 19] = litA;
    buf.set(next, i + 20);
    buf[i + 23] = litB;
  }

  const shells = Array.from({ length: 2 }, () => {
    const u = {
      color: uni(rgb(ctx.dark ? "#c6b4d6" : "#815d91")),
      show: uni(0),
      radius: uni(1),
      other: uni(new T.Vector4()),
    };
    return [T.BackSide, T.FrontSide].map((side, i) =>
      mesh(sphere, membrane, i ? 4 : 1, u, { transparent: true, depthWrite: false, side }),
    );
  });
  for (const pair of shells) for (const m of pair) m.layers.set(1);
  let ns = 0;
  function shell(c, r, alpha, mate = null) {
    if (alpha < 0.003 || r < 0.02) return;
    const pair = shells[ns++],
      u = pair[0].material.uniforms;
    u.radius.value = r;
    u.show.value = alpha;
    u.other.value.set(...(mate?.c ?? far), mate?.L ?? 0);
    for (const m of pair) {
      m.visible = true;
      m.position.set(...c);
      m.scale.setScalar(r);
    }
  }

  // die.py에서 내보낸 한 벌은 기판 두 층과 양쪽의 전극, 윗면, 접합선이다.
  const parts = Array.from({length:2*chip.length}, (_,j)=>{
    const i=j%chip.length;
    const kind=i<2?i:2+(i-2)%3;
    return mesh(chip[i],metal,-1,{
      lit:uni(0), port:uni(new T.Vector3()), padCenter:uni(new T.Vector2()), part:uni(kind)
    },{},distant);
  });
  function vessel(a,left,right,road,origin=[0,0],slot=0){
    if(a<.002)return;
    const [x,y]=origin;
    bounds.set(33,17,24.1);
    uniforms.rows.value=Math.hypot(x,y);
    uniforms.shift.value.set(Math.abs(x),Math.abs(y));
    const inlet=road?.parts[0].at(0) || [x-33,y,1.5];
    const outlet=road?.parts.at(-1).at(1) || [x+33,y,1.5];
    for (let i=0; i<chip.length; i++) {
      const m=parts[slot*chip.length+i], u=m.material.uniforms;
      m.visible=true;
      m.position.set(x,y,0);
      m.scale.setScalar(8);
      u.padCenter.value.set(x,y);
      u.lit.value=i<2 ? 0 : i<5 ? left : right;
      u.port.value.set(...(i<5 ? inlet : outlet));
    }
  }
  let ratio;
  function begin(overlap = false, room = ctx.room) {
    sheet2.visible = overlap;
    ratio = renderer.getPixelRatio();
    screen.set(ctx.W * ratio, ctx.H * ratio);
    bounds.set(500, 500, 500);
    uniforms.rows.value = 0;
    uniforms.shift.value.set(0,0);
    uniforms.panes.value.set(0,0);
    const floor=(room.y + room.h)/ctx.H;
    const fade=Math.min(ctx.small ? .167 : .225, .55*room.h/ctx.H);
    // 넓은 화면에서는 글상자 자체가 뒷줄을 비춘다.
    mask.set(floor-fade*.76, floor+fade*.41, ctx.small ? 1 : 0);
    uniforms.entry.value = 0;
    local.begin();
    for (const k of groups) k.count = 0;
    for (const pair of shells) for (const m of pair) m.visible = false;
    ns = 0;

    for (const b of parts) b.visible = false;
    uniforms.solid.value = 0;
    uniforms.fog.value = 0.85;
    pulse.set(...far);
    tail.set(...far);
  }
  function illuminate(r, spread) {
    pulse.set(...r.p);
    tail.set(...r.tail);
    uniforms.pressure.value = r.load;
    uniforms.spread.value = spread;
  }
  function finish() {
    for (const k of groups) {
      for (const layer of k.layers) layer.visible = k.count > 0;
      if (!k.count) continue;
      k.rows.needsUpdate = true;
      k.g.instanceCount = k.count;
      k.buf.clearUpdateRanges();
      k.buf.addUpdateRange(0, k.count * 24);
      k.buf.needsUpdate = true;
    }

    sheet.visible = field.count > 0 || rods.count > 0 || top.count > 0 || topRod.count > 0 || parts.some(m => m.visible);
    // 최종 화면에서 렌즈를 거쳐 모이는 표본보다 훨씬 작은 화소는 미리 합친다.
    // 배경보다 앞줄에 더 많은 화소를 두어 접촉의 세부를 남긴다.
    const dense = !ctx.small && ratio > 1.6;
    const area = ctx.W * ctx.H;
    const limit = dense ? Math.min(2220000, Math.max(area, 1296000)) : 2220000;
    // 기판의 얇은 접합선도 여러 위치에서 읽는다. 창이 커져도 중간 그림의
    // 총 화소 수를 제한하고 무대의 캔버스 자체는 기기 화소비를 따른다.
    const ratio2 = Math.min(Math.max(ratio,1.5), ctx.small ? 2 : 1.65, Math.sqrt(limit / area));
    const samples = dense || ctx.small ? 2 : 4;
    if (samples !== target.samples) {
      target.dispose();
      target.samples = samples;
    }
    target.setSize(Math.round(ctx.W * ratio2), Math.round(ctx.H * ratio2));
    uniforms.panelPixels.value.set(target.width, target.height);
    effects.prepare(local.update(),parts);
    uniforms.fog.value *= ratio;
    uniforms.magnification.value = ratio;
    renderer.setRenderTarget(target);
    if (sheet.visible) {
      renderer.render(distant, camera);
      focus.setSize(Math.ceil(ctx.W/2),Math.ceil(ctx.H/2));
      renderer.setRenderTarget(focus);
      renderer.render(pupil,camera);
    } else renderer.clear();
    frontSheet.visible = !!(heroes.count || sticks.count || ns || near.some(k=>k.count));
    const pixels = dense ? Math.min(3200000, Math.max(1.38 * area, 1800000)) : 3200000;
    const filmRatio = Math.min(Math.max(ratio,1.65), Math.sqrt(pixels / area));
    if (frontSheet.visible) {
      film.setSize(Math.round(ctx.W*filmRatio),Math.round(ctx.H*filmRatio));
      screen.set(film.width,film.height);
      const maskBefore=camera.layers.mask;
      renderer.setRenderTarget(film);
      camera.layers.set(1);
      renderer.render(scene,camera);
      camera.layers.mask=maskBefore;
      screen.set(ctx.W*ratio,ctx.H*ratio);
    }
    present.visible = dense;
    sheet.layers.set(dense ? 2 : 0);
    frontSheet.layers.set(dense ? 2 : 0);
    sheet2.layers.set(dense ? 2 : 0);
    if (dense) {
      const k = Math.min(filmRatio, ratio);
      resolved.setSize(Math.round(ctx.W * k), Math.round(ctx.H * k));
      screen.set(resolved.width, resolved.height);
      uniforms.fog.value *= k / ratio;
      uniforms.magnification.value = k;
      const maskBefore = camera.layers.mask;
      camera.layers.set(2);
      renderer.setRenderTarget(resolved);
      renderer.render(scene, camera);
      camera.layers.mask = maskBefore;
    }
    renderer.setRenderTarget(null);
  }
  function dispose() {
    for (const m of meshes) m.material.dispose();
    for (const g of new Set(meshes.map(m => m.geometry))) g.dispose();
    local.dispose();
    effects.dispose();
    target.dispose();
    still.dispose();
    resolved.dispose();
    film.dispose();
    focus.dispose();
    grain.dispose();
  }
  return {
    put,
    field,
    heroes,
    near,
    begin,
    finish,
    hold,
    invalidate() { lastKey = undefined; },
    vessel,
    shell,
    mask,
    illuminate,
    uniforms,
    dispose,
  };
}
