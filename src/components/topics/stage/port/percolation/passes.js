/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/passes.js by integration/port-topics.mjs. Edit it there. */
import {wireDepth,wireImage} from "./optics.js";
// 먼 결정과 막대의 Blender 메시로 주광에서 본 깊이와 전극 안쪽 거울상을 만든다.
export function passes(ctx, gl, sources, groups, uniforms, depth, mirror) {
  const { T, renderer, camera } = gl;
  const light = new T.OrthographicCamera(-62, 62, 62, -62, 1, 201);
  const key = new T.Vector3(-.487711, -.527525, .696732).normalize();
  const plane = new T.Vector4(), transform = new T.Matrix4();
  const atlas = new T.WebGLRenderTarget(1, 1, { minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  const panels = Array.from({ length: 3 }, () => new T.WebGLRenderTarget(1, 1));
  Object.assign(uniforms, {
    keyMap: { value: atlas.texture }, keyView: { value: transform }, keyDirection: { value: key },
    mirrorPlane: { value: plane }, panelPixels: { value: new T.Vector2() },
    onLeft: { value: panels[0].texture }, onRight: { value: panels[1].texture }, onBase: { value: panels[2].texture },
  });
  const world = new T.Scene();
  const matte = new T.ShaderMaterial({ ...depth, uniforms });
  const silver = new T.ShaderMaterial({ ...mirror, uniforms, side: T.BackSide });
  const proxies = sources.map((source, kind) => {
    const g = new T.InstancedBufferGeometry();
    g.setIndex(source.index);
    for (const name of ["position", "normal", "arm"]) g.setAttribute(name, source.attributes[name]);
    const buf = new T.InstancedInterleavedBuffer(new Float32Array(512 * 24), 24);
    buf.setUsage(T.DynamicDrawUsage);
    for (const [i, name] of ["ex", "ez", "center", "tone", "before", "after"].entries()) {
      g.setAttribute(name, new T.InterleavedBufferAttribute(buf, 4, i * 4));
    }
    const identity = new T.InstancedBufferAttribute(new Float32Array(512), 1);
    g.setAttribute("rowID", identity);
    const obj = new T.Mesh(g, matte);
    obj.frustumCulled = false;
    world.add(obj);
    return {kind, g, buf, identity, obj};
  });
  const previousBounds = new T.Vector3(), lastView = new T.Matrix4();
  const projection = new T.Matrix4(), corner = new T.Vector3();
  let lastCount = -1, lastRows = -1;
  function cover(panel, i, b, rows) {
    const { width: w, height: h } = panel;
    let left = w, low = h, right = 0, high = 0;
    for (let a = -1; a <= 1; a += 2)
      for (let c = -1; c <= 1; c += 2) {
        if (i === 2) corner.set(a * (b.x + rows + 13), c * (b.y + rows + 6), -b.z - 0.04);
        else corner.set(plane.w, a * (b.y + .4), c * (b.z + rows + .4));
        corner.applyMatrix4(projection);
        const x = ((1 + corner.x) * w) / 2, y = ((1 + corner.y) * h) / 2;
        left = Math.min(left, x);
        right = Math.max(right, x);
        low = Math.min(low, y);
        high = Math.max(high, y);
      }
    if (right < 0 || left > w || high < 0 || low > h) return false;
    left = Math.max(0, Math.floor(left) - 3);
    low = Math.max(0, Math.floor(low) - 3);
    panel.scissor.set(left, low, Math.min(w, Math.ceil(right)+3)-left, Math.min(h, Math.ceil(high)+3)-low);
    panel.scissorTest = true;
    return true;
  }
  light.position.copy(key).multiplyScalar(101);
  light.up.set(0, 0, 1);
  light.lookAt(0, 0, 0);
  light.updateMatrixWorld();
  transform.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
  // 접합선이 안쪽 전극과 바깥 단자에 드리우는 그림자와, 금속에 비친 선을 따로 그린다.
  const rig=new T.Scene(), conductors=[];
  const castMetal=new T.ShaderMaterial(wireDepth);
  function mountMetal(parts){
    if(!conductors.length){
      for(const [index,part] of parts.entries()){
        if(index%8<2)continue;
        const material=new T.ShaderMaterial({...wireImage, uniforms:part.material.uniforms, side:T.BackSide});
        const copy=new T.Mesh(part.geometry,material);
        copy.frustumCulled=false;
        copy.scale.setScalar(8);
        rig.add(copy);
        conductors.push({part,copy});
      }
    }
    for(const {part,copy} of conductors){
      copy.visible=part.visible;
      copy.position.copy(part.position);
    }
  }
  function drawMetal(cam,material){
    const auto=renderer.autoClear;
    renderer.autoClear=false;
    rig.overrideMaterial=material;
    renderer.render(rig,cam);
    renderer.autoClear=auto;
  }
  function prepare(changed,parts) {
    const size = ctx.small ? 640 : 1280, b = uniforms.bounds.value, rows = uniforms.rows.value;
    const depthChanged = changed || atlas.width !== size || !previousBounds.equals(b) || lastRows !== rows;
    const count = b.x >= 45 ? 0 : 3;
    if (depthChanged) {
      const span = rows ? 111 : 62;
      light.left = light.bottom = -span;
      light.right = light.top = span;
      light.updateProjectionMatrix();
      transform.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse);
    }
    projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    let redraw = depthChanged || lastCount !== count || !projection.equals(lastView);
    if (!depthChanged && !count) return;
    if (count) mountMetal(parts);
    for (const {kind, g, buf, identity, obj} of proxies) {
      let n = 0;
      for (const k of groups) {
        if (!k.count || +k.rod !== kind) continue;
        if (!redraw) for (let j = 0; j < k.count; j++) {
          if (buf.array[(n+j)*24+7] !== k.buf.array[j*24+7]) {
            redraw = true;
            break;
          }
        }
        buf.array.set(k.buf.array.subarray(0,k.count*24), n*24);
        identity.array.set(k.rows.array.subarray(0,k.count), n);
        n += k.count;
      }
      obj.visible = n > 0;
      g.instanceCount = n;
      if (n) {
        buf.clearUpdateRanges();
        buf.addUpdateRange(0, n*24);
        buf.needsUpdate = identity.needsUpdate = true;
      }
    }
    lastView.copy(projection);
    lastCount = count;
    lastRows = rows;
    if (depthChanged) {
      previousBounds.copy(b);
      atlas.setSize(size,size);
      world.overrideMaterial = matte;
      renderer.setRenderTarget(atlas);
      renderer.render(world, light);
      if(count) drawMetal(light,castMetal);
    }
    if (count && redraw) {
      world.overrideMaterial = silver;
      const w = ctx.small ? 288 : 576, h = Math.max(1, Math.round((w * ctx.H) / ctx.W));
      for (let i = rows ? 2 : 0; i < count; i++) {
        if (i === 2) plane.set(0,0,1,-b.z-.04);
        else plane.set(1,0,0,(i ? 1 : -1)*b.x);
        panels[i].setSize(w,h);
        if (!cover(panels[i],i,b,rows)) continue;
        renderer.setRenderTarget(panels[i]);
        renderer.render(world,camera);
        if(i===2) drawMetal(camera,null);
      }
    }
    renderer.setRenderTarget(null);
  }
  function dispose() {
    atlas.dispose();
    for (const p of panels) p.dispose();
    matte.dispose();
    silver.dispose();
    castMetal.dispose();
    for(const {copy} of conductors) copy.material.dispose();
    for (const {g} of proxies) g.dispose();
  }
  return { prepare, dispose };
}
