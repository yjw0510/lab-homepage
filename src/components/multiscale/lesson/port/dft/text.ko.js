/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/dft/text.ko.js by integration/port.mjs. Edit it there. */
import { en, i, n, o, tight, tall, fence, row, sub, sup, name, frac, at, of, under, sum, d3, math, psi, rho, dist, prime, RA, RHO, POT, ORB, ENE, ETC } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const minus = '<mo form="prefix" lspace="0" rspace="0.05em">−</mo>', d = "<mi>∂</mi>", rhoNew = row(sub(rho, name("new")), at()), rhoIn = row(rho, at());

export default {
  title: "밀도범함수이론",
  lead: `${en("제일원리 계산", "ab initio or first-principles calculation")}은 실험값에 의존하지 않고 양자역학으로 분자의 에너지를 구한다. ${en("밀도범함수이론", "density functional theory, DFT")}은 전자 밀도를 기본 변수로 삼는 제일원리 계산 방법이다. 밀도를 알아야 퍼텐셜을 구하고 퍼텐셜을 알아야 밀도를 구하므로, self-consistent field(SCF) 계산으로 둘을 함께 구한다.`,
  steps: [
    { tab: "전자 밀도", title: "초기 전자 밀도",
      text: `SCF 계산은 <b>전자 밀도</b> ${v("𝜌(𝐫)")}의 initial guess에서 시작한다. 분자의 밀도는 아직 모르므로, 고립된 원자의 밀도를 중첩하여 초기값으로 사용한다.`,
      math: math(under(row("<mo>∫</mo>", rho, at(), d3(i("𝐫"))), "전체 공간에서 적분한 밀도", RHO), o("="), under(i("N"), "전체 전자의 수", ETC)) },
    { tab: "퍼텐셜", title: "유효 퍼텐셜",
      text: `모든 전자의 움직임을 한꺼번에 구하기는 어려우므로, 원자핵의 인력과 전자 사이의 반발을 <b>${en("유효 퍼텐셜", "effective potential")}</b>로 합치고, 이 퍼텐셜 속에서 움직이는 전자 하나에 대한 Kohn-Sham 방정식을 세운다. 유효 퍼텐셜에는 <b>${en("교환 상관", "exchange-correlation")}</b> 효과도 포함되며, 그 정확한 형태는 알려지지 않아 전자 밀도의 범함수로 근사한다.`,
      math: math(sub(i("v"), name("eff")), at(), o("="),
        under(row('<mo form="prefix" lspace="0" rspace="0">−</mo>', sum("A"), frac(sub(i("Z"), i("A")), dist(i("𝐫"), RA))), "원자핵의 인력", POT), o("+"),
        under(row("<mo>∫</mo>", frac(row(rho, tight("(", "prefix"), prime, tight(")", "postfix")), dist(i("𝐫"), prime)), d3(prime)), "전자 사이의 반발", RHO), o("+"),
        under(row(sub(i("v"), name("xc")), of("ρ"), at()), "교환 상관", ETC)) },
    { tab: "오비탈", title: "오비탈과 전자 배치",
      text: `이렇게 세운 Kohn-Sham 방정식을 풀면 <b>오비탈</b> ${v("𝜓<sub>𝑖</sub>")}와 에너지 ${v("𝜀<sub>𝑖</sub>")}를 얻는다. 전자는 에너지가 낮은 오비탈부터 채우며, 채워진 오비탈 가운데 가장 높은 것을 <b>HOMO</b>, 비어 있는 오비탈 가운데 가장 낮은 것을 <b>LUMO</b>라고 한다.`,
      math: math(tall("(", "prefix", 2.3), under(row('<mo form="prefix" lspace="0" rspace="0">−</mo>', frac(n(1), n(2)), sup('<mi mathvariant="normal">∇</mi>', n(2))), "운동 에너지", ETC), o("+"), under(row(sub(i("v"), name("eff")), at()), "유효 퍼텐셜", POT), tall(")", "postfix", 2.3), under(row(psi, at()), "오비탈", ORB), o("="), under(sub(i("ε"), i("i")), "오비탈의 에너지", POT), psi, at()) },
    { tab: "새 전자 밀도", title: "입력 밀도와 출력 밀도의 비교",
      text: `채워진 오비탈의 <b>확률 밀도</b>에 점유수 ${v("𝑓<sub>𝑖</sub>")}를 곱해 합하면 새 전자 밀도를 출력으로 얻는다. 입력 밀도가 정확했다면 출력 밀도와 같아야 하므로, 밀도가 ${ink("증가한 영역", RHO)}과 ${ink("감소한 영역", ENE)}에서 입력 밀도의 오차를 확인한다.`,
      math: math(under(rhoNew, "새 전자 밀도", RHO), o("="), sum("i"), under(sub(i("f"), i("i")), "오비탈의 점유수", ETC), '<mspace width="0.4em"/>', under(sup(row(tight("|", "prefix"), psi, at(), tight("|", "postfix")), n(2)), "확률 밀도", ORB)) },
    { tab: "에너지와 힘", title: "에너지와 힘",
      text: `입력 밀도와 출력 밀도의 차이가 기준보다 작아지면 SCF 계산이 <b>수렴</b>한 것으로 보고, 수렴한 밀도에서 분자의 에너지 ${v("𝐸")}를 얻는다. 안정한 구조를 찾거나 원자의 움직임을 계산하려면 힘도 필요하며, 힘은 ${v("𝐸")}를 원자핵의 위치에 대해 미분하여 구한다.`,
      math: math(under(sub(i("𝐅"), i("A")), "원자 A가 받는 힘", ORB), o("="), minus, under(frac(row(d, i("E")), row(d, RA)), "에너지의 변화율", POT)) },
  ],
  repeat: { title: "Density mixing",
    text: `출력 밀도를 다음 입력으로 그대로 쓰면 계산이 진동하기 쉽다. 그래서 <b>density mixing</b>으로 ${ink("증가분", RHO)}과 ${ink("감소분", ENE)}의 일부만 섞어 다음 입력 밀도를 만들고, 입력과 출력이 일치할 때까지 SCF 계산을 반복한다.`,
    math: math(under(row(sub(rho, name("next")), at()), "다음 입력 밀도", RHO), o("="), under(rhoIn, "입력 밀도", RHO), o("+"), under(i("α"), "혼합 비율", ETC), '<mspace width="0.2em"/>', under(fence("[", row(rhoNew, o("−"), rhoIn), "]", 1.35), "출력 밀도와 입력 밀도의 차이", ENE)) },
  curve: { x: "반복 횟수", y: "입력 밀도와 출력 밀도의 차이", series: ["입력 밀도와 출력 밀도의 차이"] },
};
