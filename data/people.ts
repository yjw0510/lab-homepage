import { Person } from "@/types/person";

export const pi: Person = {
  name: "Ji Woong Yu",
  nameKo: "유지웅",
  role: "pi",
  title: "Assistant Professor",
  titleKo: "조교수",
  departments: ["School of Frontier Sciences", "Department of Chemistry"],
  departmentsKo: ["프런티어과학학부", "화학과"],
  university: "Ajou University",
  universityKo: "아주대학교",
  email: "jiwoongs1492@ajou.ac.kr",
  orcid: "0000-0001-8479-401X",
  photo: "/images/people/pi.jpg",
  bio: "Ji Woong Yu is a computational chemist who studies how molecular motion gives liquids and soft materials their properties. He traced the different effects of salts on [water diffusion](aqueous-solution) to the collective motion of water molecules. He has also studied the [self-assembly of polymer-grafted nanoparticles](self-assembly), the [elasticity of hydrogels](hydrogel), the [friction on a particle pulled through a glass](glass), and the [pathways of chemical reactions](reaction-mlff). For water and chemical reactions, he uses ab initio or first-principles calculations and machine-learning force fields (MLFFs) trained on them. For polymers and nanoparticles, which are larger and move more slowly, he uses coarse-grained models that represent several atoms as one bead.",
  bioKo: "유지웅 교수는 액체와 연성물질의 성질을 분자의 움직임으로 설명하는 전산화학자이다. 염의 종류에 따라 [물의 확산](aqueous-solution)이 달라지는 원인을 물 분자의 집단 운동에서 찾았고, 고분자가 접합된 [나노 입자의 자기조립](self-assembly)과 [하이드로겔의 탄성](hydrogel), 유리 속에서 [탐침이 받는 마찰력](glass), [화학 반응의 경로](reaction-mlff)를 연구했다. 물과 화학 반응에는 제일원리 계산(ab initio or first-principles calculation)과 이를 학습한 머신러닝 역장(MLFF)을 사용하고, 고분자와 나노 입자처럼 크고 느리게 움직이는 계에는 여러 원자를 하나의 bead로 나타낸 조대화 모델을 사용한다.",
  background: "He received his Ph.D. in Chemical and Biological Engineering from Seoul National University and worked at the Korea Institute for Advanced Study. He joined Ajou University as an Assistant Professor in March 2026.",
  backgroundKo: "서울대학교 화학생물공학부에서 박사 학위를 받았고 고등과학원을 거쳐 2026년 3월 아주대학교 조교수로 부임했다.",
  researchInterests: [
    "Machine-Learning Force Fields",
    "Water Dynamics",
    "Nanoparticle Self-Assembly",
    "Polymer Brush Systems",
    "Metallic Glass",
  ],
  links: {
    googleScholar: "https://scholar.google.com/citations?user=LBsdpIYAAAAJ",
    github: "",
  },
};

export const members: Person[] = [
  // Lab members will be added here as they join
];
