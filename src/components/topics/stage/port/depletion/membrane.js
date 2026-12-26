/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/membrane.js by integration/port-topics.mjs. Edit it there. */
/* 끊기지 않은 지질 이중층. 표지(topics/depletion/lipids.py)와 같은 지질을 같은 자리에 놓는다. 길이는 nm이다.
   자른 면에 가까운 지질만 머리와 꼬리를 낱낱이 세우고, 먼 곳은 같은 배치를 구운 무늬로 칠한다. */
const TILE = [40, 12], MID = -2.15, HEAD = 1.76, KEEP = 0.58, FRONT = [0, 1, 2, 3, 8];
/* 두 나선의 축. 막 가운데에서의 자리와, 1 nm 올라갈 때 옆으로 가는 거리이다(integrin_tm.py) */
const HELIX = [[-2.445, -1.638, 0.054, -0.11], [-1.674, -1.587, -0.193, 0.446]];
/* 자른 면이 나선 사이에서 지나는 자리. 사슬의 발이 막 밖에 놓이지 않게 정했다 */
const CAPES = [[10, -0.5], [43, -0.6], [48.8, -0.5], [93.5, 1], [101, 0.1], [117.3, 0.1], [123, -0.4], [155, -0.2]];

export const swell = (x, y, t) => 0.2 * Math.sin(0.135 * x + 0.05 * y + 0.24 * t) + 0.13 * Math.sin(-0.071 * x + 0.16 * y + 1.3 - 0.19 * t) + 0.07 * Math.sin(0.3 * x - 0.11 * y + 0.6 + 0.31 * t);
export const SWELL = `uniform float uTime, uWave;
float swell(vec2 q){ return uWave*(.2*sin(.135*q.x+.05*q.y+.24*uTime)+.13*sin(-.071*q.x+.16*q.y+1.3-.19*uTime)+.07*sin(.3*q.x-.11*q.y+.6+.31*uTime)); }`;
export const COAST = `uniform highp sampler2D uCoast;
float coast(float x){ float s=clamp(x*2.,0.,319.9); int i=int(s); return mix(texelFetch(uCoast,ivec2(i,0),0).r,texelFetch(uCoast,ivec2(i+1,0),0).r,fract(s)); }`;

/* 점들을 지나며 넘치지 않는 단조 삼차 곡선. lipids.py의 coast와 같다 */
function curve(points) {
  const p = points.sort((a, b) => a[0] - b[0]).filter((q, i, all) => !i || q[0] - all[i - 1][0] > 0.4), n = p.length - 1;
  const h = [], d = [], m = new Array(n + 1).fill(0);
  for (let i = 0; i < n; i++) { h.push(p[i + 1][0] - p[i][0]); d.push((p[i + 1][1] - p[i][1]) / h[i]); }
  for (let i = 1; i < n; i++) if (d[i - 1] * d[i] > 0) { const w = 2 * h[i] + h[i - 1], v = h[i] + 2 * h[i - 1]; m[i] = (w + v) / (w / d[i - 1] + v / d[i]); }
  let i = 0;
  return (x) => {                                   // x가 커지는 차례로 부른다
    if (x <= p[0][0]) return p[0][1];
    if (x >= p[n][0]) return p[n][1];
    while (x > p[i + 1][0]) i++;
    const t = (x - p[i][0]) / h[i], s = 1 - t;
    return p[i][1] * (1 + 2 * t) * s * s + p[i + 1][1] * t * t * (3 - 2 * t) + h[i] * (m[i] * t * s * s - m[i + 1] * t * t * s);
  };
}

