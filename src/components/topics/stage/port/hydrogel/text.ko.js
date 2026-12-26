/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/hydrogel/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { i, math } from "../math.js";
const ink = (word, color) => `<b style="color:var(--${color})">${word}</b>`;
/* 변수와 뒤의 조사는 줄이 바뀌어도 떨어지지 않는다 */
const v = (x, color, tail = "") => `<span style="white-space:nowrap">${math(`<mrow style="color:var(--${color})">${x}</mrow>`)}${tail}</span>`;

export default {
  hand: { label: "사슬의 말단 간 거리", symbol: v(i("R"), "chainInk") },
  scenes: [
    { title: `하이드로겔의 탄성`, text: `하이드로겔은 가교된 고분자 네트워크가 물에 팽윤된 재료이다. 폴리아크릴아마이드(polyacrylamide) 겔의 탄성은 고분자의 함량이 같아도 네트워크의 ${ink("사슬", "chainInk")}이 신장된 정도, 곧 말단 간 거리 ${v(i("R"), "chainInk", "에")} 따라 달라진다. 실제 겔에는 길이가 다른 사슬과 네트워크의 결함이 섞여 있어, 이 차이의 원인을 실험만으로 구별하기는 어렵다.` },
    { title: `MARTINI 조대화 모델`, text: `사슬의 conformation과 탄성의 관계를 알려면 네트워크 전체를 시뮬레이션해야 하지만, 물에 팽윤된 네트워크는 전원자 계산으로 다루기에 너무 크다. 그래서 원자 여러 개를 bead 하나로 묶고 물도 bead로 나타내는 MARTINI 조대화(coarse-grained) 모델을 사용한다. 이렇게 단순화한 모델에서도 결합 퍼텐셜을 iterative Boltzmann inversion으로 맞춤으로써, 사슬의 conformation을 통계적으로 전원자 시뮬레이션과 정렬시킬 수 있다.` },
    { title: `겔 네트워크의 인장 변형`, text: `겔의 탄성은 네트워크를 인장하여 구한다. ${ink("가교점", "linkInk")} 사이의 ${ink("사슬", "chainInk")}이 신장되면서 커지는 응력에서 탄성률 ${v(i("E"), "ink", "를")} 얻고, 합성한 겔의 인장 실험과 비교하여 모델을 검증한다. 고분자의 함량과 가교 밀도가 높을수록 겔이 단단해지는 경향은 계산과 실험에서 일치한다.` },
    { title: `엔트로피 탄성과 단위체 사이의 상호작용`, text: `${ink("사슬", "chainInk")}이 신장되면 취할 수 있는 conformation이 줄어 엔트로피 탄성(entropic elasticity)이 커진다. 한편 접힌 사슬 안에서 맞닿아 있던 단위체들은 서로 떨어져, 접촉에서 생기는 상호작용 에너지가 줄어든다. 겔의 탄성은 두 변화의 균형으로 정해지며, 고분자의 함량이 같아도 사슬이 접힌 겔은 더 무르다.` },
    { title: `단위체 서열과 겔화`, text: `화학 결합 대신 ${ink("미셀", "linkInk")}이 가교점이 되는 겔에서는 겔화 조건도 사슬에 따라 달라진다. 삼중 블록 공중합체 PLGA–PEG–PLGA는 같은 단위체가 이어진 블록형 서열일 때 소수성이 크고 미셀 사이에 bridge가 쉽게 생겨, 조성이 같은 무작위 서열보다 낮은 온도와 농도에서 겔이 된다. 사슬의 conformation은 겔의 탄성을, 단위체의 서열은 겔이 형성되는 조건을 조절한다.` },
  ],
};
