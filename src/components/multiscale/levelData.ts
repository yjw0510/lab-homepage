// Page-level narrative, equation, provenance, and scene choreography for the
// multiscale instrument. Each scale leads with one flagship page stating what
// only that tier can do and why we pay its price, optionally followed by one
// interactive mechanism page. Prose depth lives in the per-scale article pages
// at /[lang]/multiscale/[slug].

import type { LevelId } from "./scrollState";

export type ProvenanceKind =
  | "CALCULATED"
  | "TRAJECTORY"
  | "MECHANISM SCHEMATIC"
  | "TARGET NOT AVAILABLE";

/** The chip text per locale. The kind itself stays an English union; it is a key, not copy. */
export const PROVENANCE_KIND_LABEL: Record<ProvenanceKind, Record<"en" | "ko", string>> = {
  CALCULATED: { en: "CALCULATED", ko: "계산값" },
  TRAJECTORY: { en: "TRAJECTORY", ko: "궤적" },
  "MECHANISM SCHEMATIC": { en: "CONCEPT DIAGRAM", ko: "개념 도식" },
  "TARGET NOT AVAILABLE": { en: "NO TARGET DATA", ko: "비교 자료 없음" },
};

export interface VisualLayerProvenance {
  kind: ProvenanceKind;
  label: Record<"en" | "ko", string>;
  /** Drawn only by the stacked (phone) mechanism panel; desktop hides that panel. */
  mobileOnly?: true;
}

export type PlotType = "scf" | "allatomForceField" | "allatomCoordination";

export interface StepConfig {
  activeTerms: string[];
  equationKey?: string;
  equationDetailMode?: "single" | "grouped" | "hidden";
  showEquation?: boolean;
  title: Record<"en" | "ko", string>;
  question: Record<"en" | "ko", string>;
  concept: Record<"en" | "ko", string>;
  takeaway: Record<"en" | "ko", string>;
  systemCaption: Record<"en" | "ko", string>;
  visualLayers: VisualLayerProvenance[];
  plotType: PlotType | null;
  sceneKey: string;
}

export interface LevelChoreography {
  equationKey: string;
  steps: StepConfig[];
}

