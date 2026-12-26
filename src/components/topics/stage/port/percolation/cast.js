/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/cast.js by integration/port-topics.mjs. Edit it there. */
/* topics/percolation/target.py가 Blender의 정점과 분리 법선을 내보낸 순서이다.
   세 파일 모두 같은 길이의 단위를 쓴다. 부동소수점으로 푼 뒤 팔의 축과 끝을 기록한다. */
import { dot, tetra } from "./network.js";

export function readCast(T, raw, { lengths }, rods = false, fixedCount = 0) {
  let offset = 0;
  const meshes = Array.from({ length: fixedCount || (rods ? 2 : 8) }, (_, v) => {
    const [count, indices] = new Uint32Array(raw, offset, 2);
    const data = new Int16Array(raw, offset + 8, count * 6);
    const faces = new Uint16Array(raw, offset + 8 + count * 12, indices);
    offset += 8 + count * 12 + indices * 2;
    const pod = !fixedCount && v !== 2 && v !== 3;
    const g = pod ? new T.InstancedBufferGeometry() : new T.BufferGeometry();
    const p = new Float32Array(count * 3),
      n = new Float32Array(p.length);
    const a = pod ? new Float32Array(count * 4) : null;
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < 3; c++) {
        p[i * 3 + c] = data[i * 6 + c] / 4096;
        n[i * 3 + c] = data[i * 6 + 3 + c] / 32767;
      }
      if (pod) {
        const x = p.subarray(i * 3, i * 3 + 3);
        if (rods) {
          a.set([0, 0, x[2] >= 0 ? 1 : -1, -7.5], i * 4);
          continue;
        }
        let j = 0;
        for (let k = 1; k < 4; k++) if (dot(x, tetra[k]) > dot(x, tetra[j])) j = k;
        a.set(tetra[j], i * 4);
        a[i * 4 + 3] = v >= 4 ? lengths[v - 4][j] : 7.5;
      }
    }
    g.setAttribute("position", new T.BufferAttribute(p, 3));
    g.setAttribute("normal", new T.BufferAttribute(n, 3));
    if (pod) g.setAttribute("arm", new T.BufferAttribute(a, 4));
    g.setIndex(new T.BufferAttribute(faces, 1));
    return g;
  });
  if (offset !== raw.byteLength) throw Error("Blender 정점 자료의 길이가 다릅니다.");
  return meshes;
}
