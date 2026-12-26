/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/optics.js by integration/port-topics.mjs. Edit it there. */
import {aperture} from "./aperture.js";
import {fieldGLSL,underwater} from "./liquid-field.js";
import { vert, frag, bondVert, bondFrag, depthFrag } from "./shade.js";

import { instruments } from "./instruments.js";
import { models, surfaceVert } from "./surfaces.js";
import { neighbors } from "./neighbors.js";

// 여섯 장면에서 가장 많이 겹치는 순간은 131개다. 여러 장면을 급히
// 건너뛸 때를 위해 여유를 두고 조명 표의 너비를 2048로 맞춘다.
export const STRIDE = 36, MAX = 448;
const { min, max, sin, cos, PI } = Math;

/* 한 번에 뒤쪽 물, 초점을 맞춘 물, 수소 결합을 각 한 묶음으로 그린다.
   뒤쪽 물은 그 자체가 앞쪽 물의 굴절용 텍스처다. 바탕색을 섞지 않는다. */
export async function optics(ctx, { T, renderer, camera, scene }, shared, blend, bytes, surfaces, gauges) {
  shared.uMargin={value:new T.Vector3()};
  const field=await underwater(ctx,T,renderer,shared);
  const shapes=models(T,bytes);
  const {lamp,update}=neighbors(T,MAX,STRIDE,ctx,surfaces);
  Object.assign(shared,lamp.uniforms);
  shared.waterBasis={value:new T.Vector3(...surfaces.water[1])};
  shared.nitrogenBasis={value:new T.Vector3(surfaces.ammonia[1][0],surfaces.ammonia[2][1],0)};
  shared.finish={value:new T.Vector4(...["lacquer","water","jade","skin"].map(k=>surfaces.finish[k][0]))};
  const rear = new T.Scene(), target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const apart = { ...shared, uRatio: { value: 1 }, uRear: { value: null } };
  shared.uRear = { value: target.texture };
  const softField={value:false},hasRear={value:false};
  const plate = new T.Mesh(new T.PlaneGeometry(2, 2), new T.RawShaderMaterial({
    ...blend, uniforms: { ...shared, source: shared.uRear, softField, hasRear },
    vertexShader: `precision highp float; in vec3 position; out vec2 p;
      void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader: `precision highp float; uniform sampler2D source; in vec2 p;
      ${fieldGLSL}
      uniform vec3 uMargin;
      uniform bool softField,hasRear;
      uniform float uArrival;
      out vec4 c;
      void main(){
        float a=uArrival*(1.-smoothstep(uMargin.x,uMargin.y,1.-p.y)*(1.-uMargin.z));
        if(a<.001)discard;
        vec4 water=hasRear ? texture(source,p) : vec4(0.);
        if(softField){
          c=water*a;
          return;
        }
        c=vec4(field(p,0.)*(1.-water.a)+water.rgb,1.)*a;
      }`,
  }));
  plate.frustumCulled = false;
  plate.renderOrder = -2;
  scene.add(plate);
  // 초점이 가장 멀어지는 동안 보이는 배경의 세부는 이미 원본의
  // 네 화소 이상에 걸쳐 퍼졌다. 이 구간에는 뒤쪽 분자층에 배경을 먼저 담는다.
  // 앞쪽 원자와 결합의 표면, 법선, 깊이는 계속 원래 해상도에서 구한다.
  const bokeh=new T.Mesh(plate.geometry,new T.RawShaderMaterial({
    ...blend, uniforms:apart, defines:{PULL_FOCUS:1},
    vertexShader:plate.material.vertexShader,
    fragmentShader:`precision highp float; in vec2 p;
      ${fieldGLSL}
      out vec4 c;
      void main(){c=vec4(field(p,0.),1.);}`,
  }));
  bokeh.frustumCulled=false;
  bokeh.renderOrder=-3;
  bokeh.visible=false;
  rear.add(bokeh);

  function attributes(geo){
    const ib = new T.InstancedInterleavedBuffer(new Float32Array(MAX * STRIDE), STRIDE);
    ib.setUsage(T.DynamicDrawUsage);
    ["s0", "s1", "s2", "s3", "bb", "ca", "cg", "cf", "neighbor"].forEach((name, i) => {
      geo.setAttribute(name, new T.InterleavedBufferAttribute(ib, 4, 4 * i));
    });
    return ib;
  }
  function batch(type,distant=false) {
    const back=type==="rear", bond=type==="link";
    const geo = new T.InstancedBufferGeometry();
    if(!back) shapes[type](geo,distant);
    else {
      const octagon = Array.from({ length: 16 }, (_, i) =>
        (i % 2 ? sin : cos)(((i >> 1) + .5) * PI / 4) / cos(PI / 8));
      octagon.push(0,0);
      geo.setAttribute("q", new T.Float32BufferAttribute(octagon, 2));
      geo.setIndex(Array.from({length:8},(_,k)=>[8,k,(k+1)%8]).flat());
    }
    const ib=attributes(geo);
    const mesh = new T.Mesh(geo, new T.RawShaderMaterial({
      ...blend, depthTest: !back, depthWrite: false,
      uniforms: back ? apart : shared, defines: back ? { REAR: 1 } : bond ? {} : { MODEL:1, [type.toUpperCase()]:1 },
      vertexShader: (bond ? bondVert : back ? vert : surfaceVert).replace("/* CYCLES */",lamp.glsl),
      fragmentShader: (bond ? bondFrag : frag).replace("/* CYCLES */",
        ("#define STUDIO_INTERPOLATE\nin vec4 vStudioIrradiance;\n"+
          (back || bond ? "" : "#define STUDIO_VERTEX_RAYS\nin vec4 vStudioThrough;\n"))+lamp.glsl),
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = bond ? 3 : 2;
    (back ? rear : scene).add(mesh);
    // 흐려진 표면은 색을 섞을 수 있지만 깊이를 기록할 수 없다. 재질과
    // 해상도, 인스턴스 순서에 관계없이 불투명한 면의 깊이만 먼저 구한다.
    let solid=null;
    if(!back && !bond) {
      const hull=new T.InstancedBufferGeometry();
      shapes[type](hull,distant);
      attributes(hull);
      solid=new T.Mesh(hull,new T.RawShaderMaterial({
        ...blend, depthTest:true, depthWrite:true, colorWrite:false,
        // 두 번 투영할 때 깊이가 한 단위 다르게 반올림되어도 자기 면을 가리지 않는다.
        polygonOffset:true,polygonOffsetFactor:0,polygonOffsetUnits:1,
        defines:{[type.toUpperCase()]:1,DEPTH_ONLY:1},
        vertexShader:surfaceVert,fragmentShader:depthFrag
      }));
      solid.frustumCulled=false;
      solid.renderOrder=1.9;
      solid.userData.depthOnly=true;
      scene.add(solid);
    }
    return { geo, ib, mesh, solid };
  }
  const behind=batch("rear"), middle=batch("water",true), near=batch("water"), links=batch("link");
  const distantLinks=batch("link",true);
  const distantAtoms=batch("atom",true), spheres=batch("atom"), ammonia=batch("ammonia"), farAmmonia=batch("ammonia",true);
  const groups = [behind, middle, near, links, distantLinks, distantAtoms, spheres, ammonia, farAmmonia];
  // 한 장면 안에서는 수소가 결합의 끝을 가려야 한다. 이전 장면을 다 그린 뒤
  // 색은 남기고 깊이만 한 번 비워, 두 장면이 서로의 윤곽을 잘라내지 않게 한다.
  let separateDepth=false;
  function beginCurrent(renderer) {
    if (!separateDepth) return;
    // 직전에 그린 수소 결합이나 껍질은 깊이 쓰기를 꺼 둔다.
    renderer.state.buffers.depth.setMask(true);
    renderer.clearDepth();
    separateDepth=false;
  }
  const fading = new Map([
    [middle, batch("water",true)], [near, batch("water")],
    [distantAtoms,batch("atom",true)], [spheres, batch("atom")], [ammonia, batch("ammonia")], [farAmmonia,batch("ammonia",true)],
    [links, batch("link")], [distantLinks, batch("link",true)],
  ]);
  for (const [source, fade] of fading) {
    source.mesh.onBeforeRender=beginCurrent;
    if(source.solid){
      source.solid.onBeforeRender=beginCurrent;
      fade.solid.renderOrder=1.1;
    }
    fade.mesh.renderOrder = 1 + source.mesh.renderOrder / 10;
    groups.push(fade);
  }
  const marks=instruments(T,scene,lamp,blend,gauges);

  const iris=aperture(T,renderer,scene,camera,blend,groups,ctx);
  // 처음 나타나는 순간에 아르곤, 이웃 분자, 조리개의 셰이더를 번역하지 않는다.
  async function prepare(){
    if(renderer.compileAsync && !ctx.still)
      await Promise.all([renderer.compileAsync(scene,camera),renderer.compileAsync(rear,camera)]);
  }
  const W = STRIDE;
  const rows=[];
  let clearRear=true;
  const frustum=new T.Frustum(), clip=new T.Matrix4(), bound=new T.Sphere();
  function draw(S, order, depth, firstCurrent, focus, scale, speed, wide, dense) {
    separateDepth=firstCurrent>0;
    const pull=shared.uFrame.value.z;
    plate.visible=shared.uArrival.value>0.;
    // 최소 두 단계 이상 흐린 동안만 작은 배경층을 사용한다.
    softField.value=bokeh.visible=pull>.215 && pull<.83;
    // 뒤쪽 층은 초점을 벗어난 분자와 안개다. 깊이에 의한 흐림 안에서만 줄인다.
    const pr = renderer.getPixelRatio(), ratio = ctx.small ? .40 : min(.415,.74/pr);
    const w = Math.round(ctx.W * pr), h = Math.round(ctx.H * pr);
    const tw=max(1,Math.round(w*ratio)),th=max(1,Math.round(h*ratio));
    if(target.width!==tw || target.height!==th){
      target.setSize(tw,th);
      clearRear=true;
    }
    apart.uRatio.value = w / target.width;
    for (const group of groups) {
      group.geo.instanceCount=0;
      if(group.solid)group.solid.geometry.instanceCount=0;
    }
    // 시야 밖의 물도 빛을 가린다. 이웃을 모두 찾은 뒤 그릴 면만 추린다.
    update(S,order,marks);
    frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    order.sort((a, b) => depth[b] - depth[a]);
    for (const i of order) {
      const q = i * W, type = S[q + 28];
      if (S[q + 27] < .012) continue;
      // 초점을 벗어난 물은 뒤쪽 굴절 영상에 함께 담는다.
      const back=(S[q+23]<.25 && (S[q+29]>=.078 || (S[q+30] || S[q+27])<.67));
      if(!back) {
        bound.center.fromArray(S,q+16);
        bound.radius=S[q+19]+(type===2 ? .38 : .20);
        if(!frustum.intersectsSphere(bound))continue;
      }
      const unit=1/(shared.uPx.value*Math.max(.1,depth[i]));
      const faintLink=S[q+27]<.61 || (S[q+27]<1.05 && unit<45);
      const fine=S[q+23]>=.81 && unit>92;
      const source=type===2 ? (faintLink?distantLinks:links) : back ? behind :
        S[q+15]>0 ? (fine ? ammonia : farAmmonia) : S[q+7]>0 ? (fine ? near : middle) :
        S[q+23]<.8 ? distantAtoms : spheres;
      const group=i<firstCurrent && source!==behind ? fading.get(source) : source;
      const row=rows[i]??=S.subarray(q,q+W);
      group.ib.array.set(row,W*group.geo.instanceCount++);
      if(group.solid && S[q+23]===1 && S[q+27]===1) {
        const hull=group.solid.geometry;
        hull.attributes.s0.data.array.set(row,W*hull.instanceCount++);
      }
    }
    for (const {mesh,solid} of groups) {
      upload(mesh);
      if(solid)upload(solid);
    }
    // 뒤쪽 물이 사라진 첫 프레임에 한 번 비워야 앞쪽 분자에 지난 상이 비치지 않는다.
    hasRear.value=bokeh.visible || behind.mesh.visible;
    if(hasRear.value || clearRear){
      const previous = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.render(rear, camera);
      renderer.setRenderTarget(previous);
      clearRear=hasRear.value;
    }
    // 아르곤이 겹칠 때는 깊이와 색을 한 번씩만 구한다. 전체 캔버스와 배경은
    // 원래 해상도를 유지한다. 표지와 포개지는 동안에는 이 단계를 쓰지 않는다.
    const sharp=dense && !ctx.small && pr>1.5;
    const resolution=ctx.small?.87:min(.87,1.52/pr);
    shared.uRatio.value=1/resolution;
    iris.draw(focus||sharp,scale,speed,wide,resolution,sharp);
    shared.uRatio.value=1;
  }
  function upload(mesh){
    const geo=mesh.geometry;
    mesh.visible=geo.instanceCount>0;
    if(!mesh.visible)return;
    const ib=geo.attributes.s0.data;
    ib.clearUpdateRanges();
    ib.addUpdateRange(0,STRIDE*geo.instanceCount);
    ib.needsUpdate=true;
  }
  function dispose() {
    for (const {solid} of groups) if(solid) {
      solid.removeFromParent();
      solid.material.dispose(); solid.geometry.dispose();
    }
    for (const mesh of [plate, ...groups.map(g => g.mesh)]) {
      mesh.removeFromParent(); mesh.material.dispose(); mesh.geometry.dispose();
    }
    bokeh.removeFromParent(); bokeh.material.dispose();
    iris.dispose(); field.dispose(); marks.dispose(); lamp.dispose(); target.dispose();
  }
  return { draw, marks, prepare, dispose, clear:marks.clear,field:field.set };
}
