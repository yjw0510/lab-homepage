/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/meso/text.ko.js by integration/port.mjs. Edit it there. */
import { en, i, n, o, tight, row, sub, sup, name, frac, at, under, math, RHO, POT, ORB, ENE, ETC, BLK } from "../math.js";
const v = (x) => `<span class="v">${x}</span>`, ink = (x, c) => `<span style="color:${c};font-weight:650;white-space:nowrap">${x}</span>`;
const kT = row(sub(i("k"), name("B")), i("T")), ln = '<mi mathvariant="normal">ln</mi>', minus = '<mo form="prefix" lspace="0" rspace="0">−</mo>', thin = '<mspace width="0.17em"/>';
const P = (k) => row(k ? sub(i("P"), name(k)) : i("P"), at("b")), U = (k) => row(k ? sub(i("U"), name(k)) : i("U"), at("b")), ri = sub(i("𝐫"), i("i")), RI = sub(i("𝐑"), i("I")), MI = sub(i("M"), i("I"));

export default {
  title: "조대화 모델링",
  lead: `고분자의 자기조립은 전원자 시뮬레이션으로 도달하기 어려운 메조스케일에서 일어난다. ${en("조대화", "coarse-graining")} 모델은 원자 여러 개를 bead 하나로 나타내어 이 규모를 다룬다. Bead 사이의 퍼텐셜은 전원자 시뮬레이션의 구조를 재현하도록 정한다.`,
  steps: [
    { tab: "전원자 사슬", title: "전원자 분자동역학의 궤적",
      text: `조대화 모델이 재현해야 할 구조는 전원자 분자동역학에서 얻는다. 짧은 고분자 사슬을 시뮬레이션하여 사슬이 취하는 conformation의 분포를 구한다.`,
      math: math(under(row(sub(i("𝐫"), n(1)), at("t"), o(","), thin, sub(i("𝐫"), n(2)), at("t"), o(","), thin, o("…"), o(","), thin, sub(i("𝐫"), i("n")), at("t")), "시간 t에 따른 원자 n개의 위치", RHO)) },
    { tab: "Mapping", title: "Mapping",
      text: `<b>Mapping</b>은 인접한 원자 여러 개를 <b>질량 중심</b> ${v("𝐑<sub>𝐼</sub>")}에 놓인 <b>bead</b> 하나에 대응시킨다. 사슬의 연결성은 유지하면서 원자의 빠른 진동을 없애므로 시간 간격을 늘릴 수 있다.`,
      math: math(under(RI, "bead I의 위치", RHO), o("="), `<munder><mo movablelimits="false">∑</mo>${row(i("i"), o("∈"), i("I"))}</munder>`, under(frac(sub(i("m"), i("i")), MI), "질량의 비율", ETC), thin, under(ri, "원자의 위치", RHO)) },
    { tab: "상호작용", title: "Iterative Boltzmann inversion",
      text: `<b>Iterative Boltzmann inversion</b>(IBI)은 bead 사이의 거리 ${v("𝑏")}가 전원자 궤적에서 나타내는 <b>분포</b> ${v("𝑃(𝑏)")}로부터 퍼텐셜 ${v("𝑈(𝑏)")}를 구한다. 볼츠만 분포에서는 에너지가 낮은 거리일수록 자주 나타나므로, 이 관계를 역으로 이용하면 분포에서 에너지를 얻는다.`,
      math: math(under(U(), "bead 사이의 퍼텐셜", POT), o("="), minus, under(kT, "열에너지", ETC), thin, ln, thin, under(frac(P("AA"), sup(i("b"), n(2))), "전원자 분포를 b²으로 나눈 값", ENE)) },
    { tab: "분포 비교", title: "전원자 분포와의 비교",
      text: `처음 얻은 퍼텐셜에는 주위 bead의 영향까지 섞여 있어, 이 퍼텐셜로 계산한 ${ink("조대화 모델의 거리 분포", RHO)}는 ${ink("전원자 분포", ENE)}에서 벗어난다. 이 차이를 줄이기 위해 두 분포의 비로 퍼텐셜을 보정한다.`,
      math: math(under(U("new"), "보정한 퍼텐셜", POT), o("="), under(U(), "현재 퍼텐셜", POT), o("+"), under(row(kT, thin, ln, thin, frac(P(), P("AA"))), "두 분포의 차이에 따른 보정", ENE)) },
    { tab: "자기조립", title: "메조스케일 구조의 형성",
      text: `조대화 모델은 자유도가 적고 시간 간격이 길어 수많은 사슬의 자기조립까지 추적할 수 있다. ${ink("소수성 bead", RHO)}와 ${ink("친수성 bead", BLK)}로 이루어진 사슬들은 물속에서 모여 <b>${en("미셀", "micelle")}</b>을 형성한다.`,
      math: math(under(MI, "bead의 질량", ETC), thin, under(frac(row(sup(i("d"), n(2)), RI), row(i("d"), sup(i("t"), n(2)))), "bead의 가속도", RHO), o("="), under(sub(i("𝐅"), i("I")), "다른 bead가 작용하는 힘", ORB)) },
  ],
  repeat: { title: "퍼텐셜의 반복 보정",
    text: `퍼텐셜을 보정하면 분포도 다시 달라지므로, IBI는 ${ink("조대화 모델의 거리 분포", RHO)}가 ${ink("전원자 분포", ENE)}에 수렴할 때까지 시뮬레이션과 보정을 반복한다. 이렇게 얻은 퍼텐셜은 bead로 묶으면서 생략한 원자들의 배열에 대해 평균한 <b>자유 에너지</b>이므로 온도와 농도에 따라 달라진다.`,
    math: math(under(P(), "조대화 모델의 거리 분포", RHO), o("−"), under(P("AA"), "전원자 분포", ENE), o("→"), n(0)) },
  curve: { x: "보정 횟수", y: "전원자 분포와의 차이", series: ["전원자 분포와의 차이"] },
};
