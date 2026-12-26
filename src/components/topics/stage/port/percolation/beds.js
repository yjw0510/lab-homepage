/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/beds.js by integration/port-topics.mjs. Edit it there. */
import { basis, crystal, rod, network, solve, route, threshold, add } from "./network.js";
import { chain, plans } from "./contact-layout.js";

// 접촉 수를 비교할 때는 전극 간격, 기판의 폭, 막의 높이를 고정한다.
const edge = 33;
const volume = (2 * edge) * 32 * 26.5;
export const nMax = 166;
export const hits = [149, 121];
// 마지막 결정을 각 표본 위에서 내려놓을 때 옆 팔이 걸리지 않는 방향.
export const approach = [[-.1,.10,1],[.25,-.54,1]];
const lengths = [3.75, 7.5, 11.25, 7.5, 11.25];
const particle = [12.19, 24.11, 35.72, 24.11, 17.86];
export const fraction = 100 * particle[1] / volume;

// 두 끝에서 가운데로 자라는 순서로 놓는다. 가운데 한 결정은 마지막에 놓는다.
// 실제로 두 전극이 연결되는지, 그때의 최단 경로가 어느 것인지는 접촉 그래프에서 찾는다.
function inOrder(under, path, when) {
  const list = under.slice();
  const mid = path.length >> 1;
  const order = path.filter((_,i) => i !== mid).sort((a,b) => Math.abs(b.c[0]) - Math.abs(a.c[0]));
  order.forEach((p,i) => list.splice(Math.floor(when * (.12 + .63 * i / order.length)), 0, p));
  list.splice(when - 1,0,path[mid]);
  return list;
}
export function bed(rows, k, when) {
  const L = lengths[k], stick = k === 4;
  const path = chain(plans[k], L, stick);
  const under = rows[k].map(r => {
    const v = r.map(x=>x/10000);
    const b = basis(v.slice(3,6),v.slice(6));
    return (stick ? rod : crystal)(v.slice(0,3),b,L);
  });
  const pods = when ? inOrder(under,path,when) : [...path,...under];
  const net = network(pods, edge, stick ? .79 : .936);
  const hit = when ? threshold(net) : net.n;
  const sol = solve(net,hit);
  const road = route(net,sol);
  const unit = particle[k] / volume;
  return Object.assign(net, {hit,sol,road,unit,matter:particle[k]*net.n});
}
export function specimens(rows) {
  const films = [0,1,2].map(k=>bed(rows,k));
  const trials = [1,3].map((k,i)=>bed(rows,k,hits[i]));
  // 004의 막대는 길이가 L인 팔이 두 개이므로 한 개의 부피는 테트라포드의 약 절반이다.
  const pair = [bed(rows,4,138),bed(rows,2,49)];
  return {films,trials,pair};
}

// 두 표본의 자세를 서로 바꾸지 않고 통째로 옮긴다. 세로 여유가 있으면 위아래로 놓는다.
export function comparison(pair, small) {
  return pair.map((data,i)=>{
    const s=i?1:-1;
    const origin=small?[0,-s*27]:[s*52,0];
    const delta=[...origin,0];
    const move=v=>v && add(v,delta);
    const net={ ...data, origin, pods:data.pods.map(p=>({...p,c:move(p.c)})),
      left:data.left.map(move),right:data.right.map(move),
      adj:data.adj.map(edges=>edges.map(e=>({...e,a:move(e.a),b:move(e.b)}))) };
    net.road=route(net,net.sol);
    return net;
  });
}
