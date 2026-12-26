/* eslint-disable */
/* Ported from _workspace/2026-12-25-redesign/web/topics/depletion/text.ko.js by integration/port-topics.mjs. Edit it there. */
import { en, i, math } from "../math.js";

const color = (term, key) => `<b style="color:var(--${key})">${term}</b>`;
const tint = (term, key) => `<mrow style="color:var(--${key})">${term}</mrow>`;
const variable = (x, key, suffix) => `<span style="white-space:nowrap">${math(tint(i(x), key))}${suffix}</span>`;

export default {
  hand: { symbol: math(tint(i("σ"), "chain")), label: "브러시의 grafting density" },
  scenes: [
    { title: `인테그린 클러스터`, text: `세포막의 단백질인 인테그린은 클러스터를 이루어 세포 신호를 전달한다. 클러스터의 형성에는 단백질 사이의 인력과 막의 변형뿐 아니라 세포를 덮은 고분자층인 ${color(en("글리코칼릭스", "glycocalyx"), "chain")}도 관여한다. 여러 요인이 함께 작용하므로, 글리코칼릭스의 역할을 밝히려면 나머지를 제외한 모델이 필요하다.` },
    { title: `인테그린의 원통 모델`, text: `서로 끌어당기지 않는 passive한 ${color("인테그린", "pillar")}이 글리코칼릭스와의 상호작용과 배제 부피 효과(excluded volume effect)만으로 클러스터를 이룰 수 있는지가 핵심 물음이다. 인테그린을 ${color("강체 원통", "pillar")}으로, 글리코칼릭스를 사슬의 접합점이 막 위에서 움직이는 ${color("mobile brush", "chain")}로 나타낸 모델에는 단백질 사이의 인력이나 막의 변형 없이 이 두 요인만 남는다. 브러시의 ${color("grafting density", "chain")}&nbsp;${variable("σ", "chain", "가")} 높아지면, 직접적인 인력이 없는 원통들도 응집한다.` },
    { title: `고갈 상호작용`, text: `원통들이 응집하는 원인은 고갈 상호작용(depletion interaction)이다. 원통 주위에는 ${color("사슬", "chain")}이 배제되어 밀도가 낮은 ${color("고갈층", "zone")}이 형성된다. 두 원통이 접근하여 고갈층이 중첩되면 사슬이 차지할 수 있는 부피가 늘고, 이때 증가하는 사슬의 엔트로피가 원통 사이의 유효 인력으로 작용한다.` },
    { title: `브러시의 높이`, text: `글리코칼릭스는 인테그린이 완전히 잠길 만큼 높아서, 윗면을 덮은 사슬도 인테그린 사이의 상호작용에 관여한다. 두 원통을 떼어 놓는 데 필요한 자유 에너지&nbsp;${variable("F", "ink", "는")} 사슬이 옆면을 덮어 가는 동안 브러시의 ${color("높이", "chain")}&nbsp;${variable("H", "chain", "와")} 함께 커지지만, 브러시가 원통보다 높아지면 작아진다. 두 원통이 접근할수록 윗면의 ${color("고갈층", "zone")}이 넓어져 사슬의 엔트로피가 줄고, 여기서 생기는 척력이 옆면의 인력을 일부 상쇄하기 때문이다.` },
    { title: `인테그린의 높이`, text: `브러시에 깊이 잠긴 원통 사이에 인력이 남는지는 원통의 높이에 달려 있다. 윗면의 척력은 높이에 거의 영향을 받지 않는 반면 옆면의 인력은 원통이 높을수록 커져, 납작한 원통은 서로 밀어내고 ${color("높은 원통", "pillar")} 사이에는 인력이 남는다. 따라서 서로 직접 끌어당기지 않는 인테그린도 활성화되어 길게 펴지면, 조밀한 ${color("글리코칼릭스", "chain")} 속에서 고갈 상호작용으로 클러스터를 이룰 수 있다.` },
  ],
};