export function bilayer({ T, U, dress, scene, bytes, box, small, dark, dense, tint, tintUniforms, sculpt }) {
  const lin = (h) => new T.Color(h), n = bytes.byteLength / 20, half = n / 2, view = new DataView(bytes);
  const lipid = Array.from({ length: n }, (_, i) => {
    const s = (k) => view.getInt8(20 * i + 4 + k);
    const tail = (k) => ({ o: [s(k) / 100, s(k + 1) / 100], len: 1.25 + s(k + 2) / 200, b: [s(k + 3) / 100, s(k + 4) / 100], c: [s(k + 5) / 100, s(k + 6) / 100] });
    return { x: view.getInt16(20 * i, true) / 800, y: view.getInt16(20 * i + 2, true) / 800, size: 1 + s(0) / 500, tails: [tail(1), tail(8)], side: i < half ? 1 : -1, phase: (i * 2.399963) % 6.2832 };
  });

  /* 자른 면의 자리. 0.5 nm마다 적어 셰이더가 읽는다 */
  const line = new Float32Array(321), lineT = new T.DataTexture(line, 321, 1, T.RedFormat, T.FloatType);
  U.uCoast.value = lineT;
  const coastAt = (x) => { const s = Math.min(319.9, Math.max(0, 2 * x)), i = Math.floor(s); return line[i] + (line[i + 1] - line[i]) * (s - i); };

  /* 먼 곳의 무늬. 머리의 법선과 높이를 지질의 자리 그대로 굽는다 */
  const res = small ? 16 : 32, w = TILE[0] * res, hgt = TILE[1] * res, px = new Uint8Array(4 * w * hgt).fill(0);
  for (let i = 0; i < w * hgt; i++) px.set([128, 128, 255, 0], 4 * i);
  for (let k = 0; k < half; k++) {
    const { x, y, size } = lipid[k], R = 0.42 * size, r = Math.ceil(R * res);
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) {
      const X = Math.round(x * res) + a, Y = Math.round(y * res) + b, dx = (X / res - x) / R, dy = (Y / res - y) / R, z = Math.sqrt(1 - dx * dx - dy * dy);
      const j = 4 * (((Y + hgt) % hgt) * w + (X + w) % w);
      if (!(z * 255 > px[j + 3])) continue;
      px[j] = 128 + 127 * dx; px[j + 1] = 128 + 127 * dy; px[j + 2] = 128 + 127 * z; px[j + 3] = 255 * z;
    }
  }
  const weave = new T.DataTexture(px, w, hgt, T.RGBAFormat); Object.assign(weave, { wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: dense ? 1 : 4, needsUpdate: true });

  const uDeep = { value: 8 }, uHelix = { value: Array.from({ length: 10 }, () => new T.Vector4()) }, uFine = { value: 1 }, own = { ...tintUniforms, uFine, uDeep, uHelix, uWeave: { value: weave }, uInner: { value: lin(dark ? "#4A423F" : "#8F8377") } };
  const shade = "diffuseColor.rgb*=mix(.56,1.03,smoothstep(.0,.8,lit));";
  const skinM = dress(new T.MeshStandardMaterial({ color: dark ? "#C4BCB6" : "#E1D9D1", roughness: 0.5, envMapIntensity: 0.6 }), { uniforms: own,
    vertexLight:dense,vertexUniforms:dense?tint.patch:"",
    head: SWELL, place: "vec3 transformed=position; transformed.z+=swell(position.xy+vec2(80.,21.));",
    frag: `${dense?tint.patch:""}${COAST}\n${tint.head}\nuniform float uDeep,uFine; uniform vec3 uInner; uniform sampler2D uWeave;`, color: `if(vW.y<coast(vW.x)+uDeep-.1) discard; vec3 ray=vW-cameraPosition; vec2 hop=ray.xy/max(-ray.z,1e-3)*${(0.38 / 3).toFixed(3)}, at=vW.xy/vec2(40.,12.), gx=dFdx(at), gy=dFdy(at); vec4 wv=textureGrad(uWeave,at,gx,gy);
// 비스듬한 단면에서는 한 화소에 여러 지질이 들어간다.
float fine=uFine*(.34+.66*smoothstep(.12,.55,-normalize(ray).z));
// 글상자 안쪽으로 깊이 들어가면 층의 시차만 서서히 줄인다.
hop*=fine*smoothstep(-78.,0.,gl_FragCoord.y-uDeck);
if(fine>.32 && dot(hop,hop)>.00019) for(int k=1;k<4;k++){ if(1.-wv.a<float(k-1)*.333) break; at+=hop/vec2(40.,12.); wv=textureGrad(uWeave,at,gx,gy); } float lit=mix(.62,wv.a,fine); ${shade} diffuseColor.rgb=mix(uInner,diffuseColor.rgb,mix(.94,smoothstep(.0,.35,wv.a),fine)); ${tint.color(dense)}`, contact: dense?tint.vertex:tint.skinContact,
    // 평면의 이웃과 그림자는 위에서 정했다. 같은 방향의 확산광은 한 번만 읽는다.
    surface:`
      ${dense?tint.skinContact:""}
      vec3 N=studioSpace(worldN), V=studioSpace(worldV);
      vec2 uvLight=studioUV(N);
      vec3 sky=studioLayer(uvLight,5.);
      vec3 key=min(vec3(1.),studioLayer(uvLight,6.)/max(sky,vec3(.001)));
      float f=.04+.96*pow(1.-clamp(dot(N,V),0.,1.),5.);
      vec3 env=studioEnv(reflect(-V,N),roughnessFactor);
      vec3 energy=mix(diffuseColor.rgb*sky,env,f);
      outgoingLight=studioNeutral(energy*(1.-key*(1.-getShadowMask()))*response);
    ` });
  { const was = skinM.onBeforeCompile; skinM.onBeforeCompile = (s) => { was(s); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", "normal=normalize((viewMatrix*vec4(mix(vec3(0.,0.,1.),wv.xyz*2.-1.,mix(.35,1.,fine)),0.)).xyz);"); }; }
  const grid = dense ? 2 : 1;
  const skin = new T.Mesh(new T.PlaneGeometry(box[0],box[1]+48,80*grid,69*grid), skinM); skin.position.set(80, 21, MID + HEAD + 0.38); skin.receiveShadow = true;

  /* 머리 사이의 틈과 꼬리 뒤로 보이는 막의 속 */
  const deep = (extra) => dress(new T.MeshStandardMaterial({ color: dark ? "#3E3733" : "#83776B", roughness: 1, envMapIntensity: 0.35, side: T.DoubleSide }), extra);
  const inner = new T.Mesh(new T.PlaneGeometry(box[0],box[1]+48,80,69), deep({ head: SWELL, place: "vec3 transformed=position; transformed.z+=swell(position.xy+vec2(80.,21.));", frag: `${COAST}\nuniform float uDeep;`, uniforms: own, light: "", color: "float dl=vW.y-coast(vW.x); if(dl<.8||dl>uDeep+3.) discard;" }));
  inner.position.set(80, 21, MID + HEAD - 0.16);
  const wall = new T.Mesh(new T.PlaneGeometry(box[0], 1, 320, 1), deep({ head: `${SWELL}\n${COAST}`, normal: "vec3 objectNormal=vec3(0.,-1.,0.);", place: `vec3 transformed=vec3(position.x+80.,0.,0.); transformed.y=coast(transformed.x)+1.75; transformed.z=${MID}+position.y*${(2 * HEAD - 0.4).toFixed(2)}+swell(transformed.xy);`, light: "", color: "diffuseColor.rgb*=.8;" }));
  wall.frustumCulled = false;

  /* 가까운 지질. 자른 면이 움직이면 그 뒤에 있는 것만 골라 다시 담는다 */
  const STEM = `${SWELL}
attribute vec4 aHome; attribute vec3 aKeep;
uniform vec4 uHelix[10];
vec2 spread(vec2 q,float z){ int p=int(aKeep.x); if(p<0) return q; vec2 s=vec2(0.); for(int k=0;k<2;k++){ vec4 h=uHelix[2*p+k]; vec2 d=q-h.xy-h.zw*(z-(${MID})); s+=d*(sqrt(1.+${(KEEP * KEEP).toFixed(4)}/max(dot(d,d),1e-4))-1.); } return q+s; }
vec2 sway(){ return .055*vec2(sin(uTime*1.25+aKeep.z),cos(uTime*1.02+aKeep.z*1.7)); }`;
  const instanced = (g, count, sizes) => { const o = new T.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); for (const k in sizes) { const a = new T.InstancedBufferAttribute(new Float32Array(count * sizes[k]), sizes[k]); a.setUsage(T.DynamicDrawUsage); o.setAttribute(k, a); } o.instanceCount = 0; return o; };
  const ROOM = 2600, sizes = { aHome: 4, aKeep: 3 };
  const edgeG = instanced(sculpt("head"), ROOM, sizes), backG = instanced(sculpt("headBack"), ROOM, sizes);   // 단면에 드러난 머리와 그 뒤의 머리
  const headM = dress(new T.MeshStandardMaterial({ color: dark ? "#C4BCB6" : "#E1D9D1", roughness: 0.5, envMapIntensity: 0.6 }), { uniforms: own, vertexLight:true, head: `${STEM}\nvarying float vLit;`, normal: "vec3 objectNormal=normal; float hz=aHome.z>0.?MID_+HEAD_:MID_-HEAD_; vLit=max(aHome.z*objectNormal.z,(1.-smoothstep(.2,1.3,aKeep.y))*(.62-.75*objectNormal.y));".replaceAll("MID_", `(${MID})`).replaceAll("HEAD_", String(HEAD)),
    place: "vec3 transformed=vec3(spread(aHome.xy+sway(),hz),hz+swell(aHome.xy)+.05*sin(aKeep.z*3.1))+position*abs(aHome.w)*vec3(.42,.42,.38);", frag: `${tint.head}\nvarying float vLit; uniform float uFine;`, color: `float lit=mix(.62,vLit,.25+.75*uFine); ${shade} if(vW.z>-1.4){ ${tint.color()} }`, contact: tint.contact });
  const tailG = instanced(sculpt("tail"), 3600, { aHome: 4, aKeep: 3, aForm: 3, aBend: 4 });
  const tailM = dress(new T.MeshStandardMaterial({ color: dark ? "#827065" : "#ADA196", roughness: 0.62, envMapIntensity: 0.55, side: T.DoubleSide }), { uniforms: own, vertexLight:true, head: `${STEM}
attribute vec3 aForm; attribute vec4 aBend; varying float vDim;
vec3 chain(float u){ float z=${MID}+aHome.z*(${(HEAD - 0.2).toFixed(2)}-(aForm.z+.07)*u); vec2 q=aHome.xy+aForm.xy*(1.+.35*u)+aBend.xy*u*u+aBend.zw*sin(3.14159*u)+sway()*(1.+1.3*u); return vec3(spread(q,z),z+swell(aHome.xy)); }`,
    normal: `float tu=min(position.z,1.), tip=position.z>1.5?1.:0.; vec3 at=chain(tu), dirT=normalize(chain(tu+.06)-chain(tu-.06)); vec3 sx=normalize(cross(dirT,vec3(0.,1.,0.))), sy=cross(dirT,sx); vec3 out3=sx*position.x+sy*position.y; vec3 objectNormal=normalize(sx*normal.x+sy*normal.y+dirT*normal.z);
vDim=mix(1.,.34,smoothstep(.15,1.9,aKeep.y))*mix(.62,1.,smoothstep(.0,.35,tu));`,
    place: "vec3 transformed=at+(out3+dirT*.6*tip)*.096*aHome.w;", frag: "varying float vDim;", color: "diffuseColor.rgb*=vDim;", contact: "response*=.73+.27*vDim;" });
  const tails = new T.Mesh(tailG, tailM);
  // 앞에서 깊이를 먼저 쓴다. 그 뒤로 가려지는 평면과 지질 속면은 마지막에 그린다.
  skin.renderOrder=1; inner.renderOrder=2; wall.renderOrder=2; tails.renderOrder=1;
  for (const o of [skin, inner, wall, new T.Mesh(edgeG, headM), new T.Mesh(backG, headM), tails]) { o.receiveShadow = true; o.frustumCulled = false; scene.add(o); }

  let last = "";
  function update({ cut, section, post, theta, axes, edge, grain, from, to }) {
    const wide = grain > 7, f = Math.min(1, Math.max(0, (grain - 4) / 7)); uFine.value = f * f * (3 - 2 * f);   // 지질 하나가 몇 화소로 보이는지에 맞추어 무늬를 옅게 한다
    const points = CAPES.map((q) => [...q]);
    FRONT.forEach((i, k) => {
      const c = Math.cos(theta[i]), s = Math.sin(theta[i]), [x, y] = post[i];
      const rows = axes[i] || HELIX.map(([a, b, u, v]) => [x + a * c - b * s, y + a * s + b * c, u * c - v * s, u * s + v * c]);
      rows.forEach((r, j) => uHelix.value[2 * k + j].set(...r));
      const mid = (rows[0][0] + rows[1][0]) / 2, far = Math.max(rows[0][1], rows[1][1]) - 0.12;
      let exposed=1,notch=mid;
      if(edge[i]){
        const [home,angle,gain]=edge[i];
        const x0=home+.5*((HELIX[0][0]+HELIX[1][0])*Math.cos(angle)-(HELIX[0][1]+HELIX[1][1])*Math.sin(angle));
        notch=x0+(mid-x0)*gain*gain;
        exposed=gain;
      }
      points.push([notch-1.35,far*exposed],[notch+1.35,far*exposed]);
    });
    const bold = section > 0.01, bend = bold ? curve(points) : null, key = bold ? "" : `${cut.toFixed(3)}|${wide}|${Math.round(from)}|${Math.round(to)}`;
    if (!bold && key === last) return;
    last = key;
    for (let i = 0; i <= 320; i++) { const x = i / 2, ripple = 0.42 * Math.sin(0.23 * x + 1) + 0.3 * Math.sin(0.57 * x) + 0.18 * Math.sin(1.13 * x + 2); line[i] = cut + ripple * (1 - section) + (bold ? section * bend(x) : 0); }
    lineT.needsUpdate = true;
    const D = uDeep.value = wide ? (small ? 3.1 : 3.65) : 2.55, lo = Math.min(...line), hi = Math.max(...line) + D;
    // PlaneGeometry는 가장 먼 줄부터 한 줄에 80칸씩 담는다.
    // 잘린 단면 바깥의 줄은 화소마다 버리지 않고 그리기 전부터 제외한다.
    const stride=80*6;
    const end=y=>stride*Math.ceil((box[1]-y)/2);
    const start=stride*Math.floor((box[1]-hi-3.1)/2);
    skin.geometry.setDrawRange(0,grid*grid*end(lo+D-.2));
    inner.geometry.setDrawRange(start,end(lo+.7)-start);
    let b = 0; const S = tailG.attributes, sets = [edgeG, backG]; for (const g of sets) g.instanceCount = 0;
    // 위에서 내려다볼 때 절단면 전체가 카메라보다 앞에 있으면 멀리 있는 막만 그린다.
    if(cut < -38){
      tailG.instanceCount=0;
      return;
    }
    for (let j = Math.floor(lo / TILE[1]); j * TILE[1] < hi; j++) for (let i = 0; i < 4; i++) for (const q of lipid) {
      const x = q.x + i * TILE[0]; if (x < from || x > to) continue; const y = q.y + j * TILE[1], d = y - coastAt(x);
      if (d < 0 || d > (q.side > 0 ? D + .62 : 1.46) || y > box[1]) continue;
      let pair = -1;
      if (bold) { let best = 36; for (let k = 0; k < 5; k++) { const h = uHelix.value[2 * k], e = (h.x - x) ** 2 + (h.y - y) ** 2; if (e < best) { best = e; pair = k; } } }
      const grow = (0.7 + 0.3 * Math.min(1, d / 0.15)) * q.size;
      const g = sets[d < 1.48 ? 0 : 1], a = g.instanceCount;
      if (a < ROOM) { g.attributes.aHome.setXYZW(a, x, y, q.side, grow); g.attributes.aKeep.setXYZ(a, pair, d, q.phase); g.instanceCount++; }
      if (d < 1.43) for (const f of q.tails) if (b < 3600) { S.aHome.setXYZW(b, x, y, q.side, 1); S.aKeep.setXYZ(b, pair, d, q.phase); S.aForm.setXYZ(b, ...f.o, f.len); S.aBend.setXYZW(b++, ...f.b, ...f.c); }
    }
    tailG.instanceCount = b;
    for (const g of [...sets, tailG]) for (const k of ["aHome", "aKeep", "aForm", "aBend"]) { const q = g.attributes[k]; if (!q) continue; q.clearUpdateRanges(); q.addUpdateRange(0, g.instanceCount * q.itemSize); q.needsUpdate = true; }
  }
  return { update, coastAt, dispose() { lineT.dispose(); weave.dispose(); } };
}
