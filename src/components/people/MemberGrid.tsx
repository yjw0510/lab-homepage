import type { Person } from "@/types/person";

const roleLabels: Record<Person["role"], Record<"en" | "ko", string>> = {
  pi: { en: "Principal Investigator", ko: "연구책임자" },
  phd: { en: "Ph.D. Student", ko: "박사과정" },
  ms: { en: "M.S. Student", ko: "석사과정" },
  undergraduate: { en: "Undergraduate Researcher", ko: "학부 연구생" },
  alumni: { en: "Alumni", ko: "졸업생" },
};

export function MemberGrid({ members, lang }: { members: Person[]; lang: string }) {
  const ko = lang === "ko";
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-x-8 gap-y-6 text-body text-foreground">
      {members.map((member) => (
        <li key={member.name}>
          <span className="block text-entry">{(ko && member.nameKo) || member.name}</span>
          {[roleLabels[member.role][ko ? "ko" : "en"], member.enrollmentYear].filter(Boolean).join(", ")}
        </li>
      ))}
    </ul>
  );
}
