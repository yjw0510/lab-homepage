export interface Person {
  name: string;
  nameKo?: string;
  role: "pi" | "phd" | "ms" | "undergraduate" | "alumni";
  title?: string;
  titleKo?: string;
  department?: string;
  departments?: string[];
  departmentsKo?: string[];
  university?: string;
  universityKo?: string;
  email?: string;
  orcid?: string;
  photo?: string;
  /** Work and methods. `[words](topic)` links to a research topic. */
  bio?: string;
  bioKo?: string;
  /** Degree and career in a sentence, for search results. The page itself lists them. */
  background?: string;
  backgroundKo?: string;
  researchInterests?: string[];
  enrollmentYear?: number;
  links?: {
    googleScholar?: string;
    github?: string;
    linkedin?: string;
    personalSite?: string;
  };
}
