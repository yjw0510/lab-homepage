/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/story.js by integration/port-topics.mjs. Edit it there. */
// 시간은 초, 모형 안의 거리는 nm. 1장과 마지막은 표지 c4의 좌표계를 쓴다.
// 원통 표면에서 잰 고갈층의 두께. 사슬의 중심선과 빛의 바깥 경계에 같이 쓴다.
export const layer = {side:2.86, lid:3.32, extra:1.78, halfSpan:11};
export const seconds = [10, 20, 14, 32, 20.5];
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(a, b, t) {
  const u = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
export const pulse = (t, a, b, c, d) => ease(a, b, t) * (1 - ease(c, d, t));

const home = [[52.9,8,92], [63,5.1,66], [73.5,6.3,-109], [83.7,8.5,100],
  [57.1,17.8,-88], [68,15.05,80], [78.35,18.4,-82], [64.55,25.24,-97], [109,5.35,84]];
const loose = [[37,26], [56,17], [79,14], [99,27], [46,44], [68,34], [91,48], [64,55]];
const packed = [[53.04,23.45], [62.9,26], [73.1,26], [83.02,23.7],
  [56.75,34.16], [67.05,35.3], [77.25,35.35], [61.2,43.55]];
const sequence = [4, 0, 2, 6, 3, 1, 5, 7];

// 다섯 번째로 벌린 채 H를 더 늘린다. 충분히 높은 쪽에서는 분리 에너지가 남는다.
export const lengths = [4.5, 7.9, 12.5, 16.9, 22, 29, 38];
export const force = [.21, .49, .91, .63, .465, .416, .416];
export const readAt = [3.8, 8.7, 13.6, 18.5, 23.4];
const canopyHeight=lengths.at(-1);

export function sweep(u, at) {
  const t = u * seconds[at];
  return 1 - ease(.9, 3.5, t) + ease(9.3, 18.9, t);
}

function first(s, at, t, knob, manual) {
  const open = at === 0;
  const fade = (a, b) => open ? 1 : manual ? 0 : 1 - ease(a, b, t);
  const wake = open ? ease(3.25, 5.5, t) : 1;
  const change = open ? 0 : manual ? 1 : ease(1.2, 3.55, t);
  const travel = open ? 0 : manual ? 1 : ease(3.25, 6.7, t);
  const density = open ? 1 : knob;
  const gather = ease(.32, .99, density);
  const released = (open ? 0 : manual ? 1 : ease(1.2, 3.6, t));
  const drift = travel * (1 - gather);
  Object.assign(s, {
    cover: 1 - released, field: travel, density, open: 1 - change, travel, gather,
    section: 1 - ease(.01, .61, change), cut: 5.1 * travel,
    bond: (open ? ease(4.9, 6.6, t) : 1) * fade(.28, 1.54),
    load: (open ? ease(6.6, 8.4, t) : 1) * fade(1.3, 3.4),
    wave: (1 + 3.4 * wake) * fade(.45, 2.65), resin: open ? 1 - ease(1.35, 3.3, t) : manual ? 1 : ease(.9, 3.4, t),
    height: mix(21.5, 15, travel), length: 12, centerY: mix(12, 32, travel),
    ninth: 0,
  });
  for (let j = 0; j < 8; j++) {
    const tick=open ? t : seconds[0]+t;
    const inclined=.5-.5*Math.cos(tick*2.5+(j-j%2)*.51);
    s.post[j].lean=(j%2 ? -1 : 1)*s.bond*inclined*.93+
      s.load*(68-home[j][0])*.051*(.67+.33*Math.sin(tick*1.62));
    const a = j * 2.38 + t * .83;
    const join = ease(.32+.043*Math.sin(2.73*j),.99-.011*(7-sequence[j]),density);
    const x = mix(loose[j][0] + 2.8 * Math.cos(a), packed[j][0], join);
    const y = mix(loose[j][1] + 2.2 * Math.sin(a), packed[j][1], join);
    const arc = Math.sin(Math.PI * travel) * 2.6 * Math.cos(j * 2.37);
    s.post[j].x = mix(home[j][0], x, travel) + arc;
    s.post[j].y = mix(home[j][1], y, travel) + .26 * arc;
    // 앞줄의 같은 두 개체를 끝까지 따라간다. 사슬이 없을 때 잠깐 맞닿아도
    // 붙잡아 두는 힘이 없으므로 다음 열운동에 다시 떨어진다.
    if (!open && (j===1 || j===2)) {
      const phase=manual ? (t+3)%10+2 : t;
      const visit=pulse(phase,4.81,7.12,7.28,9.27)*(1-ease(0,.16,density));
      const post=s.post[j], side=j===1 ? -1 : 1;
      post.x=mix(post.x,68+.56*Math.sin(phase*1.42)+side*5.012,visit);
      post.y=mix(post.y,16+.79*Math.cos(phase)+side*.24*Math.sin(phase-7.2),visit);
    }
    s.post[j].yaw += .12 * Math.sin((open ? t : 10 + t) * .51 + j) * wake + .2 * drift;
  }
}

function two(s, t) {
  // 사슬이 사이에 남았을 때 이미 막을 내려다본다. 두 층이 겹치는 순간에는
  // 잠시 속도를 늦춰 가장자리의 사슬과 원통 사이의 빈틈을 함께 볼 수 있게 한다.
  const approach=ease(0,2.6,t), rise=ease(2.95,6.74,t);
  const close=.79*ease(6.61,10.54,t)+.21*ease(11.15,13.55,t);
  const gap=15.9*(1-close)+.12;
  const r = mix(5, 6.6, approach);
  Object.assign(s, {
    field: 1 - approach, pair: approach, gather: 1, density: 1, radius: r,
    cut: mix(5.1, 7.4 - 2.3 * rise, approach), height: mix(15, 12.5, approach),
    length: 11.8, centerY: mix(32, 26, approach), gap, close, rise,
    zone: ease(3.65, 5.12, t), release: ease(8.55, 11.5, t),
    contact: pulse(t, 1.35, 2.55, 3, 4.35) + .92 * pulse(t, 6., 7.7, 8.25, 9.85),
  });
  for (let j = 0; j < 8; j++) {
    const [x, y] = packed[j];
    const p = s.post[j];
    p.x = x; p.y = y;
    if (j === 1 || j === 2) {
      p.x = 68 + (j === 1 ? -1 : 1) * mix(5.1, r + gap / 2, approach);
      p.show = 1;
    } else {
      p.show = 1 - ease(0, .45, approach);
      p.x += (x - 68) * 1.8 * approach;
      p.y += (y - 26) * 1.8 * approach;
    }
  }
}

// 가운데 구간은 등속이다. 출발과 정지만 속도의 삼차 곡선을 적분해 잇는다.
export function slide(a,b,t) {
  const u=Math.max(0, Math.min(1,(t-a)/(b-a))), edge=.156;
  const ramp=x=>edge*x*x*x*(1-.5*x)/(1-edge);
  if (u<edge) return ramp(u/edge);
  if (u>1-edge) return 1-ramp((1-u)/edge);
  return (u-.5*edge)/(1-edge);
}
function measure(s, t) {
  const down = ease(0, 1.48, t);
  let gap = 0, length = lengths[0], n = 0;
  for (let k = 0; k < readAt.length; k++) {
    const d = t - readAt[k];
    if (d >= 0) n++;
    // 윗모서리를 넘는 긴 가닥이 먼저 들어 올려진 다음 옆으로 감기도록 여유를 둔다.
    if (k) length += (lengths[k] - lengths[k-1]) * ease(k>=3 ? -4.08 : -2.78,-1.95,d);
    const last = k===readAt.length-1;
    gap += slide(-2.08,0,d) - (last ? slide(2.8,7.03,d) : slide(.38,2.34,d));
  }
  const high = ease(23.4,25.5,t);
  length += (canopyHeight-lengths[4])*slide(23.4,26.12,t);
  if (length>=lengths[5]) n++;
  if (length>=canopyHeight) n++;
  Object.assign(s, {
    rise: 1 - down, close: 1 - gap, gap: .12 + 13.6 * gap, release: 1,
    cut: mix(5.1, 14.1, down), length: mix(11.8, length, down), radius: 6.6,
    height: 12.5, centerY: 26, pair: 1, high,
    zone: 1 - .13*down*(1-high), roof: ease(12.5,16.9,length), samples: n,
  });
  s.post[1].x = 61.34;
  s.post[2].x = 74.54 + s.gap;
  s.post[1].y = s.post[2].y = 26;
  s.post[1].show = s.post[2].show = 1;
}

function last(s, t) {
  const reveal = ease(9.65, 11.95, t), pullBack = ease(9.54, 12.1, t);
  const meet = 1 - pulse(t, 2.03, 4.32, 6.95, 9.05);
  const h = 12.5 - 10 * ease(.15, 2.32, t) + 16 * ease(4.44, 6.96, t);
  const r = mix(6.6, 5, pullBack);
  const gap = .12 + 13.6 * (1 - meet);
  const explained = 1 - ease(8.87, 9.53, t);
  // 두 원통을 보던 단면에서 표지와 같은 가닥들로 옮겨 간다. 사슬 길이는 줄이지 않는다.
  const cover = ease(9.54, 11.47, t);
  Object.assign(s, {
    pair: 1 - pullBack, gap, close: meet, cut: mix(14.1, 0, pullBack), height: mix(h, 21.5, pullBack),
    radius: r, length: canopyHeight, centerY: mix(26, 12, pullBack),
    zone: explained, roof: explained, return: pullBack, high: 1, release: 1,
    open: reveal, resin: 1 - reveal, section: ease(15.6, 18.75, t),
    wave: reveal, cover, arrows: ease(13.08, 14.65, t),
    load: reveal, field: 0, density: 1,
  });
  for (let j = 0; j < 8; j++) {
    const p = s.post[j], order = sequence[j];
    const unfold = ease(11.75 + order * .53, 14.65 + order * .53, t);
    const settle = ease(13.38 + order * .48, 16.45 + order * .48, t);
    // 무리 밖의 나선이 막의 단면을 뒤쪽으로 끌고 가지 않도록 앞줄 가까이서 드러낸다.
    p.edge=[home[j][0],p.yaw,ease(.61,.996,settle)];
    const x = mix(loose[j][0], home[j][0], settle);
    const y = mix(loose[j][1] * .83 + (j === 5 ? 6 : 0), home[j][1], settle);
    const sign = j === 1 ? -1 : 1;
    const main = j === 1 || j === 2;
    p.x = main ? mix(68 + sign * (r + gap / 2), x, pullBack) : x;
    p.y = main ? mix(26, y, pullBack) : y;
    p.show = main ? 1 : ease(.35, 1, pullBack);
    p.fold = 1 - unfold;
    // 무릎을 옆에서 보고, 다 펴지면 표지에서 보이던 방향으로 돌아간다.
    const side=j%2 ? -2.89 : -.46;
    const angle=p.yaw-side;
    p.yaw=side+settle*Math.atan2(Math.sin(angle),Math.cos(angle));
  }
}

// 한 시각의 모양은 앞선 프레임 수와 무관하다.
export function describe(at, t, knob = sweep(t / seconds[at], at), manual = false) {
  const s = { at, t, post: home.map(([x,y,a]) => ({ x, y, yaw: a * Math.PI / 180, fold: 0, show: at < 2 ? 1 : 0 })),
    radius: 5, zone: 0, roof: 0, arrows: 0, open: 0, resin: 1, wave: 0, section: 0,
    bond: 0, load: 0, cover: 0, field: 0, release: 0, high: 0, pair: 0, return: 0, density: 1,
    rise: 0, contact: 0, gather: 0, close: 0, travel: 0, samples: 0 };
  if (at < 2) first(s, at, t, knob, manual);
  if (at === 2) two(s, t);
  if (at === 3) measure(s, t);
  if (at === 4) last(s, t);
  s.post[8].show = s.ninth || 0;
  return s;
}
