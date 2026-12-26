/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/future/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { i, math } from "../math.js";
/* 두 언어에서 장면의 색을 낱말과 변수에도 쓴다. tail은 변수에 붙이는 조사이다. */
const w = (x, c) => `<b style="color:var(--${c})">${x}</b>`, v = (x, c, tail = "") => `<span style="white-space:nowrap"><span style="color:var(--${c})">${math(x).replace("<math", '<math style="display:inline math"')}</span>${tail}</span>`;

export default {
  hand: { label: "전기장", symbol: v(i("E"), "grip") },
  scenes: [
    { tab: `Polarization switching`, title: `HfO₂의 polarization switching`, text: `강유전체(ferroelectric)인 HfO₂에서는 전기장 ${v(i("E"), "grip", "로")} 반전시킨 ${w("분극", "p")} ${v(i("P"), "p", "가")} 전기장을 제거해도 유지된다. 이러한 polarization switching은 ${w("산소", "r")} 원자의 변위로 일어나며, 그 경로에서 반전을 좌우하는 움직임을 계산으로 찾고 있다.` },
    { tab: `양성자 수송`, title: `Confined water의 전도도`, text: `물속의 ${w("양성자", "h")}는 수소 결합을 따라 이웃 분자로 전달되는 Grotthuss mechanism으로 이동한다. 그래핀 사이의 confined water에서 bulk water보다 높은 DC conductivity가 나타나는 원인을 찾기 위해, confinement가 이 전달 과정에 미치는 영향을 연구하고 있다.` },
    { tab: `전극 반응`, title: `전극 반응의 메커니즘`, text: `전극과 ${w("전자", "blue")}를 주고받는 반응은 전위에 따라 메커니즘이 달라질 수 있다. 반응이 진행되는 operando condition에서 전위가 전극 표면을 어떻게 바꾸고 그에 따라 어떤 경로가 우세한지 연구한다. 제일원리 계산(ab initio or first-principles calculation)인 grand canonical DFT와 머신러닝 역장으로 전위를 고정한 채 원자의 움직임을 추적한다.` },
    { tab: `액체 금속`, title: `액체 금속 표면의 반응`, text: `액체 금속의 표면은 계속 재배열되어, ${w("분자", "silver")}가 반응하는 자리의 구조가 매번 다르다. 구조 하나로는 대표할 수 없는 이 표면에서 반응이 얼마나 빠르게 진행되는지, 표면 구조의 앙상블(ensemble)로부터 추정한다.` },
    { tab: `자기조립`, title: `콜로이드 규모의 자기조립`, text: `고분자를 접합한 나노 입자가 콜로이드 규모에서 이루는 구조를 사슬의 길이와 grafting density로부터 예측하려 한다. 사슬을 모두 나타내는 모델로는 이 규모의 자기조립을 계산하기 어려워, 입자 하나를 ${w("bead", "ball")} 하나로 조대화(coarse-graining)하고 사슬이 만드는 ${w("힘", "force")}은 머신러닝으로 학습한 유효 상호작용(effective interaction)으로 나타낸다.` },
  ],
};
