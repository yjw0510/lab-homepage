/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/contact-layout.js by integration/port-topics.mjs. Edit it there. */
/* 팔이 교차하는 두 축의 공통 수선 위에 접촉면을 둔다.
   첫 번째 팔은 입구, 두 번째 팔은 출구다. 나머지 팔도 정사면체의 각을 유지한다. */
import { add, sub, dot, unit, cross, basis, rod, crystal, closest } from "./network.js";

const rad = Math.PI / 180;
// 경로를 따라 각 결정의 진행 방향과 양쪽 팔을 포함한 면의 기울기
const short = [[19,22],[38,-20],[6,47],[-36,14],[-28,-36],[12,23],[3,-31],[-33,-5],
  [-16,32],[23,-6],[37,-30],[15,39],[-11,21],[-32,-16],[9,22],[14,-38]];
const middle = [[12,6],[34,-18],[-3,31],[-36,-8],[-14,28],[18,-37],[29,14],[-7,-5],[-23,-25]];
const long = [[24,14],[5,-35],[-29,21],[-21,-11],[29,24],[4,-11]];
const other = [[-11,-23],[-21,11],[-7,39],[29,-14],[6,26],[32,-3],[-29,-38],[-19,14],[10,-19]];
const straight = [[31,1],[-34,-5],[42,3],[-38,1],[26,-1]];
export const plans = [short, middle, long, other, straight];

export function chain(plan, L, stick = false) {
  const pieces = plan.map(([az, tilt], i) => {
    const a = az * rad, b = tilt * rad;
    const along = [Math.cos(a),Math.sin(a),0];
    const across = [-Math.sin(a)*Math.cos(b),Math.cos(a)*Math.cos(b),Math.sin(b)];
    const next = stick ? [along[0]*Math.cos(b),along[1]*Math.cos(b),Math.sin(b)]
                       : unit(add(along,across,-Math.SQRT1_2));
    const prev = stick ? next.map(x=>-x) : unit(sub(across,along, Math.SQRT2));
    const p = (stick ? rod : crystal)([0,0,0],basis(prev,stick ? across : next),L);
    p.enter = i === 0 ? .98 : 1 + .104*Math.cos(i*2.13);
    p.exit = i === plan.length-1 ? .98 : 1 - .096*Math.sin(i*1.52);
    return p;
  });
  function walk(f) {
    let end = [-33.16,0,0];
    for (const [i,p] of pieces.entries()) {
      if (i) {
        const last = pieces[i-1];
        const dir = unit(cross(last.a[1],p.a[0]));
        // 밀도를 높이는 장면에서는 두 접촉 팔 위에 마지막 결정을 내려놓는다.
        const high = L === 7.5 && (i === 4 || i === 5) ? -1 : 1;
        const up = high * (i % 2 ? 1 : -1) * Math.sign(dir[2]);
        end = add(end,dir,up * (stick ? .774 : .907));
      }
      p.c=add(end,p.a[0],-L*p.enter*(i ? f : 1));
      end=add(p.c,p.a[1],L*p.exit*(i === pieces.length-1 ? 1 : f));
    }
    return end[0];
  }
  const fixed=walk(0), span=walk(1)-fixed;
  const scale=(33.16-fixed)/span;
  walk(scale);
  const y = pieces.map(p=>p.c[1]), z = pieces.map(p=>p.c[2]);
  const shift=[0,-.5*(Math.max(...y)+Math.min(...y)),1.3-.5*(Math.max(...z)+Math.min(...z))];
  for (const p of pieces) {
    p.c = add(p.c,shift);
    delete p.enter;
    delete p.exit;
  }
  return pieces;
}
