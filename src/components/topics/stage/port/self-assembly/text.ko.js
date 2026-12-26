/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/self-assembly/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { i, o, frac, math } from "../math.js";
/* 변수는 본문의 낱말 바로 뒤에서 정의하고, 그래프와 같은 색으로 쓴다 */
const keep = (part) => `<span style="white-space:nowrap">${part}</span>`, mark = (x, key) => `<mrow style="color:var(--${key})">${i(x)}</mrow>`, symbol = (x, key) => math(mark(x, key)), term = (key, words, x, after = "") => keep(`<b style="color:var(--${key})">${words} ${symbol(x, key)}</b>${after}`);
export default {
  hand: { symbol: symbol("f", "gold"), label: "금 입자 하나에 접합된 사슬의 수" },
  scenes: [
    { title: `자기조립`, text: `고분자가 접합된 금 나노 입자는 초격자(superlattice)로 자기조립한다. 초격자의 대칭은 코어 반지름에 대한 사슬 길이의 비인 softness로 예측해 왔으며, 사슬이 길어 softness가 큰 입자는 체심입방(BCC) 구조를 이룰 것으로 보았다. 그런데 긴 사슬을 촘촘히 접합한 입자에서는 면심입방(FCC) 초격자가 관찰되었다.` },
    { title: `사슬의 conformation`, text: `기존의 softness에는 사슬을 다 편 길이가 쓰여, grafting density에 따라 달라지는 사슬의 conformation이 반영되지 않는다. 이 conformation은 전자현미경으로 보기 어렵지만, 조대화 분자동역학(coarse-grained molecular dynamics)에서는 코어 표면부터 말단까지 사슬을 따라가며 구할 수 있다. 촘촘히 접합된 사슬은 코어 가까이에서는 신장되고, 코어에서 멀어질수록 자유롭게 휜다.` },
    { title: `고분자 브러시의 두 영역`, text: `${term("gold", "접합된 사슬의 수", "f", "가")} 적으면 사슬은 코어의 표면 쪽으로 기울어 퍼지지만, 많아지면 이웃한 사슬 사이의 입체 장애(steric hindrance) 때문에 바깥으로 신장된다. 이렇게 신장된 사슬이 밀집한 안쪽의 CPB(concentrated polymer brush) 영역은 이웃 입자의 사슬이 침투하지 못해 코어의 일부처럼 작용한다. 사슬을 더 접합할수록 CPB 영역이 두꺼워져, 각 사슬에서 바깥쪽의 유연한 SDPB(semidilute polymer brush) 영역에 놓이는 부분은 짧아진다.` },
    { title: `Effective softness`, text: `Effective softness ${keep(`${symbol("λ", "soft")}는`)} CPB 영역을 코어의 일부로 보아, SDPB 영역의 사슬을 다 편 ${term("soft", "길이", "L", "을")} 코어 중심에서 CPB 영역 끝까지의 ${term("hard", "반지름", "R", "로")} 나눈 값이다. ${keep(`${symbol("λ", "soft")}가`)} 큰 입자들은 사슬이 서로 침투하여 BCC를 이룬다. 사슬이 길어도 촘촘히 접합된 입자는 CPB 영역이 두꺼워 ${keep(`${symbol("λ", "soft")}가`)} 작으며, 단단한 구처럼 FCC로 쌓인다.`, math: math(mark("λ", "soft"), o("="), frac(mark("L", "soft"), mark("R", "hard"))) },
    { title: `초격자의 대칭`, text: `초격자의 대칭은 grafting density 대신 사슬의 길이를 바꾸어도 effective softness에 따라 정해진다. Grafting density가 같은 입자들의 자기조립을 시뮬레이션하면, 사슬이 길어 ${keep(`${symbol("λ", "soft")}가`)} 큰 입자는 BCC를, 사슬이 짧은 입자는 조밀 쌓임(close packing) 구조를 이룬다. ${keep(`${symbol("λ", "soft")}는`)} 입자를 합성하기 전에 초격자의 대칭을 예측하는 기준이 된다.` },
  ],
};
