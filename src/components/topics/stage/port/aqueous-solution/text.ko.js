/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/aqueous-solution/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { i, sub, name, math, at } from "../math.js";

const b = (x, c) => `<b style="color:var(--${c})">${x}</b>`;
const v = (x, tail = "") => `<span style="white-space:nowrap"><span style="-webkit-text-stroke:.35px currentColor">${x}</span>${tail}</span>`;

export default {
  hand: { symbol: "Playback speed", label: "재생 속도" },
  scenes: [
    { tab: `구조`, title: `단순 액체와 물`, text: `비단순 유체(non-simple fluid)의 구조는 입자의 크기와 밀도만으로 설명되지 않는다. 아르곤과 같은 단순 액체의 원자는 배제 부피 효과(excluded volume effect)에 따라 조밀하게 쌓이지만, 물 분자는 방향성이 있는 ${b("수소 결합", "hb")}으로 성긴 사면체 네트워크를 이룬다.` },
    { tab: `수소 결합 네트워크`, title: `수소 결합 네트워크`, text: `${b("수소 결합", "hb")}을 하는 액체가 모두 사면체 네트워크를 이루는 것은 아니다. 이러한 네트워크가 없는 액체 암모니아에서는 질소가 수소 원자들의 평면을 지나 뒤집히는 pyramidal inversion의 영향이 가장 가까운 이웃 분자들에 그친다. 반면 물에서는 분자의 움직임이 네트워크를 따라 더 멀리 전해진다. 알루미늄 이온의 첫째 수화 껍질(hydration shell)에서 물 분자들의 사이가 벌어지면 수소 결합으로 이어진 둘째 껍질에서도 사이가 벌어지고, 그 틈으로 바깥의 물이 이온에 끌려 들어온다.` },
    { tab: `확산`, title: `물의 자기확산`, text: `물의 자기확산 계수&nbsp;${v(math(i("D")), "는")} Hofmeister series를 따라 ${b("NaCl", "na")} 용액, ${b("순수한 물", "w")}, ${b("KCl", "k")} 용액의 순서로 커진다. 염은 물의 구조도 바꾸지만, 동경 분포 함수(radial distribution function)의 변화&nbsp;${v(math(name("Δ"), i("g"), at("r")), "에서는")} 이 순서를 따라 바뀌는 signature peak이 발견되지 않는다. 염에 따라 확산이 느려지거나 빨라지는 원인은 분자들의 집단 운동에서 찾는다.` },
    { tab: `역장`, title: `머신러닝 역장`, text: `집단 운동을 분석하려면 큰 계를 오래 시뮬레이션해야 한다. 힘을 제일원리 계산(ab initio or first-principles calculation)으로 구하는 AIMD(ab initio molecular dynamics)는 비용이 커서 이 규모에 이르지 못한다. 고전 역장은 빠르지만, 우리가 비교한 역장들은 ${b("KCl", "k")} 용액에서 확산이 빨라지는 현상을 재현하지 못했다. 제일원리 계산의 에너지와 힘을 학습한 머신러닝 역장(MLFF)은 이러한 큰 계에서도 두 염의 효과를 모두 재현하므로, 그 궤적은 두 용액의 집단 운동이 어떻게 다른지 밝히는 근거가 된다.` },
    { tab: `집단 운동`, title: `물의 집단 운동`, text: `수소 결합으로 이어진 물 분자들은 협동적으로 재배열된다. 이러한 ${b("집단 운동", "o")}(collective dynamics)은 함께 움직이는 집단의 크기인 상관 길이(correlation length)&nbsp;${v(math(i("ξ")), "와")} 그 집단이 재배열되는 데 걸리는 완화 시간(relaxation time)&nbsp;${v(math(sub(i("t"), name("relax"))), "로")} 나타낸다. 확산은 집단이 클수록 빨라지고 완화 시간이 길수록 느려진다.` },
    { tab: `상관 길이와 완화 시간`, title: `상관 길이와 완화 시간의 균형`, text: `상관 길이와 완화 시간은 확산에 서로 반대로 작용하므로, 염이 확산을 늦추는지 빠르게 하는지는 두 양 가운데 어느 쪽이 더 크게 변하는지에 달려 있다. ${b("NaCl", "na")} 용액에서는 집단이 순수한 물에서보다 커지지만, 완화 시간이 더 크게 늘어 확산이 느려진다. ${b("KCl", "k")} 용액에서는 두 양이 모두 줄며, 이때도 완화 시간의 변화가 더 커서 확산이 빨라진다. 물의 구조에서 발견되지 않은 Hofmeister series의 순서가 집단 운동에서 드러난다.` },
  ],
};
