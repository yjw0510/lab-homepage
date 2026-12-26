/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/reaction-mlff/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { math } from "../math.js";
import { energy, temp, critical, yieldY, swap, inline } from "./symbols.js";

export default {
  hand: { symbol: math(swap), label: "염기의 양이온" },
  scenes: [
    { title: `화학 반응`, text: `경쟁하는 반응 경로 가운데 우세한 것은 반응물에서 전이 상태(transition state)에 이르는 자유 에너지 ${inline(energy, "의")} <b style="color:var(--m)">장벽이 가장 낮은 경로</b>이다. 전이 상태는 존재하는 시간이 짧아 실험으로 직접 관측하기 어려우므로, 그 구조와 에너지를 제일원리 계산(ab initio or first-principles calculation)으로 구한다.` },
    { title: `전이 상태`, text: `1,2-다이카보닐 화합물의 자리옮김(rearrangement) 반응에서는 염기의 양이온에 따라 주된 생성물이 달라진다. 이 선택성(selectivity)은 수소가 옮겨 가는 <b style="color:var(--at)">hydride shift</b>와 메틸기가 옮겨 가는 <b style="color:var(--b)">methyl shift</b> 가운데 어느 쪽의 장벽이 더 낮은지에 달려 있다. 두 반응의 장벽을 서로 다른 모델 화합물에서 계산하면, 양이온이 K<sup>+</sup>일 때는 hydride shift 쪽이 더 낮다. 양이온을 Ba<sup>2+</sup>로 바꾸면 이 장벽이 높아져 순서가 역전된다.` },
    { title: `자유 에너지 지형`, text: `용액에서는 용매 분자의 배치도 장벽을 바꾸므로, 용매까지 포함한 자유 에너지 지형을 구해야 한다. 이를 위해 제일원리 계산을 학습한 머신러닝 역장(MLFF)으로 용액을 시뮬레이션하고, 드물게 일어나는 반응은 <b style="color:var(--m)">메타다이나믹스</b>(metadynamics)로 샘플링한다. 지형에서 장벽은 반응의 속도를, 반응물과 생성물의 자유 에너지 차이는 평형 <b style="color:var(--at)">수율</b> ${inline(yieldY, "를")} 정한다. 요소(urea) 합성에서는 온도 ${inline(temp, "가")} 오를수록 반응할 수 있는 카밤산(carbamic acid)이 늘고 그 곁의 암모니아는 줄어, 두 변화가 균형을 이루는 온도에서 수율이 가장 높다.` },
    { title: `반응 네트워크`, text: `중간체가 많은 반응에서는 중요한 경로를 모두 미리 가정하기 어렵다. 머신러닝 역장으로 분자들의 반응을 시뮬레이션하고 ReacNetGenerator로 궤적을 분석하면, 경로를 가정하지 않고도 반응 네트워크(reaction network)를 얻는다. 초임계수에서 산화되는 아세트산의 반응 네트워크에는 <b style="color:var(--m)">메틸기의 탄소</b>가 메탄올을 거쳐 이산화 탄소에 이르는 과정이 단계별로 나타난다.` },
    { title: `활성화 엔트로피와 반응 경로`, text: `자유 에너지 장벽에는 엔탈피와 함께 엔트로피도 기여한다. 라디칼 고리 열림 중합(radical ring-opening polymerization)에서는 사슬 끝의 라디칼이 고리를 지닌 채 다음 단위체에 <b style="color:var(--b)">첨가되는 경로</b>와 <b style="color:var(--m)">고리가 먼저 열리는 경로</b>가 경쟁한다. 첨가는 엔탈피 장벽이 더 낮은데도, 두 분자가 결합하며 엔트로피를 크게 잃어 자유 에너지 장벽이 더 높다. 그 결과 고리 열림이 우세하다. 양이온과 용매, 엔트로피가 장벽을 바꾸는 정도를 계산하면, 경쟁하는 경로 가운데 어느 것이 왜 우세한지 설명할 수 있다.` },
  ],
};
