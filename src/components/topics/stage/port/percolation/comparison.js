/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/comparison.js by integration/port-topics.mjs. Edit it there. */
import { smooth } from "../stage.js";
import { add } from "./network.js";

const ramp = (t, a, b) => smooth((t - a) / (b - a));
export const meetingTimes = [16.12, 12.58];
// 양쪽 표본의 부피 분율은 한 시계로 움직인다. 양끝을 이을 때마다 잠깐 멈춘다.
export function loading(t, pair) {
  const [rod, tetra] = pair.map(net => net.hit * net.unit);
  const [second, first] = meetingTimes;
  return .012 * ramp(t, 7.78, 8.56) + .013 * ramp(t, 8.56, 10.95)
    + (tetra - .025) * ramp(t, 10.95, first)
    + (rod - tetra) * ramp(t, first + .66, second)
    + (.047 - rod) * ramp(t, second + .68, 18.3);
}

// 가운데 막대는 이웃한 두 막대의 아래쪽에 맞닿는다. 테트라포드는 반대쪽에서 온다.
export function insertAt(p, i, age) {
  const f = 1 - ramp(age, -.95, 0);
  if (!f) return p;
  const path = i ? [-1.85, 2.95, 8.2] : [.21, -.66, -2.12];
  return {...p, c:add(p.c, path, f)};
}

export function compareFilms(studio, pair, t, level) {
  const { heroes, field, put, vessel } = studio;
  for (const [i,net] of pair.entries()) {
    const {hit, road, sol, unit, origin} = net;
    const count = level / unit;
    const age = t - meetingTimes[i];
    const mid = sol.rank[hit - 1];
    const placed = ramp(age,-1.1,-.82);
    const joined = ramp(age,0,.09) * (1-ramp(age,.41,.93));
    const glow = ramp(age,.38,1.01) * (1-ramp(age,1.02,1.41));
    vessel(1,glow,glow,road,origin,i);
    for (let j=0; j<net.n; j++) {
      const piece = j===hit-1;
      const a = piece ? placed : ramp(count,j,j+1);
      if (a<.003) continue;
      const p = net.pods[j], pos = sol.rank[j] ?? -1;
      if (pos<0) {
        put(field,p,0,a);
        continue;
      }
      const q = piece ? insertAt(p,i,age) : p;
      const delay = .048 + .113*Math.abs(mid-pos);
      const on = ramp(age,delay,delay+.38);
      const flash = ramp(age,delay,delay+.12) * (1-ramp(age,delay+.18,delay+.46));
      const signal = piece ? .38 + .62*on : .075 + .925*on;
      put(heroes,q,signal,a,0,.29*flash,1,1,
        road.doors[pos-1]?.b,road.doors[pos]?.a,
        pos===mid || pos===mid+1 ? joined : 0,
        pos===mid || pos===mid-1 ? joined : 0);
    }
  }
}
