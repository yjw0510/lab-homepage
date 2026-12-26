/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/percolation/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { en, i, sub, math } from "../math.js";

/* 변수와 조사가 줄 끝에서 갈라지지 않게 묶는다 */
const keep = (x) => `<span style="white-space:nowrap">${x}</span>`, tint = (c, x) => `<b style="color:var(--${c})">${x}</b>`;
const L = math(i("L")), sigma = math(i("σ")), count = math(i("n")), phi = math(i("φ")), threshold = math(sub(i("φ"), i("c")));

export default {
  hand: { label: "나노 결정의 부피 분율", symbol: phi },
  scenes: [
    { title: `나노 결정 박막의 전도도`, text: `${en("테트라포드", "tetrapod")} 형태의 CdSe 나노 결정으로 만든 박막은 결정의 팔 길이 ${keep(`${L}이`)} 길수록 전도도 ${keep(`${sigma}가`)} 높다. 전하는 결정 내부보다 결정 사이에서 이동하기 어려우므로, 박막의 전도도를 제한하는 것은 접촉한 결정 사이를 건너가는 ${en("호핑", "hopping")}이다.` },
    { title: `전도 경로의 접촉 수`, text: `두 전극 사이에서 거치는 호핑이 적을수록 전도도는 높을 것이다. 시뮬레이션한 박막에서 양 끝을 잇는 경로를 찾아 전하가 거치는 ${keep(`${tint("a", `접촉 수 ${count}`)}을`)} 세면, 결정의 부피 분율이 같아도 팔이 긴 결정의 박막에서 ${keep(`${count}이`)} 더 작다. 팔이 길면 결정 하나가 더 먼 거리를 연결하여, 호핑이 줄고 전도도가 높아진다.` },
    { title: `퍼콜레이션`, text: `${en("퍼콜레이션", "percolation")}은 접촉한 결정들의 클러스터가 계 전체를 가로지르는 경로로 이어지는 현상이다. 이 경로가 있어야 박막에 전류가 흐른다. 결정의 부피 분율 ${keep(`${phi}가`)} 커지면 떨어져 있던 클러스터들이 서로 연결되다가, 어느 값에서 경로가 양 끝에 닿는다.` },
    { title: `퍼콜레이션 문턱`, text: `경로가 이어져 전도가 시작되는 부피 분율을 ${en("퍼콜레이션 문턱", "percolation threshold")} ${keep(`${threshold}라`)} 한다. 넓게 뻗은 결정은 적은 양으로도 서로 닿으므로 팔이 길수록 문턱이 낮다. 팔의 길이가 같으면, 여러 방향으로 뻗은 테트라포드가 막대보다 문턱이 낮다.` },
    { title: `나노 결정의 상호 침투`, text: `결정 하나가 차지하는 공간은 팔 끝에 닿는 ${tint("r", "외접구(circumsphere)")}로 어림할 수 있지만, 문턱은 외접구의 크기로 예상한 만큼 낮아지지 않는다. 긴 팔이 접촉 없이 이웃의 외접구 안으로 침투하기 때문으로 해석된다. 그래도 팔이 긴 결정은 문턱 ${keep(`${threshold}를`)} 낮추어 적은 양으로도 전도가 시작되게 하고, 경로가 이어진 박막에서는 ${keep(`${tint("a", `접촉 수 ${count}`)}을`)} 줄여 전도도 ${keep(`${sigma}를`)} 높인다.` },
  ],
};
