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
  background: "Ji Woong Yu received his Ph.D. in Chemical and Biological Engineering from Seoul National University and worked at the Korea Institute for Advanced Study. He joined Ajou University as an Assistant Professor in March 2026.",
  backgroundKo: "유지웅 교수는 서울대학교 화학생물공학부에서 박사 학위를 받은 뒤 고등과학원을 거쳐 2026년 3월 아주대학교 조교수로 부임했다.",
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
