/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/glass/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { en, i, o, sub, sum, math } from "../math.js";
import { x, psi, T, t, U, F, F0, meanF, msd, join, red, blue } from "./notation.js";
const push = `<mrow style="color:var(--probe)">${sub(i("f"), i("i"))}</mrow>`, total = math(`<mrow style="color:var(--probe)">${i("F")}</mrow>`, o("="), sum("i"), push);

export default {
  hand: { symbol: T, label: "온도" },
  scenes: [
    { title: `금속 유리`, text: `크기가 같은 원자로만 이루어진 monodisperse 금속은 ${join(`온도 ${T}를`)} 낮추면 결정이 된다. Kob–Andersen 혼합물은 니켈(Ni)에 더 작은 인(P) 원자를 섞은 Ni₈₀P₂₀ 합금의 모델로, 급랭하면 결정 대신 금속 유리(metallic glass)로 굳는다. 작은 원자의 ${join(`비율 ${x}가`)} 커질수록 결정의 육각 bond-orientational order ${join(`${psi}이`)} 사라지고, 원자들이 불규칙하게 맞물리기 때문이다. 이렇게 장거리 질서가 없는 유리가 고체처럼 단단한 원인은 아직 규명되지 않았다.` },
    { title: `능동 미시유변학`, text: `재료 전체를 변형하는 측정에서는 위치마다 다른 동역학이 평균에 묻혀, 유리가 단단한 원인을 찾기 어렵다. 그래서 능동 미시유변학(active microrheology)에서는 ${red("탐침 입자")} 하나를 끌면서 ${join(`${red("마찰력")} ${F}를`)} 측정한다. 마찰력은 탐침에 닿아 있는 원자들이 저마다 가하는 힘 ${join(`${math(push)}의`)} 합이어서 주위의 동역학을 반영한다. 마찰력의 시간 상관 함수(time correlation function)는 ${join(`시간 ${t}에`)} 따라 유리의 구조 완화(structural relaxation)처럼 두 단계로 감소하므로, 탐침 하나로도 매질의 완화를 분석할 수 있다.`, math: total },
    { title: `케이지 효과`, text: `구조 완화가 두 단계로 나뉘는 것은 ${blue("원자")}가 이웃 원자들의 ${en("케이지", "cage")}에 갇혀 있기 때문이다. 원자는 케이지 안에서 진동하다가 이를 벗어나면서 재배열된다. ${join(`온도 ${T}가`)} 낮아질수록 이 케이지 효과가 강해져, ${join(`${blue("평균제곱변위")} ${msd}가`)} 일정하게 유지되는 시간이 길어진다.` },
    { title: `고유 마찰력`, text: `유리의 단단함은 탐침의 ${join(`속도 ${U}를`)} 0에 가깝게 낮출 때 드러난다. 고온에서는 ${join(`${red("마찰력")} ${F}도`)} 0에 수렴하지만, 임계 온도 아래에서는 탐침을 아무리 천천히 끌어도 ${red("고유 마찰력")}(inherent friction) ${join(`${F0}이`)} 남으며, ${join(`온도 ${T}가`)} 낮을수록 커진다. 이보다 약한 힘으로는 탐침이 나아가지 못하므로, 고유 마찰력은 고체처럼 버티던 재료가 흐르기 시작하는 항복 응력(yield stress)에 견줄 수 있다.` },
    { title: `동적 불균일성`, text: `${blue("빠르게 재배열되는 영역")}과 움직이지 않는 영역이 공존하는 동적 불균일성(dynamic heterogeneity)은 유리가 식을수록 뚜렷해진다. 탐침이 받는 ${join(`${red("마찰력")} ${F}의`)} 분포도 ${join(`평균 ${meanF}가`)} 커지면서 한쪽으로 치우치며, 이러한 왜도(skewness)의 증가는 동적 불균일성이 커진 결과로 해석된다. 우리는 장거리 질서가 없는 유리가 고체처럼 단단한 원인을 이러한 국소 동역학에서 찾고 있다.` },
  ],
};