export const CHOREOGRAPHY: Record<LevelId, LevelChoreography> = {
  dft: {
    equationKey: "frontier",
    steps: [
      {
        activeTerms: ["rhoIn", "veff", "orbitals", "rhoOut"],
        showEquation: false,
        equationKey: "scf",
        equationDetailMode: "grouped",
        title: { en: "Iterative Calculation of Electron Density", ko: "전자 밀도의 반복 계산" },
        question: {
          en: "How can we calculate the electron distribution when each electron changes the forces on all the others?",
          ko: "각 전자가 받는 힘이 다른 모든 전자의 위치에 달려 있다면, 전자 분포는 어떻게 계산할까?",
        },
        concept: {
          en: "Density functional theory (DFT) is a quantum-mechanical calculation of how electrons are distributed. The electron density tells us how many electrons gather at each place. We begin with an estimate of this density and use it to calculate the potential that the electrons feel. From this potential we find a new density. We keep updating the density in this way until the one we put in matches the one that comes out.",
          ko: "밀도범함수이론(DFT)은 전자가 어떻게 분포하는지 구하는 양자역학 계산이다. 전자 밀도는 전자가 어디에 얼마나 모여 있는지 나타낸다. 먼저 이 밀도를 추정해 전자가 느끼는 퍼텐셜을 계산하고, 그 퍼텐셜에서 새 밀도를 구한다. 이렇게 밀도를 갱신하며 계산을 반복하다가, 넣은 밀도와 나온 밀도가 같아지면 마친다.",
        },
        takeaway: {
          en: "Once we know the electron density, we can calculate the energy of the molecule and the force on every atom.",
          ko: "전자 밀도를 구하면 분자의 에너지와 각 원자가 받는 힘도 계산할 수 있다.",
        },
        // "-\u2060" is an ASCII hyphen plus a word joiner: the narrow rail split the name as "PO-" / "T2T",
        // and the joiner keeps it whole while find-in-page still matches the ASCII "PO-T2T"
        // (the old non-breaking hyphen ‑ did not).
        systemCaption: {
          en: "Change in the electron density of the organic molecule PO-\u2060T2T as the calculation is repeated",
          ko: "계산을 반복하는 동안 유기 분자 PO-\u2060T2T의 전자 밀도가 바뀌는 과정",
        },
        visualLayers: [
          { kind: "CALCULATED", label: { en: "Electron density at each update", ko: "갱신할 때마다 계산한 전자 밀도" } },
          { kind: "CALCULATED", label: { en: "Energy change at each update", ko: "갱신할 때마다 계산한 에너지 변화" } },
          { kind: "MECHANISM SCHEMATIC", label: { en: "Steps of the density calculation", ko: "전자 밀도를 계산하는 순서" }, mobileOnly: true },
        ],
        plotType: "scf",
        sceneKey: "D4_scf",
      },
      {
        activeTerms: ["rho"],
        showEquation: false,
        equationKey: "frontier",
        equationDetailMode: "grouped",
        title: { en: "Electron Density and Orbitals", ko: "전자 밀도와 오비탈" },
        question: {
          en: "What can the electron distribution of a molecule tell us about its chemical reactions?",
          ko: "분자의 전자 분포를 계산하면 화학 반응에 대해 무엇을 알 수 있을까?",
        },
        concept: {
          en: "The electron density shows where electrons gather in a molecule. To see where the molecule gives up or accepts electrons, we look at its orbitals. Each orbital describes the state of a single electron. An electron that leaves the molecule comes first from the highest occupied molecular orbital (HOMO). An added electron goes first into the lowest unoccupied molecular orbital (LUMO).",
          ko: "전자 밀도를 보면 분자에서 전자가 모인 곳을 알 수 있다. 분자가 전자를 내주거나 받는 곳을 알려면 전자 하나의 상태를 나타내는 오비탈을 본다. 전자는 채워진 오비탈 가운데 에너지가 가장 높은 HOMO에서 먼저 빠져나간다. 새 전자는 빈 오비탈 가운데 에너지가 가장 낮은 LUMO를 먼저 채운다.",
        },
        takeaway: {
          en: "Knowing where a molecule gives up and accepts electrons helps us predict where it is likely to react.",
          ko: "전자를 내주는 곳과 받는 곳을 알면 분자의 어느 자리에서 반응이 일어나기 쉬운지 예상할 수 있다.",
        },
        systemCaption: {
          en: "DFT results that show where the organic molecule PO-\u2060T2T gives up and accepts electrons",
          ko: "유기 분자 PO-\u2060T2T가 전자를 내주고 받는 곳을 알아보려고 DFT로 계산한 결과",
        },
        visualLayers: [
          { kind: "CALCULATED", label: { en: "Electron density, HOMO, and LUMO", ko: "전자 밀도와 HOMO, LUMO" } },
        ],
        plotType: null,
        sceneKey: "D6_outputs",
      },
    ],
  },

  mlff: {
    equationKey: "mlff",
    steps: [
      {
        activeTerms: [],
        showEquation: false,
        title: { en: "Force Fields Trained on Quantum Calculations", ko: "양자 계산을 학습한 역장" },
        question: {
          en: "Is there a way to follow moving atoms for a long time with nearly the accuracy of a quantum calculation?",
          ko: "양자 계산에 가까운 정확도로 원자의 움직임을 오래 추적할 방법이 있을까?",
        },
        concept: {
          en: "A force field is a model that calculates the forces between atoms. A machine-learning force field (MLFF) is trained on quantum calculations, which give the energy and the forces for many arrangements of atoms. After training, it predicts these values for a new arrangement at much lower cost than a quantum calculation. We can therefore follow the atoms for longer, including some reactions in which bonds change.",
          ko: "역장은 원자 사이의 힘을 계산하는 모형이다. 머신러닝 역장(MLFF)은 여러 원자 배치에서 양자 계산으로 구한 에너지와 힘을 학습한다. 학습을 마치면 새로운 배치에서도 이 값을 양자 계산보다 훨씬 적은 비용으로 예측한다. 그래서 원자의 움직임을 더 오래 추적할 수 있고, 결합이 바뀌는 반응도 일부 다룰 수 있다.",
        },
        takeaway: {
          en: "When the arrangement of atoms is similar to the training data, an MLFF quickly gives results close to those of quantum calculations.",
          ko: "원자 배치가 학습 데이터와 비슷하면 MLFF로 양자 계산에 가까운 결과를 빠르게 얻을 수 있다.",
        },
        systemCaption: {
          en: "Training a force field on quantum calculations, and the system sizes and times it can simulate",
          ko: "역장이 양자 계산 자료를 학습하는 과정과, 학습한 역장으로 계산할 수 있는 범위",
        },
        visualLayers: [
          { kind: "MECHANISM SCHEMATIC", label: { en: "Training data with slightly different atomic arrangements", ko: "원자 배치가 조금씩 다른 학습 데이터" } },
          { kind: "MECHANISM SCHEMATIC", label: { en: "Size and time range of DFT, MLFF, and classical force fields", ko: "DFT, MLFF, 고전 역장의 계산 범위" } },
        ],
        plotType: null,
        sceneKey: "L1_why",
      },
      {
        activeTerms: [],
        showEquation: false,
        title: { en: "Energy and Forces from Neighboring Atoms", ko: "이웃 원자로 계산하는 에너지와 힘" },
        question: {
          en: "How does a machine-learning force field predict the energy and forces of a system with many atoms?",
          ko: "머신러닝 역장은 원자가 많은 계의 에너지와 힘을 어떻게 예측할까?",
        },
        concept: {
          en: "A machine-learning force field (MLFF) predicts an energy for each atom from the positions of its neighbors and adds them to get the total. It uses only neighbors within a fixed distance, so the cost grows in proportion to the number of atoms. By design, the total energy stays the same when the system is moved or rotated, or when identical atoms are swapped. The force on an atom comes from how the total energy changes as that atom moves.",
          ko: "머신러닝 역장(MLFF)은 이웃 원자의 배치로 원자마다 에너지를 예측하고, 모두 더해 총에너지를 구한다. 일정한 거리 안의 이웃만 고려하므로 계산량은 원자 수에 비례해 늘어난다. 계를 옮기거나 돌려도, 같은 원소의 원자끼리 자리를 바꿔도 총에너지가 같도록 모델을 설계한다. 원자가 받는 힘은 그 원자가 움직일 때 총에너지가 변하는 정도로 계산한다.",
        },
        takeaway: {
          en: "Because it uses only nearby atoms, an MLFF can quickly find the energy and forces even in systems with many atoms.",
          ko: "MLFF는 가까운 이웃만 고려하므로 원자가 많은 계에서도 에너지와 힘을 빠르게 구할 수 있다.",
        },
        systemCaption: {
          en: "Finding the total energy and forces for a sodium ion and the water around it",
          ko: "나트륨 이온과 주변 물 분자의 총에너지와 힘을 구하는 과정",
        },
        visualLayers: [
          { kind: "MECHANISM SCHEMATIC", label: { en: "Neighboring atoms used to predict the energy", ko: "에너지 예측에 쓰는 이웃 원자" } },
          { kind: "MECHANISM SCHEMATIC", label: { en: "Forces calculated from changes in the total energy", ko: "총에너지의 변화로 계산한 힘" } },
        ],
        plotType: null,
        sceneKey: "L5_energy_force",
      },
    ],
  },

  allatom: {
    equationKey: "observable",
    steps: [
      {
        // The step's own copy is the classical potential term by term ("A bond is one spring,
        // an angle is another, and the rest is charge pulling on charge"), and the rail offers
        // "select a force-field term in the equation" as its interaction. Both were pointed at
        // the observable equation, whose only termIds are `observable` and `average`, so no
        // segment was ever interactive and the hint named something that could not be clicked.
        activeTerms: ["Ubond", "Uangle", "Udihedral", "UvdW", "UCoul"],
        showEquation: false,
        equationKey: "classical",
        equationDetailMode: "grouped",
        title: { en: "Molecular Motion with Classical Force Fields", ko: "고전 역장으로 계산하는 분자의 움직임" },
        question: {
          en: "Why can we follow molecules for much longer with simple force formulas than with quantum calculations?",
          ko: "원자 사이의 힘을 단순한 식으로 구하면 왜 분자의 움직임을 양자 계산보다 훨씬 오래 추적할 수 있을까?",
        },
        concept: {
          en: "A classical force field describes the forces between atoms with simple formulas. Some describe the forces when bonds stretch, bend, or rotate. Others describe how atoms and charges attract or repel each other. The formulas are fast to compute because they leave out the electrons. We can therefore follow how molecules arrange themselves and flow in a liquid. However, we decide in advance which atoms are bonded. Reactions that change bonds need a machine-learning force field or a quantum calculation.",
          ko: "고전 역장은 원자 사이의 힘을 단순한 식으로 나타낸 모형이다. 결합이 늘어나거나 꺾이거나 돌아갈 때 생기는 힘에, 원자와 전하끼리 밀고 당기는 힘을 합한다. 전자를 계산하지 않아 빠르므로 액체 분자가 배열되고 흐르는 모습까지 볼 수 있다. 다만 어느 원자끼리 결합하는지 미리 정해 두므로, 결합이 바뀌는 반응에는 머신러닝 역장이나 양자 계산을 쓴다.",
        },
        takeaway: {
          en: "Simple formulas that leave out the electrons are fast to compute, so we can follow molecules for much longer in the same computing time.",
          ko: "전자를 계산하지 않고 단순한 식으로 힘을 구하면 계산이 빨라서 분자의 움직임을 훨씬 오래 추적할 수 있다.",
        },
        systemCaption: {
          en: "A simulated trajectory that shows how molecules move around a lithium ion in a liquid",
          ko: "액체 속에서 리튬 이온 주위의 분자들이 어떻게 움직이는지 보려고 계산한 궤적",
        },
        visualLayers: [
          { kind: "TRAJECTORY", label: { en: "Lithium ion and nearby molecules", ko: "리튬 이온과 주변 분자" } },
          { kind: "CALCULATED", label: { en: "Oxygen atoms near the ion", ko: "이온 가까이에 있는 산소" } },
        ],
        plotType: null,
        sceneKey: "A3_forcefield",
      },
      {
        activeTerms: ["observable", "average"],
        showEquation: false,
        equationKey: "observable",
        equationDetailMode: "grouped",
        title: { en: "Averages from a Trajectory", ko: "궤적에서 구하는 평균값" },
        question: {
          en: "The atoms in a trajectory keep moving. What should we calculate from them to compare with an experiment?",
          ko: "원자의 위치가 계속 바뀌는 궤적에서 실험과 비교할 값을 얻으려면 무엇을 계산해야 할까?",
        },
        concept: {
          en: "A trajectory stores the positions of all atoms at many moments in time. To see the structure around an ion, we count the atoms close to it at each moment and take the average. Here we counted the solvent C=O oxygens within 0.28 nm of each lithium ion. The average is 3.8, which means that about four oxygens surround each ion. We can compare this average with experiments that measure how atoms are arranged around an ion.",
          ko: "궤적에는 원자의 위치가 시간 순서로 저장되어 있다. 이온 주변의 구조를 알려면 순간마다 이온 가까이에 있는 원자를 세어 평균을 구한다. 여기서는 리튬 이온에서 0.28 nm 안에 있는 용매의 C=O 산소를 세었다. 평균은 3.8개로, 이온이 산소 네 개쯤에 둘러싸여 있다는 뜻이다. 이 값은 이온 주변의 구조를 측정한 실험과 비교할 수 있다.",
        },
        takeaway: {
          en: "Once we define what to count, a trajectory gives an average and a spread that we can compare with experiments.",
          ko: "무엇을 셀지 먼저 정의하고 궤적 전체에서 평균과 변동 폭을 구하면 실험과 비교할 수 있다.",
        },
        systemCaption: {
          en: "A liquid simulated to find how many solvent molecules surround each lithium ion",
          ko: "리튬 이온이 용매 분자 몇 개에 둘러싸이는지 알아보려고 계산한 액체의 궤적",
        },
        visualLayers: [
          { kind: "TRAJECTORY", label: { en: "Lithium ions colored by the number of nearby oxygens", ko: "주변 산소 수로 색을 구분한 리튬 이온" } },
          { kind: "CALCULATED", label: { en: "Distribution and average of the number of nearby oxygens", ko: "주변 산소 수의 분포와 평균" } },
        ],
        plotType: "allatomCoordination",
        sceneKey: "A6_observables",
      },
    ],
  },

  meso: {
    equationKey: "cgModel",
    steps: [
      {
        activeTerms: [],
        showEquation: false,
        title: { en: "Coarse-Graining Atoms into Beads", ko: "원자를 비드로 묶는 조대화" },
        question: {
          en: "When we simulate groups of atoms as single larger particles, which details remain and which are lost?",
          ko: "원자 여러 개를 큰 입자로 묶어서 계산하면 어떤 정보가 남고 어떤 정보가 사라질까?",
        },
        concept: {
          en: "Coarse-graining groups several atoms into one larger particle called a bead. For example, suppose each base pair of DNA becomes one bead. The bend of the helix axis and the order of the base pairs remain, but the twist of the two strands is lost. With fewer particles to calculate, we can simulate larger systems and slower changes. We compare the model with all-atom simulations or experiments and choose a grouping that keeps the details we need.",
          ko: "조대화는 원자 여러 개를 비드라는 큰 입자로 묶는 방법이다. 예를 들어 DNA의 염기쌍마다 비드를 하나씩 두면, 나선의 축이 휘어진 모양과 염기쌍의 순서는 남지만 두 가닥이 꼬인 모양은 사라진다. 대신 계산할 입자의 수가 줄어 더 큰 계와 느린 변화를 볼 수 있다. 묶는 방식은 전원자 시뮬레이션이나 실험과 비교하며 필요한 정보가 남도록 선택한다.",
        },
        takeaway: {
          en: "Grouping more atoms into each bead lets us simulate a larger system, but we lose more detail.",
          ko: "비드 하나에 원자를 많이 묶을수록 더 큰 계를 계산할 수 있지만, 남는 정보는 줄어든다.",
        },
        systemCaption: {
          en: "A DNA double helix with one bead per base pair, drawn to show the shape that remains after coarse-graining",
          ko: "조대화한 뒤 어떤 모양이 남는지 보려고 염기쌍마다 비드를 하나씩 둔 DNA 이중 나선",
        },
        visualLayers: [
          { kind: "MECHANISM SCHEMATIC", label: { en: "Atoms of DNA and the beads that group them", ko: "DNA의 원자와 이를 묶은 비드" } },
          { kind: "MECHANISM SCHEMATIC", label: { en: "Details that a bead keeps and loses", ko: "비드에 남는 정보와 사라지는 정보" }, mobileOnly: true },
        ],
        plotType: null,
        sceneKey: "M2_mapping",
      },
      {
        activeTerms: [],
        showEquation: false,
        title: { en: "Collective Properties of Many Molecules", ko: "많은 분자가 모여 나타나는 성질" },
        question: {
          en: "Which properties appear only when we simulate many molecules together over long times?",
          ko: "긴 시간에 걸쳐 많은 분자를 함께 계산해야 알 수 있는 성질에는 무엇이 있을까?",
        },
        concept: {
          en: "The elasticity of a polymer network and the repeating structure of a block copolymer appear only when many molecules come together. The crystal lattice of polymer-coated nanoparticles is another example. To compare such structures with microscopy images or scattering experiments, we must simulate systems tens of nanometers in size for a long time. We therefore use coarse-grained models that keep the shape and connections of the chains.",
          ko: "고분자 네트워크의 탄성이나 블록 공중합체의 반복 구조는 많은 분자가 모여야 나타난다. 고분자로 감싼 나노 입자가 결정처럼 배열되는 것도 마찬가지이다. 이런 구조를 계산해 현미경 이미지나 산란 실험의 결과와 비교하려면, 수십 나노미터 크기의 계를 오래 추적해야 한다. 그래서 사슬의 모양과 연결을 남긴 조대화 모형을 쓴다.",
        },
        takeaway: {
          en: "With coarse-grained models we can compute structures tens of nanometers in size that many molecules build together.",
          ko: "조대화 모형을 쓰면 많은 분자가 모여 만드는 수십 나노미터 크기의 구조까지 계산할 수 있다.",
        },
        systemCaption: {
          en: "A melted polymer simulated with a simple model of connected beads to see many chains move together",
          ko: "많은 사슬이 함께 움직이는 모습을 보려고, 녹은 고분자를 비드 사슬로 단순하게 나타내 계산한 궤적",
        },
        visualLayers: [
          { kind: "TRAJECTORY", label: { en: "Polymer chains shown in different colors", ko: "색으로 구별한 고분자 사슬" } },
        ],
        plotType: null,
        sceneKey: "M5_collective",
      },
    ],
  },
};
