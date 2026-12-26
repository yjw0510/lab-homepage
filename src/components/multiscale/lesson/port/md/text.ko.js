/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/md/text.ko.js by integration/port.mjs. Edit it there. */
import { en, i, n, o, tight, fence, row, sub, sup, name, frac, at, under, math, RHO, ORB, ENE, ETC, BLK } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const ri = sub(i("𝐫"), i("i")), vi = sub(i("𝐯"), i("i")), Fi = sub(i("𝐅"), i("i")), mi = sub(i("m"), i("i")), dt = row('<mi mathvariant="normal">Δ</mi>', i("t")), open = tight("(", "prefix"), close = tight(")", "postfix");
const next = row(open, i("t"), o("+"), dt, close), U = (k, x) => row(sub(i("U"), name(k)), at(x)), avg = (x, size) => fence("⟨", x, "⟩", size), abs2 = (...x) => sup(row(tight("|", "prefix"), ...x, tight("|", "postfix")), n(2)), t0 = sub(i("t"), n(0));

export default {
  title: "전원자 분자동역학",
  lead: `${en("전원자 분자동역학", "all-atom molecular dynamics, MD")}은 뉴턴의 운동 방정식을 적분하여 모든 원자의 궤적을 구하는 시뮬레이션이다. 힘을 빠르게 계산하는 ${en("고전 역장", "classical force field")}을 쓰면 확산과 같은 느린 동역학까지 추적할 수 있다.`,
  steps: [
    { tab: "초기 구조", title: "원자의 위치와 속도",
      text: `시뮬레이션은 원자의 초기 위치 ${v("𝐫<sub>𝑖</sub>")}와 속도 ${v("𝐯<sub>𝑖</sub>")}에서 시작한다. 계의 온도를 ${v("𝑇")}로 맞추기 위해 ${ink("속도", ETC)}는 그 온도의 맥스웰-볼츠만 분포에서 추출한다.`,
      math: math(under(avg(row(frac(n(1), n(2)), mi, abs2(vi)), 2.3), "평균 운동 에너지", ETC), o("="), under(row(frac(n(3), n(2)), sub(i("k"), name("B")), i("T")), "온도에 비례하는 에너지", ENE)) },
    { tab: "힘", title: "고전 역장",
      text: `<b>고전 역장</b>은 반복되는 힘 계산을 빠르게 수행할 수 있도록 퍼텐셜 에너지 ${v("𝑈")}를 간단한 함수의 합으로 나타낸다. 함수의 변수는 결합 길이 ${v("𝑏")}, 결합각 ${v("𝜃")}, ${en("비틀림각", "torsion angle")} ${v("𝜙")}, 결합하지 않은 원자 사이의 거리 ${v("𝑟")}이다. 원자에 작용하는 ${ink("힘", ORB)} ${v("𝐅<sub>𝑖</sub>")}는 ${v("𝑈")}의 음의 기울기이다.`,
      math: math(i("U"), at(), o("="), under(U("b", "b"), "결합", RHO), o("+"), under(U("a", "θ"), "결합각", ORB), o("+"), under(U("t", "ϕ"), "비틀림", ETC), o("+"), under(U("vdW", "r"), "반데르발스", BLK), o("+"), under(U("q", "r"), "정전기", ENE)) },
    { tab: "위치", title: "Velocity Verlet 적분",
      text: `<b>Velocity Verlet</b> 알고리즘은 <b>시간 간격</b> ${v("Δ𝑡")} 동안 힘이 일정하다고 보고 원자의 위치를 갱신한다. 가장 빠른 운동인 결합의 진동에서도 이 근사가 성립하려면 ${v("Δ𝑡")}는 펨토초 규모로 짧아야 한다.`,
      math: math(under(row(ri, next), "새 위치", RHO), o("="), under(row(ri, at("t")), "현재 위치", RHO), o("+"), under(row(vi, at("t"), dt), "속도에 따른 이동", ETC), o("+"), under(row(frac(row(Fi, at("t")), row(n(2), mi)), sup(dt, n(2))), "힘에 따른 이동", ORB)) },
    { tab: "속도", title: "속도의 갱신",
      text: `새로운 위치에서 힘을 다시 계산하고, 이동 전후의 힘을 평균하여 속도를 갱신한다. 두 시점의 힘을 같은 비중으로 사용하는 이 적분은 시간 가역적(time-reversible)이어서, 긴 시뮬레이션에서도 전체 에너지의 drift가 작다.`,
      math: math(under(row(vi, next), "새 속도", ETC), o("="), under(row(vi, at("t")), "현재 속도", ETC), o("+"), under(row(frac(row(Fi, at("t"), o("+"), Fi, next), row(n(2), mi)), dt), "두 힘의 평균에 따른 변화", ORB)) },
    { tab: "궤적과 물성", title: "궤적과 물성",
      text: `시뮬레이션을 실험과 비교하려면, 실험에서 측정할 수 있는 물성을 원자의 <b>궤적</b>으로부터 계산해야 한다. 가령 이온의 ${ink("변위", RHO)}에서 구한 <b>${en("평균제곱변위", "mean squared displacement")}</b>는 시간 ${v("𝑡")}가 충분히 길면 ${v("𝑡")}에 비례하고, 그 기울기에서 아인슈타인 관계식(Einstein relation)으로 <b>${en("확산 계수", "diffusion coefficient")}</b> ${v("𝐷")}를 얻는다.`,
      math: math(under(avg(abs2(ri, open, t0, o("+"), i("t"), close, o("−"), ri, open, t0, close), 1.45), "평균제곱변위", RHO), o("≈"), n(6), under(i("D"), "확산 계수", ETC), i("t")) },
  ],
  repeat: { title: "시뮬레이션의 시간 척도",
    text: `힘을 계산하고 위치와 속도를 갱신할 때마다 시간은 ${v("Δ𝑡")}만큼 진행된다. 긴 궤적을 얻으려면 이 과정을 수없이 반복해야 하므로, 도달할 수 있는 시간은 힘을 얼마나 빠르게 계산하는지에 달려 있다.`,
    math: math(under(i("t"), "시뮬레이션 시간", RHO), o("="), under(i("n"), "반복 횟수", ETC), o("×"), under(dt, "시간 간격", ORB)) },
  curve: { x: "시간 (ps)", y: "평균제곱변위 (Å²)", series: ["평균제곱변위"] },
};
