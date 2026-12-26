import type { AllAtomForceFieldTerm } from "./allatom/allAtomPagePolicy";

/** The five terms of a classical force field, in the order the page's text names them. */
export const FORCE_TERMS: Record<
  AllAtomForceFieldTerm,
  {
    label: { en: string; ko: string };
    /** What the term decides: the molecule's shape, or the contacts between atoms. */
    family: { en: string; ko: string };
    meaning: { en: string; ko: string };
  }
> = {
  Ubond: {
    label: { en: "Bond", ko: "결합" },
    family: { en: "shape", ko: "분자 모양" },
    meaning: { en: "Energy rises when a bond becomes longer or shorter than its reference length.", ko: "결합 길이가 기준값에서 벗어날 때 에너지가 증가한다." },
  },
  Uangle: {
    label: { en: "Angle", ko: "결합각" },
    family: { en: "shape", ko: "분자 모양" },
    meaning: { en: "Energy rises when the angle between two bonds moves away from its reference value.", ko: "이웃한 두 결합의 각도가 기준값에서 벗어나면 에너지가 증가한다." },
  },
  Udihedral: {
    label: { en: "Bond rotation", ko: "결합 회전" },
    family: { en: "shape", ko: "분자 모양" },
    meaning: { en: "Energy changes as one part of the molecule rotates around a bond. Shapes with lower energy appear more often.", ko: "분자의 한쪽이 결합을 축으로 회전하면 에너지가 달라진다. 에너지가 낮은 모양일수록 자주 나타난다." },
  },
  UvdW: {
    label: { en: "Short-range forces", ko: "단거리 힘" },
    family: { en: "contacts", ko: "원자 사이" },
    meaning: { en: "Atoms repel at very short distances and attract a little farther apart.", ko: "원자는 아주 가까우면 밀어내고 조금 멀어지면 끌어당긴다." },
  },
  UCoul: {
    label: { en: "Electrostatics", ko: "전기력" },
    family: { en: "contacts", ko: "원자 사이" },
    meaning: { en: "Opposite charges attract, and like charges repel.", ko: "부호가 다른 전하는 서로 끌어당기고, 부호가 같은 전하는 서로 밀어낸다." },
  },
};
