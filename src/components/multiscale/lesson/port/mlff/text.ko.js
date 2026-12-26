/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/mlff/text.ko.js by integration/port.mjs. Edit it there. */
import { en, i, n, o, tight, tall, row, sub, sup, name, frac, at, under, sum, math, RHO, POT, ORB, ENE, ETC } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const subsup = (a, b, c) => `<msubsup>${a}${b}${c}</msubsup>`, bar = tall("|", "prefix", 2.6), bar2 = tall("|", "postfix", 2.6), minus = '<mo form="prefix" lspace="0" rspace="0.05em">−</mo>', d = "<mi>∂</mi>";
const ri = sub(i("𝐫"), i("i")), rj = sub(i("𝐫"), i("j")), hi = sub(i("𝐡"), i("i")), hj = sub(i("𝐡"), i("j")), dft = name("DFT"), theta = i("θ");

export default {
  title: "머신러닝 역장",
  lead: `${en("제일원리 계산", "ab initio or first-principles calculation")}은 정확하지만 큰 계를 오래 시뮬레이션하기에는 비용이 크다. ${en("머신러닝 역장", "machine-learning force field, MLFF")}은 제일원리 계산으로 얻은 ${en("퍼텐셜 에너지 곡면", "potential energy surface")}을 학습하여 원자에 작용하는 힘을 빠르게 예측한다.`,
  steps: [
    { tab: "학습 데이터", title: "학습 데이터",
      text: `학습 데이터가 대표하지 못하는 구조를 없애기 위해 수많은 제일원리 계산 데이터를 통해 힘과 에너지를 계산하여 <b>학습 데이터</b>를 구성한다.`,
      math: math(tall("(", "prefix", 1.6), under(i("𝐫"), "원자의 위치", RHO), o(","), '<mspace width="0.3em"/>', under(row(sup(i("E"), dft), at(), o(","), '<mspace width="0.2em"/>', subsup(i("𝐅"), i("i"), dft), at()), "제일원리 계산(DFT)의 에너지와 힘", ENE), tall(")", "postfix", 1.6)) },
    { tab: "이웃 원자", title: "이웃 원자와 메시지 패싱",
      text: `원자의 에너지는 주위에 어떤 원자가 어떻게 놓여 있는지에 달려 있다. 이 환경을 feature vector ${v("𝐡<sub>𝑖</sub>")}로 나타내기 위해 <b>${en("메시지 패싱", "message passing")}</b>은 <b>${en("컷오프", "cutoff")}</b> 안의 이웃이 보낸 메시지 ${v("𝑀")}을 모은다. 이 과정을 거듭하면 ${v("𝐡<sub>𝑖</sub>")}에 더 먼 이웃의 정보까지 반영된다.`,
      math: math(under(subsup(i("𝐡"), i("i"), name("new")), "갱신한 feature vector", RHO), o("="), under(hi, "원자 i의 feature vector", RHO), o("+"), `<munder><mo movablelimits="false">∑</mo>${row(i("j"), o("∈"), '<mtext class="ko">이웃</mtext>')}</munder>`, under(row(i("M"), tight("(", "prefix"), hj, o(","), rj, o("−"), ri, tight(")", "postfix")), "이웃 j가 보낸 메시지", ETC)) },
    { tab: "에너지", title: "원자별 에너지",
      text: `작은 계에서 학습한 모델을 큰 계에 적용할 수 있도록 전체 에너지 ${v("𝐸")}를 원자별 에너지 ${v("𝐸<sub>𝑖</sub>")}의 합으로 나타낸다. ${v("𝐸<sub>𝑖</sub>")}는 유한한 범위의 환경에만 의존하므로 계산량은 원자 수에 비례한다.`,
      math: math(under(row(i("E"), at()), "전체 에너지", POT), o("="), sum("i"), under(row(sub(i("E"), i("i")), tight("(", "prefix"), hi, tight(")", "postfix")), "원자 i의 에너지", POT)) },
    { tab: "힘의 비교", title: "Force matching",
      text: `모델의 힘은 전체 에너지를 원자의 위치에 대해 미분하여 얻는다. <b>Force matching</b>은 ${ink("모델의 힘", ORB)}을 ${ink("제일원리 계산의 힘", ENE)}에 맞추는 학습으로, 둘의 차이를 <b>손실</b>로 삼아 모델의 <b>매개변수</b> ${v("𝜃")}를 조정한다.`,
      math: math(under(row(i("L"), at("θ")), "구조 하나에 대한 손실", ENE), o("="), sum("i"), sup(row(bar, under(row(minus, frac(row(d, sub(i("E"), theta), at()), row(d, ri))), "모델이 예측한 힘", ORB), o("−"), under(row(subsup(i("𝐅"), i("i"), dft), at()), "제일원리 계산의 힘", ENE), bar2), n(2))) },
    { tab: "분자동역학", title: "MLFF 분자동역학",
      text: `학습된 MLFF가 예측한 힘으로 운동 방정식을 적분하면 원자의 궤적을 얻는다. 이러한 <b>${en("분자동역학", "molecular dynamics")}</b>으로 제일원리 계산에 가까운 정확도를 유지하면서 더 큰 계를 더 오래 시뮬레이션할 수 있다.`,
      math: math(under(sub(i("m"), i("i")), "원자의 질량", ETC), '<mspace width="0.2em"/>', under(frac(row(sup(i("d"), n(2)), ri), row(i("d"), sup(i("t"), n(2)))), "가속도", RHO), o("="), under(row(sub(i("𝐅"), i("i")), at()), "MLFF가 예측한 힘", ORB)) },
  ],
  repeat: { title: "경사 하강법",
    text: `<b>${en("경사 하강법", "gradient descent")}</b>은 손실이 감소하는 방향으로 매개변수 ${v("𝜃")}를 조금씩 갱신한다. 학습이 진행될수록 ${ink("모델의 힘", ORB)}은 ${ink("제일원리 계산의 힘", ENE)}에 가까워진다.`,
    math: math(under(sub(theta, name("new")), "갱신한 매개변수", RHO), o("="), under(theta, "매개변수", RHO), o("−"), under(i("η"), "학습률", ETC), '<mspace width="0.2em"/>', under(frac(row(d, i("L"), at("θ")), row(d, theta)), "손실의 변화율", ENE)) },
  curve: { x: "학습 횟수", y: "제일원리 계산과의 차이", series: ["힘 (eV/Å)", "에너지 (eV)"] },
};
